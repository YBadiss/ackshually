import { type Answer, isBusy } from '../answer-state.ts'
import type { Words } from '../../words.ts'
import { WaitingLines } from './waiting-lines.ts'

// Game Night (S18): asks out loud and says the answers, over the session's own questions. The iPhone app's rules
// (`GameNightModel.swift`): hold to talk and let go to ask; a tap starts too, and another one asks. A press while it talks
// hushes it (a tap does only that). The microphone and the voice are never on together.

/** A press shorter than this is a tap. */
const TAP_MS = 350
/** People let go on their last word: the microphone stays on this long. */
const TAIL_MS = 300
/** A tap started it and nobody ended it. */
const LONGEST_MS = 45_000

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
  /** Fetching a line. */
  readonly pending: boolean
  readonly speaking: boolean
  readonly level: number
}

/** The session, as the viewer has it. */
export interface Session {
  now(): { answer: Answer | null; waiting: boolean; error: string }
  ask(question: string): void
  stop(): void
  /** The words of a recording; '' when there were none. Throws an `Error` with words for the reader. */
  hear(recording: Blob, signal: AbortSignal): Promise<string>
}

export type NightState = 'ready' | 'listening' | 'tapped' | 'checking' | 'speaking' | 'answered' | 'failed'
export type NightContent = { state: NightState; headline: string; note: string; retry: boolean }

export class GameNight {
  private mic: 'off' | 'opening' | 'on' | 'ending' = 'off'
  private tapToSend = false
  private pressedAt: number | null = null
  /** This press hushed the voice or cancelled the question: a tap does nothing more. */
  private interrupted = false
  private pressSends = false
  /** A recording being written down. */
  private hearing: AbortController | null = null
  /** What covers that wait. */
  private line = ''
  /** The last question, as it was heard. */
  private heard = ''
  /** Asked while the last answer was still being written: it goes once that one is done, so it can follow up on it. */
  private next: string | null = null
  private said: boolean
  private failure: { message: string; note?: string } | null = null
  private nothingHeard = false
  private attempt = 0
  private longest: ReturnType<typeof setTimeout> | undefined
  private readonly lines: WaitingLines

  constructor(
    private readonly session: Session,
    private readonly ear: Ear,
    private readonly voice: Voice,
    private readonly t: Words,
    private readonly changed: () => void,
    /** The microphone was allowed before. */
    private allowed = false,
  ) {
    this.lines = new WaitingLines(t)
    // An answer from before isn't said by itself: only again, on demand.
    this.said = !this.isPending()
  }

  private isPending(): boolean {
    const { answer, waiting } = this.session.now()
    return waiting || (!!answer && isBusy(answer))
  }

  // The screen

  get state(): NightState {
    if (this.mic === 'on') return this.tapToSend ? 'tapped' : 'listening'
    if (this.mic === 'ending' || this.hearing || this.next !== null) return 'checking'
    if (this.failure) return 'failed'
    const { answer, waiting } = this.session.now()
    if (waiting || !this.said) return 'checking'
    if (!answer) return 'ready'
    return this.voice.pending ? 'checking' : this.voice.speaking ? 'speaking' : 'answered'
  }

  get content(): NightContent {
    const { t, state } = this
    const { answer, error } = this.session.now()
    const question = this.heard || (answer?.question ?? '')
    const note = this.nothingHeard ? t('Didn’t catch that. Hold the button while you talk.') : error
    const show = (headline: string, more = '') => ({ state, headline, note: more, retry: state === 'failed' && !!this.heard })
    if (state === 'listening' || state === 'tapped') return show(t('Listening…'))
    if (state === 'failed') return show(this.failure!.message, this.failure!.note)
    if (state === 'checking' && !this.heard) return show(this.line || (question && t('“%@”', question)))
    if (question) return show(t('“%@”', question), note)
    return show(t('What’s the debate?'), note || (this.allowed ? '' : t('Your browser will ask for the microphone. Say yes, or it’s going to be a quiet night.')))
  }

