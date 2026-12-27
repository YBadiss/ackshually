import { getContext } from 'remix/middleware/async-context'

// The colours someone chose for this browser (Settings, Appearance), in a cookie; without it, the device's.

export type Look = 'light' | 'dark'

export function chosenLook(): Look | undefined {
  return /(?:^|;\s*)look=(light|dark)(?:;|$)/.exec(getContext().headers.get('cookie') ?? '')?.[1] as Look | undefined
}

export const lookCookie = (look: string, secure: boolean): string =>
  `look=${look === 'light' || look === 'dark' ? `${look}; Max-Age=31536000` : '; Max-Age=0'}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`
