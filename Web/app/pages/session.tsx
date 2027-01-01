import type { Handle } from 'remix/component'

import { logo } from '../files.ts'
import type { Language } from '../public/words.ts'
import type { Book } from '../public/viewer/book.ts'
import type { Asked } from '../public/viewer/question-list.tsx'
import { RulebookViewer } from '../public/viewer/rulebook-viewer.tsx'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { Bar } from './parts.tsx'

/** A session: its rulebooks, and its questions with their answers. */
export function SessionPage(handle: Handle<{ language: Language; email: string; title: string; game: string; session: string; ongoing: boolean; books: Book[]; missing: string[]; asked: Asked[]; listTitle: string; first: string | null; ask: string | null; night: boolean }>) {
  return () => {
    const { language, email, title, game, session, ongoing, books, missing, asked, listTitle, first, ask, night } = handle.props
    const t = words(language)
    const back = routes.game.href({ game })
    if (!books.length) {
      return (
        <Document title={title} language={language}>
          <Bar language={language} email={email} />
          <main class="empty">
            <h1>{t('Couldn’t Open the Rulebook')}</h1>
            <p>{t('It isn’t in your account yet. Open the game in the iPhone app once, then try again.')}</p>
          </main>
        </Document>
      )
    }
    return (
      <Document title={title} language={language}>
        <RulebookViewer
          language={language}
          title={title}
          back={back}
          logo={logo.href}
          account={{ email, href: routes.settings.href() }}
          href={routes.session.href({ game, session })}
          stopHref={routes.stopAnswer.href()}
          books={books}
          asked={asked}
          listTitle={listTitle}
          first={first}
          ask={ask}
          night={night}
          sayHref={routes.say.href()}
          resume={ongoing ? null : { action: routes.changeGame.href({ game }), session }}
          problem={missing.length ? t('Not in your account: %@', missing.join(', ')) : ''}
        />
      </Document>
    )
  }
}
