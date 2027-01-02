import { emptyUsage, type TokenUsage } from '../answer/stream.ts'

// One non-streamed Claude request whose answer is a JSON object (structured output): the rulebook index's calls
// (book index, glossary, page router). Retries overload and rate limits a few times.

export interface ClaudeJSONConfig {
  /** `x-api-key`, or a bearer token when `bearer` is set. */
  apiKey: string
  bearer?: boolean
  baseURL: string
  anthropicVersion: string
  timeoutMs?: number
  /** Tries again after a timeout or a broken connection: for work nobody is holding a phone for. Default 0. */
  networkRetries?: number
  fetch?: typeof fetch
}

export interface ClaudeJSONResult<T> {
  value: T
  usage: TokenUsage
  model: string
  ms: number
}

export class ClaudeJSONError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(status ? `HTTP ${status}: ${message}` : message)
    this.status = status
  }
}

export async function claudeJSON<T>(c: ClaudeJSONConfig, body: Record<string, unknown>, signal?: AbortSignal): Promise<ClaudeJSONResult<T>> {
  const t0 = performance.now()
  const f = c.fetch ?? fetch
  const headers: Record<string, string> = { 'content-type': 'application/json', 'anthropic-version': c.anthropicVersion }
  if (c.bearer) headers.authorization = `Bearer ${c.apiKey}`
  else headers['x-api-key'] = c.apiKey
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(c.timeoutMs ?? 120_000)
    let res: Response
    let text: string
    try {
      res = await f(`${c.baseURL.replace(/\/+$/, '')}/v1/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...body, stream: false }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      })
      text = await res.text()
    } catch (e) {
      // Timed out, or the connection broke.
      if (attempt >= (c.networkRetries ?? 0) || signal?.aborted) throw e
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
      continue
    }
    if (res.status !== 200) {
      if ((res.status === 429 || res.status === 529 || res.status >= 500) && attempt < 3 && !signal?.aborted) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
        continue
      }
      throw new ClaudeJSONError(res.status, text.slice(0, 300))
    }
    const msg = JSON.parse(text) as {
      model?: string
      stop_reason?: string
      content?: { type: string; text?: string }[]
      usage?: Record<string, unknown>
    }
    const out = (msg.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('')
    let value: T
    try {
      value = JSON.parse(out) as T
    } catch {
      if (attempt < 2) continue
      throw new ClaudeJSONError(0, `unparsable output (stop: ${msg.stop_reason})`)
    }
    const u = msg.usage ?? {}
    const n = (k: string): number => (typeof u[k] === 'number' ? (u[k] as number) : 0)
    const cc = (u.cache_creation ?? {}) as Record<string, unknown>
    const usage: TokenUsage = {
      ...emptyUsage(),
      inputTokens: n('input_tokens'),
      outputTokens: n('output_tokens'),
      cacheCreationInputTokens: n('cache_creation_input_tokens'),
      cacheReadInputTokens: n('cache_read_input_tokens'),
      cacheCreation1hInputTokens: typeof cc.ephemeral_1h_input_tokens === 'number' ? cc.ephemeral_1h_input_tokens : 0,
    }
    return { value, usage, model: msg.model ?? String(body.model), ms: performance.now() - t0 }
  }
}
