import { createCookie } from 'remix/cookie'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import * as adding from './add-books.ts'
import { api, ApiError } from './api.ts'
import { assets } from './assets.ts'
import { serveFile } from './files.ts'
import * as games from './games.tsx'
import { CodePage, LetInPage, SignInPage } from './pages/sign-in.tsx'
import { clearSignedIn, CurrentPerson, setSignedIn, visitorIP, withCookie } from './person.ts'
import { languageFrom, type Language, words } from './public/words.ts'
import { routes } from './routes.ts'
import * as settings from './settings.tsx'

/** A code asked for and not typed yet: its request goes back with it, so only this browser can use the code. */
interface Pending {
  request: string
  email: string
}
const pendingCookie = createCookie('ackshually_code', { httpOnly: true, sameSite: 'Lax', path: '/sign-in', maxAge: 3600 })

interface Ctx {
  headers: Headers
  url: URL
}
const language = (c: Ctx): Language => languageFrom(c.headers.get('accept-language'))
const secure = (c: Ctx): boolean => c.url.protocol === 'https:'
const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim()

async function pending(c: Ctx): Promise<Pending | null> {
  try {
    const v = JSON.parse((await pendingCookie.parse(c.headers.get('cookie'))) || 'null') as Pending | null
    return v && typeof v.request === 'string' && typeof v.email === 'string' ? v : null
  } catch {
    return null
  }
}

function problem(e: unknown, l: Language): string {
  const t = words(l)
  if (!(e instanceof ApiError)) throw e
  if (e.code === 'invalid_email') return t('That doesn’t look like an email address.')
  if (e.code === 'too_many_codes') return t('Too many codes for this email. Try again in %@ minutes.', e.params.minutes ?? 60)
  if (e.code === 'wrong_code') return t('Wrong or expired code. Check the latest email, or send a new code.')
  if (e.status === 429) return t('Too many tries. Wait a minute and try again.')
  console.error(`Sign in: ${e.status} ${e.code ?? ''} ${e.message}`)
  return t('Something went wrong. Try again in a moment.')
}

const askCode = async (c: Ctx, email: string): Promise<string> => {
  const { request } = await api<{ request: string }>('/v1/auth/email', { json: { email, language: language(c) }, ip: visitorIP(c.headers) })
  return pendingCookie.serialize(JSON.stringify({ request, email } satisfies Pending), { secure: secure(c) })
}

export default createController(routes, {
  actions: {
    health: () => new Response('ok'),
    async assets({ request }) {
      return (await assets.fetch(request)) ?? new Response('Not Found', { status: 404 })
    },
    favicon: () => serveFile('logo.png'),
    file: ({ params }) => serveFile(params.name ?? ''),

    home: games.home,
    game: games.game,
    changeGame: games.change,
    session: games.session,
    answer: games.answer,
    rate: games.rate,
    ask: games.ask,
    stopAnswer: games.stopAnswer,
    addBook: adding.addBook,
    sortBooks: adding.sortBooks,
    forgetBooks: adding.forgetBooks,
    addBooks: adding.addBooks,
    settings: settings.settings,
    setLook: settings.setLook,
    deleteAccount: settings.deleteAccount,
    picture: games.picture,
    pdf: games.pdf,
    pdfjs: games.pdfjs,
    async signOut(c) {
      // The cookie goes even when the server can't be reached: the person asked to be signed out here.
      await c.get(CurrentPerson)?.signOut().catch((e: unknown) => console.error(`Sign out: ${String(e)}`))
      return redirect(routes.signIn.index.href(), { status: 303, headers: { 'set-cookie': await clearSignedIn(secure(c)) } })
    },

    async newCode(c) {
      const p = await pending(c)
      if (!p) return redirect(routes.signIn.index.href(), 303)
      try {
        return redirect(`${routes.code.index.href()}?new`, { status: 303, headers: { 'set-cookie': await askCode(c, p.email) } })
      } catch (e) {
        return c.render(<CodePage language={language(c)} email={p.email} error={problem(e, language(c))} />, { status: 422 })
      }
    },
    async askIn(c) {
      const p = await pending(c)
      if (!p) return redirect(routes.signIn.index.href(), 303)
      try {
        await api('/v1/auth/access', { json: { email: p.email, language: language(c) }, ip: visitorIP(c.headers) })
        return redirect(`${routes.code.index.href()}?asked`, 303)
      } catch (e) {
        return c.render(<CodePage language={language(c)} email={p.email} error={problem(e, language(c))} />, { status: 422 })
      }
    },

  },
})

