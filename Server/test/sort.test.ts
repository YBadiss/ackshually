import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { clip, readSuggestions } from '../src/sort.ts'
import { AccountServer, OWNER } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const id = createHash('sha256').update(fixture).digest('hex')
const db = await testPostgres()
after(() => db?.stop())

it('cleans the first pages’ words', () => {
  assert.equal(clip('  Set\u0000up\n\n the \uFFFDboard\t.'), 'Setup the board .')
  assert.equal(clip('a'.repeat(5000)).length, 1500)
})

it('reads the suggestions, and leaves out what it can’t use', () => {
  const file = (n: string) => ({ id: n, name: n, pageCount: 1, text: '' })
  const entry = (index: number, o: object) => ({ index, existing_game_id: '', game_name: '', role: 'core', title: '', reason: '', not_a_rulebook: false, ...o })
  const value = { files: [entry(1, { existing_game_id: 'game-1', role: 'add_on', title: ' Night ' }), entry(1, { game_name: 'Again' }), entry(2, { existing_game_id: 'game-9', game_name: 'Azul' }), entry(3, {}), entry(7, { game_name: 'Nobody' })] }
  const got = readSuggestions(value, ['a', 'b', 'c'].map(file), [{ id: 'uuid', title: 'Rush', books: [] }])
  assert.deepEqual(got.map((s) => [s.id, s.game, s.name, s.role, s.title]), [['a', 'uuid', 'Rush', 'add_on', 'Night'], ['b', null, 'Azul', 'core', 'Azul']])
  assert.deepEqual(readSuggestions('no', [], []), [])
})

describe('sorting new books', { skip: !db && 'no Postgres here' }, () => {
  let server: AccountServer
  let token: string
  let status = 200
  const asked: { model: string; messages: { content: string }[] }[] = []
  const dir = mkdtempSync(join(tmpdir(), 'ackshually-sort-'))
  const model = http.createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    asked.push(JSON.parse(body))
    const files = [{ index: 1, existing_game_id: 'game-1', game_name: '', role: 'add_on', title: 'Night Shift', reason: 'same game', not_a_rulebook: false }]
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ files }) }], usage: { input_tokens: 900, output_tokens: 60 } }))
  })
  const games = [{ id: 'g1', title: 'Power Plant Rush', books: ['Core rules'] }]
  before(async () => {
    await new Promise<void>((r) => model.listen(0, '127.0.0.1', r))
    server = await new AccountServer(await db!.create(), { RULEBOOK_DIR: dir, INDEX_BOOKS: '0', ANTHROPIC_BASE_URL: `http://127.0.0.1:${(model.address() as AddressInfo).port}` }).start()
    token = (await server.signIn(OWNER)).token
    const r = await fetch(`${server.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body: fixture })
    assert.equal(r.status, 200)
  })
  after(async () => {
    await server.stop()
    model.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const sort = (body: object, who = token) => server.call('POST', '/v1/rulebooks/sort', body, who)

  it('sends the names and first words, and counts the cost to the person', async () => {
    const r = await sort({ books: [{ id, name: 'night.pdf' }], games, game: 'g1' })
    assert.equal(r.status, 200)
    assert.deepEqual([r.body.suggestions[0].game, r.body.suggestions[0].title], ['g1', 'Night Shift'])
    assert.equal(r.body.languages[id], 'en')
    const { model: name, messages } = asked[0]!
    assert.equal(name, 'claude-haiku-5-5')
    assert.match(messages[0]!.content, /name: night\.pdf\npages: \d+\nfirst pages: \w/)
    assert.match(messages[0]!.content, /prefer it unless/)
  })

  it('refuses what isn’t theirs, a bad request, and says when there’s no suggestion', async () => {
    const other = (await server.join('ann@example.com')).token
    assert.equal((await sort({ books: [{ id, name: 'x' }], games: [] }, other)).status, 404)
    assert.equal((await sort({ books: [], games: [] })).status, 400)
    status = 400
    assert.equal((await sort({ books: [{ id, name: 'x' }], games: [] })).body.error.code, 'no_suggestion')
  })
})
