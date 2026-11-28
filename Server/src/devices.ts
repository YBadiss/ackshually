import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { AttestEnvironment } from './attest.ts'

// App Attest keys: one row per attested key (an install of the app on one device). Its subject,
// `device:<12 hex>`, is what its sessions carry: logs, per-minute limit and daily cap.

export interface Device {
  /** The App Attest key ID (base64), as the app sends it. */
  keyID: string
  subject: string
  publicKeyPEM: string
  counter: number
  environment: AttestEnvironment
  created: string
  lastSeen: string | null
  revokedAt: string | null
}

export const deviceSubject = (keyID: Buffer): string => `device:${createHash('sha256').update(keyID).digest('hex').slice(0, 12)}`

export class Devices {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
    db.exec(`
      CREATE TABLE IF NOT EXISTS devices (
        key_id TEXT PRIMARY KEY,
        subject TEXT NOT NULL UNIQUE,
        public_key TEXT NOT NULL,
        counter INTEGER NOT NULL,
        environment TEXT NOT NULL,
        created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        last_seen TEXT,
        revoked_at TEXT
      );
    `)
  }

  private static row(r: Record<string, unknown>): Device {
    return {
      keyID: r.key_id as string,
      subject: r.subject as string,
      publicKeyPEM: r.public_key as string,
      counter: Number(r.counter),
      environment: r.environment as AttestEnvironment,
      created: r.created as string,
      lastSeen: (r.last_seen as string | null) ?? null,
      revokedAt: (r.revoked_at as string | null) ?? null,
    }
  }

  get(keyID: string): Device | undefined {
    const r = this.db.prepare(`SELECT * FROM devices WHERE key_id = ?`).get(keyID)
    return r ? Devices.row(r as Record<string, unknown>) : undefined
  }

  /** Devices attested today (UTC), for the daily cap on new devices. */
  createdToday(): number {
    const r = this.db.prepare(`SELECT COUNT(*) AS n FROM devices WHERE date(created) = date('now')`).get() as { n: number }
    return Number(r.n)
  }

  add(keyID: Buffer, publicKeyPEM: string, environment: AttestEnvironment): Device {
    const id = keyID.toString('base64')
    this.db
      .prepare(`INSERT INTO devices (key_id, subject, public_key, counter, environment, last_seen) VALUES (?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .run(id, deviceSubject(keyID), publicKeyPEM, environment)
    return this.get(id)!
  }

  /** After a valid assertion: the new counter, and when it was seen. */
  touch(keyID: string, counter: number): void {
    this.db.prepare(`UPDATE devices SET counter = ?, last_seen = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE key_id = ?`).run(counter, keyID)
  }

  /** Marks a device (by subject or key ID) revoked: it can't get a session again. Its subject, or undefined. */
  revoke(subjectOrKeyID: string): string | undefined {
    const d = this.db.prepare(`SELECT key_id, subject FROM devices WHERE subject = ? OR key_id = ?`).get(subjectOrKeyID, subjectOrKeyID) as
      | { key_id: string; subject: string }
      | undefined
    if (!d) return undefined
    this.db.prepare(`UPDATE devices SET revoked_at = COALESCE(revoked_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) WHERE key_id = ?`).run(d.key_id)
    return d.subject
  }

  list(): Device[] {
    return (this.db.prepare(`SELECT * FROM devices ORDER BY created DESC`).all() as Record<string, unknown>[]).map(Devices.row)
  }
}

/** One-time challenges for attestations and assertions, in memory: a restart only means the app asks again. */
export class Challenges {
  private readonly pending = new Map<string, number>()
  private readonly ttlMs: number
  private readonly max: number
  private readonly now: () => number

  private readonly generate: () => string

  /** `generate`: tests pass fixed challenges (their fixtures sign them). */
  constructor(ttlMs = 5 * 60_000, max = 10_000, now: () => number = Date.now, generate = () => randomBytes(32).toString('base64url')) {
    this.ttlMs = ttlMs
    this.max = max
    this.now = now
    this.generate = generate
  }

  create(): string {
    const t = this.now()
    if (this.pending.size >= this.max) {
      for (const [c, expires] of this.pending) if (expires <= t) this.pending.delete(c)
      // Still full: drop the oldest (Map keeps insertion order).
      while (this.pending.size >= this.max) this.pending.delete(this.pending.keys().next().value!)
    }
    const challenge = this.generate()
    this.pending.set(challenge, t + this.ttlMs)
    return challenge
  }

  /** True once per live challenge. */
  take(challenge: string): boolean {
    const expires = this.pending.get(challenge)
    if (expires === undefined) return false
    this.pending.delete(challenge)
    return expires > this.now()
  }
}
