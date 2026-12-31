import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import sharp from 'sharp'
import { MAX_PHOTO_BYTES } from '../src/photos.ts'
import { Postgres } from '../src/postgres.ts'
import { AccountServer, DEV_TOKEN, OWNER, type SignedIn } from './support/account-server.ts'
import { textPDF } from './support/pdf.ts'
import { testPostgres } from './support/postgres.ts'

// A photo with a question (#192): the model sees it, now and in follow-ups, and only its owner can have it back.

const db = await testPostgres()
const pdf = textPDF(['The active player draws two cards, then plays one of them.'])
const BOOK = { id: createHash('sha256').update(pdf).digest('hex'), title: 'Rules', role: 'core' }
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300_000, 7)])
const photoID = createHash('sha256').update(jpeg).digest('hex')
const ANSWER = '{"restated_question": "Q?", "verdict": "Two.", "confidence": "stated", "steps": [], "branches": [], "assumptions": [], "needs_web": false}'
const stream = (events: { type: string; [k: string]: unknown }[]): string => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
const REPLY = stream([
  { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 10 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: ANSWER } },
  { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } },
  { type: 'message_stop' },
])
/** It wants to look closer first. */
const LOOK = stream([
  { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 7 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'Too small.' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'sig' } },
  { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 'look1', name: 'zoom', input: {} } },
  { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"photo": 1, "x": 10, "y": 10,' } },
  { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: ' "w": 50, "h": 25, "rotate": 0}' } },
  { type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 3 } },
  { type: 'message_stop' },
])

