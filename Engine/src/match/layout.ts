import { maxX, maxY, midY, type Rect, union } from '../pdf/page.ts'

// Ports of Core's GlyphLocator.lineRects and LayoutCheck. All rects in page points, origin top-left, y down.

/** Consecutive character boxes → one rect per visual line. Outlier-tall glyphs (decorative initials, broken
 *  metrics) don't stretch the line. */
export function lineRects(chars: Rect[]): Rect[] {
  if (chars.length === 0) return []
  const heights = chars.map((c) => c.h).sort((a, b) => a - b)
  const typical = heights[Math.floor(heights.length / 2)]!
  const lines: Rect[] = []
  let current: Rect | null = null
  let last: Rect | null = null
  for (const b of chars) {
    if (b.h > typical * 2) continue
    if (last) {
      const newLine = Math.abs(midY(b) - midY(last)) > Math.max(last.h, b.h) * 0.6 || b.x < last.x - typical * 2
      if (newLine && current) {
        lines.push(current)
        current = null
      }
    }
    current = union(current, b)
    last = b
  }
  if (current) lines.push(current)
  return lines
}

export const maxLineGap = 1.6
export const maxSameLineGap = 4.0
export const maxWrapWidth = 0.6
export const maxBlockArea = 0.2

export interface Block {
  /** Fragment indices [start, end), consecutive in quote order. */
  start: number
  end: number
  /** Ink of the lines over the block's bounding box (0–1). */
  density: number
}

/** Splits fragments (each: its line rects) into coherent blocks. Fragments without rects end a block. Blocks
 *  over `maxBlockArea` of the page are dropped. */
export function blocks(fragments: Rect[][], page: { width: number; height: number }): Block[] {
  const heights = fragments.flatMap((f) => f.map((r) => r.h)).sort((a, b) => a - b)
  if (heights.length === 0 || page.width <= 0 || page.height <= 0) return []
  const lh = heights[Math.floor(heights.length / 2)]!
  const out: Block[] = []
  let start: number | null = null
  const close = (end: number): void => {
    if (start === null) return
    const rects = fragments.slice(start, end).flat()
    let u: Rect | null = null
    for (const r of rects) u = union(u, r)
    const area = u ? u.w * u.h : 0
    if (area <= maxBlockArea * page.width * page.height) {
      const ink = rects.reduce((s, r) => s + r.w * r.h, 0)
      out.push({ start, end, density: area > 0 ? Math.min(1, ink / area) : 1 })
    }
    start = null
  }
  for (let i = 0; i < fragments.length; i++) {
    if (fragments[i]!.length === 0) {
      close(i)
      continue
    }
    if (start !== null && !continues(fragments[i - 1]!, fragments[i]!, lh, page.width)) close(i)
    if (start === null) start = i
  }
  close(fragments.length)
  return out
}

/** Does `b` continue right after `a` on the page? */
export function continues(a: Rect[], b: Rect[], lh: number, pageWidth: number): boolean {
  const last = a[a.length - 1]
  const first = b[0]
  if (!last || !first) return false
  let ua: Rect | null = null
  for (const r of a) ua = union(ua, r)
  let ub: Rect | null = null
  for (const r of b) ub = union(ub, r)
  const vOverlap = Math.min(maxY(last), maxY(first)) - Math.max(last.y, first.y)
  if (vOverlap >= 0.5 * Math.min(last.h, first.h)) {
    return first.x >= last.x && first.x - maxX(last) <= maxSameLineGap * lh
  }
  if (!(midY(first) > midY(last) && first.y - maxY(last) <= maxLineGap * lh)) return false
  if (Math.min(maxX(ua!), maxX(ub!)) - Math.max(ua!.x, ub!.x) > 0) return true
  return first.x < last.x && last.x - first.x <= maxWrapWidth * pageWidth
}
