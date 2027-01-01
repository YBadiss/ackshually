import { redirect } from 'remix/response/redirect'

import { accountOf, clockOf, type Ctx, person } from './context.ts'
import { inviteLinks } from './invites.ts'
import { onIPhone } from './join.tsx'
import { lookCookie } from './look.ts'
import { HowItWorksPage } from './pages/how-it-works.tsx'
import { SettingsPage } from './pages/settings.tsx'
import { clearSignedIn } from './person.ts'
import { routes } from './routes.ts'

const secure = (c: Ctx): boolean => c.url.protocol === 'https:'

export async function settings(c: Ctx): Promise<Response> {
  const p = person(c)
  const [account, invites] = await Promise.all([accountOf(p), inviteLinks(p)])
  const phone = /iPhone|iPad|iPod|Android/.test(c.headers.get('user-agent') ?? '')
  return c.render(<SettingsPage clock={clockOf(c)} account={account} invites={invites} made={c.url.searchParams.get('made') ?? undefined} phone={phone} iPhone={onIPhone(c)} />, { headers: { 'cache-control': 'no-store' } })
}

export async function howItWorks(c: Ctx): Promise<Response> {
  const { email } = await accountOf(person(c))
  return c.render(<HowItWorksPage language={clockOf(c).language} email={email} />, { headers: { 'cache-control': 'no-store' } })
}

export function setLook(c: Ctx): Response {
  return redirect(routes.settings.href(), { status: 303, headers: { 'set-cookie': lookCookie(String(c.formData.get('look')), secure(c)) } })
}

export async function deleteAccount(c: Ctx): Promise<Response> {
  await person(c).api('/v1/account', { method: 'DELETE' })
  return redirect(routes.signIn.index.href(), { status: 303, headers: { 'set-cookie': await clearSignedIn(secure(c)) } })
}
