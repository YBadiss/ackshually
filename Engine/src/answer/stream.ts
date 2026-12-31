import {
  type Answer,
  type Branch,
  type Confidence,
  decodeAnswer,
  decodeBranch,
  decodeConfidence,
  decodeEvidence,
  decodeStep,
  type Evidence,
  type Step,
} from './contract.ts'
import { Total } from './scores.ts'

// Ports of Core's IncrementalJSONScanner, JSONAnswerAssembler and SSEAnswerParser (json evidence mode; the
// citations mode was parked after M1 and is not ported).

export interface TokenUsage {
  inputTokens: number
  outputTokens: number
  cacheCreationInputTokens: number
  cacheReadInputTokens: number
  cacheCreation1hInputTokens: number
}

export const emptyUsage = (): TokenUsage => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreation1hInputTokens: 0,
})

export const addUsage = (a: TokenUsage, b: TokenUsage): TokenUsage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  cacheCreationInputTokens: a.cacheCreationInputTokens + b.cacheCreationInputTokens,
  cacheReadInputTokens: a.cacheReadInputTokens + b.cacheReadInputTokens,
  cacheCreation1hInputTokens: a.cacheCreation1hInputTokens + b.cacheCreation1hInputTokens,
})

export interface AnswerResult {
  answer: Answer | null
  rawText: string
  usage: TokenUsage
  model: string
  stopReason: string | null
  parseError: string | null
  retrieval: RetrievalInfo | null
  /** Closer looks at the photos it took (`zoom.ts`). */
  zooms?: number
}

export interface RetrievalInfo {
  selection: import('../retrieval/pageIndex.ts').PageSelection
  representation: 'pdf' | 'text'
  excerptBytes: number
  prepareSeconds: number
  fellBackToFullDocument: boolean
  fallbackAfterSeconds: number | null
  discardedUsage: TokenUsage | null
  remappedPages: number
  /** Index answers: one book whole as PDF, whole text, or the router's pages (`keyword` when the router failed). */
  strategy?: 'whole_pdf' | 'whole_text' | 'routed' | 'keyword'
  /** The router's call (its own model and cost). */
  route?: { seconds: number; usage: TokenUsage; model: string; pages: number[] } | null
  /** The retries a not_covered answer took, in order (`wider_text`: more pages as text after the conversation;
   *  `whole_pdf`: the whole book as PDF; `wide_pdf`: a wider PDF excerpt of a book too large to send). */
  fallbacks?: ('wider_text' | 'whole_pdf' | 'wide_pdf' | 'escalate')[]
  /** When an answer took several requests: each one's model and tokens (for the cost: models differ), and why it
   *  was dropped (null: the one shown). */
  attempts?: { model: string; usage: TokenUsage; kind: string; dropped: string | null }[]
  /** Escalations to the stronger model. */
  escalations?: { from: string; to: string; reason: string; afterSeconds: number }[]
  /** Every page the request carried (earlier turns' pages included), when the request is an excerpt conversation. */
  seenPages?: number[]
}

export type AnswerEvent =
  | { type: 'first_token' }
  | { type: 'restated_question'; text: string }
  | { type: 'verdict'; text: string }
  | { type: 'confidence'; confidence: Confidence }
  | { type: 'spoken_answer'; text: string }
  | { type: 'branch'; branch: Branch }
  | { type: 'evidence'; step: number; index: number; evidence: Evidence }
  | { type: 'step'; index: number; step: Step }
  | { type: 'completed'; result: AnswerResult }

type PathComponent = string | number

/** Feed JSON text in chunks; get each completed value (any depth) with its path and raw JSON text. */
export class IncrementalJSONScanner {
  text = ''
  finished = false
  private stack: { kind: 'object'; key: string | null; expectingKey: boolean; start: number }[] | { kind: 'array'; index: number; start: number }[] = []
  private inString = false
  private escape = false
  private stringStart = 0
  private literalStart: number | null = null
  private started = false

