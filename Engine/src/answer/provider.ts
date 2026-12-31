import { createHash } from 'node:crypto'
import type { RulebookContents } from '../books/contents.ts'
import {
  addedPagesNote,
  defaultSelectionOptions,
  excerptNote,
  fullSelection,
  type IndexAnswerOptions,
  type PageSelection,
  type PageSelectionMode,
  type PageSelectionOptions,
  resolveModelPage,
} from '../retrieval/pageIndex.ts'
import { RulebookIndex } from '../retrieval/rulebook.ts'
import type { ClaudeJSONConfig } from '../index/claudeJSON.ts'
import { type GameIndex, imageBlock, routePages } from '../index/gameIndex.ts'
import { type Answer, type Branch, type Evidence, mapEvidence, type Photo, type Step, type Turn } from './contract.ts'
import { ChatCompletionsAnswerParser, type OpenAICompatConfig, toChatCompletions } from './openai.ts'
import { answerSystem, photoNote, schemaFor } from './prompts.ts'
import { addUsage, type AnswerEvent, ClaudeAPIError, type RetrievalInfo, SSEAnswerParser, type TokenUsage } from './stream.ts'
import { ZoomingCall, type Zoomer, zoomTool } from './zoom.ts'

// Ports of Core's ClaudeProvider and PageSelectingProvider (json evidence mode). Answering needs the rulebook's
// page *text* (to rank pages and to check excerpt page numbers) but no geometry: highlights are a separate step
// (`highlights.ts`). Unlike Core, a conversation sent as excerpts is laid out append-only, each turn with the pages
// it added, so a follow-up reads the request before it from the prompt cache
// (docs/decisions/2026-12-05-append-only-excerpts.md).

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
  /** Evals only: answer through an OpenAI-compatible endpoint (open-weight models) instead of Claude. Text only:
   *  a request carrying a PDF fails. */
  openai?: OpenAICompatConfig | null
  /** The rulebook index's calls (the page router); default: Claude with `credential`. */
  router?: ClaudeJSONConfig | null
  /** A cheaper model answers first (`model`); this one takes over, with the same request, when the first answer
   *  trips one of `on` before its first step is shown: not_covered, inferred, or a quote in step 1 that isn't on
   *  the page it names. Its retries (wider pages, whole PDF) go to this model too. */
  escalation?: Escalation | null
  /** Cuts a piece out of a photo: with it, questions of the wider kinds can look at their photos up close. */
  zoom?: Zoomer | null
}

export type EscalationTrigger = 'not_covered' | 'inferred' | 'quote'
export interface Escalation {
  model: string
  on: EscalationTrigger[]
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
  /** Goes with the question: the table, a card… */
  photos?: Photo[]
  history: Turn[]
  pageSelection: PageSelectionMode
  /** Prebuilt index of `pdf`; built and cached when absent. */
  rulebook?: RulebookIndex | null
  /** Several books (S13) or add-ons not in play; null = one rulebook and nothing else. */
  contents?: RulebookContents | null
  /** The books' rule index (`index` page selection). */
  index?: GameIndex | null
  /** The language the answer is written in (#102): ISO 639-1, the app's language. Quotes stay in the book's. null:
   *  no instruction (evals, older apps). */
  answerLanguage?: string | null
  /** Asked out loud (Game Night): the answer has a `spoken_answer`. Its prompt cache is its own. */
  spoken?: boolean
  /** The client knows the other kinds of answer (setting up, points, `needs_more`). Its prompt cache is its own. */
  kinds?: boolean
}

/** Largest PDF sent whole (32 MB request limit, base64 adds a third). */
export const maxDocumentBytes = 22_000_000
const fallbackModels = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-opus-5', 'claude-fable-5-2', 'claude-fable-5-1'])

/** What goes with one turn's question: a note, then the pages (a PDF excerpt, or their text; neither: the note
 *  alone). */
export interface Excerpt {
  selection: PageSelection
  note: string
  pdf: Uint8Array | null
  text: string | null
  /** Text after the pages, outside the cached block (this turn's table-talk note when the pages are a prefix
   *  shared by every conversation on the books: the whole text). */
  after?: string
}

/** A retry after not_covered: its request, and the pages it carries (null: the whole PDF, pages as numbered). */
interface Fallback {
  kind: 'wider_text' | 'whole_pdf' | 'wide_pdf' | 'escalate'
  body: string
  selection: PageSelection | null
  /** The model it goes to (default: the configured one). */
  model?: string
  /** What sends the answer before it here (default: not_covered). */
  on?: EscalationTrigger[]
}

