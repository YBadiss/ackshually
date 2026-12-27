import { randomBytes } from 'node:crypto'
import { CODE_MINUTES, normalizeEmail, subjectUser, userSubject, type Accounts, type User } from './accounts.ts'
import { accessEmail, codeEmail, emailLanguage, inviteEmail, type Mailer } from './email.ts'
import { HttpError } from './engine.ts'
import { PLATFORMS, type Platform } from './sessions.ts'
import { RateLimiter } from './store.ts'

// Signing in with an email code, and the account itself (#141). All of it answers 404 without a database.
//
//   POST   /v1/auth/email          {email, language?} → {request}: a code is on its way if the email is invited. The answer
//                                  is the same when it isn't
//   POST   /v1/auth/email/verify   {request, code, platform} → a session, plus {refreshToken, account}
//   POST   /v1/auth/refresh        {refreshToken} → a session
//   POST   /v1/auth/signout        {refreshToken, everywhere?} → {}
//   POST   /v1/auth/access         {email, language?} → {}: asks the admins for an invitation. The same answer for everyone
//   POST   /v1/auth/access/answer  {token, approve?} → {email}: the admins' link; with `approve`, invites the person
//   GET    /v1/account             → {id, email, name, created}
//   DELETE /v1/account             erases the account and its library → {}
//   GET    /v1/invites             → {invites: [{email, joined}], left}; left is null for an admin (no limit)
//   POST   /v1/invites             {email, language?} → the same. `invites_closed` until there is a link to install the app
//   GET    /v1/admin/users         → {users}
//   POST   /v1/admin/users         {email, name?, language?} → {users}: invites someone, by email
//   PATCH  /v1/admin/users/<id>    {email?, name?, disabled?} → {users}

export const ACCOUNT_AUTH_PATHS = new Set(['/v1/auth/email', '/v1/auth/email/verify', '/v1/auth/refresh', '/v1/auth/signout', '/v1/auth/access', '/v1/auth/access/answer'])

const CODES_PER_HOUR = 5
const HOUR = 3_600_000
/** Tries of one person, so invites can't be used to look up who has an account or to flood an address. */
const INVITES_PER_DAY = 20
/** Emails to the admins about people asking to join, all together. */
const ACCESS_PER_DAY = 20

type Json = Record<string, unknown>
type Log = (fields: Json) => void

export interface AccountDeps<Session> {
  accounts: Accounts
  mailer: Mailer | null
  installURL: string
  siteURL: string
  adminEmails: ReadonlySet<string>
  invitesPerPerson: number
  /** Apple's reviewers can't read our emails: this account's code is always the same. */
  review: { email: string; code: string } | null
  now: () => number
  log: Log
  /** A new short-lived session for a subject. */
  issue: (subject: string, platform: Platform) => Session
  /** Ends a subject's open sessions. */
  endSessions: (subject: string) => void
  /** The account is erased: give up its books. */
  forgetBooks: (subject: string) => void
}

const wrongCode = (): HttpError => new HttpError(401, 'authentication_error', 'Wrong or expired code', { code: 'wrong_code' })
const signedOut = (): HttpError => new HttpError(401, 'authentication_error', 'Signed out: sign in again', { code: 'signed_out' })
const bad = (message: string, code?: string): HttpError => new HttpError(400, 'invalid_request_error', message, { code })

const token = (v: unknown, name: string): string => {
  if (typeof v !== 'string' || !v || v.length > 200) throw bad(`${name} is missing`)
  return v
}
const nameField = (v: unknown): string | null => {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string' || v.length > 100 || /\p{Cc}/u.test(v)) throw bad('name must be up to 100 characters')
  return v.trim() || null
}

export class AccountRoutes<Session extends object> {
  private readonly d: AccountDeps<Session>
  private readonly perEmail: RateLimiter
  private readonly perInviter: RateLimiter
  private readonly access: RateLimiter
  private sending: Promise<unknown> = Promise.resolve()

  constructor(d: AccountDeps<Session>) {
    this.d = d
    this.perEmail = new RateLimiter(CODES_PER_HOUR, d.now, HOUR)
    this.perInviter = new RateLimiter(INVITES_PER_DAY, d.now, 24 * HOUR)
    this.access = new RateLimiter(ACCESS_PER_DAY, d.now, 24 * HOUR)
  }

  /** Resolves when every email under way is sent or has failed (tests). */
  sent(): Promise<unknown> {
    return this.sending
  }

