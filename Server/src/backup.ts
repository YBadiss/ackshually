import { createReadStream, createWriteStream, existsSync, mkdirSync, openSync, closeSync, fsyncSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createGunzip, createGzip } from 'node:zlib'
import type { FileStore } from './fileStore.ts'
import type { Postgres, Queryable } from './postgres.ts'

// A second copy of the accounts' data, on the server's own disk, in case the database provider loses it (#141). Every
// day: all the rows in one file (`db-<time>.jsonl.gz`, kept 30 days), and the stored files that changed (`files/`).
// scripts/restore.ts puts them into an empty database. Our own format: pg_dump must be as new as the server, and the
// droplet's isn't.
//
//   {"backup":1,"made":…,"migrations":[…]}     the schema the rows fit
//   {"table":"users","row":{…}}                a line per row, a table after the ones it refers to
//   {"end":true,"rows":n}                      missing: the file is cut short

const DAY = 86_400_000
/** Not rows to copy: the schema's own list, and the file store's tables, whose files are copied one by one. */
const SKIPPED = ['migrations', 'files', 'file_chunks']
const NAME = /^db-(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ)\.jsonl\.gz$/
const KEY = /^[\w-]+(\/[\w-][\w.-]*)+$/

type Log = (fields: Record<string, unknown>) => void

interface Table {
  name: string
  /** Refers to itself: its rows go back in one statement. */
  selfReferring: boolean
}

/** Every table with rows to keep, each after the ones it refers to. */
async function tables(db: Queryable): Promise<Table[]> {
  const names = (await db.query<{ name: string }>(`SELECT relname AS name FROM pg_class WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname <> ALL($1) ORDER BY 1`, [SKIPPED])).rows.map((r) => r.name)
  const refs = (
    await db.query<{ child: string; parent: string }>(
      `SELECT c.relname AS child, p.relname AS parent FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
       WHERE k.contype = 'f' AND c.relnamespace = 'public'::regnamespace`,
    )
  ).rows
  const done: Table[] = []
  while (done.length < names.length) {
    const next = names.find((n) => !done.some((d) => d.name === n) && refs.every((r) => r.child !== n || r.parent === n || done.some((d) => d.name === r.parent)))
    if (!next) throw new Error('Tables that refer to each other in a circle')
    done.push({ name: next, selfReferring: refs.some((r) => r.child === next && r.parent === next) })
  }
  return done
}

/** The backup's lines, one row at a time, all as of the same moment. */
async function* lines(db: Queryable, made: Date): AsyncGenerator<string> {
  const migrations = (await db.query<{ name: string }>('SELECT name FROM migrations ORDER BY name')).rows.map((r) => r.name)
  yield JSON.stringify({ backup: 1, made: made.toISOString(), migrations }) + '\n'
  let n = 0
  for (const t of await tables(db)) {
    await db.query(`DECLARE backup_rows NO SCROLL CURSOR FOR SELECT row_to_json(t)::text AS row FROM "${t.name}" t`)
    for (;;) {
      const { rows } = await db.query<{ row: string }>('FETCH 100 FROM backup_rows')
      if (!rows.length) break
      // Postgres's own JSON, untouched: JavaScript would round big numbers and cut microseconds.
      for (const r of rows) yield `{"table":${JSON.stringify(t.name)},"row":${r.row}}\n`
      n += rows.length
    }
    await db.query('CLOSE backup_rows')
  }
  yield JSON.stringify({ end: true, rows: n }) + '\n'
}

interface Header {
  made: string
  migrations: string[]
}

