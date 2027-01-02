import type { Handle } from 'remix/component'

import { type Clock, coverBook, dayText, type Game, type Library } from '../library.ts'
import { AddBooks } from '../public/add/add-books.tsx'
import { FindGame } from '../public/add/find-game.tsx'
import { Icon } from '../public/icon.tsx'
import { words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { isStarter, STARTER_GAME, suggestions } from '../starter.ts'
import { Document } from './document.tsx'
import { Bar, Cover, Dialog, UndoBar } from './parts.tsx'
import { logo } from '../files.ts'

/** My Games: their covers, last asked about first. */
export function HomePage(handle: Handle<{ library: Library; clock: Clock; email: string; removed?: Game }>) {
  return () => {
    const { library, clock, email, removed } = handle.props
    const t = words(clock.language)
    const { games } = library
    const beginner = games.every(isStarter)
    const toTry = beginner ? games.flatMap((g) => suggestions(library, g, t)) : []
    const detail = (g: Game): string => {
      const last = library.questions(g.id)[0]
      if (last) return dayText(last.asked, clock, t)
      if (isStarter(g)) return t('On the house')
      return g.books.length > 1 ? t('%@ rulebooks', g.books.length) : t('1 rulebook')
    }
    return (
      <Document title={t('My Games')} language={clock.language}>
        <Bar language={clock.language} email={email} home />
        {games.length === 0 ? (
          <main class="empty">
            <img src={logo.href} alt="" width="150" height="150" />
            <h1>{t('No Games Yet')}</h1>
            <p>{t('Name a game. We’ll find its rules and read all of them, so you can quote them at your friends.')}</p>
            <button type="button" class="button" data-find-game>
              <Icon name="plus" />
              {t('Add a Game')}
            </button>
          </main>
        ) : (
          <main class="page">
            <div class="heading">
              <h1>{t('My Games')}</h1>
              <button type="button" class="button" data-find-game>
                <Icon name="plus" />
                {t('Add a Game')}
              </button>
            </div>
            <ul class="games">
              {games.map((g) => (
                <li key={g.id}>
                  <a href={routes.game.href({ game: g.id })} data-rmx-document>
                    <Cover book={coverBook(g)} title={g.title} />
                    <strong>{g.title}</strong>
                    <small>{detail(g)}</small>
                  </a>
                  <button type="button" class="dots" aria-label={t('Rename or delete %@', g.title)} commandfor={`edit-${g.id}`} command="show-modal">
                    <Icon name="more" />
                  </button>
                  <GameDialog game={g} clock={clock} />
                </li>
              ))}
              {beginner && (
                <li class="first">
                  <button type="button" data-find-game>
                    <span>
                      <Icon name="plus" />
                    </span>
                    <strong>{t('Add Your First Game')}</strong>
                    <small>{t('We’ll find its rules')}</small>
                  </button>
                </li>
              )}
            </ul>
            {toTry.length > 0 && (
              <section class="to-try">
                <h2>{t('Try it on chess')}</h2>
                <p>{t('Tap a question. We’ll show you the exact rule.')}</p>
                <ul class="rows">
                  {toTry.map(({ n, text }) => (
                    <li key={n}>
                      <a href={`${routes.game.href({ game: STARTER_GAME })}?ask=${n}`} data-rmx-document>
                        <strong>{text}</strong>
                        <Icon name="next" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </main>
        )}
        <FindGame language={clock.language} games={games.map(({ id, title }) => ({ id, title }))} />
        <AddBooks language={clock.language} games={games.map(({ id, title }) => ({ id, title }))} />
        {removed && <UndoBar text={t('Deleted %@', removed.title)} undo={t('Undo')} action={routes.changeGame.href({ game: removed.id })} fields={{ do: 'restore' }} />}
      </Document>
    )
  }
}

function GameDialog(handle: Handle<{ game: Game; clock: Clock }>) {
  return () => {
    const { game, clock } = handle.props
    const t = words(clock.language)
    return (
      <Dialog id={`edit-${game.id}`} title={game.title} cancel={t('Cancel')}>
        <form method="post" action={routes.changeGame.href({ game: game.id })} data-rmx-document>
          <label for={`name-${game.id}`}>{t('Name')}</label>
          <input id={`name-${game.id}`} class="input" name="title" defaultValue={game.title} maxLength={300} autoComplete="off" />
          <button class="button wide" name="do" value="rename">
            {t('Save')}
          </button>
          <button class="button quiet danger wide" name="do" value="delete">
            {t('Delete Game')}
          </button>
        </form>
      </Dialog>
    )
  }
}
