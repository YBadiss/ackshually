import { type Answer, isBusy } from '../viewer/answer-state.ts'
import type { Words } from '../words.ts'
import { type ReadingWatch, readingWords } from './reading.ts'
import { WaitingLines } from './waiting-lines.ts'

// Asking, out loud (Talk) or typed (Rules): one conversation, one microphone, one voice. The iPhone app's
// rules (`AskModel.swift`): hold to talk and let go to ask; a tap starts too, and another one asks. A press while it checks
// or talks hushes it (a tap does only that). The microphone and the voice are never on together.

/** A press shorter than this is a tap. */
const TAP_MS = 350
/** People let go on their last word: the microphone stays on this long. */
const TAIL_MS = 300
/** A tap started it and nobody ended it. */
const LONGEST_MS = 45_000
/** The meeple says something else this often while it checks or reads: it isn't stuck. */
const NEXT_LINE_MS = 4000

/** The browser said no, or has no microphone. */
export class NoMicrophone extends Error {
  constructor(readonly why: 'refused' | 'missing') {
    super(`Microphone: ${why}`)
  }
}

export interface Ear {
  /** Once it hears; `NoMicrophone` when it can't. */
  start(): Promise<void>
  /** What was said, and the microphone off; null for nothing. */
  stop(): Promise<Blob | null>
  cancel(): void
  readonly level: number
}

export interface Voice {
  /** Called in a tap: browsers only let a page make a sound after one. */
  unlock(): void
  speak(text: string): void
  /** These are likely to be said soon. */
  prepare(lines: string[]): void
  stop(): void
  /** Saying a line, or fetching it. */
  readonly on: boolean
}

/** The conversation, as the page has it. */
export interface Table {
  /** `question`: the one being answered, else the one of the answer on screen. */
  now(): { question: string; answer: Answer | null; waiting: boolean; error: string }
  ask(question: string, aloud: boolean): void
  stop(): void
  /** Typed words whose answer was given up: back to the field, to rephrase. */
  giveBack(question: string): void
  /** The words of a recording; '' when there were none. Throws an `Error` with words for the reader. */
  hear(recording: Blob, signal: AbortSignal): Promise<string>
}

/** `reading`: a book in play isn't read yet, so nothing can be asked. */
export type AskState = 'reading' | 'ready' | 'listening' | 'tapped' | 'checking' | 'speaking' | 'answered' | 'failed'
/** What the meeple says. */
export type AskContent = { state: AskState; question: string; text: string; hint: string; retry: boolean }
type Question = { text: string; aloud: boolean }

export class Asking {
  private mic: 'off' | 'opening' | 'on' | 'ending' = 'off'
  private tapToSend = false
  private pressedAt: number | null = null
  /** This press hushed the voice or cancelled the question: a tap does nothing more. */
  private interrupted = false
  private pressSends = false
  /** A recording being written down. */
  private hearing: AbortController | null = null
  /** What covers the wait. */
  private line = ''
  /** Lines said while it reads a book. */
  private asides = 0
  private nextLine: ReturnType<typeof setTimeout> | undefined
  /** Its short answer isn't here yet. */
  private awaiting: Question | null = null
  /** Asked while the last answer was still being written: it goes once that one is done, so it can follow up on it. */
  private next: Question | null = null
  private failure: { message: string; note?: string; question?: Question } | null = null
  private nothingHeard = false
  private attempt = 0
  private longest: ReturnType<typeof setTimeout> | undefined
  private readonly lines: WaitingLines
  /** The browser will ask for the microphone. */
  willAskForMic = false
  /** Rules: nothing is said. */
  private silent = false

  constructor(
    private readonly table: Table,
    private readonly ear: Ear,
    private readonly voice: Voice,
    private readonly t: Words,
    private readonly changed: () => void,
    private readonly books: Pick<ReadingWatch, 'now' | 'justDone' | 'again'> = { now: null, justDone: false, again: async () => {} },
  ) {
    this.lines = new WaitingLines(t)
  }

  /** A few words to cover the wait, and others after them until it's over. */
  private cover(): void {
    this.line = this.lines.next()
    this.keepTalking()
  }

  private keepTalking(): void {
    clearTimeout(this.nextLine)
    this.nextLine = setTimeout(() => {
      const { state } = this
      if (state === 'reading') this.asides++
      else if (state === 'checking') this.line = this.lines.next()
      else return
      this.keepTalking()
      this.changed()
    }, NEXT_LINE_MS)
  }

  /** In the browser, not when the server draws the page. */
  begin(): void {
    if (this.books.now) this.keepTalking()
  }

  leave(): void {
    this.quiet()
    clearTimeout(this.nextLine)
  }

  private isPending(): boolean {
    const { answer, waiting } = this.table.now()
    return waiting || (!!answer && isBusy(answer))
  }