  /** After the reply: how long sending takes would tell an invited email from another. */
  private later(what: string, work: () => Promise<void>): void {
    const p = work().catch((e: unknown) => this.d.log({ event: 'email_failed', what, error: String((e as Error).message ?? e) }))
    this.sending = Promise.all([this.sending, p])
  }

  private mailer(): Mailer {
    if (!this.d.mailer) throw new HttpError(503, 'api_error', "This server can't send emails", { code: 'email_unavailable' })
    return this.d.mailer
  }

  async auth(path: string, body: Json, ip: string): Promise<object | undefined> {
    if (path === '/v1/auth/email') return this.requestCode(body)
    if (path === '/v1/auth/email/verify') return this.verify(body, ip)
    if (path === '/v1/auth/access') return this.askAccess(body)
    if (path === '/v1/auth/access/answer') return this.answerAccess(body)
    if (path === '/v1/auth/refresh') {
      const r = await this.d.accounts.refresh(token(body.refreshToken, 'refreshToken'))
      if (!r) throw signedOut()
      return this.d.issue(userSubject(r.user.id), r.platform)
    }
    if (path === '/v1/auth/signout') {
      const id = await this.d.accounts.signOut(token(body.refreshToken, 'refreshToken'), body.everywhere === true)
      // Sessions don't know their device, so the person's other devices ask for a new one: they still can.
      if (id) this.d.endSessions(userSubject(id))
      return {}
    }
    return undefined
  }

  private async requestCode(body: Json): Promise<{ request: string }> {
    const email = normalizeEmail(body.email)
    if (!email) throw bad('email must be an email address', 'invalid_email')
    const mailer = this.mailer()
    // Counted for every address, invited or not.
    const wait = this.perEmail.take(email)
    if (wait > 0) throw new HttpError(429, 'rate_limit_error', 'Too many codes for this email, try again later', { code: 'too_many_codes', params: { minutes: Math.ceil(wait / 60) } })
    const user = await this.d.accounts.invited(email, this.d.review?.email === email)
    const request = randomBytes(32).toString('base64url')
    if (user) {
      this.later('code', async () => {
        const review = this.d.review?.email === email ? this.d.review.code : undefined
        const code = await this.d.accounts.createCode(user.id, request, review)
        if (review) return
        await mailer.send(codeEmail(email, code, emailLanguage(body.language), CODE_MINUTES))
      })
    }
    return { request }
  }

  private async askAccess(body: Json): Promise<object> {
    const email = normalizeEmail(body.email)
    if (!email) throw bad('email must be an email address', 'invalid_email')
    const mailer = this.mailer()
    if (!this.d.siteURL) throw new HttpError(403, 'permission_error', "This server doesn't take requests", { code: 'access_closed' })
    // The rest after the reply, whatever it is: nobody learns who has an account.
    this.later('access', async () => {
      if (email === this.d.review?.email || this.d.adminEmails.has(email)) return
      const token = await this.d.accounts.askAccess(email, emailLanguage(body.language), () => this.access.take('') === 0)
      if (!token) return
      try {
        for (const to of this.d.adminEmails) await mailer.send(accessEmail(to, email, `${this.d.siteURL}/let-in/${token}`))
        this.d.log({ event: 'access_asked' })
      } catch (e) {
        // Nobody was told: they can ask again.
        await this.d.accounts.forgetAccess(token)
        throw e
      }
    })
    return {}
  }

  private async answerAccess(body: Json): Promise<{ email: string }> {
    const r = await this.d.accounts.access(token(body.token, 'token'), body.approve === true)
    if (!r) throw new HttpError(404, 'not_found_error', 'This request was answered or is too old', { code: 'access_gone' })
    if (r.invited) {
      const mailer = this.mailer()
      this.d.log({ event: 'invited', subject: userSubject(r.invited.id) })
      this.later('invite', () => mailer.send(inviteEmail(r.email, emailLanguage(r.language), this.links())))
    }
    return { email: r.email }
  }

  private links(): { site: string; install: string } {
    return { site: this.d.siteURL, install: this.d.installURL }
  }

  private async verify(body: Json, ip: string): Promise<object> {
    const platform = body.platform as Platform
    if (!PLATFORMS.includes(platform)) throw bad(`platform must be one of ${PLATFORMS.join(', ')}`)
    const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : ''
    if (!/^\d{6}$/.test(code)) throw wrongCode()
    const r = await this.d.accounts.verifyCode(token(body.request, 'request'), code, platform)
    if (!r) {
      this.d.log({ event: 'code_rejected', ip })
      throw wrongCode()
    }
    const subject = userSubject(r.user.id)
    this.d.log({ event: 'signed_in', subject, platform, ip })
    return { ...this.d.issue(subject, platform), refreshToken: r.refreshToken, account: this.view(r.user) }
  }

