import type { Handle } from 'remix/component'

import { belongs, type Book, type Clock, type Game, languagesOf, type Library } from '../library.ts'
import { AddBooks } from '../public/add/add-books.tsx'
import { FindGame } from '../public/add/find-game.tsx'
import { GameBar } from '../public/game/game-bar.tsx'
import { Icon } from '../public/icon.tsx'
import { languageName, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { BookDialog } from './book-dialog.tsx'
import { Document } from './document.tsx'
import { Cover, UndoBar } from './parts.tsx'

type Props = { library: Library; game: Game; /** The one the game is played in. */ language: string | null; clock: Clock; email: string; removed?: Book }

/** What a game is played with, its rulebooks, and its name. Each change is saved at once, and counts from the next question. */
export function GameSettingsPage(handle: Handle<Props>) {
  return () => {
    const { library, game, language, clock, email, removed } = handle.props
    const t = words(clock.language)
    const change = routes.changeGame.href({ game: game.id })
    const addOns = game.books.filter((b) => b.role === 'add_on' && belongs(b, language))
    const languages = languagesOf(game.books)
    const games = library.games.map(({ id, title }) => ({ id, title }))
    const about = (b: Book) => [b.role === 'core' ? t('Core') : t('Add-on'), b.language && (languageName(b.language, clock.language) || t('Several languages'))].filter(Boolean).join(' · ')
    return (
      <Document title={`${t('Game Settings')} · ${game.title}`} language={clock.language}>
        <GameBar title={t('Game Settings')} detail={game.title} back={{ label: game.title, to: routes.game.href({ game: game.id }) }} account={{ email, href: routes.settings.href() }} t={t} />
        <main class="page settings">
          {addOns.length > 0 && (
            <>
              <h2>{t('Playing with')}</h2>
              <ul class="rows">
                {addOns.map((b) => (
                  <li key={b.id}>
                    <form method="post" action={change} data-rmx-document>
                      <input type="hidden" name="do" value="add-on" />
                      <input type="hidden" name="book" value={b.id} />
                      <button role="switch" aria-checked={b.ticked} name="on" value={b.ticked ? '' : '1'}>
                        <strong>{b.title}</strong>
                        <i class="switch" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </>
          )}
          {languages.length > 1 && (
            <>
              <h2>{t('Rulebook language')}</h2>
              <form class="choice" method="post" action={change} data-rmx-document>
                <input type="hidden" name="do" value="language" />
                {languages.map((l) => (
                  <button key={l} name="language" value={l} aria-pressed={l === language}>
                    {languageName(l, clock.language)}
                  </button>
                ))}
              </form>
            </>
          )}
          <h2>{t('Rulebooks')}</h2>
          <ul class="rows book-rows">
            {game.books.map((b) => (
              <li key={b.id}>
                <button type="button" aria-label={t('Edit %@', b.title)} commandfor={`book-${b.id}`} command="show-modal">
                  <Cover book={b.id} title={b.title} />
                  <strong>{b.title}</strong>
                  <small>{about(b)}</small>
                  <Icon name="next" />
                </button>
              </li>
            ))}
            <li>
              <button type="button" class="tinted" data-find-game>
                {t('Add a book')}
              </button>
            </li>
          </ul>
          <h2>{t('Name')}</h2>
          <form class="game-rename" method="post" action={change} data-rmx-document>
            <input type="hidden" name="from" value="settings" />
            <input class="input" name="title" aria-label={t('Name')} defaultValue={game.title} maxLength={300} autoComplete="off" required />
            <button class="button" name="do" value="rename">
              {t('Save')}
            </button>
          </form>
          <form class="game-delete" method="post" action={change} data-rmx-document>
            <button class="button quiet danger wide" name="do" value="delete">
              {t('Delete Game')}
            </button>
          </form>
          {game.books.map((b) => (
            <BookDialog key={b.id} game={game} book={b} clock={clock} />
          ))}
        </main>
        <FindGame language={clock.language} games={games} from={game.id} />
        <AddBooks language={clock.language} games={games} from={game.id} />
        {removed && <UndoBar text={t('Removed %@', removed.title)} undo={t('Undo')} action={change} fields={{ do: 'restore-book' }} />}
      </Document>
    )
  }
}
