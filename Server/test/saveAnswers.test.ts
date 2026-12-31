import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { AccountServer, DEV_TOKEN, OWNER, type SignedIn } from './support/account-server.ts'
import { Cable } from './support/cable.ts'
import { textPDF } from './support/pdf.ts'
import { testPostgres } from './support/postgres.ts'

// The server saves an account's answer itself (#141): one that was paid for isn't lost when the client is gone.

const db = await testPostgres()
const pdf = textPDF(['The active player draws two cards, then plays one of them.'])
const book = createHash('sha256').update(pdf).digest('hex')
const BOOK = { id: book, title: 'Rules', role: 'core' }

const sse = (e: { type: string }): string => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`
const START = [
  { type: 'message_start', message: { model: 'claude-sonnet-5-5', usage: { input_tokens: 10 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '{"restated_question": "Q?", "verdict": "Two.", ' } },
].map(sse).join('')
const END = [
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '"confidence": "stated", "steps": [], "branches": [], "assumptions": [], "needs_web": false}' } },
  { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } },
  { type: 'message_stop' },
].map(sse).join('')

describe('answers saved by the server', { skip: !db && 'no Postgres here' }, () => {
  let upstream: Server
  /** The model stops halfway until this resolves. */
  let gate: Promise<void>
  let open: () => void
  let asked = 0
  let dir: string
  let cable: Cable
  let s: AccountServer
  let me: SignedIn

  const target = (o: object = {}) => ({
    id: randomUUID(),
    asked: '2026-12-26T18:05:00Z',
    game: { id: randomUUID(), title: 'Root', added: '2026-12-26T18:00:00Z', lastOpened: '2026-12-26T18:00:00Z', books: [{ ...BOOK, ticked: true }] },
    session: { id: randomUUID(), started: '2026-12-26T18:00:00Z', books: [{ ...BOOK, ticked: true }] } as Record<string, unknown>,
    ...o,
  })
  const linked = () => {
    const t = target()
    t.session.game = t.game.id
    return t
  }
  const ask = (save: unknown, o: { token?: string; signal?: AbortSignal } = {}) =>
    fetch(`${s.base}/v1/answer`, {
      method: 'POST',
      headers: { authorization: `Bearer ${o.token ?? me.token}` },
      body: JSON.stringify({ books: [BOOK], gameTitle: 'Root', question: 'How many cards?', save }),
      signal: o.signal,
    })
  const events = async (r: Response): Promise<any[]> => (await r.text()).trim().split('\n').map((l) => JSON.parse(l))
  const turns = async (): Promise<any[]> => (await s.call('GET', '/v1/library/changes?since=0', undefined, me.token)).body.turns
  const until = async (what: string, cond: () => boolean | Promise<boolean>): Promise<void> => {
    for (let i = 0; i < 200; i++) {
      if (await cond()) return
      await new Promise((r) => setTimeout(r, 20))
    }
    assert.fail(`timed out: ${what}`)
  }
  const spent = () => s.store.spentToday(me.subject)
  const hold = () => {
    gate = new Promise((r) => (open = r))
  }
  /** Asks, and leaves once the answer has started. */
  const askAndLeave = async (save: unknown) => {
    const abort = new AbortController()
    const r = await ask(save, { signal: abort.signal })
    await r.body!.getReader().read()
    abort.abort()
    await new Promise((x) => setTimeout(x, 50))
  }

  before(async () => {
    upstream = createServer(async (req, res) => {
      for await (const _ of req);
      asked++
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      res.write(START)
      await gate
      res.end(END)
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  })
  beforeEach(async () => {
    asked = 0
    gate = Promise.resolve()
    open = () => {}
    dir = mkdtempSync(join(tmpdir(), 'ackshually-save-'))
    const direct = await db!.create()
    cable = await new Cable(direct).plug(direct)
    s = await new AccountServer(cable.url, {
      RULEBOOK_DIR: dir,
      INDEX_BOOKS: '0',
      ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`,
    }).start()
    me = await s.signIn(OWNER)
    await upload(me)
  })
  const upload = async (who: { token: string }) => {
    const r = await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${who.token}` }, body: pdf as BodyInit })
    assert.equal(r.status, 200)
    await r.arrayBuffer()
  }
  afterEach(async () => {
    open()
    await s.stop()
    cable.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(async () => {
    upstream.close()
    await db!.stop()
  })

  it('saves the answer as it was sent, with its new game and session', async () => {
    const t = linked()
    const done = (await events(await ask(t))).at(-1)
    assert.equal(done.type, 'completed')
    await until('saved', async () => (await turns()).length === 1)
    const all = (await s.call('GET', '/v1/library/changes?since=0', undefined, me.token)).body
    assert.deepEqual([all.games[0].title, all.sessions[0].game], ['Root', t.game.id])
    const { usage, ...turn } = all.turns[0]
    assert.deepEqual(turn, {
      id: t.id, session: t.session.id, asked: t.asked, question: 'How many cards?', photos: null, answer: done.result.answer,
      rawText: done.result.rawText, books: [book], rating: null, model: 'claude-sonnet-5-5', deleted: false,
    })
    assert.deepEqual(usage, done.result.usage)

    // The device sends it too, with a rating: still one.
    await s.call('POST', '/v1/library/changes', { turns: [{ ...turn, rating: true }] }, me.token)
    assert.deepEqual((await turns()).map((x) => x.rating), [true])
    // The next question only names what the server has.
    await events(await ask({ id: randomUUID(), asked: '2026-12-26T18:06:00Z', session: { id: t.session.id } }))
    await until('the second', async () => (await turns()).length === 2)
  })

  it('finishes and saves when the client is gone', async () => {
    hold()
    await askAndLeave(linked())
    open()
    await until('saved', async () => (await turns()).length === 1)
    assert.equal((await turns())[0].answer.verdict, 'Two.')
    assert.ok(spent() > 0)
  })

  it('ends without saving when the person stops it, and only they can', async () => {
    hold()
    const friend = await s.join('friend@example.com')
    const t = linked()
    const reply = ask(t).then(events)
    await until('asked', () => asked === 1)
    const stop = async (who: SignedIn) => (await s.call('POST', '/v1/answer/stop', { id: t.id }, who.token)).body
    assert.deepEqual(await stop(friend), { stopped: false })
    assert.deepEqual(await stop(me), { stopped: true })
    open()
    assert.ok(!(await reply).some((e) => e.type === 'completed'))
    await new Promise((r) => setTimeout(r, 100))
    assert.deepEqual(await turns(), [])
    assert.deepEqual(await stop(me), { stopped: false })
  })

  it('answers all the same while the database is down', async () => {
    cable.down = true
    assert.equal((await events(await ask(linked()))).at(-1).type, 'completed')
    // Saving comes after the reply.
    await s.idle()
    cable.down = false
    assert.deepEqual(await turns(), [])
  })

  it('refuses a wrong `save` before paying for an answer', async () => {
    for (const save of [{}, { ...linked(), id: 'x' }, { ...linked(), asked: 'now' }, { ...linked(), session: undefined }, 'yes']) {
      assert.equal((await ask(save)).status, 400)
    }
    assert.equal(asked, 0)
  })

  it('saves nothing without `save`, or for a device', async () => {
    const dev = (await s.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body as { token: string }
    await upload(dev)
    assert.equal((await events(await ask(undefined))).at(-1).type, 'completed')
    assert.equal((await events(await ask(linked(), { token: dev.token }))).at(-1).type, 'completed')
    await new Promise((r) => setTimeout(r, 100))
    assert.deepEqual(await turns(), [])
  })
})
