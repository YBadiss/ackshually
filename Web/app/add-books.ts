import { ApiError, apiError } from './api.ts'
import { language } from './code.ts'
import { type Ctx, person } from './context.ts'
import type { Game, Library } from './library.ts'
import { libraryOf, saveChanges } from './my-library.ts'
import type { Person } from './person.ts'
import type { Adding } from './public/add/batch.ts'
import { routes } from './routes.ts'

// What adding rulebooks asks for (public/add): each PDF goes to the server at once, and into games at the end.

type Params<K extends string> = { params: Record<K, string> }
const HASH = /^[0-9a-f]{64}$/
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const bad = () => Response.json({ error: 'request' }, { status: 400 })

/** The server's reply for the browser's script: its status, and how long to wait when it's asked too often. */
async function refused(r: Response): Promise<Response> {
  const e = await apiError(r)
  if (r.status !== 429) console.error(`Books: ${e.status} ${e.code ?? ''} ${e.message}`)
  // The daily limit isn't over in a minute: no suggestion then.
  const status = e.code === 'daily_limit' ? 403 : r.status
  return Response.json({ error: e.code ?? 'failed' }, { status, headers: r.headers.has('retry-after') ? { 'retry-after': r.headers.get('retry-after')! } : {} })
}

export async function addBook(c: Ctx): Promise<Response> {
  const p = person(c)
  // The body goes straight through and can't be sent twice, so a session the server forgot is replaced before.
  await p.api('/v1/account')
  const r = await p.fetch('/v1/rulebooks', { method: 'PUT', body: c.request.body ?? '', headers: { 'content-type': 'application/pdf' }, signal: c.request.signal })
  if (!r.ok) return refused(r)
  const { id, language } = (await r.json()) as { id: string; language: string | null }
  return Response.json({ id, language })
}

/** The server's reply goes on to the browser as it comes: a rulebook a line. */
export async function findBooks(c: Ctx): Promise<Response> {
  const { game } = (await c.request.json()) as { game?: unknown }
  if (typeof game !== 'string') return bad()
  const r = await person(c).fetch('/v1/rulebooks/find', { json: { game: game.slice(0, 100), language: language(c) }, signal: c.request.signal })
  return r.ok ? new Response(r.body, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } }) : refused(r)
}

export async function foundPicture(c: Ctx & Params<'book' | 'page'>): Promise<Response> {
  if (!HASH.test(c.params.book) || !/^[01]$/.test(c.params.page)) return new Response('Not Found', { status: 404 })
  const r = await person(c).fetch(`/v1/rulebooks/found/${c.params.book}/${c.params.page}`, { signal: c.request.signal })
  return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'image/jpeg', 'cache-control': r.ok ? 'private, max-age=1800' : 'no-store' } })
}

export async function addFound(c: Ctx & Params<'book'>): Promise<Response> {
  if (!HASH.test(c.params.book)) return bad()
  const r = await person(c).fetch(`/v1/rulebooks/found/${c.params.book}`, { method: 'POST' })
  if (!r.ok) return refused(r)
  const { id, language } = (await r.json()) as { id: string; language: string | null }
  return Response.json({ id, language })
}

export async function sortBooks(c: Ctx): Promise<Response> {
  const { books, from } = (await c.request.json()) as { books?: unknown; from?: unknown }
  if (!Array.isArray(books)) return bad()
  const p = person(c)
  const { games } = await libraryOf(p)
  const r = await p.fetch('/v1/rulebooks/sort', {
    json: {
      books: (books as { id?: unknown; name?: unknown }[]).map((b) => ({ id: b.id, name: String(b.name).slice(0, 300) })),
      games: games.map((g) => ({ id: g.id, title: g.title, books: g.books.map((b) => b.title) })),
      ...(typeof from === 'string' ? { game: from } : {}),
    },
    signal: c.request.signal,
  })
  return r.ok ? Response.json(await r.json()) : refused(r)
}

export async function forgetBooks(c: Ctx): Promise<Response> {
  const { books } = (await c.request.json()) as { books?: unknown }
  if (!Array.isArray(books) || books.length > 200 || !books.every((b) => typeof b === 'string' && HASH.test(b))) return bad()
  const p = person(c)
  await forget(p, await libraryOf(p), books as string[])
  return Response.json({})
}

/** Books that were sent but not added, unless a game has them already (deleted ones too: they can come back). */
async function forget(p: Person, library: Library, books: string[]): Promise<void> {
  await Promise.all(books.filter((id) => !library.hasBook(id)).map((id) => p.fetch(`/v1/rulebooks/${id}`, { method: 'DELETE' })))
}

function isAdding(v: unknown): v is Adding {
  const { games, leftOut } = (v ?? {}) as Partial<Adding>
  return (
    Array.isArray(games) &&
    games.length > 0 &&
    games.every((g) => UUID.test(g.id) && (g.title === null || (typeof g.title === 'string' && g.title.trim() !== '')) && Array.isArray(g.books) && g.books.length > 0 && g.books.every((b) => HASH.test(b.id) && typeof b.title === 'string')) &&
    Array.isArray(leftOut) &&
    leftOut.every((id) => typeof id === 'string' && HASH.test(id))
  )
}

/** The books go into their games, all at once. Sending it again changes nothing: a new game's id comes with it. */
export async function addBooks(c: Ctx): Promise<Response> {
  const body = (await c.request.json()) as Adding & { from?: string }
  if (!isAdding(body)) return bad()
  const p = person(c)
  const library = await libraryOf(p)
  const now = new Date().toISOString()
  const games: ({ id: string } & Partial<Game>)[] = []
  for (const g of body.games) {
    const has = library.game(g.id)
    if (!has && g.title === null) return Response.json({ error: 'game' }, { status: 409 })
    const added = g.books.filter((b) => !has?.books.some((x) => x.id === b.id)).map((b) => ({ id: b.id, title: b.title.slice(0, 300), role: b.role, ticked: true, language: b.language }))
    if (has) {
      if (added.length) games.push({ id: g.id, books: [...has.books, ...added] })
    } else games.push({ id: g.id, title: g.title!.trim().slice(0, 300), added: now, lastOpened: now, playLanguage: null, books: added })
  }
  if (games.length) await saveChanges(p, { games })
  await forget(p, library, body.leftOut).catch((e: unknown) => console.error(`Books: ${e instanceof ApiError ? e.status : ''} ${String(e)}`))
  const only = body.games.length === 1 ? body.games[0]! : undefined
  // A new game is ready to ask about; books added from a game's settings show there.
  if (only && only.title !== null) return Response.json({ to: routes.game.href({ game: only.id }) })
  return Response.json({ to: body.from && library.game(body.from) ? routes.gameSettings.href({ game: body.from }) : routes.home.href() })
}
