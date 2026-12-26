import { type AnswerEvent, ClaudeAPIError, emptyUsage, JSONAnswerAssembler, type TokenUsage } from './stream.ts'

// An OpenAI-compatible chat-completions transport for the answer request (docs/open-weights-report.md): the same
// request ClaudeProvider builds, translated, and the streamed reply fed to the same JSON assembler. Evals only; the
// app and the server talk to Claude. Hosted open-weight models don't read PDFs, so a request carrying one fails
// (`UnsupportedInputError`): answer on the text path (`index` page selection with `singleBookAsPDF` and
// `fallbackOnNotCovered` off).

export interface OpenAICompatConfig {
  /** e.g. https://api.fireworks.ai/inference/v1 (no trailing /chat/completions). */
  baseURL: string
  apiKey: string
  /** Fields merged into every request body (e.g. `reasoning_effort`). */
  extraBody?: Record<string, unknown>
}

export class UnsupportedInputError extends Error {}

type Block = { type: string; text?: string; [k: string]: unknown }

const flatten = (content: unknown): string => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return (content as Block[])
    .map((b) => {
      if (b.type === 'text') return b.text ?? ''
      throw new UnsupportedInputError(`content block "${b.type}" can't go to an OpenAI-compatible model (PDFs and images: Claude only)`)
    })
    .join('\n\n')
}

const flattenThinking = (t: unknown): string => (typeof t === 'string' ? t : Array.isArray(t) ? (t as Block[]).map((b) => b.text ?? '').join('') : '')

/** The Anthropic Messages body ClaudeProvider built → a chat-completions body. Prompt caching is automatic on
 *  these providers (prefix match), so `cache_control` is dropped; so are effort and Claude's fallbacks. */
export function toChatCompletions(anthropicBody: string, model: string, extra: Record<string, unknown> = {}): string {
  const b = JSON.parse(anthropicBody) as Record<string, unknown>
  const messages: { role: string; content: string }[] = []
  const system = b.system
  if (system) messages.push({ role: 'system', content: flatten(system) })
  for (const m of b.messages as { role: string; content: unknown }[]) messages.push({ role: m.role, content: flatten(m.content) })
  const out: Record<string, unknown> = {
    model,
    messages,
    max_tokens: Math.min(Number(b.max_tokens ?? 8000), 16000),
    stream: true,
    stream_options: { include_usage: true },
  }
  const format = (b.output_config as Record<string, unknown> | undefined)?.format as Record<string, unknown> | undefined
  if (format?.type === 'json_schema') out.response_format = { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: format.schema } }
  return JSON.stringify({ ...out, ...extra })
}

/** Chat-completions server-sent events → AnswerEvents (the SSEAnswerParser interface). `usage.cacheReadInputTokens`
 *  is the provider's `cached_tokens`; `inputTokens` the rest of the prompt. */
export class ChatCompletionsAnswerParser {
  model: string
  usage: TokenUsage = emptyUsage()
  reasoningChars = 0
  private json = new JSONAnswerAssembler()
  private stopReason: string | null = null
  private sawText = false
  private finished = false

  constructor(model: string) {
    this.model = model
  }

  consume(line: string): AnswerEvent[] {
    if (!line.startsWith('data:')) return []
    const payload = line.slice(5).trim()
    if (payload === '[DONE]') return []
    let obj: Record<string, unknown>
    try {
      obj = JSON.parse(payload) as Record<string, unknown>
    } catch {
      return []
    }
    if (obj.error) {
      const e = obj.error as Record<string, unknown>
      throw new ClaudeAPIError(0, `stream error: ${typeof e.message === 'string' ? e.message : payload}`)
    }
    if (obj.usage) this.mergeUsage(obj.usage as Record<string, unknown>)
    const choice = (obj.choices as Record<string, unknown>[] | undefined)?.[0]
    if (!choice) return []
    if (typeof choice.finish_reason === 'string') this.stopReason = choice.finish_reason
    const d = choice.delta as Record<string, unknown> | undefined
    const r = d?.reasoning_content ?? d?.reasoning
    if (typeof r === 'string') this.reasoningChars += r.length
    const content = this.visibleText(d?.content)
    if (content === '') return []
    const events: AnswerEvent[] = []
    if (!this.sawText) {
      this.sawText = true
      events.push({ type: 'first_token' })
    }
    return events.concat(this.json.feed(content))
  }

  finish(): AnswerEvent[] {
    if (this.finished) return []
    this.finished = true
    const r = this.json.finish()
    let parseError = 'error' in r ? r.error : null
    if (this.stopReason && this.stopReason !== 'stop') parseError = (parseError ? `${parseError}; ` : '') + `finish_reason=${this.stopReason}`
    return [
      {
        type: 'completed',
        result: {
          answer: 'answer' in r ? r.answer : null,
          rawText: this.json.text,
          usage: { ...this.usage },
          model: this.model,
          stopReason: this.stopReason === 'stop' ? 'end_turn' : this.stopReason,
          parseError,
          retrieval: null,
        },
      },
    ]
  }

  /** Mistral's reasoning models stream content as an array of `thinking` and `text` parts; everyone else a string. */
  private visibleText(content: unknown): string {
    if (typeof content === 'string') return content
    if (!Array.isArray(content)) return ''
    let text = ''
    for (const part of content as Block[]) {
      if (part.type === 'text') text += part.text ?? ''
      else if (part.type === 'thinking') this.reasoningChars += flattenThinking(part.thinking).length
    }
    return text
  }

  private mergeUsage(u: Record<string, unknown>): void {
    const prompt = typeof u.prompt_tokens === 'number' ? u.prompt_tokens : 0
    const details = u.prompt_tokens_details as Record<string, unknown> | undefined
    // DeepSeek's own API reports prompt_cache_hit_tokens instead.
    const cached = typeof details?.cached_tokens === 'number' ? details.cached_tokens : typeof u.prompt_cache_hit_tokens === 'number' ? u.prompt_cache_hit_tokens : 0
    if (prompt > 0) {
      this.usage.inputTokens = prompt - cached
      this.usage.cacheReadInputTokens = cached
    }
    if (typeof u.completion_tokens === 'number' && u.completion_tokens > 0) this.usage.outputTokens = u.completion_tokens
  }
}
