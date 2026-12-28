import { redirect } from 'remix/response/redirect'

import { ApiError } from './api.ts'
import { type Ctx, person } from './context.ts'
import type { Person } from './person.ts'
import { routes } from './routes.ts'

// Invite People in Settings: links for one person, made here and on the iPhone, and an admin's for a group, made here.

export interface InviteLinks {
  /** Latest first. `joined`: everyone it's for has. `email`: who joined with it; null once their account is deleted. */
  links: { id: string; url: string; created: string; expires: string; joined: boolean; seats: number; taken: number; email: string | null }[]
  /** Null: no limit. */
  left: number | null
}

/** Undefined when this account can't invite. */
export const inviteLinks = (p: Person): Promise<InviteLinks | undefined> =>
  p.api<InviteLinks>('/v1/invite-links').catch((e: unknown) => (e instanceof ApiError && e.code === 'invites_closed' ? undefined : Promise.reject(e)))

const back = (query = '') => redirect(`${routes.settings.href()}${query}#invite`, 303)

export async function makeInvite(c: Ctx): Promise<Response> {
  // Only an admin's form has it.
  const seats = c.formData.get('seats')
  try {
    const { made } = await person(c).api<{ made: string }>('/v1/invite-links', { method: 'POST', json: seats ? { seats: Number(seats) } : {} })
    return back(`?made=${made}`)
  } catch (e) {
    // The page says how many are left.
    if (e instanceof ApiError && e.code === 'no_invites_left') return back()
    throw e
  }
}

export async function cancelInvite(c: Ctx & { params: { id: string } }): Promise<Response> {
  try {
    await person(c).api(`/v1/invite-links/${encodeURIComponent(c.params.id)}`, { method: 'DELETE' })
  } catch (e) {
    // Someone joined with it meanwhile: the page shows who.
    if (!(e instanceof ApiError && e.status === 404)) throw e
  }
  return back()
}
