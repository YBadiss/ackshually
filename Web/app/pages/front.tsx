import type { Handle, RemixNode } from 'remix/component'

import { logo } from '../files.ts'
import { type Language, words } from '../public/words.ts'
import { Document } from './document.tsx'
import { HowItWorks } from './how-it-works.tsx'

/** What someone who isn't signed in sees first: the email form, and how it works. Side by side on a computer. On a phone the
 *  form comes first, and a button in the bar brings it back once it's scrolled away.
 *  The `next` steps (the code, the app) look the same, but on a phone they have only what there is to do. */
export function FrontPage(handle: Handle<{ language: Language; title: string; lead: string; more: string; next?: boolean; children?: RemixNode }>) {
  return () => {
    const { language, title, lead, more, next, children } = handle.props
    const t = words(language)
    return (
      <Document title={title} language={language}>
        <header class="bar front-bar">
          <span class="name">
            <img src={logo.href} alt="" width="40" height="40" />
            ackshually
          </span>
          {!next && (
            <a class="button" href="#email" data-rmx-document>
              {t('Sign In')}
            </a>
          )}
        </header>
        <main class={next ? 'front next' : 'front'}>
          <div class="form">
            <img class="logo" src={logo.href} alt="" width="104" height="104" />
            <h1>ackshually</h1>
            <p class="lead">
              {lead} <span>{more}</span>
            </p>
            {children}
          </div>
          <HowItWorks language={language} />
        </main>
      </Document>
    )
  }
}
