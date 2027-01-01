import assert from 'node:assert/strict'
import { X509Certificate } from 'node:crypto'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, beforeEach, describe, it } from 'node:test'
import { APPLE_APP_ATTEST_ROOT_CA, AttestError, clientDataHash, verifyAssertion, verifyAttestation, type AttestOptions } from '../src/attest.ts'
import { hashToken } from '../src/auth.ts'
import { decodeCBOR } from '../src/cbor.ts'
import { isDeveloper, loadConfig, type Config } from '../src/config.ts'
import { Devices } from '../src/devices.ts'
import { createApp } from '../src/server.ts'
import { Sessions } from '../src/sessions.ts'
import { RateLimiter, Store } from '../src/store.ts'
import { fixtures, makeAssertion, type AttestFixture } from './support/app-attest.ts'

// App Attest and session tokens. The fixtures are a stand-in chain (test root CA → intermediate → credential
// certificate with Apple's nonce extension) laid out exactly like Apple's; the real root rejects them.

const rootCA = new X509Certificate(fixtures.rootPEM)
const { production, development } = fixtures
const keyID = (f: AttestFixture): Buffer => Buffer.from(f.keyID, 'base64')
const attestation = (f: AttestFixture): Buffer => Buffer.from(f.attestation, 'base64')
const options = (o: Partial<AttestOptions> = {}): AttestOptions => ({
  appID: fixtures.appID,
  rootCA,
  environments: new Set(['production', 'development']),
  ...o,
})
const rejects = (fn: () => unknown, message: RegExp): void => assert.throws(fn, (e: unknown) => e instanceof AttestError && message.test(e.message))

describe('App Attest verification', () => {
  it('accepts an attestation and tells the environment from aaguid', () => {
    const p = verifyAttestation(keyID(production), attestation(production), clientDataHash(production.challenge), options())
    assert.equal(p.environment, 'production')
    assert.match(p.publicKeyPEM, /BEGIN PUBLIC KEY/)
    const d = verifyAttestation(keyID(development), attestation(development), clientDataHash(development.challenge), options())
    assert.equal(d.environment, 'development')
  })

  it('rejects a chain that does not lead to the trusted root (the real Apple root, here)', () => {
    const apple = new X509Certificate(APPLE_APP_ATTEST_ROOT_CA)
    rejects(() => verifyAttestation(keyID(production), attestation(production), clientDataHash(production.challenge), options({ rootCA: apple })), /root CA/)
  })

  it('rejects another challenge, another app, another key ID, and an environment not accepted', () => {
    rejects(() => verifyAttestation(keyID(production), attestation(production), clientDataHash('another'), options()), /nonce/)
    rejects(() => verifyAttestation(keyID(production), attestation(production), clientDataHash(production.challenge), options({ appID: 'V6C8VFG8GJ.app.other' })), /another app/)
    rejects(() => verifyAttestation(keyID(development), attestation(production), clientDataHash(production.challenge), options()), /key ID/)
    rejects(
      () => verifyAttestation(keyID(development), attestation(development), clientDataHash(development.challenge), options({ environments: new Set(['production']) })),
      /development keys are not accepted/,
    )
  })

  it('rejects expired certificates and malformed objects', () => {
    rejects(() => verifyAttestation(keyID(production), attestation(production), clientDataHash(production.challenge), options({ now: new Date('2400-01-01') })), /not valid now/)
    rejects(() => verifyAttestation(keyID(production), Buffer.from('not cbor'), clientDataHash(production.challenge), options()), /CBOR|format/)
    const tampered = attestation(production)
    tampered[tampered.length - 1]! ^= 0xff // last byte of authData
    rejects(() => verifyAttestation(keyID(production), tampered, clientDataHash(production.challenge), options()), /nonce/)
  })

  it('checks assertions: signature, app, and a counter that goes up', () => {
    const key = verifyAttestation(keyID(production), attestation(production), clientDataHash(production.challenge), options())
    const stored = { publicKeyPEM: key.publicKeyPEM, counter: 0 }
    const a = Buffer.from(makeAssertion(production, 'c1', 1), 'base64')
    assert.equal(verifyAssertion(a, clientDataHash('c1'), stored, fixtures.appID), 1)
    rejects(() => verifyAssertion(a, clientDataHash('c1'), { ...stored, counter: 1 }, fixtures.appID), /counter/)
    rejects(() => verifyAssertion(a, clientDataHash('c2'), stored, fixtures.appID), /signature/)
    const other = Buffer.from(makeAssertion(development, 'c1', 1), 'base64')
    rejects(() => verifyAssertion(other, clientDataHash('c1'), stored, fixtures.appID), /signature/)
    const wrongApp = Buffer.from(makeAssertion(production, 'c1', 2, 'V6C8VFG8GJ.app.other'), 'base64')
    rejects(() => verifyAssertion(wrongApp, clientDataHash('c1'), stored, fixtures.appID), /another app/)
  })

  it('decodes CBOR strictly', () => {
    assert.deepEqual(decodeCBOR(Buffer.from([0xa1, 0x61, 0x61, 0x18, 0x2a])), new Map([['a', 42]]))
    assert.throws(() => decodeCBOR(Buffer.from([0x5a, 0xff, 0xff, 0xff, 0xff])), /end of input/)
    assert.throws(() => decodeCBOR(Buffer.from([0x01, 0x02])), /trailing/)
  })
})

