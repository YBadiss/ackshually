import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, it } from 'node:test'

import { OWNER, postgres, save, startApi, startWeb, upload } from './support/api.ts'
import { type Google, startGoogle } from './support/google.ts'
import { answerOf, type Model, PLANTS, startModel } from './support/model.ts'
import { Visitor } from './support/visitor.ts'

const fixture = new Uint8Array(readFileSync('../evals/fixtures/fake-rulebook.pdf'))
/** Another book with the same pages: other bytes, so another id. */
const second = new Uint8Array([...fixture, 10, 37, 10])

describe('games on the web', { skip: !postgres && 'no Postgres here' }, () => {
  let api: Awaited<ReturnType<typeof startApi>>
  let web: Awaited<ReturnType<typeof startWeb>>
  let model: Model
  let google: Google
  let token: string
  let core: string
  let expansion: string
  let v: Visitor
  const game = randomUUID()
  const page = `/games/${game}`
  const book = (id: string, title: string, role: 'core' | 'add_on', ticked = true, language: string | null = 'en') => ({ id, title, role, ticked, language })
  const change = (form: Record<string, string> | string[][]) => v.go(`${page}/change`, form)
  const library = async () => (await api.call('GET', '/v1/library/changes?since=0', undefined, token)).body
  const theGame = async () => (await library()).games.find((g: { id: string }) => g.id === game)
  const sessions = async () => (await library()).sessions.filter((s: { game: string }) => s.game === game)

  before(async () => {
    model = await startModel()
    google = await startGoogle()
    api = await startApi(model, undefined, google)
    web = await startWeb(api)
    token = (await api.signIn(OWNER)).token
    ;[core, expansion] = (await upload(api, token, [fixture, second])) as [string, string]
    v = await new Visitor(() => web.base).signIn(api, OWNER)
  })
  beforeEach(async () => {
    const now = new Date().toISOString()
    const others = await sessions().catch(() => [])
    await save(api, token, {
      games: [{ id: game, title: 'Power Plant Rush', added: now, lastOpened: now, playLanguage: null, deleted: false, books: [book(core, 'Core rules', 'core'), book(expansion, 'Night Shift', 'add_on', false)] }],
      sessions: others.map((s: { id: string }) => ({ id: s.id, deleted: true })),
    })
  })
  after(async () => {
    await web.stop()
    await api.stop()
    model.stop()
    google.stop()
    await postgres!.stop()
  })
  const begin = async (...ticked: string[]) => {
    const r = await change([['do', 'start'], ['language', 'en'], ...ticked.map((b) => ['book', b])])
    assert.match(r.to ?? '', new RegExp(`^${page}/sessions/`))
    return r.to!
  }

  it('shows the games, and a game with what can be played', async () => {
    const home = await v.go('/')
    assert.match(home.html, /Power Plant Rush/)
    assert.match(home.html, new RegExp(`/books/${core}/pages/0`))
    const g = (await v.go(page)).html
    assert.match(g, /Always included/)
    assert.match(g, new RegExp(`type="checkbox" name="book" value="${expansion}"`))
    assert.doesNotMatch(g, /checked/)
    assert.equal((await v.go(`/games/${randomUUID()}`)).to, '/')
  })

  it('starts a session with the ticked books, remembers them, and has one session at a time', async () => {
    const first = await begin(expansion)
    let [s] = await sessions()
    assert.deepEqual(s.books.map((b: { id: string }) => b.id), [core, expansion])
    assert.equal((await theGame()).books[1].ticked, true)
    assert.equal((await theGame()).playLanguage, 'en')
    assert.match((await v.go('/')).html, /Session in progress/)
    assert.match((await v.go(page)).html, /Start a New Session\?/)

    const next = await begin()
    assert.notEqual(next, first)
    const all = (await sessions()).filter((x: { deleted: boolean }) => !x.deleted)
    assert.equal(all.filter((x: { ended: string | null }) => !x.ended).length, 1)
    s = all.find((x: { ended: string | null }) => !x.ended)
    assert.deepEqual(s.books.map((b: { id: string }) => b.id), [core])

    await change({ do: 'resume', session: first.split('/').at(-1)! })
    const open = (await sessions()).filter((x: { ended: string | null; deleted: boolean }) => !x.ended && !x.deleted)
    assert.deepEqual(open.map((x: { id: string }) => x.id), [first.split('/').at(-1)])
    await change({ do: 'end' })
    assert.doesNotMatch((await v.go('/')).html, /Session in progress/)
  })

  it('renames, deletes and brings back', async () => {
    assert.equal((await change({ do: 'rename', title: ' Plants & Co ', from: 'home' })).to, '/')
    assert.equal((await theGame()).title, 'Plants & Co')
    const { to } = await change({ do: 'delete' })
    const home = await v.go(to!)
    assert.match(home.html, /Deleted Plants &amp; Co/)
    assert.equal((await v.go(page)).to, '/')
    await change({ do: 'restore' })
    assert.match((await v.go(page)).html, /Plants &amp; Co/)
  })

  it('edits and removes a book, but never the last core book', async () => {
    await change({ do: 'edit-book', book: core, title: 'The rules', role: 'add_on', language: 'fr' })
    await change({ do: 'edit-book', book: expansion, title: 'Night', role: 'add_on', language: 'multi' })
    let books = (await theGame()).books
    assert.deepEqual([books[0].title, books[0].role, books[0].language], ['The rules', 'core', 'fr'])
    await change({ do: 'remove-book', book: core })
    const { to } = await change({ do: 'remove-book', book: expansion })
    assert.equal((await theGame()).books.length, 1)
    assert.match((await v.go(to!)).html, /Removed Night/)
    await change({ do: 'restore-book' })
    books = (await theGame()).books
    assert.deepEqual(books.map((b: { id: string }) => b.id), [core, expansion])
  })

  it('asks, saves the answer, and finds its quotes again later', async () => {
    const s = await begin(expansion)
    const id = randomUUID()
    const asked = await v.json(`${s}/ask`, { id, question: 'Can I own a fourth plant?' })
    assert.equal(asked.status, 200)
    const live = asked.body.find((e: { type: string }) => e.type === 'highlight').outcome.match
    assert.equal(asked.body.at(-1).type, 'completed')
    assert.equal((await v.json(`${s}/answers/${id}/rating`, { rating: true })).status, 200)
    const kept = await v.json(`${s}/answers/${id}`)
    assert.equal(kept.body.verdict, PLANTS.verdict)
    assert.deepEqual(kept.body.steps[0].quotes, [{ page: 2, rects: live.rects, note: null }])
    assert.deepEqual(kept.body.assumptions, PLANTS.assumptions)
    assert.match((await v.go(page)).html, /Good Answers/)

    await v.json(`${s}/ask`, { id: randomUUID(), question: 'And with a fourth plant card?' })
    assert.ok(model.asked.at(-1)!.messages > model.asked.at(-2)!.messages, 'the follow-up continues the conversation')
    await change({ do: 'end' })
    const refused = await v.json(`${s}/ask`, { id: randomUUID(), question: 'More?' })
    assert.equal(refused.status, 409)
    assert.match(refused.body.error, /session is over/)
    assert.match((await v.go(s)).html, /Resume Session/)
  })

  it('asks with photos, which stay with their question', async () => {
    const s = await begin(expansion)
    const [id, jpeg] = [randomUUID(), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])]
    assert.equal((await v.json(`${s}/ask`, { id, question: 'Can I own a fourth plant?', photos: [jpeg.toString('base64')] })).status, 200)
    assert.equal(model.asked.at(-1)!.photos, 1)
    // The server saves it just after it has sent it; rating waits for that.
    await v.json(`${s}/answers/${id}/rating`, { rating: true })
    const [photo] = (await v.json(`${s}/answers/${id}`)).body.photos
    assert.equal(photo, createHash('sha256').update(jpeg).digest('hex'))
    const r = await v.go(`/photos/${photo}`)
    assert.deepEqual([r.status, r.headers.get('content-type')], [200, 'image/jpeg'])
    await v.json(`${s}/ask`, { id: randomUUID(), question: 'And with a fourth plant card?' })
    assert.equal(model.asked.at(-1)!.photos, 1, 'the follow-up still has it')
    await api.join('bob@example.com')
    assert.equal((await (await new Visitor(() => web.base).signIn(api, 'bob@example.com')).go(`/photos/${photo}`)).status, 404)
  })

  const say = (url: string, body: BodyInit, type: string) =>
    fetch(web.base + url, { method: 'POST', body, headers: { 'content-type': type, origin: web.base, cookie: [...v.cookies].map(([k, x]) => `${k}=${x}`).join('; ') } })

  it('Game Night: writes down what was said, answers it to be heard, and says it', async () => {
    assert.match((await v.go(page)).html, /name="night"/)
    const r = await change([['do', 'start'], ['language', 'en'], ['book', expansion], ['night', '1']])
    assert.match(r.to!, /\?night$/)
    const s = r.to!.split('?')[0]!
    assert.match((await v.go(page)).html, new RegExp(`${s}\\?night`))

    google.hears = 'Can I own a fourth plant?'
    const heard = await say(`${s}/hear`, Buffer.alloc(900, 1), 'audio/webm;codecs=opus')
    assert.deepEqual([heard.status, await heard.json()], [200, { text: google.hears }])
    assert.equal(heard.headers.get('cache-control'), 'no-store')
    const { type, bytes, language, words } = google.heard.at(-1)!
    assert.deepEqual([type, bytes, language, words[0]], ['audio/webm', 900, 'en-US', 'Power Plant Rush'])

    const asked = await v.json(`${s}/ask`, { id: randomUUID(), question: google.hears, spoken: true })
    assert.equal(model.asked.at(-1)!.spoken, true)
    assert.match(JSON.stringify(asked.body), /Right\. No, three plants at most\./)
    await v.json(`${s}/ask`, { id: randomUUID(), question: google.hears })
    assert.equal(model.asked.at(-1)!.spoken, false, 'not when it is typed')

    const voice = await say('/say', JSON.stringify({ text: 'Three at most.' }), 'application/json')
    assert.equal(voice.status, 200)
    assert.match(voice.headers.get('content-type')!, /^audio\//)
    assert.ok((await voice.arrayBuffer()).byteLength > 1000)
    assert.equal(google.said.at(-1), 'Three at most.')
  })

  it('Game Night: says why it heard nothing', async () => {
    const s = await begin()
    const n = google.heard.length
    assert.equal((await say(`${s}/hear`, Buffer.alloc(1024 * 1024 + 1), 'audio/webm')).status, 413)
    assert.equal((await say(`${s}/hear`, 'hello', 'text/plain')).status, 400)
    assert.equal(google.heard.length, n, 'neither reached Google')
    google.fail = 503
    const down = await say(`${s}/hear`, Buffer.alloc(900), 'audio/mp4')
    google.fail = 0
    assert.ok(down.status >= 500 && ((await down.json()) as { error: string }).error.length > 10)
    await change({ do: 'end' })
    assert.equal((await say(`${s}/hear`, Buffer.alloc(900), 'audio/mp4')).status, 409)
  })

  it('puts a quote on the right page when the books changed since', async () => {
    const s = await begin(expansion)
    const id = randomUUID()
    const answer = answerOf(PLANTS)
    await save(api, token, { turns: [{ id, session: s.split('/').at(-1), asked: new Date().toISOString(), question: 'Q', answer, rawText: '{}', books: [expansion] }] })
    assert.equal((await v.json(`${s}/answers/${id}`)).body.steps[0].quotes[0].page, 4 + 2)
  })

  it('says why there is no answer', async () => {
    const s = await begin()
    model.fail = 529
    const r = await v.json(`${s}/ask`, { id: randomUUID(), question: 'Can I own a fourth plant?' })
    model.fail = 0
    assert.equal(r.status, 529)
    assert.match(r.body.error, /got lost/)
  })

  it('gives rulebooks to who has them, in parts, and nothing to anyone else', async () => {
    assert.equal((await v.go(`/books/${core}/pages/1`)).headers.get('content-type'), 'image/jpeg')
    const part = await v.go(`/books/${core}/pdf`, undefined, { range: 'bytes=0-7' })
    assert.equal(part.status, 206)
    assert.match(part.html, /^%PDF-1/)
    await api.join('ann@example.com')
    const ann = await new Visitor(() => web.base).signIn(api, 'ann@example.com')
    for (const p of [`/books/${core}/pages/1`, `/books/${core}/pages/0`, `/books/${core}/pdf`]) assert.equal((await ann.go(p)).status, 404, p)
    assert.equal((await ann.go(page)).to, '/')
    assert.equal((await new Visitor(() => web.base).go(page)).to, '/sign-in')
    assert.equal((await new Visitor(() => web.base).json(`${page}/sessions/${randomUUID()}/ask`, { id: randomUUID(), question: 'Q' })).status, 401)
    assert.equal((await v.go('/pdfjs/../../package.json')).status, 404)
  })

  it('opens a session with its scripts as they are in production (`npm test`): minified', async () => {
    assert.equal(process.env.NODE_ENV, 'production')
    const r = await v.go(await begin())
    assert.equal(r.status, 200)
    // The files themselves have a fingerprint (`name.@abc.js`); the import map's other names don't.
    const scripts = new Set(r.html.match(/\/assets\/[^"'\\\s<>&]+\.@[\w-]+\.[jt]sx?\b/g))
    assert.ok([...scripts].some((x) => x.includes('rulebook-viewer')), 'the viewer is on the page')
    for (const x of scripts) assert.equal((await v.go(x)).status, 200, x)
  })
})
