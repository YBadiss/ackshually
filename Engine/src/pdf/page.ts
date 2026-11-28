// The engine's whole view of a PDF page. Everything above this (retrieval, matching, highlights) is pure code
// over these values, so any PDF library that can produce them works (PDFium here; PDFKit or PDF.js would too).

/** Rectangle in page points, origin top-left of the page's crop box, y down. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface PageText {
  /** The text layer, one entry per character (a code point), including the spaces and line breaks the PDF
   *  library inserts between runs. */
  chars: string[]
  /** Each character's box, same index as `chars`; null for inserted characters and empty glyphs. */
  boxes: (Rect | null)[]
  /** Each character's effective font size in points. */
  fontSizes: number[]
  /** Crop box size in points. */
  width: number
  height: number
}

export const pageString = (p: PageText): string => p.chars.join('')

export function union(a: Rect | null, b: Rect): Rect {
  if (!a) return { ...b }
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

export const midY = (r: Rect): number => r.y + r.h / 2
export const maxX = (r: Rect): number => r.x + r.w
export const maxY = (r: Rect): number => r.y + r.h
