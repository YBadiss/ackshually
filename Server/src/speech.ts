import { createHash } from 'node:crypto'
import { HttpError } from './engine.ts'

// Game Night's voice (decision 2026-12-29-game-night-google-voice): Google's text-to-speech, behind the same session,
// daily caps and usage log as the answers.
//
//   POST /v1/speech {text, language: "en"|"fr", voice: "woman"|"man"} → audio/wav
//
// The text is a line of an answer: it is never logged.

/** What the usage log calls it (`requests.model`). */
export const VOICE_MODEL = 'chirp3-hd'
/** Google's list price; the first million characters of each month are free, so the bill is lower. */
const USD_PER_CHARACTER = 30 / 1_000_000
export const MAX_SPEECH_CHARACTERS = 800

const LANGUAGES: Record<string, string> = { en: 'en-US', fr: 'fr-FR' }
const VOICES: Record<string, string> = { woman: 'Aoede', man: 'Puck' }

export interface Line {
  text: string
  language: string
  voice: string
}

export function speechLine(body: Record<string, unknown>): Line {
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  if (!text || text.length > MAX_SPEECH_CHARACTERS) throw new HttpError(400, 'invalid_request_error', `text must be 1 to ${MAX_SPEECH_CHARACTERS} characters`)
  if (typeof body.language !== 'string' || !Object.hasOwn(LANGUAGES, body.language)) throw new HttpError(400, 'invalid_request_error', 'language is not one we speak')
  if (typeof body.voice !== 'string' || !Object.hasOwn(VOICES, body.voice)) throw new HttpError(400, 'invalid_request_error', 'voice must be woman or man')
  return { text, language: body.language, voice: body.voice }
}

export interface Spoken {
  audio: Buffer
  /** 0 when it was kept from before. */
  costUSD: number
}

/** Keeps the latest lines in memory: the few words that cover the wait are the same for everyone. */
export class Voice {
  private readonly kept = new Map<string, Buffer>()
  private bytes = 0
  private readonly google: { apiKey: string; baseURL: string }
  private readonly maxBytes: number

  constructor(google: { apiKey: string; baseURL: string }, maxBytes = 16 * 1024 * 1024) {
    this.google = google
    this.maxBytes = maxBytes
  }

  /** A line said before, for free. */
  known(line: Line): Buffer | undefined {
    const key = keyOf(line)
    const audio = this.kept.get(key)
    if (audio) {
      this.kept.delete(key)
      this.kept.set(key, audio)
    }
    return audio
  }

  async say(line: Line, signal: AbortSignal): Promise<Spoken> {
    const languageCode = LANGUAGES[line.language]!
    const res = await fetch(`${this.google.baseURL}/v1/text:synthesize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.google.apiKey },
      body: JSON.stringify({
        input: { text: line.text },
        voice: { languageCode, name: `${languageCode}-Chirp3-HD-${VOICES[line.voice]!}` },
        // WAV, 24 kHz: these voices' MP3 is only 32 kbps, and a sentence is a few hundred KB.
        audioConfig: { audioEncoding: 'LINEAR16' },
      }),
      signal,
    })
    // Google's message can quote the text: only the status goes further.
    if (!res.ok) throw new Error(`text-to-speech answered ${res.status}`)
    const { audioContent } = (await res.json()) as { audioContent?: string }
    if (!audioContent) throw new Error('text-to-speech sent no audio')
    const audio = Buffer.from(audioContent, 'base64')
    this.keep(keyOf(line), audio)
    return { audio, costUSD: [...line.text].length * USD_PER_CHARACTER }
  }

  private keep(key: string, audio: Buffer): void {
    this.bytes += audio.length - (this.kept.get(key)?.length ?? 0)
    this.kept.delete(key)
    this.kept.set(key, audio)
    for (const [k, a] of this.kept) {
      if (this.bytes <= this.maxBytes) break
      this.kept.delete(k)
      this.bytes -= a.length
    }
  }
}

const keyOf = (l: Line): string => createHash('sha256').update(JSON.stringify([l.voice, l.language, l.text])).digest('hex')
