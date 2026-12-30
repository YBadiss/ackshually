import { randomBytes } from 'node:crypto'
import { CODE_MINUTES, inviteGone, normalizeEmail, subjectUser, userSubject, type Accounts, type User } from './accounts.ts'
import { codeEmail, emailLanguage, inviteEmail, type Mailer } from './email.ts'
import { HttpError } from './engine.ts'
import { PLATFORMS, type Platform } from './sessions.ts'
import { RateLimiter } from './store.ts'

// Signing in with an email code, and the account itself (#141). All of it answers 404 without a database.
//
//   POST   /v1/auth/invite         {invite} → {}: the token of an invitation link still makes an account, or `invite_gone`
//   POST   /v1/auth/email          {email, language?, invite?} → {request}: a code is on its way if the email has an
//                                  account, or with an `invite`. Without one, the answer is the same for everyone
//   POST   /v1/auth/email/verify   {request, code, platform} → a session, plus {refreshToken, account}. With an invite,
//                                  this makes the account and uses the link up
//   POST   /v1/auth/app            {pass, platform} → the same, for the app opened from the website
//   POST   /v1/auth/refresh        {refreshToken} → a session
//   POST   /v1/auth/signout        {refreshToken, everywhere?} → {}
//   GET    /v1/account             → {id, email, name, created, install, admin}: `install` is where to get the iPhone app
//   DELETE /v1/account             erases the account and its library → {}
//   POST   /v1/account/app-pass    → {pass}: signs the app in once, in the next minutes
//   GET    /v1/invite-links        → {links: [{id, url, created, expires, joined, seats, taken, email}], left}; `left`
//                                  is null for an admin (no limit)
//   POST   /v1/invite-links        {seats?} → the same, plus `made`, the new one's id. An admin's can have several seats
//   DELETE /v1/invite-links/<id>   cancels one that isn't used up → the list
//   GET    /v1/admin/users         → {users}
//   POST   /v1/admin/users         {email, name?, language?} → {users}: invites someone, by email
//   PATCH  /v1/admin/users/<id>    {email?, name?, disabled?} → {users}

export const ACCOUNT_AUTH_PATHS = new Set(['/v1/auth/invite', '/v1/auth/email', '/v1/auth/email/verify', '/v1/auth/app', '/v1/auth/refresh', '/v1/auth/signout'])

const CODES_PER_HOUR = 5
const HOUR = 3_600_000
/** Codes one invitation link can send, whatever the emails: it isn't a way to write to strangers. */
const CODES_PER_INVITE = 10
/** A group's link: enough for everyone on the same evening, a second try included. */
const CODES_PER_SEAT = 3
export const MAX_SEATS = 50

type Json = Record<string, unknown>
type Log = (fields: Json) => void

export interface AccountDeps<Session> {
  accounts: Accounts
  mailer: Mailer | null
  installURL: string
  siteURL: string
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
  forgetPhotos: (userID: string) => Promise<void>
}

const wrongCode = (): HttpError => new HttpError(401, 'authentication_error', 'Wrong or expired code', { code: 'wrong_code' })
const signedOut = (): HttpError => new HttpError(401, 'authentication_error', 'Signed out: sign in again', { code: 'signed_out' })
const bad = (message: string, code?: string): HttpError => new HttpError(400, 'invalid_request_error', message, { code })

const token = (v: unknown, name: string): string => {
  if (typeof v !== 'string' || !v || v.length > 200) throw bad(`${name} is missing`)
  return v
}
const platformField = (v: unknown): Platform => {
  if (!PLATFORMS.includes(v as Platform)) throw bad(`platform must be one of ${PLATFORMS.join(', ')}`)
  return v as Platform
}
const nameField = (v: unknown): string | null => {
  if (v === null || v === undefined) return null
  if (typeof v !== 'string' || v.length > 100 || /\p{Cc}/u.test(v)) throw bad('name must be up to 100 characters')
  return v.trim() || null
}

export class AccountRoutes<Session extends object> {
  private readonly d: AccountDeps<Session>
  private readonly perEmail: RateLimiter
  private readonly perInvite: RateLimiter
  private sending: Promise<unknown> = Promise.resolve()

