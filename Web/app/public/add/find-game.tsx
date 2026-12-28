import { clientEntry, on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import { type Language, languageName, words } from '../words.ts'
import type { GameName } from './batch.ts'
import { addingFound, type Found, type Problem, readFound } from './finding.ts'

type Props = { language: Language; games: GameName[]; from?: string }

const post = (path: string, body: unknown, signal?: AbortSignal) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal })

/** Add a Game (S14): from any button with `data-find-game`. A name, the rulebooks found for it, the first page of one, Add.
 *  Someone who has the PDF goes on to `AddBooks` (`data-add-books`). */
export const FindGame = clientEntry(import.meta.url, function FindGame(handle: Handle<Props>) {
  const { language, games, from } = handle.props
  const t = words(language)
  const fromTitle = games.find((g) => g.id === from)?.title ?? ''
  let dialog: HTMLDialogElement
  let field: HTMLInputElement
  let state: 'asking' | 'searching' | 'done' = 'asking'
  let searched = ''
  let found: Found[] = []
  /** The one tapped. With room for both, the first one is shown until then. */
  let picked: Found | undefined
  let problem = ''
  let adding = false
  let under: AbortController | undefined
  const update = () => void handle.update()

  const search = async () => {
    const game = field.value.trim()
    if (!game || adding) return
    under?.abort()
    const mine = (under = new AbortController())
    searched = game
    state = 'searching'
    found = []
    picked = undefined
    problem = ''
    update()
    try {
      await readFound(await post('/books/find', { game }, mine.signal), (f) => {
        if (mine.signal.aborted) return
        found = [...found, f].sort((a, b) => a.rank - b.rank)
        update()
      })
    } catch (e) {
      if (mine.signal.aborted) return
      problem = {
        daily_limit: t('No more searches today. Back tomorrow!'),
        signed_out: t('You’re signed out. Reload the page.'),
        failed: t('The search failed. Try again.'),
      }[(typeof e === 'string' ? e : 'failed') as Problem]
    }
    if (mine.signal.aborted) return
    state = 'done'
    update()
  }

  const add = async (f: Found) => {
    if (adding) return
    adding = true
    problem = ''
    update()
    try {
      const kept = await post(`/books/found/${f.id}`, {})
      if (kept.status === 404) {
        adding = false
        return void search()
      }
      if (!kept.ok) throw new Error(String(kept.status))
      const { id, language: detected } = (await kept.json()) as { id: string; language: string | null }
      const r = await post('/books/add', { ...addingFound({ id, title: f.title, language: detected ?? f.language }, searched, games, from, () => crypto.randomUUID()), from })
      if (!r.ok) throw new Error(String(r.status))
      location.assign(((await r.json()) as { to: string }).to)
    } catch {
      adding = false
      problem = t('The rulebooks weren’t added. Check your connection and try again.')
      update()
    }
  }

  const close = () => {
    if (adding) return
    under?.abort()
    state = 'asking'
    found = []
    picked = undefined
    problem = ''
    dialog.close()
    update()
  }

  const listen = (signal: AbortSignal) => {
    addEventListener(
      'click',
      (e) => {
        if (!(e.target as Element).closest?.('[data-find-game]')) return
        field.value = fromTitle
        dialog.showModal()
        field.focus()
        field.select()
      },
      { signal },
    )
    // Files dropped or picked: their own review takes over.
    addEventListener('drop', () => dialog.open && close(), { signal })
    addEventListener('pageshow', (e) => e.persisted && adding && location.reload(), { signal })
  }

  const row = (f: Found, shown: boolean) => (
    <li key={f.id}>
      <button type="button" class="found" aria-pressed={shown ? 'true' : 'false'} data-picked={f === picked ? '' : undefined} mix={on('click', () => ((picked = f), (problem = ''), update()))}>
        <span class="cover">
          <img src={`/books/found/${f.id}/0`} alt="" />
        </span>
        <span class="what">
          <strong>{f.title}</strong>
          <small>
            {f.site} · {f.pages === 1 ? t('1 page') : t('%@ pages', f.pages)}
            {f.language && f.language !== language && ` · ${languageName(f.language, language) || t('Several languages')}`}
          </small>
        </span>
        <Icon name="next" />
      </button>
    </li>
  )

  return () => {
    const shown = picked ?? found[0]
    return (
      <div data-find mix={ref((_, signal) => listen(signal))}>
        <dialog
          class={`add-books find-game${picked ? ' looking' : ''}${found.length ? ' has-found' : ''}`}
          aria-labelledby="find-title"
          mix={[
            ref((node) => (dialog = node as HTMLDialogElement)),
            on('cancel', (e) => {
              e.preventDefault()
              close()
            }),
          ]}
        >
          <header>
            <button type="button" class="link cancel" disabled={adding} mix={on('click', close)}>
              {t('Cancel')}
            </button>
            <button type="button" class="link results" disabled={adding} mix={on('click', () => ((picked = undefined), update()))}>
              <Icon name="back" />
              {t('Results')}
            </button>
            <h2 id="find-title">{from ? t('Add a Rulebook') : t('Add a Game')}</h2>
            <span />
          </header>
          <div class="review">
            <form
              role="search"
              mix={on('submit', (e) => {
                e.preventDefault()
                void search()
              })}
            >
              <input class="input" type="text" enterKeyHint="search" maxLength={100} autoComplete="off" aria-label={t('Which game?')} placeholder={t('Which game?')} disabled={adding} mix={ref((node) => (field = node as HTMLInputElement))} />
              <button class="button" aria-label={t('Search')} disabled={adding}>
                <Icon name="search" />
              </button>
            </form>
            {problem && (
              <p class="error" role="alert">
                {problem}
              </p>
            )}
            <div class="both">
              <div class="list">
                <p class="hint" role="status">
                  {state === 'searching' ? t('Looking for rulebooks…') : state === 'done' && !found.length && !problem ? t('No rulebook found. Try another spelling.') : ''}
                </p>
                {found.length > 0 && <ul class="new-books">{found.map((f) => row(f, f === shown))}</ul>}
              </div>
              {shown && (
                <div class="page-one">
                  <img key={shown.id} src={`/books/found/${shown.id}/1`} alt={t('First page of %@', shown.title)} />
                  <button type="button" class="button wide" data-add-found disabled={adding} mix={on('click', () => void add(shown))}>
                    {adding ? t('Reading the rules for you…') : t('Add to My Games')}
                  </button>
                </div>
              )}
            </div>
            {state !== 'searching' && (
              <div class="have">
                <h3>{t('I already have the rules')}</h3>
                <button type="button" class="button quiet" data-add-books disabled={adding} mix={on('click', close)}>
                  {t('Choose a PDF')}
                </button>
              </div>
            )}
          </div>
        </dialog>
      </div>
    )
  }
})
