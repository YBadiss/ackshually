import type { RemixNode } from 'remix/component'

import type { Clock } from './library.ts'
import { CurrentPerson, type Person, SignedOut } from './person.ts'
import { languageFrom } from './public/words.ts'

/** What the handlers use of Remix's context. */
export interface Ctx {
  headers: Headers
  url: URL
  request: Request
  formData: FormData
  get(key: typeof CurrentPerson): Person | null
  render(node: RemixNode, init?: ResponseInit): Response | Promise<Response>
}

export const person = (c: Ctx): Person => {
  const p = c.get(CurrentPerson)
  if (!p) throw new SignedOut()
  return p
}

export interface Account {
  email: string
  /** Where to get the iPhone app; null: nowhere yet. */
  install: string | null
  /** May open the admin page. */
  admin?: boolean
}
export const accountOf = (p: Person): Promise<Account> => p.api<Account>('/v1/account')
/** For the account button in the bar. */
export const emailOf = async (p: Person): Promise<string> => (await accountOf(p)).email

/** The reader's language and time zone (a cookie the page's script sets: `public/entry.ts`). */
export function clockOf(c: Ctx): Clock {
  const zone = decodeURIComponent(/(?:^|;\s*)tz=([^;]+)/.exec(c.headers.get('cookie') ?? '')?.[1] ?? 'UTC')
  const timeZone = isZone(zone) ? zone : 'UTC'
  return { language: languageFrom(c.headers.get('accept-language')), timeZone, now: new Date() }
}
function isZone(z: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z })
    return true
  } catch {
    return false
  }
}