  /** The voice heard, theirs or its own, from 0 to 1. */
  get level(): number {
    return this.mic === 'on' ? this.ear.level : this.voice.speaking ? this.voice.level : 0
  }

  // The button

  press(): void {
    if (this.pressedAt !== null) return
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

  /** Stops the voice, or a question whose answer hasn't started. An answer already being said is still written to the end,
   *  so it is in the session and the next question can follow up on it. */
  private hush(): void {
    if (this.hearing || this.next !== null || this.voice.pending || this.voice.speaking) this.interrupted = true
    this.hearing?.abort()
    this.hearing = null
    this.voice.stop()
    if (this.next !== null) this.next = null
    else if (!this.said && this.isPending()) {
      this.interrupted = true
      this.session.stop()
    }
    // What it hadn't said yet stays unsaid.
    this.said = true
    this.failure = null
    this.nothingHeard = false
  }

  // Listening

  private async listen(): Promise<void> {
    const n = ++this.attempt
    this.mic = 'opening'
    this.tapToSend = false
    this.changed()
    try {
      await this.ear.start()
    } catch (e) {
      if (n !== this.attempt) return
      this.mic = 'off'
      if (!(e instanceof NoMicrophone)) console.warn(e)
      const missing = e instanceof NoMicrophone && e.why === 'missing'
      const note = missing ? this.t('There’s no microphone here. Try on your phone.') : this.t('Allow the microphone for this page in your browser’s settings, then hold the button again.')
      this.heard = ''
      this.failure = { message: this.t('I can’t hear you.'), note }
      return this.changed()
    }
    this.allowed = true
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
    this.heard = ''
    this.line = this.lines.next()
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
    this.voice.speak(this.line)
    this.prepare()
    this.changed()
    try {
      const question = await this.session.hear(recording, hearing.signal)
      if (hearing.signal.aborted) return
      this.hearing = null
      if (!question) return this.missed()
      this.ask(question)
    } catch (e) {
      if (hearing.signal.aborted) return
      this.hearing = null
      this.fail(e instanceof Error ? e.message : String(e))
    }
  }

  private missed(): void {
    this.voice.stop()
    this.nothingHeard = true
    this.changed()
  }

  // Asking

  private ask(question: string): void {
    this.heard = question
    if (this.isPending()) this.next = question
    else this.start(question)
    this.changed()
  }

  private start(question: string): void {
    this.next = null
    this.failure = null
    this.said = false
    this.session.ask(question)
  }

  retry(): void {
    if (!this.heard) return
    this.voice.unlock()
    this.voice.speak(this.lines.next())
    this.ask(this.heard)
  }

  // Saying the answer

  /** The session changed: says the answer once it is here, or why there is none. */
  news(): void {
    if (this.next !== null) {
      if (!this.isPending()) this.start(this.next)
      return
    }
    const { answer, waiting, error } = this.session.now()
    if (this.said || waiting) return
    const line = answer && spokenOf(answer)
    if (line && !error) {
      this.said = true
      this.voice.speak(line)
    } else if (error) this.fail(error)
    // Stopped from elsewhere: nothing is coming.
    else if (!answer || !isBusy(answer)) this.said = true
  }

  private fail(message: string): void {
    this.said = true
    this.failure = { message }
    this.voice.speak(message)
    this.changed()
  }

  sayAgain(): void {
    const { answer } = this.session.now()
    const line = answer && spokenOf(answer)
    if (!line) return
    this.voice.unlock()
    this.voice.speak(line)
  }

  /** The waiting words must come at once. */
  prepare(): void {
    this.voice.prepare(this.lines.upcoming)
  }

  /** Quiet: the microphone and the voice are off (Show Me, another tab). An answer under way is still written. */
  quiet(): void {
    this.pressedAt = null
    this.hearing?.abort()
    this.hearing = null
    this.next = null
    this.voice.stop()
    this.said = true
    this.stopListening()
  }
}

/** The words written to be heard; an answer asked in the rulebook has none: its verdict. */
const spokenOf = (a: Answer): string => a.spoken || (isBusy(a) ? '' : a.verdict)
