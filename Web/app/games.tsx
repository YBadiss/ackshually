import { randomUUID } from 'node:crypto'
import path from 'node:path'

import { openLazyFile } from 'remix/fs'
import { redirect } from 'remix/response/redirect'
import { createFileResponse } from 'remix/response/file'

import { ApiError, apiError } from './api.ts'
import { changeGame, removedBook } from './change-game.ts'
import { type Book as InPlay, booksInPlay, conversation, type Game, type Library, nextLanguage, notInPlay, sameBooks, type Turn, withText } from './library.ts'
import { clockOf, type Ctx, emailOf, person } from './context.ts'
import { libraryOf, saveChanges } from './my-library.ts'
import { GamePage } from './pages/game.tsx'
import { GameSettingsPage } from './pages/game-settings.tsx'
import { HomePage } from './pages/home.tsx'
import { QuestionsPage } from './pages/questions.tsx'
import { CurrentPerson, type Person } from './person.ts'
import type { AskEvent, Question, Shown } from './public/ask/server.ts'
import { evidenceOf, fromSaved, quoteFrom } from './public/viewer/answer-state.ts'
import type { Book } from './public/viewer/book.ts'
import { words } from './public/words.ts'
import { routes } from './routes.ts'
import { suggestions } from './starter.ts'

// The pages of someone's games, and what the reader in the browser asks for.

type Params<K extends string> = { params: Record<K, string> }

const notFound = () => new Response('Not Found', { status: 404 })
const fresh = { headers: { 'cache-control': 'no-store' } }

export async function home(c: Ctx): Promise<Response> {
  const p = c.get(CurrentPerson)
  if (!p) return redirect(routes.signIn.index.href(), 303)
  const [library, email] = await Promise.all([libraryOf(p), emailOf(p)])
  const removed = library.anyGame(c.url.searchParams.get('removed') ?? '')
  return c.render(<HomePage library={library} clock={clockOf(c)} email={email} removed={removed?.deleted ? removed : undefined} />, fresh)
}

/** A game of theirs, and the books the next question is asked about. */
export async function find(c: Ctx & Params<'game'>): Promise<{ p: Person; library: Library; g: Game; language: string | null; books: InPlay[] } | null> {
  const p = person(c)
  const library = await libraryOf(p)
  const g = library.game(c.params.game)
  if (!g) return null
  const language = nextLanguage(g, clockOf(c).language)
  return { p, library, g, language, books: booksInPlay(g, language) }
}

/** The Ask screen, on the answer asked for, else the evening's last one, else fresh. */
export async function game(c: Ctx & Params<'game'>): Promise<Response> {
  const f = await find(c)
  if (!f) return redirect(routes.home.href(), 303)
  const { p, library, g, books } = f
  const clock = clockOf(c)
  const t = words(clock.language)
  void findLanguages(p, g).catch((e: unknown) => console.error(`Languages: ${String(e)}`))
  const q = c.url.searchParams
  const toTry = suggestions(library, g, t)
  const ask = toTry.find((x) => String(x.n) === q.get('ask'))?.text ?? null
  const wanted = library.turn(g.id, q.get('answer') ?? '')
  const recent = ask ? undefined : library.recent(g.id, books, clock.now)
  const [email, sizes, first] = await Promise.all([
    emailOf(p),
    sizesOf(p, books),
    wanted
      ? placed(p, library, g, wanted)
      : recent && placed(p, library, g, recent).catch((e: unknown) => console.error(`Recent answer: ${String(e)}`)),
  ])
  return c.render(
    <GamePage
      language={clock.language}
      email={email}
      game={g}
      detail={withText(g, books, clock.language, t)}
      books={onScreen(books, sizes)}
      missing={books.filter((_, i) => !sizes[i]).map((b) => b.title)}
      first={first ?? null}
      ask={ask}
      toTry={toTry.map((x) => x.text)}
    />,
    fresh,
  )
}

export async function questions(c: Ctx & Params<'game'>): Promise<Response> {
  const f = await find(c)
  if (!f) return redirect(routes.home.href(), 303)
  return c.render(<QuestionsPage game={f.g} questions={f.library.questions(f.g.id)} clock={clockOf(c)} email={await emailOf(f.p)} />, fresh)
}

export async function gameSettings(c: Ctx & Params<'game'>): Promise<Response> {
  const f = await find(c)
  if (!f) return redirect(routes.home.href(), 303)
  const removed = c.url.searchParams.has('removed') ? removedBook(f.g.id) : undefined
  return c.render(<GameSettingsPage library={f.library} game={f.g} language={f.language} clock={clockOf(c)} email={await emailOf(f.p)} removed={removed} />, fresh)
}

/** A session's page is gone: its answer is on the game's. */
export async function oldSession(c: Ctx & Params<'game' | 'session'>): Promise<Response> {
  const { game, session } = c.params
  const library = await libraryOf(person(c))
  const wanted = library.turn(game, c.url.searchParams.get('answer') ?? '') ?? library.turns(library.session(game, session)?.id ?? '').at(-1)
  return redirect(`${routes.game.href({ game })}${wanted ? `?answer=${wanted.id}` : ''}`, 303)
}

