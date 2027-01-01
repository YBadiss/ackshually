// All settings come from the environment (see .env.example). Parsed once at startup so a bad value fails the
// deploy's health check instead of the first request.

import { normalizeEmail } from './accounts.ts'
import type { AttestEnvironment } from './attest.ts'

export interface Config {
  port: number
  host: string
  anthropicApiKey: string
  anthropicBaseURL: string
  anthropicVersion: string
  /** Developer tokens for `/v1/auth/dev` (the simulator, local tools): sha256 hex → name. Empty (the default)
   *  turns the dev exchange off; no shipped build carries one. */
  devTokens: Map<string, string>
  /** Subjects the clients treat as developers (`developer: true` on the exchanges and `GET /v1/me`): the
   *  app shows its Settings to them. Exact subjects (`device:28321e727978`) or a prefix ending in `*` (`dev:*`).
   *  Empty (the default): nobody. It grants nothing on the server. */
  developerSubjects: string[]
  /** Subjects that may read spend and set the daily caps (`/v1/admin/*`, `admin: true` on the exchanges and
   *  `GET /v1/me`). Exact subjects only, never a `dev:` one: a developer token can't become an admin. */
  adminSubjects: Set<string>
  /** Daily spend cap per developer subject (`dev:<name>`), well under the per-device one. */
  dailyLimitPerDev: number
  /** Session tokens' lifetime (every exchange: App Attest, developer token). */
  sessionTTLMs: number
  /** Accounts and synced libraries (#141): Postgres. '' = off: their routes answer 404 and nothing else changes. */
  databaseURL: string
  /** Sign-in codes and invites: Resend's API key and the sender (`Ackshually <hello@…>`). '' = can't send. */
  resendApiKey: string
  emailFrom: string
  /** Always invited, and admins once signed in. */
  adminEmails: Set<string>
  /** The web version's address, for the invitation links and emails ('' = none: nobody can make a link). */
  siteURL: string
  /** Where to get the iPhone app ('' = not yet). */
  appInstallURL: string
  /** How many people someone who isn't an admin can invite, with a link each. */
  invitesPerPerson: number
  /** Apple's reviewers: an account whose sign-in code never changes. */
  review: { email: string; code: string } | null
  /** Signs Resend's calls to `/v1/email/received` ('' = off). */
  resendWebhookSecret: string
  /** App Attest: `<team ID>.<bundle ID>` and the environments accepted. */
  attestAppID: string
  attestEnvironments: Set<AttestEnvironment>
  /** New attested devices per UTC day, across everyone (each attestation is a new device). */
  maxNewDevicesPerDay: number
  /** Exchange requests (/v1/auth/*) per minute per IP address: they come before any session. */
  authRequestsPerMinute: number
  /** Answers every question. */
  answerModel: string
  allowedModels: Set<string>
  maxTokens: number
  /** Rulebook sorting (S14): its own models and a small output cap. */
  sortModels: Set<string>
  sortMaxTokens: number
  maxBodyBytes: number
  /** Daily spend caps in USD (UTC day). The per-client cap applies to each device separately. */
  dailyLimitPerClient: number
  dailyLimitTotal: number
  /** Emails to the admins when something fails or costs more than usual (alerts.ts). */
  alerts: boolean
  alertDayUSD: number
  alertMonthUSD: number
  requestsPerMinute: number
  dataFolder: string
  /** Answer engine: largest rulebook upload, and the in-memory rulebook cache (total size, idle lifetime). */
  maxPDFBytes: number
  /** Big rulebooks are shrunk on arrival (shrink.ts): above this size, with this `mutool` ('' = off), images
   *  subsampled to this resolution, given this long and this much memory (Linux). */
  shrinkAboveBytes: number
  shrinkTool: string
  shrinkDPI: number
  shrinkTimeoutMs: number
  shrinkMemoryBytes: number
  rulebookCacheBytes: number
  rulebookTTLMinutes: number
  /** Rulebooks kept on disk (bookDisk.ts): the folder ('' = memory only, the default without DATA_FOLDER) and
   *  how long an unused book stays. */
  rulebookDir: string
  rulebookDiskDays: number
  /** The accounts' daily backup (backup.ts): the folder ('' = none, the default without DATA_FOLDER) and how long one
   *  is kept. */
  backupDir: string
  backupDays: number
  /** Each book's rule index, built at upload, and answers through it (docs/index-report.md). Needs the disk
   *  store; on by default with it. */
  indexBooks: boolean
  /** A single book goes as text, like several do, unless there's a photo; off (`INDEX_WHOLE_TEXT=0`): as its PDF
   *  (docs/decisions/2026-12-31-books-as-text.md). */
  indexWholeText: boolean
  /** Several books whose text is at most this many tokens go whole, as one cached block; 0: always the router's
   *  pages (docs/decisions/2026-12-06-whole-books-cached.md). */
  indexWholeTokens: number
  /** Finding rulebooks on the web (find/finder.ts): Brave Search's key. '' = off. */
  braveApiKey: string
  braveBaseURL: string
  /** Searches a day, per person and in all: each one is paid for ($5 per 1,000). */
  searchesPerDay: number
  searchesPerDayTotal: number
  /** Game Night's voice (speech.ts): Google Cloud Text-to-Speech's key. '' = off, the phone's own voice speaks. */
  googleTTSApiKey: string
  googleTTSBaseURL: string
  /** Game Night's ear on the web (hearing.ts): a Gemini API key, of a project with billing. '' = off. */
  geminiApiKey: string
  geminiBaseURL: string
  /** OCR of pages without a text layer (spec S2, #56): tesseract.js workers, 0 = off. */
  ocrWorkers: number
}

