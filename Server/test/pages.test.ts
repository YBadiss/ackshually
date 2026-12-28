import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { byteRange } from '../src/engine.ts'
import { type PageDrawer, PagePictures } from '../src/pagePictures.ts'
import { Store } from '../src/store.ts'
import { AccountServer, OWNER } from './support/account-server.ts'
import { testPostgres } from './support/postgres.ts'

// What the web version reads of a rulebook: its pages' sizes and pictures, its PDF in parts, and where quotes are.

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const id = createHash('sha256').update(fixture).digest('hex')
const db = await testPostgres()

it('reads one byte range, and nothing it is unsure about', () => {
  assert.deepEqual(byteRange('bytes=0-9', 100), { start: 0, end: 10 })
  assert.deepEqual(byteRange('bytes=90-', 100), { start: 90, end: 100 })
  assert.deepEqual(byteRange('bytes=-10', 100), { start: 90, end: 100 })
  assert.deepEqual(byteRange('bytes=90-500', 100), { start: 90, end: 100 })
  for (const h of [undefined, 'bytes=-', 'bytes=0-1,5-6', 'bytes=200-', 'bytes=9-3', 'pages=1-2']) assert.equal(byteRange(h, 100), null, h)
})

describe('page pictures', () => {
  let dir: string
  beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'ackshually-pages-'))))
  afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
  const setUp = (draw: PageDrawer) => {
    writeFileSync(join(dir, 'b.pdf'), 'pdf')
    const pictures = new PagePictures(draw, () => {})
    return (page: number) => pictures.get({ id, pdf: join(dir, 'b.pdf'), dir: join(dir, 'b.pages'), pageCount: 20 }, page)
  }

  it('draws the group someone waits for first, one run at a time, and each page once', async () => {
    const runs: number[][] = []
    let running = 0
    const get = setUp(async (_, pages, to) => {
      assert.equal(++running, 1)
      runs.push(pages)
      await new Promise((r) => setTimeout(r, 5))
      for (const p of pages) writeFileSync(join(to, `${p}.jpg`), String(p))
      running--
      return true
    })
    const first = get(8)
    const later = get(20)
    const last = get(2)
    assert.equal(readFileSync((await later)!, 'utf8'), '20')
    assert.equal(readFileSync((await first)!, 'utf8'), '8')
    await last
    // The last run is done when its working folder is gone.
    const working = () => readdirSync(join(dir, 'b.pages')).filter((f) => f.startsWith('tmp'))
    for (let i = 0; i < 400 && (runs.length < 11 || working().length); i++) await new Promise((r) => setTimeout(r, 5))
    assert.deepEqual(runs.flat().sort((a, b) => a - b), Array.from({ length: 21 }, (_, i) => i))
    assert.deepEqual(runs.slice(0, 3), [[7, 8], [19, 20], [1, 2]], 'as they were asked for, ahead of the pages nobody waits for')
    assert.equal(await get(21), undefined)
    assert.deepEqual(working(), [])
  })

  it('answers when a page cannot be drawn, and does not try for ever', async () => {
    let runs = 0
    const get = setUp(async (_, pages, to) => {
      runs++
      writeFileSync(join(to, `${pages[0]}.jpg`), 'half')
      return false
    })
    assert.equal(await get(1), undefined)
    assert.equal(await get(1), undefined)
    while (runs < 11) await new Promise((r) => setTimeout(r, 5))
    await get(2)
    assert.equal(runs, 11)
  })
})