  feed(chunk: string): { path: PathComponent[]; raw: string }[] {
    const out: { path: PathComponent[]; raw: string }[] = []
    const stack = this.stack as ({ kind: 'object'; key: string | null; expectingKey: boolean; start: number } | { kind: 'array'; index: number; start: number })[]
    for (const ch of chunk) {
      const pos = this.text.length
      this.text += ch
      if (this.finished) continue
      if (!this.started) {
        if (ch === '{' || ch === '[') this.started = true
        else continue
      }
      if (this.inString) {
        if (this.escape) {
          this.escape = false
          continue
        }
        if (ch === '\\') {
          this.escape = true
          continue
        }
        if (ch === '"') {
          this.inString = false
          const raw = this.text.slice(this.stringStart, pos + 1)
          const top = stack[stack.length - 1]
          if (top && top.kind === 'object' && top.expectingKey) {
            let key = raw
            try {
              key = JSON.parse(raw) as string
            } catch {}
            top.key = key
            top.expectingKey = false
          } else {
            out.push({ path: this.path(stack), raw })
          }
        }
        continue
      }
      if (this.literalStart !== null && /[,}\]\s]/.test(ch)) {
        const raw = this.text.slice(this.literalStart, pos)
        this.literalStart = null
        out.push({ path: this.path(stack), raw })
      }
      switch (ch) {
        case '"':
          this.inString = true
          this.stringStart = pos
          break
        case '{':
          stack.push({ kind: 'object', key: null, expectingKey: true, start: pos })
          break
        case '[':
          stack.push({ kind: 'array', index: 0, start: pos })
          break
        case '}':
        case ']': {
          const top = stack.pop()
          if (!top) break
          out.push({ path: this.path(stack), raw: this.text.slice(top.start, pos + 1) })
          if (stack.length === 0) this.finished = true
          break
        }
        case ',': {
          const top = stack[stack.length - 1]
          if (top?.kind === 'object') {
            top.key = null
            top.expectingKey = true
          } else if (top?.kind === 'array') top.index += 1
          break
        }
        case ':': {
          const top = stack[stack.length - 1]
          if (top?.kind === 'object') top.expectingKey = false
          break
        }
        case ' ':
        case '\n':
        case '\r':
        case '\t':
          break
        default:
          if (this.literalStart === null) this.literalStart = pos
      }
    }
    return out
  }

  private path(stack: ({ kind: 'object'; key: string | null } | { kind: 'array'; index: number })[]): PathComponent[] {
    const p: PathComponent[] = []
    for (const c of stack) {
      if (c.kind === 'object') {
        if (c.key !== null) p.push(c.key)
      } else p.push(c.index)
    }
    return p
  }
}

/** Streamed SPEC §3 JSON → progressive events. */
export class JSONAnswerAssembler {
  private scanner = new IncrementalJSONScanner()
  private final: Answer | null = null
  private decodeError: string | null = null
  private total = new Total()
  private corrected: string | null = null

  /** What the model wrote, with the total it should have written. */
  get text(): string {
    return this.corrected ?? this.scanner.text
  }

  feed(chunk: string): AnswerEvent[] {
    const events: AnswerEvent[] = []
    for (const c of this.scanner.feed(chunk)) {
      let v: unknown
      try {
        v = JSON.parse(c.raw)
      } catch {
        continue
      }
      const p = c.path
      try {
        if (p.length === 1 && p[0] === 'restated_question' && typeof v === 'string') events.push({ type: 'restated_question', text: v })
        else if (p.length === 1 && p[0] === 'scores') this.total = new Total(v)
        else if (p.length === 1 && p[0] === 'verdict' && typeof v === 'string') events.push({ type: 'verdict', text: this.total.verdict(v) })
        else if (p.length === 1 && p[0] === 'confidence') events.push({ type: 'confidence', confidence: decodeConfidence(v) })
        else if (p.length === 1 && p[0] === 'spoken_answer' && typeof v === 'string') events.push({ type: 'spoken_answer', text: this.total.spoken(v) })
        else if (p.length === 2 && p[0] === 'branches') events.push({ type: 'branch', branch: decodeBranch(v) })
        else if (p.length === 4 && p[0] === 'steps' && p[2] === 'evidence' && typeof p[1] === 'number' && typeof p[3] === 'number')
          events.push({ type: 'evidence', step: p[1], index: p[3], evidence: decodeEvidence(v) })
        else if (p.length === 2 && p[0] === 'steps' && typeof p[1] === 'number') events.push({ type: 'step', index: p[1], step: this.total.step(decodeStep(v), p[1]) })
        else if (p.length === 0) {
          try {
            const a = decodeAnswer(v)
            this.final = { ...a, verdict: this.total.verdict(a.verdict), steps: a.steps.map((s, i) => this.total.step(s, i)) }
            if (a.spoken_answer) this.final.spoken_answer = this.total.spoken(a.spoken_answer)
            // The next question reads it: it has to say what was shown.
            if (this.final.verdict !== a.verdict) {
              const { verdict, spoken_answer } = this.final
              this.corrected = JSON.stringify({ ...(v as object), verdict, ...(spoken_answer ? { spoken_answer } : {}) })
            }
          } catch (e) {
            this.decodeError = `decode: ${(e as Error).message}`
          }
        }
      } catch {
        // A value that doesn't decode yet is skipped, as in Core (`try?`).
      }
    }
    return events
  }

  finish(): { answer: Answer } | { error: string } {
    if (this.final) return { answer: this.final }
    if (this.decodeError) return { error: this.decodeError }
    return { error: this.scanner.finished ? 'no answer object' : `incomplete JSON (${this.scanner.text.length} chars)` }
  }
}

/** A block of the model's reply, as the API sent it; `partial`: a tool call's input, still text. */
export type ReplyBlock = { type: string; partial?: string; [k: string]: unknown }

