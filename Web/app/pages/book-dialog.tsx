import type { Handle } from 'remix/component'

import { type Book, type Clock, type Game, isLastCore } from '../library.ts'
import { languageChoices, languageName, type Words, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { Dialog } from './parts.tsx'

/** A book of a game: its name, whether it's an add-on, its language, or out. */
export function BookDialog(handle: Handle<{ game: Game; book: Book; clock: Clock }>) {
  return () => {
    const { game, book, clock } = handle.props
    const t: Words = words(clock.language)
    const only = game.books.length === 1
    const last = isLastCore(game, book.id)
    const field = (name: string) => `${name}-${book.id}`
    return (
      <Dialog id={`book-${book.id}`} title={book.title} cancel={t('Cancel')}>
        <form method="post" action={routes.changeGame.href({ game: game.id })} data-rmx-document>
          <input type="hidden" name="book" value={book.id} />
          <label for={field('title')}>{t('Name')}</label>
          <input id={field('title')} class="input" name="title" defaultValue={book.title} maxLength={300} autoComplete="off" />
          {!last && (
            <>
              <label for={field('role')}>{t('Used')}</label>
              <select id={field('role')} class="input" name="role">
                <option value="core" selected={book.role === 'core'}>
                  {t('Always: a core book')}
                </option>
                <option value="add_on" selected={book.role === 'add_on'}>
                  {t('When switched on: an add-on')}
                </option>
              </select>
            </>
          )}
          <label for={field('language')}>{t('Language')}</label>
          <select id={field('language')} class="input" name="language">
            {!book.language && (
              <option value="" selected>
                {t('Language unknown')}
              </option>
            )}
            {languageChoices(book.language).map((c) => (
              <option key={c} value={c} selected={c === book.language}>
                {c === 'multi' ? t('Several languages') : languageName(c, clock.language)}
              </option>
            ))}
          </select>
          <button class="button wide" name="do" value="edit-book">
            {t('Save')}
          </button>
          {only ? (
            <button class="button quiet danger wide" name="do" value="delete">
              {t('Remove, and delete the game')}
            </button>
          ) : (
            !last && (
              <button class="button quiet danger wide" name="do" value="remove-book">
                {t('Remove')}
              </button>
            )
          )}
        </form>
      </Dialog>
    )
  }
}
