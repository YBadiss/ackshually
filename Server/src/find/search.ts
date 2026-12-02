import { emptyUsage, type Usage } from '../usage.ts'
import { searchSystem, searchUserMessage } from './prompt.ts'
import { blockedHosts, type FoundRow, RowLineParser } from './rows.ts'

// Find Online (#57): one search = one Claude request with the web search and web fetch server tools (plus a
// continuation if the API pauses the turn). The request is built here, never by the client, so the generic
// /v1/messages allowlist stays closed to tools. Rows stream out as the model writes its answer lines; each is
// checked by `checkRow` (rows.ts) first.
//
// Raw fetch like the rest of the server: the deploy copies src/ only (no SDK), and the stream is read directly.

export interface SearchOptions {
  apiKey: string
  baseURL: string
  anthropicVersion: string
  model: string
  effort: 'low' | 'medium' | 'high'
  /** Caps on the server tools (each web search costs $0.01). */
  maxSearches: number
  maxFetches: number
  /** Server-side refusal fallback (`fallbacks: "default"`). */
  fallbacks: boolean
  /** No byte from the API for this long ends the search. */
  idleTimeoutMs: number
}

export const defaultSearchOptions = (o: Pick<SearchOptions, 'apiKey'> & Partial<SearchOptions>): SearchOptions => ({
  baseURL: 'https://api.anthropic.com',
  anthropicVersion: '2026-10-21',
  model: 'claude-sonnet-5-5',
  effort: 'medium',
  maxSearches: 6,
  maxFetches: 4,
  fallbacks: true,
  idleTimeoutMs: 90_000,
  ...o,
})

export type SearchEvent =
  /** The model is searching (`detail`: the query) or reading a page (`detail`: its host). */
  | { type: 'progress'; stage: 'search' | 'read'; detail: string }
  | { type: 'row'; row: FoundRow }

export class SearchAPIError extends Error {
  readonly status: number
  readonly body: string
  readonly retryAfter: string | null
  constructor(status: number, body: string, retryAfter: string | null) {
    super(`HTTP ${status}: ${body.slice(0, 300)}`)
    this.status = status
    this.body = body
    this.retryAfter = retryAfter
  }
}

type Block = Record<string, unknown> & { type: string }

/** `language`: the ISO 639-1 code of the language the players want (#102); null: English. */
export function searchRequestBody(
  query: string,
  o: SearchOptions,
  priorAssistant: Block[] | null,
  container: string | null = null,
  language: string | null = null,
): Record<string, unknown> {
  const messages: unknown[] = [{ role: 'user', content: searchUserMessage(query, language) }]
  if (priorAssistant) messages.push({ role: 'assistant', content: priorAssistant })
  const body: Record<string, unknown> = {
    model: o.model,
    max_tokens: 16000,
    stream: true,
    system: searchSystem,
    thinking: { type: 'adaptive' },
    output_config: { effort: o.effort },
    tools: [
      { type: 'web_search_20260209', name: 'web_search', max_uses: o.maxSearches, blocked_domains: blockedHosts },
      { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: o.maxFetches, blocked_domains: blockedHosts, max_content_tokens: 20000 },
    ],
    messages,
  }
  if (o.fallbacks) body.fallbacks = 'default'
  // Dynamic filtering runs code in a container; a continued turn goes on in the same one.
  if (container) body.container = container
  return body
}

export class RulebookSearch {
  readonly usage: Usage = emptyUsage()
  webSearches = 0
  webFetches = 0
  stopReason: string | null = null
  /** The code-execution container dynamic filtering ran in (for a continued turn). */
  container: string | null = null
  /** Lines the model wrote that the checks refused (logged, and scored by the eval). */
  readonly parser = new RowLineParser()
  /** Every tool result seen, lowercased: a download's host must appear here. */
  private seen = ''
  private readonly o: SearchOptions

  constructor(o: SearchOptions) {
    this.o = o
  }

  async *events(query: string, signal?: AbortSignal, language: string | null = null): AsyncGenerator<SearchEvent> {
    let prior: Block[] | null = null
    // A paused turn (the server-tool loop hit its iteration limit) continues from what it wrote; at most twice.
    for (let turn = 0; turn < 3; turn++) {
      const blocks: Block[] = []
      for await (const e of this.turn(searchRequestBody(query, this.o, prior, this.container, language), blocks, signal)) yield e
      if (this.stopReason !== 'pause_turn') break
      prior = [...(prior ?? []), ...blocks]
      this.parser.breakLine()
    }
    for (const row of this.parser.finish(() => this.seen)) yield { type: 'row', row }
    if (this.stopReason === 'refusal') throw new SearchAPIError(200, 'The search was declined', null)
  }

