import { createHash } from 'node:crypto'
import type { RulebookContents } from '../books/contents.ts'
import {
  defaultSelectionOptions,
  fullSelection,

  type PageSelection,
  type PageSelectionMode,
  type PageSelectionOptions,
  resolveModelPage,
} from '../retrieval/pageIndex.ts'
import { RulebookIndex } from '../retrieval/rulebook.ts'
import { type Answer, type Branch, type Evidence, mapEvidence, type Step, type Turn } from './contract.ts'
import { answerSchema, jsonSystem } from './prompts.ts'
import { addUsage, type AnswerEvent, ClaudeAPIError, type RetrievalInfo, SSEAnswerParser, type TokenUsage } from './stream.ts'

// Ports of Core's ClaudeProvider and PageSelectingProvider (json evidence mode). Answering needs the rulebook's
// page *text* (to rank pages and to check excerpt page numbers) but no geometry: highlights are a separate step
// (`highlights.ts`).

export type Credential = { kind: 'apiKey'; key: string } | { kind: 'appToken'; token: string }

export interface ClaudeConfig {
  credential: Credential
  model: string
  effort: string
  maxTokens: number
  useSchema: boolean
  useFallbacks: boolean
  baseURL: string
  /** Idle timeout for the stream, seconds. */
  requestTimeout: number
  cacheTTL: '5m' | '1h'
}

export const defaultConfig = (credential: Credential, c: Partial<ClaudeConfig> = {}): ClaudeConfig => ({
  credential,
  model: 'claude-sonnet-5-5',
  effort: 'low',
  maxTokens: 16000,
  useSchema: true,
  useFallbacks: true,
  baseURL: 'https://api.anthropic.com',
  requestTimeout: 120,
  cacheTTL: '1h',
  ...c,
})

export interface AnswerRequest {
  pdf: Uint8Array
  documentTitle: string
  question: string
  history: Turn[]
  pageSelection: PageSelectionMode
  /** Prebuilt index of `pdf`; built and cached when absent. */
  rulebook?: RulebookIndex | null
  /** Several books (S13) or add-ons not in play; null = one rulebook and nothing else. */
  contents?: RulebookContents | null
}

/** Largest PDF sent whole (32 MB request limit, base64 adds a third). */
export const maxDocumentBytes = 22_000_000
const fallbackModels = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-opus-5', 'claude-fable-5-2', 'claude-fable-5-1'])

export interface Excerpt {
  selection: PageSelection
  note: string
  pdf: Uint8Array | null
  text: string | null
}

const excerptBytes = (e: Excerpt): number => e.pdf?.length ?? Buffer.byteLength(e.text ?? '', 'utf8')
const isOversize = (r: AnswerRequest): boolean => r.pdf.length > maxDocumentBytes

/** Parsed rulebooks by content hash (a few, most recent): passed in, so the state is visible. */
export class RulebookCache {
  private readonly entries = new Map<string, Promise<RulebookIndex>>()
  private readonly capacity: number

  constructor(capacity = 4) {
    this.capacity = capacity
  }

  get(pdf: Uint8Array): Promise<RulebookIndex> {
    const key = createHash('sha256').update(pdf).digest('hex')
    let r = this.entries.get(key)
    if (r) {
      this.entries.delete(key)
      this.entries.set(key, r)
      return r
    }
    r = RulebookIndex.open(pdf)
    this.entries.set(key, r)
    if (this.entries.size > this.capacity) this.entries.delete(this.entries.keys().next().value!)
    return r
  }
}

export const oversizeOptions: PageSelectionOptions = defaultSelectionOptions({
  topK: 6,
  neighbors: 1,
  maxPages: 16,
  fullIfCoverage: 2,
  fallbackOnNotCovered: false,
})

export function effectiveSelection(r: AnswerRequest): PageSelectionMode {
  if (!isOversize(r)) return r.pageSelection
  const s = r.pageSelection
  if (s.kind === 'full') return { kind: 'automatic', options: oversizeOptions }
  if (s.kind === 'automatic') {
    return {
      kind: 'automatic',
      options: { ...s.options, fallbackOnNotCovered: false, fullIfCoverage: 2, maxPages: s.options.maxPages ?? oversizeOptions.maxPages },
    }
  }
  return s
}

export class ClaudeProvider {
  readonly config: ClaudeConfig
  readonly rulebooks: RulebookCache

  constructor(config: ClaudeConfig, rulebooks = new RulebookCache()) {
    this.config = config
    this.rulebooks = rulebooks
  }

  private get useFallbacks(): boolean {
    return this.config.useFallbacks && fallbackModels.has(this.config.model)
  }

  // MARK: Request