const rulebookDir = (env: Record<string, string | undefined>): string => folder(env, 'RULEBOOK_DIR', 'rulebooks')

/** The folder a variable names, else this one in DATA_FOLDER, else none. */
function folder(env: Record<string, string | undefined>, name: string, inData: string): string {
  const dir = env[name]?.trim()
  if (dir !== undefined) return dir
  const data = env.DATA_FOLDER?.trim()
  return data ? `${data.replace(/\/+$/, '')}/${inData}` : ''
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const required = (name: string): string => {
    const v = env[name]?.trim()
    if (!v) throw new Error(`${name} is not set`)
    return v
  }
  const number = (name: string, fallback: number): number => {
    const raw = env[name]?.trim()
    if (!raw) return fallback
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) throw new Error(`${name}=${raw} is not a non-negative number`)
    return n
  }
  const list = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

  const devTokens = new Map<string, string>()
  for (const entry of list(env.DEV_TOKENS ?? '')) {
    const [name, hash] = entry.split(':')
    if (!name || !hash || !/^[0-9a-f]{64}$/.test(hash)) {
      throw new Error(`DEV_TOKENS entry "${entry}" must be <name>:<sha256 hex> (create one with npm run token)`)
    }
    devTokens.set(hash, name)
  }

  const developerSubjects = list(env.DEVELOPER_SUBJECTS ?? '')
  for (const s of developerSubjects) {
    if (!/^[a-z]+:([0-9A-Za-z_.-]+|[0-9A-Za-z_.-]*\*)$/.test(s)) {
      throw new Error(`DEVELOPER_SUBJECTS entry "${s}" must be a subject (device:1a2b3c4d5e6f) or a prefix ending in * (dev:*)`)
    }
  }

  const adminSubjects = new Set(list(env.ADMIN_SUBJECTS ?? ''))
  for (const s of adminSubjects) {
    if (!/^[a-z]+:[0-9A-Za-z_.-]+$/.test(s) || s.startsWith('dev:')) {
      throw new Error(`ADMIN_SUBJECTS entry "${s}" must be an exact subject (device:1a2b3c4d5e6f), not a prefix and not a dev: subject`)
    }
  }

  const adminEmails = new Set<string>()
  for (const [i, e] of list(env.ADMIN_EMAILS ?? '').entries()) {
    const email = normalizeEmail(e)
    // Not the value: startup errors go to the logs.
    if (!email) throw new Error(`ADMIN_EMAILS: entry ${i + 1} is not an email address`)
    adminEmails.add(email)
  }
  const databaseURL = env.DATABASE_URL?.trim() ?? ''
  if (databaseURL && !/^postgres(ql)?:\/\//.test(databaseURL)) throw new Error('DATABASE_URL must start with postgres://')
  const resendApiKey = env.RESEND_API_KEY?.trim() ?? ''
  const emailFrom = env.EMAIL_FROM?.trim() ?? ''
  if (!resendApiKey !== !emailFrom) throw new Error('RESEND_API_KEY and EMAIL_FROM go together')

  const reviewEmail = env.REVIEW_EMAIL ? normalizeEmail(env.REVIEW_EMAIL) : ''
  const reviewCode = env.REVIEW_CODE?.trim() ?? ''
  if (reviewEmail === undefined || !reviewEmail !== !reviewCode || (reviewCode && !/^\d{6}$/.test(reviewCode))) throw new Error('REVIEW_EMAIL and REVIEW_CODE (6 digits) go together')
  if (reviewEmail && adminEmails.has(reviewEmail)) throw new Error("REVIEW_EMAIL can't be an admin")

  const environments = new Set(list(env.APP_ATTEST_ENVIRONMENTS ?? 'production,development'))
  for (const e of environments) {
    if (e !== 'production' && e !== 'development') throw new Error(`APP_ATTEST_ENVIRONMENTS: "${e}" is not production or development`)
  }

  return {
    port: number('PORT', 3002),
    host: env.HOST?.trim() || '127.0.0.1',
    anthropicApiKey: required('ANTHROPIC_API_KEY'),
    anthropicBaseURL: (env.ANTHROPIC_BASE_URL?.trim() || 'https://api.anthropic.com').replace(/\/+$/, ''),
    anthropicVersion: env.ANTHROPIC_VERSION?.trim() || '2026-10-21',
    devTokens,
    developerSubjects,
    adminSubjects,
    dailyLimitPerDev: number('DAILY_LIMIT_USD_PER_DEV', 1),
    sessionTTLMs: number('SESSION_TTL_MINUTES', 60) * 60_000,
    databaseURL,
    resendApiKey,
    emailFrom,
    adminEmails,
    siteURL: (env.SITE_URL?.trim() ?? '').replace(/\/+$/, ''),
    appInstallURL: env.APP_INSTALL_URL?.trim() ?? '',
    invitesPerPerson: number('INVITES_PER_PERSON', 5),
    review: reviewEmail ? { email: reviewEmail, code: reviewCode } : null,
    resendWebhookSecret: env.RESEND_WEBHOOK_SECRET?.trim() ?? '',
    attestAppID: env.APP_ATTEST_APP_ID?.trim() || 'V6C8VFG8GJ.app.ackshually.viewer',
    attestEnvironments: environments as Set<AttestEnvironment>,
    maxNewDevicesPerDay: number('MAX_NEW_DEVICES_PER_DAY', 50),
    authRequestsPerMinute: number('AUTH_REQUESTS_PER_MINUTE', 20),
    answerModel: env.ANSWER_MODEL?.trim() || 'claude-sonnet-5-6',
    allowedModels: new Set(list(env.ALLOWED_MODELS ?? 'claude-sonnet-5-5,claude-opus-5-5')),
    maxTokens: number('MAX_TOKENS', 16000),
    sortModels: new Set(list(env.SORT_MODELS ?? 'claude-haiku-5-5')),
    sortMaxTokens: number('SORT_MAX_TOKENS', 4096),
    // Anthropic's request limit is 32 MB; a base64 PDF is ~4/3 of the file.
    maxBodyBytes: number('MAX_BODY_MB', 32) * 1024 * 1024,
    dailyLimitPerClient: number('DAILY_LIMIT_USD_PER_CLIENT', 5),
    dailyLimitTotal: number('DAILY_LIMIT_USD_TOTAL', 20),
    alerts: env.ALERTS?.trim() === '1',
    alertDayUSD: number('ALERT_DAY_USD', 3),
    alertMonthUSD: number('ALERT_MONTH_USD', 30),
    requestsPerMinute: number('REQUESTS_PER_MINUTE', 10),
    dataFolder: env.DATA_FOLDER?.trim() || './data',
    maxPDFBytes: number('MAX_PDF_MB', 150) * 1024 * 1024,
    shrinkAboveBytes: number('SHRINK_ABOVE_MB', 20) * 1024 * 1024,
    shrinkTool: env.SHRINK_TOOL?.trim() ?? 'mutool',
    shrinkDPI: number('SHRINK_DPI', 200),
    shrinkTimeoutMs: number('SHRINK_TIMEOUT_SECONDS', 60) * 1000,
    shrinkMemoryBytes: number('SHRINK_MEMORY_MB', 800) * 1024 * 1024,
    rulebookCacheBytes: number('RULEBOOK_CACHE_MB', 512) * 1024 * 1024,
    rulebookTTLMinutes: number('RULEBOOK_TTL_MINUTES', 120),
    rulebookDir: rulebookDir(env),
    rulebookDiskDays: number('RULEBOOK_DISK_DAYS', 90),
    backupDir: folder(env, 'BACKUP_DIR', 'backups'),
    backupDays: number('BACKUP_DAYS', 30),
    indexBooks: rulebookDir(env) !== '' && (env.INDEX_BOOKS?.trim() ?? '1') !== '0',
    indexWholeText: env.INDEX_WHOLE_TEXT?.trim() !== '0',
    indexWholeTokens: env.INDEX_WHOLE_TOKENS?.trim() === '0' ? 0 : number('INDEX_WHOLE_TOKENS', 110_000),
    braveApiKey: env.BRAVE_API_KEY?.trim() ?? '',
    braveBaseURL: (env.BRAVE_BASE_URL?.trim() || 'https://api.search.brave.com').replace(/\/+$/, ''),
    searchesPerDay: number('SEARCHES_PER_DAY', 30),
    searchesPerDayTotal: number('SEARCHES_PER_DAY_TOTAL', 100),
    googleTTSApiKey: env.GOOGLE_TTS_API_KEY?.trim() ?? '',
    googleTTSBaseURL: (env.GOOGLE_TTS_BASE_URL?.trim() || 'https://texttospeech.googleapis.com').replace(/\/+$/, ''),
    geminiApiKey: env.GEMINI_API_KEY?.trim() ?? '',
    geminiBaseURL: (env.GEMINI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com').replace(/\/+$/, ''),
    ocrWorkers: Math.floor(number('OCR_WORKERS', 1)),
  }
}

/** Whether a subject is listed in `DEVELOPER_SUBJECTS` (exactly, or under a `prefix*` entry). */
export function isDeveloper(subject: string, patterns: readonly string[]): boolean {
  return patterns.some((p) => (p.endsWith('*') ? subject.startsWith(p.slice(0, -1)) : subject === p))
}

/** Whether a subject is listed in `ADMIN_SUBJECTS` (exactly; `dev:` subjects never are). */
export function isAdmin(subject: string, admins: ReadonlySet<string>): boolean {
  return !subject.startsWith('dev:') && admins.has(subject)
}
