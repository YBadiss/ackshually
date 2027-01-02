import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { loadConfig, type Config } from '../src/config.ts'
import { rasterize } from '../../Engine/src/ocr/rasterize.ts'
import type { OcrEngine } from '../../Engine/src/ocr/ocr.ts'
import { RulebookIndex } from '../../Engine/src/retrieval/rulebook.ts'
import { keptHistory, MAX_HISTORY_TURNS, RulebookStore } from '../src/engine.ts'
import { OcrQueue } from '../src/ocr.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'

// The engine routes end to end, against a fake Anthropic upstream that streams a canned answer (no key needed).

const TOKEN = 'ack_test-token'
/** The session from /v1/auth/dev, set for each test. */
let auth = { authorization: '' }

/** The test client's session: its developer token exchanged at /v1/auth/dev, like the simulator does. */
async function exchange(base: string): Promise<string> {
  const res = await fetch(`${base}/v1/auth/dev`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) })
  assert.equal(res.status, 200)
  return ((await res.json()) as { token: string }).token
}
const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const fixtureID = createHash('sha256').update(fixture).digest('hex')

const answer = {
  restated_question: 'Can I own a fourth plant?',
  verdict: 'No, three plants at most.',
  confidence: 'stated',
  steps: [{ title: 'Plant limit', text: 'You may own three plants.', evidence: [{ page: 2, quote: 'You may never own more than three plants.', box: null }] }],
  branches: [],
  assumptions: [],
  needs_web: false,
}

function upstreamSSE(): string {
  const text = JSON.stringify(answer)
  const events = [
    { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1000, cache_creation_input_tokens: 20000, cache_creation: { ephemeral_1h_input_tokens: 20000 } } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    ...[0, 50, 120, 200, 320].map((i, k, a) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(i, a[k + 1] ?? text.length) } })),
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 150 } },
    { type: 'message_stop' },
  ]
  return events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
}