  private view(u: User): object {
    return { id: u.id, email: u.email, name: u.name, created: u.created }
  }

  async account(method: string | undefined, userID: string): Promise<object | undefined> {
    if (method === 'GET') {
      const u = await this.d.accounts.get(userID)
      if (!u) throw signedOut()
      return this.view(u)
    }
    if (method === 'DELETE') {
      const subject = userSubject(userID)
      await this.d.accounts.delete(userID)
      this.d.endSessions(subject)
      this.d.forgetBooks(subject)
      this.d.log({ event: 'account_deleted', client: subject })
      return {}
    }
    return undefined
  }

  async invites(method: string | undefined, userID: string, readJSON: () => Promise<Json>): Promise<object | undefined> {
    if (method !== 'GET' && method !== 'POST') return undefined
    const me = await this.d.accounts.get(userID)
    if (!me) throw signedOut()
    // Without the link, the email couldn't say how to get the app. The review account never invites.
    if (!this.d.installURL || !this.d.mailer || me.email === this.d.review?.email) throw new HttpError(403, 'permission_error', "Invites aren't open", { code: 'invites_closed' })
    const limit = this.d.accounts.isAdmin(me) ? Infinity : this.d.invitesPerPerson
    if (method === 'POST') {
      const body = await readJSON()
      const email = normalizeEmail(body.email)
      if (!email) throw bad('email must be an email address', 'invalid_email')
      const wait = this.perInviter.take(userID)
      if (wait > 0) throw new HttpError(429, 'rate_limit_error', 'Too many invites today', { code: 'too_many_invites' })
      const u = await this.d.accounts.inviteFrom(userID, email, limit)
      const mailer = this.mailer()
      this.d.log({ event: 'invited', client: userSubject(userID), subject: userSubject(u.id) })
      this.later('invite', () => mailer.send(inviteEmail(email, emailLanguage(body.language), this.links(), me.email)))
    }
    const all = await this.d.accounts.invitees(userID)
    return { invites: all.map((u) => ({ email: u.email, joined: u.firstSignIn !== null })), left: limit === Infinity ? null : Math.max(0, limit - all.length) }
  }

  /** `/v1/admin/users…`; the caller has checked that `admin` is one. */
  async admin(method: string | undefined, path: string, readJSON: () => Promise<Json>, admin: string): Promise<object | undefined> {
    const users = async () => ({ users: (await this.d.accounts.list()).map((u) => ({ ...u, subject: userSubject(u.id), admin: this.d.accounts.isAdmin(u) })) })
    if (path === '/v1/admin/users' && method === 'GET') return users()
    if (path === '/v1/admin/users' && method === 'POST') {
      const body = await readJSON()
      const email = normalizeEmail(body.email)
      if (!email) throw bad('email must be an email address', 'invalid_email')
      const mailer = this.mailer()
      const u = await this.d.accounts.invite(email, nameField(body.name), subjectUser(admin))
      this.d.log({ event: 'invited', client: admin, subject: userSubject(u.id) })
      this.later('invite', () => mailer.send(inviteEmail(email, emailLanguage(body.language), this.links())))
      return users()
    }
    const id = /^\/v1\/admin\/users\/([0-9a-f-]{36})$/.exec(path)?.[1]
    if (id && method === 'PATCH') {
      const body = await readJSON()
      const email = body.email === undefined ? undefined : normalizeEmail(body.email)
      if (body.email !== undefined && !email) throw bad('email must be an email address', 'invalid_email')
      if (body.disabled !== undefined && typeof body.disabled !== 'boolean') throw bad('disabled must be true or false')
      if (userSubject(id) === admin && (body.disabled === true || email)) throw bad("An admin can't disable or move their own account")
      const r = await this.d.accounts.change(id, { email, name: 'name' in body ? nameField(body.name) : undefined, disabled: body.disabled as boolean | undefined })
      if (!r) throw new HttpError(404, 'not_found_error', 'No such account')
      if (r.signedOut) this.d.endSessions(userSubject(id))
      this.d.log({ event: 'account_changed', client: admin, subject: userSubject(id), fields: Object.keys(body).filter((k) => ['email', 'name', 'disabled'].includes(k)) })
      return users()
    }
    return undefined
  }
}
