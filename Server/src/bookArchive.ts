import { createHash } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { subjectUser } from './accounts.ts'
import type { BookClaims } from './bookClaims.ts'
import type { BookDisk } from './bookDisk.ts'
import type { FileStore } from './fileStore.ts'
import type { Postgres } from './postgres.ts'
import { starterPDF } from './starter.ts'

// The books of accounts, kept for good (#141): which account has which book (`user_books`), and one copy of each book's
// files in the file store. The disk (bookDisk.ts) is a cache of it: a book that isn't there any more comes back from here.
// Books only devices have (App Attest, without an account) aren't kept here; they expire from the disk as before.
//
// The disk's claims (bookClaims.ts) say what still has to be saved, so a save that failed is done again later
// (`catchUp`: at start, then every hour). Saves and removals run one at a time, in order.
//
// Removing a book never removes it from here: deleting only hides (#141). Its files go when the last account that has it
// is deleted.

type Log = (fields: Record<string, unknown>) => void
const PREFIX = 'books/'
const PARTS = ['.pdf', '.json', '.index.json'] as const
const key = (book: string, part: string): string => `${PREFIX}${book}${part}`

export class BookArchive {
  private readonly pg: Postgres
  private readonly files: FileStore
  private readonly db: DatabaseSync
  private readonly claims: BookClaims
  private readonly disk: BookDisk
  private readonly log: Log
  private queue: Promise<unknown> = Promise.resolve()
  private readonly restoring = new Map<string, Promise<boolean>>()

  constructor(o: { pg: Postgres; files: FileStore; db: DatabaseSync; claims: BookClaims; disk: BookDisk; log: Log }) {
    this.pg = o.pg
    this.files = o.files
    this.db = o.db
    this.claims = o.claims
    this.disk = o.disk
    this.log = o.log
    // What each stored file was when it was saved, so that only changes are sent.
    this.db.exec('CREATE TABLE IF NOT EXISTS saved_files (key TEXT PRIMARY KEY, sha TEXT NOT NULL) WITHOUT ROWID')
    // Which accounts are known by the database to have a book.
    this.db.exec('CREATE TABLE IF NOT EXISTS saved_owners (subject TEXT NOT NULL, book TEXT NOT NULL, PRIMARY KEY (subject, book)) WITHOUT ROWID')
  }

  /** One at a time. A failure is logged, and `catchUp` tries again. */
  private run(what: string, work: () => Promise<void>): Promise<void> {
    const done = this.queue.then(work).catch((e: unknown) => this.log({ event: 'book_archive_failed', what, error: String((e as Error).message ?? e).slice(0, 300) }))
    this.queue = done
    return done
  }

  /** Resolves when everything asked for so far is done. */
  settled(): Promise<unknown> {
    return this.queue
  }

  /** The account has the book: as far as this server knows, else as the database does. */
  async has(book: string, subject: string): Promise<boolean> {
    if (this.claims.has(book, subject)) return true
    const user = subjectUser(subject)
    if (!user) return false
    return this.pg.tx(async (db) => (await db.query('SELECT 1 FROM user_books WHERE user_id = $1 AND book = $2', [user, book])).rowCount === 1)
  }

  /** Saves the book for the accounts that have it: who they are, and its files that changed. */
  save(book: string): Promise<void> {
    if (!this.claims.subjects(book).some(subjectUser)) return Promise.resolve()
    return this.run('save', () => this.saveNow(book))
  }

  private async saveNow(book: string): Promise<void> {
    // Now, not when it was asked for: the book may have been removed meanwhile.
    const owners = this.claims.subjects(book).filter(subjectUser)
    const users = owners.map((s) => subjectUser(s)!)
    if (!users.length) return
    const kept = await this.pg.tx(async (db) => {
      // An account that's gone has no row to refer to.
      await db.query('INSERT INTO user_books (user_id, book) SELECT id, $2 FROM users WHERE id = ANY($1::uuid[]) ON CONFLICT DO NOTHING', [users, book])
      return (await db.query('SELECT 1 FROM user_books WHERE book = $1 LIMIT 1', [book])).rowCount === 1
    })
    for (const s of owners) this.db.prepare('INSERT OR IGNORE INTO saved_owners (subject, book) VALUES (?, ?)').run(s, book)
    if (!kept) return
    for (const part of PARTS) {
      const bytes = this.disk.read(book, part)
      if (!bytes) continue
      const sha = createHash('sha256').update(bytes).digest('hex')
      if (this.savedSha(key(book, part)) === sha) continue
      await this.files.put(key(book, part), bytes)
      this.noteSaved(key(book, part), sha)
    }
  }