export const signInController = createController(routes.signIn, {
  actions: {
    async index(c) {
      if (c.get(CurrentPerson)) return redirect(routes.home.href(), 303)
      return c.render(<SignInPage language={language(c)} email={(await pending(c))?.email} />)
    },
    async action(c) {
      const email = text(c.formData, 'email')
      try {
        return redirect(routes.code.index.href(), { status: 303, headers: { 'set-cookie': await askCode(c, email) } })
      } catch (e) {
        return c.render(<SignInPage language={language(c)} email={email} error={problem(e, language(c))} />, { status: 422 })
      }
    },
  },
})

const verifying = new Map<string, Promise<{ refreshToken: string }>>()

/** A code works once, and a browser may send the form twice (autofill, a password manager, a double tap) and show the
 *  second reply: for a few seconds, the same code from the same browser gets the first one's. */
function verify(request: string, code: string, ip: string): Promise<{ refreshToken: string }> {
  const key = `${request} ${code}`
  const first = verifying.get(key)
  if (first) return first
  const reply = api<{ refreshToken: string }>('/v1/auth/email/verify', { json: { request, code, platform: 'web' }, ip })
  verifying.set(key, reply)
  setTimeout(() => verifying.delete(key), 10_000).unref()
  return reply
}

export const codeController = createController(routes.code, {
  actions: {
    async index(c) {
      const p = await pending(c)
      if (!p) return redirect(routes.signIn.index.href(), 303)
      const t = words(language(c))
      return c.render(<CodePage language={language(c)} email={p.email} asked={c.url.searchParams.has('asked')} note={c.url.searchParams.has('new') ? t('A new code is on its way.') : undefined} />)
    },
    async action(c) {
      const p = await pending(c)
      if (!p) return redirect(routes.signIn.index.href(), 303)
      try {
        const { refreshToken } = await verify(p.request, text(c.formData, 'code'), visitorIP(c.headers))
        const done = redirect(routes.home.href(), { status: 303, headers: { 'set-cookie': await setSignedIn(refreshToken, secure(c)) } })
        return withCookie(done, await pendingCookie.serialize('', { secure: secure(c), maxAge: 0 }))
      } catch (e) {
        return c.render(<CodePage language={language(c)} email={p.email} error={problem(e, language(c))} />, { status: 422 })
      }
    },
  },
})

export const letInController = createController(routes.letIn, {
  actions: {
    index: (c) => answer(c, c.params.token, false),
    action: (c) => answer(c, c.params.token, true),
  },
})

async function answer(c: Ctx & { render: (node: ReturnType<typeof LetIn>, init?: ResponseInit) => Response | Promise<Response> }, token: string, approve: boolean): Promise<Response> {
  const init = { headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }
  try {
    const { email } = await api<{ email: string }>('/v1/auth/access/answer', { json: { token, approve }, ip: visitorIP(c.headers) })
    return c.render(LetIn(language(c), approve ? 'done' : 'asking', email), init)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return c.render(LetIn(language(c), 'gone'), { ...init, status: 404 })
    throw e
  }
}
const LetIn = (l: Language, state: 'asking' | 'done' | 'gone', email?: string) => <LetInPage language={l} state={state} email={email} />
