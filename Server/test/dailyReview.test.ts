import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { DailyReview, type ReviewDay } from '../src/dailyReview.ts'
import { Postgres } from '../src/postgres.ts'
import { Store } from '../src/store.ts'
import { emptyUsage } from '../src/usage.ts'
import { AccountServer, OWNER, type SignedIn } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const BOOK = 'a'.repeat(64)
const HOUR = 3_600_000
const DAY = 24 * HOUR
// An hour into the 15th; the day to read is the 14th.
const NOW = Date.parse('2026-12-15T01:00:00Z')

describe('the daily review', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  let url: string
  let conn: Postgres
  let store: Store
  let sent: string[]
  let logs: Record<string, unknown>[]
  let reply: () => Response
  let cap: number
  let owner: SignedIn
  let ann: SignedIn

  const says = (notes: unknown) => () => Response.json({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ notes }) }], usage: { input_tokens: 10_000, output_tokens: 200 } })
  const sql = (text: string, values?: unknown[]) => s.query(text, values)
  const installed = (at: string) => sql(`UPDATE migrations SET applied = $1 WHERE name = '009-daily-review.sql'`, [at])
  const make = () =>
    new DailyReview({
      pg: conn,
      store,
      totalCap: () => cap,
      hidden: ['review@example.com'],
      now: () => s.clock,
      log: (f) => logs.push(f),
      claude: { apiKey: 'k', baseURL: 'http://claude.test', anthropicVersion: '2023-06-01', fetch: async (_, init) => (sent.push(String(init!.body)), reply()) },
    })

  beforeEach(async () => {
    url = await db!.create()
    store = new Store(':memory:')
    s = await new AccountServer(url, { REVIEW_EMAIL: 'review@example.com', REVIEW_CODE: '424242' }, store).start()
    s.clock = NOW
    conn = new Postgres(url, () => {})
    await conn.ready()
    // The server's own look at what is due, when it starts.
    await s.idle()
    await installed('2026-12-13T12:00:00Z')
    ;[sent, logs, cap, reply] = [[], [], 20, says([])]
    ann = await s.join('ann@example.com')
    owner = await s.signIn(OWNER)
  })
  afterEach(async () => {
    await conn.close()
    await s.stop()
  })
  after(() => db!.stop())

  interface Asked {
    question: string
    ago?: number
    confidence?: string
    rating?: boolean
    verdict?: string
  }
  const play = async (who: SignedIn, title: string, turns: Asked[]) => {
    const [game, session] = [randomUUID(), randomUUID()]
    const at = (ago: number) => new Date(NOW - ago).toISOString()
    const books = [{ id: BOOK, title: 'Rules', role: 'core', language: 'en', ticked: true }]
    const games = [{ id: game, title, added: at(9 * DAY), lastOpened: at(0), books, deleted: false }]
    const r = await s.call(
      'POST',
      '/v1/library/changes',
      {
        games,
        sessions: [{ id: session, game, started: at(9 * DAY), books }],
        turns: turns.map((t) => ({
          id: randomUUID(),
          session,
          asked: at(t.ago ?? 5 * HOUR),
          question: t.question,
          answer: { confidence: t.confidence ?? 'stated', verdict: t.verdict ?? 'Yes.', steps: [{ title: null, text: 'A step', evidence: [{ page: 2, quote: 'A quoted rule', box: null }] }] },
          rawText: '{}',
          books: [BOOK],
          rating: t.rating ?? null,
        })),
      },
      who.token,
    )
    assert.deepEqual([r.status, r.body.rejected], [200, []], JSON.stringify(r.body))
    return { deleteGame: () => s.call('POST', '/v1/library/changes', { games: [{ ...games[0], deleted: true }] }, who.token) }
  }
  const days = async (query = ''): Promise<ReviewDay[]> => {
    const r = await s.call('GET', `/v1/admin/reviews${query}`, undefined, owner.token)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    return r.body.days
  }
  const asked = (i = 0) => (JSON.parse(sent[i]!).messages[0].content as string).split('\n').map((l) => JSON.parse(l))

  it('reads yesterday once, without who asked, and lists what to look into', async () => {
    await play(ann, 'Root', [
      { question: 'Can I attack twice? Write to ann@example.com', ago: 6 * HOUR, rating: false },
      { question: 'Can I battle two times?', ago: 5 * HOUR },
      { question: 'Asked today', ago: 0 },
      { question: 'Asked on the 13th', ago: 26 * HOUR },
    ])
    reply = says([{ n: 2, note: 'Asked again right after: the first answer may not have helped.' }, { n: 1, note: 'Rated wrong.' }, { n: 1, note: 'Twice' }, { n: 9, note: 'No such question' }])
    await make().tick()
    // A restart.
    await make().tick()
    assert.equal(sent.length, 1)
    assert.deepEqual(asked().map((l) => [l.n, l.session, l.game, l.question, l.rated]), [[1, 1, 'Root', 'Can I attack twice? Write to [email]', 'wrong'], [2, 1, 'Root', 'Can I battle two times?', undefined]])
    assert.deepEqual(asked()[0].quotes, ['A quoted rule'])
    assert.doesNotMatch(sent[0]!, new RegExp(`ann@|${ann.account.id}|2026-12`))

    const all = await days()
    assert.deepEqual(all.map((d) => [d.day, d.asked, d.bad, d.read]), [['2026-12-15', 1, 0, null], ['2026-12-14', 2, 1, 2], ['2026-12-13', 1, 0, null]])
    assert.deepEqual(all[1]!.notes, [
      { game: 'Root', question: 'Can I battle two times?', note: 'Asked again right after: the first answer may not have helped.' },
      { game: 'Root', question: 'Can I attack twice? Write to [email]', note: 'Rated wrong.' },
    ])
    assert.doesNotMatch(JSON.stringify(all), /@|user:/)
    assert.ok(!JSON.stringify(all).includes(ann.account.id))

    const spent = (store.db.prepare(`SELECT client, use, cost_usd FROM requests`).all() as any[]).map((r) => ({ ...r }))
    assert.deepEqual(spent, [{ client: 'server:review', use: 'review', cost_usd: 0.0011 }])
  })

  it('forgets its notes with the account, and hides those of a deleted game', async () => {
    const game = await play(ann, 'Root', [{ question: 'Mine' }])
    await play(owner, 'Azul', [{ question: "The owner's" }])
    reply = says([{ n: 1, note: 'One' }, { n: 2, note: 'Two' }])
    await make().tick()
    assert.equal((await days())[0]!.notes.length, 2)
    assert.deepEqual((await days('?team=0'))[0]!.notes.map((n) => n.question), ['Mine'])
    await game.deleteGame()
    assert.deepEqual((await days())[0]!.notes.map((n) => n.question), ["The owner's"])
    assert.equal((await s.call('DELETE', '/v1/account', undefined, ann.token)).status, 200)
    assert.equal((await sql('SELECT * FROM review_notes')).length, 1)
    assert.doesNotMatch(JSON.stringify(await sql('SELECT * FROM reviews')), /Mine/)
  })

  it("never reads Apple's reviewer, a deleted game, or what was asked before it was announced", async () => {
    await play(await s.signInReviewer('review@example.com', '424242'), 'Chess', [{ question: 'From Apple' }])
    await (await play(ann, 'Root', [{ question: 'Deleted' }])).deleteGame()
    await make().tick()
    assert.equal(sent.length, 0)
    assert.deepEqual((await sql('SELECT questions FROM reviews')).map((r) => r.questions), [0], 'that day is done')

    await sql('DELETE FROM reviews')
    await play(ann, 'Root', [{ question: 'Too early' }])
    await installed('2026-12-14T00:10:00Z')
    await make().tick()
    assert.equal(sent.length, 0)
  })

  it('waits when the daily limit is reached, and catches up on the days it missed', async () => {
    await play(ann, 'Root', [{ question: 'On the 14th' }])
    store.record({ client: 'user:x', use: 'question', status: 200, durationMs: 1, usage: emptyUsage(), costUSD: 20 })
    const review = make()
    await review.tick()
    assert.equal(sent.length, 0)
    cap = 50
    s.clock += 2 * DAY
    await review.tick()
    assert.deepEqual(asked().map((l) => l.question), ['On the 14th'])
    assert.equal((await sql('SELECT day FROM reviews')).length, 3)
  })

  it('tries again after a failure, a few times', async () => {
    await play(ann, 'Root', [{ question: 'Q' }])
    reply = () => Response.json({}, { status: 400 })
    const review = make()
    for (let i = 0; i < 5; i++) await review.tick()
    assert.equal(sent.length, 3)
    assert.equal(logs.filter((l) => l.event === 'review_failed').length, 3)
    reply = says([])
    await make().tick()
    assert.equal((await days())[0]!.read, 1)
  })

  it('reads the doubtful answers first when a day is too long', async () => {
    const long = 'x'.repeat(590)
    await play(ann, 'Root', [...Array.from({ length: 490 }, (_, i) => ({ question: `${i} ${long}`, ago: 6 * HOUR - i, verdict: long })), { question: 'The bad one', rating: false }])
    await make().tick()
    const read = asked()
    assert.ok(read.length > 100 && read.length < 300, String(read.length))
    assert.equal(read.at(-1).question, 'The bad one')
    assert.equal((await days())[0]!.read, read.length)
  })

  it('counts failed and slow answers, of accounts only', async () => {
    const event = (day: string, name: string, client: string, detail = {}) =>
      store.db.prepare(`INSERT INTO engine_events (ts, event, client, detail) VALUES (?, ?, ?, ?)`).run(`${day}T10:00:00.000Z`, name, client, JSON.stringify(detail))
    event('2026-12-12', 'engine_error', ann.subject)
    event('2026-12-12', 'answer', ann.subject, { verdictMs: 20_000 })
    event('2026-12-12', 'answer', ann.subject, { verdictMs: 4_000 })
    event('2026-12-12', 'answer', ann.subject, {})
    event('2026-12-12', 'engine_error', 'dev:tool')
    event('2026-12-11', 'engine_error', owner.subject)
    assert.deepEqual((await days()).map((d) => [d.day, d.asked, d.failed, d.slow]), [['2026-12-12', 0, 1, 1], ['2026-12-11', 0, 1, 0]])
    assert.deepEqual((await days('?team=0')).map((d) => d.day), ['2026-12-12'])
    assert.equal((await s.call('GET', '/v1/admin/reviews', undefined, ann.token)).status, 403)
    assert.equal((await s.call('GET', '/v1/admin/reviews?days=5', undefined, owner.token)).status, 400)
  })
})
