import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { QuoteMatcher } from '../../Engine/src/match/quoteMatcher.ts'
import { type PageText, pageString } from '../../Engine/src/pdf/page.ts'
import { readPages } from '../../Engine/src/pdf/pdfium.ts'
import type { Book } from './actions/public/book.ts'
import { conversations, type ScriptedTurn } from './scripted/conversations.ts'

// Trial only: rulebooks from a local folder plus the ones added from a phone (`.cache/added/`). The real app gets
// them from `/v1`.

const rulebooks = path.resolve(process.env.RULEBOOKS_DIR ?? '../assets/rulebooks')
export const addedDir = path.resolve('.cache/added')
const questions = path.resolve('../evals/questions/m1.json')

type Quotes = Map<string, { page: number; quote: string }>
export type OpenBook = { book: Book; matcher: QuoteMatcher; turns: ScriptedTurn[]; quotes: Quotes }

const pdfs = async (dir: string) => (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.pdf')).map((f) => f.slice(0, -4)).sort()

export const addedIds = (): Promise<string[]> => pdfs(addedDir)
export const bookIds = async (): Promise<string[]> => [...(await pdfs(rulebooks)), ...(await addedIds())]
export const bookPath = (id: string): string => path.join(id.startsWith('added-') ? addedDir : rulebooks, `${id}.pdf`)

const cache = new Map<string, Promise<OpenBook>>()

export async function openBook(id: string): Promise<OpenBook | null> {
  if (!(await bookIds()).includes(id)) return null
  let book = cache.get(id)
  if (!book) {
    cache.set(id, (book = read(id)))
    book.catch(() => cache.delete(id))
  }
  return book
}

async function read(id: string): Promise<OpenBook> {
  const pages = await readPages(await readFile(bookPath(id)))
  const quotes = await verifiedQuotes()
  const turns = conversations[id] ?? [turnFromPages(pages, quotes)]
  return {
    book: { id, sizes: pages.map((p) => ({ w: p.width, h: p.height })), questions: turns.map((t) => t.question) },
    matcher: new QuoteMatcher(pages),
    turns,
    quotes,
  }
}

async function verifiedQuotes(): Promise<Quotes> {
  type Question = { id: string; expected_quote?: string; expected_pages: number[] }
  const set = JSON.parse(await readFile(questions, 'utf8')) as { games: { questions: Question[] }[] }
  return new Map(
    set.games.flatMap((g) => g.questions).flatMap((q) => (q.expected_quote ? [[q.id, { page: q.expected_pages[0]!, quote: q.expected_quote }] as const] : [])),
  )
}

/** A book with no script of its own (one just added): an answer that points at a sentence on up to three pages. */
function turnFromPages(pages: PageText[], quotes: Quotes): ScriptedTurn {
  const steps = pages
    .flatMap((p, i) => {
      const sentence = pageString(p).replace(/\s+/g, ' ').match(/[A-ZÀ-Ý][^.!?]{50,160}[.!?]/)?.[0]
      return sentence ? [{ page: i + 1, quote: sentence }] : []
    })
    .slice(0, 3)
  if (!steps.length) steps.push({ page: 1, quote: 'no text on this page' })
  steps.forEach((s, i) => quotes.set(`page-${i}`, s))
  return {
    question: 'Show me how an answer looks in this book',
    restated: 'This book has no scripted answer of its own.',
    verdict: 'Here is what an answer looks like.',
    confidence: 'inferred',
    steps: steps.map((s, i) => ({ title: `Page ${s.page}`, text: 'A sentence picked from this page, to show where a quote would be.', quotes: [`page-${i}`] })),
  }
}
