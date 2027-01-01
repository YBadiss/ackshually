import type { AddressInfo } from 'node:net'
import pg from 'pg'
import { hashToken } from '../../src/auth.ts'
import { loadConfig } from '../../src/config.ts'
import type { Email } from '../../src/email.ts'
import { type AppOptions, createApp } from '../../src/server.ts'
import { RateLimiter, Store } from '../../src/store.ts'

export const OWNER = 'owner@example.com'
export const DEV_TOKEN = 'ack_test-token'

export interface SignedIn {
  token: string
  refreshToken: string
  subject: string
  admin: boolean
  account: { id: string; email: string }
}

/** The whole server on a test database, with emails kept instead of sent and a clock the test moves. */
export class AccountServer {
  readonly emails: Email[] = []
  readonly store: Store
  clock = Date.now()
  failEmails = false
  private readonly databaseURL: string
  private readonly app: ReturnType<typeof createApp>
  base = ''

  constructor(databaseURL: string, env: Record<string, string> = {}, store = new Store(':memory:'), options: AppOptions = {}) {
    this.store = store
    this.databaseURL = databaseURL
    const config = loadConfig({
      ANTHROPIC_API_KEY: 'k',
      DATABASE_URL: databaseURL,
      ADMIN_EMAILS: OWNER,
      SITE_URL: 'https://example.com',
      APP_INSTALL_URL: 'https://example.com/app',
      AUTH_REQUESTS_PER_MINUTE: '1000',
      OCR_WORKERS: '0',
      DEV_TOKENS: `tool:${hashToken(DEV_TOKEN)}`,
      ...env,
    })
    this.app = createApp(config, store, {
      limiter: new RateLimiter(1000),
      now: () => this.clock,
      mailer: {
        send: async (e) => {
          if (this.failEmails) throw new Error('down')
          this.emails.push(e)
        },
      },
      ...options,
    })
  }

  async start(): Promise<this> {
    await new Promise<void>((r) => this.app.listen(0, '127.0.0.1', r))
    this.base = `http://127.0.0.1:${(this.app.address() as AddressInfo).port}`
    return this
  }

  /** The answers under way are finished, and saved (or not). */
  idle(): Promise<void> {
    return this.app.idle()
  }

  stop(): Promise<void> {
    this.app.closeAllConnections()
    return new Promise((r) => this.app.close(() => r()))
  }

  /** Straight to the database, for what no route does. */
  async query(sql: string, values: unknown[] = []): Promise<any[]> {
    const c = new pg.Client({ connectionString: this.databaseURL })
    await c.connect()
    try {
      return (await c.query(sql, values)).rows
    } finally {
      await c.end()
    }
  }

  async call(method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> {
    const res = await fetch(this.base + path, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null }
  }

  /** The next email to an address (they are sent after the reply). */
  async email(to: string, after = 0): Promise<Email> {
    for (let i = 0; i < 200; i++) {
      const found = this.emails.slice(after).find((e) => e.to === to)
      if (found) return found
      await new Promise((r) => setTimeout(r, 10))
    }
    throw new Error('no email')
  }

  async requestCode(email: string): Promise<{ request: string; code: string }> {
    const n = this.emails.length
    const r = await this.call('POST', '/v1/auth/email', { email })
    if (r.status !== 200) throw new Error(`code: ${r.status} ${JSON.stringify(r.body)}`)
    return { request: r.body.request, code: /\d{6}/.exec((await this.email(email.trim().toLowerCase(), n)).subject)![0] }
  }

  async signIn(email: string): Promise<SignedIn> {
    const r = await this.call('POST', '/v1/auth/email/verify', { ...(await this.requestCode(email)), platform: 'ios' })
    if (r.status !== 200) throw new Error(`verify: ${r.status} ${JSON.stringify(r.body)}`)
    return r.body as SignedIn
  }

  /** Signs Apple's reviewer in: no email says when the code is ready (it's made after the reply), so tries until it is. */
  async signInReviewer(email: string, code: string): Promise<SignedIn> {
    const { body } = await this.call('POST', '/v1/auth/email', { email })
    for (let i = 0; i < 100; i++) {
      const r = await this.call('POST', '/v1/auth/email/verify', { request: body.request, code, platform: 'ios' })
      if (r.status === 200) return r.body as SignedIn
      await new Promise((f) => setTimeout(f, 20))
    }
    throw new Error('the reviewer has no code')
  }

  /** Invites (as the owner) and signs in. */
  async join(email: string): Promise<SignedIn> {
    const owner = await this.signIn(OWNER)
    const r = await this.call('POST', '/v1/admin/users', { email }, owner.token)
    if (r.status !== 200) throw new Error(`invite: ${r.status} ${JSON.stringify(r.body)}`)
    await this.email(email)
    return this.signIn(email)
  }
}
