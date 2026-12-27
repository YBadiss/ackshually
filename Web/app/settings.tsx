import { redirect } from 'remix/response/redirect'

import { clockOf, type Ctx, emailOf, person } from './context.ts'
import { lookCookie } from './look.ts'
import { libraryOf } from './my-library.ts'
import { SettingsPage } from './pages/settings.tsx'
import { clearSignedIn } from './person.ts'
import { routes } from './routes.ts'

const secure = (c: Ctx): boolean => c.url.protocol === 'https:'

export async function settings(c: Ctx): Promise<Response> {
  const p = person(c)
  const [library, email] = await Promise.all([libraryOf(p), emailOf(p)])
  return c.render(<SettingsPage language={clockOf(c).language} email={email} games={library.games.map(({ id, title }) => ({ id, title }))} />, { headers: { 'cache-control': 'no-store' } })
}

export function setLook(c: Ctx): Response {
  return redirect(routes.settings.href(), { status: 303, headers: { 'set-cookie': lookCookie(String(c.formData.get('look')), secure(c)) } })
}

export async function deleteAccount(c: Ctx): Promise<Response> {
  await person(c).api('/v1/account', { method: 'DELETE' })
  return redirect(routes.signIn.index.href(), { status: 303, headers: { 'set-cookie': await clearSignedIn(secure(c)) } })
}
