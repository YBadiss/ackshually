import { clientEntry, on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import { type Language, languageChoices, languageName, words } from '../words.ts'
import { Batch, type GameName, type NewBook, type Suggestion } from './batch.ts'
import { type Failure, MAX_MB, Uploads } from './upload.ts'

type Props = { language: Language; games: GameName[]; from?: string }

const post = (path: string, body: unknown) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Adding rulebooks (S14): from any button with `data-add-books`, or dropped anywhere on the page. They go to the server as
 *  soon as they're picked, and into games only with Add. */
export const AddBooks = clientEntry(import.meta.url, function AddBooks(handle: Handle<Props>) {
  const { language, games, from } = handle.props
  const t = words(language)
  let batch = new Batch(games, from, () => crypto.randomUUID())
  let dialog: HTMLDialogElement
  let input: HTMLInputElement
  let over = false
  let sorting = false
  /** The scans' words take a while: said after a few seconds. */
  let slow = false
  let suggested = false
  let adding = false
  let problem = ''
  const update = () => void handle.update()

  const why = (f: Failure): string =>
    ({
      not_pdf: t('This isn’t a PDF.'),
      too_big: t('The PDF is too big (over %@ MB).', MAX_MB),
      unreadable: t('This PDF can’t be read.'),
      signed_out: t('You’re signed out. Reload the page.'),
      lost: t('It didn’t arrive. Check your connection and pick it again.'),
    })[f]

  const uploads = new Uploads({
    change: update,
    arrived(b, id, lang) {
      batch.arrived(b, id, lang)
      void sort()
    },
    failed(b, f) {
      b.state = 'failed'
      b.error = why(f)
      void sort()
      update()
    },
  })

  /** All at once, when the last one is there: books of one game are recognised together. */
  const sort = async (): Promise<void> => {
    const of = batch
    if (sorting || of.arriving || !of.sorting.length) return
    sorting = true
    const timer = setTimeout(() => ((slow = true), update()), 4000)
    update()
    const books = of.sorting.slice(0, 30)
    const suggestions = await suggest(books)
    clearTimeout(timer)
    sorting = slow = false
    if (of !== batch) return
    suggested ||= suggestions.length > 0
    of.place(books, suggestions)
    update()
    void sort()
  }
  const suggest = async (books: NewBook[]): Promise<Suggestion[]> => {
    for (let tries = 0; tries < 3; tries++) {
      try {
        const r = await post('/books/sort', { books: books.map((b) => ({ id: b.id, name: b.file })), from })
        if (r.status === 429) {
          await wait(1000 * Math.min(30, Number(r.headers.get('retry-after')) || 5))
          continue
        }
        if (!r.ok) return []
        const { suggestions, languages } = (await r.json()) as { suggestions: Suggestion[]; languages: Record<string, string | null> }
        for (const b of books) b.language ??= languages[b.id!] ?? null
        return suggestions
      } catch {
        return []
      }
    }
    return []
  }

  const pick = (files: Iterable<File>) => {
    if (adding) return
    const all = [...files]
    if (!all.length) return
    problem = ''
    for (const f of all) uploads.add(batch.add(f.name), f)
    update()
    if (!dialog.open) dialog.showModal()
  }

  const forget = (ids: string[]) => {
    if (ids.length) void post('/books/forget', { books: ids }).catch(() => {})
  }
  const leave = () => {
    if (adding) return
    if (batch.edited && !confirm(t('Discard these rulebooks?'))) return
    uploads.cancelAll()
    forget(batch.books.flatMap((b) => b.id ?? []))
    batch = new Batch(games, from, () => crypto.randomUUID())
    suggested = false
    dialog.close()
    update()
  }
  const drop = (b: NewBook) => {
    uploads.cancel(b)
    batch.drop(b)
    if (!batch.books.length) return leave()
    void sort()
    update()
  }
  const save = async () => {
    if (!batch.canAdd || adding) return
    adding = true
    problem = ''
    update()
    try {
      const r = await post('/books/add', { ...batch.toAdd(), from })
      if (!r.ok) throw new Error(String(r.status))
      const { to } = (await r.json()) as { to: string }
      location.assign(to)
    } catch {
      adding = false
      problem = t('The rulebooks weren’t added. Check your connection and try again.')
      update()
    }
  }

  const listen = (signal: AbortSignal) => {
    addEventListener('click', (e) => (e.target as Element).closest?.('[data-add-books]') && input.click(), { signal })
    // Back to this page after Add: it would still show the books.
    addEventListener('pageshow', (e) => e.persisted && adding && location.reload(), { signal })
    addEventListener('beforeunload', (e) => batch.books.length && !adding && e.preventDefault(), { signal })
    let inside = 0
    const hover = (change: number) => {
      inside = Math.max(0, inside + change)
      if (over === inside > 0) return
      over = inside > 0
      update()
    }
    const dragsFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    addEventListener('dragenter', (e) => dragsFiles(e) && hover(1), { signal })
    addEventListener('dragleave', (e) => dragsFiles(e) && hover(-1), { signal })
    addEventListener('dragover', (e) => dragsFiles(e) && e.preventDefault(), { signal })
    addEventListener(
      'drop',
      (e) => {
        if (!dragsFiles(e)) return
        e.preventDefault()
        hover(-inside)
        pick(e.dataTransfer!.files)
      },
      { signal },
    )
  }

  const arriving = (b: NewBook) => (
    <li key={b.key} data-state={b.state} class="arriving">
      <div>
        <span>{b.file}</span>
        {b.state === 'failed' ? (
          <small class="error">{b.error}</small>
        ) : b.state === 'sending' ? (
          <progress max={1} value={b.share} aria-label={b.file} />
        ) : (
          <small>{b.state === 'waiting' ? t('Waiting…') : b.state === 'preparing' ? t('Reading the PDF…') : slow ? t('Reading scanned pages…') : t('Sorting…')}</small>
        )}
      </div>
      {b.state === 'sending' && <small>{Math.round(b.share * 100)} %</small>}
      <button type="button" class="dots" aria-label={t('Remove %@', b.file)} mix={on('click', () => drop(b))}>
        <Icon name="close" />
      </button>
    </li>
  )

  const placed = (b: NewBook) => {
    const others = batch.groups.filter((g) => g.id !== b.game)
    const mine = batch.games.filter((g) => g.id !== b.game && !others.some((o) => o.id === g.id))
    const alone = !!b.game && batch.names.has(b.game) && batch.groups.find((g) => g.id === b.game)!.books.length === 1
    return (
      <li key={b.key}>
        <details name="new-book">
          <summary>
            <span class="cover">
              <img src={`/books/${b.id}/pages/0`} alt="" />
            </span>
            <span class="what">
              <strong>{b.title}</strong>
              <small>{[b.game ? (b.language ? languageName(b.language, language) || t('Several languages') : t('Language unknown')) : b.reason || b.file, b.game && b.title !== b.file ? b.file : ''].filter(Boolean).join(' · ')}</small>
            </span>
            {b.game && <span class="role">{b.role === 'core' ? t('Core') : t('Add-on')}</span>}
            <Icon name="next" />
          </summary>
          <div class="fields">
            <label>
              {t('Name')}
              <input class="input" value={b.title} maxLength={300} autoComplete="off" mix={on('input', (e) => ((b.title = (e.currentTarget as HTMLInputElement).value), (batch.edited = true), update()))} />
            </label>
            <label>
              {t('Game')}
              <select
                class="input"
                data-game
                mix={on('change', (e) => {
                  const to = (e.currentTarget as HTMLSelectElement).value
                  batch.move(b, to === 'out' ? null : to)
                  update()
                })}
              >
                <option value={b.game ?? 'out'} selected>
                  {b.game ? batch.groups.find((g) => g.id === b.game)!.title : t('Not added')}
                </option>
                {[...others, ...mine].map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
                {!alone && <option value="new">{t('New game')}</option>}
                {b.game && <option value="out">{t('Don’t add it')}</option>}
              </select>
            </label>
            {b.game && !batch.isLastCore(b) && (
              <label>
                {t('Used')}
                <select class="input" data-role mix={on('change', (e) => (batch.setRole(b, (e.currentTarget as HTMLSelectElement).value as NewBook['role']), update()))}>
                  <option value="core" selected={b.role === 'core'}>
                    {t('Always: a core book')}
                  </option>
                  <option value="add_on" selected={b.role === 'add_on'}>
                    {t('When ticked: an add-on')}
                  </option>
                </select>
              </label>
            )}
            {b.game && (
              <label>
                {t('Language')}
                <select class="input" mix={on('change', (e) => ((b.language = (e.currentTarget as HTMLSelectElement).value || null), (batch.edited = true), update()))}>
                  {!b.language && (
                    <option value="" selected>
                      {t('Language unknown')}
                    </option>
                  )}
                  {languageChoices(b.language).map((c) => (
                    <option key={c} value={c} selected={c === b.language}>
                      {languageName(c, language) || t('Several languages')}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </details>
      </li>
    )
  }

  return () => {
    const coming = batch.books.filter((b) => b.state !== 'placed')
    const n = batch.books.filter((b) => b.state !== 'failed').length
    return (
      <div data-add mix={ref((_, signal) => listen(signal))}>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          mix={[
            ref((node) => (input = node as HTMLInputElement)),
            on('change', (e) => {
              const field = e.currentTarget as HTMLInputElement
              pick([...(field.files ?? [])])
              field.value = ''
            }),
          ]}
        />
        {over && (
          <div class="drop-here" aria-hidden="true">
            <Icon name="plus" />
            {t('Drop the PDFs here')}
          </div>
        )}
        <dialog
          class="add-books"
          aria-labelledby="add-title"
          mix={[
            ref((node) => (dialog = node as HTMLDialogElement)),
            on('cancel', (e) => {
              // The file picker's own "cancel" comes through here too.
              if (e.target !== dialog) return
              e.preventDefault()
              leave()
            }),
          ]}
        >
          <header>
            <button type="button" class="link" data-cancel disabled={adding} mix={on('click', leave)}>
              {t('Cancel')}
            </button>
            <h2 id="add-title" tabIndex={-1} autoFocus>{n > 1 ? t('Add %@ Rulebooks', n) : t('Add a Rulebook')}</h2>
            <button type="button" class="button" data-save disabled={!batch.canAdd || adding} mix={on('click', () => void save())}>
              {t('Add')}
            </button>
          </header>
          <div class="review">
            {problem && (
              <p class="error" role="alert">
                {problem}
              </p>
            )}
            {coming.length > 0 && <ul class="new-books">{coming.map(arriving)}</ul>}
            {batch.groups.map((g) => (
              <section key={g.id}>
                <div class="heading">
                  {g.isNew ? (
                    <input class="game-name" aria-label={t('Name of the game')} value={g.title} maxLength={300} autoComplete="off" mix={on('input', (e) => (batch.names.set(g.id, (e.currentTarget as HTMLInputElement).value), (batch.edited = true), update()))} />
                  ) : (
                    <h3>{g.title}</h3>
                  )}
                  <small>{g.isNew ? t('New game') : t('In My Games')}</small>
                </div>
                <ul class="new-books">{g.books.map(placed)}</ul>
              </section>
            ))}
            {batch.leftOut.length > 0 && (
              <section>
                <div class="heading">
                  <h3>{t('Not added')}</h3>
                </div>
                <ul class="new-books">{batch.leftOut.map(placed)}</ul>
              </section>
            )}
            {batch.groups.length > 0 && !coming.length && <p class="hint">{suggested ? t('Grouped by title and first pages. Tap a book to change its game.') : t('Sort these yourself: tap a book to change its game.')}</p>}
          </div>
        </dialog>
      </div>
    )
  }
})
