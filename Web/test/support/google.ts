import http from 'node:http'
import type { AddressInfo } from 'node:net'

// Stands in for Google: hears whatever the test says was said, and speaks a short hum.

export interface Google {
  /** What the next recordings say. */
  hears: string
  /** Refuses with this status instead. */
  fail: number
  readonly heard: { type: string; bytes: number; language: string; words: string[] }[]
  readonly said: string[]
  env: Record<string, string>
  stop(): void
}

/** A quarter of a second, 24 kHz. */
function hum(seconds = 0.25): Buffer {
  const n = Math.round(24_000 * seconds)
  const wav = Buffer.alloc(44 + n * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + n * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(24_000, 24)
  wav.writeUInt32LE(48_000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / 20) * 9000), 44 + i * 2)
  return wav
}

export async function startGoogle(seconds?: number): Promise<Google> {
  const google: Google = { hears: '', fail: 0, heard: [], said: [], env: {}, stop: () => server.close() }
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const c of req) raw += c
    const body = JSON.parse(raw)
    const reply = (status: number, x: object) => void res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(x))
    if (google.fail) return reply(google.fail, {})
    if (req.url!.includes('synthesize')) {
      google.said.push(body.input.text)
      return reply(200, { audioContent: hum(seconds).toString('base64') })
    }
    const { language_codes, custom_vocabulary } = body.generation_config.transcription_config
    google.heard.push({ type: body.input[0].mime_type, bytes: Buffer.byteLength(body.input[0].data, 'base64'), language: language_codes[0], words: custom_vocabulary })
    reply(200, { steps: [{ type: 'model_output', content: [{ type: 'text', text: google.hears }] }], usage: { total_input_tokens: 80, total_output_tokens: 15 } })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  google.env = { GEMINI_API_KEY: 'g', GEMINI_BASE_URL: base, GOOGLE_TTS_API_KEY: 'g', GOOGLE_TTS_BASE_URL: base }
  return google
}
