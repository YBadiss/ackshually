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
/** An invitation link nobody used stops working after this. */
export const INVITE_DAYS = 30
/** Between the tap on the website and the app opening. */
const PASS_MINUTES = 5
const DAY = 86_400_000

export interface User {
  id: string
  email: string
  name: string | null
  created: string
  firstSignIn: string | null
  disabled: boolean
}

/** An invitation link, for one new account, or for `seats` of them (a group's). */
export interface InviteLink {
  id: string
  token: string
  created: string
  expires: string
  /** Everyone it's for has joined. */
  joined: boolean
  seats: number
  taken: number
  /** Who joined with it; null when nobody did, when they deleted their account, and for a group's link. */
  email: string | null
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
/** A code as kept: with its request's hash, so that the same digits never look the same. */
const codeHash = (request: Buffer, code: string): Buffer => hash(request.toString('hex'), code)
export const inviteGone = (): HttpError => new HttpError(404, 'not_found_error', 'This invitation was used, cancelled or is too old', { code: 'invite_gone' })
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

  /** A new code for a request, for an account or for the one an invitation link will make. Earlier ones keep working until
   *  they expire: asking again (or someone else asking) doesn't break the code already in the mailbox. */
  async createCode(who: { user: string; email: string } | { email: string; invite: string }, request: string, fixed?: string): Promise<string> {
    const code = fixed ?? String(randomInt(1_000_000)).padStart(6, '0')
    const id = hash(request)
    await this.pg.tx(async (db) => {
      await db.query('DELETE FROM sign_in_codes WHERE expires_at <= $1', [this.at()])
      await db.query('INSERT INTO sign_in_codes (hash, code_hash, user_id, email, invite, expires_at) VALUES ($1, $2, $3, $4, $5, $6)', [
        id,
        codeHash(id, code),
        'user' in who ? who.user : null,
        who.email,
        'user' in who ? null : who.invite,
        this.at(CODE_MINUTES * 60_000),
      ])
    })
    return code
  }

  /** A request and a code → the person and this device's token; undefined when it's wrong, used or expired. The code can be
   *  any sent to the same address in the last minutes, once per platform: an iPhone fills in the one from the website
   *  while the app's is still on its way. With an invitation link, this makes the account and uses the link up
   *  (`invite_gone` when someone else just did). */
  async verifyCode(request: string, code: string, platform: Platform): Promise<{ user: User; refreshToken: string } | undefined> {
    const id = hash(request)
    // The attempt is counted (and committed) before the code is compared, so guesses sent together all count.
    const email = await this.pg.tx(async (db) => {
      const r = await db.query<{ email: string }>(
        'UPDATE sign_in_codes SET attempts = attempts + 1 WHERE hash = $1 AND expires_at > $2 AND attempts < $3 AND NOT spent RETURNING email',
        [id, this.at(), CODE_ATTEMPTS],
      )
      return r.rows[0]?.email
    })
    if (email === undefined) return undefined
    return this.pg.tx(async (db) => {
      // Locked, in one order: of two identical requests, one signs in, and the other finds the code used.
      const codes = (
        await db.query<{ hash: Buffer; code_hash: Buffer; user_id: string | null; invite: string; spent: boolean; used_on: string[] }>(
          'SELECT hash, code_hash, user_id, invite, spent, used_on FROM sign_in_codes WHERE email = $1 AND expires_at > $2 ORDER BY hash FOR UPDATE',
          [email, this.at()],
        )
      ).rows
      const asked = codes.find((c) => c.hash.equals(id) && !c.spent)
      const typed = codes.find((c) => c.code_hash.equals(codeHash(c.hash, code)) && !c.used_on.includes(platform))
      if (!asked || !typed) return undefined
      const user = asked.user_id ?? (await this.accept(db, email, asked.invite))
      await db.query('UPDATE sign_in_codes SET spent = true WHERE hash = $1', [id])
      await db.query('UPDATE sign_in_codes SET used_on = array_append(used_on, $2) WHERE hash = $1', [typed.hash, platform])
      // Codes sent before the account existed go with it from now on: disabling, moving or deleting it forgets them.
      await db.query('UPDATE sign_in_codes SET user_id = $2 WHERE email = $1 AND user_id IS NULL', [email, user])
      return this.signInDevice(db, user, platform)
    })
  }

