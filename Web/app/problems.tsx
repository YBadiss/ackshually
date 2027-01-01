import type { Middleware } from 'remix/router'

import type { Ctx } from './context.ts'
import { ProblemPage } from './pages/problem.tsx'
import { CurrentPerson, SignedOut } from './person.ts'
import { languageFrom } from './public/words.ts'

/** A page, for someone looking at one, when the address leads nowhere or something breaks. Scripts, pictures and PDFs keep
 *  the plain reply. */
export function problems(): Middleware {
  return async (context, next) => {
    // `render` comes before this one in the list (router.ts).
    const c = context as unknown as Ctx
    const page = (status: number) =>
      c.render(<ProblemPage language={languageFrom(c.headers.get('accept-language'))} missing={status === 404} signedIn={!!c.get(CurrentPerson)} />, { status, headers: { 'cache-control': 'no-store' } })
    const looking = !!c.headers.get('accept')?.includes('text/html')
    try {
      const r = await next()
      return looking && r.status === 404 && !r.headers.get('content-type')?.startsWith('text/html') ? page(404) : r
    } catch (e) {
      if (!looking || e instanceof SignedOut) throw e
      console.error(e)
      return page(500)
    }
  }
}
