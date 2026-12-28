import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import pg from 'pg'
import { Store } from '../src/store.ts'
import { AccountServer, DEV_TOKEN, OWNER, type SignedIn } from './support/account-server.ts'
import { Cable } from './support/cable.ts'
import { textPDF } from './support/pdf.ts'
import { testPostgres } from './support/postgres.ts'

// Accounts' books are kept for good (bookArchive.ts); the server's disk is only a cache of them.

const db = await testPostgres()
const pdf = textPDF(['The active player draws two cards, then plays one of them.', 'The game ends when the deck is empty.'])
const id = createHash('sha256').update(pdf).digest('hex')

describe("accounts' books", { skip: !db && 'no Postgres here' }, () => {
  let upstream: Server
  /** Paid calls to index a book. */
  let indexCalls = 0
  let glossaryCalls = 0
  let dir: string
  let cable: Cable
  let direct: string
  let store: Store
  let s: AccountServer
  let me: SignedIn

  const boot = () =>
    new AccountServer(
      cable.url,
      { RULEBOOK_DIR: dir, AUTH_EMAILS_PER_DAY: '1000', ANTHROPIC_BASE_URL: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}` },
      store,
    ).start()
  const http = async (method: string, path: string, token: string, body?: Uint8Array) => {
    const r = await fetch(`${s.base}/v1/rulebooks${path}`, { method, headers: { authorization: `Bearer ${token}` }, body: body as BodyInit | undefined })
    return { status: r.status, bytes: Buffer.from(await r.arrayBuffer()) }
  }
  const upload = (who: { token: string }) => http('PUT', '', who.token, pdf)
  const head = async (who: { token: string }) => (await http('HEAD', `/${id}`, who.token)).status
  const remove = async (who: { token: string }) => assert.equal((await http('DELETE', `/${id}`, who.token)).status, 204)
  const query = async (sql: string): Promise<any[]> => {
    const c = new pg.Client({ connectionString: direct })
    await c.connect()
    try {
      return (await c.query(sql)).rows
    } finally {
      await c.end()
    }
  }
  const stored = async (): Promise<string[]> => (await query('SELECT key FROM files ORDER BY key')).map((r) => r.key.replace(`books/${id}`, ''))
  const until = async (what: string, cond: () => boolean | Promise<boolean>): Promise<void> => {
    for (let i = 0; i < 300; i++) {
      if (await cond()) return
      await new Promise((r) => setTimeout(r, 20))
    }
    assert.fail(`timed out: ${what}`)
  }
  const ALL = ['.index.json', '.json', '.pdf']
  const allStored = () => until('everything stored', async () => (await stored()).join() === ALL.join())
  /** A restart on a disk that lost its books. */
  const newDisk = async () => {
    await s.stop()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
    dir = mkdtempSync(join(tmpdir(), 'ackshually-archive-'))
    s = await boot()
  }

  before(async () => {
    upstream = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      const body = JSON.parse(raw)
      const glossary = 'glossary' in body.output_config.format.schema.properties
      if (glossary) glossaryCalls++
      else indexCalls++
      const value = glossary ? { glossary: [{ says: ['stack'], means: 'deck' }] } : { pages: [1, 2].map((page) => ({ page, topics: [`topic ${page}`], figures: [] })) }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ model: body.model, content: [{ type: 'text', text: JSON.stringify(value) }], usage: { input_tokens: 1, output_tokens: 1 } }))
    })
    await new Promise<void>((r) => upstream.listen(0, '127.0.0.1', r))
  })
  beforeEach(async () => {
    indexCalls = 0
    glossaryCalls = 0
    dir = mkdtempSync(join(tmpdir(), 'ackshually-archive-'))
    direct = await db!.create()
    cable = await new Cable(direct).plug(direct)
    store = new Store(':memory:')
    s = await boot()
    me = await s.signIn(OWNER)
  })
  afterEach(async () => {
    await s.stop()
    cable.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(async () => {
    upstream.close()
    await db!.stop()
  })

  it('comes back when the disk loses it, without a second upload, index or glossary', async () => {
    assert.equal((await upload(me)).status, 200)
    assert.ok((await stored()).includes('.pdf'), 'saved before the reply')
    await allStored()
    await until('the glossary stored', async () => {
      const kept = (await query("SELECT bytes FROM file_chunks WHERE key LIKE '%.index.json'"))[0] as { bytes: Buffer } | undefined
      return !!kept && 'glossary' in JSON.parse(kept.bytes.toString())
    })
    await newDisk()
    assert.equal(await head(me), 200)
    assert.deepEqual((await http('GET', `/${id}/pdf`, me.token)).bytes, Buffer.from(pdf))
    assert.deepEqual(readdirSync(dir).filter((f) => f.startsWith(id)).sort(), ALL.map((x) => id + x))
    await new Promise((r) => setTimeout(r, 100))
    assert.deepEqual([indexCalls, glossaryCalls], [1, 1])
  })

  it('is one copy for everyone, seen only by who uploaded it', async () => {
    await upload(me)
    await allStored()
    const friend = await s.join('friend@example.com')
    assert.equal(await head(friend), 404)
    assert.equal((await http('GET', `/${id}/pdf`, friend.token)).status, 404)
    const ask = { books: [{ id, title: 'Root', role: 'core' }], gameTitle: 'Root', question: 'Draw?' }
    assert.equal((await s.call('POST', '/v1/answer', ask, friend.token)).status, 404)
    assert.equal((await upload(friend)).status, 200)
    assert.equal(await head(friend), 200)
    assert.equal((await stored()).length, 3)

    // One leaves: the other's is untouched. Both gone: so are the files.
    assert.equal((await s.call('DELETE', '/v1/account', undefined, friend.token)).status, 200)
    await until('the friend gone', async () => (await query('SELECT * FROM user_books')).length === 1)
    assert.equal(await head(me), 200)
    assert.equal((await s.call('DELETE', '/v1/account', undefined, me.token)).status, 200)
    await until('files gone', async () => (await stored()).length === 0)
    assert.equal(existsSync(join(dir, `${id}.pdf`)), false)
  })

  it('keeps its id when a device only has the copy with its text', async () => {
    // What OCR leaves: other bytes under the same id.
    const copy = textPDF(['The active player draws two cards, then plays one of them.', 'The game ends when the deck is empty.', 'Read by OCR.'])
    await upload(me)
    await allStored()
    await s.stop()
    writeFileSync(join(dir, `${id}.pdf`), copy)
    s = await boot()
    const friend = await s.join('friend@example.com')
    const put = (who: { token: string }, bytes: Uint8Array) => http('PUT', `/${id}`, who.token, bytes)
    assert.equal((await put(friend, textPDF(['Not this book.']))).status, 409)
    assert.equal(await head(friend), 404)
    const r = await put(friend, copy)
    assert.equal(r.status, 200)
    assert.equal(JSON.parse(r.bytes.toString()).id, id)
    assert.equal(await head(friend), 200)
    // Who has the book already can name it whatever copy it has, and the server keeps its own.
    assert.equal((await put(me, textPDF(['An older copy.']))).status, 200)
    assert.deepEqual((await http('GET', `/${id}/pdf`, me.token)).bytes, Buffer.from(copy))
  })

  it('stays after a removal: deleting only hides', async () => {
    await upload(me)
    await allStored()
    await remove(me)
    assert.equal(existsSync(join(dir, `${id}.pdf`)), false)
    assert.equal(await head(me), 200)
    assert.deepEqual(await stored(), ALL)
  })

  for (const [how, back] of [
    ['opened again', () => head(me)],
    ['uploaded again', async () => (await upload(me)).status],
  ] as const) {
    it(`leaves the disk with its account after it came back, ${how}`, async () => {
      await upload(me)
      await allStored()
      await remove(me)
      assert.equal(await back(), 200)
      assert.ok(existsSync(join(dir, `${id}.pdf`)))
      assert.equal((await s.call('DELETE', '/v1/account', undefined, me.token)).status, 200)
      await until('files gone', async () => (await stored()).length === 0)
      assert.deepEqual(readdirSync(dir).filter((f) => f.startsWith(id)), [])
    })
  }

  it('stays after a removal while the database was down', async () => {
    cable.down = true
    await upload(me)
    await remove(me)
    await s.stop()
    cable.down = false
    s = await boot()
    await until('saved', async () => (await stored()).includes('.pdf'))
    assert.equal(await head(me), 200)
  })

  it('works while the database is down, and is saved later', async () => {
    cable.down = true
    assert.equal((await upload(me)).status, 200)
    assert.equal(await head(me), 200)
    // The only copy: old, but it doesn't expire.
    await until('indexed', () => existsSync(join(dir, `${id}.index.json`)))
    for (const f of readdirSync(dir)) utimesSync(join(dir, f), new Date(0), new Date(0))
    await s.stop()
    assert.equal((await query('SELECT * FROM files')).length, 0)
    s = await boot()
    assert.ok(existsSync(join(dir, `${id}.pdf`)))
    await s.stop()
    cable.down = false
    s = await boot()
    await allStored()
  })

  it('is remembered for a second account that uploads it during an outage', async () => {
    await upload(me)
    await allStored()
    const friend = await s.join('friend@example.com')
    cable.down = true
    assert.equal((await upload(friend)).status, 200)
    await s.stop()
    for (const f of readdirSync(dir)) utimesSync(join(dir, f), new Date(0), new Date(0))
    s = await boot()
    await s.stop()
    cable.down = false
    s = await boot()
    await until('both have it', async () => (await query('SELECT * FROM user_books')).length === 2)
    assert.equal(await head(friend), 200)
  })

  it('expires from the disk once saved, and is saved again if the store loses it', async () => {
    await upload(me)
    await allStored()
    await s.stop()
    await query('DELETE FROM files')
    s = await boot()
    await allStored()
    await s.stop()
    for (const f of readdirSync(dir)) utimesSync(join(dir, f), new Date(0), new Date(0))
    s = await boot()
    assert.equal(existsSync(join(dir, `${id}.pdf`)), false)
    assert.equal(await head(me), 200)
  })

  it("leaves devices as they were: any book that's here, none kept", async () => {
    const dev = (await s.call('POST', '/v1/auth/dev', { token: DEV_TOKEN })).body as { token: string }
    assert.equal((await upload(dev)).status, 200)
    await until('indexed', () => existsSync(join(dir, `${id}.index.json`)))
    assert.deepEqual(await stored(), [])
    await upload(me)
    await remove(dev)
    assert.equal(await head(me), 200)
    assert.equal(await head(dev), 200)
  })
})
