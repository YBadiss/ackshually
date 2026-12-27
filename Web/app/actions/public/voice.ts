// Hold to talk and tap to dictate. The browser listens and transcribes (`SpeechRecognition`): Chrome sends the audio to
// Google, Safari to Apple (see README); our server never gets any. `?voice=scripted` pretends, for tests.

export type VoiceMode = 'idle' | 'pressed' | 'holding' | 'dictating' | 'finishing'

export interface Listener {
  /** Starts listening; `heard` gets everything said so far, each time it changes. */
  start(heard: (text: string) => void, ended: (error: string | null) => void): void
  /** Stops and waits for the last words. */
  finish(): Promise<string>
  abort(): void
}

const HOLD_MS = 280
/** Sliding left by this share of the field's width cancels. */
const CANCEL_SHARE = 0.18

/** What a press on the microphone means: short = dictation into the field, long = talk and send on release. */
export class Voice {
  mode: VoiceMode = 'idle'
  transcript = ''
  cancelArmed = false
  error = ''
  private timer: ReturnType<typeof setTimeout> | undefined
  private stopsDictation = false

  constructor(
    private readonly listener: () => Listener | string,
    private readonly on: { change: () => void; dictated: (text: string) => void; send: (text: string) => void },
  ) {}

  private current: Listener | null = null

  press(): void {
    if (this.mode === 'finishing') return
    this.stopsDictation = this.mode === 'dictating'
    if (this.stopsDictation) return
    this.error = this.transcript = ''
    this.cancelArmed = false
    const listener = this.listener()
    if (typeof listener === 'string') return this.fail(listener)
    this.current = listener
    this.mode = 'pressed'
    // Listening starts with the press, so the first word isn't lost while we find out if it's a hold.
    listener.start(
      (text) => {
        if (this.current !== listener) return
        this.transcript = text
        if (this.mode === 'dictating') this.on.dictated(text)
        this.on.change()
      },
      (error) => {
        if (this.current !== listener || this.mode === 'finishing') return
        if (error) this.fail(error)
        // Dictation ends by itself after a silence, on some browsers.
        else if (this.mode === 'dictating') this.reset()
      },
    )
    this.timer = setTimeout(() => {
      if (this.mode !== 'pressed') return
      this.mode = 'holding'
      navigator.vibrate?.(10)
      this.on.change()
    }, HOLD_MS)
    this.on.change()
  }

  slide(dx: number, width: number): void {
    if (this.mode !== 'holding') return
    const armed = dx < -width * CANCEL_SHARE
    if (armed === this.cancelArmed) return
    this.cancelArmed = armed
    navigator.vibrate?.(5)
    this.on.change()
  }

  async release(): Promise<void> {
    clearTimeout(this.timer)
    if (this.stopsDictation) {
      this.stopsDictation = false
      return this.stop()
    }
    if (this.mode === 'pressed') {
      this.mode = 'dictating'
      if (this.transcript) this.on.dictated(this.transcript)
      return this.on.change()
    }
    if (this.mode !== 'holding') return
    if (this.cancelArmed) return this.cancel()
    this.mode = 'finishing'
    this.on.change()
    const listener = this.current
    const text = ((await listener?.finish()) ?? '').trim()
    if (this.current !== listener) return
    if (text) {
      this.clear()
      this.on.send(text)
    } else this.fail('Didn’t catch that. Hold the microphone while you talk.')
  }

  /** Keyboard and screen readers: a plain click is a tap. */
  async toggle(): Promise<void> {
    this.press()
    await this.release()
  }

  /** Ends dictation, keeping its words. */
  stop(): void {
    if (this.mode !== 'dictating') return
    this.cancel()
  }

  cancel(): void {
    clearTimeout(this.timer)
    const listener = this.current
    this.reset()
    listener?.abort()
  }

  private clear(): void {
    this.current = null
    this.mode = 'idle'
    this.cancelArmed = false
  }

  private reset(): void {
    this.clear()
    this.on.change()
  }

  private fail(error: string): void {
    clearTimeout(this.timer)
    this.error = error
    this.reset()
  }
}

type Heard = { transcript: string }

/** One text from the browser's results. Chrome on Android repeats what came before in each result; others only add. */
export function joinResults(results: Heard[]): string {
  const parts: string[] = []
  for (const { transcript } of results) {
    const text = transcript.trim()
    if (!text) continue
    if (parts.length && text.toLowerCase().startsWith(parts.at(-1)!.toLowerCase())) parts[parts.length - 1] = text
    else parts.push(text)
  }
  return parts.join(' ')
}

type Recognition = EventTarget & {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  stop(): void
  abort(): void
}

export function browserListener(): Listener | string {
  if (new URLSearchParams(location.search).get('voice') === 'scripted') return new ScriptedListener()
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  const Api = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!window.isSecureContext) return 'The microphone needs the https:// address of this page.'
  if (!Api) return 'This browser can’t turn speech into text. The keyboard’s own microphone works.'
  return new BrowserListener(new Api())
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'The microphone is blocked. Allow it for this site in the browser’s settings.',
  'service-not-allowed': 'Speech recognition is off. On iPhone, turn on Settings › General › Keyboard › Enable Dictation.',
  'audio-capture': 'No microphone found.',
  network: 'This browser’s speech service can’t be reached.',
  'language-not-supported': 'This browser can’t transcribe this language.',
}

class BrowserListener implements Listener {
  private text = ''
  private finished: (() => void) | null = null
  private over = false

  constructor(private readonly recognition: Recognition) {
    recognition.interimResults = true
    recognition.continuous = true
    recognition.lang = navigator.language
  }

  start(heard: (text: string) => void, ended: (error: string | null) => void): void {
    const r = this.recognition
    let error: string | null = null
    r.addEventListener('result', (e) => {
      const { results } = e as Event & { results: ArrayLike<ArrayLike<Heard>> }
      this.text = joinResults(Array.from(results, (x) => x[0]!))
      heard(this.text)
    })
    r.addEventListener('error', (e) => {
      const code = (e as Event & { error: string }).error
      if (code !== 'no-speech' && code !== 'aborted') error = ERRORS[code] ?? `Speech recognition failed (${code}).`
    })
    r.addEventListener('end', () => {
      this.over = true
      this.finished?.()
      ended(error)
    })
    r.start()
  }

  async finish(): Promise<string> {
    if (!this.over) {
      const end = new Promise<void>((resolve) => (this.finished = resolve))
      this.recognition.stop()
      // Safari sometimes never says it's done: send what was heard.
      await Promise.race([end, new Promise((resolve) => setTimeout(resolve, 1500))])
    }
    this.recognition.abort()
    return this.text
  }

  abort(): void {
    this.recognition.abort()
  }
}

class ScriptedListener implements Listener {
  private text = ''
  private timer = 0

  start(heard: (text: string) => void): void {
    const words = 'What happens when my floor line is already full'.split(' ')
    this.timer = window.setInterval(() => {
      const word = words.shift()
      if (!word) return clearInterval(this.timer)
      this.text = `${this.text} ${word}`.trim()
      heard(this.text)
    }, 170)
  }

  async finish(): Promise<string> {
    clearInterval(this.timer)
    await new Promise((resolve) => setTimeout(resolve, 200))
    return this.text
  }

  abort(): void {
    clearInterval(this.timer)
  }
}
