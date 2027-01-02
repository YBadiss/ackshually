import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { loadConfig } from '../src/config.ts'
import { checkURL, downloadPDF, isPublicAddress, Refused } from '../src/find/download.ts'
import type { Found, Inspector } from '../src/find/finder.ts'
import { allows, checkLink } from '../src/find/linkCheck.ts'
import { type Listed, listedRulebooks, nameWords, ourFile, OURS, parseList, picker } from '../src/find/picks.ts'
import { searchQuery } from '../src/find/search.ts'
import { foundTitle } from '../src/find/title.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'

// Finding rulebooks on the web, against a stand-in for Brave Search and a site on this machine (no key, no network).

const TOKEN = 'ack_test-token'
const OTHER = 'ack_other-token'
const fixture = readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf'))
const english = 'You may place the cards when it is your turn and then each player draws one of them. '.repeat(4)
const french = 'Vous pouvez poser les cartes dans votre main et chaque joueur pioche une carte avec les autres. '.repeat(4)
const pdf = (text: string) => Buffer.concat([fixture, Buffer.from(`\n%TEXT ${text}`)])
const anywhere = () => true

/** Reads the words `pdf` put at the end of the file. */
const inspector: Inspector = async (file, dir) => {
  const { writeFile } = await import('node:fs/promises')
  const text = readFileSync(file, 'latin1').split('%TEXT ')[1]
  if (text === undefined) return null
  await writeFile(join(dir, '0.jpg'), 'small')
  await writeFile(join(dir, '1.jpg'), 'big')
  return { pages: 4, texts: [text] }
}

describe('addresses', () => {
  it('only connects to public ones', () => {
    for (const a of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '172.20.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1', 'fd00::1', 'fe80::1', 'nope']) assert.equal(isPublicAddress(a), false, a)
    for (const a of ['93.184.216.34', '2606:2800:220:1::1']) assert.equal(isPublicAddress(a), true, a)
  })

  it('refuses anything but a plain web address', () => {
    for (const u of ['file:///etc/passwd', 'ftp://a.com/x.pdf', 'https://user:pw@a.com/x.pdf', 'http://127.0.0.1/x.pdf', 'http://[::1]/x.pdf', 'http://2130706433/x.pdf', 'http://localhost/x.pdf', 'http://db.internal/x.pdf', 'https://a.com:3002/x.pdf', 'https://www.scribd.com/x.pdf', 'nope']) {
      assert.throws(() => checkURL(u), Refused, u)
    }
    assert.equal(checkURL('https://a.com/x.pdf').hostname, 'a.com')
  })
})

it('searches for the name alone, whatever is typed', () => {
  assert.equal(searchQuery('Brass: Birmingham', 'en'), 'Brass Birmingham board game rules filetype:pdf')
  assert.equal(searchQuery('"Azul" site:evil.com -pdf', 'fr'), 'Azul site evil.com pdf règles du jeu filetype:pdf')
})

it('names a file from its title, its file name, or what was typed', () => {
  const t = (title: string, url: string, game: string) => foundTitle({ title, url }, game)
  assert.equal(t('Root Learn to Play - 1jour-1jeu.com', 'https://a.com/98.pdf', 'root'), 'Root Learn to Play')
  assert.equal(t('1 Within the charming valley of Everdell', 'https://a.com/everdell-rulebook.pdf', 'Everdell'), 'Everdell rulebook')
  assert.equal(t('Rulebook', 'https://a.com/03/14/fd-azul-rulebook_LOW_RES.pdf', 'Azul'), 'Azul rulebook')
  assert.equal(t('Rulebook', 'https://a.com/be16da4d22ba4dec4500e147.pdf', ' Azul '), 'Azul')
  assert.equal(t('Règle de jeu', 'https://a.com/regle.pdf', 'Azul'), 'Azul')
})

const book = (game: string, url: string, language = 'en', otherNames: string[] = []): Listed => ({ game, otherNames, language, source: 'publisher', url, pages: 4, bytes: null, notes: '', checked: '2027-01-01' })