/** A scan's language is known once the server has read it, after it was added: for the next time the page opens. */
async function findLanguages(p: Person, g: Game): Promise<void> {
  if (g.books.every((b) => b.language)) return
  const found = new Map<string, string>()
  for (const b of g.books.filter((x) => !x.language)) {
    const r = await p.fetch(`/v1/rulebooks/${b.id}`)
    const { language } = (await r.json()) as { language?: string | null }
    if (language) found.set(b.id, language)
  }
  if (!found.size) return
  const now = (await libraryOf(p)).game(g.id)
  if (now) await saveChanges(p, { games: [{ id: g.id, books: now.books.map((b) => ({ ...b, language: b.language ?? found.get(b.id) ?? null })) }] })
}

export async function change(c: Ctx & Params<'game'>): Promise<Response> {
  const p = person(c)
  const to = await changeGame(p, await libraryOf(p), c.params.game, c.formData)
  return redirect(to ?? routes.home.href(), 303)
}

// Questions and answers

/** The pages' sizes of each book; null for one the account doesn't have. */
const sizesOf = (p: Person, books: { id: string }[]) =>
  Promise.all(
    books.map(async (b) => {
      const r = await p.fetch(`/v1/rulebooks/${b.id}/pages`)
      if (r.status === 404) return null
      if (!r.ok) throw await apiError(r)
      return ((await r.json()) as { pages: Book['sizes'] }).pages
    }),
  )

/** As the rulebook's viewer takes them, without those the account doesn't have. */
const onScreen = (books: { id: string; title: string }[], sizes: (Book['sizes'] | null)[]): Book[] =>
  books.flatMap(({ id, title }, i) => (sizes[i] ? [{ id, title, sizes: sizes[i], pdf: routes.pdf.href({ book: id }), pictures: `/books/${id}/pages` }] : []))

export async function answer(c: Ctx & Params<'game' | 'answer'>): Promise<Response> {
  const f = await find(c)
  if (!f) return Response.json({ error: 'not_found' }, { status: 404 })
  const turn = f.library.turn(f.g.id, c.params.answer)
  // Not yet: a page that lost its connection asks until the server has finished and saved it.
  if (!turn) return Response.json({}, { status: 202 })
  return Response.json(await placed(f.p, f.library, f.g, turn), fresh)
}

/** A saved answer over the books it was asked with, its quotes found again in them: the library keeps their words and pages only. */
async function placed(p: Person, library: Library, g: Game, turn: Turn): Promise<Shown> {
  const evidence = evidenceOf(turn.answer)
  const known = [...(library.session(g.id, turn.session)?.books ?? []), ...g.books]
  const books = turn.books.map((id) => {
    const b = known.find((x) => x.id === id)
    return { id, title: b?.title ?? '', role: b?.role ?? ('core' as const) }
  })
  const [sizes, r] = await Promise.all([sizesOf(p, books), p.fetch('/v1/rulebooks/highlights', { json: { books, quotes: evidence.map(({ page, quote }) => ({ page, quote })) } })])
  if (!r.ok && r.status !== 404) throw await apiError(r)
  const { outcomes } = r.ok ? ((await r.json()) as { outcomes: Parameters<typeof quoteFrom>[1][] }) : { outcomes: [] }
  // Pages count through all the books: after one that's gone, they can't be told any more.
  const gone = sizes.indexOf(null)
  const reach = gone < 0 ? Infinity : sizes.slice(0, gone).reduce((n, x) => n + x!.length, 0)
  const quotes = evidence.map((e, i) => (e.page > reach ? { page: 1, rects: [], note: 'missing' as const } : quoteFrom(e, outcomes[i] ?? null)))
  return { id: turn.id, answer: fromSaved(turn.question, turn.answer, quotes, turn.photos ?? []), books: onScreen(books, sizes), rating: turn.rating }
}

/** An answer just read: the server saves it right after it has sent it. */
async function justSaved(p: Person, game: string, id: string): Promise<Turn | undefined> {
  for (let i = 0; i < 5; i++) {
    const turn = (await libraryOf(p)).turn(game, id)
    if (turn) return turn
    await new Promise((r) => setTimeout(r, 400 * (i + 1)))
  }
}

