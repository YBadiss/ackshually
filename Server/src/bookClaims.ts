import type { DatabaseSync } from 'node:sqlite'
import type { Subject } from './sessions.ts'

// Who has each rulebook (#132, docs/decisions/2026-12-26-book-claims.md). The server keeps one copy per PDF, shared by
// everyone who has that PDF, so a DELETE only gives up the caller's claim and the files go with the last one.
//
// - `add`: the subject opened, uploaded or asked about the book.
// - `keep`: a status poll (GET). The app can go on polling a book it has just removed, until its OCR is over, so a
//   poll records a first claim but doesn't bring back one that was given up.
// - A book that is here with no claim (kept from before claims) gets one for `UNKNOWN`: others may have it, so no
//   DELETE removes it, only its expiry.

const UNKNOWN = 'unknown'

export class BookClaims {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
    // `released`: given up; the row stays while someone else has the book, so `keep` can tell.
    db.exec(`
      CREATE TABLE IF NOT EXISTS book_claims (
        book TEXT NOT NULL,
        subject TEXT NOT NULL,
        released INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (book, subject)
      ) WITHOUT ROWID;
    `)
  }

  /** `present`: the server had the book before this request. */
  add(book: string, subject: Subject, present: boolean): void {
    this.noteUnknown(book, present)
    this.db
      .prepare(`INSERT INTO book_claims (book, subject) VALUES (?, ?) ON CONFLICT DO UPDATE SET released = 0 WHERE released = 1`)
      .run(book, subject)
  }

  keep(book: string, subject: Subject): void {
    this.noteUnknown(book, true)
    this.db.prepare(`INSERT INTO book_claims (book, subject) VALUES (?, ?) ON CONFLICT DO NOTHING`).run(book, subject)
  }

  /** Gives up the subject's claim. True when nobody has the book any more: its files can go. */
  release(book: string, subject: Subject, present: boolean): boolean {
    this.noteUnknown(book, present)
    this.db
      .prepare(`INSERT INTO book_claims (book, subject, released) VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET released = 1`)
      .run(book, subject)
    if (this.claimed(book)) return false
    this.drop(book)
    return true
  }

  /** The books a subject has. */
  of(subject: Subject): string[] {
    return (this.db.prepare(`SELECT book FROM book_claims WHERE subject = ? AND released = 0`).all(subject) as { book: string }[]).map((r) => r.book)
  }

  /** Every subject that has the book. */
  subjects(book: string): Subject[] {
    return (this.db.prepare(`SELECT subject FROM book_claims WHERE book = ? AND released = 0`).all(book) as { subject: string }[]).map((r) => r.subject)
  }

  has(book: string, subject: Subject): boolean {
    return this.db.prepare(`SELECT 1 FROM book_claims WHERE book = ? AND subject = ? AND released = 0`).get(book, subject) !== undefined
  }

  /** Every book somebody has. */
  books(): string[] {
    return (this.db.prepare(`SELECT DISTINCT book FROM book_claims WHERE released = 0`).all() as { book: string }[]).map((r) => r.book)
  }

  /** Somebody has the book. */
  claimed(book: string): boolean {
    return this.db.prepare(`SELECT 1 FROM book_claims WHERE book = ? AND released = 0 LIMIT 1`).get(book) !== undefined
  }

  /** The book's files are gone (removed or expired). */
  drop(book: string): void {
    this.db.prepare(`DELETE FROM book_claims WHERE book = ?`).run(book)
  }

  private noteUnknown(book: string, present: boolean): void {
    if (present && !this.claimed(book)) this.db.prepare(`INSERT OR REPLACE INTO book_claims (book, subject) VALUES (?, ?)`).run(book, UNKNOWN)
  }
}
