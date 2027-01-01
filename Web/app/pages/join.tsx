import type { Handle } from 'remix/component'

import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { FrontPage } from './front.tsx'
import { SignInLayout } from './sign-in.tsx'

/** What an invitation link opens. */
export function JoinPage(handle: Handle<{ language: Language; token: string; email?: string; error?: string }>) {
  return () => {
    const { language, token, email, error } = handle.props
    const t = words(language)
    return (
      <FrontPage language={language} title={t('You’re invited')} lead={t('You’re invited!')} more={t('Bring the rulebook, ask anything, and get the quote that shuts everyone up.')}>
        <form method="post" action={routes.join.action.href({ token })} data-rmx-document>
          <label for="email">{t('Your email')}</label>
          <input id="email" name="email" class="input" type="email" autoComplete="email" autoCapitalize="none" required defaultValue={email ?? ''} aria-describedby={error ? 'error' : undefined} />
          {error && (
            <p id="error" role="alert" class="error">
              {error}
            </p>
          )}
          <button class="button wide">{t('Continue')}</button>
        </form>
        <p class="hint">{t('We’ll email you a 6-digit code. No password.')}</p>
        <p class="hint">
          <a href="/privacy" data-rmx-document>
            {t('Privacy policy')}
          </a>
        </p>
      </FrontPage>
    )
  }
}

export function InviteGonePage(handle: Handle<{ language: Language }>) {
  return () => {
    const { language } = handle.props
    const t = words(language)
    return (
      <SignInLayout language={language} title={t('This seat is taken')} lead={t('This seat is taken')}>
        <p>{t('This invitation was used, or is too old. Ask your friend for a new one.')}</p>
        <p class="hint">{t('Already joined? Sign in with your email.')}</p>
        <a class="button wide" href={routes.signIn.index.href()} data-rmx-document>
          {t('Sign In')}
        </a>
      </SignInLayout>
    )
  }
}

/** Most often the person who made the link, trying it. */
export function SignedInAlreadyPage(handle: Handle<{ language: Language; email: string }>) {
  return () => {
    const { language, email } = handle.props
    const t = words(language)
    return (
      <SignInLayout language={language} title={t('You already have a seat')} lead={t('You already have a seat, as %@', email)}>
        <p>{t('This invitation still works. Pass it on!')}</p>
        <a class="button wide" href={routes.home.href()} data-rmx-document>
          {t('My Games')}
        </a>
      </SignInLayout>
    )
  }
}

export function WelcomePage(handle: Handle<{ language: Language; email: string; install: string }>) {
  return () => {
    const { language, email, install } = handle.props
    const t = words(language)
    return (
      <SignInLayout language={language} title={t('Get the iPhone app')} lead={t('You’re in! On an iPhone, the app is best.')}>
        <ol class="steps">
          <li>
            <a class="button wide" href={install}>
              {t('Install the App')}
            </a>
            <p class="hint">{t('With TestFlight, Apple’s app for trying apps. It’s free.')}</p>
          </li>
          <li>
            <a class="button wide" href={routes.openApp.href()} data-rmx-document>
              {t('Open ackshually')}
            </a>
            <p class="hint">{t('Once it’s installed, come back here and tap this: it signs you in as %@.', email)}</p>
          </li>
        </ol>
        <p class="or">
          <a href={routes.home.href()} data-rmx-document>
            {t('Use It Here Instead')}
          </a>
        </p>
      </SignInLayout>
    )
  }
}
