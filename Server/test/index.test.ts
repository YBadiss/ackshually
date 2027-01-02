import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { BookDisk } from '../src/bookDisk.ts'
import { loadConfig, type Config } from '../src/config.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'
import { rasterize } from '../../Engine/src/ocr/rasterize.ts'

// Books on disk and the rule index (docs/index-report.md): the index is built once after upload, answers go
// through it, and a restart finds the book (and its index) without an upload.

const TOKEN = 'ack_test-token'
const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const id = createHash('sha256').update(fixture).digest('hex')
const books = [{ id, title: 'Power Plant Rush', role: 'core' }]

function sse(): string {
  const text = JSON.stringify({
    restated_question: 'Q?',
    verdict: 'No.',
    confidence: 'stated',
    steps: [{ title: 'Rule', text: 'T', evidence: [{ page: 2, quote: 'You may never own more than three plants.', box: null }] }],
    branches: [],
    assumptions: [],
    needs_web: false,
  })
  return [
    { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 10 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 50 } },
    { type: 'message_stop' },
  ]
    .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
    .join('')
}

describe('books on disk and the rule index', () => {
  let upstream: Server
  let bodies: Record<string, any>[] = []
  let dir: string
  /** Replies to the next index calls, before the real one. */
  let indexReplies: number[] = []
  let holdIndex: Promise<void> | null = null
  let config: Config
  /** The database outlives a restart, like the books on disk. */
  const kept = new Store(':memory:')

  before(async () => {
    upstream = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      const body = JSON.parse(raw)
      bodies.push(body)
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        return void res.end(sse())
      }
      const glossary = 'glossary' in body.output_config.format.schema.properties
      if (!glossary) await holdIndex
      const bad = glossary ? undefined : indexReplies.shift()
      if (bad) {
        res.writeHead(bad, { 'content-type': 'application/json' })
        return void res.end('{}')
      }
      const value = glossary
        ? { glossary: [{ says: ['gens'], means: 'power plants' }] }
        : { pages: [1, 2, 3, 4].map((page) => ({ page, topics: [`topic ${page}`], figures: [] })) }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ model: body.model, content: [{ type: 'text', text: JSON.stringify(value) }], usage: { input_tokens: 100, output_tokens: 20 } }))
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
    dir = mkdtempSync(join(tmpdir(), 'ackshually-books-'))
    config = loadConfig({
      DEV_TOKENS: `test-phone:${hashToken(TOKEN)}`,
      ANTHROPIC_API_KEY: 'sk-ant-real',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
      OCR_WORKERS: '0',
      RULEBOOK_DIR: dir,
    })
  })

  after(() => {
    upstream.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })

  async function start(store = kept, changes: Partial<Config> = {}) {
    const app = createApp({ ...config, ...changes }, store, { retryMs: [5], limiter: new RateLimiter(10_000) })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const res = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
    const auth = { authorization: `Bearer ${((await res.json()) as { token: string }).token}` }
    const reading = async (book = id) => ((await (await fetch(`${base}/v1/rulebooks/${book}`, { headers: auth })).json()) as { reading: { state: string; pages: number; seconds: number } }).reading
    const ready = async (book = id) => {
      for (let i = 0; i < 400 && (await reading(book)).state !== 'ready'; i++) await new Promise((r) => setTimeout(r, 25))
      assert.equal((await reading(book)).state, 'ready')
    }
    const ask = async (book = id) => {
      const r = await fetch(`${base}/v1/answer`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ books: [{ ...books[0]!, id: book }], gameTitle: 'Power Plant Rush', question: 'Fourth plant?' }) })
      return { status: r.status, text: await r.text() }
    }
    return { app, base, auth, store, ask, reading, ready }
  }

  const keptIndex = (): Record<string, unknown> => JSON.parse(readFileSync(join(dir, `${id}.index.json`), 'utf8'))

  const until = async (cond: () => boolean): Promise<void> => {
    for (let i = 0; i < 200 && !cond(); i++) await new Promise((r) => setTimeout(r, 25))
    assert.ok(cond(), 'timed out')
  }

  it('indexes a book once after upload; answers then go through the index (its text, not the PDF)', async () => {
    const s = await start()
    bodies = []
    await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: s.auth, body: fixture })
    assert.ok(existsSync(join(dir, `${id}.pdf`)), 'kept on disk')
    await until(() => existsSync(join(dir, `${id}.index.json`)))
    // The glossary comes right after the index, from the book alone, and is kept with it.
    await until(() => 'glossary' in keptIndex())
    assert.equal(bodies.length, 2, 'one index call, one glossary call')
    assert.ok(bodies[1]!.messages[0].content.includes('p1: topic 1'))

    const first = await s.ask()
    assert.equal(first.status, 200)
    assert.ok(first.text.includes('"completed"'))
    const answer = bodies.find((b) => b.stream)!
    assert.ok(answer.messages[0].content.every((c: { type: string }) => c.type !== 'document'), 'text only')
    const row = s.store.db.prepare(`SELECT detail FROM engine_events WHERE event = 'answer'`).get() as { detail: string }
    assert.equal(JSON.parse(row.detail).strategy, 'whole_text')
    s.app.close()
  })

  it('after a restart the book is still there: no upload, no new index', async () => {
    const s = await start()
    bodies = []
    assert.equal((await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'HEAD', headers: s.auth })).status, 200)
    const r = await s.ask()
    assert.equal(r.status, 200)
    assert.deepEqual(bodies.map((b) => !!b.stream), [true], 'only the answer: index and glossary came from disk')
    s.app.close()
  })

  it('a book indexed before glossaries were kept with it gets one, and keeps its index', async () => {
    const { glossary, ...before } = keptIndex()
    assert.ok(glossary)
    writeFileSync(join(dir, `${id}.index.json`), JSON.stringify(before))
    const s = await start()
    bodies = []
    assert.equal((await s.ask()).status, 200)
    await until(() => 'glossary' in keptIndex())
    assert.equal(bodies.filter((b) => !b.stream).length, 1, 'the glossary only')
    assert.deepEqual(keptIndex().index, before.index)
    s.app.close()
  })

  it("gives the books' glossary terms for voice input, without a model call", async () => {
    const s = await start()
    bodies = []
    const terms = async (gameTitle: string) => {
      const r = await fetch(`${s.base}/v1/rulebooks/glossary`, { method: 'POST', headers: { ...s.auth, 'content-type': 'application/json' }, body: JSON.stringify({ books, gameTitle }) })
      assert.equal(r.status, 200)
      return ((await r.json()) as { terms: string[] }).terms
    }
    assert.deepEqual(await terms('Power Plant Rush'), ['power plants', 'gens'])
    assert.deepEqual(await terms('Another Game'), ['power plants', 'gens'], 'the glossary is the book\'s, whatever the game is called')
    assert.equal(bodies.length, 0, 'no model call')
    s.app.close()
  })

  it('a book removed by the user is gone from disk; one unused for too long is swept', async () => {
    const s = await start()
    assert.equal((await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'DELETE', headers: s.auth })).status, 204)
    assert.ok(!existsSync(join(dir, `${id}.pdf`)) && !existsSync(join(dir, `${id}.index.json`)))
    assert.equal((await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'HEAD', headers: s.auth })).status, 404)
    s.app.close()

    const disk = new BookDisk(dir, 90)
    disk.writePDF(id, fixture)
    const old = new Date(Date.now() - 91 * 86_400_000)
    utimesSync(join(dir, `${id}.pdf`), old, old)
    assert.deepEqual(disk.sweep(), [id])
    assert.ok(!disk.has(id))
  })

  it('removes a book whose pictures are still being drawn', async () => {
    const disk = new BookDisk(dir, 90)
    for (let i = 0; i < 10; i++) {
      disk.writePDF(id, fixture)
      const pictures = disk.picturesDir(id)
      mkdirSync(pictures, { recursive: true })
      const drawing = spawn('sh', ['-c', 'i=0; while [ $i -lt 2000 ]; do : > "$0/$i.jpg" || exit; i=$((i+1)); done', pictures], { stdio: 'ignore' })
      const over = new Promise((r) => drawing.once('close', r))
      while (!existsSync(join(pictures, '5.jpg'))) await new Promise((r) => setTimeout(r, 2))
      disk.delete(id)
      await over
      assert.ok(!existsSync(pictures) && !disk.has(id))
    }
  })

  // docs/decisions/2027-01-02-read-first.md: a 283-page book asked about before its index was ready went whole ($2.42).
  it('a book is read before its first question: refused until then, and never sent whole', async () => {
    const s = await start(new Store(':memory:'))
    let go = () => {}
    holdIndex = new Promise((r) => (go = r))
    bodies = []
    await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: s.auth, body: fixture })
    const r = await s.reading()
    assert.equal(r.state, 'reading')
    assert.equal(r.pages, 4)
    assert.ok(r.seconds > 0 && r.seconds <= 15, String(r.seconds))
    const early = await s.ask()
    assert.equal(early.status, 503)
    assert.equal(JSON.parse(early.text).error.code, 'still_reading')
    go()
    holdIndex = null
    await s.ready()
    assert.equal((await s.ask()).status, 200)
    assert.equal(bodies.filter((b) => b.stream).length, 1)
    await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'DELETE', headers: s.auth })
    s.app.close()
  })

  it('a book that could not be read is tried again by itself', async () => {
    const s = await start(new Store(':memory:'))
    indexReplies = [400]
    await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: s.auth, body: fixture })
    await s.ready()
    await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'DELETE', headers: s.auth })
    s.app.close()
  })

  it('a book that could not be read at all says so, and is read when asked again', async () => {
    const s = await start(new Store(':memory:'))
    indexReplies = [400, 400]
    await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: s.auth, body: fixture })
    for (let i = 0; i < 200 && (await s.reading()).state !== 'failed'; i++) await new Promise((r) => setTimeout(r, 10))
    assert.equal((await s.reading()).state, 'failed')
    assert.equal((await s.ask()).status, 503)
    assert.equal((await fetch(`${s.base}/v1/rulebooks/${id}/read`, { method: 'POST', headers: s.auth })).status, 204)
    await s.ready()
    await fetch(`${s.base}/v1/rulebooks/${id}`, { method: 'DELETE', headers: s.auth })
    s.app.close()
  })

  it('a scan is indexed while its words are read, once, and its index stands for the copy with its words', async () => {
    const s = await start(new Store(':memory:'), { ocrWorkers: 1 })
    const scan = await rasterize(fixture, 100)
    const scanID = createHash('sha256').update(scan).digest('hex')
    bodies = []
    await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: s.auth, body: Buffer.from(scan) })
    await until(() => existsSync(join(dir, `${scanID}.index.json`)))
    assert.equal((await s.reading(scanID)).state, 'reading', 'its words are still being read')
    assert.equal(bodies.length, 1, 'no glossary before its words')
    await s.ready(scanID)
    assert.equal((await s.ask(scanID)).status, 200)
    await until(() => 'glossary' in JSON.parse(readFileSync(join(dir, `${scanID}.index.json`), 'utf8')))
    assert.deepEqual(bodies.map((b) => (b.stream ? 'answer' : 'glossary' in b.output_config.format.schema.properties ? 'glossary' : 'index')).sort(), ['answer', 'glossary', 'index'])
    assert.ok(/own more\W+than\W+three/.test(JSON.stringify(bodies.find((b) => b.stream)!.messages).replaceAll('\\n', ' ')), 'the answer has the scanned words')
    s.app.close()
  })
})
