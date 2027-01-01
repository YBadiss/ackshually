import { X509Certificate } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { APPLE_APP_ATTEST_ROOT_CA } from './attest.ts'
import { ACCOUNT_AUTH_PATHS, AccountRoutes } from './account-routes.ts'
import { Accounts, subjectUser, userSubject } from './accounts.ts'
import { AUTH_PATHS, AuthRoutes, clientIP } from './auth-routes.ts'
import { Devices } from './devices.ts'
import { Sessions, type Session } from './sessions.ts'
import { TesseractJsEngine } from '../../Engine/src/ocr/tesseractjs.ts'
import { received, signedByResend } from './inbox.ts'
import { privacyPage } from './privacy.ts'
import { Backups } from './backup.ts'
import { DailyReview, reviewDays } from './dailyReview.ts'
import { BookArchive } from './bookArchive.ts'
import { BookClaims } from './bookClaims.ts'
import type { BookDisk } from './bookDisk.ts'
import { receivedEmail, resendMailer, type Mailer } from './email.ts'
import { type AnswerSave, EngineRoutes, HttpError } from './engine.ts'
import { Finder, type Inspector, mutoolInspector } from './find/finder.ts'
import { searchWeb } from './find/search.ts'
import { Library, MAX_LIBRARY_BODY } from './library.ts'
import { Postgres } from './postgres.ts'
import { Photos } from './photos.ts'
import { PostgresFiles } from './postgresFiles.ts'
import { mutoolDrawer, type PageDrawer } from './pagePictures.ts'
import { mutoolShrinker, type Shrinker } from './shrink.ts'
import { Caps } from './admin.ts'
import { Alerts, type Machine, thisMachine, watchedMailer } from './alerts.ts'
import { insights } from './insights.ts'
import { spending } from './spend.ts'
import { isAdmin, isDeveloper, type Config } from './config.ts'
import { hear, HEARING_MODEL, MAX_HEARING_BODY, recording } from './hearing.ts'
import { speechLine, Voice, VOICE_MODEL } from './speech.ts'
import { RateLimiter, Store } from './store.ts'
import { costUSD, emptyUsage, UsageTap } from './usage.ts'
import { filterBetas, validate, ValidationError } from './validate.ts'

// Every API route takes one credential, a session token from an exchange endpoint (/v1/auth/*, auth-routes.ts),
// checked by `authorize` below; routes only see the session's subject. See README.md › How a client authenticates.
//
// The app's ClaudeProvider talks to this server exactly as it would to api.anthropic.com (same path, body and
// SSE stream), with a session token instead of the API key. Requests are checked, forwarded with the real key, and
// the upstream stream is piped back byte for byte while its usage is recorded.
//
// Raw fetch rather than the Anthropic SDK: this is a transparent pass-through, and the client parses the
// Anthropic wire format itself, so re-serialising SDK events would only add a way to drift.

/** Error in Anthropic's shape, so the app's existing error handling shows it. */
/** Anthropic's error shape, plus an optional stable `code` (and `params`) the app shows in its own language (#102). */
function sendError(res: ServerResponse, status: number, type: string, message: string, headers: Record<string, string> = {},
                   o: { code?: string; params?: Record<string, string | number> } = {}): void {
  if (res.headersSent) return void res.end()
  res.writeHead(status, { 'content-type': 'application/json', ...headers })
  res.end(JSON.stringify({ type: 'error', error: { type, message, ...(o.code ? { code: o.code } : {}), ...(o.params ? { params: o.params } : {}) } }))
}

class TooLarge extends Error {}

async function readBody(req: IncomingMessage, max: number): Promise<Buffer> {
  const declared = Number(req.headers['content-length'] ?? 0)
  if (declared > max) throw new TooLarge()
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > max) throw new TooLarge()
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

