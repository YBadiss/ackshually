import type { StreamEvent } from './answer-state.ts'

/** The server said no, and why, in words for the reader. */
export class Refused extends Error {}

/** The answer's events as they arrive, one JSON object per line. Ends without `completed` when the connection is lost. */
export async function* streamAnswer(href: string, body: { id: string; question: string; photos: string[] }, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(href, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal })
  if (!response.ok || !response.body) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: string }
    // Signed out somewhere else: the page itself takes the reader to signing in.
    if (response.status === 401) location.reload()
    throw error ? new Refused(error) : new Error(`The server answered ${response.status}`)
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const lines = (rest + value).split('\n')
    rest = lines.pop()!
    for (const line of lines) if (line) yield JSON.parse(line) as StreamEvent
  }
}
