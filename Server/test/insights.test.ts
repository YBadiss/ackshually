import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import type { Insights } from '../src/insights.ts'
import { AccountServer, OWNER, type SignedIn } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const BOOK = 'a'.repeat(64)
const DAY = 86_400_000

describe('insights', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  // 23:30 in Paris on the 14th, a Monday; still the 14th in UTC.
  const NOW = Date.parse('2026-12-14T22:30:00Z')
  beforeEach(async () => {
    s = await new AccountServer(await db!.create(), { REVIEW_EMAIL: 'review@example.com', REVIEW_CODE: '424242' }).start()
    s.clock = NOW
  })
  afterEach(() => s.stop())
  after(() => db!.stop())

  /** Questions about a game, asked this long ago; `confidence` and `rating` of each. */
  const play = async (who: SignedIn, title: string, turns: { ago: number; confidence?: string; rating?: boolean }[]): Promise<void> => {
    const [game, session] = [randomUUID(), randomUUID()]
    const at = (ago: number) => new Date(NOW - ago).toISOString()
    const books = [{ id: BOOK, title: 'Rules', role: 'core', language: 'en', ticked: true }]
    const r = await s.call(
      'POST',
      '/v1/library/changes',
      {
        games: [{ id: game, title, added: at(40 * DAY), lastOpened: at(0), books, deleted: false }],
        sessions: [{ id: session, game, started: at(40 * DAY), books }],
        turns: turns.map((t) => ({ id: randomUUID(), session, asked: at(t.ago), question: 'A secret question', answer: { confidence: t.confidence ?? 'stated' }, rawText: '{}', books: [BOOK], rating: t.rating ?? null })),
      },
      who.token,
    )
    assert.deepEqual([r.status, r.body.rejected], [200, []], JSON.stringify(r.body))
  }
  const read = async (token: string, query = ''): Promise<Insights> => {
    const r = await s.call('GET', `/v1/admin/insights${query}`, undefined, token)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    return r.body
  }

  it('counts the period, and never shows a question', async () => {
    const [ann, bob] = [await s.join('ann@example.com'), await s.join('bob@example.com')]
    const owner = await s.signIn(OWNER)
    await play(ann, 'Root', [{ ago: 0, rating: true }, { ago: DAY, rating: false }, { ago: 10 * DAY, confidence: 'not_covered' }, { ago: 35 * DAY }])
    await play(bob, 'root ', [{ ago: 2 * DAY }])
    await play(bob, 'Azul', [{ ago: 2 * DAY }])
    await s.call('POST', '/v1/invite-links', undefined, ann.token)

    const r = await read(owner.token)
    assert.deepEqual([r.days, r.questions, r.sessions, r.rated, r.bad, r.notCovered], [28, 5, 3, 2, 1, 1])
    assert.deepEqual([r.active, r.people], [3, 3])
    assert.deepEqual(r.start, { invited: 4, signedIn: 3, added: 2, asked: 2, cameBack: 1 })
    assert.deepEqual(r.games, [{ title: 'Root', questions: 4, people: 2 }, { title: 'Azul', questions: 1, people: 1 }])
    assert.equal(r.perDay.length, 28)
    assert.deepEqual(r.perDay.slice(-3).map((d) => d.questions), [2, 1, 1])
    assert.equal(r.perDay.at(-1)!.day, '2026-12-14')
    const a = r.accounts.find((x) => x.subject === ann.subject)!
    assert.deepEqual([a.questions, a.platforms, a.lastSeen], [3, ['ios'], new Date(NOW).toISOString()])
    assert.doesNotMatch(JSON.stringify(r), /secret|@/)

    assert.equal((await read(owner.token, '?days=7')).questions, 4)
    assert.equal((await read(owner.token, '?days=90')).questions, 6)
  })

  it("has the days of the reader's time zone", async () => {
    const owner = await s.signIn(OWNER)
    // 00:30 on the 14th in Paris, still the 13th in UTC.
    await play(owner, 'Root', [{ ago: 23 * 3_600_000 }])
    const last = async (zone: string) => (await read(owner.token, `?days=7&zone=${encodeURIComponent(zone)}`)).perDay.slice(-2).map((d) => d.questions)
    assert.deepEqual(await last('UTC'), [1, 0])
    assert.deepEqual(await last('Europe/Paris'), [0, 1])
    // The 15th already.
    assert.equal((await read(owner.token, '?zone=Asia%2FTokyo')).perDay.at(-1)!.day, '2026-12-15')
  })

  it("leaves the admins out when asked, and Apple's reviewers always", async () => {
    const owner = await s.signIn(OWNER)
    const review = await s.call('POST', '/v1/auth/email', { email: 'review@example.com' })
    const reviewer = (await s.call('POST', '/v1/auth/email/verify', { request: review.body.request, code: '424242', platform: 'ios' })).body as SignedIn
    await play(owner, 'Root', [{ ago: 0 }])
    await play(reviewer, 'Azul', [{ ago: 0 }])
    assert.deepEqual((await read(owner.token)).games.map((g) => g.title), ['Root'])
    const others = await read(owner.token, '?team=0')
    assert.deepEqual([others.questions, others.people, others.active, others.start.invited], [0, 0, 0, 0])
    assert.deepEqual(others.accounts.map((a) => [a.subject, a.questions]), [[owner.subject, 1]], 'still in the list of people')
  })

  it('is for admins, with a period it knows', async () => {
    const ann = await s.join('ann@example.com')
    assert.equal((await s.call('GET', '/v1/admin/insights', undefined, ann.token)).status, 403)
    const owner = await s.signIn(OWNER)
    for (const q of ['days=5', 'days=x', 'zone=Nowhere']) assert.equal((await s.call('GET', `/v1/admin/insights?${q}`, undefined, owner.token)).status, 400, q)
  })
})
