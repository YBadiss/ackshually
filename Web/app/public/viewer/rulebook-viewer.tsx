import { clientEntry, on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import { type Language, words } from '../words.ts'
import { type Answer, apply, cards, isBusy, newAnswer, stop } from './answer-state.ts'
import { type AnswerActions, AnswerSheet } from './answer-sheet.tsx'
import { type AskActions, AskBar } from './ask-bar.tsx'
import { type Book, pageLabel, type Quote } from './book.ts'
import { watchKeyboard } from './keyboard.ts'
import { Layers } from './layers.ts'
import { PageRenderer, type View } from './page-renderer.ts'
import { GameNight } from './night/game-night.ts'
import { Microphone, microphoneAllowed } from './night/microphone.ts'
import { type NightActions, NightScreen } from './night/night-screen.tsx'
import { Speaker } from './night/speaker.ts'
import { MOST, type Photo, photoSource, readPhoto } from './photo.ts'
import { type Asked, QuestionList } from './question-list.tsx'
import { type Height, next } from './sheet-heights.ts'
import { Sheet } from './sheet.ts'
import { Shelf } from './shelf.ts'
import { Spotlight } from './spotlight.tsx'
import { hear, Refused, streamAnswer } from './stream.ts'

/** The same as in `viewer.css`: the answer is a column beside the rulebook. */
const WIDE = '(min-width: 640px) and (orientation: landscape)'
/** After a lost connection the server still finishes the answer: how long and how often to look for it. */
const RECOVER_MS = 180_000
const LOOK_EVERY_MS = 2500

type Props = {
  language: Language
  title: string
  /** The game's page. */
  back: string
  logo: string
  account: { email: string; href: string }
  /** This session's address; its answers and questions are under it. */
  href: string
  stopHref: string
  books: Book[]
  asked: Asked[]
  /** "Tonight’s questions" */
  listTitle: string
  /** The answer to start with. */
  first: string | null
  /** A question to ask as the page opens, once. */
  ask: string | null
  /** Opens on Game Night: ask out loud, hear the answer. */
  night: boolean
  sayHref: string
  /** Where to resume a past session; null for the one under way. */
  resume: { action: string; session: string } | null
  /** Something the reader should know about the books. */
  problem: string
}

/** What a reload brings back. */
type Place = {
  id: string | null
  answer: Answer | null
  waiting: { id: string; question: string } | null
  hidden: boolean
  branch: number | null
  card: number
  quote: number
  height: Height
  draft: string
  following: boolean
  view: View
}

/** A session's rulebooks and the answer over them, or beside them on a wide screen. Owns what's shown; `Sheet`, `Shelf` and `PageRenderer` move things. */
export const RulebookViewer = clientEntry(import.meta.url, function RulebookViewer(handle: Handle<Props>) {
  /** The answer on screen, and its id in the library. */
  let answer: Answer | null = null
  let id: string | null = null
  /** Asked, and no word of the answer yet: the previous answer stays until then. */
  let waiting: { id: string; answer: Answer } | null = null
  let stream: AbortController | null = null
  let opening = 0
  let hidden = false
  let branch: number | null = null
  let card = 0
  let quote = 0
  let height: Height = 'medium'
  let draft = ''
  /** Wait in the ask field for their question. */
  let draftPhotos: Photo[] = []
  /** The last question's: they come back with the question when there is no answer. */
  let askedPhotos: Photo[] = []
  let error = ''
  let status = ''
  let page = 1
  let column = false
  /** The rulebook follows the answer, until the reader moves it. */
  let following = true
  /** Double-tap: the quote up close, or its page at full width. */
  let close = true
  let asked = handle.props.asked
  const saved = new Map<string, Answer>()
  /** Over the rulebook while it's on. */
  let night: GameNight | null = null
  let awake: WakeLockSentinel | null = null

  let renderer: PageRenderer
  let sheet: Sheet
  let shelf: Shelf | null = null
  let layers: Layers

  const t = words(handle.props.language)
  const label = (p: number) => pageLabel(handle.props.books, p)
  const shownAnswer = () => (hidden ? null : answer)
  const steps = () => (answer ? cards(answer, branch) : [])
  const currentQuote = (): Quote | undefined => (shownAnswer() ? steps()[card]?.quotes[quote] : undefined)
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  /** Renders, then puts the sheet, the shelf and the rulebook where the state says. */
  const show = async (animated = true) => {
    updateLayers()
    await handle.update()
    night?.news()
    sheet.place(shownAnswer() ? height : null, column, animated)
    shelf?.show(card, animated)
    markLongCards()
    follow(animated)
    save()
  }

  /** Straight from the tap or the release: Safari's Back skips entries a page adds by itself later on. */
  const updateLayers = () => layers.set(night ? 0 : shownAnswer() ? (height === 'full' && !column ? 2 : 1) : waiting ? 1 : 0)

  const follow = (animated: boolean) => {
    const q = currentQuote()
    // The full sheet leaves nothing of the page to centre a quote in: it waits for the sheet to come down.
    if (shownAnswer() && height === 'full' && !column) return
    renderer.setCovered(0, column ? 0 : shownAnswer() ? sheet.heights[height] : part('dock').offsetHeight)
    if (!q || !following) return
    if (close) renderer.reveal(q.page, q.rects, animated)
    else renderer.showPage(q.page, q.rects)
  }

  const root = () => document.querySelector<HTMLElement>('[data-viewer]')!
  const part = (name: string) => root().querySelector<HTMLElement>(`[data-${name}]`)!
  const markLongCards = () => {
    for (const c of root().querySelectorAll<HTMLElement>('[data-card]')) {
      const text = c.querySelector('p')
      c.toggleAttribute('data-long', !!text && text.scrollHeight > text.clientHeight + 1)
    }
  }

  // The answer

  const start = (a: Answer, itsID: string) => {
    answer = a
    id = itsID
    hidden = false
    branch = null
    card = quote = 0
    height = 'medium'
    following = close = true
  }

  /** The end of an answer: it joins the session's questions. */
  const finished = (itsID: string, a: Answer) => {
    saved.set(itsID, a)
    if (!asked.some((x) => x.id === itsID)) asked = [...asked, { id: itsID, question: a.restated || a.question, verdict: a.verdict, rating: null }]
  }

  const ask = async (question: string) => {
    const text = question.trim()
    if (!text || waiting || (answer && isBusy(answer))) return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const abort = new AbortController()
    stream = abort
    const itsID = crypto.randomUUID()
    askedPhotos = draftPhotos
    waiting = { id: itsID, answer: newAnswer(text, askedPhotos.map((p) => p.id)) }
    draft = error = ''
    draftPhotos = []
    void show()
    let done = false
    try {
      for await (const event of streamAnswer(`${handle.props.href}/ask`, { id: itsID, question: text, photos: askedPhotos.map((p) => p.base64), spoken: night ? true : undefined }, abort.signal)) {
        if (abort.signal.aborted) return
        if ((event as { type: string }).type === 'error') throw new Refused(t('The answer got lost. Try again in a moment.'))
        if (event.type === 'first_token' && waiting) {
          start(waiting.answer, itsID)
          waiting = null
        }
        if (!answer) continue
        answer = apply(answer, event)
        done = event.type === 'completed'
        if (done) finished(itsID, answer)
        const moves = event.type === 'first_token' || done
        const cited = event.type === 'highlight' && event.target.kind === 'step' && event.target.step === card && event.target.index === quote
        // In between, the text fills in and nothing is measured or moved.
        if (moves || cited) await show()
        else {
          await handle.update()
          night?.news()
          markLongCards()
          save()
        }
      }
      if (!done && !abort.signal.aborted) throw new Error('The connection was lost')
    } catch (e) {
      // Leaving or reloading the page also breaks the stream: that's not a failure to show, or to save.
      await pause(300)
      if (abort.signal.aborted) return
      if (e instanceof Refused) fail(text, e.message)
      else await recover(itsID, text, abort)
    } finally {
      if (stream === abort) stream = null
    }
  }

  /** No answer: the question is ready to be asked again. */
  const giveBack = (question: string) => {
    draft = question
    if (!draftPhotos.length) draftPhotos = askedPhotos
  }

  const fail = (question: string, message: string) => {
    if (waiting) giveBack(question)
    waiting = null
    if (answer && isBusy(answer)) {
      answer = stop(answer)
      if (!answer) giveBack(question)
    }
    error = message
    void show()
  }

  /** The connection went, or the page was reloaded: the server finishes the answer and saves it, so it's read from there. */
  const recover = async (itsID: string, question: string, abort = new AbortController()) => {
    stream = abort
    const until = Date.now() + RECOVER_MS
    while (Date.now() < until) {
      const a = await load(itsID).catch(() => null)
      if (abort.signal.aborted) return
      if (a) {
        if (stream === abort) stream = null
        if (waiting) start(a, itsID)
        else answer = a
        waiting = null
        finished(itsID, a)
        return show()
      }
      await pause(LOOK_EVERY_MS)
      if (abort.signal.aborted) return
    }
    fail(question, t('The answer got lost. Check your connection and try again.'))
  }

  /** A saved answer; null while it isn't there. */
  const load = async (itsID: string): Promise<Answer | null> => {
    const kept = saved.get(itsID)
    if (kept) return kept
    const r = await fetch(`${handle.props.href}/answers/${itsID}`)
    if (r.status === 202) return null
    if (!r.ok) throw new Error(`The server answered ${r.status}`)
    const a = (await r.json()) as Answer
    saved.set(itsID, a)
    return a
  }

  const open = async (itsID: string) => {
    root().querySelector('dialog')?.close()
    if (waiting || (answer && isBusy(answer))) return
    const n = ++opening
    error = ''
    try {
      const a = await load(itsID)
      if (n !== opening) return
      if (!a) throw new Error('The answer is gone')
      start(a, itsID)
    } catch (e) {
      console.warn(e)
      error = t('Something went wrong. Try again in a moment.')
    }
    void show()
  }

  const stopAnswer = () => {
    const running = waiting?.id ?? id
    stream?.abort()
    stream = null
    // Told apart from a lost connection: this one isn't finished, nor saved.
    void fetch(handle.props.stopHref, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: running }), keepalive: true }).catch(() => {})
    if (waiting) {
      giveBack(waiting.answer.question)
      waiting = null
    } else if (answer && isBusy(answer)) {
      const { question } = answer
      answer = stop(answer)
      if (answer) card = Math.min(card, answer.steps.length - 1)
      else giveBack(question)
    }
    void show()
  }

  const rate = async (rating: boolean) => {
    const itsID = id
    const before = asked.find((a) => a.id === itsID)
    if (!before) return
    const set = (r: boolean | null) => {
      asked = asked.map((a) => (a.id === itsID ? { ...a, rating: r } : a))
      void handle.update()
    }
    // The same thumb again takes it back.
    const to = before.rating === rating ? null : rating
    set(to)
    const r = await fetch(`${handle.props.href}/answers/${itsID}/rating`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rating: to }) }).catch(() => null)
    if (r?.ok) return
    set(before.rating)
    status = t('Something went wrong. Try again in a moment.')
    void handle.update()
  }

  const goTo = (index: number, to: Height = height) => {
    const count = steps().length
    if (!count) return
    card = Math.min(count - 1, Math.max(0, index))
    quote = 0
    height = to
    following = close = true
    void show().then(() => column && root().querySelector(`[data-row="${card}"]`)?.scrollIntoView({ block: 'nearest' }))
  }

  const setHeight = (to: Height) => {
    height = to
    void show()
  }

  const closeAnswer = () => {
    if (answer && isBusy(answer)) stopAnswer()
    const q = currentQuote()
    hidden = true
    height = 'medium'
    if (q && following) renderer.showPage(q.page, q.rects)
    void show()
  }

  const answerActions: AnswerActions = {
    step: (i) => goTo(i, height === 'full' && !column ? 'medium' : height),
    async more(i) {
      card = i
      height = 'full'
      await show()
      root().querySelector(`[data-row="${i}"]`)?.scrollIntoView({ block: 'nearest' })
    },
    branch(i) {
      branch = i
      goTo(0)
    },
    height: (by) => setHeight(by === 'tap' ? (height === 'medium' ? 'full' : 'medium') : next(height, by)),
    rate: (r) => void rate(r),
    stop: stopAnswer,
    close: closeAnswer,
    photos: () => root().querySelector<HTMLDialogElement>('[data-photo-dialog]')!.showModal(),
    shelf(node, signal) {
      shelf = new Shelf(node, (i) => i !== card && goTo(i), signal)
    },
  }

  const askActions: AskActions = {
    type(text) {
      draft = text
      error = ''
      void handle.update().then(save)
    },
    send: (text) => void ask(text),
    stop: stopAnswer,
    async add(files) {
      error = ''
      for (const file of files.slice(0, MOST - draftPhotos.length)) {
        try {
          const photo = await readPhoto(file)
          if (!draftPhotos.some((p) => p.id === photo.id)) draftPhotos = [...draftPhotos, photo].slice(0, MOST)
        } catch (e) {
          console.info(e)
          error = t('Couldn’t read this photo. Try another one.')
        }
      }
      await show()
      if (!night) root().querySelector('textarea')?.focus()
    },
    remove(photo) {
      draftPhotos = draftPhotos.filter((p) => p.id !== photo)
      void show()
    },
  }

  // Game Night

  const wake = async () => {
    try {
      awake = document.hidden ? null : await navigator.wakeLock.request('screen')
      // Closed while the browser was answering.
      if (!night) void awake?.release()
    } catch (e) {
      console.info(e) // A low battery, or an older browser: the screen goes off by itself.
    }
  }

  const openNight = async () => {
    const { href, sayHref, language } = handle.props
    const changed = () => void handle.update()
    const speaker = new Speaker(sayHref, language, changed)
    const session = {
      now: () => ({ answer, waiting: !!waiting, error }),
      ask: (question: string) => void ask(question),
      stop: stopAnswer,
      hear: (recording: Blob, signal: AbortSignal) =>
        hear(`${href}/hear`, recording, signal).catch((e: unknown) => {
          throw e instanceof Refused || signal.aborted ? e : new Error(t('I didn’t get that. Check your connection and ask again.'))
        }),
    }
    night = new GameNight(session, new Microphone(), speaker, t, changed, await microphoneAllowed())
    night.prepare()
    root().querySelector<HTMLDialogElement>('dialog[open]')?.close()
    history.replaceState(history.state, '', `${href}?night`)
    void wake()
    await show(false)
  }

  /** To the rulebook, with the answer on its sheet. */
  const closeNight = () => {
    night?.quiet()
    night = null
    void awake?.release()
    history.replaceState(history.state, '', handle.props.href)
    hidden = false
    following = close = true
    void show(false)
  }

  const nightActions: NightActions = {
    press: () => night?.press(),
    release: () => night?.release(),
    cancelPress: () => night?.cancelPress(),
    sayAgain: () => night?.sayAgain(),
    retry: () => night?.retry(),
    showMe: closeNight,
    add: askActions.add,
    remove: askActions.remove,
  }

  /** The space bar is the button, unless another one has the focus. */
  const nightKey = (e: KeyboardEvent) => {
    const on = e.target instanceof Element ? e.target.closest('button, a, input') : null
    if (e.key !== ' ' || e.altKey || e.ctrlKey || e.metaKey || (on && !on.matches('[data-talk]'))) return
    e.preventDefault()
    if (e.type === 'keyup') night?.release()
    else if (!e.repeat) night?.press()
  }

  // A reload comes back here

  const storage = () => `place:${handle.props.href}`
  const save = () => {
    if (!renderer) return
    // The server has the photos once the answer is finished.
    const kept = answer && answer.phase !== 'done' ? { ...answer, photos: [] } : answer
    const place: Place = { id, answer: kept, waiting: waiting && { id: waiting.id, question: waiting.answer.question }, hidden, branch, card, quote, height, draft, following, view: renderer.view }
    try {
      sessionStorage.setItem(storage(), JSON.stringify(place))
    } catch {} // Private mode, or full: a reload starts afresh.
  }

  const restore = async (): Promise<boolean> => {
    let place: Place | null = null
    try {
      place = JSON.parse(sessionStorage.getItem(storage()) ?? 'null') as Place | null
    } catch {}
    if (!place) return false
    ;({ id, answer, hidden, branch, card, quote, height, draft, following } = place)
    waiting = place.waiting && { id: place.waiting.id, answer: newAnswer(place.waiting.question) }
    if (column) height = height === 'full' ? 'medium' : height
    renderer.setCovered(0, innerHeight)
    renderer.view = place.view
    await show(false)
    resume()
    return true
  }

  /** The stream went away with the page. */
  const resume = () => {
    if (waiting) void recover(waiting.id, waiting.answer.question)
    else if (answer && id && isBusy(answer)) void recover(id, answer.question)
  }

  const begin = (node: HTMLElement, signal: AbortSignal) => {
    const { books, first } = handle.props
    const wide = matchMedia(WIDE)
    column = wide.matches
    renderer = new PageRenderer(node.querySelector<HTMLElement>('[data-scroller]')!, books, signal)
    renderer.onError = (message) => {
      console.warn(message)
      status = t('Couldn’t draw this rulebook in full detail.')
      void handle.update()
    }
    renderer.onUserMove = () => (following = false)
    renderer.onPage = (p) => {
      page = p
      void handle.update()
    }
    renderer.onDoubleTap = () => {
      if (!currentQuote()) return
      // After moving the page by hand: back to the quote. Otherwise: quote or whole width.
      close = following ? !close : true
      following = true
      follow(true)
    }
    sheet = new Sheet(node.querySelector<HTMLElement>('[data-sheet]')!, () => part('dock'), setHeight, signal)
    const returning = Layers.saved(history) !== undefined
    layers = new Layers(history, (layer) => {
      if (layer === 0) return waiting ? stopAnswer() : closeAnswer()
      hidden = false
      setHeight(layer === 2 ? 'full' : height === 'full' ? 'medium' : height)
    })
    addEventListener('popstate', () => layers.popped(), { signal })
    watchKeyboard((h) => sheet.setKeyboard(h), signal)
    wide.addEventListener('change', () => {
      column = wide.matches
      if (column && height === 'full') height = 'medium'
      void show(false)
    }, { signal })
    // Beside a narrow rulebook on a big screen, the wheel still scrolls it.
    node.addEventListener('wheel', (e) => {
      if (e.target === node && !e.ctrlKey) part('scroller').scrollBy(e.deltaX, e.deltaY)
    }, { passive: true, signal })
    const resize = new ResizeObserver(() => void show(false))
    addEventListener('pagehide', () => {
      stream?.abort()
      stream = null
      save()
    }, { signal })
    // Back to a page the browser had kept as it was.
    addEventListener('pageshow', (e) => e.persisted && resume(), { signal })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) save()
      if (!night) return
      // The browser takes the lock back with the page.
      if (document.hidden) night.quiet()
      else void wake()
    }, { signal })
    addEventListener('keydown', onKey, { signal })
    addEventListener('keyup', (e) => night && nightKey(e), { signal })
    signal.addEventListener('abort', () => night?.quiet())
    void (async () => {
      if (!(returning && (await restore()))) {
        await show(false)
        if (first) await open(first)
        const question = handle.props.ask
        if (question) {
          // Gone from the address first: a reload, or a copy of it, must not ask again.
          history.replaceState(history.state, '', handle.props.href)
          void ask(question)
        }
      }
      if (handle.props.night) await openNight()
      resize.observe(node.querySelector('[data-scroller]')!)
      signal.addEventListener('abort', () => resize.disconnect())
    })()
  }

  const onKey = (e: KeyboardEvent) => {
    if (night) return nightKey(e)
    if (e.altKey || e.ctrlKey || e.metaKey || root().querySelector('dialog[open]')) return
    if (e.target instanceof HTMLTextAreaElement) return void (e.key === 'Escape' && e.target.blur())
    if (e.key === '/') {
      e.preventDefault()
      return root().querySelector('textarea')?.focus()
    }
    if (!shownAnswer()) return
    const by = { ArrowRight: 1, ArrowLeft: -1, ...(column ? { ArrowDown: 1, ArrowUp: -1 } : {}) }[e.key]
    if (by) {
      e.preventDefault()
      goTo(card + by)
    } else if (e.key === 'Escape') {
      if (height === 'full') setHeight('medium')
      else closeAnswer()
    }
  }

  return () => {
    const { books, title, back, logo, account, listTitle, resume, problem } = handle.props
    const shown = shownAnswer()
    const step = steps()[card]
    const q = currentQuote()
    const count = step?.quotes.length ?? 0
    const notes = { missing: t('Line not found · here’s the whole page'), partial: t('Part of the passage highlighted'), figure: t('See the figure on this page') }
    const note = status || (q?.note ? notes[q.note] : problem)
    const pages = books.flatMap((b) => b.sizes.map((size, i) => ({ size, picture: `${b.pictures}/${i + 1}` })))
    const current = shown ? id : null
    return (
      <div data-viewer data-answer={shown ? '' : undefined} data-in-night={night ? '' : undefined} mix={ref((node, signal) => begin(node as HTMLElement, signal))}>
        <header class="bar">
          <a class="back" href={back} data-rmx-document>
            <Icon name="back" />
            <img src={logo} alt="" width="40" height="40" />
            <span>{title}</span>
          </a>
          <span data-tools>
            <span data-page-number>{books.length > 1 ? label(page) : t('p.%@ of %@', page, pages.length)}</span>
            <button type="button" data-zoom aria-label={t('Zoom out')} mix={on('click', () => renderer.zoomBy(1 / 1.3))}>
              <Icon name="minus" />
            </button>
            <button type="button" data-zoom aria-label={t('Zoom in')} mix={on('click', () => renderer.zoomBy(1.3))}>
              <Icon name="plus" />
            </button>
            {!resume && (
              <button type="button" data-open-night aria-label={t('Game Night')} title={t('Game Night')} mix={on('click', () => void openNight())}>
                <Icon name="mic" />
              </button>
            )}
            <button type="button" data-questions aria-label={listTitle} mix={on('click', () => root().querySelector('dialog')!.showModal())}>
              <Icon name="list" />
            </button>
            <a class="me" href={account.href} aria-label={t('Settings')} title={account.email} data-rmx-document>
              {account.email[0]!.toUpperCase()}
            </a>
          </span>
        </header>
        <div data-scroller tabIndex={0} role="region" aria-label={t('Rulebook')}>
          <div data-content>
            {pages.map(({ size, picture }, i) => (
              // The first page starts on the small cover the list of games has already loaded.
              // Gaps are a share of the width, so a zoom scales the whole column evenly.
              <div key={i} data-page={i + 1} role="img" aria-label={label(i + 1)} style={{ aspectRatio: `${size.w} / ${size.h}`, backgroundImage: i === 0 ? `url(${books[0]!.pictures}/0)` : undefined }}>
                <img src={picture} alt="" decoding="async" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} />
                <div data-canvases />
                {q?.page === i + 1 && q.rects.length > 0 && <Spotlight size={size} rects={q.rects} />}
              </div>
            ))}
          </div>
        </div>
        <div data-float>
          {note && <span data-note>{note}</span>}
          {count > 1 && (
            <button
              type="button"
              data-pager
              mix={on('click', () => {
                quote = (quote + 1) % count
                following = close = true
                void show()
              })}
            >
              {t('Quote %@ of %@', quote + 1, count)}
              <Icon name="next" />
            </button>
          )}
          {answer && hidden && !waiting && (
            <button
              type="button"
              data-reopen
              mix={on('click', () => {
                hidden = false
                following = close = true
                void show()
              })}
            >
              {t('Show Answer')}
            </button>
          )}
        </div>
        <aside data-aside inert={!!shown}>
          <h2>{listTitle}</h2>
          <QuestionList asked={asked} current={current} t={t} open={(i) => void open(i)} />
        </aside>
        <AnswerSheet answer={shown} branch={branch} card={card} height={height} column={column} rating={asked.find((a) => a.id === id)?.rating} label={label} game={handle.props.back} t={t} actions={answerActions} />
        <AskBar
          draft={draft}
          photos={draftPhotos.map((p) => p.id)}
          waiting={waiting?.answer.question ?? null}
          busy={!!answer && isBusy(answer)}
          followUp={!!shown || asked.length > 0}
          error={error}
          resume={resume}
          t={t}
          actions={askActions}
        />
        <dialog data-list-dialog closedby="any" aria-label={listTitle}>
          <h2>{listTitle}</h2>
          <QuestionList asked={asked} current={current} t={t} open={(i) => void open(i)} />
          <button type="button" class="button quiet wide" mix={on('click', () => root().querySelector('dialog')!.close())}>
            {t('Close')}
          </button>
        </dialog>
        <dialog data-photo-dialog closedby="any" aria-label={t('Your photo')}>
          <div>
            {shown?.photos.map((p) => (
              <img key={p} src={photoSource(p)} alt={t('Your photo')} />
            ))}
          </div>
          <button type="button" aria-label={t('Close')} mix={on('click', () => root().querySelector<HTMLDialogElement>('[data-photo-dialog]')!.close())}>
            <Icon name="close" />
          </button>
        </dialog>
        <p data-announce aria-live="polite">
          {night ? '' : shown?.verdict} {!night && step?.ready ? t('Step %@ of %@', card + 1, steps().length) : ''}
        </p>
        {night && (
          <NightScreen
            content={night.content}
            title={title}
            back={back}
            logo={logo}
            cover={`${books[0]!.pictures}/0`}
            asked={(waiting?.answer ?? answer)?.photos ?? []}
            photos={draftPhotos.map((p) => p.id)}
            level={() => night?.level ?? 0}
            t={t}
            actions={nightActions}
          />
        )}
      </div>
    )
  }
})