/** Reads a backup to its end; throws when it's damaged or cut short. */
async function read(file: string, onRow: (table: string, row: string) => Promise<void> | void, onHeader: (h: Header) => Promise<void> | void = () => {}): Promise<number> {
  const source = createReadStream(file)
  const gunzip = createGunzip()
  const unzipped = pipeline(source, gunzip)
  unzipped.catch(() => {})
  let header = false
  let n = 0
  let end: number | undefined
  for await (const line of createInterface({ input: gunzip, crlfDelay: Infinity })) {
    if (!header) {
      const h = JSON.parse(line) as Header & { backup?: number }
      if (h.backup !== 1) throw new Error('Not a backup')
      await onHeader(h)
      header = true
      continue
    }
    const row = /^\{"table":"(\w+)","row":(.*)\}$/.exec(line)
    if (row) {
      await onRow(row[1]!, row[2]!)
      n++
    } else end = (JSON.parse(line) as { rows: number }).rows
  }
  await unzipped
  if (end !== n) throw new Error(`The backup is cut short: ${n} rows of ${end ?? '?'}`)
  return n
}

export class Backups {
  private readonly pg: Postgres
  private readonly files: FileStore
  private readonly dir: string
  private readonly days: number
  private readonly now: () => number
  private readonly log: Log
  private readonly onStale: (days: number) => Promise<void>
  private running: Promise<void> | undefined
  private warned = 0
  private readonly started: number

  constructor(o: { pg: Postgres; files: FileStore; dir: string; days: number; now?: () => number; log: Log; onStale?: (days: number) => Promise<void> }) {
    this.pg = o.pg
    this.files = o.files
    this.dir = o.dir
    this.days = o.days
    this.now = o.now ?? Date.now
    this.log = o.log
    this.onStale = o.onStale ?? (async () => {})
    this.started = this.now()
    mkdirSync(this.dir, { recursive: true, mode: 0o700 })
  }

  /** The rows' backups, oldest first. */
  private made(): { file: string; at: number }[] {
    return readdirSync(this.dir)
      .flatMap((f) => {
        const m = NAME.exec(f)
        return m ? [{ file: join(this.dir, f), at: Date.parse(m[1]!.replace(/T(\d\d)-(\d\d)-(\d\d)Z/, 'T$1:$2:$3Z')) }] : []
      })
      .sort((a, b) => a.at - b.at)
  }

  /** Called every hour: makes the day's backup if it isn't there, and tells someone when none has worked for 2 days. */
  async tick(): Promise<void> {
    const last = this.made().at(-1)?.at ?? 0
    if (this.now() - last < DAY - 60_000) return
    try {
      await this.run()
    } catch (e) {
      this.log({ event: 'backup_failed', error: String((e as Error).message ?? e).slice(0, 300) })
      const since = Math.max(last, last ? 0 : this.started)
      if (this.now() - since < 2 * DAY || this.now() - this.warned < DAY) return
      this.warned = this.now()
      await this.onStale(Math.floor((this.now() - since) / DAY)).catch((x: unknown) => this.log({ event: 'email_failed', error: String(x) }))
    }
  }

  /** One at a time. */
  run(): Promise<void> {
    this.running ??= this.runNow().finally(() => (this.running = undefined))
    return this.running
  }

