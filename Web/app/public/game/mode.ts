/** The two ways to ask about a game. Talk: the meeple and a microphone. Rules: the rulebook, the written answer, a text field. */
export type Mode = 'talk' | 'rules'

/** The one used last, in a cookie, so the server draws the right one at once; Talk, the first time. */
export const lastMode = (cookies: string | null): Mode => (/(?:^|;\s*)mode=rules(?:;|$)/.test(cookies ?? '') ? 'rules' : 'talk')

export function keepMode(mode: Mode): void {
  document.cookie = `mode=${mode}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
}
