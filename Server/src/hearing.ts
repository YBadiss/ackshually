import { HttpError } from './engine.ts'

// Game Night's ear on the web (decision 2027-01-01-game-night-on-the-web): Gemini writes down what someone asked out loud.
// The iPhone app does it on the device. Behind the same session, daily caps and usage log as the answers.
//
//   POST /v1/hearing {audio: base64, type: "audio/webm", language: "en"|"fr", words?: [...]} → {text}   ('' = nobody spoke)
//
// The recording is never written anywhere, and neither it nor its words are logged.

/** What the usage log calls it (`requests.model`), and Google too. */
export const HEARING_MODEL = 'gemini-transcribe-1'
/** USD per token of sound and of text. */
const USD_IN = 1.25 / 1_000_000
const USD_OUT = 7.5 / 1_000_000
/** A question is 45 seconds at most, and browsers are asked for 32 kbps (180 KB); some record at 128 or more. */
export const MAX_RECORDING_BYTES = 1024 * 1024
/** The request with that in it. */
export const MAX_HEARING_BODY = Math.ceil((MAX_RECORDING_BYTES * 4) / 3) + 32 * 1024
/** Google's advice: no more than about 100 words to listen for. */
const MAX_WORDS = 100

const LANGUAGES: Record<string, string> = { en: 'en-US', fr: 'fr-FR' }
/** What browsers record, as Google calls it. */
const TYPES: Record<string, string> = { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/m4a', 'audio/wav': 'audio/wav' }

export interface Recording {
  audio: string
  type: string
  language: string
  words: string[]
}

export function recording(body: Record<string, unknown>): Recording {
  const bad = (message: string) => new HttpError(400, 'invalid_request_error', message)
  const { audio, language, words } = body
  if (typeof audio !== 'string' || !audio || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) throw bad('audio must be base64')
  if (Buffer.byteLength(audio, 'base64') > MAX_RECORDING_BYTES) throw new HttpError(413, 'request_too_large', 'The recording is too long')
  // "audio/webm;codecs=opus"
  const type = String(body.type).split(';')[0]!.trim().toLowerCase()
  if (!Object.hasOwn(TYPES, type)) throw bad('type is not one we can hear')
  if (typeof language !== 'string' || !Object.hasOwn(LANGUAGES, language)) throw bad('language is not one we hear')
  const known = (Array.isArray(words) ? words : []).filter((w): w is string => typeof w === 'string' && w.trim() !== '' && w.length <= 80)
  return { audio, type: TYPES[type]!, language: LANGUAGES[language]!, words: [...new Set(known)].slice(0, MAX_WORDS) }
}

export interface Heard {
  text: string
  inputTokens: number
  outputTokens: number
  costUSD: number
}

interface Reply {
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[]
  usage?: { total_input_tokens?: number; total_output_tokens?: number }
}

export async function hear(google: { apiKey: string; baseURL: string }, r: Recording, signal: AbortSignal): Promise<Heard> {
  const res = await fetch(`${google.baseURL}/v1beta/interactions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': google.apiKey, 'api-revision': '2026-05-20' },
    body: JSON.stringify({
      model: HEARING_MODEL,
      // Or Google keeps the recording to go on with the conversation.
      store: false,
      input: [{ type: 'audio', data: r.audio, mime_type: r.type }],
      generation_config: { transcription_config: { language_codes: [r.language], ...(r.words.length ? { custom_vocabulary: r.words } : {}) } },
    }),
    signal,
  })
  // Google's message can quote what was sent: only the status goes further.
  if (!res.ok) throw new Error(`transcription answered ${res.status}`)
  const reply = (await res.json()) as Reply
  const text = (reply.steps ?? [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? [])
    .map((c) => (c.type === 'text' ? (c.text ?? '') : ''))
    .join('')
  const inputTokens = reply.usage?.total_input_tokens ?? 0
  const outputTokens = reply.usage?.total_output_tokens ?? 0
  return { text: text.trim(), inputTokens, outputTokens, costUSD: inputTokens * USD_IN + outputTokens * USD_OUT }
}
