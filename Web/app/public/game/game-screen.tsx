import { clientEntry, on, ref, type Handle } from 'remix/component'

import { AskBar } from '../ask/ask-bar.tsx'
import { Asking, isReading } from '../ask/asking.ts'
import { AskStage } from '../ask/ask-stage.tsx'
import { Conversation } from '../ask/conversation.ts'
import { Microphone, willAskForMicrophone } from '../ask/microphone.ts'
import { MOST, type Photo, readPhoto } from '../ask/photo.ts'
import { ReadingNote } from '../ask/reading-note.tsx'
import { type Reading, ReadingWatch } from '../ask/reading.ts'
import { GameServer, Refused, type Shown } from '../ask/server.ts'
import { Speaker } from '../ask/speaker.ts'
import { TalkBar } from '../ask/talk-bar.tsx'
import { Icon } from '../icon.tsx'
import { type AnswerActions, AnswerSheet, type Turn } from '../viewer/answer-sheet.tsx'
import { isBusy, type StreamEvent } from '../viewer/answer-state.ts'
import { type Book, pageLabel } from '../viewer/book.ts'
import { Float } from '../viewer/float.tsx'
import { watchKeyboard } from '../viewer/keyboard.ts'
import { PhotoDialog } from '../viewer/photo-dialog.tsx'
import { Reader } from '../viewer/reader.ts'
import { Rulebook } from '../viewer/rulebook.tsx'
import { type Language, words } from '../words.ts'
import { type Account, GameBar } from './game-bar.tsx'
import { keepMode, type Mode } from './mode.ts'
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
  /** How it opens. */
  mode: Mode
  /** What is left to read of the books in play. */
  reading: Reading | null
  /** A question to ask as the page opens, once. */
  ask: string | null
  toTry: string[]
  /** Something the reader should know about the books. */
  problem: string
}

/** A game, asked about in one of two modes: Talk (the meeple, a microphone) or Rules (the rulebook, the written answer, a text
 *  field). The same conversation in both. Owns what's shown; the asking is `Asking`'s, the answers `Conversation`'s, and the
 *  rulebook `Reader`'s. */