  private async *turn(body: Record<string, unknown>, blocks: Block[], outer?: AbortSignal): AsyncGenerator<SearchEvent> {
    const abort = new AbortController()
    const onOuter = (): void => abort.abort()
    outer?.addEventListener('abort', onOuter)
    let timer = setTimeout(() => abort.abort(), this.o.idleTimeoutMs)
    const touch = (): void => {
      clearTimeout(timer)
      timer = setTimeout(() => abort.abort(), this.o.idleTimeoutMs)
    }
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-api-key': this.o.apiKey,
      'anthropic-version': this.o.anthropicVersion,
    }
    if (this.o.fallbacks) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'
    try {
      const res = await fetch(`${this.o.baseURL}/v1/messages`, { method: 'POST', headers, body: JSON.stringify(body), signal: abort.signal })
      if (res.status !== 200 || !res.body) throw new SearchAPIError(res.status, await res.text(), res.headers.get('retry-after'))
      const partial = new Map<number, string>()
      let lastWasTool = false
      const decoder = new TextDecoder()
      let buf = ''
      for await (const chunk of res.body as AsyncIterable<Uint8Array>) {
        touch()
        buf += decoder.decode(chunk, { stream: true })
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).replace(/\r$/, '')
          buf = buf.slice(nl + 1)
          if (!line.startsWith('data:')) continue
          let e: Record<string, unknown>
          try {
            e = JSON.parse(line.slice(5).trim()) as Record<string, unknown>
          } catch {
            continue
          }
          const index = typeof e.index === 'number' ? e.index : -1
          switch (e.type) {
            case 'message_start': {
              const m = e.message as Record<string, unknown> | undefined
              if (typeof m?.model === 'string') this.usage.model = m.model
              this.noteContainer(m?.container)
              this.addUsage(m?.usage, true)
              break
            }
            case 'content_block_start': {
              const b = structuredClone(e.content_block) as Block
              blocks[index] = b
              if (b.type === 'server_tool_use' || b.type === 'tool_use') partial.set(index, '')
              if (b.type.endsWith('_tool_result')) this.seen += JSON.stringify(b).toLowerCase()
              if (b.type === 'text') {
                if (lastWasTool) this.parser.breakLine()
                lastWasTool = false
                for (const row of this.parser.push(String(b.text ?? ''), () => this.seen)) yield { type: 'row', row }
              } else if (b.type !== 'thinking' && b.type !== 'redacted_thinking') {
                lastWasTool = true
              }
              break
            }
            case 'content_block_delta': {
              const b = blocks[index]
              const d = e.delta as Record<string, unknown> | undefined
              if (!b || !d) break
              if (d.type === 'text_delta' && typeof d.text === 'string') {
                b.text = String(b.text ?? '') + d.text
                for (const row of this.parser.push(d.text, () => this.seen)) yield { type: 'row', row }
              } else if (d.type === 'input_json_delta' && typeof d.partial_json === 'string') {
                partial.set(index, (partial.get(index) ?? '') + d.partial_json)
              } else if (d.type === 'thinking_delta' && typeof d.thinking === 'string') {
                b.thinking = String(b.thinking ?? '') + d.thinking
              } else if (d.type === 'signature_delta' && typeof d.signature === 'string') {
                b.signature = d.signature
              } else if (d.type === 'citations_delta' && d.citation) {
                const list = Array.isArray(b.citations) ? (b.citations as unknown[]) : []
                list.push(d.citation)
                b.citations = list
              }
              break
            }
            case 'content_block_stop': {
              const b = blocks[index]
              const json = partial.get(index)
              if (b && json !== undefined) {
                // Input streamed as deltas; a block whose input came whole in content_block_start keeps it.
                if (json) {
                  try {
                    b.input = JSON.parse(json)
                  } catch {
                    b.input = {}
                  }
                } else b.input ??= {}
                partial.delete(index)
                const input = b.input as Record<string, unknown>
                if (b.name === 'web_search') {
                  this.webSearches++
                  yield { type: 'progress', stage: 'search', detail: String(input.query ?? '').slice(0, 120) }
                } else if (b.name === 'web_fetch') {
                  this.webFetches++
                  let host = ''
                  try {
                    host = new URL(String(input.url)).hostname.replace(/^www\./, '')
                  } catch {}
                  yield { type: 'progress', stage: 'read', detail: host }
                }
              }
              break
            }
            case 'message_delta': {
              const d = e.delta as Record<string, unknown> | undefined
              if (typeof d?.stop_reason === 'string') this.stopReason = d.stop_reason
              this.noteContainer(d?.container)
              this.addUsage(e.usage, false)
              break
            }
            case 'error': {
              const err = e.error as Record<string, unknown> | undefined
              throw new SearchAPIError(529, JSON.stringify({ type: 'error', error: err }), null)
            }
          }
        }
      }
    } finally {
      this.endTurn()
      clearTimeout(timer)
      outer?.removeEventListener('abort', onOuter)
      abort.abort()
    }
  }

  private noteContainer(c: unknown): void {
    const id = (c as { id?: unknown } | null | undefined)?.id
    if (typeof id === 'string') this.container = id
  }

  /** This turn's usage: message_start has the input so far, the last message_delta the turn's totals. */
  private turnUsage: Usage = emptyUsage()
  private addUsage(raw: unknown, start: boolean): void {
    if (start) this.turnUsage = emptyUsage()
    if (typeof raw !== 'object' || raw === null) return
    const u = raw as Record<string, unknown>
    const set = (k: string, f: 'inputTokens' | 'outputTokens' | 'cacheReadTokens' | 'cacheWrite5mTokens'): void => {
      if (typeof u[k] === 'number' && (u[k] as number) > 0) this.turnUsage[f] = u[k] as number
    }
    set('input_tokens', 'inputTokens')
    set('output_tokens', 'outputTokens')
    set('cache_read_input_tokens', 'cacheReadTokens')
    set('cache_creation_input_tokens', 'cacheWrite5mTokens')
  }

  /** Adds the finished turn's usage to the search's. */
  private endTurn(): void {
    const t = this.turnUsage
    this.usage.inputTokens += t.inputTokens
    this.usage.outputTokens += t.outputTokens
    this.usage.cacheReadTokens += t.cacheReadTokens
    this.usage.cacheWrite5mTokens += t.cacheWrite5mTokens
    this.turnUsage = emptyUsage()
    this.usage.webSearches = this.webSearches
  }
}
