import type { StreamEvent } from './answer-state.ts'

/** The answer's events as they arrive, one JSON object per line. Aborting `signal` also stops the server. */
export async function* streamAnswer(href: string, body: { question: string; asked: number; pace: number }, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(href, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal })
  if (!response.ok || !response.body) throw new Error(`The server answered ${response.status}`)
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
