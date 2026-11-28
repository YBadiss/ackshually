import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'
import { hashToken } from '../src/auth.ts'
import { loadConfig, type Config } from '../src/config.ts'
import { RulebookStore } from '../src/engine.ts'
import { createApp } from '../src/server.ts'
import { RateLimiter, Store } from '../src/store.ts'

// The engine routes end to end, against a fake Anthropic upstream that streams a canned answer (no key needed).

const TOKEN = 'ack_test-token'
const auth = { authorization: `Bearer ${TOKEN}` }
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
      APP_TOKENS: `test-phone:${hashToken(TOKEN)}`,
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
  })

  after(() => {
    app.close()
    upstream.close()
  })

  const upload = () => fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: fixture })
  const ask = (body: Record<string, unknown>) =>
    fetch(`${base}/v1/answer`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const books = [{ id: fixtureID, title: 'Power Plant Rush', role: 'core' }]

  it('upload once (checked by hash), then answer with highlights in one stream', async () => {
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 404)
    const up = await upload()
    assert.deepEqual(await up.json(), { id: fixtureID, pages: 4 })
    assert.equal((await fetch(`${base}/v1/rulebooks/${fixtureID}`, { method: 'HEAD', headers: auth })).status, 200)

    const res = await ask({ books, gameTitle: 'Power Plant Rush', question: 'Fourth plant?' })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('content-type'), 'application/x-ndjson')
    const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
    assert.deepEqual(events.map((e) => e.type), ['first_token', 'restated_question', 'verdict', 'confidence', 'evidence', 'highlight', 'step', 'completed'])
    const h = events.find((e) => e.type === 'highlight')
    assert.equal(h.outcome.kind, 'matched')
    assert.ok(h.outcome.match.rects.length > 0)

    // The real key goes upstream, with the PDF unchanged (one book) and Core's request shape.
    const sent = upstreamBodies[0]!
    assert.equal(sent.model, 'claude-sonnet-5-5')
    const first = (sent.messages as { content: { type: string; source?: { data: string } }[] }[])[0]!
    assert.equal(first.content[0]!.source!.data, Buffer.from(fixture).toString('base64'))
    // Usage is recorded against the client's daily spend.
    assert.ok(store.spentToday('dev:test-phone') > 0)
  })

  it('re-highlights without a model call', async () => {
    await upload()
    const res = await fetch(`${base}/v1/highlight`, { method: 'POST', headers: auth, body: JSON.stringify({ books, gameTitle: 'Power Plant Rush', page: 2, quote: 'never own more than three plants' }) })
    assert.equal((await res.json()).kind, 'matched')
    assert.equal(upstreamBodies.length, 0)
  })

  it('needs the app token', async () => {
    assert.equal((await fetch(`${base}/v1/rulebooks`, { method: 'PUT', body: fixture })).status, 401)
    assert.equal((await fetch(`${base}/v1/answer`, { method: 'POST', body: '{}' })).status, 401)
  })

  it('refuses unknown rulebooks, bad PDFs, disallowed models and bad bodies', async () => {
    const unknown = await ask({ books, question: 'q' })
    assert.equal(unknown.status, 404)
    assert.equal((await unknown.json()).error.type, 'not_found_error')
    assert.equal((await fetch(`${base}/v1/rulebooks`, { method: 'PUT', headers: auth, body: 'hello' })).status, 422)
    await upload()
    assert.equal((await ask({ books, question: 'q', model: 'claude-fable-5-2' })).status, 400)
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

  it('stops answering at the daily cap', async () => {
    await upload()
    store.record({ client: 'dev:test-phone', status: 200, durationMs: 1, usage: { model: 'claude-sonnet-5-5', inputTokens: 0, outputTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0 }, costUSD: 100 })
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