  constructor(d: AccountDeps<Session>) {
    this.d = d
    this.perEmail = new RateLimiter(CODES_PER_HOUR, d.now, HOUR)
    this.perInvite = new RateLimiter(CODES_PER_INVITE, d.now, 24 * HOUR)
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
    if (path === '/v1/auth/invite') {
      await this.openInvite(body.invite)
      return {}
    }
    if (path === '/v1/auth/app') return this.openApp(body, ip)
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

  private async openInvite(v: unknown): Promise<{ id: string; seats: number }> {
    const invite = await this.d.accounts.openInvite(token(v, 'invite'))
    if (!invite) throw inviteGone()
    return invite
  }

  private async requestCode(body: Json): Promise<{ request: string }> {
    const email = normalizeEmail(body.email)
    if (!email) throw bad('email must be an email address', 'invalid_email')
    const mailer = this.mailer()
    const invite = body.invite === undefined ? undefined : await this.openInvite(body.invite)
    // Counted for every address, invited or not.
    const wait = this.perEmail.take(email) || (invite ? this.perInvite.take(invite.id, Math.max(CODES_PER_INVITE, invite.seats * CODES_PER_SEAT)) : 0)
    if (wait > 0) throw new HttpError(429, 'rate_limit_error', 'Too many codes for this email, try again later', { code: 'too_many_codes', params: { minutes: Math.ceil(wait / 60) } })
    const account = await this.d.accounts.invited(email, this.d.review?.email === email)
    const who = account ? { user: account.id, email } : invite ? { email, invite: invite.id } : undefined
    const request = randomBytes(32).toString('base64url')
    if (who) {
      this.later('code', async () => {
        const review = this.d.review?.email === email ? this.d.review.code : undefined
        const code = await this.d.accounts.createCode(who, request, review)
        if (review) return
        await mailer.send(codeEmail(email, code, emailLanguage(body.language), CODE_MINUTES))
      })
    }
    return { request }
  }

  private async openApp(body: Json, ip: string): Promise<object> {
    const platform = platformField(body.platform)
    const r = await this.d.accounts.usePass(token(body.pass, 'pass'), platform)
    if (!r) throw new HttpError(401, 'authentication_error', 'This link was used or is too old', { code: 'pass_gone' })
    return this.signedIn(r, platform, ip)
  }

  private async verify(body: Json, ip: string): Promise<object> {
    const platform = platformField(body.platform)
    const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : ''
    if (!/^\d{6}$/.test(code)) throw wrongCode()
    const r = await this.d.accounts.verifyCode(token(body.request, 'request'), code, platform)
    if (!r) {
      this.d.log({ event: 'code_rejected', ip })
      throw wrongCode()
    }
    return this.signedIn(r, platform, ip)
  }

  private signedIn(r: { user: User; refreshToken: string }, platform: Platform, ip: string): object {
    const subject = userSubject(r.user.id)
    this.d.log({ event: 'signed_in', subject, platform, ip })
    return { ...this.d.issue(subject, platform), refreshToken: r.refreshToken, account: this.view(r.user) }
  }

  private view(u: User): object {
    return { id: u.id, email: u.email, name: u.name, created: u.created, install: this.d.installURL || null, admin: this.d.accounts.isAdmin(u) }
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
      await this.d.forgetPhotos(userID)
      this.d.log({ event: 'account_deleted', client: subject })
      return {}
    }
    return undefined
  }

  async appPass(userID: string): Promise<{ pass: string }> {
    return { pass: await this.d.accounts.createPass(userID) }
  }

  /** `/v1/invite-links` and `/v1/invite-links/<id>`. */
  async inviteLinks(method: string | undefined, path: string, readJSON: () => Promise<Json>, userID: string): Promise<object | undefined> {
    const id = /^\/v1\/invite-links\/([0-9a-f-]{36})$/.exec(path)?.[1]
    if (id ? method !== 'DELETE' : path !== '/v1/invite-links' || (method !== 'GET' && method !== 'POST')) return undefined
    const { accounts, siteURL, review } = this.d
    const me = await accounts.get(userID)
    if (!me) throw signedOut()
    // The links lead to the website. The review account never invites.
    if (!siteURL || me.email === review?.email) throw new HttpError(403, 'permission_error', "Invites aren't open", { code: 'invites_closed' })
    const limit = accounts.isAdmin(me) ? null : this.d.invitesPerPerson
    const client = userSubject(userID)
    let made: string | undefined
    if (id) {
      if (!(await accounts.cancelInvite(userID, id))) throw inviteGone()
      this.d.log({ event: 'invite_cancelled', client })
    } else if (method === 'POST') {
      const { seats = 1 } = await readJSON()
      if (!Number.isInteger(seats) || (seats as number) < 1 || (seats as number) > MAX_SEATS) throw bad(`seats must be from 1 to ${MAX_SEATS}`)
      if (seats !== 1 && !accounts.isAdmin(me)) throw new HttpError(403, 'permission_error', 'Only an admin can make a link for a group')
      made = await accounts.createInvite(userID, limit, seats as number)
      this.d.log({ event: 'invite_made', client, seats })
    }
    const links = await accounts.inviteLinks(userID)
    return {
      ...(made ? { made } : {}),
      links: links.map(({ token, ...l }) => ({ ...l, url: `${siteURL}/join/${token}` })),
      left: limit === null ? null : Math.max(0, limit - links.length),
    }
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
      this.later('invite', () => mailer.send(inviteEmail(email, emailLanguage(body.language), { site: this.d.siteURL, install: this.d.installURL })))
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