describe("an account's rulebook on the web", { skip: !db && 'no Postgres here' }, () => {
  let s: AccountServer
  let dir: string
  let owner: string
  const drawer: PageDrawer = async (_, pages, to) => (pages.forEach((p) => writeFileSync(join(to, `${p}.jpg`), `picture ${p}`)), true)
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ackshually-pages-'))
    s = await new AccountServer(await db!.create(), { RULEBOOK_DIR: dir, INDEX_BOOKS: '0' }, new Store(':memory:'), { drawer }).start()
    owner = (await s.signIn(OWNER)).token
    const put = await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${owner}` }, body: fixture })
    assert.equal(put.status, 200)
  })
  afterEach(async () => {
    await s.stop()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(() => db!.stop())
  const get = (path: string, token = owner, headers: Record<string, string> = {}) => fetch(`${s.base}/v1/rulebooks/${path}`, { headers: { authorization: `Bearer ${token}`, ...headers } })

  it('gives sizes, pictures and quotes to who has the book, and nothing to anyone else', async () => {
    const { pages } = (await (await get(`${id}/pages`)).json()) as { pages: { w: number; h: number }[] }
    assert.ok(pages.length >= 2 && pages.every((p) => p.w > 100 && p.h > 100))
    assert.equal(await (await get(`${id}/pages/2`)).text(), 'picture 2')
    assert.equal((await get(`${id}/pages/${pages.length + 1}`)).status, 404)
    const stranger = (await s.join('ann@example.com')).token
    for (const p of ['pages', 'pages/1', 'pdf']) assert.equal((await get(`${id}/${p}`, stranger)).status, 404, p)
    const books = [{ id, title: 'Plants', role: 'core' }]
    const quotes = [{ page: 1, quote: null }, { page: 1, quote: 'these words are in no rulebook at all' }]
    assert.equal((await s.call('POST', '/v1/rulebooks/highlights', { books, quotes }, stranger)).status, 404)
    const r = await s.call('POST', '/v1/rulebooks/highlights', { books, quotes }, owner)
    assert.equal(r.body.outcomes[0], null)
    assert.equal(r.body.outcomes[1].kind, 'not_matched')
  })

  const drawn = () => (existsSync(join(dir, `${id}.pages`)) ? readdirSync(join(dir, `${id}.pages`)).filter((f) => f.endsWith('.jpg')).length : 0)
  const allDrawn = async () => {
    const { pages } = (await (await get(`${id}/pages`)).json()) as { pages: unknown[] }
    for (let i = 0; drawn() < pages.length + 1; i++) {
      assert.ok(i < 200, `${drawn()} pictures`)
      await new Promise((r) => setTimeout(r, 5))
    }
  }

  it('draws every page before anyone opens the book, and at the start those of books from before', async () => {
    await allDrawn()
    rmSync(join(dir, `${id}.pages`), { recursive: true })
    const again = await new AccountServer(await db!.create(), { RULEBOOK_DIR: dir, INDEX_BOOKS: '0' }, new Store(':memory:'), { drawer }).start()
    try {
      await allDrawn()
    } finally {
      await again.stop()
    }
  })

  it('keeps what it made when the book leaves the memory', async () => {
    assert.equal(await (await get(`${id}/pages/0`)).text(), 'picture 0')
    await allDrawn()
    await (await get(`${id}/pages`)).json()
    assert.ok(existsSync(join(dir, `${id}.pages`, 'sizes.json')))
    rmSync(join(dir, `${id}.pdf`))
    assert.equal((await get(`${id}/pages/0`)).status, 200)
    assert.equal((await get(`${id}/pages`)).status, 200)
  })

  it('finds a quote in the second of two books, counting pages through both', async () => {
    const { pages } = (await (await get(`${id}/pages`)).json()) as { pages: unknown[] }
    const book = { id, title: 'Power Plant Rush', role: 'core' }
    const find = async (books: unknown[], page: number) =>
      (await s.call('POST', '/v1/rulebooks/highlights', { books, quotes: [{ page, quote: 'You may never own more than three plants.' }] }, owner)).body.outcomes[0]
    assert.equal((await find([book], 2)).match.page, 2)
    assert.equal((await find([book, book], pages.length + 2)).match.page, pages.length + 2)
  })

  it('sends the PDF in parts of the same version', async () => {
    const whole = await get(`${id}/pdf`)
    const etag = whole.headers.get('etag')!
    assert.equal((await whole.arrayBuffer()).byteLength, fixture.length)
    const part = await get(`${id}/pdf`, owner, { range: 'bytes=10-19', 'if-range': etag })
    assert.equal(part.status, 206)
    assert.equal(part.headers.get('content-range'), `bytes 10-19/${fixture.length}`)
    assert.deepEqual(new Uint8Array(await part.arrayBuffer()), fixture.slice(10, 20))
    assert.equal((await get(`${id}/pdf`, owner, { range: 'bytes=10-19', 'if-range': '"old"' })).status, 200)
  })

  it('removes the pictures with the book', async () => {
    await (await get(`${id}/pages/1`)).text()
    assert.ok(existsSync(join(dir, `${id}.pages`, '1.jpg')))
    const { BookDisk } = await import('../src/bookDisk.ts')
    new BookDisk(dir, 1).delete(id)
    assert.ok(!existsSync(join(dir, `${id}.pages`)))
  })
})
