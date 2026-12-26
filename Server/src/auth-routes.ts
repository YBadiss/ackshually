import type { X509Certificate } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { AttestError, clientDataHash, verifyAssertion, verifyAttestation } from './attest.ts'
import { devTokenName } from './auth.ts'
import { isAdmin, isDeveloper, type Config } from './config.ts'
import { Challenges, Devices } from './devices.ts'
import { HttpError } from './engine.ts'
import { PLATFORMS, Sessions, type Platform } from './sessions.ts'
import { RateLimiter } from './store.ts'

// The exchange endpoints: each one checks one kind of proof and issues a session token, the only credential the
// API routes accept (README.md › How a client authenticates). A new proof (Play Integrity: /v1/auth/play, a user
// sign-in) is a new route here; nothing else changes.
//
//   POST /v1/auth/challenge  → {challenge}                       one-time, 5 minutes (App Attest's clientData)
//   POST /v1/auth/apple      {platform, keyID, challenge, attestation}  first time: a new App Attest key
//                            {platform, keyID, challenge, assertion}    afterwards: refresh with the attested key
//   POST /v1/auth/dev        {platform?, token}                  a developer token (DEV_TOKENS; off when empty)
//
// Each answers {token, expiresAt, expiresIn, subject, developer, admin}. Errors come in Anthropic's shape like every route.

export interface Exchange {
  token: string
  /** ISO 8601. */
  expiresAt: string
  /** Seconds. */
  expiresIn: number
  subject: string
  /** The subject is in `DEVELOPER_SUBJECTS`: the client shows its developer settings. Grants nothing here. */
  developer: boolean
  /** The subject is in `ADMIN_SUBJECTS`: it may use `/v1/admin/*` (spend, daily caps). */
  admin: boolean
}

type Log = (fields: Record<string, unknown>) => void

export const AUTH_PATHS = new Set(['/v1/auth/challenge', '/v1/auth/apple', '/v1/auth/dev'])

const base64Field = (body: Record<string, unknown>, key: string, required = true): Buffer | undefined => {
  const v = body[key]
  if (v === undefined && !required) return undefined
  if (typeof v !== 'string' || !v || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(v)) {
    throw new HttpError(400, 'invalid_request_error', `${key} must be base64`)
  }
  return Buffer.from(v, 'base64')
}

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
  private readonly devices: Devices
  private readonly rootCA: X509Certificate
  private readonly now: () => number
  private readonly log: Log
  private readonly challenges: Challenges
  private readonly limiter: RateLimiter
  private readonly isAdmin: (subject: string) => boolean

  constructor(o: { config: Config; sessions: Sessions; devices: Devices; rootCA: X509Certificate; now: () => number; log: Log; newChallenge?: () => string; isAdmin?: (subject: string) => boolean }) {
    this.config = o.config
    this.sessions = o.sessions
    this.devices = o.devices
    this.rootCA = o.rootCA
    this.now = o.now
    this.log = o.log
    this.isAdmin = o.isAdmin ?? ((s) => isAdmin(s, o.config.adminSubjects))
    this.challenges = new Challenges(5 * 60_000, 10_000, o.now, o.newChallenge)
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

  challenge(): { challenge: string } {
    return { challenge: this.challenges.create() }
  }

  /** App Attest: an attestation registers a new key; an assertion proves an attested one again. */
  apple(body: Record<string, unknown>, ip: string): Exchange {
    const platform = platformField(body, 'ios')
    const challenge = stringField(body, 'challenge')
    const keyID = base64Field(body, 'keyID')!
    const attestation = base64Field(body, 'attestation', false)
    const assertion = base64Field(body, 'assertion', false)
    if (!attestation === !assertion) throw new HttpError(400, 'invalid_request_error', 'Send either attestation or assertion')
    if (!this.challenges.take(challenge)) throw new HttpError(401, 'authentication_error', 'Unknown or expired challenge')
    const id = keyID.toString('base64')
    try {
      if (attestation) {
        if (this.devices.get(id)) throw new HttpError(409, 'invalid_request_error', 'This key is already attested')
        if (this.devices.createdToday() >= this.config.maxNewDevicesPerDay) {
          this.log({ event: 'device_cap', ip })
          throw new HttpError(429, 'rate_limit_error', "Today's new-device limit is reached, try again tomorrow")
        }
        const key = verifyAttestation(keyID, attestation, clientDataHash(challenge), {
          appID: this.config.attestAppID,
          rootCA: this.rootCA,
          environments: this.config.attestEnvironments,
          now: new Date(this.now()),
        })
        const device = this.devices.add(keyID, key.publicKeyPEM, key.environment)
        this.log({ event: 'attested', subject: device.subject, environment: key.environment, platform, ip })
        return this.issue(device.subject, platform)
      }
      const device = this.devices.get(id)
      if (!device) throw new HttpError(401, 'authentication_error', 'Unknown key: attest it first')
      if (device.revokedAt) throw new HttpError(403, 'permission_error', 'This device is revoked')
      const counter = verifyAssertion(assertion!, clientDataHash(challenge), device, this.config.attestAppID)
      this.devices.touch(device.keyID, counter)
      return this.issue(device.subject, platform)
    } catch (e) {
      if (!(e instanceof AttestError)) throw e
      this.log({ event: 'attest_rejected', kind: attestation ? 'attestation' : 'assertion', ip, reason: e.message })
      throw new HttpError(401, 'authentication_error', `App Attest rejected: ${e.message}`)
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
    if (path === '/v1/auth/challenge') return this.challenge()
    if (path === '/v1/auth/apple') return this.apple(await readJSON(), ip)
    if (path === '/v1/auth/dev') return this.dev(await readJSON(), ip)
    return undefined
  }
}

/** The caller's address: nginx appends the real one last to X-Forwarded-For (earlier entries are the client's say). */
export function clientIP(req: IncomingMessage): string {
  const forwarded = (req.headers['x-forwarded-for'] as string | undefined)?.split(',').at(-1)?.trim()
  return forwarded || req.socket.remoteAddress || 'unknown'
}
