import assert from 'node:assert/strict'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { AccountServer, OWNER } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const ANN = 'ann@example.com'
const DAY = 86_400_000

describe('asking for an invitation', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  beforeEach(async () => {
    s = await new AccountServer(await db!.create(), { REVIEW_EMAIL: 'review@example.com', REVIEW_CODE: '424242' }).start()
  })
  afterEach(() => s.stop())
  after(() => db!.stop())

  const ask = (email: string, language = 'en') => s.call('POST', '/v1/auth/access', { email, language })
  const answer = (token: string, approve?: boolean) => s.call('POST', '/v1/auth/access/answer', { token, approve })
  const link = async (n = 0): Promise<string> => /example\.com\/let-in\/(\S+)/.exec((await s.email(OWNER, n)).text)![1]!
  const settled = () => new Promise((r) => setTimeout(r, 100))
  /** So many emails in the end, however slow the machine, and no more after them. */
  const emails = async (n: number) => {
    for (let i = 0; i < 500 && s.emails.length < n; i++) await new Promise((r) => setTimeout(r, 10))
    await settled()
    assert.equal(s.emails.length, n)
  }

  it('emails the admin, who lets the person in once', async () => {
    assert.deepEqual(await ask(' Ann@Example.com', 'fr'), { status: 200, body: {} })
    const token = await link()
    assert.match(s.emails[0]!.subject, /ann@example\.com/)
    assert.deepEqual((await answer(token)).body, { email: ANN })
    assert.equal(s.emails.length, 1, 'opening the link lets nobody in')
    assert.deepEqual((await answer(token, true)).body, { email: ANN })
    assert.match((await s.email(ANN)).text, /ordinateur : https:\/\/example\.com\n/)
    assert.equal((await answer(token, true)).body.error.code, 'access_gone')
    await s.signIn(ANN)
  })

  it("answers the same and tells nobody when there's nothing to ask", async () => {
    await s.join(ANN)
    const n = s.emails.length
    for (const email of [ANN, OWNER, 'review@example.com']) assert.deepEqual(await ask(email), { status: 200, body: {} })
    await settled()
    assert.equal(s.emails.length, n)
    assert.equal((await ask('nope')).body.error.code, 'invalid_email')
  })

  it('writes once a week about the same person, and 20 times a day at most', async () => {
    await Promise.all([ask(ANN), ask(ANN)])
    await emails(1)
    s.clock += 8 * DAY
    await ask(ANN)
    await emails(2)
    for (let i = 0; i < 25; i++) await ask(`p${i}@example.com`)
    await emails(21)
  })

  it('can be asked again when the email to the admin failed', async () => {
    s.failEmails = true
    await ask(ANN)
    await settled()
    s.failEmails = false
    await ask(ANN)
    assert.ok(await link())
  })

  it("forgets a request after 30 days, and doesn't trust a made-up link", async () => {
    await ask(ANN)
    const token = await link()
    assert.equal((await answer(`${token}x`, true)).status, 404)
    s.clock += 31 * DAY
    assert.equal((await answer(token, true)).status, 404)
  })
})