/** `body` with another model (the request is otherwise the same bytes, so that model's cache prefix holds). */
const withModel = (body: string, model: string): string => {
  const b = JSON.parse(body) as Record<string, unknown>
  b.model = model
  if (fallbackModels.has(model)) b.fallbacks = 'default'
  else delete b.fallbacks
  return JSON.stringify(b)
}

/** An excerpt conversation: one attachment per turn, history first and the question last (null or missing: the
 *  turn has none). `seen`: every page the request carries, for mapping evidence back to rulebook pages. */
export interface ConversationPlan {
  attachments: (Excerpt | null)[]
  seen: PageSelection
}

const ids = (photos: Photo[] = []): string[] => photos.map((p) => p.id)

/** What picks pages for later questions: "can I do this?" says nothing without its photos, its restatement does. */
const asSearch = (t: Turn): string => (t.photos?.length && t.answer?.restated_question) || t.question
const excerptBytes = (e: Excerpt): number => e.pdf?.length ?? Buffer.byteLength(e.text ?? '', 'utf8')
const planBytes = (p: ConversationPlan): number => p.attachments.reduce((n, e) => n + (e ? excerptBytes(e) : 0), 0)
const uniqueSorted = (pages: number[]): number[] => [...new Set(pages)].sort((a, b) => a - b)
const citedPages = (history: Turn[]): number[] =>
  uniqueSorted(history.flatMap((t) => t.answer?.steps.flatMap((s) => s.evidence.map((e) => e.page)) ?? []))

/** Each turn's pages minus those an earlier turn already sent (a page goes with the first turn that needed it). */
export function addedPages(turnPages: number[][]): { added: number[][]; seen: number[] } {
  const seen = new Set<number>()
  const added = turnPages.map((pages) => uniqueSorted(pages).filter((p) => !seen.has(p) && (seen.add(p), true)))
  return { added, seen: uniqueSorted([...seen]) }
}

/** The pages each turn of a conversation added, by transcript, per book: the router's picks can't be recomputed,
 *  and a follow-up has to lay the earlier turns out exactly as the request before it did. A miss (restart,
 *  eviction, a history window that moved) rebuilds them with BM25: one cache write, then stable again. */
export class ConversationMemory {
  private readonly books = new WeakMap<object, Map<string, number[][]>>()
  private readonly capacity: number

  constructor(capacity = 500) {
    this.capacity = capacity
  }

  static key(scope: string, history: Turn[], question: string, photos: Photo[] = []): string {
    return createHash('sha256').update(JSON.stringify([scope, history.map((t) => [t.question, t.rawAssistantText, ids(t.photos)]), question, ids(photos)])).digest('hex')
  }

  get(book: object, key: string): number[][] | undefined {
    return this.books.get(book)?.get(key)
  }

