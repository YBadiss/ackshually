import { randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { hashToken } from './auth.ts'

// Session tokens: the one credential every API route accepts (see "How a client authenticates" in README.md).
// An exchange endpoint (/v1/auth/<proof>) checks a proof and issues one; the middleware only looks the token up.
// Opaque, short-lived, stored as sha256 hashes, so revoking a subject takes effect on its next request.

/** Who the session is for: `user:<id>` (an account) or `dev:<name>` (a developer token). Old rows also have
 *  `device:<id>`, an iPhone from before accounts. */
export type Subject = string

/** What the client says it is (logged, not checked). */
export const PLATFORMS = ['ios', 'android', 'web', 'dev'] as const
export type Platform = (typeof PLATFORMS)[number]

export interface Session {
  subject: Subject
  platform: Platform
  expiresAt: number
}

export type SessionCheck = Session | { expired: true } | undefined

export const newSessionToken = (): string => `acks_${randomBytes(32).toString('base64url')}`

export class Sessions {
  private readonly db: DatabaseSync
  private readonly now: () => number

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.db = db
    this.now = now
    db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        hash TEXT PRIMARY KEY,
        subject TEXT NOT NULL,
        platform TEXT NOT NULL,
        created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        expires_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_subject ON sessions (subject);
    `)
  }

  /** A new session token; the subject's expired sessions are dropped. */
  issue(subject: Subject, platform: Platform, ttlMs: number): { token: string; expiresAt: number } {
    const token = newSessionToken()
    const expiresAt = this.now() + ttlMs
    this.db.prepare(`DELETE FROM sessions WHERE subject = ? AND expires_at <= ?`).run(subject, this.now())
    this.db.prepare(`INSERT INTO sessions (hash, subject, platform, expires_at) VALUES (?, ?, ?, ?)`).run(hashToken(token), subject, platform, expiresAt)
    return { token, expiresAt }
  }

  /** The session for a token; `expired` when it was one (the client exchanges its proof again); else undefined. */
  check(token: string): SessionCheck {
    const r = this.db.prepare(`SELECT subject, platform, expires_at FROM sessions WHERE hash = ?`).get(hashToken(token)) as
      | { subject: string; platform: Platform; expires_at: number }
      | undefined
    if (!r) return undefined
    if (Number(r.expires_at) <= this.now()) return { expired: true }
    return { subject: r.subject, platform: r.platform, expiresAt: Number(r.expires_at) }
  }

  /** Ends every session of a subject. Returns how many. */
  revoke(subject: Subject): number {
    return Number(this.db.prepare(`DELETE FROM sessions WHERE subject = ?`).run(subject).changes)
  }

  /** Startup: sessions of developer tokens no longer in DEV_TOKENS end. */
  keepDevSubjects(names: Iterable<string>): void {
    const keep = new Set([...names].map((n) => `dev:${n}`))
    const rows = this.db.prepare(`SELECT DISTINCT subject FROM sessions WHERE subject LIKE 'dev:%'`).all() as { subject: string }[]
    for (const { subject } of rows) if (!keep.has(subject)) this.revoke(subject)
  }
}