  /** The page came back in the middle of a question: its answer is shown, not said. */
  resume(): void {
    const { question, answer } = this.table.now()
    if (!this.isPending() || (answer && !this.table.now().waiting && shortAnswer(answer))) return
    this.cover()
    this.awaiting = { text: question, aloud: false }
  }

  /** What covers the wait now. */
  get waitingLine(): string {
    return this.line
  }

  /** A question on its way that the conversation doesn't have yet. */
  get isAskingNext(): boolean {
    return this.mic === 'ending' || !!this.hearing || !!this.next
  }

  // The screen

  get state(): AskState {
    if (this.books.now) return 'failed' in this.books.now ? 'failed' : 'reading'
    if (this.mic === 'on') return this.tapToSend ? 'tapped' : 'listening'
    if (this.mic === 'ending' || this.hearing || this.next || this.awaiting) return 'checking'
    if (this.failure) return 'failed'
    if (!this.table.now().answer) return 'ready'
    return this.voice.on ? 'speaking' : 'answered'
  }

  get content(): AskContent {
    const { t, state } = this
    const { question, answer, error } = this.table.now()
    const unread = this.books.now
    if (unread) return { state, question: '', ...readingWords(unread, this.asides, t), retry: state === 'failed' }
    const say = (text: string, hint = '', about = '') => ({ state, question: about, text, hint, retry: state === 'failed' && !!this.failure?.question })
    if (this.mic === 'opening' && this.willAskForMic) return say(t('Say yes to the microphone, and I’m all ears.'))
    if (state === 'listening' || state === 'tapped') return say(t('Go on, I’m listening.'), state === 'tapped' ? t('Tap to ask') : t('Let go to ask'))
    if (state === 'checking') return say(this.line, '', this.mic === 'ending' || this.hearing ? '' : (this.next?.text ?? question))
    if (state === 'failed') return say(this.failure!.message, this.failure!.note, this.failure!.question?.text)
    const hint = this.nothingHeard ? t('Didn’t catch that. Hold the mic while you talk.') : error
    if (answer) return say(shortAnswer(answer), hint, question)
    return say(this.books.justDone ? t('Done! What are we arguing about?') : t('What are we arguing about?'), hint || t('Hold the mic, or tap it.'))
  }

  /** Their voice, from 0 to 1. */
  get level(): number {
    return this.mic === 'on' ? this.ear.level : 0
  }

  // The button

  press(): void {
    if (this.pressedAt !== null || this.books.now) return
    this.pressedAt = performance.now()
    this.interrupted = false
    this.pressSends = this.mic === 'on'
    this.voice.unlock()
    if (this.pressSends) return
    this.hush()
    void this.listen()
  }

  release(): void {
    if (this.pressedAt === null) return
    const held = performance.now() - this.pressedAt
    this.pressedAt = null
    this.voice.unlock()
    if (this.pressSends) return void this.send()
    if (held >= TAP_MS) {
      // Let go (or allowed the microphone, the first time) before it was on.
      if (this.mic === 'on') void this.send()
      else this.stopListening()
    } else if (this.interrupted) this.stopListening()
    else this.tapToSend = this.mic !== 'off'
    this.changed()
  }

  /** The system took the touch away (an alert, a call). */
  cancelPress(): void {
    if (this.pressedAt === null) return
    this.pressedAt = null
    this.stopListening()
  }

  /** Stops the voice, or a question whose short answer isn't here. One already shown is still written to the end, so it
   *  is saved and the next question can follow up on it. */
  private hush(): void {
    if (this.hearing || this.next || this.awaiting || this.voice.on) this.interrupted = true
    this.hearing?.abort()
    this.hearing = null
    this.voice.stop()
    const dropped = this.next ?? this.awaiting
    if (this.next) this.next = null
    else if (this.awaiting) {
      this.awaiting = null
      this.table.stop()
    }
    if (dropped && !dropped.aloud) this.table.giveBack(dropped.text)
    this.failure = null
    this.nothingHeard = false
  }

  // Listening

  private async listen(): Promise<void> {
    const n = ++this.attempt
    this.mic = 'opening'
    this.tapToSend = false
    // The waiting words must come at once. Fetched while they talk: typing needs none.
    this.voice.prepare(this.lines.upcoming)
    this.changed()
    try {
      await this.ear.start()
    } catch (e) {
      if (n !== this.attempt) return
      this.mic = 'off'
      if (!(e instanceof NoMicrophone)) console.warn(e)
      const missing = e instanceof NoMicrophone && e.why === 'missing'
      const note = missing ? this.t('There’s no microphone here. You can still type: tap the book.') : this.t('Allow the microphone for this page in your browser’s settings. Or type: tap the book.')
      this.failure = { message: this.t('I can’t hear you.'), note }
      return this.changed()
    }
    this.willAskForMic = false
    // Given up meanwhile: `stopListening` turned it off, or a newer press owns it.
    if (n !== this.attempt) return
    this.mic = 'on'
    this.longest = setTimeout(() => void this.send(), LONGEST_MS)
    this.changed()
  }

