import type { Voice } from './asking.ts'
import { sound, soundFor } from './sound.ts'

/** Past this, the browser's own voice says the line. */
const TOO_LONG_MS = 5000
/** Lines kept: to say again, and the ones fetched ahead. */
const KEPT = 8

/** Google's voice through our server, or the browser's own when a line doesn't come. */
export class Speaker implements Voice {
  private pending = false
  private speaking = false
  private source: AudioBufferSourceNode | null = null
  private line = 0
  private readonly lines = new Map<string, Promise<AudioBuffer>>()

  constructor(
    private readonly href: string,
    private readonly language: string,
    private readonly changed: () => void,
  ) {}

  get on(): boolean {
    return this.pending || this.speaking
  }

  unlock(): void {
    void sound().resume().catch(() => {})
  }

  prepare(lines: string[]): void {
    for (const l of lines) void this.fetch(l).catch(() => {})
  }

  speak(text: string): void {
    this.stop()
    const n = this.line
    this.pending = true
    this.changed()
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('The voice is late')), TOO_LONG_MS))
    Promise.race([this.fetch(text).then((audio) => this.play(audio, n)), late]).catch((e: unknown) => {
      if (n !== this.line || this.speaking) return
      console.info(e)
      this.sayHere(text, n)
    })
  }

  stop(): void {
    this.line++
    this.source?.stop()
    this.source = null
    globalThis.speechSynthesis?.cancel()
    const was = this.on
    this.pending = this.speaking = false
    if (was) this.changed()
  }

  private async play(audio: AudioBuffer, n: number): Promise<void> {
    // Late: the browser's own voice may be saying it.
    const over = () => n !== this.line || this.speaking
    if (over()) return
    soundFor('playback')
    const context = sound()
    if (context.state !== 'running') await context.resume()
    if (over()) return
    const source = context.createBufferSource()
    source.buffer = audio
    source.connect(context.destination)
    source.addEventListener('ended', () => this.ended(n))
    this.source = source
    source.start()
    this.started()
  }

  private sayHere(text: string, n: number): void {
    const synthesis = globalThis.speechSynthesis
    if (!synthesis) return this.ended(n)
    soundFor('playback')
    const words = new SpeechSynthesisUtterance(text)
    words.lang = this.language === 'fr' ? 'fr-FR' : 'en-US'
    for (const e of ['end', 'error'] as const) words.addEventListener(e, () => this.ended(n))
    // Some browsers never say that it ended.
    setTimeout(() => this.ended(n), 3000 + text.length * 110)
    synthesis.speak(words)
    this.started()
  }

  private started(): void {
    this.pending = false
    this.speaking = true
    this.changed()
  }

  private ended(n: number): void {
    if (n !== this.line) return
    this.pending = this.speaking = false
    this.source = null
    this.changed()
  }

  private fetch(text: string): Promise<AudioBuffer> {
    const kept = this.lines.get(text)
    if (kept) return kept
    const audio = (async () => {
      const r = await fetch(this.href, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) })
      if (!r.ok) throw new Error(`The voice answered ${r.status}`)
      return sound().decodeAudioData(await r.arrayBuffer())
    })()
    this.lines.set(text, audio)
    audio.catch(() => this.lines.delete(text))
    if (this.lines.size > KEPT) this.lines.delete(this.lines.keys().next().value!)
    return audio
  }
}
