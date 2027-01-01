import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { loadConfig } from '../src/config.ts'
import { AccountServer, OWNER } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const FRIEND = 'friend@example.com'
const REVIEW = 'review@example.com'
const SECRET = `whsec_${Buffer.from('a test secret').toString('base64')}`

it('refuses half a review account, a weak code and an admin one', () => {
  const env = { ANTHROPIC_API_KEY: 'k', REVIEW_EMAIL: REVIEW }
  assert.throws(() => loadConfig(env), /go together/)
  assert.throws(() => loadConfig({ ...env, REVIEW_CODE: '123' }), /go together/)
  assert.throws(() => loadConfig({ ...env, REVIEW_CODE: '123456', ADMIN_EMAILS: REVIEW }), /admin/)
})

describe('invites', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  const start = async (env: Record<string, string> = {}): Promise<void> => {
    s = await new AccountServer(await db!.create(), env).start()
  }
  beforeEach(() => start({ INVITES_PER_PERSON: '2', REVIEW_EMAIL: REVIEW, REVIEW_CODE: '424242', EMAIL_FROM: 'A <hello@example.com>', RESEND_API_KEY: 'r', RESEND_WEBHOOK_SECRET: SECRET }))
  afterEach(() => s.stop())
  after(() => db!.stop())
  const DAY = 86_400_000
  const list = async (token: string) => (await s.call('GET', '/v1/invite-links', undefined, token)).body
  const make = (token: string) => s.call('POST', '/v1/invite-links', undefined, token)
  /** A new link of this person, as the token in it. */
  const link = async (token: string): Promise<string> => {
    const { made, links } = (await make(token)).body
    // By its id: links made at the same moment are in no order.
    return /^https:\/\/example\.com\/join\/([\w-]{24})$/.exec(links.find((l: { id: string }) => l.id === made).url)![1]!
  }
  const ask = async (email: string, invite: string) => {
    const n = s.emails.length
    const r = await s.call('POST', '/v1/auth/email', { email, invite })
    assert.equal(r.status, 200)
    return { request: r.body.request, code: /\d{6}/.exec((await s.email(email, n)).subject)![0], platform: 'web' }
  }
  const verify = (body: object) => s.call('POST', '/v1/auth/email/verify', body)
  const opens = async (invite: string) => (await s.call('POST', '/v1/auth/invite', { invite })).status

  it('makes an account with a link, once, and says who joined', async () => {
    const friend = await s.join(FRIEND)
    assert.deepEqual(await list(friend.token), { links: [], left: 2 })
    const made = (await make(friend.token)).body
    assert.equal(made.left, 1)
    assert.equal(made.made, made.links[0].id)
    assert.deepEqual([made.links[0].joined, made.links[0].email], [false, null])
    const invite = made.links[0].url.split('/').at(-1)
    for (let i = 0; i < 3; i++) assert.equal(await opens(invite), 200, 'looking uses nothing up')
    const { body: ann } = await verify(await ask('ann@example.com', invite))
    assert.equal((await s.call('GET', '/v1/account', undefined, ann.token)).body.email, 'ann@example.com')
    const [used] = (await list(friend.token)).links
    assert.deepEqual([used.joined, used.email], [true, 'ann@example.com'])
    assert.equal(await opens(invite), 404)
    assert.equal((await s.call('POST', '/v1/auth/email', { email: 'bob@example.com', invite })).body.error.code, 'invite_gone')
    await s.signIn('ann@example.com')
    assert.equal((await s.call('DELETE', `/v1/invite-links/${used.id}`, undefined, friend.token)).status, 404, 'too late to cancel')
    await s.call('DELETE', '/v1/account', undefined, ann.token)
    const after = await list(friend.token)
    assert.deepEqual([after.links[0].joined, after.links[0].email, after.left], [true, null, 1])
  })

  it("isn't used up by someone who has an account, nor by a code never typed", async () => {
    const friend = await s.join(FRIEND)
    const invite = await link(friend.token)
    assert.equal((await verify(await ask(FRIEND, invite))).body.account.email, FRIEND)
    await ask('ann@example.com', invite)
    assert.equal(await opens(invite), 200)
    assert.equal((await list(friend.token)).links[0].joined, false)
  })

  it('forgets the codes sent before the account existed when it is disabled or deleted', async () => {
    const owner = await s.signIn(OWNER)
    const invite = await link(owner.token)
    const [first, second] = [await ask('ann@example.com', invite), await ask('ann@example.com', invite)]
    const { body: ann } = await verify(first)
    const patch = (disabled: boolean) => s.call('PATCH', `/v1/admin/users/${ann.account.id}`, { disabled }, owner.token)
    await patch(true)
    await patch(false)
    assert.equal((await verify(second)).status, 401)

    const link2 = await link(owner.token)
    const bob = [await ask('bob@example.com', link2), await ask('bob@example.com', link2)]
    const { body } = await verify(bob[0]!)
    await s.call('DELETE', '/v1/account', undefined, body.token)
    // Not `invite_gone`: nothing is left of it.
    assert.equal((await verify(bob[1]!)).status, 401)
  })

  it('lets one person in, even when two type their codes at once', async () => {
    const friend = await s.join(FRIEND)
    const invite = await link(friend.token)
    const codes = [await ask('ann@example.com', invite), await ask('bob@example.com', invite)]
    const r = await Promise.all(codes.map(verify))
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 404])
    assert.equal(r.find((x) => x.status === 404)!.body.error.code, 'invite_gone')
    const n = s.emails.length
    for (const email of ['ann@example.com', 'bob@example.com']) await s.call('POST', '/v1/auth/email', { email })
    await new Promise((f) => setTimeout(f, 200))
    assert.equal(s.emails.length, n + 1, 'the other one has no account')
  })

  it('stops after 30 days, when cancelled, and when the person who made it is shut out', async () => {
    const friend = await s.join(FRIEND)
    const cancelled = (await make(friend.token)).body
    const pending = await ask('ann@example.com', cancelled.links[0].url.split('/').at(-1))
    const other = await s.signIn(OWNER)
    const path = `/v1/invite-links/${cancelled.made}`
    assert.equal((await s.call('DELETE', path, undefined, other.token)).status, 404, 'only its maker')
    assert.deepEqual((await s.call('DELETE', path, undefined, friend.token)).body, { links: [], left: 2 })
    assert.equal((await verify(pending)).status, 401)

    const old = await link(friend.token)
    s.clock += 31 * DAY
    assert.equal(await opens(old), 404)
    const back = await s.signIn(FRIEND)
    assert.deepEqual(await list(back.token), { links: [], left: 2 })

    const last = await link(back.token)
    const owner = await s.signIn(OWNER)
    await s.call('PATCH', `/v1/admin/users/${friend.account.id}`, { disabled: true }, owner.token)
    assert.equal(await opens(last), 404)
    assert.equal(await opens('made-up'), 404)
  })

  it('never goes over the limit when asked at once; an admin has none', async () => {
    const friend = await s.join(FRIEND)
    const r = await Promise.all([1, 2, 3, 4].map(() => make(friend.token)))
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 200, 403, 403])
    assert.equal(r.find((x) => x.status === 403)!.body.error.code, 'no_invites_left')
    const owner = await s.signIn(OWNER)
    for (let i = 0; i < 6; i++) assert.equal((await make(owner.token)).body.left, null)
  })

  it('lets a whole group in with an admin’s link, up to its seats', async () => {
    const owner = await s.signIn(OWNER)
    const group = async (seats: unknown, token = owner.token) => s.call('POST', '/v1/invite-links', { seats }, token)
    for (const seats of [0, 51, 1.5, '3']) assert.equal((await group(seats)).status, 400)
    assert.equal((await group(3, (await s.join(FRIEND)).token)).status, 403, 'admins only')

    const { made, links } = (await group(3)).body
    const invite = links[0].url.split('/').at(-1)
    const state = async () => {
      const l = (await list(owner.token)).links.find((x: { id: string }) => x.id === made)
      return [l.joined, l.taken, l.seats, l.email]
    }
    assert.deepEqual(await state(), [false, 0, 3, null])
    assert.equal((await verify(await ask('ann@example.com', invite))).status, 200)
    assert.equal((await verify(await ask('ann@example.com', invite))).status, 200)
    assert.deepEqual(await state(), [false, 1, 3, null], 'signing in again takes no seat')
    // Three more at once for the two seats left.
    const codes = [await ask('bob@example.com', invite), await ask('cat@example.com', invite), await ask('dan@example.com', invite)]
    assert.deepEqual((await Promise.all(codes.map(verify))).map((x) => x.status).sort(), [200, 200, 404])
    assert.deepEqual(await state(), [true, 3, 3, null])
    assert.equal(await opens(invite), 404)
  })

  it('stops a group link half-way; whoever joined stays', async () => {
    const owner = await s.signIn(OWNER)
    const { made, links } = (await s.call('POST', '/v1/invite-links', { seats: 12 }, owner.token)).body
    const invite = links[0].url.split('/').at(-1)
    for (let i = 0; i < 12; i++) await ask(`p${i}@example.com`, invite)
    const { body: ann } = await verify(await ask('ann@example.com', invite))
    assert.equal((await s.call('DELETE', `/v1/invite-links/${made}`, undefined, owner.token)).status, 200)
    assert.equal(await opens(invite), 404)
    assert.equal((await s.call('GET', '/v1/account', undefined, ann.token)).status, 200)
  })

  it("can't be used to write to many strangers", async () => {
    const invite = await link((await s.signIn(OWNER)).token)
    for (let i = 0; i < 10; i++) await ask(`p${i}@example.com`, invite)
    assert.equal((await s.call('POST', '/v1/auth/email', { email: 'late@example.com', invite })).body.error.code, 'too_many_codes')
  })

  it('is closed without a website for the links to open', async () => {
    await s.stop()
    await start({ SITE_URL: '' })
    const owner = await s.signIn(OWNER)
    assert.equal((await make(owner.token)).body.error.code, 'invites_closed')
  })

  it('signs the app in with a pass from the website, once, for 5 minutes', async () => {
    const friend = await s.join(FRIEND)
    const pass = async () => (await s.call('POST', '/v1/account/app-pass', undefined, friend.token)).body.pass
    const open = (p: string) => s.call('POST', '/v1/auth/app', { pass: p, platform: 'ios' })
    const first = await pass()
    const app = await open(first)
    assert.equal(app.body.account.email, FRIEND)
    assert.equal((await s.call('POST', '/v1/auth/refresh', { refreshToken: app.body.refreshToken })).status, 200)
    assert.equal((await open(first)).body.error.code, 'pass_gone')
    const late = await pass()
    s.clock += 6 * 60_000
    assert.equal((await open(late)).status, 401)
    assert.equal((await s.call('POST', '/v1/account/app-pass')).status, 401)
    const lost = await pass()
    await s.call('POST', '/v1/auth/signout', { refreshToken: app.body.refreshToken, everywhere: true })
    assert.equal((await open(lost)).status, 401, 'signing out everywhere ends it too')
  })

  it("signs Apple's reviewers in with a fixed code, sent to nobody, as an ordinary account that can't invite", async () => {
    const reviewer = await s.signInReviewer(REVIEW, '424242')
    assert.equal(reviewer.admin, false)
    assert.equal(s.emails.length, 0)
    assert.equal((await make(reviewer.token)).body.error.code, 'invites_closed')
  })

  it('shows the privacy policy with the address people can write to', async () => {
    const res = await fetch(`${s.base}/privacy`)
    assert.equal(res.status, 200)
    const page = await res.text()
    assert.match(page, /mailto:hello@example\.com/)
    assert.match(page, /Claude also reads the day's questions[\s\S]*Claude relit aussi les questions/, 'the daily review')
  })

  it('tells the admins about an email Resend received, only when Resend says so', async () => {
    const body = JSON.stringify({ type: 'email.received', data: { from: 'Zoe <zoe@example.com>', subject: 'My data\r\nBcc: x@y.z' } })
    const post = (at: number, secret: string, sent = body) => {
      const signature = createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`m1.${at}.${body}`).digest('base64')
      return fetch(`${s.base}/v1/email/received`, { method: 'POST', body: sent, headers: { 'svix-id': 'm1', 'svix-timestamp': String(at), 'svix-signature': `v1,AAAA v1,${signature}` } })
    }
    const now = Math.floor(s.clock / 1000)
    assert.equal((await post(now, `whsec_${Buffer.from('another').toString('base64')}`)).status, 401)
    assert.equal((await post(now - 3600, SECRET)).status, 401)
    assert.equal((await post(now, SECRET, body.replace('Zoe', 'Eve'))).status, 401)
    assert.equal(s.emails.length, 0)
    assert.equal((await post(now, SECRET)).status, 200)
    const mail = await s.email(OWNER)
    assert.match(mail.text, /From: Zoe <zoe@example\.com>\nSubject: My data Bcc: x@y\.z\n/)
  })
})