  /** Same bytes as Core's `requestBody(for:excerpt:)` (stable prompt-cache prefix). */
  requestBody(r: AnswerRequest, excerpt: Excerpt | null = null): string {
    const cc = this.config.cacheTTL === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' }
    const first: unknown[] = []
    if (r.contents?.needsPromptNote) first.push({ type: 'text', text: r.contents.promptNote })
    if (excerpt?.text != null) {
      first.push({ type: 'text', text: excerpt.note })
      first.push({ type: 'text', text: excerpt.text, cache_control: cc })
    } else {
      const data = excerpt?.pdf ?? r.pdf
      if (excerpt) first.push({ type: 'text', text: excerpt.note })
      first.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(data).toString('base64') },
        title: excerpt ? `${r.documentTitle} (excerpt)` : r.documentTitle,
        cache_control: cc,
      })
    }
    const messages: unknown[] = []
    const turns: [string, string | null][] = [...r.history.map((t) => [t.question, t.rawAssistantText] as [string, string]), [r.question, null]]
    turns.forEach(([q, a], i) => {
      if (i === 0) messages.push({ role: 'user', content: [...first, { type: 'text', text: q }] })
      else messages.push({ role: 'user', content: q })
      if (a !== null) messages.push({ role: 'assistant', content: a })
    })
    const outputConfig: Record<string, unknown> = { effort: this.config.effort }
    if (this.config.useSchema) outputConfig.format = { type: 'json_schema', schema: answerSchema }
    const body: Record<string, unknown> = {
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      stream: true,
      system: jsonSystem,
      output_config: outputConfig,
      cache_control: cc,
      messages,
    }
    if (this.useFallbacks) body.fallbacks = 'default'
    return JSON.stringify(body)
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'content-type': 'application/json', 'anthropic-version': '2026-10-21' }
    if (this.config.credential.kind === 'apiKey') h['x-api-key'] = this.config.credential.key
    else h.authorization = `Bearer ${this.config.credential.token}`
    if (this.useFallbacks) h['anthropic-beta'] = 'server-side-fallback-2026-07-01'
    return h
  }

  // MARK: Streaming

  /** One streamed request. Breaking out of the loop drops the connection; `usage` holds what was seen. */
  call(body: string): StreamCall {
    return new StreamCall(`${this.config.baseURL.replace(/\/+$/, '')}/v1/messages`, this.headers(), body, this.config.model, this.config.requestTimeout)
  }

  /** The answer for `original`: the full PDF, or (page selection, or a document too large to send whole) an
   *  excerpt, with pages mapped back and a full-PDF retry when the excerpt says not_covered. */
  async *answer(original: AnswerRequest): AsyncGenerator<AnswerEvent> {
    const r: AnswerRequest = { ...original, pageSelection: effectiveSelection(original) }
    if (r.pageSelection.kind === 'full') {
      yield* this.call(this.requestBody(r)).events()
      return
    }
    yield* this.answerWithSelection(r)
  }

  async prepareExcerpt(r: AnswerRequest): Promise<{ excerpt: Excerpt | null; selection: PageSelection | null; options: PageSelectionOptions; book: RulebookIndex | null }> {
    let options = defaultSelectionOptions({ fallbackOnNotCovered: false })
    let book: RulebookIndex | null = null
    try {
      book = r.rulebook ?? (await this.rulebooks.get(r.pdf))
    } catch {
      return { excerpt: null, selection: null, options, book: null }
    }
    let selection: PageSelection
    const mode = r.pageSelection
    if (mode.kind === 'full') return { excerpt: null, selection: null, options, book }
    if (mode.kind === 'automatic') {
      options = mode.options
      selection = book.select(r.question, r.history, mode.options)
    } else {
      options = { ...options, representation: mode.representation }
      selection = book.selection(mode.pages)
    }
    if (selection.isFullDocument && isOversize(r)) {
      const cap = options.maxPages ?? oversizeOptions.maxPages ?? 16
      const pages = selection.ranked.length === 0 ? Array.from({ length: Math.min(cap, book.pageCount) }, (_, i) => i + 1) : selection.ranked.slice(0, cap)
      selection = {
        ...book.selection(pages),
        ranked: selection.ranked,
        confidence: selection.confidence,
        reason: 'document too large to send whole' + (selection.reason ? ` (${selection.reason})` : ''),
      }
    }
    if (selection.isFullDocument) return { excerpt: null, selection, options, book }
    const note = book.excerptNote(selection, r.documentTitle, options.fallbackOnNotCovered)
    if (options.representation === 'pdf') {
      return { excerpt: { selection, note, pdf: await book.excerptPDF(selection), text: null }, selection, options, book }
    }
    return { excerpt: { selection, note, pdf: null, text: book.excerptText(selection, r.documentTitle) }, selection, options, book }
  }

  private async *answerWithSelection(r: AnswerRequest): AsyncGenerator<AnswerEvent> {
    const start = performance.now()
    const { excerpt, selection, options, book } = await this.prepareExcerpt(r)
    const info: RetrievalInfo = {
      selection: selection ?? fullSelection(0, 'PDF could not be parsed'),
      representation: options.representation,
      excerptBytes: excerpt ? excerptBytes(excerpt) : r.pdf.length,
      prepareSeconds: (performance.now() - start) / 1000,
      fellBackToFullDocument: false,
      fallbackAfterSeconds: null,
      discardedUsage: null,
      remappedPages: 0,
    }
    if (!excerpt) {
      for await (const e of this.call(this.requestBody(r)).events()) {
        yield e.type === 'completed' ? { ...e, result: { ...e.result, retrieval: info } } : e
      }
      return
    }

    const sel = excerpt.selection
    const resolved = new Map<string, number>()
    const page = (e: Evidence): number => {
      const key = `${e.page}|${e.quote ?? ''}`
      let p = resolved.get(key)
      if (p === undefined) {
        p = book?.resolvePage(e, sel) ?? resolveModelPage(sel, e.page)
        resolved.set(key, p)
      }
      return p
    }
    const remapStep = (s: Step): Step => mapEvidence(s, (x) => ({ ...x, page: page(x) }))
    const remapBranch = (b: Branch): Branch => ({ ...b, steps: b.steps.map(remapStep) })
    const remap = (e: AnswerEvent): AnswerEvent => {
      if (e.type === 'evidence') return { ...e, evidence: { ...e.evidence, page: page(e.evidence) } }
      if (e.type === 'step') return { ...e, step: remapStep(e.step) }
      if (e.type === 'branch') return { ...e, branch: remapBranch(e.branch) }
      return e
    }

    const fallback = options.fallbackOnNotCovered
    const held: AnswerEvent[] = []
    let decided = !fallback
    let notCovered = false
    let sentFirstToken = false
    const first = this.call(this.requestBody(r, excerpt))
    for await (const raw of first.events()) {
      let e = remap(raw)
      if (e.type === 'completed') {
        const res = { ...e.result }
        if (res.answer) {
          const a: Answer = res.answer
          info.remappedPages = a.steps.flatMap((s) => s.evidence).filter((x) => page(x) !== x.page).length
          res.answer = { ...a, steps: a.steps.map(remapStep), branches: a.branches.map(remapBranch) }
        }
        if (res.answer?.confidence === 'not_covered' && fallback && !decided) {
          notCovered = true
          break
        }
        res.retrieval = { ...info }
        e = { type: 'completed', result: res }
      }
      if (e.type === 'first_token') {
        sentFirstToken = true
        yield e
        continue
      }
      if (!decided) {
        if (e.type === 'confidence') {
          if (e.confidence === 'not_covered') {
            notCovered = true
            break
          }
          decided = true
          yield* held.splice(0)
          yield e
        } else if (e.type === 'completed') {
          decided = true
          yield* held.splice(0)
          yield e
        } else {
          held.push(e)
        }
        continue
      }
      yield e
    }
    if (!notCovered) return

    // The excerpt did not settle it: re-ask with the full PDF.
    const usage1: TokenUsage = first.usage
    info.fellBackToFullDocument = true
    info.fallbackAfterSeconds = (performance.now() - start) / 1000
    info.discardedUsage = usage1
    for await (const e of this.call(this.requestBody(r)).events()) {
      if (e.type === 'first_token') {
        if (!sentFirstToken) {
          sentFirstToken = true
          yield e
        }
      } else if (e.type === 'completed') {
        yield { type: 'completed', result: { ...e.result, usage: addUsage(e.result.usage, usage1), retrieval: { ...info } } }
      } else {
        yield e
      }
    }
  }
}