  private async runNow(): Promise<void> {
    const t0 = performance.now()
    // The files first: the rows' file is what says the day is done.
    const copied = await this.copyFiles()
    const made = new Date(Math.floor(this.now() / 1000) * 1000)
    const file = join(this.dir, `db-${made.toISOString().replace('.000Z', 'Z').replaceAll(':', '-')}.jsonl.gz`)
    const tmp = `${file}.tmp`
    let rows: number
    try {
      await this.pg.tx((db) => pipeline(Readable.from(lines(db, made)), createGzip(), createWriteStream(tmp, { mode: 0o600 })), 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      const fd = openSync(tmp, 'r+')
      fsyncSync(fd)
      closeSync(fd)
      rows = await read(tmp, () => {})
      renameSync(tmp, file)
    } catch (e) {
      rmSync(tmp, { force: true })
      throw e
    }
    for (const b of this.made()) if (b.file !== file && this.now() - b.at > this.days * DAY) rmSync(b.file)
    this.log({ event: 'backup', rows, bytes: statSync(file).size, ...copied, durationMs: Math.round(performance.now() - t0) })
  }

  /** Copies the stored files that are new or changed. One that's gone from the store stays as long as a backup does. */
  private async copyFiles(): Promise<{ files: number; copied: number }> {
    const root = join(this.dir, 'files')
    const goneFile = join(this.dir, 'gone.json')
    mkdirSync(root, { recursive: true, mode: 0o700 })
    const gone: Record<string, number> = existsSync(goneFile) ? JSON.parse(readFileSync(goneFile, 'utf8')) : {}
    const stored = await this.files.list('')
    let copied = 0
    for (const f of stored) {
      if (!KEY.test(f.key)) throw new Error(`A key that can't be a file name: ${f.key.slice(0, 80)}`)
      const path = join(root, f.key)
      const at = Math.floor(f.updated.getTime() / 1000)
      if (existsSync(path) && Math.floor(statSync(path).mtimeMs / 1000) === at && statSync(path).size === f.size) continue
      const bytes = await this.files.get(f.key)
      // Deleted meanwhile.
      if (!bytes) continue
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
      writeFileSync(`${path}.tmp`, bytes, { mode: 0o600, flush: true })
      utimesSync(`${path}.tmp`, at, at)
      renameSync(`${path}.tmp`, path)
      copied++
    }
    const here = new Set(stored.map((f) => f.key))
    for (const key of localFiles(root)) {
      if (here.has(key)) delete gone[key]
      else if (this.now() - (gone[key] ??= this.now()) > this.days * DAY) {
        rmSync(join(root, key))
        delete gone[key]
      }
    }
    writeFileSync(goneFile, JSON.stringify(gone), { mode: 0o600 })
    return { files: stored.length, copied }
  }
}

const localFiles = (root: string): string[] =>
  existsSync(root)
    ? readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !f.name.endsWith('.tmp'))
        .map((f) => join(f.parentPath, f.name).slice(root.length + 1))
    : []

/** What restoring needs to know before the database is made: the schema the rows fit. */
export async function backupHeader(file: string): Promise<Header> {
  let header: Header | undefined
  await read(file, () => {}, (h) => void (header = h))
  return header!
}

/** Puts a backup into a database that only has its schema (`Postgres` limited to the backup's migrations). All the rows
 *  or none; then the files. */
export async function restore(o: { pg: Postgres; files: FileStore; file: string }): Promise<{ rows: number; files: number; missing: string[] }> {
  const rows = await o.pg.tx(async (db) => {
    const known = new Map((await tables(db)).map((t) => [t.name, t]))
    for (const t of known.keys()) if ((await db.query(`SELECT 1 FROM "${t}" LIMIT 1`)).rowCount) throw new Error(`The database isn't empty: ${t} has rows`)
    let table: Table | undefined
    let batch: string[] = []
    let bytes = 0
    const flush = async (): Promise<void> => {
      if (table && batch.length) await db.query(`INSERT INTO "${table.name}" SELECT * FROM json_populate_recordset(NULL::"${table.name}", $1::json)`, [`[${batch.join(',')}]`])
      batch = []
      bytes = 0
    }
    const n = await read(o.file, async (name, row) => {
      if (name !== table?.name || (!table.selfReferring && bytes > 4 * 1024 * 1024)) {
        await flush()
        table = known.get(name)
        if (!table) throw new Error(`No table ${name}`)
      }
      batch.push(row)
      bytes += row.length
    })
    await flush()
    return n
  })
  const root = join(dirname(o.file), 'files')
  const keys = localFiles(root)
  for (const key of keys) await o.files.put(key, readFileSync(join(root, key)))
  // Books an account has without their PDF here.
  const books = await o.pg.tx(async (db) => (await db.query<{ book: string }>('SELECT DISTINCT book FROM user_books')).rows.map((r) => r.book))
  return { rows, files: keys.length, missing: books.filter((b) => !keys.includes(`books/${b}.pdf`)) }
}
