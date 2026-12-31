import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { AccountServer, OWNER, type SignedIn } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const book = (id = A, o: object = {}) => ({ id, title: 'Rules', role: 'core', ticked: true, language: 'en', ...o })
const game = (o: object = {}) => ({ id: randomUUID(), title: 'Root', added: '2026-12-01T10:00:00Z', lastOpened: '2026-12-01T10:00:00Z', books: [book()], ...o })
const session = (g: { id: string }, o: object = {}) => ({ id: randomUUID(), game: g.id, started: '2026-12-02T18:00:00Z', books: [book()], ...o })
const turn = (s: { id: string }, o: object = {}) => ({
  id: randomUUID(),
  session: s.id,
  asked: '2026-12-02T18:05:00Z',
  question: 'Can I?',
  answer: { restated_question: 'Q', verdict: 'Yes', confidence: 'stated', branches: [], assumptions: [], steps: [], needs_web: false },
  rawText: '{"verdict":"Yes"}',
  photos: ['c'.repeat(64), 'd'.repeat(64)],
  books: [A, B],
  ...o,
})

describe('library', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  let me: SignedIn
  beforeEach(async () => {
    s = await new AccountServer(await db!.create()).start()
    me = await s.signIn(OWNER)
  })
  afterEach(() => s.stop())
  after(() => db!.stop())

  const push = async (body: object, who = me) => {
    const r = await s.call('POST', '/v1/library/changes', body, who.token)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    return r.body as { revision: number; rejected: { kind: string; id: string; reason: string; message: string }[] }
  }
  const pull = async (since = 0, who = me) => (await s.call('GET', `/v1/library/changes?since=${since}`, undefined, who.token)).body

  it('gives back what was sent, in one request, to a new device', async () => {
    const g = game({ playLanguage: 'fr', books: [book(), book(B, { role: 'add_on', ticked: false, language: null })] })
    const n = session(g, { ended: '2026-12-02T20:00:00Z', language: 'en' })
    const t = turn(n, { rating: true, model: 'm', usage: { input: 3 } })
    assert.deepEqual((await push({ games: [g], sessions: [n], turns: [t] })).rejected, [])
    const all = await pull()
    assert.deepEqual(all.games, [{ ...g, deleted: false }])
    assert.deepEqual(all.sessions, [{ ...n, deleted: false }])
    assert.deepEqual(all.turns, [{ ...t, deleted: false }])
    assert.equal(all.more, false)
    assert.deepEqual(await pull(all.revision), { games: [], sessions: [], turns: [], revision: all.revision, more: false })
  })

  it('changes only the fields sent, and sending again changes nothing', async () => {
    const g = game()
    await push({ games: [g] })
    await push({ games: [{ id: g.id, title: 'Root 2' }] })
    // The other device only opened it.
    const opened = { games: [{ id: g.id, lastOpened: '2026-12-05T10:00:00Z' }] }
    const { revision } = await push(opened)
    assert.equal((await push(opened)).revision, revision)
    await push({ games: [{ id: g.id, lastOpened: '2026-12-03T10:00:00Z', added: '2020-01-01T00:00:00Z' }] })
    const [now] = (await pull()).games
    assert.deepEqual([now.title, now.lastOpened, now.added], ['Root 2', '2026-12-05T10:00:00Z', g.added])
  })

  it('hides what is deleted, keeps it through edits, and brings it back', async () => {
    const g = game()
    const n = session(g)
    await push({ games: [g], sessions: [n] })
    await push({ games: [{ id: g.id, deleted: true }] })
    await push({ games: [{ id: g.id, title: 'Edited offline' }], turns: [turn(n)] })
    let all = await pull()
    assert.deepEqual([all.games[0].deleted, all.games[0].title, all.turns.length], [true, 'Edited offline', 1])
    await push({ games: [{ id: g.id, deleted: false }] })
    all = await pull()
    assert.deepEqual([all.games[0].deleted, all.sessions.length], [false, 1])
  })

  it('keeps one session open per game: the one started last', async () => {
    const [g, other] = [game(), game()]
    const [late, early, elsewhere] = [session(g, { started: '2026-12-02T19:00:00Z' }), session(g), session(other)]
    await push({ games: [g, other], sessions: [late, elsewhere] })
    await push({ sessions: [early] })
    let ended = Object.fromEntries((await pull()).sessions.map((x: any) => [x.id, x.ended]))
    assert.deepEqual(ended, { [late.id]: null, [early.id]: late.started, [elsewhere.id]: null })
    // Resuming the earlier one ends the other in the same request.
    await push({ sessions: [{ id: early.id, ended: null }, { id: late.id, ended: '2026-12-02T21:00:00Z' }] })
    ended = Object.fromEntries((await pull()).sessions.map((x: any) => [x.id, x.ended]))
    assert.deepEqual([ended[early.id], ended[late.id]], [null, '2026-12-02T21:00:00Z'])
  })

  it('refuses a bad item by name and saves the others', async () => {
    const g = game()
    const orphan = turn({ id: randomUUID() })
    const { rejected } = await push({
      games: [g, game({ title: 3 }), game({ books: [] }), { id: randomUUID(), title: 'x' }, { title: 'no id' }, game({ books: [book('nope')] }), null],
      turns: [orphan],
    })
    assert.deepEqual(rejected.map((r) => r.reason), ['invalid', 'invalid', 'invalid', 'invalid', 'invalid', 'invalid', 'unknown_parent'])
    assert.equal(rejected.at(-1)!.id, orphan.id)
    assert.deepEqual((await pull()).games.map((x: any) => x.id), [g.id])
    assert.equal((await s.call('POST', '/v1/library/changes', { games: {} }, me.token)).status, 400)
    assert.equal((await s.call('GET', '/v1/library/changes?since=-1', undefined, me.token)).status, 400)
  })

  it("saves text Postgres can't hold, minus the characters it refuses", async () => {
    const g = game({ title: 'a\0b\ud800' })
    const n = session(g)
    const t = turn(n, { rawText: 'x\0', answer: { verdict: 'y\0\udc00', 'k\0': ['\0'] } })
    assert.deepEqual((await push({ games: [g], sessions: [n], turns: [t] })).rejected, [])
    const all = await pull()
    assert.equal(all.games[0].title, 'ab\ufffd')
    assert.deepEqual(all.turns[0].answer, { verdict: 'y\ufffd', k: [''] })
  })

  it('never shows or changes another account, even with the same ids', async () => {
    const friend = await s.join('friend@example.com')
    // Not a new account's: that one gets the starter game (starter.test.ts).
    await s.call('GET', '/v1/library/changes?games=1', undefined, friend.token)
    const g = game()
    const n = session(g)
    const t = turn(n)
    await push({ games: [g], sessions: [n], turns: [t] })
    assert.deepEqual(await pull(0, friend), { games: [], sessions: [], turns: [], revision: 0, more: false })
    // Knowing the ids doesn't help: a patch is a new, incomplete item, and nothing hangs off someone else's game.
    const r = await push({ games: [{ id: g.id, deleted: true }], sessions: [session(g)], turns: [turn(n)] }, friend)
    assert.deepEqual(r.rejected.map((x) => x.reason), ['invalid', 'unknown_parent', 'unknown_parent'])
    await push({ games: [{ ...g, title: 'Mine' }] }, friend)
    assert.equal((await pull()).games[0].title, 'Root')
    assert.equal((await pull(0, friend)).games[0].title, 'Mine')
    await s.call('DELETE', '/v1/account', undefined, friend.token)
    assert.equal((await pull()).turns.length, 1)
  })

  it('pages a big library without losing or repeating anything', async () => {
    const g = game()
    const n = session(g)
    await push({ games: [g], sessions: [n] })
    const turns = Array.from({ length: 700 }, () => turn(n))
    for (let i = 0; i < turns.length; i += 350) await push({ turns: turns.slice(i, i + 350) })
    // Incompressible, so its size counts: about 6 MB in 40 answers.
    const big = Array.from({ length: 40 }, () => turn(n, { rawText: Array.from({ length: 4000 }, () => randomUUID()).join('') }))
    for (let i = 0; i < big.length; i += 20) await push({ turns: big.slice(i, i + 20) })
    const seen: string[] = []
    let since = 0
    let pages = 0
    for (;;) {
      const p = await pull(since)
      seen.push(...p.turns.map((t: any) => t.id))
      assert.ok(p.revision > since)
      since = p.revision
      pages++
      if (!p.more) break
    }
    assert.ok(pages >= 3, `${pages} pages`)
    assert.deepEqual(seen, [...turns, ...big].map((t) => t.id))
  })

  it('gives every change its own revision when devices send at the same time', async () => {
    const games = Array.from({ length: 12 }, () => game())
    await Promise.all(games.map((g) => push({ games: [g] })))
    const all = await pull()
    assert.equal(all.revision, 12)
    assert.deepEqual(all.games.map((g: any) => g.id).sort(), games.map((g) => g.id).sort())
  })
})