describe('photos in questions', { skip: !db && 'no Postgres here' }, () => {
  let upstream: Server
  let sent: any[]
  let fails = false
  /** How many times it looks closer before it answers. */
  let looks = 0
  let dir: string
  let url: string
  let s: AccountServer
  let me: SignedIn

  const upload = async (token: string) => {
    const r = await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${token}` }, body: pdf as BodyInit })
    assert.equal(r.status, 200)
    await r.arrayBuffer()
  }
  const ask = async (o: object, token = me.token): Promise<number> => {
    const r = await fetch(`${s.base}/v1/answer`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ books: [BOOK], gameTitle: 'Root', question: 'Can I do this?', ...o }),
    })
    await r.text()
    return r.status
  }
  const get = (id: string, token = me.token) => fetch(`${s.base}/v1/photos/${id}`, { headers: { authorization: `Bearer ${token}` } })
  const images = (body: any): string[][] =>
    body.messages.filter((m: any) => m.role === 'user').map((m: any) => (Array.isArray(m.content) ? m.content : []).filter((c: any) => c.type === 'image').map((c: any) => c.source.data))

  before(async () => {
    upstream = createServer(async (req, res) => {
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      sent.push(JSON.parse(Buffer.concat(chunks).toString()))
      if (fails) return void res.writeHead(500, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"api_error","message":"no"}}')
      res.writeHead(200, { 'content-type': 'text/event-stream' }).end(looks-- > 0 ? LOOK : REPLY)
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  })
  beforeEach(async () => {
    sent = []
    fails = false
    looks = 0
    dir = mkdtempSync(join(tmpdir(), 'ackshually-photos-'))
    url = await db!.create()
    s = await new AccountServer(url, {
      RULEBOOK_DIR: dir,
      INDEX_BOOKS: '0',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
    }).start()
    me = await s.signIn(OWNER)
    await upload(me.token)
  })
  afterEach(async () => {
    await s.stop()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(async () => {
    upstream.close()
    await db!.stop()
  })

  it('shows it to the model, keeps it, and shows it again in a follow-up', async () => {
    await ask({ photos: [jpeg.toString('base64')] })
    assert.deepEqual(images(sent[0]), [[jpeg.toString('base64')]])
    assert.equal(sent[0].messages[0].content.at(-1).text, 'Can I do this?')
    await s.idle()
    const r = await get(photoID)
    assert.equal(r.headers.get('content-type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), jpeg)

    await ask({ question: 'And here?', history: [{ question: 'Can I do this?', photos: [photoID], rawAssistantText: ANSWER }] })
    // The same start, so it's read from the prompt cache.
    assert.deepEqual(sent[1].messages[0], sent[0].messages[0])
    assert.deepEqual(images(sent[1]), [[jpeg.toString('base64')], []])
  })

  it('lets the model look closer, only with a photo and a client that knows the wider kinds', async () => {
    const real = (await sharp({ create: { width: 200, height: 100, channels: 3, background: 'red' } }).jpeg().toBuffer()).toString('base64')
    await ask({ kinds: true })
    await ask({ photos: [real] })
    assert.deepEqual(sent.map((b) => b.tools), [undefined, undefined])

    sent = []
    looks = 1
    assert.equal(await ask({ photos: [real], kinds: true }), 200)
    assert.equal(sent.length, 2)
    assert.deepEqual(sent[0].tools.map((t: any) => t.name), ['zoom'])
    // The same request, then what the model said as it said it, then the piece.
    assert.deepEqual(sent[1].messages.slice(0, -2), sent[0].messages)
    const [said, got] = sent[1].messages.slice(-2)
    assert.deepEqual(said.content, [
      { type: 'thinking', thinking: 'Too small.', signature: 'sig' },
      { type: 'tool_use', id: 'look1', name: 'zoom', input: { photo: 1, x: 10, y: 10, w: 50, h: 25, rotate: 0 } },
    ])
    assert.equal(got.content[0].tool_use_id, 'look1')
    const piece = await sharp(Buffer.from(got.content[0].content[0].source.data, 'base64')).metadata()
    assert.deepEqual([piece.width, piece.height], [300, 150])
  })

  it('stops looking after a few rounds', async () => {
    const real = (await sharp({ create: { width: 200, height: 100, channels: 3, background: 'red' } }).jpeg().toBuffer()).toString('base64')
    looks = 4
    assert.equal(await ask({ photos: [real], kinds: true }), 200)
    assert.deepEqual(sent.map((b) => b.tool_choice?.type), [undefined, undefined, undefined, undefined, 'none'])
  })

  it('takes several, and the same one twice as one', async () => {
    const other = Buffer.concat([jpeg, Buffer.from([1])]).toString('base64')
    await ask({ photos: [jpeg.toString('base64'), other, other] })
    assert.deepEqual(images(sent[0]), [[jpeg.toString('base64'), other]])
    await s.idle()
    const ids = [jpeg, Buffer.from(other, 'base64')].map((b) => createHash('sha256').update(b).digest('hex'))
    for (const id of ids) assert.equal((await get(id)).status, 200)
    await ask({ history: [{ question: 'Q', photos: ids, rawAssistantText: ANSWER }] })
    assert.deepEqual(images(sent[1])[0], [jpeg.toString('base64'), other])
  })

  it('is only its owner’s', async () => {
    await ask({ photos: [jpeg.toString('base64')] })
    await s.idle()
    assert.equal((await get(photoID, 'acks_nobody')).status, 401)
    assert.equal((await get('..%2f' + photoID)).status, 404)
    const friend = await s.join('friend@example.com')
    assert.equal((await get(photoID, friend.token)).status, 404)
    await upload(friend.token)
    await ask({ history: [{ question: 'Q', photos: [photoID], rawAssistantText: ANSWER }] }, friend.token)
    assert.deepEqual(images(sent.at(-1)).flat(), [])
  })

  it('goes with the account', async () => {
    await ask({ photos: [jpeg.toString('base64')] })
    await s.idle()
    const pg = new Postgres(url, () => {})
    const count = async () => (await pg.tx((q) => q.query(`SELECT 1 FROM files WHERE key LIKE 'photos/%'`))).rowCount
    assert.equal(await count(), 1)
    assert.equal((await s.call('DELETE', '/v1/account', undefined, me.token)).status, 200)
    assert.equal(await count(), 0)
    await pg.close()
  })

  it('is not kept when there is no answer', async () => {
    fails = true
    await ask({ photos: [jpeg.toString('base64')] })
    await s.idle()
    assert.equal((await get(photoID)).status, 404)
  })

  it('refuses what is not a photo, or too big, before asking', async () => {
    const big = Buffer.concat([jpeg.subarray(0, 4), Buffer.alloc(MAX_PHOTO_BYTES)])
    for (const photo of ['', 'aGVsbG8=', 7, big.toString('base64')]) assert.equal(await ask({ photos: [photo] }), 400)
    assert.equal(await ask({ photos: Array(5).fill(jpeg.toString('base64')) }), 400)
    assert.equal(sent.length, 0)
  })

  it('is used without an account, and not kept', async () => {
    const token = (await s.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body.token
    await upload(token)
    await ask({ photos: [jpeg.toString('base64')] }, token)
    assert.equal(images(sent[0]).flat().length, 1)
    assert.equal((await get(photoID, token)).status, 403)
  })
})
