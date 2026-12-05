import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { type Answer, decodeAnswer, type Turn } from '../../Engine/src/answer/contract.ts'
import { ClaudeProvider, defaultConfig, RulebookCache } from '../../Engine/src/answer/provider.ts'
import type { TokenUsage } from '../../Engine/src/answer/stream.ts'
import { type BookRole, joinRulebooks, type RulebookContents } from '../../Engine/src/books/contents.ts'
import { matcherHighlighter, withHighlights } from '../../Engine/src/highlights.ts'
import { defaultIndexOptions, defaultSelectionOptions, type PageSelectionMode } from '../../Engine/src/retrieval/pageIndex.ts'
import { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'
import { type BookIndex, bookIndexVersion, buildBookIndex } from '../../Engine/src/index/bookIndex.ts'
import { GameIndex, type Glossary, buildGlossary, glossaryVersion } from '../../Engine/src/index/gameIndex.ts'
import type { ClaudeJSONConfig } from '../../Engine/src/index/claudeJSON.ts'
import { BookDisk } from './bookDisk.ts'
import type { OcrEngine } from '../../Engine/src/ocr/ocr.ts'
import type { Config } from './config.ts'
import { firstPagesLimit, leadPages, OcrQueue, type OcrStatus } from './ocr.ts'
import { costUSD, type Usage } from './usage.ts'
import { downloadPDF, FetchRefused, matchesBook } from './find/download.ts'
import { defaultSearchOptions, RulebookSearch, SearchAPIError } from './find/search.ts'
import { type Shrinker, shrinkPDF } from './shrink.ts'
import { type BookLanguage, detectLanguage, languageCode } from './language.ts'

// The answer engine (Engine/) behind the app token: the app uploads a rulebook once and then asks by reference;
// the answer and its highlights come back as one stream. The server holds the API key; rulebooks are kept in
// memory for `rulebookTTLMinutes` after their last use, up to `rulebookCacheBytes` in all, and on disk
// (`rulebookDir`, bookDisk.ts) for `rulebookDiskDays`: a book that left memory comes back from disk. Each book gets
// a rule index once, after OCR, and answers go through it when every book in play has one (docs/index-report.md).
//
// Each book's language (#102: "fr", "multi", or null when unknown) is detected once from its text (language.ts), at
// upload, fetch or import, again after OCR when the text layer had too little text, and lazily on GET for a book
// kept from before; it's kept with the book's meta on disk. The engine doesn't use it: quotes are copied verbatim
// from the book, so they stay in its language. The answer is written in the app's language (`language` on
// /v1/answer, a line in the system prompt); without it (older apps), the prompt says nothing about language.
//
//   HEAD /v1/rulebooks/<sha256>   200 when the server has it (upload only what's missing), else 404; x-rulebook-language
//                                 when its language is known
//   GET  /v1/rulebooks/<sha256>   {id, present, ocr: {state, pages, done, firstPages?}, language}: the book's OCR progress
//                                 (S2) and language (#102); asking puts the book first in the OCR queue (it's the one on
//                                 screen)
//   GET  /v1/rulebooks/<sha256>/pdf  the book as the engine reads it: once OCR is done, the copy with the
//                                 invisible text layer (the app keeps it, for PDFKit search and selection)
//   DELETE /v1/rulebooks/<sha256> forget the book and cancel its OCR (the user removed it)
//   PUT  /v1/rulebooks            body: the PDF → {"id": sha256, "pages": n, "ocr": {…}, "language"}; a big one is kept shrunk
//                                 (shrink.ts) under the id of the bytes sent, like an OCR'd copy
//   POST /v1/answer               {books: [{id, title, role}], gameTitle, notInPlay?, question, history? (last 10 kept), model?,
//                                  pages?: "auto", language?: "fr" (the answer's, #102)} → NDJSON, one engine event per line ("highlight" after each
//                                  evidence item; "error" if the stream fails after it started)
//   POST /v1/highlight            {books, gameTitle, notInPlay?, page, quote} → match outcome (no model call)
//   POST /v1/rulebooks/glossary   {books, gameTitle} → {terms: [...]}: the set's glossary terms (rulebook terms, then
//                                 table talk) for the app's voice input; [] until the first answers built it (no model call)
//   POST /v1/rulebooks/search     {query, language?} → NDJSON: {type: "progress", stage, detail}, {type: "row", row} per book
//                                 found (find/rows.ts), then {type: "done", rows} (or {type: "error", code, message})
//   POST /v1/rulebooks/fetch      {url, game?, title?} → the PDF (application/pdf; x-rulebook-id: its sha256,
//                                 x-rulebook-pages, x-ocr-state, x-rulebook-language), downloaded by the server, checked, shrunk when big
//                                 and stored like an upload (the id is that of the bytes sent back); or an error with
//                                 a short message for the row
//   POST /v1/rulebooks/import     {url, game?, title?, role?} → NDJSON, one line per step for that file (S15):
//                                 {step: "download", bytes, total}…, {step: "downloaded", bytes}, {step: "shrink",
//                                 from, to} or {step: "shrink", skipped: true}, {step: "read", done: false}…,
//                                 {step: "sorted", game, role, title, firstPages, language}, {step: "ready", id, pages,
//                                 bytes, language};
//                                 or {step: "failed", at, code, params, message, openInBrowser}: `code` (FetchCode, find/download.ts)
//                                 is for the app to say in its language; `message` is the English fallback. The bytes are then at
//                                 GET /v1/rulebooks/<id>/pdf. Hanging up stops it and forgets the book.

export class HttpError extends Error {
  readonly status: number
  readonly type: string
  /** A stable code (and what its text needs) the app shows in its own language (#102); `message` is the English fallback. */
  readonly code?: string
  readonly params?: Record<string, string | number>
  constructor(status: number, type: string, message: string, o: { code?: string; params?: Record<string, string | number> } = {}) {
    super(message)
    this.status = status
    this.type = type
    this.code = o.code
    this.params = o.params
  }
}

/** Uploaded rulebooks by sha256, in memory, least recently used first out. A book's bytes can be replaced under
 *  the same id (its OCR'd copy); `version` counts the replacements. */
export class RulebookStore {
  private readonly entries = new Map<string, { pdf: Uint8Array; lastUsed: number; version: number }>()
  /** Called for each book dropped from memory (expired, evicted or deleted). */
  onDrop: (id: string) => void = () => {}
  /** Called when a book comes back from disk into memory. */
  onLoad: (id: string, pdf: Uint8Array) => void = () => {}
  /** Where books outlive memory; null: memory only. */
  disk: BookDisk | null = null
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
    if (!e) return this.load(id)
    e.lastUsed = this.now()
    this.entries.delete(id)
    this.entries.set(id, e)
    this.disk?.touch(id)
    return e.pdf
  }

  /** In memory or on disk, without loading it. */
  has(id: string): boolean {
    return this.entries.has(id) || (this.disk?.has(id) ?? false)
  }

  private load(id: string): Uint8Array | undefined {
    const pdf = this.disk?.readPDF(id)
    if (!pdf) return undefined
    this.remember(id, pdf)
    this.onLoad(id, pdf)
    return pdf
  }

  private remember(id: string, pdf: Uint8Array): void {
    this.entries.set(id, { pdf, lastUsed: this.now(), version: 0 })
    this.bytes += pdf.length
    while (this.bytes > this.maxBytes && this.entries.size > 1) this.drop(this.entries.keys().next().value!)
  }

  /** Keeps `pdf` under `id` (default: its own sha256; a shrunk upload keeps the id of the bytes the app sent). */
  put(pdf: Uint8Array, id: string = sha256(pdf)): string {
    if (!this.get(id)) {
      this.remember(id, pdf)
      this.disk?.writePDF(id, pdf)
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
    this.disk?.writePDF(id, pdf)
    return true
  }

  version(id: string): number {
    return this.entries.get(id)?.version ?? -1
  }

  /** The user removed the book: gone from memory and disk. */
  delete(id: string): boolean {
    const had = this.has(id)
    this.drop(id)
    this.disk?.delete(id)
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

const sha256 = (pdf: Uint8Array): string => createHash('sha256').update(pdf).digest('hex')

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

/** The most recent turns sent upstream; older ones cost tokens and rarely matter. Same as Core's `AnswerRequest.maxHistoryTurns`. */
export const MAX_HISTORY_TURNS = 10
/** Past the cap, the oldest turns go this many at a time (Core's `historyDropStep`). */
export const HISTORY_DROP_STEP = 5

/** The turns kept of a session's `turns`: all up to `MAX_HISTORY_TURNS`, then the most recent 6 to 10, the first one
 *  moving every `HISTORY_DROP_STEP` questions so the prompt-cache prefix holds in between (a window sliding by one
 *  changed the start of the conversation every question). Same as Core's `AnswerRequest.keptHistory`. */
export function keptHistory<T>(turns: T[]): T[] {
  if (turns.length <= MAX_HISTORY_TURNS) return turns
  return turns.slice(Math.ceil((turns.length - MAX_HISTORY_TURNS) / HISTORY_DROP_STEP) * HISTORY_DROP_STEP)
}

/** The conversation so far, oldest first: `keptHistory` of it (older apps send every turn). */
function history(v: unknown): Turn[] {
  if (v === undefined) return []
  if (!Array.isArray(v)) throw new HttpError(400, 'invalid_request_error', 'history: an array of turns')
  return keptHistory(v).map((t) => {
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
  /** Shrinks big rulebooks on arrival (shrink.ts); null or absent: kept as they come. */
  shrinker?: Shrinker | null
  /** Find Online downloads: which addresses may be connected to (tests allow their loopback server). */
  isAllowedAddress?: (address: string) => boolean
}

export class EngineRoutes {
  readonly rulebooks: RulebookStore
  readonly ocr: OcrQueue
  private readonly parsed = new RulebookCache(8)
  private readonly providers = new Map<string, ClaudeProvider>()
  private readonly documents = new Map<string, Promise<{ pdf: Uint8Array; contents: RulebookContents; rulebook: RulebookIndex }>>()
  private readonly deps: EngineDeps
  /** Books on disk; null when the server keeps them in memory only. */
  readonly disk: BookDisk | null
  /** Rule indexes by book id (loaded from disk or built), and the books waiting to be indexed, one at a time. */
  private readonly indexes = new Map<string, { bytes: string; index: BookIndex }>()
  private indexChain: Promise<void> = Promise.resolve()
  private readonly indexWanted = new Set<string>()
  /** Glossaries by set of books (GameIndex.key), being built or built. */
  private readonly glossaries = new Map<string, Promise<Glossary | null>>()
  private readonly hashes = new Map<string, { version: number; length: number; sha: string }>()
  private readonly gameIndexes = new WeakMap<RulebookIndex, { index: GameIndex; glossary: boolean }>()
  /** Each book's detected language, once known (also on disk, in its meta). */
  private readonly languages = new Map<string, BookLanguage>()
  /** Books uploaded since the start (ids only), to tell a re-upload after expiry from a new book in the logs. */
  private readonly everSeen = new Set<string>()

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
      // Kept with the book, so a restart doesn't read it again; then the book (its final text) is indexed.
      onFinished: (id, status) => {
        if (status.state !== 'failed') this.disk?.updateMeta(id, { ocr: status })
        this.wantIndex(id)
        // The OCR'd text can tell the language the upload's text layer couldn't.
        if (!this.languages.has(id)) void this.language(id)
      },
    })
    this.rulebooks.onDrop = (id) => {
      this.ocr.cancel(id)
      this.languages.delete(id)
    }
    const c = deps.config
    this.disk = c.rulebookDir ? new BookDisk(c.rulebookDir, c.rulebookDiskDays, now) : null
    this.rulebooks.disk = this.disk
    // Back from disk: its OCR outcome as it was (or read it again), and its index if it has none yet.
    this.rulebooks.onLoad = (id, pdf) => {
      const meta = this.disk?.readMeta<{ ocr?: OcrStatus }>(id)
      if (meta?.ocr && this.ocr.enabled) this.ocr.restore(id, meta.ocr)
      else this.ocr.add(id, pdf)
      if (meta?.ocr || !this.ocr.enabled) this.wantIndex(id)
    }
    if (this.disk) {
      const removed = this.disk.sweep()
      if (removed.length) deps.log({ event: 'rulebook_swept', count: removed.length })
    }
  }

  /** The book's language (#102): kept, or detected from its text now and kept. Unknown (null) while OCR still has
   *  pages to read isn't kept: the OCR'd text decides. */
  async language(id: string): Promise<BookLanguage> {
    if (this.languages.has(id)) return this.languages.get(id)!
    const kept = this.disk?.readMeta<{ language?: BookLanguage }>(id)?.language
    if (kept !== undefined) {
      this.languages.set(id, kept)
      return kept
    }
    const pdf = this.rulebooks.get(id)
    if (!pdf) return null
    let found: BookLanguage
    try {
      found = detectLanguage((await this.parsed.get(pdf)).pageTexts)
    } catch {
      return null
    }
    const state = this.ocrStatus(id).state
    if (found !== null || (state !== 'checking' && state !== 'queued' && state !== 'reading')) {
      this.languages.set(id, found)
      this.disk?.updateMeta(id, { language: found })
    }
    return found
  }

  // MARK: Rule index (docs/index-report.md)

  private get jsonConfig(): ClaudeJSONConfig {
    const c = this.deps.config
    return { apiKey: c.anthropicApiKey, baseURL: c.anthropicBaseURL, anthropicVersion: c.anthropicVersion, timeoutMs: 180_000 }
  }

  /** The book's index for its current bytes, if built. */
  private bookIndex(id: string): BookIndex | null {
    const pdf = this.rulebooks.get(id)
    if (!pdf) return null
    let e = this.indexes.get(id)
    if (!e) {
      e = this.disk?.readIndex<{ bytes: string; index: BookIndex }>(id)
      if (e) this.indexes.set(id, e)
    }
    if (!e || e.index.version !== bookIndexVersion || e.bytes !== this.bytesHash(id, pdf)) return null
    return e.index
  }

  /** sha256 of the book's current bytes, hashed once per version (an OCR'd copy is a new version). */
  private bytesHash(id: string, pdf: Uint8Array): string {
    const v = this.rulebooks.version(id)
    const h = this.hashes.get(id)
    if (h && h.version === v && h.length === pdf.length) return h.sha
    const sha = sha256(pdf)
    this.hashes.set(id, { version: v, length: pdf.length, sha })
    return sha
  }

  /** Index the book (its current bytes) when it has no index yet; one book at a time. */
  private wantIndex(id: string): void {
    if (!this.deps.config.indexBooks || this.indexWanted.has(id) || this.bookIndex(id)) return
    this.indexWanted.add(id)
    this.indexChain = this.indexChain.then(async () => {
      try {
        await this.buildIndex(id)
      } catch (e) {
        this.deps.log({ event: 'book_index_failed', id: id.slice(0, 12), error: String(e).slice(0, 300) })
      } finally {
        this.indexWanted.delete(id)
      }
    })
  }

  private async buildIndex(id: string): Promise<void> {
    if (this.bookIndex(id)) return
    const pdf = this.rulebooks.get(id)
    if (!pdf) return
    const rb = await this.parsed.get(pdf)
    const index = await buildBookIndex(this.jsonConfig, pdf, rb.pageTexts, rb.pageTexts[0]?.trim().split('\n')[0]?.slice(0, 80) || 'rulebook')
    // The bytes may have changed meanwhile (OCR'd copy): then this index is stale and the next one follows.
    const entry = { bytes: this.bytesHash(id, pdf), index }
    this.indexes.set(id, entry)
    this.disk?.writeIndex(id, entry)
    const u = engineUsage(index.usage, index.model)
    const cost = costUSD(u)
    this.deps.record({ client: 'server:index', status: 200, durationMs: index.ms, usage: u, costUSD: cost })
    this.deps.log({ event: 'book_index', id: id.slice(0, 12), pages: index.pageCount, figures: index.pages.reduce((n, p) => n + p.figures.length, 0), durationMs: index.ms, costUSD: cost })
  }

  /** Resolves when every book asked for is indexed (tests). */
  indexed(): Promise<void> {
    return this.indexChain
  }

  /** The set's glossary: from disk, or built once in the background (null until then, and if it fails). */
  private glossary(key: string, gameTitle: string, outline: string): Promise<Glossary | null> | Glossary | null {
    const known = this.glossaries.get(key)
    if (known) return known
    const onDisk = this.disk?.readGlossary<Glossary>(key)
    if (onDisk && onDisk.version === glossaryVersion) {
      const p = Promise.resolve(onDisk)
      this.glossaries.set(key, p)
      return onDisk
    }
    const p = (async () => {
      try {
        const g = await buildGlossary(this.jsonConfig, gameTitle, outline)
        this.disk?.writeGlossary(key, g)
        const u = engineUsage(g.usage, g.model)
        this.deps.record({ client: 'server:index', status: 200, durationMs: g.ms, usage: u, costUSD: costUSD(u) })
        this.deps.log({ event: 'glossary', key: key.slice(0, 12), entries: g.entries.length, durationMs: g.ms, costUSD: costUSD(u) })
        return g
      } catch (e) {
        this.deps.log({ event: 'glossary_failed', key: key.slice(0, 12), error: String(e).slice(0, 300) })
        this.glossaries.delete(key)
        return null
      }
    })()
    this.glossaries.set(key, p)
    return null
  }

  /** The set's glossary if it is already built (memory or disk); never builds one. */
  private async builtGlossary(key: string): Promise<Glossary | null> {
    const known = this.glossaries.get(key)
    if (known) return Promise.race([known, Promise.resolve(null)])
    const onDisk = this.disk?.readGlossary<Glossary>(key)
    return onDisk && onDisk.version === glossaryVersion ? onDisk : null
  }

  /** The books' game index, when every book is indexed; its glossary once built (the first answers go without). */
  private async gameIndex(refs: BookRef[], gameTitle: string, d: { contents: RulebookContents; rulebook: RulebookIndex }): Promise<GameIndex | null> {
    if (!this.deps.config.indexBooks) return null
    const books = []
    for (const [i, r] of refs.entries()) {
      const index = this.bookIndex(r.id)
      if (!index || index.pageCount !== d.contents.parts[i]?.pageCount) {
        this.wantIndex(r.id)
        return null
      }
      books.push({ title: r.title, role: r.role, index })
    }
    const key = GameIndex.key(gameTitle, refs).slice(0, 32)
    const cached = this.gameIndexes.get(d.rulebook)
    if (cached?.glossary) return cached.index
    const bare = cached?.index ?? new GameIndex(d.rulebook, d.contents, books, null)
    const g = this.glossary(key, gameTitle || refs[0]!.title, bare.outline())
    const ready = g instanceof Promise ? await Promise.race([g, Promise.resolve(null)]) : g
    const index = ready ? new GameIndex(d.rulebook, d.contents, books, ready.entries) : bare
    // Per joined document (a new one when a book's bytes change): built once with its glossary.
    this.gameIndexes.set(d.rulebook, { index, glossary: !!ready })
    return index
  }

  /** `pdf`, or its shrunk copy when it's big (parsed either way; the original must already parse). */
  private async shrink(pdf: Uint8Array, rulebook: RulebookIndex, client: string) {
    const c = this.deps.config
    const started = Date.now()
    const s = await shrinkPDF(pdf, rulebook, { shrinker: this.deps.shrinker ?? null, aboveBytes: c.shrinkAboveBytes, parse: (p) => this.parsed.get(p) })
    if (s.outcome !== 'small') this.deps.log({ event: 'shrink', client, outcome: s.outcome, bytes: pdf.length, keptBytes: s.pdf.length, durationMs: Date.now() - started })
    return s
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
        if (pdfs.length === 1) return { pdf: joined.pdf, contents: joined.contents, rulebook: await this.parsed.get(joined.pdf) }
        // The books were parsed when they arrived: their pages, end to end, are the joined document's.
        const parts = await Promise.all(pdfs.map((p) => this.parsed.get(p)))
        return { pdf: joined.pdf, contents: joined.contents, rulebook: new RulebookIndex(joined.pdf, parts.flatMap((r) => r.pages)) }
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
      if (!has && req.method === 'HEAD') this.deps.log({ event: 'rulebook_missing', client, id: id.slice(0, 12), known: this.everSeen.has(id) })
      // A book kept from before languages were detected gets one now (the app asks after it opens a game).
      const language = has ? await this.language(id) : null
      res.writeHead(has ? 200 : 404, { 'content-type': 'application/json', ...(language ? { 'x-rulebook-language': language } : {}) })
      res.end(req.method === 'GET' ? JSON.stringify({ id, present: has, ...(has ? { ocr: this.ocrStatus(id), language } : {}) }) : undefined)
      return true
    }
    if (req.method === 'DELETE' && head) {
      this.rulebooks.delete(head[1]!)
      this.languages.delete(head[1]!)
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
      const started = Date.now()
      const pdf = new Uint8Array(await readBody(req, this.deps.config.maxPDFBytes))
      const receivedMs = Date.now() - started
      // The app knows the book by the sha256 of what it sent, whatever the server keeps.
      const id = sha256(pdf)
      let kept = this.rulebooks.get(id)
      let pages: number
      if (kept) {
        pages = (await this.parsed.get(kept)).pageCount
      } else {
        let rulebook: RulebookIndex
        try {
          rulebook = await this.parsed.get(pdf)
        } catch {
          throw new HttpError(422, 'invalid_request_error', 'Not a readable PDF')
        }
        const s = await this.shrink(pdf, rulebook, client)
        kept = s.pdf
        pages = s.rulebook.pageCount
        this.rulebooks.put(kept, id)
      }
      const known = this.everSeen.has(id)
      this.everSeen.add(id)
      this.ocr.add(id, kept)
      if (!this.ocr.enabled) this.wantIndex(id)
      const language = await this.language(id)
      // receivedMs: the upload itself (the body arriving); durationMs adds parsing and shrinking. known: the server
      // had this book before (expired or restarted since), so the app sent it again.
      this.deps.log({ event: 'rulebook', client, id: id.slice(0, 12), bytes: pdf.length, keptBytes: kept.length, pages, receivedMs, durationMs: Date.now() - started, known, language })
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ id, pages, ocr: this.ocrStatus(id), language }))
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
    if (req.method === 'POST' && path === '/v1/rulebooks/glossary') {
      const b = await readJSON(req)
      const gameTitle = typeof b.gameTitle === 'string' ? b.gameTitle.slice(0, 200) : ''
      const g = await this.builtGlossary(GameIndex.key(gameTitle, books(b.books)).slice(0, 32))
      const entries = g?.entries ?? []
      const terms = [...new Set([...entries.map((e) => e.means), ...entries.flatMap((e) => e.says)])]
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ terms }))
      return true
    }
    if (req.method === 'POST' && path === '/v1/answer') {
      await this.answer(req, res, client)
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/search') {
      await this.search(req, res, client)
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/import') {
      await this.importBook(req, res, client)
      return true
    }
    if (req.method === 'POST' && path === '/v1/rulebooks/fetch') {
      await this.fetchBook(req, res, client)
      return true
    }
    return false
  }

  /** Find Online (#57): Claude searches the web for the game's official rulebooks; checked rows stream back. */
  private async search(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const started = Date.now()
    const b = await readJSON(req)
    const query = typeof b.query === 'string' ? b.query.replace(/\s+/g, ' ').trim() : ''
    if (!query || query.length > 300) throw new HttpError(400, 'invalid_request_error', 'query: 1 to 300 characters')
    // The language the players want (#102), as the device's ISO 639-1 code; absent: English.
    const language = b.language === undefined || b.language === null ? null : languageCode(b.language)
    if (language === null && b.language !== undefined && b.language !== null) throw new HttpError(400, 'invalid_request_error', 'language: an ISO 639-1 code')
    const c = this.deps.config
    const search = new RulebookSearch(
      defaultSearchOptions({ apiKey: c.anthropicApiKey, baseURL: c.anthropicBaseURL, anthropicVersion: c.anthropicVersion, model: c.searchModel, effort: c.searchEffort }),
    )
    const abort = new AbortController()
    res.on('close', () => abort.abort())
    let opened = false
    let status = 200
    let rows = 0
    const open = (): void => {
      if (opened) return
      res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' })
      opened = true
    }
    const write = async (e: unknown): Promise<void> => {
      open()
      if (!res.write(JSON.stringify(e) + '\n')) await new Promise((r) => res.once('drain', r))
    }
    try {
      for await (const e of search.events(query, abort.signal, language)) {
        if (abort.signal.aborted) break
        if (e.type === 'row') rows++
        await write(e)
      }
      if (!abort.signal.aborted) await write({ type: 'done', rows })
    } catch (e) {
      if (!abort.signal.aborted) {
        if (!opened && e instanceof SearchAPIError && e.status >= 400) {
          // Before any row: Anthropic's error in its own shape (429/529 → the app's "try again"), like /v1/answer.
          status = e.status
          let body = e.body
          try {
            JSON.parse(body)
          } catch {
            body = JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'The search failed' } })
          }
          res.writeHead(status, { 'content-type': 'application/json', ...(e.retryAfter ? { 'retry-after': e.retryAfter } : {}) })
          res.end(body)
        } else {
          status = 502
          await write({ type: 'error', code: 'search_stopped', message: 'The search stopped early. Try again.' })
        }
      }
      this.deps.log({ event: 'search_error', client, error: String(e).slice(0, 300) })
    } finally {
      if (!res.writableEnded) res.end()
      const u = { ...search.usage, model: search.usage.model ?? c.searchModel }
      const cost = costUSD(u)
      const durationMs = Date.now() - started
      this.deps.record({ client, status, durationMs, usage: u, costUSD: cost })
      const reasons: Record<string, number> = {}
      for (const r of search.parser.rejected) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1
      this.deps.log({ event: 'search', client, status, language, rows, rejected: reasons, stopReason: search.stopReason, webFetches: search.webFetches, durationMs, costUSD: cost, ...u })
    }
  }

  /** Find Online (#57): one ticked row → the server downloads the PDF, checks it and keeps it like an upload. */
  /** Downloads one ticked row and checks it (a PDF, under the cap, readable, the game's or the book's); throws
   *  `FetchRefused` with the row's message. `onStep` hears the download's progress. */
  private async download(b: Record<string, unknown>, client: string, signal?: AbortSignal, onProgress?: (bytes: number, total: number) => void) {
    const c = this.deps.config
    if (typeof b.url !== 'string' || b.url.length > 2000) throw new HttpError(400, 'invalid_request_error', 'url required')
    const url = b.url
    const names = [b.game, b.title].filter((s): s is string => typeof s === 'string' && s.trim() !== '').map((s) => s.slice(0, 200))
    let pdf: Uint8Array
    let finalURL: string
    try {
      ;({ bytes: pdf, finalURL } = await downloadPDF(url, {
        maxBytes: Math.min(c.fetchMaxBytes, c.maxPDFBytes),
        maxRedirects: 4,
        timeoutMs: 60_000,
        isAllowedAddress: this.deps.isAllowedAddress,
        signal,
        onProgress,
      }))
    } catch (e) {
      if (e instanceof FetchRefused) this.deps.log({ event: 'fetch_refused', client, reason: e.message.slice(0, 200) })
      throw e
    }
    let rulebook: RulebookIndex
    try {
      rulebook = await this.parsed.get(pdf)
    } catch {
      throw new FetchRefused('unreadable_pdf', 'Not a readable PDF', 422)
    }
    const firstPages = rulebook.pageTexts.slice(0, 2).join(' ')
    if (names.length > 0 && !matchesBook(names, firstPages, finalURL) && !matchesBook(names, firstPages, url)) {
      this.deps.log({ event: 'fetch_refused', client, reason: 'title mismatch' })
      throw new FetchRefused('wrong_game', `Doesn't look like ${names[0]}'s rules`, 422, { params: { game: names[0] ?? '' } })
    }
    return { pdf, rulebook, finalURL }
  }

  /** Find Online (#57): one ticked row → the server downloads the PDF, checks it and keeps it like an upload. */
  private async fetchBook(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const b = await readJSON(req)
    let got: Awaited<ReturnType<EngineRoutes['download']>>
    try {
      got = await this.download(b, client)
    } catch (e) {
      // `site_blocked`: the app offers to open the link in the browser instead.
      if (e instanceof FetchRefused) throw new HttpError(e.status, e.openInBrowser ? 'site_blocked' : 'invalid_request_error', e.userMessage, { code: e.code, params: e.params })
      throw e
    }
    const downloaded = got.pdf.length
    const { pdf, rulebook } = await this.shrink(got.pdf, got.rulebook, client)
    const id = this.rulebooks.put(pdf)
    this.ocr.add(id, pdf)
    const language = await this.language(id)
    this.deps.log({ event: 'rulebook', client, id: id.slice(0, 12), bytes: downloaded, keptBytes: pdf.length, pages: rulebook.pageCount, source: new URL(got.finalURL).hostname, language })
    res.writeHead(200, {
      'content-type': 'application/pdf',
      'content-length': String(pdf.length),
      'x-rulebook-id': id,
      'x-rulebook-pages': String(rulebook.pageCount),
      'x-ocr-state': this.ocrStatus(id).state,
      ...(language ? { 'x-rulebook-language': language } : {}),
    })
    res.end(pdf)
  }

  /** How long the import waits for the first pages to be read (OCR) before it goes on with what it has. */
  static readWaitMs = 90_000

  /** Find Online, S15 (#57): one ticked row through every step, each reported as it happens: download, shrink
   *  (big files), read (the first pages' text, OCR'd when needed), sorted (the search's game and role, with the first
   *  pages' text), ready. The app then takes the bytes from /pdf. */
  private async importBook(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const b = await readJSON(req)
    if (typeof b.url !== 'string' || b.url.length > 2000) throw new HttpError(400, 'invalid_request_error', 'url required')
    const abort = new AbortController()
    res.on('close', () => abort.abort())
    res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-cache', 'x-accel-buffering': 'no' })
    const send = (line: Record<string, unknown>): void => {
      if (!abort.signal.aborted) res.write(JSON.stringify(line) + '\n')
    }
    let at = 'download'
    let id: string | null = null
    try {
      let last = 0
      const got = await this.download(b, client, abort.signal, (bytes, total) => {
        // A line every ~2% (or 256 KB without a size): enough for a progress bar.
        if (bytes - last >= (total > 0 ? total / 50 : 262_144)) {
          last = bytes
          send({ step: 'download', bytes, total })
        }
      })
      send({ step: 'downloaded', bytes: got.pdf.length })
      at = 'shrink'
      const shrunk = await this.shrink(got.pdf, got.rulebook, client)
      send(shrunk.outcome === 'shrunk' ? { step: 'shrink', from: got.pdf.length, to: shrunk.pdf.length } : { step: 'shrink', skipped: true })
      if (abort.signal.aborted) return
      at = 'read'
      id = this.rulebooks.put(shrunk.pdf)
      this.ocr.add(id, shrunk.pdf)
      this.ocr.want(id)
      send({ step: 'read', done: false })
      const firstPages = await this.firstPages(id, shrunk.rulebook, abort.signal)
      if (abort.signal.aborted) return
      at = 'sort'
      const title = typeof b.title === 'string' && b.title.trim() ? b.title.trim().slice(0, 200) : null
      const game = typeof b.game === 'string' && b.game.trim() ? b.game.trim().slice(0, 200) : null
      // A scanned book has no text yet but its OCR'd first pages: they give its language until OCR has read it all.
      const language = (await this.language(id)) ?? detectLanguage([firstPages])
      send({ step: 'sorted', game, role: b.role === 'add_on' ? 'add_on' : 'core', title, firstPages, language })
      send({ step: 'ready', id, pages: shrunk.rulebook.pageCount, bytes: shrunk.pdf.length, language })
      this.deps.log({ event: 'rulebook', client, id: id.slice(0, 12), bytes: got.pdf.length, keptBytes: shrunk.pdf.length, pages: shrunk.rulebook.pageCount, source: new URL(got.finalURL).hostname, via: 'import', language })
    } catch (e) {
      if (e instanceof FetchRefused) {
        send({ step: 'failed', at, code: e.code, params: e.params, message: e.userMessage, openInBrowser: e.openInBrowser })
      } else if (e instanceof HttpError) {
        send({ step: 'failed', at, code: 'bad_request', message: e.message, openInBrowser: false })
      } else {
        this.deps.log({ event: 'import_error', client, at, error: String(e).slice(0, 300) })
        send({ step: 'failed', at, code: 'failed', message: "Couldn't process it. Try again.", openInBrowser: false })
      }
    } finally {
      // Cancelled once it was stored: forget it again.
      if (abort.signal.aborted && id) this.rulebooks.delete(id)
      if (!res.writableEnded) res.end()
    }
  }

  /** The first pages' text: the text layer, or once OCR has read them; what there is after `readWaitMs`. */
  private async firstPages(id: string, rulebook: RulebookIndex, signal: AbortSignal): Promise<string> {
    const own = rulebook.pageTexts.slice(0, leadPages).join('\n').trim().slice(0, firstPagesLimit)
    const end = Date.now() + EngineRoutes.readWaitMs
    while (!signal.aborted && Date.now() < end) {
      const s = this.ocrStatus(id)
      if (s.state === 'none' || s.state === 'off' || s.state === 'failed') return own
      if (s.firstPages !== undefined) return s.firstPages || own
      await new Promise((r) => setTimeout(r, 250))
    }
    return own
  }

  private async answer(req: IncomingMessage, res: ServerResponse, client: string): Promise<void> {
    const started = Date.now()
    const b = await readJSON(req)
    const c = this.deps.config
    if (typeof b.question !== 'string' || !b.question.trim() || b.question.length > 2000) throw new HttpError(400, 'invalid_request_error', 'question: 1 to 2000 characters')
    const model = typeof b.model === 'string' ? b.model : 'claude-sonnet-5-5'
    const answerLanguage = b.language === undefined || b.language === null ? null : languageCode(b.language)
    if (b.language != null && !answerLanguage) throw new HttpError(400, 'invalid_request_error', 'language: an ISO 639-1 code ("fr")')
    if (!c.allowedModels.has(model)) throw new HttpError(400, 'invalid_request_error', `model ${model} is not allowed`)
    const refs = books(b.books)
    const gameTitle = typeof b.gameTitle === 'string' ? b.gameTitle.slice(0, 200) : ''
    const t0 = Date.now()
    const d = await this.document(refs, gameTitle, strings(b.notInPlay, 'notInPlay'))
    // Stage timings (ms since the request started), logged with the answer: docs/index-report.md.
    const timing: Record<string, number> = { documentMs: Date.now() - t0, readMs: t0 - started }
    let highlightMs = 0
    const ocrPending = refs.map((r) => this.ocrStatus(r.id).state).filter((s) => s === 'checking' || s === 'queued' || s === 'reading').length
    const index = b.pages === 'auto' ? null : await this.gameIndex(refs, gameTitle, d)
    const pages: PageSelectionMode =
      b.pages === 'auto'
        ? { kind: 'automatic', options: defaultSelectionOptions() }
        : index
          ? { kind: 'index', options: defaultIndexOptions({ singleBookAsPDF: !c.indexWholeText }) }
          : { kind: 'full' }
    timing.indexMs = Date.now() - started - timing.documentMs! - timing.readMs!
    const events = this.provider(model).answer({
      pdf: d.pdf,
      documentTitle: d.contents.gameTitle || refs[0]!.title,
      question: b.question,
      history: history(b.history),
      pageSelection: pages,
      rulebook: d.rulebook,
      contents: d.contents.needsPromptNote ? d.contents : null,
      index,
      answerLanguage,
    })
    let closed = false
    res.on('close', () => (closed = true))
    let usage: Usage | null = null
    let status = 200
    let opened = false
    let retrieval: Record<string, unknown> = {}
    let routeUsage: Usage | null = null
    const matcher = matcherHighlighter(d.rulebook.matcher)
    const highlighter = {
      highlight: (e: Parameters<typeof matcher.highlight>[0]) => {
        const h0 = performance.now()
        try {
          return matcher.highlight(e)
        } finally {
          highlightMs += performance.now() - h0
        }
      },
    }
    const mark = (k: string): void => {
      timing[k] ??= Date.now() - started
    }
    try {
      for await (const e of withHighlights(events, highlighter)) {
        if (e.type === 'first_token') mark('firstTokenMs')
        else if (e.type === 'verdict') mark('verdictMs')
        else if (e.type === 'step' && e.index === 0) mark('step1Ms')
        else if (e.type === 'highlight' && e.target.kind === 'step' && e.target.step === 0) mark('highlight1Ms')
        else if (e.type === 'completed') {
          mark('completedMs')
          const ri = e.result.retrieval
          if (ri) {
            retrieval = {
              pagesSent: ri.selection.isFullDocument ? d.rulebook.pageCount : ri.selection.pages.length,
              prepareMs: Math.round(ri.prepareSeconds * 1000),
              excerptBytes: ri.excerptBytes,
              fellBack: ri.fellBackToFullDocument || ri.fallbackAfterSeconds !== null,
              ...(ri.selection.reason ? { reason: ri.selection.reason } : {}),
              ...(ri.strategy ? { strategy: ri.strategy } : {}),
              ...(ri.route ? { routeMs: Math.round(ri.route.seconds * 1000) } : {}),
            }
            routeUsage = ri.route ? engineUsage(ri.route.usage, ri.route.model) : null
          }
        }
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
      // The page router's call is its own model: its own row.
      if (routeUsage) this.deps.record({ client, status, durationMs: (retrieval.routeMs as number) ?? 0, usage: routeUsage, costUSD: costUSD(routeUsage) })
      this.deps.log({
        event: 'answer',
        client,
        status,
        completed: usage !== null,
        durationMs,
        costUSD: cost,
        ...u,
        books: refs.length,
        pageCount: d.rulebook.pageCount,
        documentBytes: d.pdf.length,
        pagesMode: pages.kind,
        followUp: (Array.isArray(b.history) && b.history.length > 0) || undefined,
        ocrPending: ocrPending || undefined,
        ...timing,
        highlightMs: Math.round(highlightMs),
        pagesSent: d.rulebook.pageCount,
        ...retrieval,
      })
    }
  }
}
