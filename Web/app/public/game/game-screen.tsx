import { clientEntry, on, ref, type Handle } from 'remix/component'

import { AskBar, type AskBarActions } from '../ask/ask-bar.tsx'
import { Asking } from '../ask/asking.ts'
import { AskStage } from '../ask/ask-stage.tsx'
import { Conversation } from '../ask/conversation.ts'
import { Microphone, willAskForMicrophone } from '../ask/microphone.ts'
import { MOST, type Photo, readPhoto } from '../ask/photo.ts'
import { type Reading, ReadingWatch } from '../ask/reading.ts'
import { ruleLink } from '../ask/rule-link.ts'
import { GameServer, Refused, type Shown } from '../ask/server.ts'
import { Speaker } from '../ask/speaker.ts'
import { Icon } from '../icon.tsx'
import { type AnswerActions, AnswerSheet } from '../viewer/answer-sheet.tsx'
import { isBusy, type StreamEvent } from '../viewer/answer-state.ts'
import { type Book, pageLabel } from '../viewer/book.ts'
import { Float } from '../viewer/float.tsx'
import { watchKeyboard } from '../viewer/keyboard.ts'
import { Layers } from '../viewer/layers.ts'
import { PhotoDialog } from '../viewer/photo-dialog.tsx'
import { Reader } from '../viewer/reader.ts'
import { Rulebook } from '../viewer/rulebook.tsx'
import { ShortPanel } from '../viewer/short-panel.tsx'
import { type Language, words } from '../words.ts'
import { type Account, GameBar } from './game-bar.tsx'
import { isUnderWay, keepPlace, keptPlace, type Place } from './place.ts'

type Props = {
  language: Language
  title: string
  /** The add-ons in play; '' for a game without any. */
  detail: string
  meeple: string
  cover: string
  account: Account
  /** The game's address; its questions and answers are under it. */
  href: string
  home: string
  questions: string
  settings: string
  stopHref: string
  sayHref: string
  /** In play: what the rulebook opens on before anything is asked. */
  books: Book[]
  first: Shown | null
  /** What is left to read of the books in play. */
  reading: Reading | null
  /** A question to ask as the page opens, once. */
  ask: string | null
  toTry: string[]
  /** Something the reader should know about the books. */
  problem: string
}

/** A game: the Ask screen, and the rulebook behind it. Owns what's shown; the asking is `Asking`'s, the answers
 *  `Conversation`'s, and the rulebook `Reader`'s. */
