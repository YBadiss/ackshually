import { apiError } from './api.ts'
import { clockOf, type Ctx, person } from './context.ts'
import { find, why } from './games.tsx'
import { words } from './public/words.ts'

// Game Night (S18) on the web: what the browser can't do itself. The server hears and speaks; nothing is kept here.

/** As the server's (`Server/src/hearing.ts`). */
const MOST_BYTES = 1024 * 1024
const noStore = { headers: { 'cache-control': 'no-store' } }

/** A recording of a question, as the request's body: its words. */
export async function hear(c: Ctx & { params: Record<'game' | 'session', string> }): Promise<Response> {
  const { language } = clockOf(c)
  const t = words(language)
  if (Number(c.headers.get('content-length') ?? Infinity) > MOST_BYTES) return Response.json({ error: t('That was a long one. Try a shorter question.') }, { status: 413 })
  const [f, recording] = await Promise.all([find(c), c.request.arrayBuffer()])
  if (!f || f.s.ended) return Response.json({ error: t('This session is over. Start another from the game.') }, { status: 409 })
  const title = f.library.game(f.s.game)!.title
  const books = f.s.books.map((b) => ({ id: b.id, title: b.title, role: b.role }))
  // The game's own words, so "Eyrie" isn't heard as "area". Without them it still hears.
  const { terms } = await f.p.api<{ terms: string[] }>('/v1/rulebooks/glossary', { json: { books, gameTitle: title } }).catch(() => ({ terms: [] }))
  const r = await f.p.fetch('/v1/hearing', {
    json: { audio: Buffer.from(recording).toString('base64'), type: c.headers.get('content-type') ?? '', language, words: [title, ...terms] },
    signal: c.request.signal,
  })
  if (!r.ok) return Response.json({ error: why(await apiError(r), title, t) }, { status: r.status })
  return Response.json(await r.json(), noStore)
}

/** A line, said. Without it the browser's own voice says it. */
export async function say(c: Ctx): Promise<Response> {
  const { text } = (await c.request.json()) as { text?: unknown }
  const r = await person(c).fetch('/v1/speech', { json: { text, language: clockOf(c).language } })
  return new Response(r.body, { status: r.status, headers: { ...noStore.headers, 'content-type': r.headers.get('content-type') ?? 'application/json' } })
}
