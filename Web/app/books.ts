import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { QuoteMatcher, outcomeMatch } from '../../Engine/src/match/quoteMatcher.ts'
import { readPages } from '../../Engine/src/pdf/pdfium.ts'
import type { Book, Highlight } from './actions/public/book.ts'

// Trial only: rulebooks from a local folder, highlights from the eval questions' verified quotes, placed by the
// same matcher the server uses. The real app gets both from `/v1`.

const dir = path.resolve(process.env.RULEBOOKS_DIR ?? '../assets/rulebooks')
const questions = path.resolve('../evals/questions/m1.json')

export async function bookIds(): Promise<string[]> {
  return (await readdir(dir)).filter((f) => f.endsWith('.pdf')).map((f) => f.slice(0, -4)).sort()
}

export const bookPath = (id: string): string => path.join(dir, `${id}.pdf`)

const cache = new Map<string, Promise<Book>>()

export async function loadBook(id: string): Promise<Book | null> {
  if (!(await bookIds()).includes(id)) return null
  let book = cache.get(id)
  if (!book) cache.set(id, (book = read(id)))
  return book
}

async function read(id: string): Promise<Book> {
  const pages = await readPages(await readFile(bookPath(id)))
  const matcher = new QuoteMatcher(pages)
  const highlights: Highlight[] = []
  for (const q of await quotes(id)) {
    const match = outcomeMatch(matcher.match(q.quote, q.page))
    if (match?.rects.length) highlights.push({ page: match.page, label: q.question, rects: match.rects })
  }
  return { id, sizes: pages.map((p) => ({ w: p.width, h: p.height })), highlights }
}

async function quotes(id: string): Promise<{ question: string; quote: string; page: number }[]> {
  type Question = { question: string; expected_quote?: string; expected_pages: number[] }
  const set = JSON.parse(await readFile(questions, 'utf8')) as { games: { pdf: string; questions: Question[] }[] }
  return set.games
    .filter((g) => path.basename(g.pdf, '.pdf') === id)
    .flatMap((g) => g.questions)
    .flatMap((q) => (q.expected_quote ? [{ question: q.question, quote: q.expected_quote, page: q.expected_pages[0]! }] : []))
}
