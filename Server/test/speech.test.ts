import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { Caps } from '../src/admin.ts'
import { hashToken } from '../src/auth.ts'
import { loadConfig } from '../src/config.ts'
import { createApp } from '../src/server.ts'
import { Voice } from '../src/speech.ts'
import { Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'

const TOKEN = 'ack_test-token'
const listen = (s: Server) => new Promise<string>((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)))

describe('The voice of spoken answers', () => {
  let google: Server
  let googleURL: string
  let asked: { key: unknown; body: any }[]
  let status: number
  let app: Server
  let store: Store
  let config: ReturnType<typeof loadConfig>
  let base: string
  let session: string

  const start = async (env: Record<string, string> = {}): Promise<void> => {
    app?.close()
    config = loadConfig({ DEV_TOKENS: `phone:${hashToken(TOKEN)}`, ANTHROPIC_API_KEY: 'k', OCR_WORKERS: '0', GOOGLE_TTS_API_KEY: 'g', GOOGLE_TTS_BASE_URL: googleURL, ...env })
    store = new Store(':memory:')
    app = createApp(config, store)
    base = await listen(app)
    const res = await fetch(`${base}/v1/auth/dev`, { method: 'POST', body: JSON.stringify({ token: TOKEN }) })
    session = ((await res.json()) as { token: string }).token
  }
  const say = (body: object, token = session) => fetch(`${base}/v1/speech`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  const line = { text: 'No. Not while in check.', language: 'fr' }

  beforeEach(async () => {
    asked = []
    status = 200
    google = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      asked.push({ key: req.headers['x-goog-api-key'], body: JSON.parse(raw) })
      res.writeHead(status, { 'content-type': 'application/json' }).end(status === 200 ? JSON.stringify({ audioContent: Buffer.from('sound').toString('base64') }) : JSON.stringify({ error: { message: raw } }))
    })
    googleURL = await listen(google)
    await start()
  })
  afterEach(() => {
    app.close()
    google.close()
  })

  it('says a line in the language asked for, counts what it costs, and says it again for free', async () => {
    const res = await say(line)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'audio/wav')
    assert.equal(await res.text(), 'sound')
    assert.equal(asked[0]!.key, 'g')
    assert.deepEqual(asked[0]!.body.voice, { languageCode: 'fr-FR', name: 'fr-FR-Chirp3-HD-Puck' })
    const spent = (23 * 30) / 1e6
    assert.ok(Math.abs(store.spentToday('dev:phone') - spent) < 1e-9)
    // An older app still picks a voice: same one.
    assert.equal(await (await say({ ...line, voice: 'woman' })).text(), 'sound')
    assert.equal(asked.length, 1)
    assert.ok(Math.abs(store.spentToday('dev:phone') - spent) < 1e-9)
    // Apart from the answers for the admin, together for the limit.
    store.record({ client: 'dev:phone', use: 'question', status: 200, durationMs: 1, usage: { ...emptyUsage(), model: 'claude-sonnet-5-5' }, costUSD: 0.25 })
    const u = new Caps(store.db, config).usage()
    assert.deepEqual(u.subjects[0]!.today, { usd: 0.2507, requests: 2, voiceUSD: 0.0007 })
    assert.equal(u.total.todayVoiceUSD, 0.0007)
  })

  it("stops at the person's daily limit, except for lines it has", async () => {
    await say(line)
    store.record({ client: 'dev:phone', use: 'question', status: 200, durationMs: 1, usage: emptyUsage(), costUSD: config.dailyLimitPerDev })
    const res = await say({ ...line, text: 'Another one.' })
    assert.equal(res.status, 429)
    assert.equal(((await res.json()) as { error: { code: string } }).error.code, 'daily_limit')
    assert.equal((await say(line)).status, 200)
    assert.equal(asked.length, 1)
  })

  it('refuses what it cannot say, and strangers', async () => {
    for (const bad of [{ text: '' }, { text: 'x'.repeat(801) }, { language: 'xx' }, { language: 'constructor' }]) assert.equal((await say({ ...line, ...bad })).status, 400)
    assert.equal((await say(line, 'acks_no')).status, 401)
    assert.equal(asked.length, 0)
  })

  it("answers an error the app can fall back on, free and without the line in the log", async (t) => {
    status = 500
    const logged = t.mock.method(console, 'log', () => {})
    const res = await say(line)
    assert.equal(res.status, 502)
    assert.ok(!(await res.text()).includes('check'))
    assert.ok(logged.mock.calls.every((c) => !String(c.arguments[0]).includes('Not while')))
    assert.equal(store.spentToday(), 0)
    await start({ GOOGLE_TTS_API_KEY: '' })
    assert.equal((await say(line)).status, 404)
  })

  it('forgets the oldest lines first', async () => {
    const voice = new Voice({ apiKey: 'g', baseURL: googleURL }, 10)
    const lines = ['a', 'b', 'c'].map((text) => ({ ...line, text }))
    for (const l of lines) await voice.say(l, AbortSignal.timeout(1000))
    assert.deepEqual(lines.map((l) => voice.known(l) !== undefined), [false, true, true])
  })
})
