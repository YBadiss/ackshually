import { pageCount, assemblePDF } from '../pdf/pdfium.ts'

// Ports of Core's RulebookContents and RulebookJoiner (S13): the books in play joined into one PDF, and the page
// map / table of contents the prompt states.

export type BookRole = 'core' | 'add_on'

export interface BookPart {
  title: string
  role: BookRole
  firstPage: number
  pageCount: number
}

export class RulebookContents {
  readonly gameTitle: string
  readonly parts: BookPart[]
  readonly notInPlay: string[]

  constructor(gameTitle: string, books: { title: string; role: BookRole; pageCount: number }[], notInPlay: string[] = []) {
    this.gameTitle = gameTitle
    let next = 1
    this.parts = books.map((b) => {
      const p = { title: b.title, role: b.role, firstPage: next, pageCount: b.pageCount }
      next += b.pageCount
      return p
    })
    this.notInPlay = notInPlay
  }

  get pageCount(): number {
    const l = this.parts[this.parts.length - 1]
    return l ? l.firstPage + l.pageCount - 1 : 0
  }

  get isJoined(): boolean {
    return this.parts.length > 1
  }

  get needsPromptNote(): boolean {
    return this.isJoined || this.notInPlay.length > 0
  }

  /** Page of the sent document → "Riverfolk p.4" / "p.4". */
  reference(page: number): { book: string | null; page: number } {
    const p = this.parts.find((x) => page >= x.firstPage && page <= Math.max(x.firstPage, x.firstPage + x.pageCount - 1))
    if (!p) return { book: null, page }
    return { book: this.isJoined ? p.title : null, page: page - p.firstPage + 1 }
  }

  documentPage(book: string, page: number): number | null {
    const p = this.parts.find((x) => x.title === book)
    return p && page >= 1 && page <= p.pageCount ? p.firstPage + page - 1 : null
  }

  get promptNote(): string {
    let s = ''
    if (this.isJoined) {
      s += `The attached PDF holds the rulebooks for "${this.gameTitle}" in play tonight, joined into one file, one book after another:\n`
      for (const p of this.parts) {
        const last = p.firstPage + p.pageCount - 1
        const range = p.pageCount > 1 ? `pages ${p.firstPage}–${last}` : `page ${p.firstPage}`
        s += `- ${range}: "${p.title}" (${p.role === 'core' ? 'core' : 'add-on'})\n`
      }
      s +=
        'Page numbers in evidence are pages of this file (the ranges above), never the page numbers printed ' +
        'on the pages.\n' +
        'When books disagree, follow the more authoritative one: errata and FAQs over a rules reference, and a ' +
        'rules reference over a learning guide or walkthrough. Judge what kind of book each one is from its ' +
        'title and content. Cite the most authoritative passage; a learning guide may be cited alongside it.\n'
    } else if (this.parts[0]) {
      s += `The attached PDF is "${this.parts[0].title}", the rulebook in play tonight for "${this.gameTitle}".\n`
    }
    if (this.notInPlay.length > 0) {
      const names = this.notInPlay.map((n) => `"${n}"`).join(', ')
      s +=
        `Not in play tonight (add-ons the players did not pick): ${names}. Content that only they add (their ` +
        'factions, cards, maps, pieces and rules) is not part of this game, even where the books above describe ' +
        'it: a rules reference often covers its expansions too. If the question is about such content, still ' +
        'answer from the books above if they cover it, and add the assumption that it is in play (it is not ' +
        "ticked tonight); if they don't cover it, set confidence to \"not_covered\" and say which add-on it " +
        'belongs to.\n'
    }
    return s.trim()
  }
}

export interface RulebookSource {
  title: string
  role: BookRole
  pdf: Uint8Array
}

export interface JoinedRulebook {
  pdf: Uint8Array
  contents: RulebookContents
}

/** Joins the books in play. A single book passes through unchanged (same bytes, warm prompt cache). Unlike
 *  PDFKit, the join writes the same bytes for the same books (`assemblePDF`), so a re-join hits the prompt cache
 *  and nothing needs caching on disk. null when a book isn't a readable PDF. */
export async function joinRulebooks(books: RulebookSource[], gameTitle: string, notInPlay: string[] = []): Promise<JoinedRulebook | null> {
  if (books.length === 0) return null
  const counts: number[] = []
  for (const b of books) {
    try {
      const n = await pageCount(b.pdf)
      if (n === 0) return null
      counts.push(n)
    } catch {
      return null
    }
  }
  const contents = new RulebookContents(
    gameTitle,
    books.map((b, i) => ({ title: b.title, role: b.role, pageCount: counts[i]! })),
    notInPlay,
  )
  if (books.length === 1) return { pdf: books[0]!.pdf, contents }
  return { pdf: await assemblePDF(books.map((b) => ({ pdf: b.pdf }))), contents }
}