const print = (fields: Record<string, unknown>): void => console.log(JSON.stringify({ ts: new Date().toISOString(), ...fields }))
/** Engine log events kept in the database (`engine_events`). */
const keptEvents = new Set(['answer', 'rulebook', 'rulebook_missing', 'shrink', 'ocr_queued', 'ocr_done', 'ocr_failed', 'engine_error'])

export interface AppOptions {
  limiter?: RateLimiter
  /** The library's own, per person. */
  libraryLimiter?: RateLimiter
  /** App Attest's root CA (tests pass their own) and the clock (sessions, challenges, certificate dates). */
  rootCA?: X509Certificate
  now?: () => number
  /** Tests: fixed challenges, which their App Attest fixtures signed. */
  newChallenge?: () => string
  /** Shrinks big rulebooks on arrival; default: `mutool` per the config (tests pass a stand-in). */
  shrinker?: Shrinker | null
  /** Draws pages for the web version; default: `mutool` too. */
  drawer?: PageDrawer | null
  /** Opens PDFs found on the web (default: `mutool`), and, for tests, a site on this machine. */
  inspector?: Inspector
  isAllowedAddress?: (address: string) => boolean
  /** How full the machine is; default: this one. */
  machine?: () => Promise<Machine>
  /** Sends sign-in codes and invites; default: Resend per the config (tests keep what's sent). */
  mailer?: Mailer | null
}

