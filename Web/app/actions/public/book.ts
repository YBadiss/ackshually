export type Rect = { x: number; y: number; w: number; h: number }

/** A rulebook as the page needs it. `questions` are the ones its scripted conversation answers. */
export type Book = { id: string; sizes: { w: number; h: number }[]; questions: string[] }

/** Where a quote is. `rects` are 0–1 of the page, origin top-left; empty when the passage wasn't found. */
export type Quote = { page: number; rects: Rect[]; note: 'partial' | 'missing' | null }
