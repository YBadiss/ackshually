export type Rect = { x: number; y: number; w: number; h: number }
export type Size = { w: number; h: number }

/** A rulebook of the session. The reader shows them one after another, and pages count through all of them. */
export type Book = { id: string; title: string; sizes: Size[]; pdf: string; pictures: string }

/** Where a quote is. `rects` are 0–1 of the page, origin top-left; empty when the passage wasn't found. `figure`: it points at a picture, not at words. */
export type Quote = { page: number; rects: Rect[]; note: 'partial' | 'missing' | 'figure' | null }

/** The book a page is in, and its number there. */
export function locate(books: Pick<Book, 'sizes'>[], page: number): { book: number; page: number } {
  let left = page
  for (const [i, b] of books.entries()) {
    if (left <= b.sizes.length) return { book: i, page: left }
    left -= b.sizes.length
  }
  return { book: books.length - 1, page: books.at(-1)?.sizes.length ?? 1 }
}

/** "p.4", or "Riverfolk p.4" with several books. */
export function pageLabel(books: Pick<Book, 'title' | 'sizes'>[], page: number): string {
  const at = locate(books, page)
  return books.length > 1 ? `${books[at.book]!.title} p.${at.page}` : `p.${at.page}`
}
