import { createCookie } from 'remix/cookie'
import { createContextKey, type Middleware } from 'remix/router'
import { redirect } from 'remix/response/redirect'

import { api, ApiError, apiError, apiFetch, type ApiRequest } from './api.ts'
import { routes } from './routes.ts'

// Staying signed in: the browser keeps the account's long-lived token in a cookie page scripts can't read. This program
// exchanges it for the server's one-hour sessions, kept in memory only.

const YEAR = 365 * 86_400
const cookie = createCookie('ackshually', { httpOnly: true, sameSite: 'Lax', path: '/', maxAge: YEAR })

interface Session {
  token: string
  expiresAt: string
  subject: string
  admin: boolean
}

const sessions = new Map<string, Promise<Session>>()

/** Several requests of one page at once share one exchange. */
async function session(refreshToken: string, ip: string): Promise<Session> {
  const kept = sessions.get(refreshToken)
  const s = await kept?.catch(() => undefined)
  if (s && Date.parse(s.expiresAt) - Date.now() > 60_000) return s
  const other = sessions.get(refreshToken)
  if (other && other !== kept) return other
  const fresh = api<Session>('/v1/auth/refresh', { json: { refreshToken }, ip })
  sessions.set(refreshToken, fresh)
  fresh.catch(() => sessions.delete(refreshToken))
  return fresh
}

/** Sessions nobody used for an hour. */
setInterval(() => {
  for (const [k, s] of sessions) void s.then((v) => Date.parse(v.expiresAt) < Date.now() && sessions.delete(k), () => {})
}, 600_000).unref()

export class SignedOut extends Error {}

/** Someone signed in, and their calls to the server. */
export class Person {
  constructor(
    private readonly refreshToken: string,
    private readonly ip: string,
    /** Their browser's `Accept-Language`. */
    readonly languages: string,
  ) {}

  session(): Promise<Session> {
    return session(this.refreshToken, this.ip).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 401) throw new SignedOut()
      throw e
    })
  }

  /** The reply, whatever its status, except signed out. A session the server no longer knows is replaced once. */
  async fetch(path: string, r: ApiRequest = {}): Promise<Response> {
    const { token } = await this.session()
    const res = await apiFetch(path, { ...r, token })
    // A body that was a stream is gone: it can't be sent twice.
    if (res.status !== 401 || r.body instanceof ReadableStream) return res
    await res.body?.cancel()
    sessions.delete(this.refreshToken)
    return apiFetch(path, { ...r, token: (await this.session()).token })
  }

  async api<T>(path: string, r: ApiRequest = {}): Promise<T> {
    const res = await this.fetch(path, r)
    if (!res.ok) throw await apiError(res)
    return (await res.json()) as T
  }

  async signOut(): Promise<void> {
    sessions.delete(this.refreshToken)
    await api('/v1/auth/signout', { json: { refreshToken: this.refreshToken }, ip: this.ip })
  }
}

const key = createContextKey<Person | null>()
export const CurrentPerson = key

export const setSignedIn = (refreshToken: string, secure: boolean): Promise<string> => cookie.serialize(refreshToken, { secure })
export const clearSignedIn = (secure: boolean): Promise<string> => cookie.serialize('', { secure, maxAge: 0 })

/** Who is asking, from the cookie. A page keeps the person signed in for another year; a token that ended signs out. */
export function person(): Middleware<{ key: typeof key; value: Person | null }> {
  return async (context, next) => {
    const refreshToken = await cookie.parse(context.headers.get('cookie'))
    context.set(key, refreshToken ? new Person(refreshToken, visitorIP(context.headers), context.headers.get('accept-language') ?? '') : null)
    const secure = context.url.protocol === 'https:'
    try {
      const response = await next()
      if (!refreshToken || context.method !== 'GET' || !response.headers.get('content-type')?.startsWith('text/html') || response.headers.has('set-cookie')) return response
      return withCookie(response, await setSignedIn(refreshToken, secure))
    } catch (e) {
      if (!(e instanceof SignedOut)) throw e
      const headers = { 'set-cookie': await clearSignedIn(secure) }
      // A script's request can't use a page: it gets the status, and shows it.
      if (context.method !== 'GET' || !context.headers.get('accept')?.includes('text/html')) return Response.json({ error: 'signed_out' }, { status: 401, headers })
      return redirect(routes.signIn.index.href(), { status: 303, headers })
    }
  }
}

/** Set by nginx, in front of this program; here it's a direct connection. */
export const visitorIP = (headers: Headers): string => headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || '127.0.0.1'

export function withCookie(response: Response, value: string): Response {
  const headers = new Headers(response.headers)
  headers.append('set-cookie', value)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}
