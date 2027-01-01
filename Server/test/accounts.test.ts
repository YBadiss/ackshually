import assert from 'node:assert/strict'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { normalizeEmail } from '../src/accounts.ts'
import { loadConfig } from '../src/config.ts'
import { HttpError } from '../src/engine.ts'
import { poolConfig, Postgres } from '../src/postgres.ts'
import { createApp } from '../src/server.ts'
import { Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'
import { AccountServer, DEV_TOKEN, OWNER } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const FRIEND = 'friend@example.com'

describe('settings', () => {
  it('normalizes emails and refuses what is not one', () => {
    assert.equal(normalizeEmail('  Ann.B+x@Example.COM '), 'ann.b+x@example.com')
    for (const bad of ['', 'ann', 'a@b', 'a b@c.d', 'a@b.c\nBcc: x@y.z', 'a@b.c,d@e.f', 'Ann <a@b.c>', 3, null]) assert.equal(normalizeEmail(bad), undefined)
  })

  it('always checks TLS off this machine, whatever the connection string says', () => {
    const c = poolConfig('postgres://u:p@db.example.com:5432/x?sslmode=no-verify&sslrootcert=system&application_name=a')
    assert.deepEqual(c.ssl, { rejectUnauthorized: true })
    assert.equal(c.connectionString, 'postgres://u:p@db.example.com:5432/x?application_name=a')
    assert.equal(poolConfig('postgres://u@127.0.0.1/x').ssl, false)
  })

  it('refuses half a configuration, without printing an address', () => {
    assert.throws(() => loadConfig({ ANTHROPIC_API_KEY: 'k', RESEND_API_KEY: 'r' }), /go together/)
    assert.throws(
      () => loadConfig({ ANTHROPIC_API_KEY: 'k', ADMIN_EMAILS: 'a@b.c,secret-at-x' }),
      (e: Error) => /entry 2/.test(e.message) && !e.message.includes('secret'),
    )
  })

  it('has no account routes without a database', async () => {
    const app = createApp(loadConfig({ ANTHROPIC_API_KEY: 'k', OCR_WORKERS: '0' }), new Store(':memory:'))
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${(app.address() as { port: number }).port}`
    for (const path of ['/v1/auth/email', '/v1/auth/refresh', '/v1/account', '/v1/library/changes']) {
      assert.equal((await fetch(base + path, { method: 'POST', body: '{}' })).status, 404)
    }
    app.close()
  })
})

describe('accounts', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  let url: string
  beforeEach(async () => {
    url = await db!.create()
    s = await new AccountServer(url).start()
  })
  afterEach(() => s.stop())
  after(() => db!.stop())

  const verify = (request: string, code: string) => s.call('POST', '/v1/auth/email/verify', { request, code, platform: 'ios' })
  const wrong = (code: string): string => (code === '000000' ? '000001' : '000000')

  it('signs the owner in as an admin, who invites someone', async () => {
    const owner = await s.signIn(` ${OWNER.toUpperCase()}`)
    assert.equal(owner.admin, true)
    assert.match(owner.subject, /^user:/)
    assert.equal((await s.call('GET', '/v1/me', undefined, owner.token)).body.admin, true)
    const invited = await s.call('POST', '/v1/admin/users', { email: 'Friend@Example.com', name: 'Sam', language: 'fr' }, owner.token)
    assert.deepEqual(invited.body.users.map((u: any) => [u.email, u.name, u.admin, u.firstSignIn]).at(-1), [FRIEND, 'Sam', false, null])
    assert.match((await s.email(FRIEND)).text, /example\.com\/app/)
    const friend = await s.signIn(FRIEND)
    assert.equal(friend.admin, false)
    s.store.record({ client: friend.subject, use: 'question', status: 200, durationMs: 1, usage: emptyUsage(), costUSD: 1 })
    const usage = (await s.call('GET', '/v1/admin/usage', undefined, owner.token)).body
    assert.equal(usage.subjects.find((x: any) => x.subject === friend.subject).email, FRIEND, 'whose spend it is')
    assert.equal((await s.call('GET', '/v1/account', undefined, friend.token)).body.email, FRIEND)
    for (const [method, path] of [['GET', '/v1/admin/users'], ['POST', '/v1/admin/users'], ['PATCH', `/v1/admin/users/${owner.account.id}`], ['GET', '/v1/admin/usage']] as const) {
      assert.equal((await s.call(method, path, method === 'GET' ? undefined : {}, friend.token)).status, 403)
    }
    assert.equal((await s.call('POST', '/v1/admin/users', { email: FRIEND }, owner.token)).body.error.code, 'email_taken')
  })

  it("answers the same for an email that isn't invited, and sends it nothing", async () => {
    const r = await s.call('POST', '/v1/auth/email', { email: 'stranger@example.com' })
    const known = await s.call('POST', '/v1/auth/email', { email: OWNER })
    assert.equal(r.status, 200)
    assert.deepEqual(Object.keys(r.body), Object.keys(known.body))
    assert.equal(r.body.request.length, known.body.request.length)
    await s.email(OWNER)
    assert.deepEqual(s.emails.map((e) => e.to), [OWNER])
    const a = await verify(r.body.request, '123456')
    const b = await verify(known.body.request, wrong(/\d{6}/.exec(s.emails[0]!.subject)![0]))
    assert.deepEqual(a, b)
    // The limit too.
    for (const email of ['stranger@example.com', OWNER]) {
      for (let i = 0; i < 4; i++) assert.equal((await s.call('POST', '/v1/auth/email', { email })).status, 200)
      assert.equal((await s.call('POST', '/v1/auth/email', { email })).body.error.code, 'too_many_codes')
    }
    s.clock += 3_600_000
    assert.equal((await s.call('POST', '/v1/auth/email', { email: OWNER })).status, 200)
  })

  it('takes a code once, for 10 minutes', async () => {
    const a = await s.requestCode(OWNER)
    const b = await s.requestCode(OWNER)
    // Asking again didn't break the first.
    assert.equal((await verify(a.request, a.code)).status, 200)
    assert.equal((await verify(a.request, a.code)).status, 401)
    if (a.code !== b.code) assert.equal((await verify(b.request, a.code)).status, 401, 'nor with another request')
    s.clock += 10 * 60_000
    assert.equal((await verify(b.request, b.code)).body.error.code, 'wrong_code')
  })

  it('takes any code sent to the address in the last 10 minutes, once per platform', async () => {
    const web = await s.requestCode(OWNER)
    assert.equal((await s.call('POST', '/v1/auth/email/verify', { ...web, platform: 'web' })).status, 200)
    // The app asks for its own, and the iPhone fills in the website's: the new email isn't there yet.
    const app = await s.requestCode(OWNER)
    assert.equal((await verify(app.request, web.code)).status, 200)
    assert.equal((await verify(app.request, app.code)).status, 401, 'this request is over')

    const again = await s.requestCode(OWNER)
    if (web.code !== again.code) assert.equal((await verify(again.request, web.code)).status, 401, 'once on the iPhone')
    // Asked twice: the first email came late.
    assert.equal((await verify(again.request, app.code)).status, 200)

    const last = await s.requestCode(OWNER)
    s.clock += 11 * 60_000
    const late = await s.requestCode(OWNER)
    if (last.code !== late.code) assert.equal((await verify(late.request, last.code)).status, 401, 'too old')
  })

  it("never takes another address's code", async () => {
    await s.join(FRIEND)
    const [mine, theirs] = [await s.requestCode(OWNER), await s.requestCode(FRIEND)]
    if (mine.code !== theirs.code) assert.equal((await verify(theirs.request, mine.code)).status, 401)
    assert.equal((await verify(theirs.request, theirs.code)).status, 200)
  })

  it('signs in once when the same code comes twice at the same moment', async () => {
    const { request, code } = await s.requestCode(OWNER)
    const all = await Promise.all([1, 2, 3].map(() => verify(request, code)))
    assert.deepEqual(all.map((r) => r.status).sort(), [200, 401, 401])
  })

  it('signs in once when two requests come with the same code, and the other can still sign in', async () => {
    const [a, b] = [await s.requestCode(OWNER), await s.requestCode(OWNER)]
    if (a.code === b.code) return
    const [first, second] = await Promise.all([verify(a.request, a.code), verify(b.request, a.code)])
    assert.deepEqual([first.status, second.status].sort(), [200, 401])
    assert.equal((await verify(first.status === 200 ? b.request : a.request, b.code)).status, 200)
  })

  it('stops after 5 wrong codes, even sent together', async () => {
    const { request, code } = await s.requestCode(OWNER)
    await Promise.all(Array.from({ length: 5 }, () => verify(request, wrong(code))))
    assert.equal((await verify(request, code)).status, 401)
  })

  it('keeps a device signed in while it is used, for a year', async () => {
    const { refreshToken, subject } = await s.signIn(OWNER)
    const refresh = () => s.call('POST', '/v1/auth/refresh', { refreshToken })
    for (let i = 0; i < 3; i++) {
      s.clock += 300 * 86_400_000
      const r = await refresh()
      assert.equal(r.body.subject, subject)
      assert.equal((await s.call('GET', '/v1/account', undefined, r.body.token)).status, 200)
    }
    s.clock += 366 * 86_400_000
    assert.equal((await refresh()).body.error.code, 'signed_out')
  })

  it('signs out one device, or all of them', async () => {
    const [a, b, c] = [await s.signIn(OWNER), await s.signIn(OWNER), await s.signIn(OWNER)]
    const refresh = async (d: { refreshToken: string }) => (await s.call('POST', '/v1/auth/refresh', { refreshToken: d.refreshToken })).status
    await s.call('POST', '/v1/auth/signout', { refreshToken: a.refreshToken })
    assert.equal((await s.call('GET', '/v1/account', undefined, a.token)).status, 401)
    assert.deepEqual([await refresh(a), await refresh(b), await refresh(c)], [401, 200, 200])
    await s.call('POST', '/v1/auth/signout', { refreshToken: b.refreshToken, everywhere: true })
    assert.deepEqual([await refresh(b), await refresh(c)], [401, 401])
  })

  it('disabling someone ends their access at once, and enabling lets them sign in again', async () => {
    const friend = await s.join(FRIEND)
    const owner = await s.signIn(OWNER)
    const patch = (body: object, id = friend.account.id) => s.call('PATCH', `/v1/admin/users/${id}`, body, owner.token)
    const used = await s.requestCode(FRIEND)
    assert.equal((await s.call('POST', '/v1/auth/email/verify', { ...used, platform: 'web' })).status, 200)
    const pending = await s.requestCode(FRIEND)
    assert.equal((await patch({ disabled: true })).status, 200)
    assert.equal((await s.call('GET', '/v1/account', undefined, friend.token)).status, 401)
    assert.equal((await s.call('POST', '/v1/auth/refresh', { refreshToken: friend.refreshToken })).status, 401)
    assert.equal((await verify(pending.request, pending.code)).status, 401)
    await patch({ disabled: false })
    const fresh = await s.requestCode(FRIEND)
    for (const old of [used, pending]) if (old.code !== fresh.code) assert.equal((await verify(fresh.request, old.code)).status, 401, 'codes from before are forgotten')
    await patch({ email: 'new@example.com', name: null })
    assert.equal((await verify(fresh.request, fresh.code)).status, 401, 'sent to the old address')
    assert.equal((await s.signIn('new@example.com')).account.id, friend.account.id)
    assert.equal((await patch({ disabled: true }, owner.account.id)).status, 400)
    assert.equal((await patch({ name: 'x' }, crypto.randomUUID())).status, 404)
  })

  it('erases an account: rows, sessions and books', async () => {
    const friend = await s.join(FRIEND)
    s.store.db.prepare('INSERT INTO book_claims (book, subject) VALUES (?, ?)').run('a'.repeat(64), friend.subject)
    assert.equal((await s.call('DELETE', '/v1/account', undefined, friend.token)).status, 200)
    assert.equal((await s.call('GET', '/v1/account', undefined, friend.token)).status, 401)
    assert.equal((await s.call('POST', '/v1/auth/refresh', { refreshToken: friend.refreshToken })).status, 401)
    assert.equal(s.store.db.prepare('SELECT count(*) AS n FROM book_claims').get()!.n, 0)
    const owner = await s.signIn(OWNER)
    assert.deepEqual((await s.call('GET', '/v1/admin/users', undefined, owner.token)).body.users.map((u: any) => u.email), [OWNER])
  })

  it('refuses the library to a session without an account, and says when the email service is down', async () => {
    const dev = (await s.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body.token
    assert.equal((await s.call('GET', '/v1/library/changes', undefined, dev)).body.error.code, 'account_required')
    assert.equal((await s.call('GET', '/v1/account')).status, 401)
    s.failEmails = true
    // It can't be said without telling who is invited: the reply doesn't change, and the server stays up.
    assert.equal((await s.call('POST', '/v1/auth/email', { email: OWNER })).status, 200)
  })

  it('keeps an admin an admin across a restart', async () => {
    const owner = await s.signIn(OWNER)
    const again = await new AccountServer(url, {}, s.store).start()
    assert.equal((await again.call('GET', '/v1/admin/usage', undefined, owner.token)).status, 200)
    await again.stop()
  })

  it('survives a connection cut in the middle of a transaction', async () => {
    const pg = new Postgres(url, () => {})
    const cut = pg.tx(async (q) => {
      const pid = (await q.query('SELECT pg_backend_pid() AS pid')).rows[0].pid
      await pg.tx((other) => other.query('SELECT pg_terminate_backend($1)', [pid]))
      // Long enough for the error to arrive while no query is running.
      await new Promise((r) => setTimeout(r, 50))
      await q.query('SELECT 1')
    })
    await assert.rejects(cut, (e: unknown) => e instanceof HttpError && e.status === 503)
    assert.equal((await pg.tx((q) => q.query('SELECT 1 AS one'))).rows[0].one, 1)
    await pg.close()
  })

  it('answers 503 while the database is down, and the rest still works', async () => {
    const down = await new AccountServer('postgres://x@127.0.0.1:1/x').start()
    const r = await down.call('POST', '/v1/auth/email', { email: OWNER })
    assert.deepEqual([r.status, r.body.error.code], [503, 'library_unavailable'])
    const dev = (await down.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body
    assert.equal((await down.call('GET', '/v1/me', undefined, dev.token)).status, 200)
    await down.stop()
  })
})