describe('engine routes', () => {
  let upstream: Server
  let app: Server
  let base: string
  let config: Config
  let store: Store
  let upstreamBodies: Record<string, unknown>[] = []
  let upstreamStatus = 200

  before(async () => {
    upstream = createServer(async (req, res) => {
      let body = ''
      for await (const c of req) body += c
      upstreamBodies.push(JSON.parse(body))
      if (upstreamStatus !== 200) {
        res.writeHead(upstreamStatus, { 'content-type': 'application/json', 'retry-after': '7' })
        return void res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }))
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.end(upstreamSSE())
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
    config = loadConfig({
      DEV_TOKENS: `test-phone:${hashToken(TOKEN)}`,
      ANTHROPIC_API_KEY: 'sk-ant-real',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
    })
  })

  beforeEach(async () => {
    upstreamBodies = []
    upstreamStatus = 200
    store = new Store(':memory:')
    app?.close()
    app = createApp(config, store, { limiter: new RateLimiter(100) })
    await new Promise<void>((r) => app.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
    auth = { authorization: `Bearer ${await exchange(base)}` }
  })

  after(() => {
    app.close()
    upstream.close()
  })

  const upload = () => fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: fixture })
  const ask = (body: Record<string, unknown>) =>
    fetch(`${base}/v1/answer`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const books = [{ id: fixtureID, title: 'Power Plant Rush', role: 'core' }]

  it('keeps each answer\'s stage timings and the upload in the database (engine_events)', async () => {
    await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })
    await upload()
    await (await ask({ books, gameTitle: 'Power Plant Rush', question: 'Fourth plant?' })).text()
    const rows = store.db.prepare('SELECT event, client, detail FROM engine_events ORDER BY id').all() as { event: string; client: string; detail: string }[]
    assert.deepEqual(rows.map((r) => r.event), ['rulebook_missing', 'rulebook', 'answer'])
    const a = JSON.parse(rows[2]!.detail)
    for (const k of ['documentMs', 'firstTokenMs', 'verdictMs', 'step1Ms', 'highlight1Ms', 'completedMs', 'highlightMs']) assert.equal(typeof a[k], 'number', k)
    assert.ok(a.firstTokenMs <= a.verdictMs && a.verdictMs <= a.step1Ms && a.step1Ms <= a.completedMs)
    assert.equal(a.pagesSent, 4)
    assert.equal(a.pagesMode, 'full')
    assert.equal(JSON.parse(rows[1]!.detail).known, false)
    assert.ok(!rows[2]!.detail.includes('Fourth plant'), 'no question text')
  })

  it('upload once (checked by hash), then answer with highlights in one stream', async () => {
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 404)
    const up = await upload()
    const uploaded = await up.json()
    assert.equal(uploaded.id, fixtureID)
    assert.equal(uploaded.pages, 4)
    assert.equal(uploaded.ocr.state, 'checking')
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 200)

    // The model an older app names is ignored: the server chooses.
    const res = await ask({ books, gameTitle: 'Power Plant Rush', question: 'Fourth plant?', model: 'claude-fable-5-2' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'application/x-ndjson')
    const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(events.map((e) => e.type), ['first_token', 'restated_question', 'verdict', 'confidence', 'evidence', 'highlight', 'step', 'completed'])
    const h = events.find((e) => e.type === 'highlight')
    assert.equal(h.outcome.kind, 'matched')
    assert.ok(h.outcome.match.rects.length > 0)

    // The real key goes upstream, with the PDF unchanged (one book) and Core's request shape.
    const sent = upstreamBodies[0]!
    assert.equal(sent.model, 'claude-sonnet-5-6')
    const first = (sent.messages as { content: { type: string; source?: { data: string } }[] }[])[0]!
    assert.equal(first.content[0]!.source!.data, Buffer.from(fixture).toString('base64'))
    // Usage is recorded against the client's daily spend.
    assert.ok(store.spentToday('dev:test-phone') > 0)
    // No language (older apps): the prompt says nothing about it.
    assert.doesNotMatch(sent.system as string, /Write the answer in/)
  })

  it("writes the answer in the app's language, quotes in the book's (#102)", async () => {
    await upload()
    const res = await ask({ books, gameTitle: 'Power Plant Rush', question: 'Quatrième centrale ?', language: 'fr' })
    assert.equal(res.status, 200)
    await res.text()
    assert.ok((upstreamBodies.at(-1)!.system as string).endsWith("\n- Write the answer in French: restated_question, verdict, step titles and texts, branch conditions and verdicts, and assumptions, whatever the language of the rulebook or the question. Quotes stay copied verbatim from the rulebook, in its own language: never translate them. Say \"tu\" to the reader, never \"vous\"."))
    assert.equal((await ask({ books, question: 'q', language: 'French' })).status, 400)
  })

  it('asks for a short answer (spoken_answer) only when wanted, with the rest of the prompt unchanged', async () => {
    await upload()
    const sent = async (extra: object) => {
      await (await ask({ books, gameTitle: 'Power Plant Rush', question: 'q', language: 'fr', ...extra })).text()
      const b = upstreamBodies.at(-1)! as unknown as { system: string; output_config: { format: { schema: { required: string[] } } } }
      return { system: b.system, keys: b.output_config.format.schema.required }
    }
    const [read, heard] = [await sent({}), await sent({ spoken: true })]
    assert.doesNotMatch(read.system, /spoken_answer/)
    assert.ok(heard.system.startsWith(read.system) && heard.system.includes('spoken_answer'))
    assert.deepEqual(heard.keys.filter((k) => !read.keys.includes(k)), ['spoken_answer'])
    assert.equal(heard.keys.indexOf('spoken_answer'), 3)
  })

  it('counts a question as asked out loud when it was, not because it has a short answer', async () => {
    await upload()
    const use = async (extra: object) => {
      await (await ask({ books, gameTitle: 'Power Plant Rush', question: 'q', ...extra })).text()
      return (store.db.prepare('SELECT use FROM requests ORDER BY id DESC LIMIT 1').get() as { use: string }).use
    }
    assert.equal(await use({ spoken: true, aloud: false }), 'question')
    assert.equal(await use({ spoken: true, aloud: true }), 'night')
    assert.equal(await use({ spoken: true }), 'night', 'older apps only asked for it in Game Night')
  })

  it('keeps the most recent turns of a long session instead of refusing it (older apps send them all)', async () => {
    await upload()
    const history = Array.from({ length: 25 }, (_, i) => ({ question: `Q${i + 1}`, rawAssistantText: `{"n":${i + 1}}` }))
    const res = await ask({ books, gameTitle: 'Power Plant Rush', question: 'Q26', history })
    assert.equal(res.status, 200)
    await res.text()
    const messages = upstreamBodies.at(-1)!.messages as { role: string; content: string | { type: string; text?: string }[] }[]
    const questions = messages.filter((m) => m.role === 'user').map((m) => (typeof m.content === 'string' ? m.content : m.content.at(-1)!.text))
    assert.deepEqual(questions, [...Array.from({ length: 10 }, (_, i) => `Q${i + 16}`), 'Q26'])
    // Each kept turn is still checked.
    assert.equal((await ask({ books, question: 'q', history: [...history, { question: 'Q' }] })).status, 400)
    assert.equal((await ask({ books, question: 'q', history: 'x' })).status, 400)
  })

  it('drops old turns 5 at a time, so the conversation starts the same for several questions (prompt cache)', () => {
    const first = (n: number) => keptHistory(Array.from({ length: n }, (_, i) => i + 1))[0]
    assert.deepEqual([1, 10].map(first), [1, 1])
    assert.deepEqual([11, 12, 15].map(first), [6, 6, 6])
    assert.deepEqual([16, 20, 21].map(first), [11, 11, 16])
    for (let n = 1; n <= 40; n++) assert.ok(keptHistory(Array.from({ length: n }, (_, i) => i)).length <= MAX_HISTORY_TURNS)
  })

  it('needs the app token', async () => {
    assert.equal((await fetch(`${base}/v1/rulebooks`, { method: 'PUT', body: fixture })).status, 401)
    assert.equal((await fetch(`${base}/v1/answer`, { method: 'POST', body: '{}' })).status, 401)
  })

  it("answers Find Online's removed routes with a clean 404 (older builds show it as an error)", async () => {
    for (const route of ['search', 'fetch', 'import']) {
      const res = await fetch(`${base}/v1/rulebooks/${route}`, {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ query: 'Root', url: 'https://example.com/rules.pdf' }),
      })
      assert.equal(res.status, 404)
      assert.equal((await res.json()).error.type, 'not_found_error')
    }
  })

  it('refuses unknown rulebooks, bad PDFs and bad bodies', async () => {
    const unknown = await ask({ books, question: 'q' })
    assert.equal(unknown.status, 404)
    assert.equal((await unknown.json()).error.type, 'not_found_error')
    assert.equal((await fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: 'hello' })).status, 422)
    await upload()
    assert.equal((await ask({ books, question: '' })).status, 400)
    assert.equal((await ask({ books: [{ id: 'x', title: 't', role: 'core' }], question: 'q' })).status, 400)
  })

  it("passes Anthropic's error through before the stream starts", async () => {
    await upload()
    upstreamStatus = 529
    const res = await ask({ books, question: 'q' })
    assert.equal(res.status, 529)
    assert.equal(res.headers.get('retry-after'), '7')
    assert.equal((await res.json()).error.type, 'overloaded_error')
  })

  // #56: a scanned book (pictures of pages, no text layer) is OCR'd on upload, and then answers like the text PDF.
  it('OCRs a scanned book in the background: progress, highlights on the scanned page, the OCR\'d copy', async () => {
    const scanned = await rasterize(fixture, 150)
    const id = createHash('sha256').update(scanned).digest('hex')
    const up = await (await fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: Buffer.from(scanned) })).json()
    assert.equal(up.id, id)
    // Askable at once: the answer comes, its highlight falls back to the whole page until the page is read.
    const early = (await (await ask({ books: [{ id, title: 'Scan', role: 'core' }], question: 'q' })).text()).trim().split('\n').map((l) => JSON.parse(l))
    assert.ok(early.some((e) => e.type === 'completed'))
    const seen = new Set<string>()
    let status: { state: string; pages: number; done: number } = up.ocr
    for (let i = 0; i < 300 && status.state !== 'done'; i++) {
      await new Promise((r) => setTimeout(r, 100))
      status = (await (await fetch(`${base}/v1/rulebooks/${id}`, { headers: auth })).json()).ocr
      seen.add(status.state)
    }
    assert.equal(status.state, 'done')
    assert.equal(status.pages, 4)
    assert.equal(status.done, 4)
    assert.ok(seen.has('reading') || seen.has('queued'), [...seen].join(','))

    const res = await ask({ books: [{ id, title: 'Scan', role: 'core' }], gameTitle: 'Scan', question: 'Fourth plant?' })
    const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    const h = events.find((e) => e.type === 'highlight')
    assert.equal(h.outcome.kind, 'matched', JSON.stringify(h.outcome))
    assert.ok(h.outcome.match.rects.length > 0, 'word-level highlight on the scanned page')
    // The model got the OCR'd copy (it has the text), not the upload.
    const sent = (upstreamBodies.at(-1)!.messages as { content: { source?: { data: string } }[] }[])[0]!.content[0]!.source!.data
    assert.notEqual(sent, Buffer.from(scanned).toString('base64'))

    const copy = await fetch(`${base}/v1/rulebooks/${id}/pdf`, { headers: auth })
    assert.equal(copy.headers.get('x-ocr-state'), 'done')
    const rb = await RulebookIndex.open(new Uint8Array(await copy.arrayBuffer()))
    assert.match(rb.pageTexts[1]!.replace(/\s+/g, ' '), /never own more than three plants/)
  })

  it('a text PDF needs no OCR; a removed book is forgotten', async () => {
    await upload()
    let status = { state: 'checking' }
    for (let i = 0; i < 100 && status.state === 'checking'; i++) {
      await new Promise((r) => setTimeout(r, 50))
      status = (await (await fetch(`${base}/v1/rulebooks/${fixtureID}`, { headers: auth })).json()).ocr
    }
    assert.equal(status.state, 'none')
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'DELETE', headers: auth })).status, 204)
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 404)
  })

  it('stops answering at the daily cap', async () => {
    await upload()
    store.record({ client: 'dev:test-phone', use: 'question', status: 200, durationMs: 1, usage: { model: 'claude-sonnet-5-5', inputTokens: 0, outputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0 }, costUSD: 100 })
    assert.equal((await ask({ books, question: 'q' })).status, 429)
  })
})