const DEV_TOKEN = 'ack_test-token'
const BOOK = `/v1/rulebooks/${'0'.repeat(64)}`

describe('session tokens and the /v1/auth exchanges', () => {
  let app: Server
  let base: string
  let store: Store
  let clock: number
  let nextChallenges: string[]
  let config: Config

  const start = async (overrides: Record<string, string> = {}, perMinute = 100): Promise<void> => {
    app?.close()
    config = loadConfig({ DEV_TOKENS: `test-phone:${hashToken(DEV_TOKEN)}`, ANTHROPIC_API_KEY: 'sk-ant-real', ...overrides })
    store = new Store(':memory:')
    app = createApp(config, store, {
      limiter: new RateLimiter(perMinute, () => clock),
      rootCA,
      now: () => clock,
      newChallenge: () => nextChallenges.shift() ?? `random-${Math.random()}`,
    })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
  }

  beforeEach(async () => {
    clock = Date.now()
    nextChallenges = []
    await start()
  })

  after(() => app.close())

  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

  const challenge = async (value: string): Promise<string> => {
    nextChallenges.push(value)
    const res = await post('/v1/auth/challenge', {})
    assert.equal(res.status, 200)
    return ((await res.json()) as { challenge: string }).challenge
  }

  const attest = async (f: AttestFixture) =>
    post('/v1/auth/apple', { platform: 'ios', keyID: f.keyID, challenge: await challenge(f.challenge), attestation: f.attestation })

  const refresh = async (f: AttestFixture, counter: number) => {
    const c = await challenge(`refresh-${counter}`)
    return post('/v1/auth/apple', { platform: 'ios', keyID: f.keyID, challenge: c, assertion: makeAssertion(f, c, counter) })
  }

  /** An API route that needs a session and costs nothing: 404 means authorised (the book isn't there). */
  const head = (token?: string) => fetch(`${base}${BOOK}`, { method: 'HEAD', headers: token ? { authorization: `Bearer ${token}` } : {} })

  it('attestation → a session token every API route accepts', async () => {
    const res = await attest(production)
    assert.equal(res.status, 200)
    const s = (await res.json()) as { token: string; expiresAt: string; expiresIn: number; subject: string }
    assert.match(s.token, /^acks_/)
    assert.match(s.subject, /^device:[0-9a-f]{12}$/)
    assert.equal(s.expiresIn, 3600)
    assert.equal(Date.parse(s.expiresAt), clock + 3600_000)
    assert.equal((await head(s.token)).status, 404)
    assert.equal((await head('acks_unknown')).status, 401)
    assert.equal((await head()).status, 401)
  })

  it('rejects an attestation that fails verification, a reused challenge, and a key attested twice', async () => {
    const bad = await post('/v1/auth/apple', { keyID: production.keyID, challenge: await challenge('not-the-fixture-challenge'), attestation: production.attestation })
    assert.equal(bad.status, 401)
    assert.match(((await bad.json()) as { error: { message: string } }).error.message, /App Attest rejected: nonce/)

    nextChallenges.push(production.challenge)
    const c = ((await (await post('/v1/auth/challenge', {})).json()) as { challenge: string }).challenge
    assert.equal((await post('/v1/auth/apple', { keyID: production.keyID, challenge: c, attestation: production.attestation })).status, 200)
    const replay = await post('/v1/auth/apple', { keyID: production.keyID, challenge: c, attestation: production.attestation })
    assert.equal(replay.status, 401)
    assert.equal((await attest(production)).status, 409)
  })

  it('an expired session gets a 401 that says so; an assertion refreshes it', async () => {
    const first = (await (await attest(production)).json()) as { token: string; subject: string }
    clock += 3600_000
    const expired = await head(first.token)
    assert.equal(expired.status, 401)
    assert.equal(expired.headers.get('www-authenticate'), 'Bearer error="invalid_token"')
    const body = await fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${first.token}` }, body: '{}' })
    assert.match(((await body.json()) as { error: { message: string } }).error.message, /expired/)

    const res = await refresh(production, 1)
    assert.equal(res.status, 200)
    const second = (await res.json()) as { token: string; subject: string }
    assert.equal(second.subject, first.subject)
    assert.equal((await head(second.token)).status, 404)
    // The same counter again is a replayed assertion.
    assert.equal((await refresh(production, 1)).status, 401)
    assert.equal((await refresh(production, 2)).status, 200)
  })

  it('a refresh for an unknown key asks to attest first', async () => {
    const res = await refresh(production, 1)
    assert.equal(res.status, 401)
    assert.match(((await res.json()) as { error: { message: string } }).error.message, /attest it first/)
  })

  it('revoking a device ends its sessions and refuses its refreshes', async () => {
    const s = (await (await attest(production)).json()) as { token: string; subject: string }
    assert.equal(new Devices(store.db).revoke(s.subject), s.subject)
    new Sessions(store.db).revoke(s.subject)
    assert.equal((await head(s.token)).status, 401)
    assert.equal((await refresh(production, 1)).status, 403)
  })

  it('accepts only the environments configured', async () => {
    await start({ APP_ATTEST_ENVIRONMENTS: 'production' })
    assert.equal((await attest(development)).status, 401)
    assert.equal((await attest(production)).status, 200)
  })

  it('caps new devices per day', async () => {
    await start({ MAX_NEW_DEVICES_PER_DAY: '1' })
    assert.equal((await attest(production)).status, 200)
    const res = await attest(development)
    assert.equal(res.status, 429)
    assert.equal(res.headers.get('retry-after'), null)
  })

  it('rate-limits per subject: each device has its own per-minute budget', async () => {
    await start({}, 1)
    const a = (await (await attest(production)).json()) as { token: string }
    const b = (await (await attest(development)).json()) as { token: string }
    const ask = (t: string) => fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: '{}' })
    assert.equal((await ask(a.token)).status, 400) // counted, then refused as an empty body
    assert.equal((await ask(a.token)).status, 429)
    assert.equal((await ask(b.token)).status, 400)
  })

  it('rate-limits the exchanges per IP address', async () => {
    await start({ AUTH_REQUESTS_PER_MINUTE: '2' })
    assert.equal((await post('/v1/auth/challenge', {})).status, 200)
    assert.equal((await post('/v1/auth/challenge', {})).status, 200)
    const res = await post('/v1/auth/challenge', {})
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

  it('every exchange says whether the subject is a developer (DEVELOPER_SUBJECTS); nobody by default', async () => {
    const dev = (await (await post('/v1/auth/dev', { token: DEV_TOKEN })).json()) as { subject: string; developer: boolean }
    const device = (await (await attest(production)).json()) as { subject: string; developer: boolean }
    assert.equal(dev.developer, false)
    assert.equal(device.developer, false)
  })

  it('DEVELOPER_SUBJECTS lists exact subjects and prefixes ending in *', async () => {
    const device = (await (await attest(production)).json()) as { subject: string }
    await start({ DEVELOPER_SUBJECTS: `dev:*, ${device.subject}` })
    const dev = (await (await post('/v1/auth/dev', { token: DEV_TOKEN })).json()) as { developer: boolean }
    assert.equal(dev.developer, true)
    const again = (await (await attest(production)).json()) as { subject: string; developer: boolean }
    assert.equal(again.subject, device.subject) // same key, same subject
    assert.equal(again.developer, true)
    const other = (await (await attest(development)).json()) as { developer: boolean }
    assert.equal(other.developer, false)
  })

  it('GET /v1/me answers the session\'s subject and developer flag', async () => {
    await start({ DEVELOPER_SUBJECTS: 'dev:test-phone' })
    const dev = (await (await post('/v1/auth/dev', { token: DEV_TOKEN })).json()) as { token: string }
    const device = (await (await attest(production)).json()) as { token: string; subject: string }
    const me = (t?: string) => fetch(`${base}/v1/me`, { headers: t ? { authorization: `Bearer ${t}` } : {} })
    assert.deepEqual(await (await me(dev.token)).json(), { subject: 'dev:test-phone', developer: true, admin: false, expiresAt: new Date(clock + 3600_000).toISOString() })
    const d = (await (await me(device.token)).json()) as { subject: string; developer: boolean }
    assert.equal(d.subject, device.subject)
    assert.equal(d.developer, false)
    assert.equal((await me()).status, 401)
    clock += 3600_000
    assert.equal((await me(dev.token)).status, 401)
  })

  it('a developer subject has its own, smaller daily cap', async () => {
    await start({ DAILY_LIMIT_USD_PER_DEV: '0.5' })
    const dev = (await (await post('/v1/auth/dev', { token: DEV_TOKEN })).json()) as { token: string; subject: string }
    const device = (await (await attest(production)).json()) as { token: string; subject: string }
    const usage = { model: 'claude-sonnet-5-5', inputTokens: 0, outputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0 }
    for (const client of [dev.subject, device.subject]) store.record({ client, use: 'question', status: 200, durationMs: 1, usage, costUSD: 1 })
    const answer = (t: string) => fetch(`${base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${t}` }, body: '{}' })
    assert.equal((await answer(dev.token)).status, 429)
    assert.notEqual((await answer(device.token)).status, 429) // $1 spent is under the device cap ($5)
  })
})

describe('DEVELOPER_SUBJECTS', () => {
  it('matches exact subjects and prefixes ending in *', () => {
    const patterns = ['device:28321e727978', 'dev:*']
    assert.equal(isDeveloper('device:28321e727978', patterns), true)
    assert.equal(isDeveloper('device:28321e727979', patterns), false)
    assert.equal(isDeveloper('device:28321e72797', patterns), false)
    assert.equal(isDeveloper('dev:yacine-mac', patterns), true)
    assert.equal(isDeveloper('user:dev:x', patterns), false)
    assert.equal(isDeveloper('dev:x', []), false)
  })

  it('refuses entries that are not subjects', () => {
    for (const bad of ['*', 'device', 'device:', 'dev:a*b', 'Device:1']) {
      assert.throws(() => loadConfig({ ANTHROPIC_API_KEY: 'k', DEVELOPER_SUBJECTS: bad }), /DEVELOPER_SUBJECTS/, bad)
    }
    assert.deepEqual(loadConfig({ ANTHROPIC_API_KEY: 'k', DEVELOPER_SUBJECTS: ' device:1a2b3c4d5e6f , dev:* ' }).developerSubjects, ['device:1a2b3c4d5e6f', 'dev:*'])
  })
})
