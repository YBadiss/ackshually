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
  /** Asks, and waits until it is saved: its id. */
  const ask = async (question: string, more: object = {}): Promise<string> => {
    const id = randomUUID()
    const r = await v.json(`${page}/ask`, { id, question, aloud: false, follows: null, ...more })
    assert.equal(r.status, 200)
    assert.equal(r.body.at(-1).type, 'completed')
    await v.json(`${page}/answers/${id}/rating`, { rating: null })
    return id
  }
  const turn = async (id: string) => (await library()).turns.find((t: { id: string }) => t.id === id)
  const ids = (books: { id: string }[]) => books.map((b) => b.id)
  /** What the page starts with. */
  const starts = (html: string) => /"first":(null|\{"id":"([^"]+)")/.exec(html.replaceAll('&quot;', '"'))?.[2] ?? null
  const live = async () => (await sessions()).filter((s: { deleted: boolean }) => !s.deleted)
  const back = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
  const saved = async (hours: number, books = [core], more: object = {}) => {
    const [session, id] = [randomUUID(), randomUUID()]
    await save(api, token, {
      sessions: [{ id: session, game, started: back(hours), ended: back(hours), language: 'en', books: [book(core, 'Core rules', 'core'), book(expansion, 'Night Shift', 'add_on')].filter((b) => books.includes(b.id)) }],
      turns: [{ id, session, asked: back(hours), question: 'Before?', answer: answerOf(PLANTS), rawText: '{}', books, rating: null, ...more }],
    })
    return { session, id }
  }

  it('shows the games, and opens one on the screen to ask', async () => {
    const home = await v.go('/')
    assert.match(home.html, /Power Plant Rush/)
    assert.match(home.html, new RegExp(`/books/${core}/pages/0`))
    const g = (await v.go(page)).html
    assert.match(g, /What are we arguing about\?/)
    assert.match(g, /Base game only/)
    for (const to of ['questions', 'settings']) assert.match(g, new RegExp(`href="${page}/${to}"`))
    assert.equal((await v.go(`/games/${randomUUID()}`)).to, '/')
    assert.equal((await live()).length, 0, 'opening it saves nothing')
  })

  it('continues the conversation of the answer on screen; without one, starts another', async () => {
    const first = await ask('Can I own a fourth plant?')
    const second = await ask('And with a fourth plant card?', { follows: first })
    assert.ok(model.asked.at(-1)!.messages > model.asked.at(-2)!.messages, 'it has what came before')
    assert.equal((await turn(second)).session, (await turn(first)).session)
    const third = await ask('Can I own a fourth plant?')
    assert.notEqual((await turn(third)).session, (await turn(first)).session)
    assert.equal(model.asked.at(-1)!.messages, model.asked.at(-3)!.messages)
    // From an answer in the middle: what came before it, not after.
    const fourth = await ask('And with a fourth plant card?', { follows: first })
    assert.equal(model.asked.at(-1)!.messages, model.asked.at(-3)!.messages)
    assert.equal((await turn(fourth)).session, (await turn(first)).session)
  })

  it('an answer from yesterday still on screen is followed, and its conversation is open again', async () => {
    const { session, id } = await saved(30)
    const next = await ask('And with a fourth plant card?', { follows: id })
    assert.equal((await turn(next)).session, session)
    assert.equal((await live()).find((s: { id: string }) => s.id === session).ended, null)
  })

  it('other books start another conversation, and the old answer keeps its own', async () => {
    const first = await ask('Can I own a fourth plant?')
    await change({ do: 'add-on', book: expansion, on: '1' })
    assert.match((await v.go(page)).html, /With Night Shift/)
    const second = await ask('And with a fourth plant card?', { follows: first })
    const [a, b] = [await turn(first), await turn(second)]
    assert.notEqual(a.session, b.session)
    assert.deepEqual([a.books, b.books], [[core], [core, expansion]])
    assert.deepEqual(ids((await live()).find((s: { id: string }) => s.id === b.session).books), [core, expansion])
    assert.deepEqual(ids((await v.json(`${page}/answers/${first}`)).body.books), [core])
  })

  it('saves nothing until there is an answer', async () => {
    model.fail = 529
    const r = await v.json(`${page}/ask`, { id: randomUUID(), question: 'Can I own a fourth plant?', aloud: false, follows: null })
    model.fail = 0
    assert.equal(r.status, 529)
    assert.match(r.body.error, /got lost/)
    assert.deepEqual(await live(), [])
  })

  it('opens on the last answer for 4 hours, if the same books are in play', async () => {
    await saved(5)
    assert.equal(starts((await v.go(page)).html), null, 'too long ago')
    const { id } = await saved(3.9)
    assert.equal(starts((await v.go(page)).html), id)
    await change({ do: 'add-on', book: expansion, on: '1' })
    assert.equal(starts((await v.go(page)).html), null, 'other books')
    assert.equal(starts((await v.go(`${page}?answer=${id}`)).html), id, 'asked for')
  })

  it('takes old addresses to the answer', async () => {
    const { session, id } = await saved(50)
    const other = randomUUID()
    await save(api, token, { turns: [{ id: other, session, asked: back(49), question: 'Last?', answer: answerOf(PLANTS), rawText: '{}', books: [core], rating: null }] })
    const old = `${page}/sessions/${session}`
    assert.equal((await v.go(old)).to, `${page}?answer=${other}`)
    assert.equal((await v.go(`${old}?night`)).to, `${page}?answer=${other}`)
    assert.equal((await v.go(`${old}?answer=${id}`)).to, `${page}?answer=${id}`)
    assert.equal((await v.go(`${page}/sessions/${randomUUID()}`)).to, page)
  })

  it('lists every question of the game, the good ones on top', async () => {
    const good = await saved(60, [core], { question: 'Good?', rating: true, answer: { ...answerOf(PLANTS), restated_question: 'Good?' } })
    const late = await saved(1, [core], { question: 'Late?', answer: { ...answerOf(PLANTS), restated_question: 'Late?' } })
    const early = await saved(80, [core, expansion], { question: 'Early?', answer: { ...answerOf(PLANTS), restated_question: 'Early?' } })
    const { html } = await v.go(`${page}/questions`)
    assert.deepEqual([...html.matchAll(/\?answer=([0-9a-f-]+)/g)].map((m) => m[1]), [good.id, late.id, early.id])
    assert.match(html, /Good Answers/)
  })

  it('changes what is played with at once', async () => {
    const settings = `${page}/settings`
    assert.match((await v.go(settings)).html, /role="switch" aria-checked="false"/)
    assert.equal((await change({ do: 'add-on', book: expansion, on: '1' })).to, settings)
    assert.match((await v.go(settings)).html, /role="switch" aria-checked="true"/)
    await change({ do: 'add-on', book: expansion, on: '' })
    assert.equal((await theGame()).books[1].ticked, false)
    await change({ do: 'edit-book', book: expansion, title: 'Règles', role: 'core', language: 'fr' })
    await change({ do: 'language', language: 'fr' })
    assert.equal((await theGame()).playLanguage, 'fr')
    assert.deepEqual((await turn(await ask('Can I own a fourth plant?'))).books, [expansion])
    await change({ do: 'language', language: 'de' })
    assert.equal((await theGame()).playLanguage, 'fr', 'no such rulebook')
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
    const id = randomUUID()
    const asked = await v.json(`${page}/ask`, { id, question: 'Can I own a fourth plant?', aloud: false, follows: null })
    assert.equal(asked.status, 200)
    assert.deepEqual([asked.body[0].type, ids(asked.body[0].books), asked.body[0].books[0].sizes.length], ['books', [core], 4], 'the books come first')
    const live = asked.body.find((e: { type: string }) => e.type === 'highlight').outcome.match
    assert.equal((await v.json(`${page}/answers/${id}/rating`, { rating: true })).status, 200)
    const { answer, books, rating } = (await v.json(`${page}/answers/${id}`)).body
    assert.deepEqual([answer.verdict, answer.spoken, answer.assumptions, rating, ids(books)], [PLANTS.verdict, `Right. ${PLANTS.verdict}`, PLANTS.assumptions, true, [core]])
    assert.deepEqual(answer.steps[0].quotes, [{ page: 2, rects: live.rects, note: null }])
    assert.equal((await v.json(`${page}/answers/${randomUUID()}`)).status, 202, 'not there yet')
  })

  it('asks with photos, which stay with their question', async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
    const id = await ask('Can I own a fourth plant?', { photos: [jpeg.toString('base64')] })
    assert.equal(model.asked.at(-1)!.photos, 1)
    const [photo] = (await v.json(`${page}/answers/${id}`)).body.answer.photos
    assert.equal(photo, createHash('sha256').update(jpeg).digest('hex'))
    const r = await v.go(`/photos/${photo}`)
    assert.deepEqual([r.status, r.headers.get('content-type')], [200, 'image/jpeg'])
    await ask('And with a fourth plant card?', { follows: id })
    assert.equal(model.asked.at(-1)!.photos, 1, 'the follow-up still has it')
    await api.join('bob@example.com')
    assert.equal((await (await new Visitor(() => web.base).signIn(api, 'bob@example.com')).go(`/photos/${photo}`)).status, 404)
  })

  const say = (url: string, body: BodyInit, type: string) =>
    fetch(web.base + url, { method: 'POST', body, headers: { 'content-type': type, origin: web.base, cookie: [...v.cookies].map(([k, x]) => `${k}=${x}`).join('; ') } })

  it('writes down what was said, and says a line', async () => {
    google.hears = 'Can I own a fourth plant?'
    const heard = await say(`${page}/hear`, Buffer.alloc(900, 1), 'audio/webm;codecs=opus')
    assert.deepEqual([heard.status, await heard.json()], [200, { text: google.hears }])
    assert.equal(heard.headers.get('cache-control'), 'no-store')
    const { type, bytes, language, words } = google.heard.at(-1)!
    assert.deepEqual([type, bytes, language, words[0]], ['audio/webm', 900, 'en-US', 'Power Plant Rush'])
    const voice = await say('/say', JSON.stringify({ text: 'Three at most.' }), 'application/json')
    assert.equal(voice.status, 200)
    assert.match(voice.headers.get('content-type')!, /^audio\//)
    assert.ok((await voice.arrayBuffer()).byteLength > 1000)
    assert.equal(google.said.at(-1), 'Three at most.')
  })

  it('always asks for the short answer, and tells the server which were asked out loud', async () => {
    const use = () => api.store.db.prepare('SELECT use FROM requests ORDER BY id DESC LIMIT 1').get()!.use
    await ask('Can I own a fourth plant?', { aloud: true })
    assert.deepEqual([model.asked.at(-1)!.spoken, use()], [true, 'night'])
    await ask('Can I own a fourth plant?')
    assert.deepEqual([model.asked.at(-1)!.spoken, use()], [true, 'question'])
  })

  it('says why it heard nothing', async () => {
    const n = google.heard.length
    assert.equal((await say(`${page}/hear`, Buffer.alloc(1024 * 1024 + 1), 'audio/webm')).status, 413)
    assert.equal((await say(`${page}/hear`, 'hello', 'text/plain')).status, 400)
    assert.equal(google.heard.length, n, 'neither reached Google')
    google.fail = 503
    const down = await say(`${page}/hear`, Buffer.alloc(900), 'audio/mp4')
    google.fail = 0
    assert.ok(down.status >= 500 && ((await down.json()) as { error: string }).error.length > 10)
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
    assert.equal((await new Visitor(() => web.base).json(`${page}/ask`, { id: randomUUID(), question: 'Q' })).status, 401)
    assert.equal((await v.go('/pdfjs/../../package.json')).status, 404)
  })

  it('opens a game with its scripts as they are in production (`npm test`): minified', async () => {
    assert.equal(process.env.NODE_ENV, 'production')
    const r = await v.go(page)
    assert.equal(r.status, 200)
    // The files themselves have a fingerprint (`name.@abc.js`); the import map's other names don't.
    const scripts = new Set(r.html.match(/\/assets\/[^"'\\\s<>&]+\.@[\w-]+\.[jt]sx?\b/g))
    assert.ok([...scripts].some((x) => x.includes('game-screen')), 'the screen is on the page')
    for (const x of scripts) assert.equal((await v.go(x)).status, 200, x)
  })
})
