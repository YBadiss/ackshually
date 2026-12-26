import type { FileStore, StoredFile } from './fileStore.ts'
import type { Postgres } from './postgres.ts'

/** The database server has little memory: a file goes through it in pieces of this size. */
const CHUNK_BYTES = 1024 * 1024

/** The file store in Postgres: enough while there are a few GB (docs/decisions/2026-12-26-pdfs-in-postgres.md). */
export class PostgresFiles implements FileStore {
  private readonly pg: Postgres

  constructor(pg: Postgres) {
    this.pg = pg
  }

  async put(key: string, bytes: Uint8Array): Promise<void> {
    await this.pg.tx(async (db) => {
      await db.query('INSERT INTO files (key, size) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET size = EXCLUDED.size, updated = now()', [key, bytes.length])
      await db.query('DELETE FROM file_chunks WHERE key = $1', [key])
      for (let n = 0; n * CHUNK_BYTES < bytes.length; n++) {
        const piece = bytes.subarray(n * CHUNK_BYTES, (n + 1) * CHUNK_BYTES)
        await db.query('INSERT INTO file_chunks (key, n, bytes) VALUES ($1, $2, $3)', [key, n, Buffer.from(piece.buffer, piece.byteOffset, piece.length)])
      }
    })
  }

  async get(key: string): Promise<Uint8Array | undefined> {
    // One snapshot: the file can be replaced while its pieces are read.
    return this.pg.tx(async (db) => {
      const file = (await db.query<{ size: string }>('SELECT size FROM files WHERE key = $1', [key])).rows[0]
      if (!file) return undefined
      const bytes = new Uint8Array(Number(file.size))
      for (let n = 0; n * CHUNK_BYTES < bytes.length; n++) {
        const piece = (await db.query<{ bytes: Buffer }>('SELECT bytes FROM file_chunks WHERE key = $1 AND n = $2', [key, n])).rows[0]
        if (!piece) throw new Error(`A piece of ${key} is missing`)
        bytes.set(piece.bytes, n * CHUNK_BYTES)
      }
      return bytes
    }, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  }

  async delete(keys: string[]): Promise<void> {
    if (keys.length) await this.pg.tx((db) => db.query('DELETE FROM files WHERE key = ANY($1)', [keys]))
  }

  async list(prefix: string): Promise<StoredFile[]> {
    return this.pg.tx(async (db) => (await db.query<{ key: string; size: string; updated: Date }>('SELECT key, size, updated FROM files WHERE starts_with(key, $1) ORDER BY key', [prefix])).rows.map((r) => ({ ...r, size: Number(r.size) })))
  }
}
