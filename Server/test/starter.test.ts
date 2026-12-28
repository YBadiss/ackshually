import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { RulebookCache } from '../../Engine/src/answer/provider.ts'
import { outcomeKind, outcomeMatch, QuoteMatcher } from '../../Engine/src/match/quoteMatcher.ts'
import { detectLanguage } from '../src/language.ts'
import { STARTER_BOOKS, STARTER_GAME, starterGame, starterPDF } from '../src/starter.ts'
import { AccountServer, OWNER, type SignedIn } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const db = await testPostgres()
const [en, fr] = STARTER_BOOKS as [(typeof STARTER_BOOKS)[0], (typeof STARTER_BOOKS)[0]]

describe('the starter rulebook', () => {
  it('has the bytes accounts know it by', () => {
    // These never change: a new edition is a new file (src/starter.ts).
    assert.deepEqual([en.id, fr.id], ['0399830c15c0fa11343e552539af2affd8876cfa6950d2aa365ba85852c3c988', 'aad2d37dd9889bb25d4e90d05d95542c41c697be21524dd433d46e27ee88c75d'])
  })

  it('can be quoted: its text says what the suggested questions ask, on the right page', async () => {
    const quotes: [string, number, string][] = [
      [en.id, 5, 'The king is not in check. You can’t castle to get out of check.'],
      [en.id, 6, 'The game ends at once in a draw. Stalemate is not a win, even with a queen more than the other side.'],
      [en.id, 4, 'When an enemy pawn moves two squares and lands right beside your pawn, your pawn may capture it as if it had moved only one.'],
      [fr.id, 5, 'Le roi n’est pas en échec. On ne peut pas roquer pour sortir d’un échec.'],
      [fr.id, 6, 'Le pat n’est pas une victoire, même avec une dame de plus que l’adversaire.'],
      [fr.id, 4, 'C’est possible uniquement au coup suivant : attendez un tour, et l’occasion est passée.'],
    ]
    const cache = new RulebookCache(2)
    for (const [id, page, quote] of quotes) {
      const m = new QuoteMatcher((await cache.get(starterPDF(id)!)).pages).match(quote, page)
      assert.deepEqual([m.kind, outcomeMatch(m)?.page, outcomeKind(m)], ['matched', page, 'continuous'], quote)
    }
    for (const b of STARTER_BOOKS) {
      const { pageTexts } = await cache.get(starterPDF(b.id)!)
      assert.equal(detectLanguage(pageTexts), b.language)
      assert.equal(pageTexts.length, 8)
    }
  })

  it('comes in the language of the person', () => {
    assert.deepEqual([starterGame('fr-FR,fr;q=0.9,en;q=0.8').title, starterGame('fr-CA').books[0]!.language], ['Échecs', 'fr'])
    for (const l of [undefined, '*', 'de-DE,en;q=0.5,fr;q=0.4', 'en-GB']) assert.equal(starterGame(l).title, 'Chess')
  })
})

describe('the starter game', { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  let dir: string
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'acks-starter-'))
    s = await new AccountServer(await db!.create(), { RULEBOOK_DIR: dir, INDEX_BOOKS: '0' }).start()
  })
  afterEach(async () => {
    await s.stop()
    rmSync(dir, { recursive: true, force: true })
  })
  after(() => db!.stop())

  const pull = async (who: SignedIn, query = 'since=0') => (await s.call('GET', `/v1/library/changes?${query}`, undefined, who.token)).body
  const push = (who: SignedIn, changes: object) => s.call('POST', '/v1/library/changes', changes, who.token)
  const own = () => ({ id: randomUUID(), title: 'Root', added: '2026-12-01T10:00:00Z', lastOpened: '2026-12-01T10:00:00Z', books: [{ id: 'a'.repeat(64), title: 'Law', role: 'core', language: 'en', ticked: true }] })

  it('is in a new account, once, and can be read there', async () => {
    const ann = await s.join('ann@example.com')
    const first = await pull(ann)
    assert.deepEqual(first.games.map((g: { id: string; title: string }) => [g.id, g.title]), [[STARTER_GAME, 'Chess']])
    assert.deepEqual(first.games[0].books, STARTER_BOOKS)
    assert.deepEqual([first.revision, first.more], [1, false])
    assert.deepEqual((await pull(ann, 'since=1')).games, [])

    const pdf = await fetch(`${s.base}/v1/rulebooks/${fr.id}/pdf`, { headers: { authorization: `Bearer ${ann.token}` } })
    assert.deepEqual(new Uint8Array(await pdf.arrayBuffer()), starterPDF(fr.id))
    assert.equal((await s.call('GET', `/v1/rulebooks/${en.id}`, undefined, ann.token)).body.language, 'en')
  })

  it('stays deleted', async () => {
    const ann = await s.join('ann@example.com')
    await pull(ann)
    await push(ann, { games: [{ id: STARTER_GAME, deleted: true }] })
    assert.deepEqual((await pull(ann)).games.map((g: { deleted: boolean }) => g.deleted), [true])
  })

  it('goes to an account from before without games, and not to one that has some', async () => {
    const [ann, bob, cy] = [await s.join('ann@example.com'), await s.join('bob@example.com'), await s.join('cy@example.com')]
    // As they were before: with changes already read, and a game of Bob's; Cy deleted theirs.
    const [bobs, cys] = [own(), own()]
    await push(bob, { games: [bobs] })
    await push(cy, { games: [cys] })
    await push(cy, { games: [{ id: cys.id, deleted: true }] })
    assert.deepEqual((await pull(ann, 'since=0')).games.length, 1)
    assert.deepEqual((await pull(bob)).games.map((g: { id: string }) => g.id), [bobs.id])
    assert.deepEqual((await pull(cy, 'since=2')).games.map((g: { id: string }) => g.id), [STARTER_GAME])
    // And Bob doesn't get it later.
    await push(bob, { games: [{ id: bobs.id, deleted: true }] })
    assert.equal((await pull(bob)).games.length, 1)
  })

  it("isn't added to the games a phone brings to a new account", async () => {
    const ann = await s.join('ann@example.com')
    assert.deepEqual((await pull(ann, 'since=0&games=3')).games, [])
    assert.deepEqual((await pull(ann)).games, [])
  })

  it('is given once when two devices ask together', async () => {
    const ann = await s.join('ann@example.com')
    const both = await Promise.all([pull(ann), pull(ann), pull(ann)])
    assert.deepEqual(both.map((p) => [p.games.length, p.revision]), [[1, 1], [1, 1], [1, 1]])
  })

  it("isn't a game of their own for the admins, but its questions count", async () => {
    const [ann, owner] = [await s.join('ann@example.com'), await s.signIn(OWNER)]
    const at = new Date(s.clock).toISOString()
    const { games } = await pull(ann)
    const session = randomUUID()
    await push(ann, {
      sessions: [{ id: session, game: STARTER_GAME, started: at, books: [games[0].books[0]] }],
      turns: [{ id: randomUUID(), session, asked: at, question: 'Q', answer: { confidence: 'stated' }, rawText: '{}', books: [en.id] }],
    })
    const read = async () => (await s.call('GET', '/v1/admin/insights', undefined, owner.token)).body
    let r = await read()
    assert.deepEqual([r.start.added, r.start.asked, r.questions], [0, 1, 1])
    assert.deepEqual(r.games, [{ title: 'Chess', questions: 1, people: 1 }])
    await push(ann, { games: [own()] })
    r = await read()
    assert.equal(r.start.added, 1)
  })
})