  private savedSha(k: string): string | undefined {
    return (this.db.prepare('SELECT sha FROM saved_files WHERE key = ?').get(k) as { sha: string } | undefined)?.sha
  }

  private noteSaved(k: string, sha: string): void {
    this.db.prepare('INSERT INTO saved_files (key, sha) VALUES (?, ?) ON CONFLICT DO UPDATE SET sha = excluded.sha').run(k, sha)
  }

  /** The database misses something only this server knows: that an account has the book, or its PDF as it is now. */
  private unsaved(book: string): boolean {
    const owners = this.claims.subjects(book).filter(subjectUser)
    if (!owners.length) return false
    const known = this.db.prepare('SELECT 1 FROM saved_owners WHERE subject = ? AND book = ?')
    if (owners.some((s) => !known.get(s, book))) return true
    const pdf = this.disk.read(book, '.pdf')
    return pdf !== undefined && this.savedSha(key(book, '.pdf')) !== createHash('sha256').update(pdf).digest('hex')
  }

  /** The disk may forget this book: it's saved, or no account has it. */
  mayExpire(book: string): boolean {
    return !this.unsaved(book)
  }

  /** Brings the book's files back to the disk. False when the store doesn't have it. */
  restore(book: string): Promise<boolean> {
    let p = this.restoring.get(book)
    if (!p) {
      p = this.restoreNow(book).finally(() => this.restoring.delete(book))
      this.restoring.set(book, p)
    }
    return p
  }

  private async restoreNow(book: string): Promise<boolean> {
    const found = await Promise.all(PARTS.map((part) => this.files.get(key(book, part))))
    if (!found[0]) {
      // The starter game's book comes with the server; it's saved like the others once someone has opened it.
      const starter = starterPDF(book)
      if (!starter) return false
      if (!this.disk.has(book)) this.disk.writePart(book, '.pdf', starter)
      return true
    }
    // Someone may have uploaded it meanwhile.
    if (this.disk.has(book)) return true
    // The PDF last: the book is there once its PDF is.
    for (const i of [1, 2, 0]) {
      const bytes = found[i]
      if (!bytes) continue
      this.disk.writePart(book, PARTS[i]!, bytes)
      this.noteSaved(key(book, PARTS[i]!), createHash('sha256').update(bytes).digest('hex'))
    }
    this.log({ event: 'book_restored', id: book.slice(0, 12), bytes: found[0].length })
    return true
  }

  /** The account is deleted: so are the files only it had. */
  forget(subject: string): Promise<void> {
    this.db.prepare('DELETE FROM saved_owners WHERE subject = ?').run(subject)
    return this.collect()
  }

  /** Deletes the files of books no account has any more. */
  collect(): Promise<void> {
    return this.run('collect', () => this.collectNow())
  }

  private async collectNow(): Promise<void> {
    const keys = (await this.files.list(PREFIX)).map((f) => f.key)
    const bookOf = (k: string): string => k.slice(PREFIX.length, PREFIX.length + 64)
    const books = [...new Set(keys.map(bookOf))]
    if (!books.length) return
    const used = await this.pg.tx(async (db) => new Set((await db.query<{ book: string }>('SELECT DISTINCT book FROM user_books WHERE book = ANY($1)', [books])).rows.map((r) => r.book)))
    const gone = keys.filter((k) => !used.has(bookOf(k)))
    if (!gone.length) return
    await this.files.delete(gone)
    for (const k of gone) this.db.prepare('DELETE FROM saved_files WHERE key = ?').run(k)
    this.log({ event: 'book_files_deleted', count: gone.length })
  }

  /** Whatever a failure or a restart left undone. */
  async catchUp(): Promise<void> {
    // The store may have lost files since they were saved (a restored backup, another store): those are saved again.
    await this.run('check', async () => {
      const there = new Set((await this.files.list(PREFIX)).map((f) => f.key))
      for (const { key: k } of this.db.prepare('SELECT key FROM saved_files').all() as { key: string }[]) {
        if (!there.has(k)) this.db.prepare('DELETE FROM saved_files WHERE key = ?').run(k)
      }
    })
    for (const book of this.claims.books()) if (this.disk.has(book)) await this.save(book)
    await this.collect()
  }
}
