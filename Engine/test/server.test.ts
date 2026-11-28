import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { defaultConfig } from '../src/answer/provider.ts'
import { createEngineServer } from '../src/server.ts'

// End to end without a key: the engine server against a fake Anthropic upstream that streams a canned answer.

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const answer = {
  restated_question: 'Can I own a fourth plant?',
  verdict: 'No, three plants at most.',
  confidence: 'stated',
  steps: [{ title: 'Plant limit', text: 'You may own three plants.', evidence: [{ page: 2, quote: 'You may never own more than three plants.', box: null }] }],
  branches: [],
  assumptions: [],
  needs_web: false,
}
let upstreamBody: Record<string, unknown> | null = null

const upstream = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    upstreamBody = JSON.parse(body)
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const text = JSON.stringify(answer)
    const events = [
      { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 1000 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      ...[0, 40, 80, 120, 200, 300].map((i, k, a) => ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: text.slice(i, a[k + 1] ?? text.length) } })),
      { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 120 } },
      { type: 'message_stop' },
    ]
    for (const e of events) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
    res.end()
  })
})
let engine: Server
let base = ''

before(async () => {
  await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  engine = createEngineServer(defaultConfig({ kind: 'apiKey', key: 'test' }, { baseURL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}` }))
  await new Promise<void>((r) => engine.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(engine.address() as AddressInfo).port}`
})
after(() => {
  engine.close()
  upstream.close()
})

test('upload, answer with highlights, re-highlight', async () => {
  const up = await (await fetch(`${base}/v1/rulebooks`, { method: 'PUT', body: fixture })).json()
  assert.equal(up.pages, 4)
  const books = [{ id: up.id, title: 'Power Plant Rush', role: 'core' }]

  const res = await fetch(`${base}/v1/answer`, { method: 'POST', body: JSON.stringify({ books, gameTitle: 'Power Plant Rush', question: 'Fourth plant?' }) })
  assert.equal(res.headers.get('content-type'), 'application/x-ndjson')
  const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
  assert.deepEqual(events.map((e) => e.type), ['first_token', 'restated_question', 'verdict', 'confidence', 'evidence', 'highlight', 'step', 'completed'])
  const h = events.find((e) => e.type === 'highlight')
  assert.equal(h.outcome.kind, 'matched')
  assert.ok(h.outcome.match.rects.length > 0)
  assert.equal(events.at(-1).result.usage.outputTokens, 120)
  // One book: the PDF is sent unchanged, no contents note.
  const msg = (upstreamBody!.messages as { content: { type: string; source?: { data: string } }[] }[])[0]!
  assert.equal(msg.content[0]!.type, 'document')
  assert.equal(msg.content[0]!.source!.data, Buffer.from(fixture).toString('base64'))

  const again = await (await fetch(`${base}/v1/highlight`, { method: 'POST', body: JSON.stringify({ books, gameTitle: 'Power Plant Rush', page: 2, quote: 'never own more than three plants' }) })).json()
  assert.equal(again.kind, 'matched')
})

test('errors: unknown rulebook, not a PDF', async () => {
  const r = await fetch(`${base}/v1/answer`, { method: 'POST', body: JSON.stringify({ books: [{ id: 'nope', title: 'x', role: 'core' }], question: 'q' }) })
  assert.equal(r.status, 404)
  const p = await fetch(`${base}/v1/rulebooks`, { method: 'PUT', body: 'hello' })
  assert.equal(p.status, 422)
})
