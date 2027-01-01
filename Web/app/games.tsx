import path from 'node:path'

import { openLazyFile } from 'remix/fs'
import { redirect } from 'remix/response/redirect'
import { createFileResponse } from 'remix/response/file'

import { ApiError, apiError } from './api.ts'
import { changeGame, removedBook } from './change-game.ts'
import { conversation, dayText, type Game, type Library, notInPlay, type Session, type Turn } from './library.ts'
import { clockOf, type Ctx, emailOf, person } from './context.ts'
import { libraryOf, saveChanges } from './my-library.ts'
import { GamePage } from './pages/game.tsx'
import { HomePage } from './pages/home.tsx'
import { SessionPage } from './pages/session.tsx'
import { CurrentPerson, type Person } from './person.ts'
import { evidenceOf, fromSaved, quoteFrom } from './public/viewer/answer-state.ts'
import type { Book } from './public/viewer/book.ts'
import { words } from './public/words.ts'
import { routes } from './routes.ts'
import { isStarter, suggested } from './starter.ts'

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

export async function game(c: Ctx & Params<'game'>): Promise<Response> {
  const [library, email] = await Promise.all([libraryOf(person(c)), emailOf(person(c))])
  const g = library.game(c.params.game)
  if (!g) return redirect(routes.home.href(), 303)
  const q = c.url.searchParams
  void findLanguages(person(c), g).catch((e: unknown) => console.error(`Languages: ${String(e)}`))
  return c.render(<GamePage library={library} game={g} clock={clockOf(c)} email={email} language={q.get('language') ?? undefined} removed={q.has('removed') ? removedBook(g.id) : undefined} />, fresh)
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

// A session

export async function find(c: Ctx & Params<'game' | 'session'>): Promise<{ p: Person; library: Library; s: Session } | null> {
  const p = person(c)
  const library = await libraryOf(p)
  const s = library.game(c.params.game) && library.session(c.params.game, c.params.session)
  return s ? { p, library, s } : null
}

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

export async function session(c: Ctx & Params<'game' | 'session'>): Promise<Response> {
  const f = await find(c)
  if (!f) return redirect(routes.game.href({ game: c.params.game }), 303)
  const { p, library, s } = f
  const g = library.game(s.game)!
  const clock = clockOf(c)
  const t = words(clock.language)
  const [sizes, email] = await Promise.all([sizesOf(p, s.books), emailOf(p)])
  const books = s.books.flatMap((b, i) => (sizes[i] ? [{ id: b.id, title: b.title, sizes: sizes[i], pdf: routes.pdf.href({ book: b.id }), pictures: `/books/${b.id}/pages` }] : []))
  const turns = library.turns(s.id)
  const asked = turns.map((x) => ({ id: x.id, question: x.answer.restated_question || x.question, verdict: x.answer.verdict, rating: x.rating }))
  const wanted = c.url.searchParams.get('answer')
  // A past session is opened for its answers; the one under way, to ask.
  const first = turns.some((x) => x.id === wanted) ? wanted : s.ended ? (turns[0]?.id ?? null) : null
  const ask = !s.ended && isStarter(g) ? (suggested(c.url.searchParams.get('ask') ?? '', t) ?? null) : null
  const missing = s.books.filter((_, i) => !sizes[i]).map((b) => b.title)
  return c.render(
    <SessionPage language={clock.language} email={email} title={g.title} game={g.id} session={s.id} ongoing={!s.ended} books={books} missing={missing} asked={asked} listTitle={t('Questions · %@', dayText(s.started, clock, t))} first={first} ask={ask} night={!s.ended && c.url.searchParams.has('night')} />,
    fresh,
  )
}

export async function answer(c: Ctx & Params<'game' | 'session' | 'answer'>): Promise<Response> {
  const f = await find(c)
  if (!f) return Response.json({ error: 'not_found' }, { status: 404 })
  const turn = f.library.turn(f.s.id, c.params.answer)
  // Not yet: a page that lost its connection asks until the server has finished and saved it.
  if (!turn) return Response.json({}, { status: 202 })
  return Response.json(await placed(f.p, f.s, turn), fresh)
}

/** A saved answer with its quotes found again in the books: the library keeps their words and pages only. */
async function placed(p: Person, s: Session, turn: Turn) {
  const evidence = evidenceOf(turn.answer)
  const title = (id: string) => s.books.find((b) => b.id === id)
  const books = turn.books.map((id) => ({ id, title: title(id)?.title ?? '', role: title(id)?.role ?? 'core' }))
  const r = await p.fetch('/v1/rulebooks/highlights', { json: { books, quotes: evidence.map(({ page, quote }) => ({ page, quote })) } })
  if (!r.ok && r.status !== 404) throw await apiError(r)
  const { outcomes } = r.ok ? ((await r.json()) as { outcomes: Parameters<typeof quoteFrom>[1][] }) : { outcomes: evidence.map(() => null) }
  const quotes = evidence.map((e, i) => quoteFrom(e, outcomes[i] ?? null))
  const same = turn.books.length === s.books.length && turn.books.every((b, i) => b === s.books[i]!.id)
  return fromSaved(turn.question, turn.answer, same && r.ok ? quotes : await moved(p, s, turn, quotes), turn.photos ?? [])
}

/** Asked with other books than the session's: its pages, counted through the books on screen. */
async function moved(p: Person, s: Session, turn: Turn, quotes: ReturnType<typeof quoteFrom>[]) {
  const [shown, then] = await Promise.all([sizesOf(p, s.books), sizesOf(p, turn.books.map((id) => ({ id })))])
  const count = (sizes: (Book['sizes'] | null)[], before: number) => sizes.slice(0, before).reduce((n, x) => n + (x?.length ?? 0), 0)
  return quotes.map((q) => {
    const book = turn.books.findIndex((_, i) => q.page <= count(then, i + 1))
    const at = s.books.findIndex((b) => b.id === turn.books[book])
    if (book < 0 || at < 0 || !shown[at]) return { page: 1, rects: [], note: 'missing' as const }
    return { ...q, page: q.page - count(then, book) + count(shown, at) }
  })
}

export async function rate(c: Ctx & Params<'game' | 'session' | 'answer'>): Promise<Response> {
  const { rating } = (await c.request.json()) as { rating?: unknown }
  if (rating !== null && typeof rating !== 'boolean') return Response.json({ error: 'rating' }, { status: 400 })
  // The server saves an answer just after it has sent it.
  for (let i = 0; i < 5; i++) {
    const f = await find(c)
    if (!f) break
    if (f.library.turn(f.s.id, c.params.answer)) {
      await saveChanges(f.p, { turns: [{ id: c.params.answer, rating }] })
      return Response.json({})
    }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)))
  }
  return Response.json({ error: 'not_found' }, { status: 404 })
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** A question. The server answers it and saves the answer, even if the reader's connection goes meanwhile. */
export async function ask(c: Ctx & Params<'game' | 'session'>): Promise<Response> {
  const { id, question, photos, spoken } = (await c.request.json()) as { id?: unknown; question?: unknown; photos?: unknown; spoken?: unknown }
  if (typeof id !== 'string' || !UUID.test(id) || typeof question !== 'string' || !question.trim() || question.length > 2000) return Response.json({}, { status: 400 })
  const clock = clockOf(c)
  const t = words(clock.language)
  const f = await find(c)
  if (!f || f.s.ended) return Response.json({ error: t('This session is over. Start another from the game.') }, { status: 409 })
  const { p, library, s } = f
  const g = library.game(s.game)!
  const now = clock.now.toISOString()
  const history = conversation(library.turns(s.id), s.books.map((b) => b.id)).map((x) => ({ question: x.question, answer: x.answer, rawAssistantText: x.rawText, photos: x.photos ?? undefined }))
  const r = await p.fetch('/v1/answer', {
    json: {
      books: s.books.map((b) => ({ id: b.id, title: b.title, role: b.role })),
      gameTitle: g.title,
      notInPlay: notInPlay(g, s),
      question,
      // The server checks them.
      photos,
      history,
      language: clock.language,
      // The page shows `needs_more` and steps' points.
      kinds: true,
      // Asked out loud (Game Night): an answer to hear comes with it.
      spoken: spoken === true ? true : undefined,
      save: { id, asked: now, session: { id: s.id }, game: { id: g.id, lastOpened: now } },
    },
    signal: c.request.signal,
  })
  if (r.ok) return new Response(r.body, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
  return Response.json({ error: why(await apiError(r), g.title, t) }, { status: r.status })
}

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