  /** The account of a proven email that came with an invitation link: a new one takes a place on the link, one that exists doesn't. */
  private async accept(db: Queryable, email: string, invite: string): Promise<string> {
    const id = randomUUID()
    const made = await db.query('INSERT INTO users (id, email) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING', [id, email])
    if (!made.rowCount) return (await db.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [email])).rows[0]!.id
    const link = await db.query<{ made_by: string }>(
      `UPDATE invites i SET taken = i.taken + 1, used_at = CASE WHEN i.taken + 1 = i.seats THEN $2::timestamptz END, used_by = CASE WHEN i.seats = 1 THEN $3::uuid END
       FROM users m
       WHERE i.id = $1 AND i.used_at IS NULL AND i.expires_at > $2 AND m.id = i.made_by AND m.disabled_at IS NULL RETURNING i.made_by`,
      [invite, this.at(), id],
    )
    if (!link.rows[0]) throw inviteGone()
    await db.query('UPDATE users SET invited_by = $2 WHERE id = $1', [id, link.rows[0].made_by])
    return id
  }

  /** A long-lived token for one more device; undefined when the account is gone or disabled. */
  private async signInDevice(db: Queryable, id: string, platform: Platform): Promise<{ user: User; refreshToken: string } | undefined> {
    const r = await db.query<UserRow>(
      `UPDATE users SET first_sign_in = COALESCE(first_sign_in, $2) WHERE id = $1 AND disabled_at IS NULL RETURNING ${COLUMNS}`,
      [id, this.at()],
    )
    if (!r.rows[0]) return undefined
    const refreshToken = newRefreshToken()
    await db.query('INSERT INTO refresh_tokens (hash, user_id, platform, created, last_used, expires_at) VALUES ($1, $2, $3, $4, $4, $5)', [
      hash(refreshToken),
      id,
      platform,
      this.at(),
      this.at(REFRESH_DAYS * DAY),
    ])
    return { user: this.user(r.rows[0]), refreshToken }
  }

  /** Signs this person's iPhone app in from the website, once, in the next few minutes. */
  async createPass(id: string): Promise<string> {
    const pass = randomBytes(32).toString('base64url')
    await this.pg.tx(async (db) => {
      await db.query('DELETE FROM app_passes WHERE expires_at <= $1', [this.at()])
      await db.query('INSERT INTO app_passes (hash, user_id, expires_at) VALUES ($1, $2, $3)', [hash(pass), id, this.at(PASS_MINUTES * 60_000)])
    })
    return pass
  }

  async usePass(pass: string, platform: Platform): Promise<{ user: User; refreshToken: string } | undefined> {
    return this.pg.tx(async (db) => {
      const id = (await db.query<{ user_id: string }>('DELETE FROM app_passes WHERE hash = $1 AND expires_at > $2 RETURNING user_id', [hash(pass), this.at()])).rows[0]?.user_id
      return id === undefined ? undefined : this.signInDevice(db, id, platform)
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
        [hash(token), this.at(), this.at(REFRESH_DAYS * DAY)],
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
    await db.query('DELETE FROM app_passes WHERE user_id = $1', [id])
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

  // MARK: Invitation links

  /** The link a token belongs to, while it can still make an account. */
  async openInvite(token: string): Promise<{ id: string; seats: number } | undefined> {
    return this.pg.tx(async (db) => {
      const r = await db.query<{ id: string; seats: number }>(
        'SELECT i.id, i.seats FROM invites i JOIN users m ON m.id = i.made_by WHERE i.token = $1 AND i.used_at IS NULL AND i.expires_at > $2 AND m.disabled_at IS NULL',
        [token, this.at()],
      )
      return r.rows[0]
    })
  }

  /** The links this person made that were used or still can be, latest first. */
  async inviteLinks(by: string): Promise<InviteLink[]> {
    const r = await this.pg.tx((db) => db.query<{ id: string; token: string; created: Date; expires_at: Date; used_at: Date | null; seats: number; taken: number; email: string | null }>(
      `SELECT i.id, i.token, i.created, i.expires_at, i.used_at, i.seats, i.taken, u.email FROM invites i LEFT JOIN users u ON u.id = i.used_by
       WHERE i.made_by = $1 AND (i.used_at IS NOT NULL OR i.expires_at > $2) ORDER BY i.created DESC, i.id`,
      [by, this.at()],
    ))
    return r.rows.map((l) => ({ id: l.id, token: l.token, created: l.created.toISOString(), expires: l.expires_at.toISOString(), joined: l.used_at !== null, seats: l.seats, taken: l.taken, email: l.email }))
  }

  /** One more link, `limit` at most (null: no limit). A cancelled or expired one doesn't count. */
  async createInvite(by: string, limit: number | null, seats = 1): Promise<string> {
    return this.pg.tx(async (db) => {
      // Locked, so two at once can't both take the last place.
      await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [by])
      await db.query('DELETE FROM invites WHERE used_at IS NULL AND expires_at <= $1', [this.at()])
      const count = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM invites WHERE made_by = $1', [by])).rows[0]!.n
      if (limit !== null && count >= limit) throw new HttpError(403, 'permission_error', 'No invites left', { code: 'no_invites_left' })
      const id = randomUUID()
      await db.query('INSERT INTO invites (id, token, made_by, created, expires_at, seats) VALUES ($1, $2, $3, $4, $5, $6)', [id, randomBytes(18).toString('base64url'), by, this.at(), this.at(INVITE_DAYS * DAY), seats])
      return id
    })
  }

  /** Cancels a link that still lets people in; false when it doesn't, or it isn't theirs. Whoever joined stays. */
  async cancelInvite(by: string, id: string): Promise<boolean> {
    return this.pg.tx(async (db) => ((await db.query('DELETE FROM invites WHERE id = $1 AND made_by = $2 AND used_at IS NULL', [id, by])).rowCount ?? 0) > 0)
  }
}
