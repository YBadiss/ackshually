import type { IncomingMessage } from 'node:http'
import { devTokenName } from './auth.ts'
import { isDeveloper, type Config } from './config.ts'
import { HttpError } from './engine.ts'
import { PLATFORMS, type Platform, type Sessions } from './sessions.ts'
import { RateLimiter } from './store.ts'

// Issues the session tokens, the only credential the API routes accept (README.md › How a client authenticates), and
// exchanges developer tokens for one. People sign in with an account: account-routes.ts.
//
//   POST /v1/auth/dev        {platform?, token}   a developer token (DEV_TOKENS; off when empty)
//
// Answers {token, expiresAt, expiresIn, subject, developer, admin}. Errors come in Anthropic's shape like every route.

export interface Exchange {
  token: string
  /** ISO 8601. */
  expiresAt: string
  /** Seconds. */
  expiresIn: number
  subject: string
  /** The subject is in `DEVELOPER_SUBJECTS`: the client shows its developer settings. Grants nothing here. */
  developer: boolean
  /** An admin's account (`ADMIN_EMAILS`): it may use `/v1/admin/*` (spend, daily caps). */
  admin: boolean
}

type Log = (fields: Record<string, unknown>) => void

export const AUTH_PATHS = new Set(['/v1/auth/dev'])

const stringField = (body: Record<string, unknown>, key: string): string => {
  const v = body[key]
  if (typeof v !== 'string' || !v || v.length > 512) throw new HttpError(400, 'invalid_request_error', `${key} is missing`)
  return v
}

const platformField = (body: Record<string, unknown>, fallback: Platform): Platform => {
  const v = body.platform ?? fallback
  if (!PLATFORMS.includes(v as Platform)) throw new HttpError(400, 'invalid_request_error', `platform must be one of ${PLATFORMS.join(', ')}`)
  return v as Platform
}

export class AuthRoutes {
  private readonly config: Config
  private readonly sessions: Sessions
  private readonly now: () => number
  private readonly log: Log
  private readonly limiter: RateLimiter
  private readonly isAdmin: (subject: string) => boolean

  constructor(o: { config: Config; sessions: Sessions; now: () => number; log: Log; isAdmin: (subject: string) => boolean }) {
    this.config = o.config
    this.sessions = o.sessions
    this.now = o.now
    this.log = o.log
    this.isAdmin = o.isAdmin
    this.limiter = new RateLimiter(o.config.authRequestsPerMinute, o.now)
  }

  /** Per IP address, before reading the body. Seconds to wait, else 0. */
  limit(ip: string): number {
    return this.limiter.take(ip)
  }

  issue(subject: string, platform: Platform): Exchange {
    const { token, expiresAt } = this.sessions.issue(subject, platform, this.config.sessionTTLMs)
    return {
      token,
      expiresAt: new Date(expiresAt).toISOString(),
      expiresIn: Math.round((expiresAt - this.now()) / 1000),
      subject,
      developer: isDeveloper(subject, this.config.developerSubjects) || this.isAdmin(subject),
      admin: this.isAdmin(subject),
    }
  }

  /** A developer token (the simulator, local tools). Off when `DEV_TOKENS` is empty; its subjects get the small
   *  `DAILY_LIMIT_USD_PER_DEV` cap. */
  dev(body: Record<string, unknown>, ip: string): Exchange {
    const platform = platformField(body, 'dev')
    if (this.config.devTokens.size === 0) throw new HttpError(403, 'permission_error', 'Developer tokens are off on this server')
    const name = devTokenName(stringField(body, 'token'), this.config.devTokens)
    if (!name) {
      this.log({ event: 'dev_rejected', ip })
      throw new HttpError(401, 'authentication_error', 'Missing or unknown app token')
    }
    return this.issue(`dev:${name}`, platform)
  }

  async handle(path: string, readJSON: () => Promise<Record<string, unknown>>, ip: string): Promise<object | undefined> {
    if (path === '/v1/auth/dev') return this.dev(await readJSON(), ip)
    return undefined
  }
}

/** The caller's address: nginx appends the real one last to X-Forwarded-For (earlier entries are the client's say). */
export function clientIP(req: IncomingMessage): string {
  const forwarded = (req.headers['x-forwarded-for'] as string | undefined)?.split(',').at(-1)?.trim()
  return forwarded || req.socket.remoteAddress || 'unknown'
}