export async function rate(c: Ctx & Params<'game' | 'answer'>): Promise<Response> {
  const { rating } = (await c.request.json()) as { rating?: unknown }
  if (rating !== null && typeof rating !== 'boolean') return Response.json({ error: 'rating' }, { status: 400 })
  const turn = await justSaved(person(c), c.params.game, c.params.answer)
  if (!turn) return Response.json({ error: 'not_found' }, { status: 404 })
  await saveChanges(person(c), { turns: [{ id: turn.id, rating }] })
  return Response.json({})
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** A question. It follows the answer on screen, or starts a new conversation (a session in the library) when there is none
 *  or the books changed. The server answers, and only then saves all of it, even if the reader's connection goes meanwhile. */
export async function ask(c: Ctx & Params<'game'>): Promise<Response> {
  const { id, question, photos, aloud, follows } = (await c.request.json()) as Record<keyof Question, unknown>
  if (typeof id !== 'string' || !UUID.test(id) || typeof question !== 'string' || !question.trim() || question.length > 2000) return Response.json({}, { status: 400 })
  const clock = clockOf(c)
  const t = words(clock.language)
  const before = typeof follows === 'string' ? await justSaved(person(c), c.params.game, follows) : undefined
  const f = await find(c)
  if (!f) return Response.json({ error: t('Something went wrong. Try again in a moment.') }, { status: 404 })
  const { p, library, g, language, books } = f
  const now = clock.now.toISOString()
  const continued = before && sameBooks(before.books, books) ? before : undefined
  const history = continued ? conversation(library.turns(continued.session), continued) : []
  const sizes = sizesOf(p, books)
  // Waited for below; a failure of the question itself is told first.
  sizes.catch(() => {})
  const r = await p.fetch('/v1/answer', {
    json: {
      books: books.map((b) => ({ id: b.id, title: b.title, role: b.role })),
      gameTitle: g.title,
      notInPlay: notInPlay(g, language),
      question,
      // The server checks them.
      photos,
      history: history.map((x) => ({ question: x.question, answer: x.answer, rawAssistantText: x.rawText, photos: x.photos ?? undefined })),
      language: clock.language,
      // The page shows `needs_more` and steps' points.
      kinds: true,
      // The short answer, and whether it will be heard (the spend is counted by use).
      spoken: true,
      aloud: aloud === true,
      save: {
        id,
        asked: now,
        session: continued ? { id: continued.session, ended: null } : { id: randomUUID(), game: g.id, started: now, ended: null, language, books },
        game: { id: g.id, lastOpened: now },
      },
    },
    signal: c.request.signal,
  })
  if (!r.ok) return Response.json({ error: why(await apiError(r), g.title, t) }, { status: r.status })
  const first: AskEvent = { type: 'books', books: onScreen(books, await sizes) }
  return new Response(after(`${JSON.stringify(first)}\n`, r.body!), { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
}

/** `line`, then the stream. */
const after = (line: string, body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> =>
  body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ start: (to) => to.enqueue(new TextEncoder().encode(line)) }))

export function why(e: ApiError, title: string, t: ReturnType<typeof words>): string {
  if (e.code === 'daily_limit') return t('Out of questions for today. Back tomorrow!')
  if (e.status === 429) return t('One at a time! Try again in a moment.')
  if (e.status === 404) return t('Couldn’t open the rulebooks of %@.', title)
  console.error(`Ask: ${e.status} ${e.code ?? ''} ${e.message}`)
  return t('The answer got lost. Try again in a moment.')
}

export async function stopAnswer(c: Ctx): Promise<Response> {
  const { id } = (await c.request.json()) as { id?: unknown }
  await person(c).api('/v1/answer/stop', { json: { id: String(id) } })
  return Response.json({})
}

// Rulebooks

const passed = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']
const onward = (r: Response, cache: string): Response => {
  const headers = new Headers({ 'cache-control': cache })
  for (const h of passed) if (r.headers.has(h)) headers.set(h, r.headers.get(h)!)
  return new Response(r.body, { status: r.status, headers })
}

export async function picture(c: Ctx & Params<'book' | 'page'>): Promise<Response> {
  if (!/^[0-9a-f]{64}$/.test(c.params.book) || !/^\d{1,4}$/.test(c.params.page)) return notFound()
  const r = await person(c).fetch(`/v1/rulebooks/${c.params.book}/pages/${c.params.page}`, { signal: c.request.signal })
  return onward(r, r.ok ? 'private, max-age=31536000, immutable' : 'no-store')
}

/** A photo asked with, of the person's own. */
export async function photo(c: Ctx & Params<'photo'>): Promise<Response> {
  if (!/^[0-9a-f]{64}$/.test(c.params.photo)) return notFound()
  const r = await person(c).fetch(`/v1/photos/${c.params.photo}`, { signal: c.request.signal })
  return onward(r, r.ok ? 'private, max-age=31536000, immutable' : 'no-store')
}

export async function pdf(c: Ctx & Params<'book'>): Promise<Response> {
  if (!/^[0-9a-f]{64}$/.test(c.params.book)) return notFound()
  const headers = Object.fromEntries(['range', 'if-range'].flatMap((h) => (c.headers.has(h) ? [[h, c.headers.get(h)!]] : [])))
  const r = await person(c).fetch(`/v1/rulebooks/${c.params.book}/pdf`, { headers, signal: c.request.signal })
  // Its text layer can still arrive, which changes the file: the browser asks for it again next time.
  return onward(r, 'private, no-store')
}

const pdfjsFolder = path.resolve('node_modules/pdfjs-dist')
export async function pdfjs(c: Ctx & Params<'path'>): Promise<Response> {
  const file = path.resolve(pdfjsFolder, c.params.path)
  if (!file.startsWith(pdfjsFolder + path.sep)) return notFound()
  try {
    return await createFileResponse(openLazyFile(file), c.request, { cacheControl: 'public, max-age=86400' })
  } catch {
    return notFound()
  }
}
