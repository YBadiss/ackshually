import type { Handle } from 'remix/component'

import { logo } from '../files.ts'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'

export function HomePage(handle: Handle<{ language: Language; email: string }>) {
  return () => {
    const { language, email } = handle.props
    const t = words(language)
    return (
      <Document language={language}>
        <header class="bar">
          <span class="name">
            <img src={logo.href} alt="" width="40" height="40" />
            ackshually
          </span>
          <form method="post" action={routes.signOut.href()} data-rmx-document>
            <button class="link">{t('Sign Out')}</button>
          </form>
        </header>
        <main class="empty">
          <h1>{t('You’re signed in')}</h1>
          <p>{email}</p>
          <p>{t('Your games will be here soon. For now, they’re in the iPhone app.')}</p>
        </main>
      </Document>
    )
  }
}
