import { find } from './games.tsx'
import type { Ctx } from './context.ts'
import type { Person } from './person.ts'
import type { Reading } from './public/ask/reading.ts'

// A book is read before its first question (docs/decisions/2027-01-02-read-first.md): what the Ask screen waits for.

type FromServer = { present: boolean; ocr?: { pages: number; done: number }; reading?: { state: 'reading' | 'ready' | 'failed'; pages: number; seconds: number } }

/** What is still to read of the books in play; null when they can be asked about. A book that isn't there doesn't count. */
export async function readingOf(p: Person, books: { id: string; title: string }[]): Promise<Reading | null> {
  const all = await Promise.all(books.map(async (b) => ({ ...b, ...((await p.fetch(`/v1/rulebooks/${b.id}`).then((r) => r.json())) as FromServer) })))
  const left = all.flatMap(({ id, title, ocr, reading }) => (reading && reading.state !== 'ready' ? [{ id, title, ocr, ...reading }] : []))
  const failed = left.find((b) => b.state === 'failed')
  if (failed) return { failed: { id: failed.id, title: failed.title } }
  if (!left.length) return null
  const sum = (n: (b: (typeof left)[number]) => number) => left.reduce((s, b) => s + n(b), 0)
  return { pages: sum((b) => b.pages), seconds: Math.max(...left.map((b) => b.seconds)), scans: { of: sum((b) => b.ocr?.pages ?? 0), done: sum((b) => b.ocr?.done ?? 0) } }
}

type Of = Ctx & { params: Record<'game', string> }

/** How far the reading is; asked every few seconds until there is nothing left. */
export async function reading(c: Of): Promise<Response> {
  const f = await find(c)
  if (!f) return Response.json({}, { status: 404 })
  return Response.json({ reading: await readingOf(f.p, f.books) }, { headers: { 'cache-control': 'no-store' } })
}

/** "Try Again", for a book that couldn't be read. */
export async function readAgain(c: Of): Promise<Response> {
  const f = await find(c)
  if (!f) return Response.json({}, { status: 404 })
  const now = await readingOf(f.p, f.books)
  if (now && 'failed' in now) await f.p.fetch(`/v1/rulebooks/${now.failed.id}/read`, { method: 'POST' })
  return Response.json({ reading: await readingOf(f.p, f.books) })
}
