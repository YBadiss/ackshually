import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import * as adding from './add-books.ts'
import * as admin from './admin.tsx'
import { api } from './api.ts'
import { assets } from './assets.ts'
import { askCode, forgetPending, language, pending, problem, secure } from './code.ts'
import { serveFile } from './files.ts'
import * as games from './games.tsx'
import * as books from './reading.ts'
import * as invites from './invites.ts'
import { getApp, onIPhone, openApp, welcome } from './join.tsx'
import { CodePage, SignInPage } from './pages/sign-in.tsx'
import { clearSignedIn, CurrentPerson, setSignedIn, visitorIP, withCookie } from './person.ts'
import { words } from './public/words.ts'
import { routes } from './routes.ts'
import * as settings from './settings.tsx'
import * as voice from './voice.ts'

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
    questions: games.questions,
    gameSettings: games.gameSettings,
    oldSession: games.oldSession,
    answer: games.answer,
    ask: games.ask,
    reading: books.reading,
    readAgain: books.readAgain,
    hear: voice.hear,
    say: voice.say,
    stopAnswer: games.stopAnswer,
    addBook: adding.addBook,
    findBooks: adding.findBooks,
    foundPicture: adding.foundPicture,
    addFound: adding.addFound,
    sortBooks: adding.sortBooks,
    forgetBooks: adding.forgetBooks,
    addBooks: adding.addBooks,
    settings: settings.settings,
    setLook: settings.setLook,
    howItWorks: settings.howItWorks,
    makeInvite: invites.makeInvite,
    cancelInvite: invites.cancelInvite,
    deleteAccount: settings.deleteAccount,
    admin: admin.admin,
    setLimits: admin.setLimits,
    app: getApp,
    welcome,
    openApp,
    picture: games.picture,
    photo: games.photo,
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
        return redirect(`${routes.code.index.href()}?new`, { status: 303, headers: { 'set-cookie': await askCode(c, p.email, p.invite) } })
      } catch (e) {
        return c.render(<CodePage language={language(c)} email={p.email} invite={p.invite} error={problem(e, language(c))} />, { status: 422 })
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
      const email = String(c.formData.get('email') ?? '').trim()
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
      return c.render(<CodePage language={language(c)} email={p.email} invite={p.invite} note={c.url.searchParams.has('new') ? t('A new code is on its way.') : undefined} />)
    },
    async action(c) {
      const p = await pending(c)
      if (!p) return redirect(routes.signIn.index.href(), 303)
      try {
        const { refreshToken } = await verify(p.request, String(c.formData.get('code') ?? '').trim(), visitorIP(c.headers))
        const done = redirect((p.invite && onIPhone(c) ? routes.welcome : routes.home).href(), { status: 303, headers: { 'set-cookie': await setSignedIn(refreshToken, secure(c)) } })
        return withCookie(done, await forgetPending(c))
      } catch (e) {
        return c.render(<CodePage language={language(c)} email={p.email} invite={p.invite} error={problem(e, language(c))} />, { status: 422 })
      }
    },
  },
})
