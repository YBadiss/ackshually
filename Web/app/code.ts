import { createCookie } from 'remix/cookie'

import { api, ApiError } from './api.ts'
import { type Ctx } from './context.ts'
import { visitorIP } from './person.ts'
import { languageFrom, type Language, words } from './public/words.ts'

// A code asked for and not typed yet, from the sign-in page or from an invitation link.

/** Its request goes back with it, so only this browser can use the code. */
export interface Pending {
  request: string
  email: string
  /** The invitation link it came with. */
  invite?: string
}
const pendingCookie = createCookie('ackshually_code', { httpOnly: true, sameSite: 'Lax', path: '/sign-in', maxAge: 3600 })

type Asking = Pick<Ctx, 'headers' | 'url'>
export const language = (c: Pick<Ctx, 'headers'>): Language => languageFrom(c.headers.get('accept-language'))
export const secure = (c: Asking): boolean => c.url.protocol === 'https:'

export async function pending(c: Asking): Promise<Pending | null> {
  try {
    const v = JSON.parse((await pendingCookie.parse(c.headers.get('cookie'))) || 'null') as Pending | null
    return v && typeof v.request === 'string' && typeof v.email === 'string' ? v : null
  } catch {
    return null
  }
}

export const forgetPending = (c: Asking): Promise<string> => pendingCookie.serialize('', { secure: secure(c), maxAge: 0 })

/** Has a code sent; the cookie that remembers it. */
export async function askCode(c: Asking, email: string, invite?: string): Promise<string> {
  const { request } = await api<{ request: string }>('/v1/auth/email', { json: { email, language: language(c), invite }, ip: visitorIP(c.headers) })
  return pendingCookie.serialize(JSON.stringify({ request, email, invite } satisfies Pending), { secure: secure(c) })
}

export function problem(e: unknown, l: Language): string {
  const t = words(l)
  if (!(e instanceof ApiError)) throw e
  if (e.code === 'invalid_email') return t('That doesn’t look like an email address.')
  if (e.code === 'too_many_codes') return t('Too many codes for this email. Try again in %@ minutes.', e.params.minutes ?? 60)
  if (e.code === 'wrong_code') return t('Wrong or expired code. Check the latest email, or send a new code.')
  if (e.code === 'invite_gone') return t('This invitation doesn’t work anymore. Ask for a new link.')
  if (e.status === 429) return t('Too many tries. Wait a minute and try again.')
  console.error(`Sign in: ${e.status} ${e.code ?? ''} ${e.message}`)
  return t('Something went wrong. Try again in a moment.')
}
