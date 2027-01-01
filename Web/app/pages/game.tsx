import type { Handle } from 'remix/component'

import { addOnTitles, belongs, type Book, type Clock, dayText, type Game, isLastCore, languagesOf, type Library, nextLanguage, questionsText, startedText, withText } from '../library.ts'
import { AddBooks } from '../public/add/add-books.tsx'
import { FindGame } from '../public/add/find-game.tsx'
import { Icon } from '../public/icon.tsx'
import { languageChoices, languageName, type Words, words } from '../public/words.ts'
import { routes } from '../routes.ts'
import { suggestions } from '../starter.ts'
import { Document } from './document.tsx'
import { GameDialog } from './home.tsx'
import { Bar, Cover, coverHref, Dialog, UndoBar } from './parts.tsx'

/** The covers drawn in the pile; the others are a "+N" on it. */
const PILE = 4

/** A game: the session under way, the books of the next one, good answers and past sessions. */
export function GamePage(handle: Handle<{ library: Library; game: Game; clock: Clock; email: string; language?: string; removed?: Book }>) {
  return () => {
    const { library, game, clock, email, removed } = handle.props
    const t = words(clock.language)
    const languages = languagesOf(game.books)
    const asked = handle.props.language
    const language = asked && languages.includes(asked) ? asked : nextLanguage(game, clock.language)
    const books = game.books.filter((b) => belongs(b, language)).sort((a, b) => Number(a.role === 'add_on') - Number(b.role === 'add_on'))
    const sessions = library.sessions(game.id)
    const ongoing = library.ongoing(game.id)
    const past = sessions.filter((s) => s !== ongoing)
    const good = library.goodAnswers(game.id)
    const change = routes.changeGame.href({ game: game.id })
    const toTry = suggestions(library, game, t)
    const count = ongoing ? library.turns(ongoing.id).length : 0
    return (
      <Document title={game.title} language={clock.language}>
        <Bar language={clock.language} email={email} />
        <GameDialog game={game} clock={clock} from="game" />
        <div class="game">
          <section class="hero" style={{ '--cover': `url("${coverHref((ongoing?.books ?? game.books).at(-1)!.id)}")` }}>
            <button type="button" class="dots" aria-label={t('Rename or delete %@', game.title)} commandfor={`edit-${game.id}`} command="show-modal">
              <Icon name="more" />
            </button>
            <Pile books={ongoing?.books ?? game.books.slice(0, 1)} />
            <h1>{game.title}</h1>
            {ongoing && (
              <>
                <p>
                  {ongoing.language && languages.length > 1 && `${languageName(ongoing.language, clock.language)} · `}
                  {startedText(ongoing.started, clock, t)} · {questionsText(count, t)}
                  <br />
                  {withText(ongoing, clock.language, t)}
                </p>
                <div class="buttons">
                  <a class="button on-cover" href={routes.session.href({ game: game.id, session: ongoing.id })} data-rmx-document>
                    <Icon name="play" />
                    {t('Continue')}
                  </a>
                  <a class="button see-through" href={`${routes.session.href({ game: game.id, session: ongoing.id })}?night`} data-rmx-document>
                    <Icon name="mic" />
                    {t('Game Night')}
                  </a>
                  <form method="post" action={change} data-rmx-document>
                    <button class="button see-through" name="do" value="end">
                      {t('End Session')}
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
          <main>
            {toTry.length > 0 && (
              <form class="to-try" method="post" action={change} data-rmx-document>
                <input type="hidden" name="do" value="ask" />
                <h2>{t('Start an Argument')}</h2>
                <ul class="rows">
                  {toTry.map(({ n, text }) => (
                    <li key={n}>
                      <button name="question" value={String(n)}>
                        <strong>{text}</strong>
                        <Icon name="next" />
                      </button>
                    </li>
                  ))}
                </ul>
              </form>
            )}
            <form id="start" class="new-session" method="post" action={change} data-rmx-document>
              <input type="hidden" name="do" value="start" />
              {language && <input type="hidden" name="language" value={language} />}
              <div class="heading">
                <h2>{t('New Session')}</h2>
                {languages.length > 1 && (
                  <nav class="choice" aria-label={t('Language')}>
                    {languages.map((l) => (
                      <a key={l} href={`${routes.game.href({ game: game.id })}?language=${l}`} aria-current={l === language ? 'true' : undefined} data-rmx-document>
                        {languageName(l, clock.language)}
                      </a>
                    ))}
                  </nav>
                )}
              </div>
              <ul class="books">
                {books.map((b) => (
                  <li key={b.id}>
                    <label>
                      <Cover book={b.id} title={b.title} eager />
                      {b.role === 'add_on' && <input type="checkbox" name="book" value={b.id} defaultChecked={b.ticked} />}
                      <strong>{b.title}</strong>
                      <small>{b.role === 'core' ? t('Always included') : t('Add-on')}</small>
                    </label>
                    <button type="button" class="dots" aria-label={t('Edit %@', b.title)} commandfor={`book-${b.id}`} command="show-modal">
                      <Icon name="more" />
                    </button>
                  </li>
                ))}
                <li class="add">
                  <button type="button" data-find-game>
                    <span>
                      <Icon name="plus" />
                    </span>
                    {t('Add a book')}
                  </button>
                </li>
              </ul>
              {ongoing ? (
                <button type="button" class="button" commandfor="start-over" command="show-modal">
                  {t('Let’s Play')}
                </button>
              ) : (
                <div class="ways">
                  <button class="button">{t('Let’s Play')}</button>
                  <button class="button quiet" name="night" value="1">
                    <Icon name="mic" />
                    {t('Game Night')}
                  </button>
                  <small>{t('Ask out loud, hear the answer. Nobody has to read.')}</small>
                </div>
              )}
            </form>
            {ongoing && (
              <Dialog id="start-over" title={t('Start a New Session?')} cancel={t('Cancel')}>
                <p>{count === 0 ? t('It replaces the current one, with the books you ticked.') : count === 1 ? t('The current one ends. Its question stays in Past Sessions.') : t('The current one ends. Its %@ questions stay in Past Sessions.', count)}</p>
                <button class="button wide" form="start">
                  {t('End and Start New')}
                </button>
              </Dialog>
            )}
            {books.map((b) => (
              <BookDialog key={b.id} game={game} book={b} clock={clock} />
            ))}
            <div class="columns">
              {good.length > 0 && (
                <section>
                  <h2>{t('Good Answers')}</h2>
                  <ul class="rows">
                    {good.map(({ session, turn }) => (
                      <li key={turn.id}>
                        <a href={`${routes.session.href({ game: game.id, session: session.id })}?answer=${turn.id}`} data-rmx-document>
                          <strong>{turn.answer.verdict}</strong>
                          <small>
                            {turn.answer.restated_question || turn.question} · {dayText(session.started, clock, t)}
                          </small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {past.length > 0 && (
                <section>
                  <h2>{t('Past Sessions')}</h2>
                  <ul class="rows">
                    {past.map((s) => (
                      <li key={s.id}>
                        <a href={routes.session.href({ game: game.id, session: s.id })} data-rmx-document>
                          <strong>{dayText(s.started, clock, t)}</strong>
                          <small>{[s.language && languages.length > 1 ? languageName(s.language, clock.language) : '', ...addOnTitles(s), questionsText(library.turns(s.id).length, t)].filter(Boolean).join(' · ')}</small>
                          <Icon name="next" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </main>
        </div>
        <FindGame language={clock.language} games={library.games.map(({ id, title }) => ({ id, title }))} from={game.id} />
        <AddBooks language={clock.language} games={library.games.map(({ id, title }) => ({ id, title }))} from={game.id} />
        {removed && <UndoBar text={t('Removed %@', removed.title)} undo={t('Undo')} action={change} fields={{ do: 'restore-book' }} />}
      </Document>
    )
  }
}

/** The session's covers, one over the other, add-ons on top. */
function Pile(handle: Handle<{ books: Book[] }>) {
  return () => {
    const { books } = handle.props
    const shown = books.slice(-PILE)
    return (
      <div class="pile" data-count={shown.length} aria-hidden="true">
        {shown.map((b, i) => (
          <span key={b.id} style={{ '--i': String(i - (shown.length - 1) / 2) }}>
            <Cover book={b.id} title={b.title} eager />
            {i === shown.length - 1 && books.length > PILE && <em>+{books.length - PILE}</em>}
          </span>
        ))}
      </div>
    )
  }
}

function BookDialog(handle: Handle<{ game: Game; book: Book; clock: Clock }>) {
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
                  {t('When ticked: an add-on')}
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
