import type { Handle, RemixNode } from 'remix/component'

import { logo } from '../files.ts'
import { CodeField } from '../public/code-field.tsx'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { SamplePage } from './sample-page.tsx'

/** The name, then a form, beside a rulebook page with an answer marked on it. */
export function SignInLayout(handle: Handle<{ language: Language; title: string; lead?: string; children?: RemixNode }>) {
  return () => {
    const { language, title, lead, children } = handle.props
    return (
      <Document title={title} language={language}>
        <div class="sign-in">
          <main>
            <div class="form">
              <img class="logo" src={logo.href} alt="" width="104" height="104" />
              <h1>ackshually</h1>
              {lead && <p class="lead">{lead}</p>}
              {children}
            </div>
          </main>
          <SamplePage />
        </div>
      </Document>
    )
  }
}

export function SignInPage(handle: Handle<{ language: Language; email?: string; error?: string }>) {
  return () => {
    const { language, email, error } = handle.props
    const t = words(language)
    return (
      <SignInLayout language={language} title={t('Sign In')} lead={t('Settle a rules dispute without leaving the table.')}>
        <form method="post" action={routes.signIn.action.href()} data-rmx-document>
          <label for="email">{t('Email')}</label>
          <input id="email" name="email" class="input" type="email" autoComplete="email" autoCapitalize="none" required defaultValue={email ?? ''} aria-describedby={error ? 'error' : undefined} />
          {error && (
            <p id="error" role="alert" class="error">
              {error}
            </p>
          )}
          <button class="button wide">{t('Send Code')}</button>
        </form>
        <p class="hint">{t('By invitation only for now. We’ll email you a 6-digit code: there’s no password.')}</p>
        <p class="hint">
          <a href="/privacy" data-rmx-document>
            {t('Privacy policy')}
          </a>
        </p>
      </SignInLayout>
    )
  }
}

export function CodePage(handle: Handle<{ language: Language; email: string; error?: string; note?: string; asked?: boolean }>) {
  return () => {
    const { language, email, error, note, asked } = handle.props
    const t = words(language)
    return (
      <SignInLayout language={language} title={t('Sign In')} lead={t('Enter the code sent to %@', email)}>
        <form method="post" action={routes.code.action.href()} data-rmx-document>
          <label for="code">{t('6-digit code')}</label>
          <CodeField label={t('6-digit code')} />
          {error && (
            <p role="alert" class="error">
              {error}
            </p>
          )}
          {note && (
            <p role="status" class="note">
              {note}
            </p>
          )}
          <button class="button wide">{t('Sign In')}</button>
        </form>
        <div class="links">
          <form method="post" action={routes.newCode.href()} data-rmx-document>
            <button class="link">{t('Send a New Code')}</button>
          </form>
          <a href={routes.signIn.index.href()} data-rmx-document>
            {t('Use Another Email')}
          </a>
        </div>
        {asked ? (
          <p class="hint" role="status">
            {t('Your request is on its way. If it’s accepted, you’ll get an email at %@.', email)}
          </p>
        ) : (
          <form class="ask-in" method="post" action={routes.askIn.href()} data-rmx-document>
            <p class="hint">{t('Nothing after a minute? Look in spam. Only invited people get a code.')}</p>
            <button class="link">{t('Ask for an Invitation')}</button>
          </form>
        )}
      </SignInLayout>
    )
  }
}

/** Where the link in the admin's email goes. */
export function LetInPage(handle: Handle<{ language: Language; state: 'asking' | 'done' | 'gone'; email?: string }>) {
  return () => {
    const { language, state, email = '' } = handle.props
    const t = words(language)
    const title = state === 'asking' ? t('Let %@ in?', email) : state === 'done' ? t('%@ is invited', email) : t('This link doesn’t work anymore')
    const text = state === 'asking' ? t('They’ll get an email that says how to sign in.') : state === 'done' ? t('The email is on its way.') : t('The request was already accepted, or it’s more than 30 days old.')
    return (
      <SignInLayout language={language} title={title} lead={title}>
        <p class="hint">{text}</p>
        {state === 'asking' && (
          <form method="post" data-rmx-document>
            <button class="button wide">{t('Let Them In')}</button>
          </form>
        )}
      </SignInLayout>
    )
  }
}