  set(book: object, key: string, added: number[][]): void {
    let m = this.books.get(book)
    if (!m) this.books.set(book, (m = new Map()))
    m.delete(key)
    m.set(key, added)
    if (m.size > this.capacity) m.delete(m.keys().next().value!)
  }
}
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
  if (r.pageSelection.kind === 'index') {
    if (r.index && r.index.pageCount === (r.rulebook?.pageCount ?? r.index.pageCount)) return r.pageSelection
    return effectiveSelection({ ...r, pageSelection: { kind: 'full' } })
  }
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
  /** Pages each excerpt conversation's turns added (the index path: the router's picks). */
  readonly conversations = new ConversationMemory()

  constructor(config: ClaudeConfig, rulebooks = new RulebookCache()) {
    this.config = config
    this.rulebooks = rulebooks
  }

  private get useFallbacks(): boolean {
    return this.config.useFallbacks && fallbackModels.has(this.config.model)
  }

  /** The model retries go to: the escalation's when there is one. */
  private get retryModel(): string {
    return this.config.escalation?.model ?? this.config.model
  }

  /** The escalation (first) and the retries for an answer sent as `body` with pages `sel`. */
  private chain(body: string, sel: PageSelection | null, retries: Fallback[]): Fallback[] {
    const e = this.config.escalation
    const m = this.retryModel
    const out: Fallback[] = []
    if (e && e.model !== this.config.model) out.push({ kind: 'escalate', body: withModel(body, e.model), selection: sel, model: e.model, on: e.on })
    for (const f of retries) out.push({ ...f, body: m === this.config.model ? f.body : withModel(f.body, m), model: m })
    return out
  }

  // MARK: Request

  /** The request for `r`. No plan: the full PDF first, then the conversation (Core's `requestBody(for:)` bytes).
   *  A plan: each turn's question comes after the pages that turn added, so the next follow-up repeats this
   *  request byte for byte and only appends (an excerpt before the history changed the prefix every question).
   *  A lone excerpt goes with the first turn (the oversize retry). */
  requestBody(r: AnswerRequest, plan: ConversationPlan | Excerpt | null = null): string {
    const cc = this.config.cacheTTL === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' }
    const attachments = plan === null ? null : 'attachments' in plan ? plan.attachments : [plan]
    const blocks = (e: Excerpt, marked: boolean): unknown[] => {
      const out: Record<string, unknown>[] = [{ type: 'text', text: e.note }]
      if (e.text != null) out.push({ type: 'text', text: e.text })
      else if (e.pdf) {
        out.push({
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(e.pdf).toString('base64') },
          title: `${r.documentTitle} (excerpt)`,
        })
      }
      if (marked) out[out.length - 1]!.cache_control = cc
      if (e.after) out.push({ type: 'text', text: e.after })
      return out
    }
    const messages: unknown[] = []
    const turns: [string, Photo[] | undefined, string | null][] = [...r.history.map((t) => [t.question, t.photos, t.rawAssistantText] as [string, Photo[] | undefined, string]), [r.question, r.photos, null]]
    turns.forEach(([q, photos, a], i) => {
      const content: unknown[] = []
      if (i === 0) {
        if (r.contents?.needsPromptNote) content.push({ type: 'text', text: r.contents.promptNote })
        if (!attachments) {
          content.push({
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(r.pdf).toString('base64') },
            title: r.documentTitle,
            cache_control: cc,
          })
        }
      }
      // An explicit marker on the first turn's pages; the top-level `cache_control` marks the end of each
      // request, which is what the next follow-up reads (2 breakpoints of the 4 allowed, one TTL).
      const added = attachments?.[i]
      if (added) content.push(...blocks(added, i === 0))
      if (photos?.length) content.push({ type: 'text', text: photoNote }, ...photos.map(imageBlock))
      messages.push({ role: 'user', content: content.length === 0 ? q : [...content, { type: 'text', text: q }] })
      if (a !== null) messages.push({ role: 'assistant', content: a })
    })
    const outputConfig: Record<string, unknown> = { effort: this.config.effort }
    if (this.config.useSchema) outputConfig.format = { type: 'json_schema', schema: schemaFor(r) }
    const body: Record<string, unknown> = {
      model: this.config.model,
      max_tokens: this.config.maxTokens,
      stream: true,
      // The answer language (#102) is the app's: the same for a whole conversation, so it can sit in the prefix.
      system: answerSystem(r.answerLanguage, r.spoken, r.kinds),
      output_config: outputConfig,
      cache_control: cc,
      messages,
    }
    if (this.useFallbacks) body.fallbacks = 'default'
    // Only in a conversation with photos: a tool changes the start of the request, and so its prompt cache.
    if (this.config.zoom && r.kinds && turns.some(([, photos]) => photos?.length)) body.tools = [zoomTool]
    return JSON.stringify(body)
  }

  private headers(model = this.config.model): Record<string, string> {
    const h: Record<string, string> = { 'content-type': 'application/json', 'anthropic-version': '2026-10-21' }
    if (this.config.credential.kind === 'apiKey') h['x-api-key'] = this.config.credential.key
    else h.authorization = `Bearer ${this.config.credential.token}`
    if (this.config.useFallbacks && fallbackModels.has(model)) h['anthropic-beta'] = 'server-side-fallback-2026-07-01'
    return h
  }

  // MARK: Streaming

  /** One streamed request. Breaking out of the loop drops the connection; `usage` holds what was seen. */
  call(body: string, model = this.config.model): Pick<StreamCall, 'events' | 'usage'> {
    const o = this.config.openai
    if (o) {
      const url = `${o.baseURL.replace(/\/+$/, '')}/chat/completions`
      const headers = { 'content-type': 'application/json', authorization: `Bearer ${o.apiKey}` }
      return new StreamCall(url, headers, toChatCompletions(body, this.config.model, o.extraBody), this.config.model, this.config.requestTimeout, new ChatCompletionsAnswerParser(this.config.model))
    }
    const send = (b: string, parser: SSEAnswerParser): StreamCall =>
      new StreamCall(`${this.config.baseURL.replace(/\/+$/, '')}/v1/messages`, this.headers(model), b, model, this.config.requestTimeout, parser)
    return this.config.zoom ? new ZoomingCall(body, model, this.config.zoom, send) : send(body, new SSEAnswerParser(model))
  }

  /** The answer for `original`: the full PDF, or (page selection, or a document too large to send whole) an
   *  excerpt, with pages mapped back and a full-PDF retry when the excerpt says not_covered. */
  async *answer(original: AnswerRequest): AsyncGenerator<AnswerEvent> {
    const r: AnswerRequest = { ...original, pageSelection: effectiveSelection(original) }
    if (r.pageSelection.kind === 'full') {
      if (this.config.escalation) {
        const info: RetrievalInfo = { selection: fullSelection(0), representation: 'pdf', excerptBytes: r.pdf.length, prepareSeconds: 0, fellBackToFullDocument: false, fallbackAfterSeconds: null, discardedUsage: null, remappedPages: 0 }
        const body = this.requestBody(r)
        yield* this.excerptStream(body, null, r.rulebook ?? null, info, performance.now(), this.chain(body, null, []))
        return
      }
      yield* this.call(this.requestBody(r)).events()
      return
    }
    if (r.pageSelection.kind === 'index') {
      yield* this.answerWithIndex(r, r.pageSelection.options)
      return
    }
    yield* this.answerWithSelection(r)
  }

  /** One turn's pages: what BM25 picks for `question` after `history` (a document too large to send whole is
   *  capped instead). Deterministic, so earlier turns are rebuilt from the history. */
  private turnSelection(book: RulebookIndex, question: string, history: Turn[], mode: PageSelectionMode, options: PageSelectionOptions, oversize: boolean): PageSelection {
    let selection: PageSelection
    if (mode.kind === 'automatic') {
      selection = book.select(question, history, mode.options)
    } else {
      const pages = mode.kind === 'pages' ? mode.pages : []
      selection = book.selection(pages)
      // Every page as text: the whole book's text layer instead of the PDF (index-eval's `fulltext`).
      if (selection.isFullDocument && mode.kind === 'pages' && mode.representation === 'text' && pages.length === book.pageCount) {
        selection = { ...selection, isFullDocument: false, reason: null }
      }
    }
    if (selection.isFullDocument && oversize) {
      const cap = options.maxPages ?? oversizeOptions.maxPages ?? 16
      const pages = selection.ranked.length === 0 ? Array.from({ length: Math.min(cap, book.pageCount) }, (_, i) => i + 1) : selection.ranked.slice(0, cap)
      selection = {
        ...book.selection(pages),
        ranked: selection.ranked,
        confidence: selection.confidence,
        reason: 'document too large to send whole' + (selection.reason ? ` (${selection.reason})` : ''),
      }
    }
    return selection
  }

  /** BM25 page selection over the conversation: each turn's pages rebuilt from the history, minus those an
   *  earlier turn sent. No plan: send the full PDF (no selection, or some turn needed the whole book; that layout
   *  is stable too). `current`: the question's own selection. */
  async prepareConversation(r: AnswerRequest): Promise<{ plan: ConversationPlan | null; current: PageSelection | null; options: PageSelectionOptions; book: RulebookIndex | null }> {
    let options = defaultSelectionOptions({ fallbackOnNotCovered: false })
    let book: RulebookIndex
    try {
      book = r.rulebook ?? (await this.rulebooks.get(r.pdf))
    } catch {
      return { plan: null, current: null, options, book: null }
    }
    const mode = r.pageSelection
    if (mode.kind === 'full' || mode.kind === 'index') return { plan: null, current: null, options, book }
    options = mode.kind === 'automatic' ? mode.options : { ...options, representation: mode.representation }
    const questions = [...r.history.map((t) => t.question), r.question]
    const selections = questions.map((q, i) => this.turnSelection(book, q, r.history.slice(0, i), mode, options, isOversize(r)))
    const current = selections[selections.length - 1]!
    if (selections.some((s) => s.isFullDocument)) return { plan: null, current, options, book }

    const render = async (s: PageSelection, note: string): Promise<Excerpt> =>
      options.representation === 'pdf'
        ? { selection: s, note, pdf: await book.excerptPDF(s), text: null }
        : { selection: s, note, pdf: null, text: book.excerptText(s, r.documentTitle) }
    const { added, seen } = addedPages(selections.map((s) => s.pages))
    const part = (pages: number[]): PageSelection => ({ ...current, pages, isFullDocument: false, reason: null })
    let sofar: number[] = []
    const attachments: (Excerpt | null)[] = []
    for (const [i, pages] of added.entries()) {
      sofar = uniqueSorted([...sofar, ...pages])
      if (pages.length === 0) {
        attachments.push(null)
        continue
      }
      const sel = part(pages)
      const note = i === 0 ? book.excerptNote(sel, r.documentTitle, options.fallbackOnNotCovered) : addedPagesNote(sel, sofar, r.documentTitle, options.fallbackOnNotCovered)
      attachments.push(await render(sel, note))
    }
    let plan: ConversationPlan = { attachments, seen: part(seen) }
    if (planBytes(plan) > maxDocumentBytes) {
      // A huge book's pages piling up past the request limit: this question's pages alone (no cache reuse).
      const own = await render(current, book.excerptNote(current, r.documentTitle, options.fallbackOnNotCovered))
      plan = { attachments: [...r.history.map(() => null), own], seen: current }
    }
    return { plan, current, options, book }
  }

  private async *answerWithSelection(r: AnswerRequest): AsyncGenerator<AnswerEvent> {
    const start = performance.now()
    const { plan, current, options, book } = await this.prepareConversation(r)
    const info: RetrievalInfo = {
      selection: current ?? fullSelection(0, 'PDF could not be parsed'),
      representation: options.representation,
      excerptBytes: plan ? planBytes(plan) : r.pdf.length,
      prepareSeconds: (performance.now() - start) / 1000,
      fellBackToFullDocument: false,
      fallbackAfterSeconds: null,
      discardedUsage: null,
      remappedPages: 0,
    }
    if (!plan) {
      for await (const e of this.call(this.requestBody(r)).events()) {
        yield e.type === 'completed' ? { ...e, result: { ...e.result, retrieval: info } } : e
      }
      return
    }
    // The retry puts the full PDF first (as the full layout does): every retry on the book shares that prefix.
    const body = this.requestBody(r, plan)
    yield* this.excerptStream(body, plan.seen, book, info, start, this.chain(body, plan.seen, options.fallbackOnNotCovered ? [{ kind: 'whole_pdf', body: this.requestBody(r), selection: null }] : []))
  }

  /** The excerpt's answer with evidence pages mapped back; when it says not_covered and `fallbacks` remain,
   *  dropped as soon as that streams and asked again with the next one (a wider excerpt, then the whole PDF:
   *  `selection` null). The usage of dropped attempts is added to the answer's. */
  private async *excerptStream(
    body: string,
    sel: PageSelection | null,
    book: RulebookIndex | null,
    info: RetrievalInfo,
    start: number,
    fallbacks: Fallback[],
    carried: TokenUsage | null = null,
    firstTokenSent = false,
    model = this.config.model,
  ): AsyncGenerator<AnswerEvent> {
    const resolved = new Map<string, number>()
    const page = (e: Evidence): number => {
      if (!sel) return e.page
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

    const fallback = fallbacks.length > 0
    // What drops this answer for the next attempt: not_covered for a retry; the escalation's triggers for it.
    const triggers = new Set<EscalationTrigger>(fallbacks[0]?.on ?? ['not_covered'])
    const held: AnswerEvent[] = []
    let decided = !fallback
    let notCovered = false
    let reason: EscalationTrigger = 'not_covered'
    let sentFirstToken = firstTokenSent
    // A quote that isn't on the page it names (nor on another page sent: the excerpt's page numbers are
    // remapped) means the answer may be made up: the stronger model takes over.
    const quoteMissing = (st: Step): boolean =>
      !!book && st.evidence.some((x) => !!x.quote && book.matcher.match(x.quote, x.page).kind === 'not_matched')
    const first = this.call(body, model)
    for await (const raw of first.events()) {
      let e = remap(raw)
      if (e.type === 'step' && e.index === 0 && !decided && triggers.has('quote') && quoteMissing(e.step)) {
        notCovered = true
        reason = 'quote'
        break
      }
      if (e.type === 'completed') {
        const res = { ...e.result }
        if (res.answer) {
          const a: Answer = res.answer
          if (!carried) info.remappedPages = a.steps.flatMap((s) => s.evidence).filter((x) => page(x) !== x.page).length
          res.answer = { ...a, steps: a.steps.map(remapStep), branches: a.branches.map(remapBranch) }
        }
        if (res.answer && fallback && !decided) {
          const c = res.answer.confidence
          const t: EscalationTrigger | null =
            c === 'not_covered' && triggers.has('not_covered') ? 'not_covered'
            : c === 'inferred' && triggers.has('inferred') ? 'inferred'
            : triggers.has('quote') && res.answer.steps[0] && quoteMissing(res.answer.steps[0]) ? 'quote'
            : null
          if (t) {
            notCovered = true
            reason = t
            break
          }
        }
        if (info.attempts?.length) info.attempts = [...info.attempts, { model, usage: res.usage, kind: info.fallbacks?.at(-1) ?? 'first', dropped: null }]
        if (carried) res.usage = addUsage(res.usage, carried)
        res.retrieval = { ...info }
        e = { type: 'completed', result: res }
      }
      if (e.type === 'first_token') {
        if (!sentFirstToken) yield e
        sentFirstToken = true
        continue
      }
      if (!decided) {
        if (e.type === 'confidence') {
          const t: EscalationTrigger | null = e.confidence === 'not_covered' && triggers.has('not_covered') ? 'not_covered' : e.confidence === 'inferred' && triggers.has('inferred') ? 'inferred' : null
          if (t) {
            notCovered = true
            reason = t
            break
          }
          // The quote check waits for step 1; otherwise the answer is decided now.
          if (triggers.has('quote')) held.push(e)
          else {
            decided = true
            yield* held.splice(0)
            yield e
          }
        } else if (e.type === 'step' && e.index === 0) {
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

    // Not settled: re-ask with the next fallback.
    const [next, ...rest] = fallbacks
    const used = carried ? addUsage(carried, first.usage) : first.usage
    info.attempts = [...(info.attempts ?? []), { model, usage: first.usage, kind: info.attempts?.length ? info.fallbacks?.at(-1) ?? 'first' : 'first', dropped: reason }]
    if (next!.kind === 'escalate') info.escalations = [...(info.escalations ?? []), { from: model, to: next!.model!, reason, afterSeconds: (performance.now() - start) / 1000 }]
    else info.fallbackAfterSeconds ??= (performance.now() - start) / 1000
    info.discardedUsage = used
    info.fallbacks = [...(info.fallbacks ?? []), next!.kind]
    info.fellBackToFullDocument = next!.kind === 'whole_pdf'
    yield* this.excerptStream(next!.body, next!.selection, book, info, start, rest, used, sentFirstToken, next!.model ?? this.config.model)
  }

  // MARK: Rulebook index (docs/index-report.md)

  private get jsonConfig(): ClaudeJSONConfig {
    if (this.config.router) return this.config.router
    const c = this.config.credential
    return {
      apiKey: c.kind === 'apiKey' ? c.key : c.token,
      bearer: c.kind !== 'apiKey',
      baseURL: this.config.baseURL,
      anthropicVersion: '2026-10-21',
      timeoutMs: 20_000,
    }
  }

  /** Short books: the whole text (cached). Longer ones: the pages the router picks, BM25's best and the pages the
   *  conversation cited, as text with figure notes. On not_covered: the whole PDF when it can be sent, else a
   *  wider PDF excerpt (pictures included). */
  private async *answerWithIndex(r: AnswerRequest, o: IndexAnswerOptions): AsyncGenerator<AnswerEvent> {
    const start = performance.now()
    const gi = r.index!
    // One book that can go whole: the PDF, as before (as text it got a perspective question wrong every time).
    if (o.singleBookAsPDF && gi.books.length === 1 && !isOversize(r)) {
      const info: RetrievalInfo = {
        selection: fullSelection(gi.pageCount),
        representation: 'pdf',
        excerptBytes: r.pdf.length,
        prepareSeconds: 0,
        fellBackToFullDocument: false,
        fallbackAfterSeconds: null,
        discardedUsage: null,
        remappedPages: 0,
        strategy: 'whole_pdf',
        route: null,
      }
      if (this.config.escalation) {
        const body = this.requestBody(r)
        yield* this.excerptStream(body, null, r.rulebook ?? (await this.rulebooks.get(r.pdf)), info, performance.now(), this.chain(body, null, []))
        return
      }
      for await (const e of this.call(this.requestBody(r)).events()) yield e.type === 'completed' ? { ...e, result: { ...e.result, retrieval: info } } : e
      return
    }
    const book = r.rulebook ?? (await this.rulebooks.get(r.pdf))
    const n = gi.pageCount
    const all = Array.from({ length: n }, (_, i) => i + 1)
    const title = r.documentTitle
    const history = r.history.map(asSearch)
    const ranked = gi.rank(r.question, history)
    const whole = gi.textTokens <= o.wholeTextTokens
    // A turn's pages: what the conversation cited, the router's picks (BM25's when there are none) and BM25's best.
    const turnPages = (question: string, before: Turn[], routed: number[]): number[] => {
      if (whole) return all
      const best = gi.rank(question, before.map(asSearch))
      const pages = uniqueSorted([...citedPages(before).filter((p) => p <= n), ...(routed.length ? routed : best.slice(0, o.routedPages)), ...best.slice(0, o.keywordPages)])
      return pages.length ? pages : all.slice(0, Math.min(n, o.routedPages))
    }
    let strategy: RetrievalInfo['strategy'] = 'whole_text'
    let route: RetrievalInfo['route'] = null
    let routed: number[] = []
    if (!whole) {
      try {
        const res = await routePages(this.jsonConfig, gi, r.question, history, o.routedPages, r.photos)
        routed = res.pages
        route = { seconds: res.ms / 1000, usage: res.usage, model: res.model, pages: res.pages }
      } catch {
        routed = []
      }
      strategy = routed.length ? 'routed' : 'keyword'
    }
    const pages = turnPages(r.question, r.history, routed)

    // The earlier turns as the request before this one laid them out (remembered: the router's picks can't be
    // recomputed), else rebuilt with BM25; then this question's new pages.
    const scope = JSON.stringify(['index', title, o, r.contents?.needsPromptNote ? r.contents.promptNote : null])
    const last = r.history.length - 1
    const remembered = last >= 0 ? this.conversations.get(book, ConversationMemory.key(scope, r.history.slice(0, last), r.history[last]!.question, r.history[last]!.photos)) : undefined
    const earlier = remembered?.length === r.history.length ? remembered : r.history.map((t, i) => turnPages(t.question, r.history.slice(0, i), []))
    const { added, seen } = addedPages([...earlier, pages])
    this.conversations.set(book, ConversationMemory.key(scope, r.history, r.question, r.photos), added)

    // As plain text, a rulebook's worked examples ("I move my warriors…") read like the player asking: without the
    // layout, the model took "my guys" for the faction in the example (docs/index-report.md, rt-03).
    const voice =
      ' Rulebook examples are often told in the first person ("I", "my", "we"): that is the example\'s player, not ' +
      'the player asking. In the question, "I", "my" and "me" are the player asking, who is not a faction they ' +
      'name as someone else ("the cats", "the birds").'
    const talk = (q: string): string => {
      const m = gi.matches(q)
      return m.length ? ` Table talk in the question: ${m.map((t) => `"${t.said}" = ${t.means}`).join('; ')}.` : ''
    }
    // Next to a follow-up's question. With pages of text between the turns, the model lost who was acting: after "can
    // the cats move…?", "and if it's a tie with the birds?" was answered for the birds (evals/results, 2026-12-06).
    const followUp =
      'This is a follow-up to the question just before it. Keep that situation (who is acting, what they are trying ' +
      'to do, where, against whom) and change only what the follow-up changes; "they", "them", "it" are whoever was ' +
      'just discussed.'
    const textNote = " The excerpt is the pages' text, with notes on what their pictures show; quote the page text, not the notes."
    const selection: PageSelection = { pages, pageCount: n, ranked, pinned: citedPages(r.history).filter((p) => p <= n), confidence: 1, isFullDocument: false, reason: null }
    const part = (p: number[]): PageSelection => ({ ...selection, pages: p })
    const questions = [...r.history.map((t) => t.question), r.question]
    let sofar: number[] = []
    const attachments: (Excerpt | null)[] = added.map((p, i) => {
      sofar = uniqueSorted([...sofar, ...p])
      const sel = part(p)
      let note: string
      if (i === 0 && whole) {
        // The same bytes for every conversation on these books (the question's table talk comes after the cached
        // block): one cache write serves them all.
        const note =
          `The attached text is the full text of the rulebook "${title}", page by page, with notes on what each ` +
          "page's pictures show. In evidence, cite the page numbers given in the === headers, and quote the page text " +
          '(not the picture notes). If the rulebook does not settle the question, set confidence to "not_covered".' +
          voice
        return { selection: sel, note, pdf: null, text: gi.excerptText(p, title), after: talk(questions[i]!).trim() || undefined }
      } else if (i === 0) {
        note = excerptNote(sel, title, o.fallbackOnNotCovered) + textNote + voice + talk(questions[i]!)
      } else if (p.length) {
        note = addedPagesNote(sel, sofar, title, o.fallbackOnNotCovered) + textNote
      } else {
        return { selection: sel, note: followUp + talk(questions[i]!), pdf: null, text: null }
      }
      const after = i === 0 ? undefined : followUp + talk(questions[i]!)
      return { selection: sel, note, pdf: null, text: gi.excerptText(p, title), after }
    })
    const plan: ConversationPlan = { attachments, seen: part(seen) }
    const info: RetrievalInfo = {
      selection,
      representation: 'text',
      excerptBytes: planBytes(plan),
      prepareSeconds: (performance.now() - start) / 1000,
      fellBackToFullDocument: false,
      fallbackAfterSeconds: null,
      discardedUsage: null,
      remappedPages: 0,
      strategy,
      route,
      seenPages: seen,
    }
    const fallbacks: Fallback[] = []
    if (o.fallbackOnNotCovered) {
      // First, when the pages were picked: more of them as text, added to this question, so the conversation
      // before it is still read from the cache (the whole PDF was a cold 150k-token write).
      const before = uniqueSorted(added.slice(0, -1).flat())
      if (!whole && o.widerRetryPages > seen.length) {
        const wide = uniqueSorted([...seen, ...routed, ...ranked].filter((p, i, a) => a.indexOf(p) === i).slice(0, o.widerRetryPages))
        const extra = wide.filter((p) => !before.includes(p))
        if (wide.length > seen.length) {
          const sel = part(extra)
          const note =
            (before.length ? addedPagesNote(sel, wide, title, true) : excerptNote(sel, title, true)) +
            textNote +
            (before.length ? '' : voice)
          const after = ((r.history.length ? followUp : '') + talk(r.question)).trim() || undefined
          const last: Excerpt = { selection: sel, note, pdf: null, text: gi.excerptText(extra, title), after }
          fallbacks.push({ kind: 'wider_text', body: this.requestBody(r, { attachments: [...attachments.slice(0, -1), last], seen: part(wide) }), selection: part(wide) })
        }
      }
      if (!isOversize(r) && !whole) {
        // The full PDF first: every retry on the book shares that prefix, whatever the conversation.
        fallbacks.push({ kind: 'whole_pdf', body: this.requestBody(r), selection: null })
      } else {
        // The model had the whole text: only pictures can add something, so the likeliest pages as PDF.
        const wide = whole
          ? uniqueSorted(ranked.slice(0, o.figurePages))
          : [...new Set([...seen, ...ranked])].slice(0, Math.max(o.fallbackPages, seen.length)).sort((a, b) => a - b)
        const fsel = { ...selection, pages: wide }
        const pdf = wide.length ? await book.excerptPDF(fsel) : null
        if (pdf) fallbacks.push({ kind: 'wide_pdf', body: this.requestBody(r, { selection: fsel, note: book.excerptNote(fsel, title, false), pdf, text: null }), selection: fsel })
      }
    }
    const body = this.requestBody(r, plan)
    yield* this.excerptStream(body, plan.seen, book, info, start, this.chain(body, plan.seen, fallbacks))
  }
}

export class StreamCall {
  private readonly parser: Pick<SSEAnswerParser, 'consume' | 'finish' | 'usage'>
  private readonly url: string
  private readonly headers: Record<string, string>
  private readonly body: string
  private readonly idleTimeout: number

  constructor(
    url: string,
    headers: Record<string, string>,
    body: string,
    model: string,
    idleTimeoutSeconds: number,
    parser: Pick<SSEAnswerParser, 'consume' | 'finish' | 'usage'> = new SSEAnswerParser(model),
  ) {
    this.url = url
    this.headers = headers
    this.body = body
    this.parser = parser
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
