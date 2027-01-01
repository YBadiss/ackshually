import type { Handle, RemixNode } from 'remix/component'

import { logo } from '../files.ts'
import { CodeField } from '../public/code-field.tsx'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { FrontPage } from './front.tsx'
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
      <FrontPage language={language} title={t('Sign In')} lead={t('Win the rules argument without leaving the table.')} more={t('We quote the rulebook, word for word.')}>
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
        <p class="hint">{t('We’ll email you a 6-digit code. No password.')}</p>
        <p class="hint">{t('Invite only for now. Ask the friend who sent you here.')}</p>
        <p class="hint">
          <a href="/privacy" data-rmx-document>
            {t('Privacy policy')}
          </a>
        </p>
      </FrontPage>
    )
  }
}

export function CodePage(handle: Handle<{ language: Language; email: string; error?: string; note?: string; invite?: string }>) {
  return () => {
    const { language, email, error, note, invite } = handle.props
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
          <a href={invite ? routes.join.index.href({ token: invite }) : routes.signIn.index.href()} data-rmx-document>
            {t('Use Another Email')}
          </a>
        </div>
        <p class="hint">{invite ? t('Nothing after a minute? Check your spam.') : t('Nothing after a minute? Check your spam. Only people who joined get a code.')}</p>
      </SignInLayout>
    )
  }
}
