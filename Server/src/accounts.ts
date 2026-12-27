import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { HttpError } from './engine.ts'
import type { Postgres, Queryable } from './postgres.ts'
import type { Platform } from './sessions.ts'

// Accounts (#141): invited emails, sign-in codes and each device's long-lived token. A signed-in person is the subject
// `user:<id>`; their API calls use the same short-lived session tokens as everyone (sessions.ts).

export const CODE_MINUTES = 10
const CODE_ATTEMPTS = 5
/** A device stays signed in this long after it last asked for a session. */
const REFRESH_DAYS = 365
/** How long someone's request for an invitation, and the admins' link to it, are kept. */
const ACCESS_DAYS = 30
const DAY = 86_400_000

export interface User {
  id: string
  email: string
  name: string | null
  created: string
  firstSignIn: string | null
  disabled: boolean
}

export const userSubject = (id: string): string => `user:${id}`
/** The account of a subject; undefined for devices and developer tokens. */
export const subjectUser = (subject: string): string | undefined => /^user:([0-9a-f-]{36})$/.exec(subject)?.[1]

/** Lower case, trimmed; undefined when it isn't an address. */
export function normalizeEmail(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const email = v.trim().toLowerCase()
  return email.length <= 254 && /^[^\s@<>,;:"()[\]\\\p{Cc}]+@[^\s@<>,;:"()[\]\\\p{Cc}]+\.[^\s@.<>,;:"()[\]\\\p{Cc}]+$/u.test(email) ? email : undefined
}

const hash = (...parts: string[]): Buffer => createHash('sha256').update(parts.join('\n')).digest()
const newRefreshToken = (): string => `ackr_${randomBytes(32).toString('base64url')}`

const COLUMNS = 'id, email, name, created, first_sign_in, disabled_at'
interface UserRow {
  id: string
  email: string
  name: string | null
  created: Date
  first_sign_in: Date | null
  disabled_at: Date | null
}
const emailTaken = (e: unknown): never => {
  if ((e as { code?: string }).code === '23505') throw new HttpError(409, 'invalid_request_error', 'This email already has an account', { code: 'email_taken' })
  throw e
}

export class Accounts {
  private readonly pg: Postgres
  private readonly adminEmails: ReadonlySet<string>
  private readonly now: () => number
  private readonly admins = new Set<string>()

  constructor(pg: Postgres, adminEmails: ReadonlySet<string>, now: () => number = Date.now) {
    this.pg = pg
    this.adminEmails = adminEmails
    this.now = now
  }

  private at(ms = 0): Date {
    return new Date(this.now() + ms)
  }

  private user(r: UserRow): User {
    const u: User = {
      id: r.id,
      email: r.email,
      name: r.name,
      created: r.created.toISOString(),
      firstSignIn: r.first_sign_in?.toISOString() ?? null,
      disabled: r.disabled_at !== null,
    }
    if (this.isAdmin(u)) this.admins.add(userSubject(u.id))
    else this.admins.delete(userSubject(u.id))
    return u
  }

  isAdmin(u: User): boolean {
    return this.adminEmails.has(u.email) && !u.disabled
  }

  /** Whether a subject is an admin's account, as of the last time it was read (`get` reads it again). */
  knownAdmin(subject: string): boolean {
    return this.admins.has(subject)
  }

  // MARK: Signing in

  /** The invited person with this email. An admin's own account is made the first time (nobody can invite them), and so is
   *  the reviewers' (`always`). */
  async invited(email: string, always = false): Promise<User | undefined> {
    return this.pg.tx(async (db) => {
      if (always || this.adminEmails.has(email)) await db.query('INSERT INTO users (id, email) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING', [randomUUID(), email])
      const r = await db.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE email = $1 AND disabled_at IS NULL`, [email])
      return r.rows[0] && this.user(r.rows[0])
    })
  }

  /** A new code for a request. Earlier ones keep working until they expire: asking again (or someone else asking)
   *  doesn't break the code already in the mailbox. */
  async createCode(userID: string, request: string, fixed?: string): Promise<string> {
    const code = fixed ?? String(randomInt(1_000_000)).padStart(6, '0')
    await this.pg.tx(async (db) => {
      await db.query('DELETE FROM sign_in_codes WHERE expires_at <= $1', [this.at()])
      await db.query('INSERT INTO sign_in_codes (hash, code_hash, user_id, expires_at) VALUES ($1, $2, $3, $4)', [
        hash(request),
        hash(request, code),
        userID,
        this.at(CODE_MINUTES * 60_000),
      ])
    })
    return code
  }

  /** The code for its request → the person and this device's token; undefined when it's wrong, used or expired. */
  async verifyCode(request: string, code: string, platform: Platform): Promise<{ user: User; refreshToken: string } | undefined> {
    // The attempt is counted (and committed) before the code is compared, so guesses sent together all count.
    const row = await this.pg.tx(async (db) => {
      const r = await db.query<{ code_hash: Buffer }>(
        'UPDATE sign_in_codes SET attempts = attempts + 1 WHERE hash = $1 AND expires_at > $2 AND attempts < $3 RETURNING code_hash',
        [hash(request), this.at(), CODE_ATTEMPTS],
      )
      return r.rows[0]
    })
    if (!row?.code_hash.equals(hash(request, code))) return undefined
    return this.pg.tx(async (db) => {
      // Deleting it is what uses it: of two identical requests, one signs in.
      const used = await db.query<{ user_id: string }>('DELETE FROM sign_in_codes WHERE hash = $1 RETURNING user_id', [hash(request)])
      if (!used.rows[0]) return undefined
      const r = await db.query<UserRow>(
        `UPDATE users SET first_sign_in = COALESCE(first_sign_in, $2) WHERE id = $1 AND disabled_at IS NULL RETURNING ${COLUMNS}`,
        [used.rows[0].user_id, this.at()],
      )
      if (!r.rows[0]) return undefined
      const refreshToken = newRefreshToken()
      await db.query('INSERT INTO refresh_tokens (hash, user_id, platform, created, last_used, expires_at) VALUES ($1, $2, $3, $4, $4, $5)', [
        hash(refreshToken),
        r.rows[0].id,
        platform,
        this.at(),
        this.at(REFRESH_DAYS * 86_400_000),
      ])
      return { user: this.user(r.rows[0]), refreshToken }
    })
  }

  /** The person a device's token belongs to, and another year for it. It isn't replaced on use: a lost reply would
   *  sign the device out. */
  async refresh(token: string): Promise<{ user: User; platform: Platform } | undefined> {
    return this.pg.tx(async (db) => {
      const r = await db.query<UserRow & { platform: Platform }>(
        `UPDATE refresh_tokens t SET last_used = $2, expires_at = $3 FROM users u
         WHERE t.hash = $1 AND t.expires_at > $2 AND u.id = t.user_id AND u.disabled_at IS NULL
         RETURNING t.platform, ${COLUMNS.split(', ').map((c) => (c === 'created' ? 'u.created' : c)).join(', ')}`,
        [hash(token), this.at(), this.at(REFRESH_DAYS * 86_400_000)],
      )
      return r.rows[0] && { user: this.user(r.rows[0]), platform: r.rows[0].platform }
    })
  }

  /** Forgets this device's token, or all of the person's. Returns whose it was. */
  async signOut(token: string, everywhere: boolean): Promise<string | undefined> {
    return this.pg.tx(async (db) => {
      const id = (await db.query<{ user_id: string }>('DELETE FROM refresh_tokens WHERE hash = $1 RETURNING user_id', [hash(token)])).rows[0]?.user_id
      if (id && everywhere) await this.forgetDevices(db, id)
      return id
    })
  }

  private async forgetDevices(db: Queryable, id: string): Promise<void> {
    await db.query('DELETE FROM refresh_tokens WHERE user_id = $1', [id])
    await db.query('DELETE FROM sign_in_codes WHERE user_id = $1', [id])
  }

  // MARK: The account

  async get(id: string): Promise<User | undefined> {
    return this.pg.tx(async (db) => {
      const r = await db.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id])
      return r.rows[0] && this.user(r.rows[0])
    })
  }

  /** Erases the account and its library (every table cascades from `users`). */
  async delete(id: string): Promise<void> {
    await this.pg.tx((db) => db.query('DELETE FROM users WHERE id = $1', [id]))
  }

  // MARK: Admin

  async list(): Promise<User[]> {
    return this.pg.tx(async (db) => (await db.query<UserRow>(`SELECT ${COLUMNS} FROM users ORDER BY created, email`)).rows.map((r) => this.user(r)))
  }

  async invite(email: string, name: string | null, by: string | undefined): Promise<User> {
    return this.pg
      .tx(async (db) => this.user((await db.query<UserRow>(`INSERT INTO users (id, email, name, invited_by) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`, [randomUUID(), email, name, by ?? null])).rows[0]!))
      .catch(emailTaken)
  }

  // MARK: Asking for an invitation

  /** The token for the admins' link; undefined when there's nothing to tell them: the person has an account, they asked
   *  in the last week, or `allowed` says no. */
  async askAccess(email: string, language: string, allowed: () => boolean): Promise<string | undefined> {
    const token = randomBytes(24).toString('base64url')
    return this.pg.tx(async (db) => {
      await db.query('DELETE FROM access_requests WHERE created <= $1', [this.at(-ACCESS_DAYS * DAY)])
      if ((await db.query('SELECT 1 FROM users WHERE email = $1', [email])).rowCount) return undefined
      if ((await db.query('SELECT 1 FROM access_requests WHERE email = $1 AND created > $2', [email, this.at(-7 * DAY)])).rowCount) return undefined
      if (!allowed()) return undefined
      const r = await db.query(
        `INSERT INTO access_requests (email, hash, language, created) VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE SET hash = EXCLUDED.hash, language = EXCLUDED.language, created = EXCLUDED.created WHERE access_requests.created <= $5`,
        [email, hash(token), language, this.at(), this.at(-7 * DAY)],
      )
      return r.rowCount ? token : undefined
    })
  }

  async forgetAccess(token: string): Promise<void> {
    await this.pg.tx((db) => db.query('DELETE FROM access_requests WHERE hash = $1', [hash(token)]))
  }

  /** Who asked; with `approve`, they're invited (`invited`, unless someone did it meanwhile) and the link is used up. */
  async access(token: string, approve: boolean): Promise<{ email: string; language: string; invited?: User } | undefined> {
    return this.pg.tx(async (db) => {
      const r = await db.query<{ email: string; language: string }>(
        `${approve ? 'DELETE FROM access_requests' : 'SELECT email, language FROM access_requests'} WHERE hash = $1 AND created > $2 ${approve ? 'RETURNING email, language' : ''}`,
        [hash(token), this.at(-ACCESS_DAYS * DAY)],
      )
      const asked = r.rows[0]
      if (!asked || !approve) return asked
      const made = await db.query<UserRow>(`INSERT INTO users (id, email) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING ${COLUMNS}`, [randomUUID(), asked.email])
      return { ...asked, invited: made.rows[0] && this.user(made.rows[0]) }
    })
  }

  // MARK: Invites from the app

  /** Who this person invited, latest first. */
  async invitees(id: string): Promise<User[]> {
    return this.pg.tx(async (db) => (await db.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE invited_by = $1 ORDER BY created DESC, email`, [id])).rows.map((r) => this.user(r)))
  }

  /** Invites from someone who isn't an admin, `limit` at most. An email they already invited that hasn't signed in yet is
   *  answered again, so the email can be sent once more. */
  async inviteFrom(id: string, email: string, limit: number): Promise<User> {
    return this.pg.tx(async (db) => {
      // Locked, so two invites at once can't both take the last place.
      await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [id])
      const known = (await db.query<UserRow & { invited_by: string | null }>(`SELECT ${COLUMNS}, invited_by FROM users WHERE email = $1`, [email])).rows[0]
      if (known?.invited_by === id && !known.first_sign_in && !known.disabled_at) return this.user(known)
      if (known) throw new HttpError(409, 'invalid_request_error', 'This email already has an account', { code: 'email_taken' })
      const used = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM users WHERE invited_by = $1', [id])).rows[0]!.n
      if (used >= limit) throw new HttpError(403, 'permission_error', 'No invites left', { code: 'no_invites_left' })
      return this.user((await db.query<UserRow>(`INSERT INTO users (id, email, invited_by) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`, [randomUUID(), email, id])).rows[0]!)
    }).catch(emailTaken)
  }

  /** Absent fields stay. Disabling someone, or changing their email, signs out their devices. */
  async change(id: string, o: { email?: string; name?: string | null; disabled?: boolean }): Promise<{ user: User; signedOut: boolean } | undefined> {
    return this.pg
      .tx(async (db) => {
        const before = (await db.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1 FOR UPDATE`, [id])).rows[0]
        if (!before) return undefined
        const email = o.email ?? before.email
        const disabled = o.disabled === undefined ? before.disabled_at : o.disabled ? (before.disabled_at ?? this.at()) : null
        const r = await db.query<UserRow>(`UPDATE users SET email = $2, name = $3, disabled_at = $4 WHERE id = $1 RETURNING ${COLUMNS}`, [
          id,
          email,
          o.name === undefined ? before.name : o.name,
          disabled,
        ])
        const signedOut = email !== before.email || disabled !== null
        if (signedOut) await this.forgetDevices(db, id)
        return { user: this.user(r.rows[0]!), signedOut }
      })
      .catch(emailTaken)
  }
}
