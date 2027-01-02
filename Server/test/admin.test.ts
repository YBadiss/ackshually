import assert from 'node:assert/strict'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import type { AdminUsage } from '../src/admin.ts'
import { emptyUsage } from '../src/usage.ts'
import { AccountServer, DEV_TOKEN, OWNER, type SignedIn } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

// Admin routes (decision 2026-12-05-admin-usage-and-caps): spend per subject and the daily caps, for the accounts in
// ADMIN_EMAILS only.

const db = await testPostgres()

describe('admin: usage and daily caps', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  /** The owner, and someone invited. */
  let a: SignedIn
  let other: SignedIn

  beforeEach(async () => {
    s = await new AccountServer(await db!.create()).start()
    other = await s.join('friend@example.com')
    a = await s.signIn(OWNER)
  })
  afterEach(() => s.stop())
  after(() => db!.stop())

  const dev = async () => (await s.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body as { token: string; subject: string; admin: boolean }
  const usage = (token: string) => fetch(`${s.base}/v1/admin/usage`, { headers: { authorization: `Bearer ${token}` } })
  const setCaps = (token: string, body: unknown) =>
    fetch(`${s.base}/v1/admin/caps`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const spend = (client: string, usd: number) => s.store.record({ client, use: 'question', status: 200, durationMs: 1, usage: emptyUsage(), costUSD: usd })
  const answer = (token: string) => fetch(`${s.base}/v1/answer`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: '{}' })

  it("signing in and /v1/me say admin only for an admin's account", async () => {
    assert.deepEqual([a.admin, other.admin, (await dev()).admin], [true, false, false])
    const me = async (t: string) => (await s.call('GET', '/v1/me', undefined, t)).body.admin
    assert.deepEqual([await me(a.token), await me(other.token), await me((await dev()).token)], [true, false, false])
  })

  it('everyone else gets 403 on every admin route; no session gets 401', async () => {
    const d = await dev()
    for (const t of [other.token, d.token]) {
      assert.equal((await usage(t)).status, 403)
      const res = await setCaps(t, { totalCapUSD: 100 })
      assert.equal(res.status, 403)
      assert.equal(((await res.json()) as { error: { type: string } }).error.type, 'permission_error')
    }
    assert.equal((await fetch(`${s.base}/v1/admin/usage`)).status, 401)
    // Nothing was changed by the refused request.
    assert.equal(((await (await usage(a.token)).json()) as AdminUsage).total.override, false)
  })

  it('GET /v1/admin/usage: spend today and over 7 days per subject, caps, platform, totals', async () => {
    spend(other.subject, 1.25)
    spend(other.subject, 0.5)
    spend(a.subject, 0.1)
    spend('server:index', 0.02)
    s.store.db.prepare(`INSERT INTO requests (day, client, status, duration_ms, input_tokens, output_tokens, cache_write_5m_tokens,
      cache_write_1h_tokens, cache_read_tokens, cost_usd) VALUES (date('now', '-3 days'), ?, 200, 1, 0, 0, 0, 0, 0, 2)`).run(other.subject)
    s.store.db.prepare(`INSERT INTO requests (day, client, status, duration_ms, input_tokens, output_tokens, cache_write_5m_tokens,
      cache_write_1h_tokens, cache_read_tokens, cost_usd) VALUES (date('now', '-8 days'), ?, 200, 1, 0, 0, 0, 0, 0, 9)`).run(other.subject)

    const res = await usage(a.token)
    assert.equal(res.status, 200)
    const u = (await res.json()) as AdminUsage
    assert.equal(u.total.todayUSD, 1.87)
    assert.deepEqual({ usd: u.total.usd, override: u.total.override }, { usd: 20, override: false })
    assert.deepEqual(u.defaultCap, { usd: 5, override: false, envUSD: 5 })
    assert.equal(u.maxCapUSD, 100)
    assert.deepEqual(u.subjects.map((x) => x.subject), [other.subject, a.subject, 'server:index'])
    const o = u.subjects[0]!
    assert.deepEqual(o.today, { usd: 1.75, requests: 2, voiceUSD: 0 })
    assert.deepEqual(o.week, { usd: 3.75, requests: 3, voiceUSD: 0 }) // 8 days ago is out
    assert.equal(o.platform, 'ios')
    assert.equal(o.capUSD, 5)
    assert.equal(o.capOverride, false)
    assert.ok(o.firstSeen && o.lastSeen && o.firstSeen <= o.lastSeen)
    assert.equal(u.subjects[2]!.capUSD, null) // the server's own work has no per-subject cap
  })

  it('PUT /v1/admin/caps sets and clears overrides and labels; the cap check reads them; every change is logged', async () => {
    spend(other.subject, 1)

    let res = await setCaps(a.token, { subjects: [{ subject: other.subject, dailyCapUSD: 0.5, label: '  Friend ' }] })
    assert.equal(res.status, 200)
    let u = (await res.json()) as AdminUsage
    const row = u.subjects.find((s) => s.subject === other.subject)!
    assert.deepEqual({ cap: row.capUSD, override: row.capOverride, label: row.label }, { cap: 0.5, override: true, label: 'Friend' })
    const capped = await answer(other.token)
    assert.equal(capped.status, 429)
    assert.equal(capped.headers.get('retry-after'), null) // the daily cap's shape: no retry-after
    assert.equal(((await capped.json()) as { error: { code: string } }).error.code, 'daily_limit')

    // Raising it lets them through again; clearing the cap keeps the label.
    await setCaps(a.token, { subjects: [{ subject: other.subject, dailyCapUSD: 2 }] })
    assert.notEqual((await answer(other.token)).status, 429)
    u = (await (await setCaps(a.token, { subjects: [{ subject: other.subject, dailyCapUSD: null }] })).json()) as AdminUsage
    const cleared = u.subjects.find((s) => s.subject === other.subject)!
    assert.deepEqual({ cap: cleared.capUSD, override: cleared.capOverride, label: cleared.label }, { cap: 5, override: false, label: 'Friend' })

    // The default cap per person and the total cap.
    u = (await (await setCaps(a.token, { defaultCapUSD: 0.75, totalCapUSD: 30 })).json()) as AdminUsage
    assert.deepEqual(u.defaultCap, { usd: 0.75, override: true, envUSD: 5 })
    assert.equal(u.total.usd, 30)
    assert.equal(u.subjects.find((s) => s.subject === other.subject)!.capUSD, 0.75)
    assert.equal((await answer(other.token)).status, 429)
    await setCaps(a.token, { defaultCapUSD: null, totalCapUSD: 0.5 })
    assert.equal((await answer(a.token)).status, 429) // the total ($1 today) is over $0.50
    u = (await (await setCaps(a.token, { totalCapUSD: null })).json()) as AdminUsage
    assert.deepEqual({ usd: u.total.usd, override: u.total.override }, { usd: 20, override: false })

    const logged = s.store.db.prepare(`SELECT client, detail FROM engine_events WHERE event = 'admin_change'`).all() as { client: string; detail: string }[]
    assert.equal(logged.length, 8)
    assert.ok(logged.every((l) => l.client === a.subject))
    assert.deepEqual(JSON.parse(logged[0]!.detail), { subject: other.subject, dailyCapUSD: { from: null, to: 0.5 }, label: { from: null, to: 'Friend' } })
  })

  it('PUT /v1/admin/caps refuses bad values and changes nothing', async () => {
    for (const body of [
      { totalCapUSD: -1 },
      { totalCapUSD: 101 },
      { defaultCapUSD: '5' },
      { subjects: [{ subject: 'not a subject', dailyCapUSD: 1 }] },
      { subjects: [{ subject: 'user:abc', label: 'x'.repeat(61) }] },
      { defaultCapUSD: 3, subjects: [{ subject: 'user:abc', dailyCapUSD: 1000 }] },
    ]) {
      const res = await setCaps(a.token, body)
      assert.equal(res.status, 400, JSON.stringify(body))
    }
    const u = (await (await usage(a.token)).json()) as AdminUsage
    assert.equal(u.defaultCap.override, false)
    assert.equal(u.subjects.some((s) => s.subject === 'user:abc'), false)
  })
})
