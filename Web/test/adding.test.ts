import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'

import { STARTER_GAME } from '../app/starter.ts'
import { hasTool, OWNER, postgres, startApi, startWeb } from './support/api.ts'
import { type Model, startModel } from './support/model.ts'
import { type Search, startSearch } from './support/search.ts'
import { Visitor } from './support/visitor.ts'

const fixture = new Uint8Array(readFileSync('../evals/fixtures/fake-rulebook.pdf'))
const copy = (n: number) => new Uint8Array([...fixture, ...Array.from({ length: n }, () => 10)])

describe('adding rulebooks, and settings', { skip: !postgres && 'no Postgres here' }, () => {
  let api: Awaited<ReturnType<typeof startApi>>
  let web: Awaited<ReturnType<typeof startWeb>>
  let model: Model
  let search: Search
  let v: Visitor
  before(async () => {
    model = await startModel()
    search = await startSearch({ Garden: [{ title: 'gone', dead: true }, { title: 'Garden Party rules' }] }, hasTool)
    api = await startApi(model, search)
    web = await startWeb(api)
    v = await new Visitor(() => web.base).signIn(api, OWNER)
  })
  after(async () => {
    await web.stop()
    await api.stop()
    model.stop()
    search.stop()
    await postgres!.stop()
  })
  const cookie = () => [...v.cookies].map(([k, x]) => `${k}=${x}`).join('; ')
  const send = async (body: Uint8Array) => {
    const r = await fetch(`${web.base}/books`, { method: 'PUT', body: body as BodyInit, headers: { 'content-type': 'application/pdf', cookie: cookie() } })
    return { status: r.status, body: (await r.json()) as { id: string; language: string } }
  }
  const book = (id: string, title: string, role = 'core') => ({ id, title, role, language: 'en' })

  it('sends PDFs, sorts them, and puts them into games once', async () => {
    // Chess, which came with the account, is out of the way: nothing here but the way to add.
    await v.go('/')
    await v.go(`/games/${STARTER_GAME}/change`, { do: 'delete' })
    await v.go('/')
    const empty = (await v.go('/')).html
    assert.match(empty, /No Games Yet/)
    assert.match(empty, /Add a Game/)
    const [core, night, score] = await Promise.all([1, 2, 3].map((n) => send(copy(n)))) as [Awaited<ReturnType<typeof send>>, Awaited<ReturnType<typeof send>>, Awaited<ReturnType<typeof send>>]
    assert.deepEqual([core.status, core.body.language], [200, 'en'])
    const sorted = await v.json('/books/sort', { books: [{ id: core.body.id, name: 'rush-rules.pdf' }, { id: score.body.id, name: 'rush-score.pdf' }] })
    assert.deepEqual(sorted.body.suggestions.map((s: { name: string; notARulebook: boolean }) => [s.name, s.notARulebook]), [['Power Plant Rush', false], ['Power Plant Rush', true]])

    const game = randomUUID()
    const adding = { games: [{ id: game, title: 'Power Plant Rush', books: [book(core.body.id, 'Rules')] }], leftOut: [score.body.id] }
    assert.deepEqual((await v.json('/books/add', adding)).body, { to: `/games/${game}` })
    assert.deepEqual((await v.json('/books/add', adding)).body, { to: `/games/${game}` }, 'sent again: nothing changes')
    assert.match((await v.go(`/games/${game}`)).html, /What are we arguing about/)
    assert.equal((await v.go('/')).html.match(/class="cover"/g)?.length, 1)

    const more = await v.json('/books/sort', { books: [{ id: night.body.id, name: 'rush-night.pdf' }], from: game })
    assert.equal(more.body.suggestions[0].game, game)
    const added = await v.json('/books/add', { games: [{ id: game, title: null, books: [book(night.body.id, 'Night', 'add_on')] }], leftOut: [], from: game })
    assert.equal(added.body.to, `/games/${game}/settings`, 'back where it was added')
    assert.match((await v.go(added.body.to)).html, /aria-checked="true"[^>]*><strong>Night/)
    // Forgetting a book a game has does nothing.
    await v.json('/books/forget', { books: [core.body.id] })
    assert.equal((await v.go(`/books/${core.body.id}/pages/0`)).status, 200)
  })

  it('finds a game’s rulebook on the web, shows its first page, and adds it', async () => {
    const post = (path: string, body: object) => fetch(web.base + path, { method: 'POST', headers: { 'content-type': 'application/json', cookie: cookie(), 'accept-language': 'fr' }, body: JSON.stringify(body) })
    const lines = (await (await post('/books/find', { game: 'garden' })).text()).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(lines.map((l) => [l.type, l.title]), [['found', 'Garden Party rules'], ['done', undefined]])
    assert.match(search.asked[0]!, /^garden règles du jeu/)
    const { id } = lines[0]
    assert.equal((await v.go(`/books/found/${id}/1`)).status, 200)
    assert.equal((await v.go(`/books/found/${id}/2`)).status, 404)
    const kept = await post(`/books/found/${id}`, {})
    assert.equal(((await kept.json()) as { id: string }).id, id)
    const game = randomUUID()
    assert.equal((await v.json('/books/add', { games: [{ id: game, title: 'Garden', books: [book(id, 'Garden Party rules')] }], leftOut: [] })).body.to, `/games/${game}`)
    assert.match((await v.go(`/games/${game}/settings`)).html, /Garden Party rules/)
    assert.equal((await post('/books/find', { game: 'broken' })).status, 502)
    assert.equal((await post(`/books/found/${'0'.repeat(64)}`, {})).status, 404)
  })

  it('says when it isn’t a PDF, or can’t be added', async () => {
    assert.equal((await send(new TextEncoder().encode('hello'))).status, 422)
    assert.equal((await v.json('/books/add', { games: [], leftOut: [] })).status, 400)
    assert.equal((await v.json('/books/add', { games: [{ id: randomUUID(), title: null, books: [book('a'.repeat(64), 'x')] }], leftOut: [] })).status, 409)
  })

  it('keeps the colours chosen, and deletes the account when asked', async () => {
    assert.match((await v.go('/settings')).html, new RegExp(OWNER))
    assert.doesNotMatch((await v.go('/settings')).html, /data-theme/)
    await v.go('/settings/look', { look: 'dark' })
    assert.match((await v.go('/')).html, /<html lang="en" data-theme="dark"/)
    await v.go('/settings/look', { look: 'system' })
    assert.doesNotMatch((await v.go('/')).html, /data-theme/)

    const ann = 'ann@example.com'
    const owner = await api.signIn(OWNER)
    await api.call('POST', '/v1/admin/users', { email: ann }, owner.token)
    const a = await new Visitor(() => web.base).signIn(api, ann)
    assert.equal((await a.go('/settings/delete-account', {})).to, '/sign-in')
    assert.equal((await a.go('/')).to, '/sign-in')
    const { body } = await api.call('GET', '/v1/admin/users', undefined, owner.token)
    assert.ok(!JSON.stringify(body).includes(ann))
  })
})
