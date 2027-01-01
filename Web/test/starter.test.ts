import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { STARTER_GAME as THE_SERVERS } from '../../Server/src/starter.ts'
import { STARTER_GAME } from '../app/starter.ts'
import { OWNER, postgres, save, startApi, startWeb } from './support/api.ts'
import { answerOf, type Model, PLANTS, startModel } from './support/model.ts'
import { Visitor } from './support/visitor.ts'

const page = `/games/${STARTER_GAME}`
const change = `${page}/change`

it('knows Chess by the same id as the server', () => assert.equal(STARTER_GAME, THE_SERVERS))

describe('the starter game', { skip: !postgres && 'no Postgres here' }, () => {
  let api: Awaited<ReturnType<typeof startApi>>
  let web: Awaited<ReturnType<typeof startWeb>>
  let model: Model
  let v: Visitor
  let token: string
  before(async () => {
    model = await startModel()
    api = await startApi(model)
    web = await startWeb(api)
    v = await new Visitor(() => web.base).signIn(api, OWNER)
    token = (await api.signIn(OWNER)).token
  })
  after(async () => {
    await web.stop()
    await api.stop()
    model.stop()
    await postgres!.stop()
  })
  /** What the page gives the reader in the browser to ask as it opens. */
  const asks = (html: string) => /"ask":("[^"]*"|null)/.exec(html.replaceAll('&quot;', '"'))?.[1]

  it('is there from the start, next to a place for their own', async () => {
    const home = (await v.go('/')).html
    assert.match(home, /<strong>Chess<\/strong>/)
    assert.match(home, /On the house/)
    assert.match(home, /Add Your First Game/)
    assert.doesNotMatch(home, /No Games Yet/)
    assert.match(home, /Try it on chess[\s\S]*Can I castle out of check/)
  })

  it('is in French for someone who reads French', async () => {
    const paul = 'paul@example.com'
    await api.join(paul)
    const fr = await new Visitor(() => web.base, 'fr-FR,fr;q=0.9,en;q=0.5').signIn(api, paul)
    const home = (await fr.go('/')).html
    assert.match(home, /<strong>Échecs<\/strong>/)
    assert.match(home, /Offert par la maison/)
    assert.match((await fr.go(page)).html, /Lance le débat/)
  })

  it('asks a question at a tap: a session starts, and the next one stays in it', async () => {
    const before = (await v.go(page)).html
    for (const q of ['Can I castle out of check?', 'Is stalemate a win?', 'What is en passant?']) assert.ok(before.includes(q), q)
    const first = (await v.go(change, { do: 'ask', question: '1' })).to!
    assert.match(first, new RegExp(`^${page}/sessions/[0-9a-f-]+\\?ask=1$`))
    assert.equal(asks((await v.go(first)).html), '"Is stalemate a win?"')
    const session = first.split('?')[0]!
    assert.equal(asks((await v.go(session)).html), 'null', 'only as asked')
    assert.equal(asks((await v.go(`${session}?ask=9`)).html), 'null')
    assert.equal((await v.go(change, { do: 'ask', question: '0' })).to, `${session}?ask=0`)
    assert.equal((await v.go(change, { do: 'ask', question: '7' })).to, page)
  })

  it('no longer suggests what was asked', async () => {
    const { games, sessions } = (await api.call('GET', '/v1/library/changes?since=0', undefined, token)).body
    const chess = games.find((g: { id: string }) => g.id === STARTER_GAME)
    const id = '7f3a0000-0000-4000-8000-000000000001'
    await save(api, token, { turns: [{ id, session: sessions[0].id, asked: new Date().toISOString(), question: 'Is stalemate a win?', answer: answerOf(PLANTS), rawText: '{}', books: [chess.books[0].id], rating: null }] })
    const form = /<form[^>]*class="to-try"[\s\S]*?<\/form>/.exec((await v.go(page)).html)![0]
    assert.doesNotMatch(form, /stalemate/)
    assert.match(form, /en passant/)
  })

  it('makes room once they have a game of their own, and stays away once deleted', async () => {
    const now = new Date().toISOString()
    const { games } = (await api.call('GET', '/v1/library/changes?since=0', undefined, token)).body
    const mine = { ...games[0].books[0], title: 'Core rules' }
    await save(api, token, { games: [{ id: '7f3a0000-0000-4000-8000-000000000002', title: 'Power Plant Rush', added: now, lastOpened: now, books: [mine] }] })
    const home = (await v.go('/')).html
    assert.match(home, /<strong>Chess<\/strong>/)
    assert.doesNotMatch(home, /Add Your First Game|Try it on chess/)
    await v.go(change, { do: 'delete' })
    await v.go('/')
    assert.doesNotMatch((await v.go('/')).html, /<strong>Chess<\/strong>/)
  })
})
