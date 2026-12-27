import { clientEntry, on, ref, type Handle } from 'remix/component'

import { type Answer, apply, cards, isBusy, newAnswer, stop } from './answer-state.ts'
import { type AnswerActions, AnswerSheet } from './answer-sheet.tsx'
import { type AskActions, AskBar } from './ask-bar.tsx'
import type { Book, Quote } from './book.ts'
import { watchKeyboard } from './keyboard.ts'
import { Layers } from './layers.ts'
import { PageRenderer, type View } from './page-renderer.ts'
import { type Height, next } from './sheet-heights.ts'
import { Sheet } from './sheet.ts'
import { Shelf } from './shelf.ts'
import { Spotlight } from './spotlight.tsx'
import { streamAnswer } from './stream.ts'
import { Voice, browserListener } from './voice.ts'

/** Room over the page for the bar at the top. */
const TOP_BAR = 56
const WIDE = '(min-width: 640px) and (orientation: landscape)'

/** What a reload brings back. */
type Place = {
  answer: Answer | null
  hidden: boolean
  branch: number | null
  card: number
  quote: number
  height: Height
  draft: string
  asked: number
  following: boolean
  view: View
}

/** A rulebook and the answer over it, or beside it on a wide screen. Owns what's shown; `Sheet`, `Shelf` and `PageRenderer` move things. */
export const RulebookViewer = clientEntry(import.meta.url, function RulebookViewer(handle: Handle<{ book: Book; fileHref: string; pagesHref: string; askHref: string }>) {
  let answer: Answer | null = null
  /** Asked, and no word of the answer yet: the previous answer stays until then. */
  let waiting: Answer | null = null
  let stream: AbortController | null = null
  let hidden = false
  let branch: number | null = null
  let card = 0
  let quote = 0
  let height: Height = 'medium'
  let draft = ''
  /** The field's text before dictation started. */
  let typed = ''
  let asked = 0
  let error = ''
  let status = ''
  let column = false
  /** The rulebook follows the answer, until the reader moves it. */
  let following = true
  /** Double-tap: the quote up close, or its page at full width. */
  let close = true

  let renderer: PageRenderer
  let sheet: Sheet
  let shelf: Shelf | null = null
  let layers: Layers
  let voice: Voice | null = null

  const shownAnswer = () => (hidden ? null : answer)
  const steps = () => (answer ? cards(answer, branch) : [])
  const currentQuote = (): Quote | undefined => (shownAnswer() ? steps()[card]?.quotes[quote] : undefined)

  /** Renders, then puts the sheet, the shelf and the rulebook where the state says. */
  const show = async (animated = true) => {
    updateLayers()
    await handle.update()
    sheet.place(shownAnswer() ? height : null, column, animated)
    shelf?.show(card, animated)
    markLongCards()
    follow(animated)
    save()
  }

  /** Straight from the tap or the release: Safari's Back skips entries a page adds by itself later on. */
  const updateLayers = () => {
    const asking = waiting || voice?.mode === 'finishing'
    layers.set(shownAnswer() ? (height === 'full' && !column ? 2 : 1) : asking ? 1 : 0)
  }

  const follow = (animated: boolean) => {
    const q = currentQuote()
    // The full sheet leaves nothing of the page to centre a quote in: it waits for the sheet to come down.
    if (shownAnswer() && height === 'full' && !column) return
    renderer.setCovered(TOP_BAR, shownAnswer() ? (column ? 0 : sheet.heights[height]) : dock().offsetHeight)
    if (!q || !following) return
    if (close) renderer.reveal(q.page, q.rects, animated)
    else renderer.showPage(q.page, q.rects)
  }

  const root = () => document.querySelector<HTMLElement>('[data-viewer]')!
  const dock = () => root().querySelector<HTMLElement>('[data-dock]')!
  const markLongCards = () => {
    for (const c of root().querySelectorAll<HTMLElement>('[data-card]')) {
      const text = c.querySelector('p')
      c.toggleAttribute('data-long', !!text && text.scrollHeight > text.clientHeight + 1)
    }
  }

  /** `?pace=0.2` for faster scripted answers. */
  const pace = () => Number(new URLSearchParams(location.search).get('pace') ?? 1)

  // The answer

  const ask = async (question: string, instant = false) => {
    const text = question.trim()
    if (!text || waiting || (answer && isBusy(answer) && !instant)) return
    voice?.stop()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const abort = new AbortController()
    stream = abort
    const n = asked
    waiting = newAnswer(text)
    draft = error = ''
    void show()
    try {
      for await (const event of streamAnswer(handle.props.askHref, { question: text, asked: n, pace: instant ? 0 : pace() }, abort.signal)) {
        if (abort.signal.aborted) return
        if (event.type === 'first_token') {
          answer = waiting
          waiting = null
          if (!instant) {
            asked = n + 1
            hidden = false
            branch = null
            card = quote = 0
            height = 'medium'
            following = close = true
          }
        }
        if (!answer) continue
        answer = apply(answer, event)
        const moves = event.type === 'first_token' || event.type === 'completed'
        const cited = event.type === 'highlight' && event.target.kind === 'step' && event.target.step === card && event.target.index === quote
        // In between, the text fills in and nothing is measured or moved.
        if (moves || cited) await show()
        else {
          await handle.update()
          markLongCards()
          save()
        }
      }
    } catch (e) {
      // Leaving or reloading the page also breaks the stream: that's not a failure to show, or to save.
      await new Promise((resolve) => setTimeout(resolve, 300))
      if (abort.signal.aborted) return
      console.error(e)
      if (waiting) draft = text
      waiting = null
      if (answer && isBusy(answer)) answer = stop(answer)
      error = 'The answer didn’t arrive. Check the connection and try again.'
      void show()
    } finally {
      if (stream === abort) stream = null
    }
  }

  const stopAnswer = () => {
    stream?.abort()
    stream = null
    if (waiting) {
      draft = waiting.question
      waiting = null
    } else if (answer && isBusy(answer)) {
      const { question } = answer
      answer = stop(answer)
      if (answer) card = Math.min(card, answer.steps.length - 1)
      else draft = question
    }
    void show()
  }

  const goTo = (index: number, to: Height = height) => {
    const count = steps().length
    if (!count) return
    card = Math.min(count - 1, Math.max(0, index))
    quote = 0
    height = to
    following = close = true
    void show()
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
    stop: stopAnswer,
    close: closeAnswer,
    shelf(node, signal) {
      shelf = new Shelf(node, (i) => i !== card && goTo(i), signal)
    },
  }

  const askActions: AskActions = {
    type(text) {
      draft = text
      error = ''
      // Correcting the text ends dictation, or its next words would undo the correction.
      voice?.stop()
      void handle.update().then(save)
    },
    send: (text) => void ask(text),
    try: (question) => void ask(question),
    stop: stopAnswer,
  }

  // A reload comes back here

  const storage = () => `place:${handle.props.book.id}`
  const save = () => {
    if (!renderer) return
    const place: Place = { answer, hidden, branch, card, quote, height, draft: waiting?.question ?? draft, asked, following, view: renderer.view }
    try {
      sessionStorage.setItem(storage(), JSON.stringify(place))
    } catch {} // Private mode, or full: a reload starts afresh.
  }

  const restore = async () => {
    let place: Place | null = null
    try {
      place = JSON.parse(sessionStorage.getItem(storage()) ?? 'null') as Place | null
    } catch {}
    if (!place) return show(false)
    ;({ answer, hidden, branch, card, quote, height, draft, asked, following } = place)
    if (column) height = height === 'full' ? 'medium' : height
    renderer.setCovered(TOP_BAR, innerHeight)
    renderer.view = place.view
    await show(false)
    await resume()
  }

  /** The stream went away with the page: the same answer again, all at once. */
  const resume = async () => {
    if (!answer || !isBusy(answer)) return
    asked--
    await ask(answer.question, true)
    asked++
  }

  const start = (node: HTMLElement, signal: AbortSignal) => {
    const { book, fileHref } = handle.props
    const wide = matchMedia(WIDE)
    column = wide.matches
    renderer = new PageRenderer(node.querySelector<HTMLElement>('[data-scroller]')!, book.sizes, fileHref, signal)
    renderer.onError = (message) => {
      status = message
      void handle.update()
    }
    renderer.onUserMove = () => (following = false)
    renderer.onDoubleTap = () => {
      if (!currentQuote()) return
      // After moving the page by hand: back to the quote. Otherwise: quote or whole width.
      close = following ? !close : true
      following = true
      follow(true)
    }
    sheet = new Sheet(node.querySelector<HTMLElement>('[data-sheet]')!, dock(), setHeight, signal)
    const returning = Layers.saved(history) !== undefined
    layers = new Layers(history, (layer) => {
      if (layer === 0) return waiting ? stopAnswer() : closeAnswer()
      hidden = false
      setHeight(layer === 2 ? 'full' : height === 'full' ? 'medium' : height)
    })
    addEventListener('popstate', () => layers.popped(), { signal })
    voice = new Voice(browserListener, {
      change() {
        if (voice!.mode === 'pressed') typed = draft
        updateLayers()
        void handle.update()
      },
      dictated: (text) => (draft = `${typed} ${text}`.trim()),
      send: (text) => void ask(text),
    })
    watchKeyboard((h) => sheet.setKeyboard(h), signal)
    wide.addEventListener('change', () => {
      column = wide.matches
      if (column && height === 'full') height = 'medium'
      void show(false)
    }, { signal })
    const resize = new ResizeObserver(() => void show(false))
    addEventListener('pagehide', () => {
      stream?.abort()
      stream = null
      save()
    }, { signal })
    // Back to a page the browser had kept as it was.
    addEventListener('pageshow', (e) => {
      if (!e.persisted) return
      if (waiting) stopAnswer()
      else void resume()
    }, { signal })
    document.addEventListener('visibilitychange', () => document.hidden && save(), { signal })
    addEventListener('keydown', onKey, { signal })
    void (returning ? restore() : show(false)).then(() => {
      resize.observe(node.querySelector('[data-scroller]')!)
      signal.addEventListener('abort', () => resize.disconnect())
    })
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.target instanceof HTMLTextAreaElement) return void (e.key === 'Escape' && e.target.blur())
    if (!shownAnswer()) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      goTo(card + (e.key === 'ArrowRight' ? 1 : -1))
    } else if (e.key === 'Escape') {
      if (height === 'full') setHeight('medium')
      else closeAnswer()
    }
  }

  return () => {
    const { book, pagesHref } = handle.props
    const shown = shownAnswer()
    const step = steps()[card]
    const q = currentQuote()
    const count = step?.quotes.length ?? 0
    const note = q?.note === 'missing' ? 'Passage not found · showing the whole page' : q?.note === 'partial' ? 'Part of the passage highlighted' : ''
    return (
      <div data-viewer data-answer={shown ? '' : undefined} mix={ref((node, signal) => start(node as HTMLElement, signal))}>
        <div data-scroller tabIndex={0} role="region" aria-label="Rulebook">
          <div data-content>
            {book.sizes.map((s, i) => (
              // Gaps are a share of the width, so a zoom scales the whole column evenly.
              <div key={i} data-page={i + 1} role="img" aria-label={`Page ${i + 1}`} style={{ aspectRatio: `${s.w} / ${s.h}` }}>
                <img src={`${pagesHref}${i + 1}`} alt="" decoding="async" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} />
                <div data-canvases />
                {q?.page === i + 1 && q.rects.length > 0 && <Spotlight size={s} rects={q.rects} />}
              </div>
            ))}
          </div>
        </div>
        <nav data-top>
          <a href="/" data-rmx-document>
            ‹ Books
          </a>
          {(status || note) && <span data-note>{status || note}</span>}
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
              Quote {quote + 1} of {count} ›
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
              Show answer
            </button>
          )}
        </nav>
        <AnswerSheet answer={shown} branch={branch} card={card} height={height} column={column} actions={answerActions} />
        <AskBar
          draft={draft}
          waiting={waiting?.question ?? null}
          busy={!!answer && isBusy(answer)}
          followUp={!!shown}
          suggestion={shown ? null : (book.questions[asked % book.questions.length] ?? null)}
          error={error}
          voice={voice}
          actions={askActions}
        />
        <p data-announce aria-live="polite">
          {shown?.verdict} {step?.ready ? `Step ${card + 1}: ${step.title}` : ''}
        </p>
      </div>
    )
  }
})
