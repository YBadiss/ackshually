import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { type Answer, decodeAnswer, type Turn } from '../../Engine/src/answer/contract.ts'
import { ClaudeProvider, defaultConfig, RulebookCache } from '../../Engine/src/answer/provider.ts'
import type { TokenUsage } from '../../Engine/src/answer/stream.ts'
import { type BookRole, joinRulebooks, type RulebookContents } from '../../Engine/src/books/contents.ts'
import { matcherHighlighter, withHighlights } from '../../Engine/src/highlights.ts'
import { defaultSelectionOptions, type PageSelectionMode } from '../../Engine/src/retrieval/pageIndex.ts'
import type { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'
import type { OcrEngine } from '../../Engine/src/ocr/ocr.ts'
import type { Config } from './config.ts'
import { OcrQueue, type OcrStatus } from './ocr.ts'
import { costUSD, type Usage } from './usage.ts'

// The answer engine (Engine/) behind the app token: the app uploads a rulebook once and then asks by reference;
// the answer and its highlights come back as one stream. The server holds the API key; rulebooks are kept in
// memory only, for `rulebookTTLMinutes` after their last use, up to `rulebookCacheBytes` in all.
//
//   HEAD /v1/rulebooks/<sha256>   200 when the server has it (upload only what's missing), else 404
//   GET  /v1/rulebooks/<sha256>   {id, present, ocr: {state, pages, done}}: the book's OCR progress (S2); asking
//                                 puts the book first in the OCR queue (it's the one on screen)
//   GET  /v1/rulebooks/<sha256>/pdf  the book as the engine reads it: once OCR is done, the copy with the
//                                 invisible text layer (the app keeps it, for PDFKit search and selection)
//   DELETE /v1/rulebooks/<sha256> forget the book and cancel its OCR (the user removed it)
//   PUT  /v1/rulebooks            body: the PDF → {"id": sha256, "pages": n, "ocr": {…}}
//   POST /v1/answer               {books: [{id, title, role}], gameTitle, notInPlay?, question, history?, model?,
//                                  pages?: "auto"} → NDJSON, one engine event per line ("highlight" after each
//                                  evidence item; "error" if the stream fails after it started)
//   POST /v1/highlight            {books, gameTitle, notInPlay?, page, quote} → match outcome (no model call)

export class HttpError extends Error {
  readonly status: number
  readonly type: string
  constructor(status: number, type: string, message: string) {
    super(message)
    this.status = status
    this.type = type
  }
}

/** Uploaded rulebooks by sha256, in memory, least recently used first out. A book's bytes can be replaced under
 *  the same id (its OCR'd copy); `version` counts the replacements. */
export class RulebookStore {
  private readonly entries = new Map<string, { pdf: Uint8Array; lastUsed: number; version: number }>()
  /** Called for each book dropped (expired, evicted or deleted). */
  onDrop: (id: string) => void = () => {}
  private bytes = 0
  private readonly maxBytes: number
  private readonly ttlMs: number
  private readonly now: () => number

  constructor(maxBytes: number, ttlMs: number, now: () => number = Date.now) {
    this.maxBytes = maxBytes
    this.ttlMs = ttlMs
    this.now = now
  }

  get(id: string): Uint8Array | undefined {
    this.expire()
    const e = this.entries.get(id)
    if (!e) return undefined
    e.lastUsed = this.now()
    this.entries.delete(id)
    this.entries.set(id, e)
    return e.pdf
  }

  put(pdf: Uint8Array): string {
    const id = createHash('sha256').update(pdf).digest('hex')
    if (!this.get(id)) {
      this.entries.set(id, { pdf, lastUsed: this.now(), version: 0 })
      this.bytes += pdf.length
      while (this.bytes > this.maxBytes && this.entries.size > 1) this.drop(this.entries.keys().next().value!)
    }
    return id
  }

  /** New bytes for a book the store has (its OCR'd copy); false when it was dropped meanwhile. */
  replace(id: string, pdf: Uint8Array): boolean {
    const e = this.entries.get(id)
    if (!e) return false
    this.bytes += pdf.length - e.pdf.length
    e.pdf = pdf
    e.version++
    return true
  }

  version(id: string): number {
    return this.entries.get(id)?.version ?? -1
  }

  delete(id: string): boolean {
    const had = this.entries.has(id)
    this.drop(id)
    return had
  }

  get size(): number {
    return this.entries.size
  }

  private expire(): void {
    const cutoff = this.now() - this.ttlMs
    for (const [id, e] of this.entries) if (e.lastUsed < cutoff) this.drop(id)
  }

  private drop(id: string): void {
    const e = this.entries.get(id)
    if (!e) return
    this.bytes -= e.pdf.length
    this.entries.delete(id)
    this.onDrop(id)
  }
}

interface BookRef {
  id: string
  title: string
  role: BookRole
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function books(v: unknown): BookRef[] {
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) throw new HttpError(400, 'invalid_request_error', 'books: 1 to 12 books')
  return v.map((b) => {
    if (!isObj(b) || typeof b.id !== 'string' || !/^[0-9a-f]{64}$/.test(b.id) || typeof b.title !== 'string' || (b.role !== 'core' && b.role !== 'add_on')) {
      throw new HttpError(400, 'invalid_request_error', 'books: each needs id (sha256), title and role (core | add_on)')
    }
    return { id: b.id, title: b.title.slice(0, 200), role: b.role }
  })
}

const strings = (v: unknown, name: string): string[] => {
  if (v === undefined) return []
  if (!Array.isArray(v) || v.length > 20 || v.some((s) => typeof s !== 'string' || s.length > 200)) throw new HttpError(400, 'invalid_request_error', `${name}: up to 20 short strings`)
  return v as string[]
}

function history(v: unknown): Turn[] {
  if (v === undefined) return []
  if (!Array.isArray(v) || v.length > 20) throw new HttpError(400, 'invalid_request_error', 'history: up to 20 turns')
  return v.map((t) => {
    if (!isObj(t) || typeof t.question !== 'string' || typeof t.rawAssistantText !== 'string' || t.question.length > 2000 || t.rawAssistantText.length > 40_000) {
      throw new HttpError(400, 'invalid_request_error', 'history: each turn needs question and rawAssistantText')
    }
    let answer: Answer | null = null
    try {
      answer = t.answer ? decodeAnswer(t.answer) : null
    } catch {
      answer = null
    }
    return { question: t.question, answer, rawAssistantText: t.rawAssistantText }
  })
}

export const engineUsage = (u: TokenUsage, model: string): Usage => ({
  model,
  inputTokens: u.inputTokens,
  outputTokens: u.outputTokens,
  cacheWrite5mTokens: u.cacheCreationInputTokens - u.cacheCreation1hInputTokens,
  cacheWrite1hTokens: u.cacheCreation1hInputTokens,
  cacheReadTokens: u.cacheReadInputTokens,
})

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const declared = Number(req.headers['content-length'] ?? 0)
  if (declared > max) throw new HttpError(413, 'request_too_large', 'Request is too large')
  const chunks: Buffer[] = []
  let size = 0
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length
    if (size > max) throw new HttpError(413, 'request_too_large', 'Request is too large')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

async function readJSON(req: IncomingMessage): Promise<Record<string, unknown>> {
  try {
    const v = JSON.parse((await readBody(req, 1 << 20)).toString('utf8'))
    if (!isObj(v)) throw new Error()
    return v
  } catch (e) {
    if (e instanceof HttpError) throw e
    throw new HttpError(400, 'invalid_request_error', 'Body is not a JSON object')
  }
}

export interface EngineDeps {
  config: Config
  /** Called once per answer with what it cost (also when the client hung up: what was seen so far). */
  record: (r: { client: string; status: number; durationMs: number; usage: Usage; costUSD: number }) => void
  log: (fields: Record<string, unknown>) => void
  /** OCR for pages without a text layer; null turns it off. */
  ocr?: OcrEngine | null
}

export class EngineRoutes {
  readonly rulebooks: RulebookStore
  readonly ocr: OcrQueue
  private readonly parsed = new RulebookCache(8)
  private readonly providers = new Map<string, ClaudeProvider>()
  private readonly documents = new Map<string, Promise<{ pdf: Uint8Array; contents: RulebookContents; rulebook: RulebookIndex }>>()
  private readonly deps: EngineDeps

  constructor(deps: EngineDeps, now: () => number = Date.now) {
    this.deps = deps
    this.rulebooks = new RulebookStore(deps.config.rulebookCacheBytes, deps.config.rulebookTTLMinutes * 60_000, now)
    this.ocr = new OcrQueue({
      engine: deps.ocr ?? null,
      log: deps.log,
      // The OCR'd copy takes the upload's place; documents joined from the old bytes are rebuilt on next use.
      onDone: (id, pdf) => {
        this.rulebooks.replace(id, pdf)
      },
    })
    this.rulebooks.onDrop = (id) => this.ocr.cancel(id)
  }

  private ocrStatus(id: string): OcrStatus {
    return this.ocr.status(id)
  }

  private provider(model: string): ClaudeProvider {
    let p = this.providers.get(model)
    if (!p) {
      const c = this.deps.config
      p = new ClaudeProvider(
        defaultConfig({ kind: 'apiKey', key: c.anthropicApiKey }, { model, baseURL: c.anthropicBaseURL, maxTokens: Math.min(16000, c.maxTokens) }),
        this.parsed,
      )
      this.providers.set(model, p)
    }
    return p
  }

  /** The books joined (one book: its own bytes), parsed once per set and reused for the game's next questions. */
  private document(refs: BookRef[], gameTitle: string, notInPlay: string[]) {
    const key = JSON.stringify([refs.map((b) => [b.id, this.rulebooks.version(b.id), b.title, b.role]), gameTitle, notInPlay])
    const pdfs = refs.map((b) => {
      const pdf = this.rulebooks.get(b.id)
      if (!pdf) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${b.id}: upload it first`)
      return pdf
    })
    let d = this.documents.get(key)
    if (!d) {
      d = (async () => {
        const joined = await joinRulebooks(refs.map((b, i) => ({ title: b.title, role: b.role, pdf: pdfs[i]! })), gameTitle, notInPlay)
        if (!joined) throw new HttpError(422, 'invalid_request_error', 'Not a readable PDF')
        return { pdf: joined.pdf, contents: joined.contents, rulebook: await this.parsed.get(joined.pdf) }
      })()
      this.documents.set(key, d)
      if (this.documents.size > 16) this.documents.delete(this.documents.keys().next().value!)
      d.catch(() => this.documents.delete(key))
    }
    return d
  }

  /** Handles an engine route for an authenticated client; false when the path isn't one. */
  async handle(req: IncomingMessage, res: ServerResponse, path: string, client: string): Promise<boolean> {
    const head = /^\/v1\/rulebooks\/([0-9a-f]{64})$/.exec(path)
    if ((req.method === 'HEAD' || req.method === 'GET') && head) {
      const id = head[1]!
      const has = this.rulebooks.get(id) !== undefined
      if (has && req.method === 'GET') this.ocr.want(id)
      res.writeHead(has ? 200 : 404, { 'content-type': 'application/json' })
      res.end(req.method === 'GET' ? JSON.stringify({ id, present: has, ...(has ? { ocr: this.ocrStatus(id) } : {}) }) : undefined)
      return true
    }
    if (req.method === 'DELETE' && head) {
      this.rulebooks.delete(head[1]!)
      res.writeHead(204)
      res.end()
      return true
    }
    const file = /^\/v1\/rulebooks\/([0-9a-f]{64})\/pdf$/.exec(path)
    if (req.method === 'GET' && file) {
      const pdf = this.rulebooks.get(file[1]!)
      if (!pdf) throw new HttpError(404, 'not_found_error', `Unknown rulebook ${file[1]}: upload it first`)
      res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': String(pdf.length), 'x-ocr-state': this.ocrStatus(file[1]!).state })
      res.end(pdf)
      return true
    }
    if (req.method === 'PUT' && path === '/v1/rulebooks') {
      const pdf = new Uint8Array(await readBody(req, this.deps.config.maxPDFBytes))
      let pages: number
      try {
        pages = (await this.parsed.get(pdf)).pageCount
      } catch {
        throw new HttpError(422, 'invalid_request_error', 'Not a readable PDF')
      }
      const id = this.rulebooks.put(pdf)
      this.ocr.add(id, pdf)
      this.deps.log({ event: 'rulebook', client, id: id.slice(0, 12), bytes: pdf.length, pages })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ id, pages, ocr: this.ocrStatus(id) }))
      return true
    }
    if (req.method === 'POST' && path === '/v1/highlight') {
      const b = await readJSON(req)
      if (typeof b.quote !== 'string' || b.quote.length > 2000 || !Number.isInteger(b.page)) throw new HttpError(400, 'invalid_request_error', 'page and quote required')
      const d = await this.document(books(b.books), typeof b.gameTitle === 'string' ? b.gameTitle : '', strings(b.notInPlay, 'notInPlay'))
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(d.rulebook.matcher.match(b.quote, b.page as number)))
      return true
    }
    if (req.method === 'POST' && path === '/v1/answer') {
      await this.answer(req, res, client)
      return true
    }
    return false
  }

  private async answer(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const started = Date.now()
    const b = await readJSON(req)
    const c = this.deps.config
    if (typeof b.question !== 'string' || !b.question.trim() || b.question.length > 2000) throw new HttpError(400, 'invalid_request_error', 'question: 1 to 2000 characters')
    const model = typeof b.model === 'string' ? b.model : 'claude-sonnet-5-5'
    if (!c.allowedModels.has(model)) throw new HttpError(400, 'invalid_request_error', `model ${model} is not allowed`)
    const refs = books(b.books)
    const gameTitle = typeof b.gameTitle === 'string' ? b.gameTitle.slice(0, 200) : ''
    const d = await this.document(refs, gameTitle, strings(b.notInPlay, 'notInPlay'))
    const pages: PageSelectionMode = b.pages === 'auto' ? { kind: 'automatic', options: defaultSelectionOptions() } : { kind: 'full' }
    const events = this.provider(model).answer({
      pdf: d.pdf,
      documentTitle: d.contents.gameTitle || refs[0]!.title,
      question: b.question,
      history: history(b.history),
      pageSelection: pages,
      rulebook: d.rulebook,
      contents: d.contents.needsPromptNote ? d.contents : null,
    })
    let closed = false
    res.on('close', () => (closed = true))
    let usage: Usage | null = null
    let status = 200
    let opened = false
    try {
      for await (const e of withHighlights(events, matcherHighlighter(d.rulebook.matcher))) {
        if (!opened) {
          res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' })
          opened = true
        }
        if (e.type === 'completed') usage = engineUsage(e.result.usage, e.result.model)
        if (closed) break
        if (!res.write(JSON.stringify(e) + '\n')) await new Promise((r) => res.once('drain', r))
      }
    } catch (e) {
      // Before the first event: Anthropic's error (status, message) in its own shape, as the proxy route does.
      const api = e as { status?: number; body?: string; retryAfter?: number | null }
      if (!opened) {
        status = api.status && api.status >= 400 ? api.status : 502
        let body = api.body ?? ''
        try {
          JSON.parse(body)
        } catch {
          body = JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'Could not reach the model provider' } })
        }
        res.writeHead(status, { 'content-type': 'application/json', ...(api.retryAfter ? { 'retry-after': String(api.retryAfter) } : {}) })
        res.end(body)
      } else {
        res.write(JSON.stringify({ type: 'error', message: String((e as Error).message ?? e) }) + '\n')
      }
      this.deps.log({ event: 'engine_error', client, error: String(e) })
    } finally {
      if (!res.writableEnded) res.end()
      const u = usage ?? engineUsage({ inputTokens: 0, outputTokens: 0, cacheCreationInputTokens: 0, cacheReadInputTokens: 0, cacheCreation1hInputTokens: 0 }, model)
      const cost = costUSD(u)
      const durationMs = Date.now() - started
      this.deps.record({ client, status, durationMs, usage: u, costUSD: cost })
      this.deps.log({ event: 'answer', client, status, completed: usage !== null, durationMs, costUSD: cost, ...u })
    }
  }
}