describe('our list of rulebooks', () => {
  const pick = picker([
    book('Ticket to Ride', 'u1', 'en', ['Les Aventuriers du Rail']),
    book('Ticket to Ride', 'u2', 'fr', ['Les Aventuriers du Rail']),
    book('Ticket to Ride: Europe', 'u3', 'en', ["Les Aventuriers du Rail : Europe"]),
    book('Brass: Birmingham', 'u4'),
    book('Brass: Lancashire', 'u5'),
    book('Wingspan', '', 'en'),
    ...['A', 'B', 'C', 'D'].map((x) => book(`Star Wars: ${x}x`, x)),
  ])
  const urls = (typed: string, language = 'en') => [pick(typed, language).exact, ...pick(typed, language).results.map((r) => r.url)]

  it('knows a game by its name in either language, however it is typed', () => {
    for (const typed of ['Ticket to Ride', ' ticket  TO ride!', 'aventuriers du rail', 'Les Aventuriers du Rail']) assert.deepEqual(urls(typed), [true, 'u1'], typed)
    assert.deepEqual(urls('tickettoride', 'fr'), [true, 'u2'])
    assert.equal(pick('ticket to ride', 'fr').results[0]!.title, 'Les Aventuriers du Rail')
    assert.deepEqual(nameWords('Les Châteaux de Bourgogne'), ['chateaux', 'bourgogne'])
  })

  it('suggests the games a part of a name fits, and nothing when it fits many or the list has no link', () => {
    assert.deepEqual(urls('brass'), [false, 'u4', 'u5'])
    assert.deepEqual(urls('star wars'), [false])
    assert.deepEqual(urls('wingspan'), [false])
    assert.deepEqual(urls('ticket to ride 2015'), [false])
    assert.deepEqual(urls('the'), [false])
  })

  it('obeys robots.txt when it checks links', () => {
    const robots = 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /private/\nDisallow: /*.zip$\nAllow: /private/rules/\n'
    assert.equal(allows(robots, '/a.pdf'), true)
    assert.equal(allows(robots, '/private/a.pdf'), false)
    assert.equal(allows(robots, '/private/rules/a.pdf'), true)
    assert.equal(allows(robots, '/a.zip'), false)
    assert.equal(allows('', '/a.pdf'), true)
  })

  it('tells a link that works from a dead or changed one', async () => {
    const bytes = pdf(english)
    const answer = (status: number, body: Buffer | string, length?: number) => async () =>
      new Response(new Uint8Array(Buffer.from(body)), { status, headers: length ? { 'content-length': String(length) } : {} })
    const check = (f: () => Promise<Response>, size: number | null = 100) => checkLink({ ...book('Azul', 'https://a.com/a.pdf'), bytes: size }, f as typeof fetch)
    assert.equal(await check(answer(200, bytes, 100)), 'ok')
    assert.equal(await check(answer(200, bytes)), 'ok')
    assert.equal(await check(answer(200, bytes, 200)), 'changed')
    assert.equal(await check(answer(404, '')), 'dead')
    assert.equal(await check(answer(200, '<html>')), 'dead')
    assert.equal(await check(answer(403, '')), 'not checked')
    assert.equal(await check(async () => Promise.reject(new Error('reset'))), 'not checked')
  })

  it('ships with a list that reads well', () => {
    const list = listedRulebooks()
    const ours: Listed[] = []
    const seen = new Set<string>()
    const names = new Map<string, string>()
    for (const b of list) {
      const at = `${b.game} (${b.language})`
      assert.ok(b.game && ['en', 'fr'].includes(b.language), at)
      assert.match(b.checked, /^20\d\d-\d\d-\d\d$/, at)
      if (b.url) {
        if (b.source === 'ours') ours.push(b)
        else assert.doesNotThrow(() => checkURL(b.url, undefined, true), at)
        assert.ok(b.pages && b.pages > 0, at)
        assert.match(b.source, /^(publisher|ours$)/, at)
        assert.ok(!seen.has(`${at} ${b.url}`), `twice: ${at}`)
        seen.add(`${at} ${b.url}`)
      }
      for (const n of [b.game, ...b.otherNames]) {
        const key = nameWords(n).join('')
        assert.ok(!names.has(key) || names.get(key) === b.game, `"${n}" is both ${names.get(key)} and ${b.game}`)
        names.set(key, b.game)
      }
    }
    // Each book we wrote is there, as the list says, and is on the list. One may serve several games (French Tarot, for 3, 4 or 5).
    for (const b of ours) assert.equal(readFileSync(ourFile(b.url)!).length, b.bytes, b.url)
    assert.deepEqual(readdirSync(OURS).sort(), [...new Set(ours.map((b) => b.url.slice('ours:'.length)))].sort())
    assert.throws(() => parseList('game\tlink\n'))
  })
})

describe('finding rulebooks', () => {
  let site: Server
  let brave: Server
  let app: Server
  let base: string
  let at: string
  let auth: { authorization: string }
  let results: { title: string; url: string }[]
  let asked: { url: URL; key: string | undefined }[]
  let braveStatus = 200
  let listed: Listed[] = []
  let store: Store
  const files = new Map<string, Buffer | number | string>()
  const listen = async (s: Server) => (await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)), `http://127.0.0.1:${(s.address() as AddressInfo).port}`)

  const start = async (env: Record<string, string> = {}, limit = 100, inspect = inspector) => {
    app?.close()
    store = new Store(':memory:')
    const config = loadConfig({ DEV_TOKENS: `phone:${hashToken(TOKEN)},other:${hashToken(OTHER)}`, ANTHROPIC_API_KEY: 'k', OCR_WORKERS: '0', PORT: '45871', BRAVE_API_KEY: 'brave-key', BRAVE_BASE_URL: await braveURL, ...env })
    app = createApp(config, store, { limiter: new RateLimiter(limit), inspector: inspect, isAllowedAddress: anywhere, rulebooks: listed })
    base = await listen(app)
    auth = await signIn(TOKEN)
  }
  const signIn = async (token: string) => {
    const r = await fetch(`${base}/v1/auth/dev`, { method: 'POST', body: JSON.stringify({ token }) })
    return { authorization: `Bearer ${((await r.json()) as { token: string }).token}` }
  }
  let braveURL: Promise<string>

  before(async () => {
    site = createServer((req, res) => {
      const f = files.get(req.url!)
      // Never answers.
      if (f === -1) return
      if (f === undefined || typeof f === 'number') return void res.writeHead(f ?? 404).end()
      if (typeof f === 'string') return void res.writeHead(302, { location: f }).end()
      res.end(f)
    })
    at = await listen(site)
    brave = createServer((req, res) => {
      asked.push({ url: new URL(req.url!, 'http://x'), key: req.headers['x-subscription-token'] as string })
      res.writeHead(braveStatus, { 'content-type': 'application/json' }).end(JSON.stringify({ web: { results } }))
    })
    braveURL = listen(brave)
  })
  beforeEach(async () => {
    files.clear()
    results = []
    asked = []
    braveStatus = 200
    listed = []
    await start()
  })
  after(() => {
    app.close()
    site.close()
    site.closeAllConnections()
    brave.close()
  })

  const put = (name: string, content: Buffer | number | string, title = 'Azul rules') => {
    files.set(name, content)
    results.push({ title, url: at + name })
  }
  const find = (body: object = { game: 'Azul', language: 'en' }, as = auth) => fetch(`${base}/v1/rulebooks/find`, { method: 'POST', headers: as, body: JSON.stringify(body) })
  const lines = async (r: Response) => (await r.text()).trim().split('\n').map((l) => JSON.parse(l) as Found & { type: string })
  const get = (path: string, as = auth) => fetch(`${base}/v1/rulebooks/${path}`, { headers: as })

  it('logs a search that fails, for the alerts', async (t) => {
    const log = t.mock.method(console, 'log', () => {})
    braveStatus = 402
    assert.equal((await find()).status, 502)
    const line = log.mock.calls.map((c) => String(c.arguments[0])).find((l) => l.includes('find_failed'))
    assert.match(line!, /status 402/)
    assert.doesNotMatch(line!, /Azul/)
  })

  it('shows the PDFs that open, once each, and leaves the rest out', async () => {
    put('/azul.pdf', pdf(english))
    put('/gone.pdf', 404)
    put('/page.pdf', Buffer.from('<html>'.repeat(400)))
    put('/broken.pdf', fixture)
    put('/moved.pdf', '/copy.pdf')
    files.set('/copy.pdf', Buffer.concat([pdf(english), Buffer.from(' ')]))
    results.push({ title: 'x', url: 'https://www.scribd.com/azul.pdf' })
    const found = await lines(await find())
    assert.deepEqual(found.map((f) => f.type), ['found', 'done'])
    const { id, ...rest } = found[0]!
    assert.deepEqual(rest, { type: 'found', title: 'Azul rules', site: '127.0.0.1', pages: 4, language: 'en', rank: rest.rank })
    assert.equal(asked[0]!.key, 'brave-key')
    assert.equal(asked[0]!.url.searchParams.get('search_lang'), 'en')
    assert.equal(await (await get(`found/${id}/0`)).text(), 'small')
    assert.equal(await (await get(`found/${id}/1`)).text(), 'big')
    assert.equal(createHash('sha256').update(new Uint8Array(await (await get(`found/${id}/pdf`)).arrayBuffer())).digest('hex'), id)
  })

  it('shows another language only when there is nothing in the one asked for', async () => {
    put('/en.pdf', pdf(english))
    put('/fr.pdf', pdf(french))
    assert.deepEqual((await lines(await find({ game: 'Azul', language: 'fr' }))).map((f) => f.language), ['fr', undefined])
    files.set('/fr.pdf', 404)
    assert.deepEqual((await lines(await find({ game: 'Azul', language: 'fr' }))).map((f) => f.language), ['en', undefined])
  })

  it('shows five at most, without waiting for a slow site', async () => {
    put('/slow.pdf', -1)
    for (let i = 0; i < 9; i++) put(`/${i}.pdf`, pdf(`${english} ${'x'.repeat(i + 1)}`))
    const started = Date.now()
    assert.equal((await lines(await find())).filter((f) => f.type === 'found').length, 5)
    assert.ok(Date.now() - started < 5000)
  })

  it('adds one like an uploaded book, and only for who searched', async () => {
    put('/azul.pdf', pdf(english))
    const { id } = (await lines(await find()))[0]!
    const other = await signIn(OTHER)
    for (const part of ['0', 'pdf']) assert.equal((await get(`found/${id}/${part}`, other)).status, 404)
    assert.equal((await fetch(`${base}/v1/rulebooks/found/${id}`, { method: 'POST', headers: other })).status, 404)
    const r = await fetch(`${base}/v1/rulebooks/found/${id}`, { method: 'POST', headers: auth })
    assert.equal(r.status, 200)
    assert.equal(((await r.json()) as { id: string }).id, id)
    assert.equal((await get(id)).status, 200)
  })

  it('forgets the files after a few more searches', async () => {
    put('/azul.pdf', pdf(english))
    const { id } = (await lines(await find()))[0]!
    results = []
    const again = async () => assert.deepEqual((await lines(await find())).map((f) => f.type), ['done'])
    await again()
    await again()
    assert.equal((await get(`found/${id}/0`)).status, 200)
    await again()
    assert.equal((await get(`found/${id}/0`)).status, 404)
    const dir = join(tmpdir(), 'ackshually-found-45871')
    const left = () => (existsSync(dir) ? readdirSync(dir).length : 0)
    for (let i = 0; i < 100 && left(); i++) await new Promise((r) => setTimeout(r, 10))
    assert.equal(left(), 0)
  })

  it("shows our list's rulebook without a web search, and searches when its link fails", async () => {
    listed = [book('Azul', `${at}/ours.pdf`), book('Brass: Birmingham', `${at}/brass.pdf`)]
    await start()
    files.set('/ours.pdf', pdf(french))
    put('/web.pdf', pdf(english))
    const found = await lines(await find())
    // Its language is the list's, whatever its first pages look like.
    assert.deepEqual(found.map((f) => [f.type, f.title, f.language]), [['found', 'Azul', 'en'], ['done', undefined, undefined]])
    assert.equal((await get(`found/${found[0]!.id}/0`)).status, 200)
    assert.equal(asked.length, 0)
    assert.equal(store.spentToday('dev:phone'), 0)
    files.set('/ours.pdf', 404)
    assert.deepEqual((await lines(await find())).map((f) => f.title), ['Azul rules', undefined])
    assert.equal(asked.length, 1)
    assert.equal(store.spentToday('dev:phone'), 0.005)
  })

  it('shows a book we wrote, from our own files, and never one a search names', async () => {
    const scopa = listedRulebooks().find((b) => b.url === 'ours:scopa-fr.pdf')!
    listed = [scopa]
    await start({}, 100, async (file) => (assert.equal(readFileSync(file).length, scopa.bytes), { pages: 5, texts: [french] }))
    const [found] = await lines(await find({ game: 'scopa', language: 'fr' }))
    assert.deepEqual([found!.title, found!.site, found!.pages, found!.language], ['Scopa', 'ackshually', 5, 'fr'])
    assert.equal(asked.length, 0)
    listed = []
    results.push({ title: 'Scopa', url: 'ours:scopa-fr.pdf' })
    await start()
    assert.deepEqual((await lines(await find({ game: 'scopa', language: 'fr' }))).map((f) => f.type), ['done'])
    for (const bad of ['ours:../picks.ts', 'ours:', 'https://a.com/scopa-fr.pdf', 'ours:a/b.pdf']) assert.equal(ourFile(bad), undefined, bad)
  })

  it("puts our list's rulebook first when only a part of a name was typed", async () => {
    listed = [book('Brass: Birmingham', `${at}/brass.pdf`)]
    await start()
    files.set('/brass.pdf', pdf(`${english} Birmingham`))
    put('/web.pdf', pdf(english), 'Brass rules')
    results.push({ title: 'again', url: `${at}/brass.pdf` })
    const found = (await lines(await find({ game: 'brass', language: 'en' }))).filter((f) => f.type === 'found')
    assert.deepEqual(found.sort((a, b) => a.rank - b.rank).map((f) => f.title), ['Brass: Birmingham', 'Brass rules'])
    braveStatus = 429
    assert.deepEqual((await lines(await find({ game: 'brass', language: 'en' }))).map((f) => f.type), ['found', 'done'])
  })

  it('says when the search itself fails, and checks what is asked', async () => {
    braveStatus = 429
    const r = await find()
    assert.equal(r.status, 502)
    assert.equal(((await r.json()) as { error: { code: string } }).error.code, 'search_failed')
    for (const b of [{}, { game: ' ', language: 'en' }, { game: 'x'.repeat(101), language: 'en' }, { game: 'Azul' }]) assert.equal((await find(b)).status, 400)
    assert.equal(asked.length, 1)
  })

  it('stops at the daily limits, counts what each search cost, and is off without a key', async () => {
    await start({ SEARCHES_PER_DAY: '1' })
    assert.equal((await find()).status, 200)
    assert.equal((await find()).status, 429)
    assert.equal(store.spentToday('dev:phone'), 0.005)
    await start({ SEARCHES_PER_DAY_TOTAL: '1' })
    assert.equal((await find()).status, 200)
    assert.equal((await find(undefined, await signIn(OTHER))).status, 429)
    await start({ BRAVE_API_KEY: '' })
    assert.equal((await find()).status, 404)
  })

  it("downloads from a publisher's Dropbox or Google Drive only when the link is on our list", () => {
    for (const url of ['https://www.dropbox.com/scl/fi/x/rules.pdf?dl=1', 'https://uc1.dl.dropboxusercontent.com/x', 'https://drive.google.com/uc?export=download&id=x', 'https://drive.usercontent.google.com/download?id=x']) {
      assert.throws(() => checkURL(url), { reason: 'blocked_host' }, url)
      assert.doesNotThrow(() => checkURL(url, undefined, true), url)
    }
    assert.throws(() => checkURL('https://www.scribd.com/x.pdf', undefined, true), { reason: 'blocked_host' })
  })

  it('never follows a redirect to a private address, and leaves no file behind', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ackshually-find-'))
    files.set('/in', 'http://10.0.0.1/secret.pdf')
    files.set('/big.pdf', pdf('x'.repeat(5000)))
    const o = { maxBytes: 3000, maxRedirects: 2, timeoutMs: 5000, isAllowedAddress: (a: string) => a === '127.0.0.1' }
    await assert.rejects(downloadPDF(`${at}/in`, join(dir, 'a'), o), { reason: 'blocked_address' })
    await assert.rejects(downloadPDF(`${at}/big.pdf`, join(dir, 'b'), o), { reason: 'too_big' })
    await assert.rejects(downloadPDF(at.replace('127.0.0.1', 'localhost') + '/big.pdf', join(dir, 'c'), { ...o, isAllowedAddress: undefined }), Refused)
    assert.deepEqual(readdirSync(dir), [])
    rmSync(dir, { recursive: true })
  })
})