function grow(b: ReplyBlock, d: Record<string, unknown> | undefined): void {
  if (d?.type === 'text_delta') b.text = `${b.text ?? ''}${d.text}`
  else if (d?.type === 'thinking_delta') b.thinking = `${b.thinking ?? ''}${d.thinking}`
  else if (d?.type === 'signature_delta') b.signature = d.signature
  else if (d?.type === 'input_json_delta') b.partial = `${b.partial ?? ''}${d.partial_json}`
}

const parsed = (json: string): unknown => {
  try {
    return JSON.parse(json || '{}')
  } catch {
    return {}
  }
}

/** Server-sent events → AnswerEvents. */
export class SSEAnswerParser {
  model: string
  usage = emptyUsage()
  private json = new JSONAnswerAssembler()
  private stopReason: string | null = null
  private sawText = false
  private textBlocks = new Set<number>()
  private blocks: ReplyBlock[] = []
  private finished = false

  constructor(model: string) {
    this.model = model
  }

  /** The reply as it goes back to the model when it asked for a tool. */
  get content(): ReplyBlock[] {
    return this.blocks.filter((b) => b && !(b.type === 'text' && !b.text)).map(({ partial, ...b }) => (partial === undefined ? b : { ...b, input: parsed(partial) }))
  }

  consume(line: string): AnswerEvent[] {
    if (!line.startsWith('data:')) return []
    const payload = line.slice(5).trim()
    let obj: Record<string, unknown>
    try {
      obj = JSON.parse(payload) as Record<string, unknown>
    } catch {
      return []
    }
    switch (obj.type) {
      case 'message_start': {
        const m = obj.message as Record<string, unknown> | undefined
        if (typeof m?.model === 'string') this.model = m.model
        if (m?.usage) this.mergeUsage(m.usage as Record<string, unknown>)
        break
      }
      case 'content_block_start': {
        const cb = obj.content_block as Record<string, unknown> | undefined
        if (typeof obj.index === 'number' && typeof cb?.type === 'string') {
          this.blocks[obj.index] = { ...cb, type: cb.type }
          if (cb.type === 'text') this.textBlocks.add(obj.index)
        }
        break
      }
      case 'content_block_delta': {
        const d = obj.delta as Record<string, unknown> | undefined
        if (typeof obj.index === 'number' && this.blocks[obj.index]) grow(this.blocks[obj.index]!, d)
        if (typeof obj.index !== 'number' || !this.textBlocks.has(obj.index) || d?.type !== 'text_delta' || typeof d.text !== 'string') return []
        const events: AnswerEvent[] = []
        if (!this.sawText) {
          this.sawText = true
          events.push({ type: 'first_token' })
        }
        return events.concat(this.json.feed(d.text))
      }
      case 'message_delta': {
        const d = obj.delta as Record<string, unknown> | undefined
        if (typeof d?.stop_reason === 'string') this.stopReason = d.stop_reason
        if (obj.usage) this.mergeUsage(obj.usage as Record<string, unknown>)
        break
      }
      case 'error': {
        const e = (obj.error as Record<string, unknown> | undefined)?.message
        throw new ClaudeAPIError(0, `stream error: ${typeof e === 'string' ? e : payload}`)
      }
    }
    return []
  }

  finish(): AnswerEvent[] {
    if (this.finished) return []
    this.finished = true
    const r = this.json.finish()
    let parseError = 'error' in r ? r.error : null
    if (this.stopReason && this.stopReason !== 'end_turn') parseError = (parseError ? `${parseError}; ` : '') + `stop_reason=${this.stopReason}`
    return [
      {
        type: 'completed',
        result: {
          answer: 'answer' in r ? r.answer : null,
          rawText: this.json.text,
          usage: { ...this.usage },
          model: this.model,
          stopReason: this.stopReason,
          parseError,
          retrieval: null,
        },
      },
    ]
  }

  private mergeUsage(u: Record<string, unknown>): void {
    const n = (k: string): number => (typeof u[k] === 'number' ? (u[k] as number) : 0)
    if (n('input_tokens') > 0) this.usage.inputTokens = n('input_tokens')
    if (n('output_tokens') > 0) this.usage.outputTokens = n('output_tokens')
    if (n('cache_creation_input_tokens') > 0) this.usage.cacheCreationInputTokens = n('cache_creation_input_tokens')
    if (n('cache_read_input_tokens') > 0) this.usage.cacheReadInputTokens = n('cache_read_input_tokens')
    const c = u.cache_creation as Record<string, unknown> | undefined
    if (typeof c?.ephemeral_1h_input_tokens === 'number' && c.ephemeral_1h_input_tokens > 0) this.usage.cacheCreation1hInputTokens = c.ephemeral_1h_input_tokens
  }
}

export class ClaudeAPIError extends Error {
  readonly status: number
  readonly body: string
  readonly retryAfter: number | null

  constructor(status: number, body: string, retryAfter: number | null = null) {
    super(`HTTP ${status}: ${body.slice(0, 500)}`)
    this.status = status
    this.body = body
    this.retryAfter = retryAfter
  }
}
