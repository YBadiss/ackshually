import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { isDeveloper, loadConfig } from '../src/config.ts'
import { createApp } from '../src/server.ts'
import { Sessions } from '../src/sessions.ts'
import { RateLimiter, Store } from '../src/store.ts'

// Session tokens, and developer tokens exchanged for one. Signing in with an account: accounts.test.ts.

const DEV_TOKEN = 'ack_test-token'
const OTHER_TOKEN = 'ack_other-token'
const BOOK = `/v1/rulebooks/${'0'.repeat(64)}`

describe('session tokens and the /v1/auth exchanges', () => {
  let app: Server
  let base: string
  let store: Store
  let clock: number

  const start = async (overrides: Record<string, string> = {}, perMinute = 100): Promise<void> => {
    app?.close()
    const config = loadConfig({ DEV_TOKENS: `test-phone:${hashToken(DEV_TOKEN)},other:${hashToken(OTHER_TOKEN)}`, ANTHROPIC_API_KEY: 'sk-ant-real', ...overrides })
    store = new Store(':memory:')
    app = createApp(config, store, {
      limiter: new RateLimiter(perMinute, () => clock),
      now: () => clock,
    })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
  }

  beforeEach(async () => {
    clock = Date.now()
    await start()
  })

  after(() => app.close())

  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

  const dev = async (token = DEV_TOKEN) => {
    const res = await post('/v1/auth/dev', { token })
    assert.equal(res.status, 200)
    return (await res.json()) as { token: string; expiresAt: string; expiresIn: number; subject: string; developer: boolean }
  }

  /** An API route that needs a session and costs nothing: 404 means authorised (the book isn't there). */
  const head = (token?: string) => fetch(`${base}${BOOK}`, { method: 'HEAD', headers: token ? { authorization: `Bearer ${token}` } : {} })

  it('an exchange → a session token every API route accepts', async () => {
    const s = await dev()
    assert.match(s.token, /^acks_/)
    assert.equal(s.expiresIn, 3600)
    assert.equal(Date.parse(s.expiresAt), clock + 3600_000)
    assert.equal((await head(s.token)).status, 404)
    assert.equal((await head('acks_unknown')).status, 401)
    assert.equal((await head()).status, 401)
  })

  it('an expired session gets a 401 that says so; another exchange replaces it', async () => {
    const first = await dev()
    clock += 3600_000
    const expired = await head(first.token)
    assert.equal(expired.status, 401)
    assert.equal(expired.headers.get('www-authenticate'), 'Bearer error="invalid_token"')
    const body = await fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${first.token}` }, body: '{}' })
    assert.match(((await body.json()) as { error: { message: string } }).error.message, /expired/)
    const second = await dev()
    assert.equal(second.subject, first.subject)
    assert.equal((await head(second.token)).status, 404)
  })

  it("App Attest's routes are gone", async () => {
    for (const path of ['/v1/auth/challenge', '/v1/auth/apple']) assert.equal((await post(path, {})).status, 404, path)
  })

  it('rate-limits per subject: each has its own per-minute budget', async () => {
    await start({}, 1)
    const a = await dev()
    const b = await dev(OTHER_TOKEN)
    const ask = (t: string) => fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: '{}' })
    assert.equal((await ask(a.token)).status, 400) // counted, then refused as an empty body
    assert.equal((await ask(a.token)).status, 429)
    assert.equal((await ask(b.token)).status, 400)
  })

  it('rate-limits the exchanges per IP address', async () => {
    await start({ AUTH_REQUESTS_PER_MINUTE: '2' })
    assert.equal((await post('/v1/auth/dev', { token: DEV_TOKEN })).status, 200)
    assert.equal((await post('/v1/auth/dev', { token: DEV_TOKEN })).status, 200)
    const res = await post('/v1/auth/dev', { token: DEV_TOKEN })
    assert.equal(res.status, 429)
    assert.ok(Number(res.headers.get('retry-after')) > 0)
  })

  it('/v1/auth/dev exchanges a developer app token for a session', async () => {
    const res = await post('/v1/auth/dev', { platform: 'ios', token: DEV_TOKEN })
    assert.equal(res.status, 200)
    const s = (await res.json()) as { token: string; subject: string }
    assert.equal(s.subject, 'dev:test-phone')
    assert.equal((await head(s.token)).status, 404)
    assert.equal((await post('/v1/auth/dev', { token: 'ack_wrong' })).status, 401)
    assert.equal((await post('/v1/auth/dev', { token: DEV_TOKEN, platform: 'toaster' })).status, 400)
  })

  it('a developer token removed from DEV_TOKENS ends its sessions at the next start', async () => {
    const s = (await (await post('/v1/auth/dev', { token: DEV_TOKEN })).json()) as { token: string }
    const db = store.db
    createApp(loadConfig({ DEV_TOKENS: '', ANTHROPIC_API_KEY: 'k' }), store).close()
    assert.equal(new Sessions(db).check(s.token), undefined)
  })

  it('a developer token sent directly is refused: only session tokens work on the API routes', async () => {
    assert.equal((await head(DEV_TOKEN)).status, 401)
  })

  it('the dev exchange is off without DEV_TOKENS', async () => {
    await start({ DEV_TOKENS: '' })
    const res = await post('/v1/auth/dev', { token: DEV_TOKEN })
    assert.equal(res.status, 403)
    assert.match(((await res.json()) as { error: { message: string } }).error.message, /off/)
  })

  it('the exchange and GET /v1/me say whether the subject is a developer (DEVELOPER_SUBJECTS); nobody by default', async () => {
    assert.equal((await dev()).developer, false)
    await start({ DEVELOPER_SUBJECTS: 'dev:test-phone' })
    const a = await dev()
    const b = await dev(OTHER_TOKEN)
    assert.deepEqual([a.developer, b.developer], [true, false])
    const me = (t?: string) => fetch(`${base}/v1/me`, { headers: t ? { authorization: `Bearer ${t}` } : {} })
    assert.deepEqual(await (await me(a.token)).json(), { subject: 'dev:test-phone', developer: true, admin: false, expiresAt: new Date(clock + 3600_000).toISOString() })
    assert.equal(((await (await me(b.token)).json()) as { developer: boolean }).developer, false)
    assert.equal((await me()).status, 401)
    clock += 3600_000
    assert.equal((await me(a.token)).status, 401)
  })

  it('a developer token has its own, smaller daily cap', async () => {
    await start({ DAILY_LIMIT_USD_PER_DEV: '0.5' })
    const a = await dev()
    const usage = { model: 'claude-sonnet-5-5', inputTokens: 0, outputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0 }
    store.record({ client: a.subject, use: 'question', status: 200, durationMs: 1, usage, costUSD: 1 }) // under a person's cap ($5)
    const answer = (t: string) => fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: '{}' })
    assert.equal((await answer(a.token)).status, 429)
    assert.notEqual((await answer((await dev(OTHER_TOKEN)).token)).status, 429)
  })
})

describe('DEVELOPER_SUBJECTS', () => {
  it('matches exact subjects and prefixes ending in *', () => {
    const patterns = ['user:28321e727978', 'dev:*']
    assert.equal(isDeveloper('user:28321e727978', patterns), true)
    assert.equal(isDeveloper('user:28321e727979', patterns), false)
    assert.equal(isDeveloper('user:28321e72797', patterns), false)
    assert.equal(isDeveloper('dev:yacine-mac', patterns), true)
    assert.equal(isDeveloper('user:dev:x', patterns), false)
    assert.equal(isDeveloper('dev:x', []), false)
  })

  it('refuses entries that are not subjects', () => {
    for (const bad of ['*', 'user', 'user:', 'dev:a*b', 'User:1']) {
      assert.throws(() => loadConfig({ ANTHROPIC_API_KEY: 'k', DEVELOPER_SUBJECTS: bad }), /DEVELOPER_SUBJECTS/, bad)
    }
    assert.deepEqual(loadConfig({ ANTHROPIC_API_KEY: 'k', DEVELOPER_SUBJECTS: ' user:1a2b3c4d5e6f , dev:* ' }).developerSubjects, ['user:1a2b3c4d5e6f', 'dev:*'])
  })
})