export const GameScreen = clientEntry(import.meta.url, function GameScreen(handle: Handle<Props>) {
  const { language, href, stopHref, sayHref, first } = handle.props
  const t = words(language)
  let mode = handle.props.mode
  let draft = ''
  /** Wait in the bar for their question. */
  let photos: Photo[] = []
  let problem = ''
  let root: HTMLElement
  let onScreen = first?.id
  let awake: WakeLockSentinel | null = null

  const render = () => void handle.update()
  const server = new GameServer(href, stopHref)
  const conversation = new Conversation(first, server, t, changed, (unanswered) => {
    if (!photos.length) photos = unanswered
  })
  const reading = new ReadingWatch(handle.props.reading, server, () => (asking.state === 'reading' ? render() : void show()))
  const reader = new Reader(() => conversation.shown?.answer ?? null, () => !!turn(), show, render)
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

  asking.silence(mode === 'rules')

  /** What the sheet says instead of the answer on screen: the next one is on its way, or couldn't be had. */
  const turn = (): Turn | null => {
    const { content } = asking
    const { waiting, shown } = conversation
    const answer = shown?.answer
    const wordless = !!answer && isBusy(answer) && !answer.verdict && !answer.steps.some((s) => s.ready)
    const checks = asking.isAskingNext || !!waiting || wordless
    // Beside the rulebook the sheet is always there, so it says what the meeple would.
    if (!checks && !content.retry && !(reader.column && !answer)) return null
    return {
      question: content.question,
      photos: askedPhotos(content.question),
      text: checks ? asking.waitingLine || content.text : content.text,
      hint: checks ? '' : content.state === 'ready' ? conversation.error || t('Type your question below.') : content.hint,
      checks,
      reads: checks || isReading(content.state),
      retry: content.retry,
    }
  }

  /** Renders, then puts the sheet, the cards and the rulebook where the state says. */
  async function show(animated = true): Promise<void> {
    await handle.update()
    reader.place(mode === 'rules', animated)
    asking.news()
    save()
  }

  /** The conversation moved on. In between its turns the text fills in, and nothing is measured or moved. */
  async function changed(event?: StreamEvent): Promise<void> {
    const { shown } = conversation
    if (shown?.id !== onScreen) {
      onScreen = shown?.id
      reader.reset()
      if (mode === 'rules' && shown) reader.books = books()
    }
    if (!event || event.type === 'first_token' || reader.isMovedBy(event)) return show()
    await handle.update()
    reader.markLongCards()
    asking.news()
    save()
  }

  /** The pages of the answer on screen, else of the books in play. */
  const books = (): Book[] => (conversation.shown?.books.length ? conversation.shown.books : handle.props.books)

  const switchTo = (to: Mode) => {
    mode = to
    keepMode(to)
    problem = ''
    asking.silence(to === 'rules')
    if (to === 'rules') reader.read(books())
    void show(false)
  }

  const showPhotos = () => root.querySelector<HTMLDialogElement>('[data-photo-dialog]')!.showModal()

  // Under the meeple, or the rulebook

  const barActions = {
    press() {
      asking.press()
      void wake()
    },
    release: () => asking.release(),
    cancelPress: () => asking.cancelPress(),
    type(text: string) {
      draft = text
      problem = ''
      void handle.update().then(save)
    },
    send(text: string) {
      if (!text.trim()) return
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      draft = ''
      reader.wait()
      asking.type(text)
      void show()
    },
    async add(files: File[]) {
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
    remove(photo: string) {
      photos = photos.filter((p) => p.id !== photo)
      void show()
    },
  }

  const bubbleActions = {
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
    stop() {
      if (asking.state === 'checking') return asking.takeBack()
      const stopped = conversation.shown
      conversation.stop()
      // Nothing to keep of it: the words go back to the field.
      if (conversation.shown?.id !== stopped?.id) draft ||= stopped!.answer.question
      void show()
    },
    retry: () => asking.retry(),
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
    if (mode === 'talk') return void (e.key === ' ' && talkKey(e))
    if (e.type === 'keyup') return
    if (e.target instanceof HTMLTextAreaElement) return void (e.key === 'Escape' && e.target.blur())
    if (e.key === '/') {
      e.preventDefault()
      root.querySelector('textarea')?.focus()
    } else if (reader.key(e.key)) e.preventDefault()
  }

  /** The space bar is the microphone's button, unless something else has the focus. */
  const talkKey = (e: KeyboardEvent) => {
    const focused = e.target instanceof Element ? e.target.closest('button, a, input') : null
    if (focused && !focused.matches('[data-mic]')) return
    e.preventDefault()
    if (e.type === 'keyup') asking.release()
    else if (!e.repeat) barActions.press()
  }

  // A reload comes back here

  const here = () => location.pathname + location.search
  const save = () => keepPlace(here(), { mode, conversation: conversation.kept, reader: reader.kept, draft })

  const restore = (place: Place) => {
    conversation.restore(place.conversation)
    onScreen = conversation.shown?.id
    draft = place.draft
    mode = place.mode
    asking.silence(mode === 'rules')
    if (place.reader.books) reader.restore(place.reader)
    else if (mode === 'rules') reader.read(books())
    conversation.resume()
    asking.resume()
  }

  const begin = (node: HTMLElement, signal: AbortSignal) => {
    root = node
    reader.begin(node, signal)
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
    // This entry of the browser's history was here before: a reload, or Back to it.
    const again = (history.state as { game?: true } | null)?.game
    if (place && (again || isUnderWay(place))) restore(place)
    history.replaceState({ ...history.state, game: true }, '')
    void show(false)
    reading.start()
    asking.begin()
    if (ask && reading.now) draft = ask
    else if (ask) {
      reader.wait()
      asking.type(ask, false)
    }
  }

  // Drawn by the server too, with its book.
  if (mode === 'rules') reader.read(books())

  return () => {
    const { title, detail, meeple, cover, account, home, questions, settings, toTry } = handle.props
    const { shown } = conversation
    const { content } = asking
    const rules = mode === 'rules'
    const { steps, card } = reader
    const says = rules ? turn() : null
    const answer = rules ? reader.answer : null
    const asked = askedPhotos(content.question)
    const pages = reader.books ?? []
    const waits = !!reading.now
    const waiting = photos.map((p) => p.id)
    return (
      <div
        data-viewer
        data-mode={mode}
        data-theme={rules ? undefined : 'dark'}
        data-sheet-open={rules && reader.isOpen ? '' : undefined}
        style={{ '--cover': `url("${cover}")` }}
        mix={ref((node, signal) => begin(node as HTMLElement, signal))}
      >
        <GameBar title={title} detail={detail} back={{ label: t('My Games'), to: home }} account={account} t={t}>
          {rules && (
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
          <button type="button" class="tool" data-switch data-theme="light" aria-label={rules ? t('Talk') : t('Rulebook')} title={rules ? t('Talk') : t('Rulebook')} mix={on('click', () => switchTo(rules ? 'talk' : 'rules'))}>
            <Icon name={rules ? 'mic' : 'book'} />
          </button>
          <a class="tool" href={questions} aria-label={t('Your Questions')} title={t('Your Questions')} data-rmx-document>
            <Icon name="past" />
          </a>
          <a class="tool" href={settings} aria-label={t('Game Settings')} title={t('Game Settings')} data-rmx-document>
            <Icon name="sliders" />
          </a>
        </GameBar>
        {reader.books && <Rulebook key={reader.books.map((b) => b.id).join()} books={reader.books} quote={reader.currentQuote} t={t} mount={reader.mount} />}
        {rules && (
          <Float
            reader={reader}
            note={(!says && conversation.error) || (reader.failed ? t('Couldn’t draw this rulebook in full detail.') : handle.props.problem)}
            reopen={(!!shown || !!says) && !reader.isOpen}
            t={t}
            open={() => {
              reader.read(books())
              void show()
            }}
          />
        )}
        {!rules && <AskStage content={content} photos={asked} meeple={meeple} toTry={waits ? [] : toTry} t={t} actions={bubbleActions} />}
        <AnswerSheet
          turn={says}
          answer={answer}
          branch={reader.branch}
          card={reader.card}
          height={reader.height}
          column={reader.column}
          label={(p) => pageLabel(pages, p)}
          meeple={meeple}
          settings={settings}
          t={t}
          actions={answerActions}
        />
        <div data-dock>
          {problem && (
            <p data-message role="alert">
              {problem}
            </p>
          )}
          {rules && content.state === 'reading' && !says && <ReadingNote meeple={meeple} line={content.text} hint={content.hint} />}
          {rules ? (
            <AskBar key="text" waits={waits} draft={draft} photos={waiting} t={t} actions={barActions} />
          ) : (
            <TalkBar key="talk" state={content.state} waits={waits} photos={waiting} level={() => asking.level} t={t} actions={barActions} />
          )}
        </div>
        {/* The meeple comes and goes: its picture is at hand from the start. */}
        <img src={meeple} alt="" hidden />
        <PhotoDialog photos={asked} t={t} />
        <p data-announce aria-live="polite">
          {says?.text ?? answer?.verdict} {answer && !isBusy(answer) && steps[card]?.ready ? t('Step %@ of %@', card + 1, steps.length) : ''}
        </p>
      </div>
    )
  }
})
