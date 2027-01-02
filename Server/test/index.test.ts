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

  async function start(store = kept) {
    const app = createApp(config, store, { limiter: new RateLimiter(100) })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    const res = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
    const auth = { authorization: `Bearer ${((await res.json()) as { token: string }).token}` }
    const ask = async () => {
      const r = await fetch(`${base}/v1/answer`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ books, gameTitle: 'Power Plant Rush', question: 'Fourth plant?' }) })
      return { status: r.status, text: await r.text() }
    }
    return { app, base, auth, store, ask }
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
})