describe('rulebook store', () => {
  it('evicts least recently used over the size cap, and idle ones after the TTL', () => {
    let now = 0
    const s = new RulebookStore(10, 1000, () => now)
    const a = s.put(new Uint8Array(4))
    const b = s.put(new Uint8Array(4).fill(1))
    s.get(a)
    s.put(new Uint8Array(4).fill(2))
    assert.ok(s.get(a))
    assert.equal(s.get(b), undefined)
    now = 5000
    assert.equal(s.get(a), undefined)
    assert.equal(s.size, 0)
  })
})

describe('OCR queue', () => {
  /** Reads every page as one word, and waits for `release` before each page. */
  function fakeEngine() {
    const order: number[] = []
    // A semaphore: each release lets one page through, whether it's waiting yet or not.
    let permits = 0
    const waiting: (() => void)[] = []
    const engine: OcrEngine = {
      name: 'fake',
      async recognize(image, signal) {
        order.push(image.width)
        if (permits > 0) permits--
        else await new Promise<void>((r) => waiting.push(r))
        signal?.throwIfAborted()
        return { width: image.width, height: image.height, lines: [{ box: { x: 10, y: 10, w: 100, h: 20 }, words: [{ text: 'Battery', box: { x: 10, y: 10, w: 100, h: 20 }, confidence: 0.9 }] }] }
      },
    }
    return { engine, order, release: () => (waiting.length ? waiting.shift()!() : permits++) }
  }
  const settle = () => new Promise((r) => setTimeout(r, 30))
  /** Pages take longer on a busy machine. */
  const until = async (ready: () => boolean) => {
    for (let i = 0; i < 300 && !ready(); i++) await settle()
  }

  it('reads the book on screen first, and cancels a removed one', async () => {
    const f = fakeEngine()
    const done: string[] = []
    const q = new OcrQueue({ engine: f.engine, onDone: (id) => done.push(id), log: () => {} })
    const scanned = await rasterize(fixture, 72, [1])
    const a = await rasterize(fixture, 72, [2])
    const b = await rasterize(fixture, 72, [3])
    q.add('first', scanned)
    await settle()
    assert.equal(q.status('first').state, 'reading')
    q.add('a', a)
    q.add('b', b)
    q.want('b')
    // Checked while the first is being read.
    await settle()
    assert.deepEqual(['a', 'b'].map((id) => q.status(id).state), ['queued', 'queued'])
    f.release()
    await settle()
    assert.deepEqual(done, ['first'])
    // b was asked about (on screen): it is read before a.
    await settle()
    assert.equal(q.status('b').state, 'reading')
    assert.notEqual(q.status('a').state, 'reading')
    q.cancel('b')
    f.release()
    await settle()
    assert.equal(q.status('a').state, 'reading')
    f.release()
    await q.idle()
    assert.deepEqual(done, ['first', 'a'])
    assert.equal(q.status('b').state, 'checking', 'forgotten')
  })

  // S14: the app names a scanned book at import from its first pages, without waiting for the whole book.
  it('gives the words of the first two pages as soon as they are read', async () => {
    const f = fakeEngine()
    const q = new OcrQueue({ engine: f.engine, onDone: () => {}, log: () => {} })
    q.add('scan', await rasterize(fixture, 72, [1, 2, 3]))
    await settle()
    assert.equal(q.status('scan').firstPages, undefined, 'nothing read yet')
    f.release()
    await until(() => q.status('scan').done === 1)
    assert.equal(q.status('scan').firstPages, undefined, 'page 2 still to read')
    f.release()
    await until(() => q.status('scan').done === 2)
    assert.deepEqual(q.status('scan'), { state: 'reading', pages: 3, done: 2, firstPages: 'Battery\nBattery' })
    f.release()
    await q.idle()
    assert.equal(q.status('scan').state, 'done')
    assert.equal(q.status('scan').firstPages, 'Battery\nBattery', 'kept once done')

    // A one-page scan: its only page is the first.
    q.add('card', await rasterize(fixture, 72, [2]))
    await settle()
    f.release()
    await q.idle()
    assert.equal(q.status('card').firstPages, 'Battery')
  })

  it('a long scan holds nobody up: a book with text is checked at once, a second scan is read a page in turn', async () => {
    const f = fakeEngine()
    const done: string[] = []
    const q = new OcrQueue({ engine: f.engine, readers: 2, onDone: (id) => done.push(id), log: () => {} })
    q.add('long', await rasterize(fixture, 72, [1, 2, 3, 4]))
    await settle()
    q.add('text', fixture)
    q.add('short', await rasterize(fixture, 72, [1]))
    await settle()
    assert.equal(q.status('text').state, 'none')
    f.release()
    f.release()
    for (let i = 0; i < 50 && !done.length; i++) await settle()
    assert.deepEqual(done, ['short'])
    assert.equal(q.status('long').state, 'reading')
    for (let i = 0; i < 3; i++) f.release()
    await q.idle()
    assert.deepEqual(done, ['short', 'long'])
  })

  it('is off without an engine', () => {
    const q = new OcrQueue({ engine: null, onDone: () => {}, log: () => {} })
    q.add('x', fixture)
    assert.equal(q.status('x').state, 'off')
  })
})