  private stopListening(): void {
    this.attempt++
    clearTimeout(this.longest)
    this.mic = 'off'
    this.ear.cancel()
    this.changed()
  }

  private async send(): Promise<void> {
    if (this.mic !== 'on') return
    const n = ++this.attempt
    clearTimeout(this.longest)
    this.mic = 'ending'
    this.cover()
    this.changed()
    await new Promise((resolve) => setTimeout(resolve, TAIL_MS))
    if (n !== this.attempt) return
    const recording = await this.ear.stop()
    if (n !== this.attempt) return
    this.mic = 'off'
    if (!recording) return this.missed()
    const hearing = new AbortController()
    this.hearing = hearing
    // Said at once: it covers the time the question takes to be written down, too.
    this.say(this.line)
    this.changed()
    try {
      const text = await this.table.hear(recording, hearing.signal)
      if (hearing.signal.aborted) return
      this.hearing = null
      if (!text) return this.missed()
      this.ask({ text, aloud: !this.silent })
    } catch (e) {
      if (hearing.signal.aborted) return
      this.hearing = null
      this.fail(e instanceof Error ? e.message : String(e), true)
    }
  }

  private missed(): void {
    this.voice.stop()
    this.nothingHeard = true
    this.changed()
  }

  // Asking

  /** Typed, or tapped (Chess's questions). `aloud`: only in a tap, or the browser refuses to make a sound. */
  type(question: string, aloud = !this.silent): void {
    const text = question.trim()
    if (!text || this.books.now) return
    this.hush()
    this.cover()
    if (aloud) {
      this.voice.unlock()
      this.say(this.line)
    }
    this.ask({ text, aloud })
  }

  private ask(question: Question): void {
    if (this.isPending()) this.next = question
    else this.start(question)
    this.changed()
  }

  private start(question: Question): void {
    this.next = null
    this.failure = null
    this.awaiting = question
    this.table.ask(question.text, question.aloud)
  }

  retry(): void {
    if (this.books.now) {
      this.asides = 0
      void this.books.again().then(() => this.keepTalking())
      return
    }
    const question = this.failure?.question
    if (!question) return
    this.hush()
    this.cover()
    if (question.aloud) {
      this.voice.unlock()
      this.say(this.line)
    }
    this.ask(question)
  }

  /** Stop: the question is taken back. */
  takeBack(): void {
    this.hush()
    this.changed()
  }

  // The short answer

  /** The conversation changed: the short answer is here (and said, if it was asked out loud), or why there is none. */
  news(): void {
    if (this.next) {
      if (!this.isPending()) this.start(this.next)
      return
    }
    const question = this.awaiting
    const { answer, waiting, error } = this.table.now()
    if (!question || waiting) return
    if (error) return this.fail(error, question.aloud, question)
    const short = answer && shortAnswer(answer)
    if (!short && answer && isBusy(answer)) return
    this.awaiting = null
    if (short && question.aloud) this.say(short)
    this.changed()
  }

  private fail(message: string, aloud: boolean, question?: Question): void {
    this.awaiting = null
    this.failure = { message, question }
    if (aloud) this.say(message)
    this.changed()
  }

  /** The speaker button: says the short answer, or hushes it. */
  toggleVoice(): void {
    const { answer } = this.table.now()
    this.voice.unlock()
    if (this.voice.on) this.voice.stop()
    else if (answer) this.voice.speak(shortAnswer(answer))
    this.changed()
  }

  private say(text: string): void {
    if (!this.silent) this.voice.speak(text)
  }

  /** To Rules, and back: the voice stops, a microphone still listening is given up, and a question already asked (or being
   *  written down) gets its answer there, unsaid. */
  silence(on: boolean): void {
    this.silent = on
    if (!on) return
    this.pressedAt = null
    if (this.next) this.next.aloud = false
    if (this.awaiting) this.awaiting.aloud = false
    if (!this.failure?.question) this.failure = null
    this.nothingHeard = false
    this.voice.stop()
    if (this.mic === 'on' || this.mic === 'opening') this.stopListening()
  }

  /** The microphone and the voice are off (another tab is open). An answer still comes, unsaid. */
  quiet(): void {
    this.pressedAt = null
    this.hearing?.abort()
    this.hearing = null
    if (this.next) this.next.aloud = false
    if (this.awaiting) this.awaiting.aloud = false
    this.voice.stop()
    this.stopListening()
  }
}

/** The words written to be read at a glance or heard; an answer from before them has its verdict. */
export const shortAnswer = (a: Answer): string => a.spoken || (isBusy(a) ? '' : a.verdict)

/** The meeple looks something up in a rulebook, or reads it for the first time. */
export const isReading = (s: AskState): boolean => s === 'checking' || s === 'reading'
