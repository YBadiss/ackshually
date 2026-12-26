import { readdirSync, readFileSync } from 'node:fs'
import pg from 'pg'
import { HttpError } from './engine.ts'

// Postgres: accounts and libraries (#141). Everything else (usage, caps, device keys, short-lived sessions) stays in
// SQLite, so answers keep working when this database doesn't. Off without DATABASE_URL.

export type Queryable = Pick<pg.ClientBase, 'query'>

const LOCAL = new Set(['localhost', '127.0.0.1', '::1', '[::1]', ''])

/** Pool options for a connection string. TLS is always verified, except on this machine: whatever `ssl…` parameters
 *  the string has are dropped, so a copied string can't turn the check off. */
export function poolConfig(connectionString: string): pg.PoolConfig {
  const url = new URL(connectionString)
  for (const key of [...url.searchParams.keys()]) if (key.startsWith('ssl')) url.searchParams.delete(key)
  return {
    connectionString: url.toString(),
    ssl: LOCAL.has(url.hostname) ? false : { rejectUnauthorized: true },
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    query_timeout: 15_000,
  }
}

const unavailable = (): HttpError => new HttpError(503, 'api_error', 'The library is unavailable, try again shortly', { code: 'library_unavailable' })

/** The database couldn't be reached or stopped answering (as opposed to a query it refused). */
export function isOutage(e: unknown): boolean {
  if (e instanceof AggregateError) return e.errors.some(isOutage)
  const { code, message } = e as { code?: string; message?: string }
  // 08: connection; 53: out of resources (too many connections); 57P: shutting down.
  if (code && /^(08...|53...|57P..|ECONN\w+|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|EPIPE|EHOSTUNREACH|ENETUNREACH)$/.test(code)) return true
  return /timeout|Connection terminated|not queryable/i.test(message ?? '')
}

export class Postgres {
  private readonly pool: pg.Pool
  private readonly log: (fields: Record<string, unknown>) => void
  private migrated: Promise<void> | undefined
  private readonly only: string[] | undefined

  /** `only`: just these migrations, for a backup made before the others (backup.ts). */
  constructor(connectionString: string, log: (fields: Record<string, unknown>) => void, only?: string[]) {
    this.only = only
    this.pool = new pg.Pool(poolConfig(connectionString))
    this.log = log
    // A connection that breaks emits an error, which would end the process if nobody listened: the pool listens for
    // idle ones only, so each connection gets its own listener too. The query under way fails by itself.
    this.pool.on('error', (e) => log({ event: 'postgres_error', error: e.message }))
    this.pool.on('connect', (client) => client.on('error', () => {}))
  }

  /** Migrates once; after a failure, the next call tries again. */
  ready(): Promise<void> {
    this.migrated ??= this.migrate().catch((e: unknown) => {
      this.migrated = undefined
      throw e
    })
    return this.migrated
  }

  private async migrate(): Promise<void> {
    const dir = new URL('./migrations/', import.meta.url)
    const files = readdirSync(dir).filter((f) => /^\d{3}-.+\.sql$/.test(f) && (this.only?.includes(f) ?? true)).sort()
    if (this.only && files.length !== this.only.length) throw new Error('This backup needs a newer server')
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      // Two servers starting at once (a deploy): one migrates, the other waits.
      await client.query('SELECT pg_advisory_xact_lock(141141)')
      await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied timestamptz NOT NULL DEFAULT now())')
      const done = new Set((await client.query<{ name: string }>('SELECT name FROM migrations')).rows.map((r) => r.name))
      for (const f of files) {
        if (done.has(f)) continue
        await client.query(readFileSync(new URL(f, dir), 'utf8'))
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [f])
        this.log({ event: 'migrated', name: f })
      }
      await client.query('COMMIT')
      client.release()
    } catch (e) {
      client.release(true)
      throw e
    }
  }

  /** Runs `work` in one transaction. An outage becomes a 503 the app can tell from a refusal. */
  async tx<T>(work: (db: Queryable) => Promise<T>, begin = 'BEGIN'): Promise<T> {
    let client: pg.PoolClient | undefined
    try {
      await this.ready()
      client = await this.pool.connect()
      await client.query(begin)
      const result = await work(client)
      await client.query('COMMIT')
      client.release()
      return result
    } catch (e) {
      const outage = !(e instanceof HttpError) && isOutage(e)
      if (client) {
        // A connection in an unknown state isn't reused.
        const clean = !outage && (await client.query('ROLLBACK').then(() => true, () => false))
        client.release(!clean)
      }
      if (!outage) throw e
      this.log({ event: 'postgres_error', error: String((e as Error).message ?? e) })
      throw unavailable()
    }
  }

  close(): Promise<void> {
    return this.pool.end()
  }
}