export const GameScreen = clientEntry(import.meta.url, function GameScreen(handle: Handle<Props>) {
  const { language, href, stopHref, sayHref, first } = handle.props
  const t = words(language)
  let screen: 'ask' | 'rulebook' = 'ask'
  let draft = ''
  /** Wait in the ask bar for their question. */
  let photos: Photo[] = []
  let problem = ''
  let status = ''
  let layers: Layers
  let root: HTMLElement
  let onScreen = first?.id
  let awake: WakeLockSentinel | null = null

  const render = () => void handle.update()
  const server = new GameServer(href, stopHref)
  const conversation = new Conversation(first, server, t, changed, (unanswered) => {
    if (!photos.length) photos = unanswered
  })
  const reading = new ReadingWatch(handle.props.reading, server, render)
  const reader = new Reader(() => conversation.shown?.answer ?? null, show, render)
  const asking = new Asking(
    {
      now: () => ({ question: conversation.waiting?.question ?? conversation.shown?.answer.question ?? '', answer: conversation.shown?.answer ?? null, waiting: !!conversation.waiting, error: conversation.error }),
      ask(question, aloud) {
        const asked = photos
        photos = []
        // The address of one answer, or of a question to ask, isn't this page's any more.
        if (location.search) history.replaceState(history.state, '', href)
        void conversation.ask(question, asked, aloud)
      },
      stop: () => conversation.stop(),
      giveBack: (question) => (draft ||= question),
      hear: (recording, signal) =>
        server.hear(recording, signal).catch((e: unknown) => {
          throw e instanceof Refused || signal.aborted ? e : new Error(t('I didn’t get that. Check your connection and ask again.'))
        }),
    },
    new Microphone(),
    new Speaker(sayHref, language, render),
    t,
    render,
    reading,
  )

  /** Renders, then puts the sheet, the cards and the rulebook where the state says. */
  async function show(animated = true): Promise<void> {
    updateLayers()
    await handle.update()
    reader.place(screen === 'rulebook', animated)
    asking.news()
    save()
  }

  /** The conversation moved on. In between its turns the text fills in, and nothing is measured or moved. */
  async function changed(event?: StreamEvent): Promise<void> {
    const { shown } = conversation
    if (shown?.id !== onScreen) {
      onScreen = shown?.id
      reader.reset()
    }
    if (!event || event.type === 'first_token' || reader.isMovedBy(event)) return show()
    await handle.update()
    reader.markLongCards()
    asking.news()
    save()
  }

  /** One Back each: the Ask screen, the rulebook, the full sheet. Straight from the tap: Safari's Back skips entries a
   *  page adds by itself later on. */
  const updateLayers = () => layers.set(screen === 'ask' ? 0 : reader.isFull ? 2 : 1)

  // Between the two screens

  const toAsk = () => {
    screen = 'ask'
    void show(false)
  }

  /** The pages of the answer on screen, else of the books in play. */
  const books = (): Book[] => (conversation.shown?.books.length ? conversation.shown.books : handle.props.books)

  const toRulebook = () => {
    screen = 'rulebook'
    reader.books = books()
    reader.panel = 'none'
    void show(false)
  }

  const seeTheRule = () => {
    asking.quiet()
    const moves = screen === 'rulebook'
    screen = 'rulebook'
    reader.open(books())
    void show(moves)
  }

  /** The next short answer comes where they are: on the rulebook, above the bar. */
  const makeRoom = () => {
    status = ''
    if (screen === 'ask' || reader.panel === 'short') return
    reader.panel = 'short'
    reader.height = 'medium'
    void show()
  }

  const showPhotos = () => root.querySelector<HTMLDialogElement>('[data-photo-dialog]')!.showModal()

  // The ask bar

  const barActions: AskBarActions = {
    press() {
      makeRoom()
      asking.press()
      void wake()
    },
    release: () => asking.release(),
    cancelPress: () => asking.cancelPress(),
    type(text) {
      draft = text
      problem = ''
      void handle.update().then(save)
    },
    send(text) {
      if (!text.trim()) return
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      draft = ''
      makeRoom()
      asking.type(text)
    },
    async add(files) {
      problem = ''
      for (const file of files.slice(0, MOST - photos.length)) {
        try {
          const photo = await readPhoto(file)
          if (!photos.some((p) => p.id === photo.id)) photos = [...photos, photo].slice(0, MOST)
        } catch (e) {
          console.info(e)
          problem = t('Couldn’t read this photo. Try another one.')
        }
      }
      void show()
    },
    remove(photo) {
      photos = photos.filter((p) => p.id !== photo)
      void show()
    },
  }

  const bubbleActions = {
    see: seeTheRule,
    voice: () => asking.toggleVoice(),
    stop: () => asking.takeBack(),
    retry: () => asking.retry(),
    photos: showPhotos,
    send: (question: string) => asking.type(question),
  }

  /** The photos of the question the bubble shows. */
  const askedPhotos = (question: string): string[] => {
    const { waiting, shown } = conversation
    const about = waiting ?? (shown && { question: shown.answer.question, photos: shown.answer.photos })
    return about && about.question === question ? about.photos : []
  }

  // The answer

  const answerActions: AnswerActions = {
    step: (i) => void reader.goTo(i),
    more: (i) => void reader.more(i),
    branch: (i) => reader.toBranch(i),
    height: (by) => reader.raise(by),
    stop: () => conversation.stop(),
    close: () => reader.hide(),
    photos: showPhotos,
    shelf: (node, signal) => reader.cards(node, signal),
  }

  // The screen stays on while people ask out loud: the phone is on the table.

  const wake = async () => {
    if (awake && !awake.released) return
    try {
      awake = await navigator.wakeLock.request('screen')
    } catch (e) {
      console.info(e) // A low battery, or an older browser: the screen goes off by itself.
    }
  }

  // Keys

  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || root.querySelector('dialog[open]')) return
    if (e.key === ' ') return talkKey(e)
    if (e.type === 'keyup') return
    if (e.target instanceof HTMLTextAreaElement) return void (e.key === 'Escape' && e.target.blur())
    if (e.key === '/') {
      e.preventDefault()
      root.querySelector('textarea')?.focus()
    } else if (screen === 'rulebook') {
      if (reader.key(e.key)) e.preventDefault()
      else if (e.key === 'Escape') toAsk()
    }
  }

  /** The space bar is the microphone's button, unless something else has the focus. */
  const talkKey = (e: KeyboardEvent) => {
    const focused = e.target instanceof Element ? e.target.closest('button, a, input, textarea, [data-scroller]') : null
    if (draft.trim() || (focused && !focused.matches('[data-mic]'))) return
    e.preventDefault()
    if (e.type === 'keyup') asking.release()
    else if (!e.repeat) barActions.press()
  }

  // A reload comes back here

  const here = () => location.pathname + location.search
  const save = () => keepPlace(here(), { conversation: conversation.kept, reader: reader.kept, draft })

  const restore = (place: Place, layer: number) => {
    conversation.restore(place.conversation)
    onScreen = conversation.shown?.id
    draft = place.draft
    if (layer > 0 && place.reader.books) {
      reader.restore(place.reader)
      screen = 'rulebook'
    }
    conversation.resume()
    asking.resume()
  }

  const begin = (node: HTMLElement, signal: AbortSignal) => {
    root = node
    reader.begin(node, signal)
    const layer = Layers.saved(history)
    layers = new Layers(history, (to) => {
      if (to === 0) return toAsk()
      screen = 'rulebook'
      reader.books ??= books()
      reader.height = to === 2 ? 'full' : 'medium'
      void show()
    })
    addEventListener('popstate', () => layers.popped(), { signal })
    watchKeyboard((h) => reader.keyboard(h), signal)
    addEventListener('keydown', onKey, { signal })
    addEventListener('keyup', onKey, { signal })
    addEventListener('pagehide', () => {
      conversation.leave()
      asking.quiet()
      save()
    }, { signal })
    // Back to a page the browser had kept as it was: the books may have changed in between.
    addEventListener('pageshow', (e) => e.persisted && location.reload(), { signal })
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return void (awake && wake())
      asking.quiet()
      save()
    }, { signal })
    signal.addEventListener('abort', () => {
      asking.leave()
      reading.stop()
      void awake?.release()
    })
    void willAskForMicrophone().then((will) => (asking.willAskForMic = will))

    const { ask } = handle.props
    const place = ask ? null : keptPlace(here())
    if (place && (layer !== undefined || isUnderWay(place))) restore(place, layer ?? 0)
    void show(false)
    reading.start()
    asking.begin()
    if (ask && reading.now) draft = ask
    else if (ask) asking.type(ask)
  }

  return () => {
    const { title, detail, meeple, cover, account, home, questions, settings, toTry } = handle.props
    const { shown } = conversation
    const { content } = asking
    const over = screen === 'rulebook'
    const answer = over ? reader.answer : null
    const short = over && !answer && (reader.panel === 'short' || reader.column)
    const see = shown ? ruleLink(shown.answer, shown.books, t) : ''
    const asked = askedPhotos(content.question)
    const pages = reader.books ?? []
    const { steps, card } = reader
    return (
      <div
        data-viewer
        data-screen={screen}
        data-theme={over ? undefined : 'dark'}
        data-answer={answer ? '' : undefined}
        data-short={short ? '' : undefined}
        style={{ '--cover': `url("${cover}")` }}
        mix={ref((node, signal) => begin(node as HTMLElement, signal))}
      >
        <GameBar title={title} detail={detail} back={over ? { label: t('Back to the question'), to: toAsk } : { label: t('My Games'), to: home }} account={account} t={t}>
          {over && (
            <span data-view-tools>
              <span data-page-number>{pages.length > 1 ? pageLabel(pages, reader.page) : t('p.%@ of %@', reader.page, pages[0]?.sizes.length ?? 0)}</span>
              <button type="button" class="tool" aria-label={t('Zoom out')} mix={on('click', () => reader.zoomBy(1 / 1.3))}>
                <Icon name="minus" />
              </button>
              <button type="button" class="tool" aria-label={t('Zoom in')} mix={on('click', () => reader.zoomBy(1.3))}>
                <Icon name="plus" />
              </button>
            </span>
          )}
          <button type="button" class="tool" data-open-rulebook aria-label={t('Rulebook')} title={t('Rulebook')} aria-pressed={over} mix={on('click', () => (over ? toAsk() : toRulebook()))}>
            <Icon name="book" />
          </button>
          <a class="tool" href={questions} aria-label={t('Your Questions')} title={t('Your Questions')} data-rmx-document>
            <Icon name="past" />
          </a>
          <a class="tool" href={settings} aria-label={t('Game Settings')} title={t('Game Settings')} data-rmx-document>
            <Icon name="sliders" />
          </a>
        </GameBar>
        {reader.books && <Rulebook key={reader.books.map((b) => b.id).join()} books={reader.books} quote={reader.currentQuote} t={t} mount={reader.mount} />}
        {over && <Float reader={reader} note={status || (reader.failed ? t('Couldn’t draw this rulebook in full detail.') : handle.props.problem)} reopen={!!shown && reader.panel === 'none' && !reader.column} t={t} open={seeTheRule} />}
        {!over && <AskStage content={content} photos={asked} see={see} meeple={meeple} toTry={reading.now ? [] : toTry} t={t} actions={bubbleActions} />}
        <AnswerSheet
          answer={answer}
          branch={reader.branch}
          card={card}
          height={reader.height}
          column={reader.column}
          label={(p) => pageLabel(pages, p)}
          meeple={meeple}
          settings={settings}
          t={t}
          actions={answerActions}
        />
        <div data-dock>
          {short && <ShortPanel content={content} photos={asked} see={see} meeple={meeple} t={t} actions={{ ...bubbleActions, close: () => reader.hide() }} />}
          <AskBar state={content.state} waits={!!reading.now} draft={draft} photos={photos.map((p) => p.id)} problem={problem} level={() => asking.level} t={t} actions={barActions} />
        </div>
        <PhotoDialog photos={asked} t={t} />
        <p data-announce aria-live="polite">
          {answer?.verdict} {answer && !isBusy(answer) && steps[card]?.ready ? t('Step %@ of %@', card + 1, steps.length) : ''}
        </p>
      </div>
    )
  }
})
