export type Rect = { x: number; y: number; w: number; h: number }

/** One quote on a page. `rects` are 0–1 of the page, origin top-left, as the server sends them. */
export type Highlight = { page: number; label: string; rects: Rect[] }

export type Book = { id: string; sizes: { w: number; h: number }[]; highlights: Highlight[] }
