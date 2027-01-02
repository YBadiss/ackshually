import { apply, isBusy, newAnswer, stop, type StreamEvent } from '../viewer/answer-state.ts'
import type { Book } from '../viewer/book.ts'
import type { Words } from '../words.ts'
import type { Photo } from './photo.ts'
import { type GameServer, Refused, type Shown } from './server.ts'

/** After a lost connection the server still finishes the answer: how long and how often to look for it. */
export const RECOVER_MS = 180_000
const LOOK_EVERY_MS = 2500

type Waiting = { id: string; question: string; photos: string[]; books: Book[] }
/** What a reload brings back. */
export type Kept = { shown: Shown | null; waiting: Waiting | null; follows: string | null }

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The answer on screen and the question being asked: streams it, finds it again after a lost connection, stops it, rates it. */
export class Conversation {
  /** Asked, and no word of the answer yet: the previous answer stays until then. */
  waiting: Waiting | null = null
  error = ''
  private stream: AbortController | null = null
  /** The last saved answer that was on screen: the next question follows it. */
  private follows: string | null
  /** What was on screen before this question: it comes back when there is no answer. */
  private before: Shown | null = null
  /** The last question's. */
  private photos: Photo[] = []

  constructor(
    public shown: Shown | null,
    private readonly server: Pick<GameServer, 'ask' | 'answer' | 'stop' | 'rate'>,
    private readonly t: Words,
    /** Waited for before the next event, so the page moves one thing at a time. */
    private readonly changed: (event?: StreamEvent) => Promise<void>,
    /** There is no answer: its photos are ready to be asked with again. */
    private readonly unanswered: (photos: Photo[]) => void,
  ) {
    this.follows = shown?.id ?? null
  }

  private get writing(): boolean {
    return !!this.shown && isBusy(this.shown.answer)
  }

  async ask(question: string, photos: Photo[], aloud: boolean): Promise<void> {
    if (this.waiting || this.writing) return
    const abort = new AbortController()
    this.stream = abort
    const id = crypto.randomUUID()
    this.before = this.shown
    this.waiting = { id, question, photos: photos.map((p) => p.id), books: [] }
    this.photos = photos
    this.error = ''
    void this.changed()
    let done = false
    try {
      for await (const event of this.server.ask({ id, question, photos: photos.map((p) => p.base64), aloud, follows: this.follows }, abort.signal)) {
        if (abort.signal.aborted) return
        if ((event as { type: string }).type === 'error') throw new Refused(this.t('The answer got lost. Try again in a moment.'))
        if (event.type === 'books') {
          if (this.waiting) this.waiting.books = event.books
          continue
        }
        if (event.type === 'first_token' && this.waiting) {
          this.shown = { id, answer: newAnswer(question, this.waiting.photos), books: this.waiting.books }
          this.waiting = null
        }
        if (!this.shown) continue
        this.shown = { ...this.shown, answer: apply(this.shown.answer, event) }
        done = event.type === 'completed'
        if (done) this.finished({ ...this.shown, rating: null })
        await this.changed(event)
      }
      if (!done && !abort.signal.aborted) throw new Error('The connection was lost')
    } catch (e) {
      // Leaving or reloading the page also breaks the stream: that's not a failure to show, or to save.
      await pause(300)
      if (abort.signal.aborted) return
      if (e instanceof Refused) this.fail(e.message)
      else await this.recover(id, abort)
    } finally {
      if (this.stream === abort) this.stream = null
    }
  }

  private finished(shown: Shown): void {
    this.shown = shown
    this.follows = shown.id
  }

  /** Keeps the steps that have arrived; with none, the screen is as it was before the question. */
  private giveUp(): void {
    const answer = this.waiting ? null : this.shown && stop(this.shown.answer)
    if (answer) this.shown = { ...this.shown!, answer }
    else {
      if (!this.waiting) this.shown = this.before
      this.unanswered(this.photos)
    }
    this.waiting = null
  }

  private fail(message: string): void {
    this.giveUp()
    this.error = message
    void this.changed()
  }

  stop(): void {
    const id = this.waiting?.id ?? (this.writing ? this.shown!.id : null)
    if (!id) return
    this.leave()
    this.server.stop(id)
    this.giveUp()
    void this.changed()
  }

  /** The connection went, or the page was reloaded: the server finishes the answer and saves it, so it's read from there. */
  private async recover(id: string, abort = new AbortController()): Promise<void> {
    this.stream = abort
    const until = Date.now() + RECOVER_MS
    while (Date.now() < until) {
      const shown = await this.server.answer(id).catch(() => null)
      if (abort.signal.aborted) return
      if (shown) {
        this.stream = null
        this.waiting = null
        this.finished(shown)
        return this.changed({ type: 'completed' })
      }
      await pause(LOOK_EVERY_MS)
      if (abort.signal.aborted) return
    }
    this.fail(this.t('The answer got lost. Check your connection and try again.'))
  }

  /** The same thumb again takes it back. */
  async rate(rating: boolean): Promise<boolean> {
    const rated = this.shown
    if (rated?.rating === undefined) return true
    const set = (to: boolean | null) => {
      if (this.shown?.id === rated.id) this.shown = { ...this.shown, rating: to }
      void this.changed()
    }
    const to = rated.rating === rating ? null : rating
    set(to)
    if (await this.server.rate(rated.id, to)) return true
    set(rated.rating)
    return false
  }

  // A reload

  get kept(): Kept {
    const { shown, waiting, follows } = this
    // The server has the photos once the answer is finished.
    return {
      shown: shown && shown.answer.phase !== 'done' ? { ...shown, answer: { ...shown.answer, photos: [] } } : shown,
      waiting: waiting && { ...waiting, photos: [] },
      follows,
    }
  }

  restore({ shown, waiting, follows }: Kept): void {
    this.shown = shown
    this.waiting = waiting
    this.follows = follows
  }

  /** The stream went away with the page. */
  resume(): void {
    const id = this.waiting?.id ?? (this.writing ? this.shown!.id : null)
    if (id) void this.recover(id)
  }

  /** The page goes; the server finishes the answer. */
  leave(): void {
    this.stream?.abort()
    this.stream = null
  }
}
