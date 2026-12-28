import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, beforeEach, describe, it } from 'node:test'
import { promisify } from 'node:util'
import { gunzipSync, gzipSync } from 'node:zlib'
import pg from 'pg'
import { Backups } from '../src/backup.ts'
import { Postgres } from '../src/postgres.ts'
import { PostgresFiles } from '../src/postgresFiles.ts'
import { AccountServer, OWNER } from './support/account-server.ts'
import { Cable } from './support/cable.ts'
import { textPDF } from './support/pdf.ts'
import { testPostgres } from './support/postgres.ts'

// The accounts' daily backup, and what matters about it: a new server on the restored database works.

const db = await testPostgres()
const DAY = 86_400_000
const pdf = textPDF(['The game ends when the deck is empty.'])
const id = createHash('sha256').update(pdf).digest('hex')

describe('backups', { skip: !db && 'no Postgres here' }, () => {
  let url: string
  let cable: Cable
  let dir: string
  let conn: Postgres
  let files: PostgresFiles
  let clock: number
  let stale: number[]
  let logs: Record<string, unknown>[]
  let b: Backups

  beforeEach(async () => {
    url = await db!.create()
    cable = await new Cable(url).plug(url)
    dir = mkdtempSync(join(tmpdir(), 'ackshually-backup-'))
    conn = new Postgres(cable.url, () => {})
    await conn.ready()
    files = new PostgresFiles(conn)
    clock = Date.parse('2026-12-26T03:00:00Z')
    stale = []
    logs = []
    b = make()
  })
  const make = () => new Backups({ pg: conn, files, dir, days: 30, now: () => clock, log: (f) => logs.push(f), onStale: async (d) => void stale.push(d) })
  afterEach(async () => {
    await conn.close()
    cable.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  after(() => db!.stop())

  const dumps = () => readdirSync(dir).filter((f) => f.startsWith('db-')).sort()
  const query = async (u: string, sql: string): Promise<any[]> => {
    const c = new pg.Client({ connectionString: u })
    await c.connect()
    try {
      return (await c.query(sql)).rows
    } finally {
      await c.end()
    }
  }
  const everything = async (u: string): Promise<Record<string, string[]>> => {
    const names = (await query(u, `SELECT relname FROM pg_class WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname NOT IN ('migrations', 'files') ORDER BY 1`)).map((r) => r.relname as string)
    const out: Record<string, string[]> = {}
    for (const n of names) out[n] = (await query(u, `SELECT t::text AS row FROM ${n} t ORDER BY 1`)).map((r) => r.row)
    return out
  }
  const restoreTo = (u: string, file = join(dir, dumps().at(-1)!)) =>
    promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', join(import.meta.dirname, '../scripts/restore.ts'), file], { env: { ...process.env, DATABASE_URL: u } }).then(
      (r) => ({ ok: true, out: r.stdout }),
      (e: { stdout: string; stderr: string }) => ({ ok: false, out: e.stdout + e.stderr }),
    )

  it('restores into a new database that a server then runs on, with nothing lost', async () => {
    const books = mkdtempSync(join(tmpdir(), 'ackshually-backup-books-'))
    const s = await new AccountServer(url, { RULEBOOK_DIR: books, INDEX_BOOKS: '0' }).start()
    const me = await s.signIn(OWNER)
    const friend = await s.join('friend@example.com')
    assert.equal((await fetch(`${s.base}/v1/rulebooks`, { method: 'PUT', headers: { authorization: `Bearer ${me.token}` }, body: pdf as BodyInit })).status, 200)
    const ref = { id, title: 'Règles "à lire" \\ \n 🎲', role: 'core', ticked: true, language: 'fr' }
    const game = { id: randomUUID(), title: 'Root', added: '2026-12-01T10:00:00.123Z', lastOpened: '2026-12-02T10:00:00Z', books: [ref] }
    const session = { id: randomUUID(), game: game.id, started: '2026-12-02T18:00:00Z', books: [ref] }
    const turn = { id: randomUUID(), session: session.id, asked: '2026-12-02T18:05:00Z', question: 'Quand ?', answer: { verdict: 'x'.repeat(3000), n: 0.1 }, rawText: '{"a":"\\u00e9"}', books: [id], rating: false }
    assert.deepEqual((await s.call('POST', '/v1/library/changes', { games: [game], sessions: [session], turns: Array.from({ length: 250 }, () => ({ ...turn, id: randomUUID() })) }, me.token)).body.rejected, [])
    const library = (await s.call('GET', '/v1/library/changes?since=0', undefined, me.token)).body
    await b.run()
    await s.stop()

    const target = await db!.create()
    const r = await restoreTo(target)
    assert.ok(r.ok, r.out)
    assert.deepEqual(await everything(target), await everything(url))

    // On an empty disk, with the devices still signed in.
    rmSync(books, { recursive: true, force: true, maxRetries: 5 })
    const s2 = await new AccountServer(target, { RULEBOOK_DIR: books, INDEX_BOOKS: '0' }).start()
    const again = (await s2.call('POST', '/v1/auth/refresh', { refreshToken: me.refreshToken })).body
    assert.deepEqual((await s2.call('GET', '/v1/library/changes?since=0', undefined, again.token)).body, library)
    const got = await fetch(`${s2.base}/v1/rulebooks/${id}/pdf`, { headers: { authorization: `Bearer ${again.token}` } })
    assert.deepEqual(Buffer.from(await got.arrayBuffer()), Buffer.from(pdf))
    assert.equal((await s2.call('POST', '/v1/auth/refresh', { refreshToken: friend.refreshToken })).status, 200)
    await s2.stop()
    rmSync(books, { recursive: true, force: true, maxRetries: 5 })
  })

  it('refuses a database with rows in it, and a damaged or cut backup, changing nothing', async () => {
    await query(url, `INSERT INTO users (id, email) SELECT gen_random_uuid(), 'u' || i || '@example.com' FROM generate_series(1, 300) i`)
    await b.run()
    const file = join(dir, dumps()[0]!)
    const full = await restoreTo(url)
    assert.ok(!full.ok && /isn't empty/.test(full.out), full.out)

    const target = await db!.create()
    const text = gunzipSync(readFileSync(file)).toString()
    const cut = join(dir, 'cut.jsonl.gz')
    writeFileSync(cut, gzipSync(text.split('\n').slice(0, 200).join('\n')))
    const short = await restoreTo(target, cut)
    assert.ok(!short.ok && /cut short/.test(short.out), short.out)
    writeFileSync(cut, readFileSync(file).subarray(0, 2000))
    assert.equal((await restoreTo(target, cut)).ok, false)
    assert.equal((await restoreTo(target, file)).ok, true, 'still empty')
    assert.equal((await query(target, 'SELECT * FROM users')).length, 300)
  })

  it('restores a backup made before the latest migrations', async () => {
    await query(url, `DROP TABLE user_books, files, file_chunks; DELETE FROM migrations WHERE name LIKE '002%'; INSERT INTO users (id, email) VALUES (gen_random_uuid(), 'a@example.com')`)
    files.list = async () => []
    await b.run()
    const target = await db!.create()
    // Restoring stops at the backup's schema; the server then brings it up to date.
    await restoreTo(target)
    const s = await new AccountServer(target).start()
    await s.signIn(OWNER)
    await s.stop()
    assert.equal((await query(target, 'SELECT * FROM users')).length, 2)
    assert.equal((await query(target, 'SELECT * FROM user_books')).length, 0)
  })

  it('makes one a day, also across restarts, and keeps 30 days', async () => {
    await b.tick()
    await b.tick()
    clock += DAY / 2
    await make().tick()
    assert.equal(dumps().length, 1)
    // Looked at every hour, as the server does.
    for (let h = 0; h < 35 * 24; h++) {
      clock += DAY / 24
      await b.tick()
    }
    assert.equal(dumps().length, 31)
    clock += 40 * DAY
    await b.tick()
    assert.equal(dumps().length, 1)
  })

  it('copies only files that changed, and keeps a deleted one for 30 days', async () => {
    const at = (k: string) => join(dir, 'files', k)
    await files.put('books/a.pdf', new Uint8Array([1]))
    await files.put('books/b.pdf', new Uint8Array([2]))
    await b.run()
    assert.equal(logs.at(-1)!.copied, 2)
    assert.equal(statSync(at('books/a.pdf')).mode & 0o077, 0)
    await new Promise((r) => setTimeout(r, 1100))
    await files.put('books/a.pdf', new Uint8Array([3]))
    await files.delete(['books/b.pdf'])
    clock += DAY
    await b.run()
    assert.equal(logs.at(-1)!.copied, 1)
    assert.deepEqual([...readFileSync(at('books/a.pdf'))], [3])
    clock += 29 * DAY
    await b.run()
    assert.ok(existsSync(at('books/b.pdf')))
    clock += 2 * DAY
    await b.run()
    assert.ok(!existsSync(at('books/b.pdf')) && existsSync(at('books/a.pdf')))
  })

  it('leaves nothing half-written when the database is down, tries again, and says so once a day after two', async () => {
    await b.tick()
    cable.down = true
    clock += DAY
    await b.tick()
    assert.equal(logs.at(-1)!.event, 'backup_failed')
    assert.deepEqual(stale, [])
    clock += DAY
    await b.tick()
    clock += DAY / 24
    await b.tick()
    assert.deepEqual(stale, [2])
    clock += DAY
    await b.tick()
    assert.deepEqual(stale, [2, 3])
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.tmp')), [])
    cable.down = false
    await b.tick()
    assert.equal(dumps().length, 2)
  })
})