export class StreamCall {
  private readonly parser: SSEAnswerParser
  private readonly url: string
  private readonly headers: Record<string, string>
  private readonly body: string
  private readonly idleTimeout: number

  constructor(url: string, headers: Record<string, string>, body: string, model: string, idleTimeoutSeconds: number) {
    this.url = url
    this.headers = headers
    this.body = body
    this.parser = new SSEAnswerParser(model)
    this.idleTimeout = idleTimeoutSeconds * 1000
  }

  get usage(): TokenUsage {
    return { ...this.parser.usage }
  }

  async *events(): AsyncGenerator<AnswerEvent> {
    const abort = new AbortController()
    let timer = setTimeout(() => abort.abort(new Error('idle timeout')), this.idleTimeout)
    const touch = (): void => {
      clearTimeout(timer)
      timer = setTimeout(() => abort.abort(new Error('idle timeout')), this.idleTimeout)
    }
    try {
      const res = await fetch(this.url, { method: 'POST', headers: this.headers, body: this.body, signal: abort.signal })
      if (res.status !== 200) {
        const text = await res.text()
        const ra = res.headers.get('retry-after')
        throw new ClaudeAPIError(res.status, text, ra !== null && Number.isFinite(Number(ra)) ? Number(ra) : null)
      }
      if (!res.body) throw new ClaudeAPIError(res.status, 'empty body')
      const decoder = new TextDecoder()
      let buf = ''
      for await (const chunk of res.body as AsyncIterable<Uint8Array>) {
        touch()
        buf += decoder.decode(chunk, { stream: true })
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).replace(/\r$/, '')
          buf = buf.slice(nl + 1)
          for (const e of this.parser.consume(line)) yield e
        }
      }
      buf += decoder.decode()
      if (buf) for (const e of this.parser.consume(buf.replace(/\r$/, ''))) yield e
      for (const e of this.parser.finish()) yield e
    } finally {
      clearTimeout(timer)
      abort.abort()
    }
  }
}
