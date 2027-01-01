import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { api, ApiError } from './api.ts'
import { askCode, language, problem } from './code.ts'
import { type Account, accountOf, type Ctx, person } from './context.ts'
import { InviteGonePage, JoinPage, SignedInAlreadyPage, WelcomePage } from './pages/join.tsx'
import { CurrentPerson, SignedOut, visitorIP } from './person.ts'
import { routes } from './routes.ts'

// An invitation link: the email, then the code (`/sign-in/code`), which makes the account and uses the link up. Opening
// it does nothing, because mail and chat programs open links by themselves.

export const onIPhone = (c: Pick<Ctx, 'headers'>): boolean => /iPhone|iPad|iPod/.test(c.headers.get('user-agent') ?? '')

/** The token is in the address: neither kept nor passed on. */
const quiet = { headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }

/** Who is signed in here, if anyone; a sign-in that ended isn't an error on this page. */
const already = (c: Ctx): Promise<Account | undefined> =>
  c.get(CurrentPerson) ? accountOf(person(c)).catch((e: unknown) => (e instanceof SignedOut ? undefined : Promise.reject(e))) : Promise.resolve(undefined)

export const joinController = createController(routes.join, {
  actions: {
    async index(c) {
      const l = language(c)
      const account = await already(c)
      if (account) return c.render(<SignedInAlreadyPage language={l} email={account.email} />, quiet)
      try {
        await api('/v1/auth/invite', { json: { invite: c.params.token }, ip: visitorIP(c.headers) })
        return c.render(<JoinPage language={l} token={c.params.token} />, quiet)
      } catch (e) {
        if (e instanceof ApiError && e.code === 'invite_gone') return c.render(<InviteGonePage language={l} />, { ...quiet, status: 404 })
        throw e
      }
    },
    async action(c) {
      const l = language(c)
      const email = String(c.formData.get('email') ?? '').trim()
      try {
        return redirect(routes.code.index.href(), { status: 303, headers: { 'set-cookie': await askCode(c, email, c.params.token) } })
      } catch (e) {
        if (e instanceof ApiError && e.code === 'invite_gone') return c.render(<InviteGonePage language={l} />, { ...quiet, status: 404 })
        return c.render(<JoinPage language={l} token={c.params.token} email={email} error={problem(e, l)} />, { ...quiet, status: 422 })
      }
    },
  },
})

/** The iPhone app, for anyone. Someone signed in on an iPhone gets the page that also signs them in there. */
export async function getApp(c: Ctx): Promise<Response> {
  if (onIPhone(c) && (await already(c))) return redirect(routes.welcome.href(), 303)
  const { install } = await api<{ install: string | null }>('/v1/app')
  return redirect(install ?? routes.home.href(), 303)
}

/** After joining on an iPhone: the app, or this site. */
export async function welcome(c: Ctx): Promise<Response> {
  const { email, install } = await accountOf(person(c))
  if (!install) return redirect(routes.home.href(), 303)
  return c.render(<WelcomePage language={language(c)} email={email} install={install} />, quiet)
}

/** The app, signed in as this person: a pass that works once, for a few minutes, made at each tap. */
export async function openApp(c: Ctx): Promise<Response> {
  const p = person(c)
  // Only from our own page: another site could otherwise make the app open.
  if (c.headers.get('sec-fetch-site') === 'cross-site') return redirect(routes.welcome.href(), 303)
  const { pass } = await p.api<{ pass: string }>('/v1/account/app-pass', { method: 'POST' })
  return redirect(`ackshually://signin/${pass}`, { status: 303, headers: quiet.headers })
}