/** `empty`: what no body at all means (default: an error). */
async function readJSON(req: IncomingMessage, max: number, empty = ''): Promise<Record<string, unknown>> {
  let body: Buffer
  try {
    body = await readBody(req, max)
  } catch (e) {
    if (e instanceof TooLarge) throw new HttpError(413, 'request_too_large', 'Request is too large')
    throw e
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(body.toString('utf8') || empty)
  } catch {
    throw new HttpError(400, 'invalid_request_error', 'Body is not valid JSON')
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new HttpError(400, 'invalid_request_error', 'Body must be a JSON object')
  return parsed as Record<string, unknown>
}

const saveAnswer =
  (library: Library) =>
  async (client: string, changes: AnswerSave): Promise<void> => {
    const { rejected } = await library.apply(subjectUser(client)!, changes)
    if (rejected.length) throw new Error(rejected.map((r) => `${r.kind}: ${r.message}`).join('; '))
  }

export function createApp(config: Config, store: Store, options: AppOptions = {}): Server & { idle(): Promise<void> } {
  const limiter = options.limiter ?? new RateLimiter(config.requestsPerMinute)
  const now = options.now ?? Date.now
  let alerts: Alerts | null = null
  const log = (fields: Record<string, unknown>): void => {
    print(fields)
    alerts?.saw(fields)
  }
  const sessions = new Sessions(store.db, now)
  sessions.keepDevSubjects(config.devTokens.values())
  // Accounts and libraries: only with a database (#141).
  const postgres = config.databaseURL ? new Postgres(config.databaseURL, log) : null
  const accounts = postgres && new Accounts(postgres, config.adminEmails, now)
  const library = postgres && new Library(postgres, now)
  // Migrates now rather than on the first request; if the database is down, that request tries again.
  postgres?.ready().catch((e: unknown) => log({ event: 'postgres_error', error: String(e) }))
  const admin = (subject: string): boolean => isAdmin(subject, config.adminSubjects) || (accounts?.knownAdmin(subject) ?? false)
  const auth = new AuthRoutes({
    isAdmin: admin,
    config,
    sessions,
    devices: new Devices(store.db),
    rootCA: options.rootCA ?? new X509Certificate(APPLE_APP_ATTEST_ROOT_CA),
    now,
    log,
    newChallenge: options.newChallenge,
  })
  const ocr = config.ocrWorkers > 0 ? new TesseractJsEngine({ workers: config.ocrWorkers }) : null
  const shrinker =
    options.shrinker !== undefined
      ? options.shrinker
      : config.shrinkTool
        ? mutoolShrinker({ bin: config.shrinkTool, dpi: config.shrinkDPI, timeoutMs: config.shrinkTimeoutMs, memoryBytes: config.shrinkMemoryBytes })
        : null
  // Engine timings and upload events also go to the database, where they can be read without the process logs.
  const engineLog = (fields: Record<string, unknown>): void => {
    log(fields)
    if (typeof fields.event === 'string' && keptEvents.has(fields.event)) store.event(fields)
  }
  const drawer = options.drawer !== undefined ? options.drawer : config.shrinkTool ? mutoolDrawer({ bin: config.shrinkTool, memoryBytes: config.shrinkMemoryBytes }) : null
  const caps = new Caps(store.db, config)
  const claims = new BookClaims(store.db)
  // Where accounts' books are kept: another FileStore (Spaces/S3) goes here.
  const files = postgres && new PostgresFiles(postgres)
  const photos = postgres && files ? new Photos(postgres, files) : null
  const archive = postgres && files ? (disk: BookDisk) => new BookArchive({ pg: postgres, files, db: store.db, claims, disk, log }) : undefined
  const inspect = options.inspector ?? (config.shrinkTool ? mutoolInspector({ bin: config.shrinkTool, memoryBytes: config.shrinkMemoryBytes }) : null)
  const finder =
    config.braveApiKey && inspect
      ? new Finder({
          search: (game, language, signal) => searchWeb({ apiKey: config.braveApiKey, baseURL: config.braveBaseURL }, game, language, signal),
          inspect,
          dir: join(tmpdir(), `ackshually-found-${config.port}`),
          maxBytes: config.maxPDFBytes,
          log,
          isAllowedAddress: options.isAllowedAddress,
        })
      : null
  // Each search is paid for.
  const searchLimiter = new RateLimiter(config.searchesPerDay, now, 86_400_000)
  const allSearches = new RateLimiter(config.searchesPerDayTotal, now, 86_400_000)
  const engine = new EngineRoutes({ config, finder, claims, archive, saveAnswer: library ? saveAnswer(library) : undefined, photos, record: (r) => store.record(r), log: engineLog, ocr, shrinker, drawer })
  void engine.archive?.catchUp()
  void engine.drawAllAhead()
  const catchUp = setInterval(() => void engine.archive?.catchUp(), 3_600_000)
  catchUp.unref()
  const post = options.mailer !== undefined ? options.mailer : config.resendApiKey ? resendMailer({ apiKey: config.resendApiKey, from: config.emailFrom }) : null
  const mailer = post && watchedMailer(post, () => alerts)
  if (config.alerts && post && config.adminEmails.size) {
    alerts = new Alerts({
      db: store.db,
      mailer: post,
      to: config.adminEmails,
      now,
      log: print,
      dayUSD: config.alertDayUSD,
      monthUSD: config.alertMonthUSD,
      dayCapUSD: () => caps.totalCap,
      machine: options.machine ?? thisMachine(tmpdir()),
      database: postgres && (() => postgres.tx((db) => db.query('SELECT 1'))),
      page: config.siteURL && `${config.siteURL}/admin`,
    })
    const failed = (e: unknown): void => print({ event: 'alerts_failed', error: String(e) })
    alerts.start().catch(failed)
    setInterval(() => void alerts!.tick().catch(failed), 300_000).unref()
  }
  const backups =
    postgres && files && config.backupDir
      ? new Backups({
          pg: postgres,
          files,
          dir: config.backupDir,
          days: config.backupDays,
          now,
          log,
        })
      : null
  // A backup a day, looked at every hour: a restart or a failure doesn't skip one.
  void backups?.tick()
  const backupTimer = setInterval(() => void backups?.tick(), 3_600_000)
  backupTimer.unref()
  const hidden = config.review ? [config.review.email] : []
  const claude = { apiKey: config.anthropicApiKey, baseURL: config.anthropicBaseURL, anthropicVersion: config.anthropicVersion }
  const review = postgres && new DailyReview({ pg: postgres, store, claude, totalCap: () => caps.totalCap, hidden, now, log })
  void review?.tick()
  const reviewTimer = setInterval(() => void review?.tick(), 3_600_000)
  reviewTimer.unref()
  const accountRoutes =
    accounts &&
    new AccountRoutes({
      accounts,
      mailer,
      installURL: config.appInstallURL,
      siteURL: config.siteURL,
      invitesPerPerson: config.invitesPerPerson,
      review: config.review,
      now,
      log,
      issue: (subject, platform) => auth.issue(subject, platform),
      endSessions: (subject) => void sessions.revoke(subject),
      forgetBooks: (subject) => engine.releaseAll(subject),
      forgetPhotos: async (user) => photos?.forget(user),
    })
  // Spam to our address can't use up the emails we can send in a day.
  const inboxLimiter = new RateLimiter(10, now, 3_600_000)
  const contact = /<([^>]+)>/.exec(config.emailFrom)?.[1] ?? config.emailFrom

  /** `POST /v1/email/received`, from Resend: someone wrote to our address, tell the admins. */
  async function emailReceived(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const body = await readBody(req, 1024 * 1024)
    if (!signedByResend(req.headers, body, config.resendWebhookSecret, now())) return sendError(res, 401, 'authentication_error', 'Bad signature')
    const mail = received(body)
    if (mail && inboxLimiter.take('') === 0) {
      // A failure is an error reply, so Resend calls again.
      for (const to of config.adminEmails) await mailer?.send(receivedEmail(to, mail.from, mail.subject))
    }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end('{}')
  }

  const voice = config.googleTTSApiKey ? new Voice({ apiKey: config.googleTTSApiKey, baseURL: config.googleTTSBaseURL }) : null
  // An answer is said in two or three lines.
  const speechLimiter = new RateLimiter(40, now)
  const hearingLimiter = new RateLimiter(20, now)

  // A sync sends several requests in a row, and none of them costs money.
  const libraryLimiter = options.libraryLimiter ?? new RateLimiter(120, now)

  /**
   * The one check every API route makes: a live session token → its session, else a 401 is sent. An expired
   * one says so (`App token expired`): the client exchanges its proof again and retries.
   */
  function authorize(req: IncomingMessage, res: ServerResponse): Session | undefined {
    const token = req.headers.authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]
    const check = token?.startsWith('acks_') ? sessions.check(token) : undefined
    if (check && 'subject' in check) return check
    if (check?.expired) {
      sendError(res, 401, 'authentication_error', 'App token expired', { 'www-authenticate': 'Bearer error="invalid_token"' })
      return undefined
    }
    sendError(res, 401, 'authentication_error', 'Missing or unknown session token')
    return undefined
  }

  /** `GET /v1/me`: who the session is for, whether clients treat it as a developer (`DEVELOPER_SUBJECTS`) and
   *  whether it's an admin (`ADMIN_SUBJECTS`). */
  const me = (session: Session) => ({
    subject: session.subject,
    developer: isDeveloper(session.subject, config.developerSubjects) || admin(session.subject),
    admin: admin(session.subject),
    expiresAt: new Date(session.expiresAt).toISOString(),
  })

  /** The subject's daily cap (its own if an admin set one, else the default; a developer subject has its own,
   *  smaller one: a leaked dev token can't spend a device's share), and the total cap (`Caps`). */
  const overDailyCap = (client: string): boolean => {
    const cap = caps.capFor(client).usd
    return (cap !== null && store.spentToday(client) >= cap) || store.spentToday() >= caps.totalCap
  }

  /** `admin`, reading the account again: after a restart, or when it was changed. */
  async function checkedAdmin(subject: string): Promise<boolean> {
    const user = subjectUser(subject)
    // A database that's down leaves what was last known.
    if (accounts && user) await accounts.get(user).catch(() => undefined)
    return admin(subject)
  }

  /** `/v1/account…`, `/v1/invite-links…`, `/v1/photos/…` and `/v1/library/changes`: only for someone signed in to an account. */
  async function accountRoute(req: IncomingMessage, res: ServerResponse, path: string, query: string): Promise<void> {
    if (!accountRoutes || !library) return sendError(res, 404, 'not_found_error', 'Not found')
    const session = authorize(req, res)
    if (!session) return
    const user = subjectUser(session.subject)
    if (!user) return sendError(res, 403, 'permission_error', 'Sign in to an account first', {}, { code: 'account_required' })
    const wait = libraryLimiter.take(session.subject)
    if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    try {
      if (path.startsWith('/v1/photos/')) {
        const photo = req.method === 'GET' ? await photos?.get(user, path.slice('/v1/photos/'.length)) : undefined
        if (!photo) return sendError(res, 404, 'not_found_error', 'Not found')
        res.writeHead(200, { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000, immutable' })
        res.end(photo.jpeg)
        return
      }
      let body: object | undefined
      if (path === '/v1/account') body = await accountRoutes.account(req.method, user)
      else if (path === '/v1/account/app-pass' && req.method === 'POST') body = await accountRoutes.appPass(user)
      else if (path.startsWith('/v1/invite-links')) body = await accountRoutes.inviteLinks(req.method, path, () => readJSON(req, 1024, '{}'), user)
      else if (path === '/v1/library/changes' && req.method === 'GET') {
        const since = new URLSearchParams(query).get('since') ?? '0'
        if (!/^\d{1,15}$/.test(since)) throw new HttpError(400, 'invalid_request_error', 'since must be a revision')
        const games = new URLSearchParams(query).get('games') ?? ''
        body = await library.changes(user, Number(since), { games: /^\d{1,6}$/.test(games) ? Number(games) : undefined, languages: req.headers['accept-language'] })
      } else if (path === '/v1/library/changes' && req.method === 'POST') body = await library.apply(user, await readJSON(req, MAX_LIBRARY_BODY))
      if (!body) return sendError(res, 404, 'not_found_error', 'Not found')
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(body))
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      throw e
    }
  }

  /** `/v1/admin/*` (admin.ts): only for `ADMIN_SUBJECTS`, 403 for every other session. */
  async function adminRoute(req: IncomingMessage, res: ServerResponse, path: string, query: string): Promise<void> {
    const session = authorize(req, res)
    if (!session) return
    const subject = session.subject
    if (!(await checkedAdmin(subject))) {
      log({ event: 'admin_denied', client: subject, path })
      return sendError(res, 403, 'permission_error', 'Not an admin')
    }
    const reply = (body: unknown): void => {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    // Whose spend it is: an id says nothing. The caps still work when the accounts' database is down.
    const usage = async (): Promise<object> => {
      const u = caps.usage()
      const emails = new Map((await accounts?.list().catch(() => []))?.map((a) => [userSubject(a.id), a.email]))
      return { ...u, subjects: u.subjects.map((s) => ({ ...s, email: emails.get(s.subject) ?? null })) }
    }
    try {
      if (req.method === 'GET' && path === '/v1/admin/usage') return reply(await usage())
      if (req.method === 'PUT' && path === '/v1/admin/caps') {
        const wait = limiter.take(subject)
        if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
        for (const change of caps.apply(await readJSON(req, 64 * 1024))) {
          const fields = { event: 'admin_change', client: subject, ...change }
          log(fields)
          store.event(fields)
        }
        return reply(await usage())
      }
      if (req.method === 'GET' && path === '/v1/admin/insights' && postgres) {
        return reply(await insights(postgres, new URLSearchParams(query), { now: now(), team: config.adminEmails, hidden }))
      }
      if (req.method === 'GET' && path === '/v1/admin/reviews' && postgres) {
        return reply(await reviewDays(postgres, store.db, new URLSearchParams(query), { now: now(), team: config.adminEmails, hidden }))
      }
      if (req.method === 'GET' && path === '/v1/admin/spend') {
        const admins = (await accounts?.list().catch(() => []))?.filter((u) => config.adminEmails.has(u.email)).map((u) => userSubject(u.id)) ?? []
        return reply(spending(store.db, new URLSearchParams(query), [...config.adminSubjects, ...admins]))
      }
      const users = await accountRoutes?.admin(req.method, path, () => readJSON(req, 64 * 1024), subject)
      if (users) return reply(users)
      sendError(res, 404, 'not_found_error', 'Not found')
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      throw e
    }
  }

  async function authRoute(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    const ip = clientIP(req)
    const wait = auth.limit(ip)
    if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    try {
      const body = ACCOUNT_AUTH_PATHS.has(path)
        ? await accountRoutes?.auth(path, await readJSON(req, 64 * 1024), ip)
        : await auth.handle(path, () => readJSON(req, 64 * 1024), ip)
      if (!body) return sendError(res, 404, 'not_found_error', 'Not found')
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify(body))
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      throw e
    }
  }

  /** Engine routes (Engine/): same session, per-minute limit and daily caps as /v1/messages. */
  async function engineRoute(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    const session = authorize(req, res)
    if (!session) return
    const client = session.subject
    // Checking for a rulebook (and its OCR progress), its glossary, and forgetting one are free; uploads and answers
    // count against the per-minute limit.
    if (req.method !== 'HEAD' && req.method !== 'GET' && req.method !== 'DELETE' && path !== '/v1/rulebooks/glossary' && path !== '/v1/rulebooks/highlights') {
      const wait = limiter.take(client)
      if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    }
    const searching = path === '/v1/rulebooks/find' && req.method === 'POST' && finder !== null
    if ((path === '/v1/answer' || path === '/v1/rulebooks/sort' || searching) && (overDailyCap(client) || (searching && (searchLimiter.take(client) > 0 || allSearches.take('') > 0)))) {
      log({ event: 'daily_limit', client })
      return sendError(res, 429, 'rate_limit_error', "Today's usage limit is reached, try again tomorrow", {}, { code: 'daily_limit' })
    }
    try {
      if (!(await engine.handle(req, res, path, client))) sendError(res, 404, 'not_found_error', 'Not found')
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      throw e
    }
  }

  /** `POST /v1/speech` (speech.ts): counts in the same daily caps as the answers. Whatever goes wrong, the app has the phone's voice. */
  async function speech(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const started = Date.now()
    const session = authorize(req, res)
    if (!session) return
    if (!voice) return sendError(res, 404, 'not_found_error', 'Not found')
    const client = session.subject
    const wait = speechLimiter.take(client)
    if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    try {
      const line = speechLine(await readJSON(req, 16 * 1024))
      let audio = voice.known(line)
      if (!audio) {
        if (overDailyCap(client)) {
          log({ event: 'daily_limit', client })
          return sendError(res, 429, 'rate_limit_error', "Today's usage limit is reached, try again tomorrow", {}, { code: 'daily_limit' })
        }
        // Not stopped when the app hangs up: it is paid for, and kept for the next time.
        const said = await voice.say(line, AbortSignal.timeout(15_000))
        audio = said.audio
        const durationMs = Date.now() - started
        store.record({ client, use: 'night', status: 200, durationMs, usage: { ...emptyUsage(), model: VOICE_MODEL }, costUSD: said.costUSD })
        log({ event: 'speech', client, durationMs, costUSD: said.costUSD, language: line.language })
      }
      res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': audio.length, 'cache-control': 'no-store' })
      res.end(audio)
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      log({ event: 'speech_error', client, durationMs: Date.now() - started, error: String(e) })
      sendError(res, 502, 'api_error', 'Could not reach the voice')
    }
  }

  /** `POST /v1/hearing` (hearing.ts): counts in the same daily caps as the answers. */
  async function hearing(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const started = Date.now()
    const session = authorize(req, res)
    if (!session) return
    if (!config.geminiApiKey) return sendError(res, 404, 'not_found_error', 'Not found')
    const client = session.subject
    const wait = hearingLimiter.take(client)
    if (wait > 0) return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    if (overDailyCap(client)) {
      log({ event: 'daily_limit', client })
      return sendError(res, 429, 'rate_limit_error', "Today's usage limit is reached, try again tomorrow", {}, { code: 'daily_limit' })
    }
    try {
      const heard = await hear({ apiKey: config.geminiApiKey, baseURL: config.geminiBaseURL }, recording(await readJSON(req, MAX_HEARING_BODY)), AbortSignal.timeout(15_000))
      const durationMs = Date.now() - started
      const { inputTokens, outputTokens, costUSD } = heard
      store.record({ client, use: 'night', status: 200, durationMs, usage: { ...emptyUsage(), model: HEARING_MODEL, inputTokens, outputTokens }, costUSD })
      log({ event: 'hearing', client, durationMs, costUSD, empty: !heard.text })
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
      res.end(JSON.stringify({ text: heard.text }))
    } catch (e) {
      if (e instanceof HttpError) return sendError(res, e.status, e.type, e.message, {}, { code: e.code, params: e.params })
      log({ event: 'hearing_error', client, durationMs: Date.now() - started, error: String(e) })
      sendError(res, 502, 'api_error', 'Could not reach the transcription')
    }
  }

  async function messages(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const started = Date.now()
    const session = authorize(req, res)
    if (!session) return
    const client = session.subject

    const wait = limiter.take(client)
    if (wait > 0) {
      return sendError(res, 429, 'rate_limit_error', 'Too many requests, try again shortly', { 'retry-after': String(wait) }, { code: 'rate_limited' })
    }
    if (overDailyCap(client)) {
      log({ event: 'daily_limit', client })
      return sendError(res, 429, 'rate_limit_error', "Today's usage limit is reached, try again tomorrow", {}, { code: 'daily_limit' })
    }

    let body: Buffer
    let model: string
    try {
      body = await readBody(req, config.maxBodyBytes)
      ;({ model } = validate(JSON.parse(body.toString('utf8')), config))
    } catch (e) {
      if (e instanceof TooLarge) return sendError(res, 413, 'request_too_large', 'Request is too large')
      const message = e instanceof ValidationError ? e.message : 'Body is not valid JSON'
      log({ event: 'rejected', client, reason: message })
      return sendError(res, 400, 'invalid_request_error', message)
    }

    // Stop the upstream request (and its billing) when the app hangs up, e.g. the user asked something else.
    const abort = new AbortController()
    res.on('close', () => abort.abort())

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-api-key': config.anthropicApiKey,
      'anthropic-version': config.anthropicVersion,
    }
    const betas = filterBetas(req.headers['anthropic-beta'] as string | undefined)
    if (betas) headers['anthropic-beta'] = betas

    let upstream: Response
    try {
      upstream = await fetch(`${config.anthropicBaseURL}/v1/messages`, { method: 'POST', headers, body: new Uint8Array(body), signal: abort.signal })
    } catch (e) {
      if (abort.signal.aborted) return
      log({ event: 'upstream_error', client, error: String(e) })
      return sendError(res, 502, 'api_error', 'Could not reach the model provider')
    }

    const requestId = upstream.headers.get('request-id') ?? undefined
    const passHeaders: Record<string, string> = {
      'content-type': upstream.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-cache',
      // Tells nginx not to buffer, so tokens reach the phone as they arrive.
      'x-accel-buffering': 'no',
    }
    for (const h of ['request-id', 'retry-after']) {
      const v = upstream.headers.get(h)
      if (v) passHeaders[h] = v
    }
    res.writeHead(upstream.status, passHeaders)

    const tap = new UsageTap()
    let completed = false
    try {
      if (upstream.body) {
        for await (const chunk of upstream.body) {
          if (upstream.ok) tap.push(chunk)
          if (!res.write(chunk)) await new Promise((resolve) => res.once('drain', resolve))
        }
      }
      completed = true
    } catch (e) {
      if (!abort.signal.aborted) log({ event: 'stream_error', client, requestId, error: String(e) })
    } finally {
      res.end()
      const usage = tap.usage
      usage.model ??= model
      const cost = costUSD(usage)
      const durationMs = Date.now() - started
      store.record({ client, use: 'tool', status: upstream.status, durationMs, requestId, usage, costUSD: cost })
      // An aborted stream only has the usage seen so far, so its cost is a lower bound.
      log({ event: 'request', client, status: upstream.status, completed, durationMs, requestId, costUSD: cost, ...usage })
    }
  }

  const server = createServer((req, res) => {
    const [path = '/', query = ''] = (req.url ?? '/').split('?')
    // Where to get the iPhone app, for the website's public page.
    if (req.method === 'GET' && path === '/v1/app') {
      res.writeHead(200, { 'content-type': 'application/json' })
      return void res.end(JSON.stringify({ install: config.appInstallURL || null }))
    }
    if (req.method === 'GET' && path === '/health') {
      // For the check from outside (uptime.yml): an alert that can't be emailed has no other way out.
      if (query === 'alerts' && config.alerts && (!alerts || alerts.stuck)) {
        res.writeHead(503, { 'content-type': 'text/plain' })
        return void res.end('An alert could not be emailed')
      }
      res.writeHead(200, { 'content-type': 'text/plain' })
      return void res.end('ok')
    }
    if (req.method === 'GET' && path === '/privacy' && contact) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'max-age=3600', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'" })
      return void res.end(privacyPage(contact))
    }
    if (req.method === 'POST' && path === '/v1/email/received') {
      emailReceived(req, res).catch((e: unknown) => {
        if (e instanceof TooLarge) return sendError(res, 413, 'request_too_large', 'Request is too large')
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (req.method === 'GET' && path === '/v1/me') {
      const session = authorize(req, res)
      if (!session) return
      void checkedAdmin(session.subject).then(() => {
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        res.end(JSON.stringify(me(session)))
      })
      return
    }
    if (path === '/v1/account' || path === '/v1/account/app-pass' || /^\/v1\/invite-links(\/|$)/.test(path) || path.startsWith('/v1/library/') || path.startsWith('/v1/photos/')) {
      accountRoute(req, res, path, query).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (path.startsWith('/v1/admin/')) {
      adminRoute(req, res, path, query).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (path === '/v1/answer' || path === '/v1/answer/stop' || path.startsWith('/v1/rulebooks')) {
      engineRoute(req, res, path).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (req.method === 'POST' && (AUTH_PATHS.has(path) || ACCOUNT_AUTH_PATHS.has(path))) {
      authRoute(req, res, path).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (req.method === 'POST' && path === '/v1/speech') {
      speech(req, res).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (req.method === 'POST' && path === '/v1/hearing') {
      hearing(req, res).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    if (req.method === 'POST' && path === '/v1/messages') {
      messages(req, res).catch((e: unknown) => {
        log({ event: 'internal_error', error: String(e) })
        sendError(res, 500, 'api_error', 'Internal error')
      })
      return
    }
    sendError(res, 404, 'not_found_error', 'Not found')
  })
  const idle = async (): Promise<void> => void (await Promise.all([engine.settled(), review?.settled()]))
  // OCR workers are threads: stop them with the server.
  server.on('close', () => {
    clearInterval(catchUp)
    clearInterval(backupTimer)
    clearInterval(reviewTimer)
    void ocr?.close()
    finder?.close()
    // Answers under way and what's being saved finish first.
    void idle().then(() => postgres?.close())
  })
  return Object.assign(server, { idle })
}
