import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { rasterize } from '../../Engine/src/ocr/rasterize.ts'
import { hashToken } from '../src/auth.ts'
import { BookDisk } from '../src/bookDisk.ts'
import { loadConfig } from '../src/config.ts'
import { createApp } from '../src/server.ts'
import type { Shrinker } from '../src/shrink.ts'
import { RateLimiter, Store } from '../src/store.ts'

// Who has each book (#132): one copy per PDF on the server, shared by everyone who has that PDF. DELETE gives up the
// caller's claim; the files go with the last one.

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')
const id = sha(fixture)

const answerSSE = [
  { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 10 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  {
    type: 'content_block_delta',
    index: 0,
    delta: {
      type: 'text_delta',
      text: JSON.stringify({ restated_question: 'Q?', verdict: 'No.', confidence: 'stated', steps: [], branches: [], assumptions: [], needs_web: false }),
    },
  },
  { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } },
  { type: 'message_stop' },
]
  .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
  .join('')

describe('who has each book', () => {
  let upstream: Server
  /** Index calls the fake provider got: each one is paid for in production. */
  let indexCalls = 0
  /** Set: index calls wait for it. */
  let indexGate: Promise<void> | null = null
  let dir: string
  let store: Store
  let app: Server | undefined
  let base: string
  let ana: Client
  let ben: Client

  class Client {
    private readonly auth: Record<string, string>
    constructor(token: string) {
      this.auth = { authorization: `Bearer ${token}` }
    }
    call(method: string, path: string, body?: Uint8Array | string) {
      return fetch(`${base}/v1/${path}`, { method, headers: this.auth, ...(body === undefined ? {} : { body: body as BodyInit }) })
    }
    async status(method: string, path: string, body?: Uint8Array | string): Promise<number> {
      const r = await this.call(method, path, body)
      await r.arrayBuffer()
      return r.status
    }
    upload = (pdf = fixture) => this.status('PUT', 'rulebooks', pdf)
    head = (book = id) => this.status('HEAD', `rulebooks/${book}`)
    poll = (book = id) => this.status('GET', `rulebooks/${book}`)
    remove = (book = id) => this.status('DELETE', `rulebooks/${book}`)
    ask = (book = id) => this.status('POST', 'answer', JSON.stringify({ books: [{ id: book, title: 'Plants', role: 'core' }], gameTitle: 'Plants', question: 'Fourth plant?' }))
    async ocrState(book: string): Promise<string> {
      return ((await (await this.call('GET', `rulebooks/${book}`)).json()) as { ocr: { state: string } }).ocr.state
    }
  }

  const onDisk = (book = id): boolean => existsSync(join(dir, `${book}.pdf`))
  const claimRows = (): number => (store.db.prepare('SELECT COUNT(*) AS n FROM book_claims').get() as { n: number }).n
  const until = async (cond: () => boolean | Promise<boolean>): Promise<void> => {
    for (let i = 0; i < 400; i++) {
      if (await cond()) return
      await new Promise((r) => setTimeout(r, 25))
    }
    assert.fail('timed out')
  }

  async function start(o: { env?: Record<string, string>; shrinker?: Shrinker } = {}): Promise<void> {
    const config = loadConfig({
      DEV_TOKENS: `ana:${hashToken('ack_ana')},ben:${hashToken('ack_ben')}`,
      ANTHROPIC_API_KEY: 'sk-ant-real',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
      OCR_WORKERS: '0',
      RULEBOOK_DIR: dir,
      ...o.env,
    })
    app = createApp(config, store, { limiter: new RateLimiter(1000), shrinker: o.shrinker ?? null })
    await new Promise<void>((r) => app!.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const session = async (token: string): Promise<Client> => {
      const r = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) })
      return new Client(((await r.json()) as { token: string }).token)
    }
    ana = await session('ack_ana')
    ben = await session('ack_ben')
  }
  const stop = async (): Promise<void> => {
    if (app) await new Promise<void>((r) => app!.close(() => r()))
    app = undefined
  }

  before(async () => {
    upstream = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      const body = JSON.parse(raw)
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        return void res.end(answerSSE)
      }
      const glossary = 'glossary' in body.output_config.format.schema.properties
      if (!glossary) {
        indexCalls++
        await indexGate
      }
      const value = glossary ? { glossary: [] } : { pages: [1, 2, 3, 4].map((page) => ({ page, topics: [`topic ${page}`], figures: [] })) }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ model: body.model, content: [{ type: 'text', text: JSON.stringify(value) }], usage: { input_tokens: 1, output_tokens: 1 } }))
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  })
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ackshually-claims-'))
    store = new Store(':memory:')
    indexCalls = 0
    indexGate = null
  })
  afterEach(async () => {
    await stop()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(() => upstream.close())

  it('one of two removes the book: the other still answers, without an upload or a new index', async () => {
    await start()
    assert.equal(await ana.upload(), 200)
    // Ben's app finds it on the server and skips the upload.
    assert.equal(await ben.head(), 200)
    await until(() => existsSync(join(dir, `${id}.index.json`)))

    assert.equal(await ana.remove(), 204)
    assert.equal(await ben.head(), 200)
    assert.equal(await ben.ask(), 200)
    assert.equal(indexCalls, 1)

    // The last one removes it: everything goes.
    assert.equal(await ben.remove(), 204)
    assert.ok(!onDisk() && !existsSync(join(dir, `${id}.json`)) && !existsSync(join(dir, `${id}.index.json`)))
    assert.equal(await ben.head(), 404)
    assert.equal(claimRows(), 0)
  })

  for (const use of ['head', 'poll', 'upload', 'ask'] as const) {
    it(`having the book is recorded by ${{ head: 'HEAD', poll: 'GET', upload: 'PUT', ask: 'a question' }[use]}`, async () => {
      await start()
      await ana.upload()
      // A question waits for the book to be read.
      if (use === 'ask') await until(() => existsSync(join(dir, `${id}.index.json`)))
      assert.equal(await ben[use](), 200)
      await ana.remove()
      assert.ok(onDisk())
      await ben.remove()
      assert.ok(!onDisk())
    })
  }

  it('claims survive a restart', async () => {
    await start()
    await ana.upload()
    await ben.head()
    await stop()
    await start()
    await ana.remove()
    assert.ok(onDisk())
    await ben.remove()
    assert.ok(!onDisk())
  })

  it("cancelling an import of a book someone else has leaves it, its OCR and its index alone", async () => {
    const scanned = new Uint8Array(await rasterize(fixture, 100, [1, 2]))
    const scan = sha(scanned)
    await start({ env: { OCR_WORKERS: '1' } })
    await ana.upload(scanned)
    await until(async () => (await ana.ocrState(scan)) === 'reading')
    await ben.head(scan)
    assert.equal(await ben.remove(scan), 204)
    assert.notEqual(await ana.ocrState(scan), 'checking', 'not cancelled')
    await until(async () => (await ana.ocrState(scan)) === 'done')
    await until(() => existsSync(join(dir, `${scan}.index.json`)))
    assert.equal(indexCalls, 1)
  })

  it('a removal leaves an index being built for someone else alone', async () => {
    let open = (): void => {}
    indexGate = new Promise((r) => (open = r))
    await start()
    await ana.upload()
    await until(() => indexCalls === 1)
    await ben.head()
    await ben.remove()
    open()
    await until(() => existsSync(join(dir, `${id}.index.json`)))
    assert.equal(indexCalls, 1)
  })

  it('a removal by someone who never had the book changes nothing for its owner', async () => {
    await start()
    await ana.upload()
    assert.equal(await ben.remove(), 204)
    assert.ok(onDisk())
    await ana.remove()
    assert.ok(!onDisk())
  })

  it('a book from before claims is never removed by a DELETE, even after the caller used it; it expires', async () => {
    new BookDisk(dir, 90).writePDF(id, fixture)
    await start()
    assert.equal(await ana.remove(), 204)
    assert.ok(onDisk(), 'no recorded owner')
    // Ana's use is recorded, but others may have had it before too.
    assert.equal(await ana.head(), 200)
    assert.equal(await ana.remove(), 204)
    assert.ok(onDisk(), 'other owners unknown')
    assert.equal(await ben.ask(), 200)
    await stop()

    const old = new Date(Date.now() - 91 * 86_400_000)
    utimesSync(join(dir, `${id}.pdf`), old, old)
    await start()
    assert.ok(!onDisk())
    assert.equal(claimRows(), 0, 'claims go with the files')
    // Uploaded again, it is a new book: its owners are known.
    await ana.upload()
    await ana.remove()
    assert.ok(!onDisk())
  })

  it('a book that left memory keeps its claims', async () => {
    // A one-byte cache keeps only the last book in memory.
    const other = new Uint8Array(await rasterize(fixture, 50, [1]))
    await start({ env: { RULEBOOK_CACHE_MB: '0.000001' } })
    await ana.upload()
    await ben.head()
    await ana.upload(other)
    await ana.remove()
    assert.ok(onDisk())
    await ben.remove()
    assert.ok(!onDisk())
  })

  it("status polls still running after a removal don't bring the claim back; opening the book again does", async () => {
    await start()
    await ana.upload()
    await ben.head()
    await ana.remove()
    // The app follows a book's OCR until the server says 404, even once the book is removed.
    assert.equal(await ana.poll(), 200)
    assert.equal(await ana.status('GET', `rulebooks/${id}/pdf`), 200)
    await ben.remove()
    assert.ok(!onDisk(), 'Ana had given it up')

    // Undo: the app checks with HEAD when the book is opened again.
    await ana.upload()
    await ben.head()
    await ana.remove()
    assert.equal(await ana.head(), 200)
    await ben.remove()
    assert.ok(onDisk(), 'Ana has it again')
    // Undo after the files went: uploaded again.
    await ana.remove()
    assert.equal(await ana.head(), 404)
    assert.equal(await ana.upload(), 200)
    assert.equal(await ana.ask(), 200)
  })

  it('a book removed while its upload is being processed is not kept', async () => {
    let shrinking = false
    let finish = (): void => {}
    const gate = new Promise<void>((r) => (finish = r))
    const shrinker: Shrinker = async () => {
      shrinking = true
      await gate
      return null
    }
    await start({ env: { SHRINK_ABOVE_MB: '0.0001' }, shrinker })
    const up = ana.upload()
    await until(() => shrinking)
    assert.equal(await ana.remove(), 204)
    finish()
    assert.equal(await up, 200)
    assert.ok(!onDisk())
    assert.equal(await ana.head(), 404)
  })
})
