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
  const invite = (token: string, email: string, language = 'en') => s.call('POST', '/v1/invites', { email, language }, token)

  it('lets someone invite a few people, who can sign in', async () => {
    const friend = await s.join(FRIEND)
    assert.deepEqual((await s.call('GET', '/v1/invites', undefined, friend.token)).body, { invites: [], left: 2 })
    const r = await invite(friend.token, ' Ann@Example.com', 'fr')
    assert.deepEqual(r.body, { invites: [{ email: 'ann@example.com', joined: false }], left: 1 })
    assert.match((await s.email('ann@example.com')).text, /^friend@example\.com vous invite[^]*example\.com\/app/)
    await s.signIn('ann@example.com')
    assert.equal((await invite(friend.token, 'bob@example.com')).body.left, 0)
    const list = (await s.call('GET', '/v1/invites', undefined, friend.token)).body.invites
    assert.deepEqual(new Map(list.map((i: any) => [i.email, i.joined])), new Map([['ann@example.com', true], ['bob@example.com', false]]))
    assert.equal((await invite(friend.token, 'carl@example.com')).body.error.code, 'no_invites_left')
  })

  it("sends an invite again without using another, and doesn't touch someone else's", async () => {
    const friend = await s.join(FRIEND)
    await invite(friend.token, 'ann@example.com')
    await s.email('ann@example.com')
    const sent = s.emails.length
    assert.equal((await invite(friend.token, 'ann@example.com')).body.left, 1)
    await s.email('ann@example.com', sent)
    assert.equal((await invite(friend.token, OWNER)).body.error.code, 'email_taken')
    assert.equal((await invite(friend.token, 'nope')).body.error.code, 'invalid_email')
  })

  it('never goes over the limit when asked twice at once', async () => {
    const friend = await s.join(FRIEND)
    const r = await Promise.all(['a', 'b', 'c', 'd'].map((n) => invite(friend.token, `${n}@example.com`)))
    assert.equal(r.filter((x) => x.status === 200).length, 2)
  })

  it('has no limit for an admin, but one a day on tries for everyone', async () => {
    const owner = await s.signIn(OWNER)
    for (let i = 0; i < 20; i++) assert.equal((await invite(owner.token, `p${i}@example.com`)).body.left, null)
    assert.equal((await invite(owner.token, 'late@example.com')).body.error.code, 'too_many_invites')
  })

  it('is closed without a link to install the app', async () => {
    await s.stop()
    await start({ APP_INSTALL_URL: '' })
    const owner = await s.signIn(OWNER)
    assert.equal((await s.call('GET', '/v1/invites', undefined, owner.token)).body.error.code, 'invites_closed')
  })

  it("signs Apple's reviewers in with a fixed code, sent to nobody, as an ordinary account that can't invite", async () => {
    const { body } = await s.call('POST', '/v1/auth/email', { email: REVIEW })
    let r = { status: 0, body: undefined as any }
    for (let i = 0; i < 4 && r.status !== 200; i++) {
      await new Promise((f) => setTimeout(f, 50))
      r = await s.call('POST', '/v1/auth/email/verify', { request: body.request, code: '424242', platform: 'ios' })
    }
    assert.equal(r.status, 200)
    assert.equal(r.body.admin, false)
    assert.equal(s.emails.length, 0)
    assert.equal((await invite(r.body.token, 'x@example.com')).body.error.code, 'invites_closed')
  })

  it('shows the privacy policy with the address people can write to', async () => {
    const res = await fetch(`${s.base}/privacy`)
    assert.equal(res.status, 200)
    assert.match(await res.text(), /mailto:hello@example\.com/)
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
