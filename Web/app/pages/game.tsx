import type { Handle } from 'remix/component'

import { logo } from '../files.ts'
import { coverBook, type Game } from '../library.ts'
import type { Reading } from '../public/ask/reading.ts'
import type { Shown } from '../public/ask/server.ts'
import { GameScreen } from '../public/game/game-screen.tsx'
import type { Mode } from '../public/game/mode.ts'
import type { Book } from '../public/viewer/book.ts'
import { type Language, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Document } from './document.tsx'
import { Bar, coverHref } from './parts.tsx'

type Props = { language: Language; email: string; game: Game; detail: string; books: Book[]; missing: string[]; first: Shown | null; mode: Mode; reading: Reading | null; ask: string | null; toTry: string[] }

/** A game: the screen to ask about it, its rulebooks behind. */
export function GamePage(handle: Handle<Props>) {
  return () => {
    const { language, email, game, detail, books, missing, first, mode, reading, ask, toTry } = handle.props
    const t = words(language)
    if (!books.length) {
      return (
        <Document title={game.title} language={language}>
          <Bar language={language} email={email} />
          <main class="empty">
            <h1>{t('Couldn’t Open the Rulebook')}</h1>
            <p>{t('It isn’t in your account yet. Open the game in the iPhone app once, then try again.')}</p>
            <a class="button quiet" href={routes.gameSettings.href({ game: game.id })} data-rmx-document>
              {t('Game Settings')}
            </a>
          </main>
        </Document>
      )
    }
    const params = { game: game.id }
    return (
      <Document title={game.title} language={language}>
        <GameScreen
          language={language}
          title={game.title}
          detail={detail}
          meeple={logo.href}
          cover={coverHref(coverBook(game)!)}
          account={{ email, href: routes.settings.href() }}
          href={routes.game.href(params)}
          home={routes.home.href()}
          questions={routes.questions.href(params)}
          settings={routes.gameSettings.href(params)}
          stopHref={routes.stopAnswer.href()}
          sayHref={routes.say.href()}
          books={books}
          first={first}
          mode={mode}
          reading={reading}
          ask={ask}
          toTry={toTry}
          problem={missing.length ? t('Not in your account: %@', missing.join(', ')) : ''}
        />
      </Document>
    )
  }
}
