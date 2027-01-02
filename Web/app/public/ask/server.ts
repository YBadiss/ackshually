import type { Answer, StreamEvent } from '../viewer/answer-state.ts'
import type { Book } from '../viewer/book.ts'
import type { Reading } from './reading.ts'

/** The server said no, and why, in words for the reader. */
export class Refused extends Error {}

/** An answer and the books it was asked with. */
export type Shown = { id: string; answer: Answer; books: Book[] }
/** `follows`: the answer on screen. The server knows which books are in play, so it says whether the question continues it. */
export type Question = { id: string; question: string; photos: string[]; aloud: boolean; follows: string | null }
/** The books come first, then the answer's events. */
export type AskEvent = { type: 'books'; books: Book[] } | StreamEvent

/** What a game's page asks our server, all under the game's address. */
export class GameServer {
  constructor(
    private readonly href: string,
    private readonly stopHref: string,
  ) {}

  /** The answer's events as they arrive, one JSON object per line. Ends without `completed` when the connection is lost. */
  async *ask(question: Question, signal: AbortSignal): AsyncGenerator<AskEvent> {
    const response = await post(`${this.href}/ask`, question, { signal })
    if (!response.ok || !response.body) throw await refusal(response)
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let rest = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      const lines = (rest + value).split('\n')
      rest = lines.pop()!
      for (const line of lines) if (line) yield JSON.parse(line) as AskEvent
    }
  }

  /** A saved answer; null while it isn't there. */
  async answer(id: string): Promise<Shown | null> {
    const response = await fetch(`${this.href}/answers/${id}`)
    if (response.status === 202) return null
    if (!response.ok) throw new Error(`The server answered ${response.status}`)
    return (await response.json()) as Shown
  }

  /** What is left to read of the books in play; null when they can be asked about. */
  reading = (): Promise<Reading | null> => this.look()
  readAgain = (): Promise<Reading | null> => this.look({ method: 'POST' })

  private async look(how?: RequestInit): Promise<Reading | null> {
    const response = await fetch(`${this.href}/reading`, how)
    if (!response.ok) throw await refusal(response)
    return ((await response.json()) as { reading: Reading | null }).reading
  }

  /** Told apart from a lost connection: this answer isn't finished, nor saved. */
  stop(id: string): void {
    void post(this.stopHref, { id }, { keepalive: true }).catch(() => {})
  }

  /** The words of a recording; '' when nobody spoke. */
  async hear(recording: Blob, signal: AbortSignal): Promise<string> {
    const response = await fetch(`${this.href}/hear`, { method: 'POST', headers: { 'content-type': recording.type }, body: recording, signal })
    if (!response.ok) throw await refusal(response)
    return ((await response.json()) as { text: string }).text
  }
}

const post = (href: string, body: unknown, options: RequestInit = {}): Promise<Response> =>
  fetch(href, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...options })

async function refusal(response: Response): Promise<Error> {
  const { error } = (await response.json().catch(() => ({}))) as { error?: string }
  // Signed out somewhere else: the page itself takes the reader to signing in.
  if (response.status === 401) location.reload()
  return error ? new Refused(error) : new Error(`The server answered ${response.status}`)
}
