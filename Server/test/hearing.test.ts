import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { loadConfig } from '../src/config.ts'
import { MAX_RECORDING_BYTES } from '../src/hearing.ts'
import { createApp } from '../src/server.ts'
import { Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'

const TOKEN = 'ack_test-token'
const listen = (s: Server) => new Promise<string>((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)))

describe('Game Night’s ear on the web', () => {
  let google: Server
  let googleURL: string
  let asked: { key: unknown; path: string; body: any }[]
  let status: number
  let text: string
  let app: Server
  let store: Store
  let config: ReturnType<typeof loadConfig>
  let base: string
  let session: string

  const start = async (env: Record<string, string> = {}): Promise<void> => {
    app?.close()
    config = loadConfig({ DEV_TOKENS: `phone:${hashToken(TOKEN)}`, ANTHROPIC_API_KEY: 'k', OCR_WORKERS: '0', GEMINI_API_KEY: 'g', GEMINI_BASE_URL: googleURL, ...env })
    store = new Store(':memory:')
    app = createApp(config, store)
    base = await listen(app)
    const res = await fetch(`${base}/v1/auth/dev`, { method: 'POST', body: JSON.stringify({ token: TOKEN }) })
    session = ((await res.json()) as { token: string }).token
  }
  const sound = Buffer.from('a question').toString('base64')
  const question = { audio: sound, type: 'audio/webm;codecs=opus', language: 'fr', words: ['roque', 'pat', 'roque', 7, ''] }
  const hear = (body: object = {}, token = session) => fetch(`${base}/v1/hearing`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ ...question, ...body }) })

  beforeEach(async () => {
    asked = []
    status = 200
    text = ' Le pat, c’est nul ? '
    google = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      asked.push({ key: req.headers['x-goog-api-key'], path: req.url!, body: JSON.parse(raw) })
      const reply = status === 200 ? { status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text }] }], usage: { total_input_tokens: 80, total_output_tokens: 20 } } : { error: { message: raw } }
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply))
    })
    googleURL = await listen(google)
    await start()
  })
  afterEach(() => {
    app.close()
    google.close()
  })

  it('writes down the question, listening for the game’s words, and counts what it costs', async () => {
    const res = await hear()
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { text: 'Le pat, c’est nul ?' })
    const [{ key, path, body }] = asked as [(typeof asked)[0]]
    assert.equal(key, 'g')
    assert.equal(path, '/v1beta/interactions')
    assert.equal(body.store, false)
    assert.deepEqual(body.input, [{ type: 'audio', data: sound, mime_type: 'audio/webm' }])
    assert.deepEqual(body.generation_config.transcription_config, { language_codes: ['fr-FR'], custom_vocabulary: ['roque', 'pat'] })
    assert.ok(Math.abs(store.spentToday('dev:phone') - (80 * 1.25 + 20 * 7.5) / 1e6) < 1e-9)
    await hear({ type: 'audio/mp4', words: undefined })
    assert.equal(asked[1]!.body.input[0].mime_type, 'audio/m4a')
    assert.deepEqual(asked[1]!.body.generation_config.transcription_config, { language_codes: ['fr-FR'] })
  })

  it('says so when nobody spoke', async () => {
    text = ''
    assert.deepEqual(await (await hear()).json(), { text: '' })
  })

  it('stops at the person’s daily limit', async () => {
    store.record({ client: 'dev:phone', use: 'question', status: 200, durationMs: 1, usage: emptyUsage(), costUSD: config.dailyLimitPerDev })
    const res = await hear()
    assert.equal(res.status, 429)
    assert.equal(((await res.json()) as { error: { code: string } }).error.code, 'daily_limit')
    assert.equal(asked.length, 0)
  })

  it('refuses what it cannot hear, what is too long, and strangers', async () => {
    for (const bad of [{ audio: '' }, { audio: 'not base64!' }, { type: 'video/mp4' }, { type: 'constructor' }, { language: 'de' }]) assert.equal((await hear(bad)).status, 400)
    assert.equal((await hear({ audio: Buffer.alloc(MAX_RECORDING_BYTES + 1).toString('base64') })).status, 413)
    assert.equal((await hear({}, 'acks_no')).status, 401)
    assert.equal(asked.length, 0)
  })

  it('keeps the question and the recording out of the log and of errors', async (t) => {
    const logged = t.mock.method(console, 'log', () => {})
    await hear()
    status = 500
    const res = await hear()
    assert.equal(res.status, 502)
    assert.ok(!(await res.text()).includes(sound))
    assert.ok(logged.mock.calls.length > 0)
    for (const c of logged.mock.calls) assert.ok(!String(c.arguments[0]).includes(sound) && !String(c.arguments[0]).includes('pat'))
    await start({ GEMINI_API_KEY: '' })
    assert.equal((await hear()).status, 404)
  })
})
