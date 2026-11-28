import type { PageText, Rect } from '../pdf/page.ts'
import { type NormalizedText, normalize, normalizeString, originalRange, wordStarts } from '../text/normalize.ts'
import { fragments as findFragments, type Fragment, words } from './fragments.ts'
import { blocks, lineRects } from './layout.ts'

// Port of Core's QuoteMatcher: quote → highlight rects on the page text layer (spec §4).
//
// Differences from the Swift matcher, because PDFium indexes geometry like the text:
// - no GlyphLocator: a character's box is `boxes[i]`, so there is no mapping to correlate and no piecewise
//   fallback. `geometryScore` is 1 when the rects were located, null otherwise.
// - text the reader can't see as a passage gets no rects (the page is shown instead): lines set under
//   `minLineHeight` points (labels inside illustrations, table figures on a card, text hidden under artwork)
//   and ranges where more than `maxMissingBoxes` of the glyphs have no box (rotated text). PDFKit's geometry
//   usually failed on such text anyway, which is what the regression set's "not located" entries record.

/** Normalized 0–1, origin top-left. */
export interface NormalizedBox {
  x: number
  y: number
  w: number
  h: number
}

export type MatchLayout = 'continuous' | 'fragments' | 'partial'

export interface MatchFragment {
  text: string
  rects: NormalizedBox[]
  geometryScore: number | null
}

export interface QuoteMatch {
  page: number
  errorRate: number
  rects: NormalizedBox[]
  matchedText: string
  geometryScore: number | null
  layout: MatchLayout
  coverage: number
  fragments: MatchFragment[]
  layoutScore: number | null
}

export type MatchOutcome =
  | { kind: 'matched'; match: QuoteMatch }
  | { kind: 'matched_other_page'; match: QuoteMatch; claimedPage: number }
  | { kind: 'not_matched'; bestErrorRate: number | null; reason: string }

export const outcomeMatch = (o: MatchOutcome): QuoteMatch | null => (o.kind === 'not_matched' ? null : o.match)

/** bench's kinds: continuous | fragments | partial | other_page | not_matched. */
export function outcomeKind(o: MatchOutcome): string {
  if (o.kind === 'matched') return o.match.layout
  return o.kind === 'matched_other_page' ? 'other_page' : 'not_matched'
}

const breakOrSpace = new Set([' ', '\t', '\n', '\r', '\u00a0', '\ufffc', '\u2028', '\u2029'])
const isBreakOrSpace = (c: string): boolean => breakOrSpace.has(c)

export class QuoteMatcher {
  maxErrorRate = 0.12
  layoutTolerant = true
  minFragmentCoverage = 0.85
  partialMinFragmentChars = 30
  partialMinFragmentWords = 6
  partialMinCoverage = 0.3
  /** Points (= font size: PDFium boxes are one em tall). Rulebook body text is 8–11 pt. */
  static minLineHeight = 5.5
  static maxMissingBoxes = 0.2

  private readonly pages: PageText[]
  private readonly cache = new Map<number, NormalizedText>()

  constructor(pages: PageText[]) {
    this.pages = pages
  }

  get pageCount(): number {
    return this.pages.length
  }

  normalized(page: number): NormalizedText | null {
    if (page < 1 || page > this.pages.length) return null
    let n = this.cache.get(page)
    if (!n) {
      n = normalize(this.pages[page - 1]!.chars)
      this.cache.set(page, n)
    }
    return n
  }

  hasTextLayer(page: number): boolean {
    return (this.normalized(page)?.chars.length ?? 0) > 40
  }

  /** The claimed page first, then its neighbours, then the whole document. */
  match(quote: string, claimed: number): MatchOutcome {
    const qn = normalizeString(quote)
    const q = qn.chars
    if (q.length < 4) return { kind: 'not_matched', bestErrorRate: null, reason: 'quote too short' }
    let best: number | null = null
    const order = [claimed]
    for (const d of [1, -1]) if (claimed + d >= 1 && claimed + d <= this.pageCount) order.push(claimed + d)
    for (let p = 1; p <= Math.max(this.pageCount, 1); p++) if (!order.includes(p)) order.push(p)
    for (const p of order) {
      if (p < 1 || p > this.pageCount) continue
      const text = this.normalized(p)
      if (!text || text.chars.length === 0) continue
      const r = bestSubstring(q, text.chars)
      if (!r) continue
      best = Math.min(best ?? r.err, r.err)
      if (r.err <= this.maxErrorRate) {
        const m = this.buildMatch(p, text, r.lo, r.hi, r.err)
        return p === claimed ? { kind: 'matched', match: m } : { kind: 'matched_other_page', match: m, claimedPage: claimed }
      }
    }
    const ws = wordStarts(qn)
    for (const p of order.slice(0, 3)) {
      if (!this.layoutTolerant || p < 1 || p > this.pageCount) continue
      const m = this.fragmentMatch(q, ws, p, p === claimed)
      if (!m) continue
      return p === claimed ? { kind: 'matched', match: m } : { kind: 'matched_other_page', match: m, claimedPage: claimed }
    }
    if (claimed < 1 || claimed > Math.max(this.pageCount, 1)) {
      return { kind: 'not_matched', bestErrorRate: best, reason: `page ${claimed} out of range` }
    }
    if (!this.hasTextLayer(claimed)) return { kind: 'not_matched', bestErrorRate: best, reason: `no text layer on p.${claimed}` }
    return { kind: 'not_matched', bestErrorRate: best, reason: best !== null ? `best error ${Math.round(best * 100)}%` : 'no text' }
  }

  /** First candidate page (in order) whose text contains `quote` within `maxErrorRate`. */
  locate(quote: string, candidates: number[]): number | null {
    const q = normalizeString(quote).chars
    if (q.length < 4) return null
    const seen = new Set<number>()
    for (const p of candidates) {
      if (p < 1 || p > this.pageCount || seen.has(p)) continue
      seen.add(p)
      const text = this.normalized(p)
      if (!text || text.chars.length === 0) continue
      const r = bestSubstring(q, text.chars)
      if (r && r.err <= this.maxErrorRate) return p
    }
    return null
  }

  /** Line rects (points) of source characters [start, end) of a page; null when not located. */
  private locateRange(page: PageText, start: number, end: number): Rect[] | null {
    const chars: Rect[] = []
    let glyphs = 0
    for (let i = start; i < end; i++) {
      if (isBreakOrSpace(page.chars[i]!)) continue
      glyphs++
      const b = page.boxes[i]
      if (b) chars.push(b)
    }
    if (glyphs === 0 || 1 - chars.length / glyphs > QuoteMatcher.maxMissingBoxes) return null
    const lines = lineRects(chars)
    if (lines.length === 0 || lines.some((l) => l.h < QuoteMatcher.minLineHeight)) return null
    return lines
  }

  private normalizedBoxes(page: PageText, rects: Rect[]): NormalizedBox[] {
    return rects.map((r) => ({ x: r.x / page.width, y: r.y / page.height, w: r.w / page.width, h: r.h / page.height }))
  }

  fragmentMatch(q: Int32Array, ws: boolean[], pageNo: number, allowPartial: boolean): QuoteMatch | null {
    const text = this.normalized(pageNo)
    const page = this.pages[pageNo - 1]
    if (!text || !page) return null
    const found = findFragments(q, ws, text.chars)
    if (found.length === 0) return null
    const total = found.reduce((s, f) => s + (f.qHi - f.qLo), 0)
    const isLong = (f: Fragment): boolean =>
      f.qHi - f.qLo >= this.partialMinFragmentChars && words(f.qLo, f.qHi, ws) >= this.partialMinFragmentWords
    const hasLong = found.some(isLong)
    if (!(total / q.length >= this.minFragmentCoverage || (allowPartial && hasLong))) return null

    const located = found.map((f) => {
      const [s, e] = originalRange(text, f.tLo, f.tHi)
      const piece = page.chars.slice(s, e).join('')
      const points = this.locateRange(page, s, e) ?? []
      const match: MatchFragment = {
        text: piece,
        rects: this.normalizedBoxes(page, points),
        geometryScore: points.length > 0 ? 1 : null,
      }
      return { fragment: f, points, match }
    })
    const bs = blocks(located.map((l) => l.points), page)
    const covered = (b: { start: number; end: number }): number =>
      located.slice(b.start, b.end).reduce((s, l) => s + (l.fragment.qHi - l.fragment.qLo), 0)
    let bestBlock = bs[0]
    for (const b of bs) if (covered(b) > covered(bestBlock!)) bestBlock = b
    if (!bestBlock) return null
    const parts = located.slice(bestBlock.start, bestBlock.end)
    const coverage = covered(bestBlock) / q.length
    let layout: MatchLayout
    if (coverage >= this.minFragmentCoverage && parts.length > 1) {
      layout = 'fragments'
    } else {
      if (!(allowPartial && parts.some((p) => isLong(p.fragment)) && coverage >= this.partialMinCoverage)) return null
      layout = 'partial'
    }
    const errors = parts.reduce((s, p) => s + p.fragment.errors, 0)
    const scores = parts.map((p) => p.match.geometryScore).filter((s): s is number => s !== null)
    return {
      page: pageNo,
      errorRate: Math.min(1, 1 - coverage + errors / q.length),
      rects: parts.flatMap((p) => p.match.rects),
      matchedText: parts.map((p) => p.match.text).join(' … '),
      geometryScore: scores.length > 0 ? Math.min(...scores) : null,
      layout,
      coverage,
      fragments: parts.map((p) => p.match),
      layoutScore: bestBlock.density,
    }
  }

  private buildMatch(pageNo: number, text: NormalizedText, lo: number, hi: number, err: number): QuoteMatch {
    const page = this.pages[pageNo - 1]!
    const [s, e] = originalRange(text, lo, hi)
    const lines = this.locateRange(page, s, e)
    return {
      page: pageNo,
      errorRate: err,
      rects: lines ? this.normalizedBoxes(page, lines) : [],
      matchedText: page.chars.slice(s, e).join(''),
      geometryScore: lines ? 1 : null,
      layout: 'continuous',
      coverage: 1,
      fragments: [],
      layoutScore: null,
    }
  }

  /** SPEC §3: a figure box must be inside the page and not degenerate; whole-page boxes are flagged. */
  static checkBox(b: NormalizedBox): 'ok' | 'out_of_page' | 'degenerate' | 'whole_page' {
    const eps = 0.02
    if (b.x < -eps || b.y < -eps || b.x + b.w > 1 + eps || b.y + b.h > 1 + eps) return 'out_of_page'
    if (b.w < 0.02 || b.h < 0.02) return 'degenerate'
    if (b.w * b.h > 0.85) return 'whole_page'
    return 'ok'
  }
}

/** Approximate substring match (Sellers): min edit distance of `q` against any substring of `t`. */
export function bestSubstring(q: Int32Array, t: Int32Array): { lo: number; hi: number; err: number } | null {
  const m = q.length
  const n = t.length
  if (m === 0 || n === 0) return null
  if (n >= m) {
    const first = q[0]
    outer: for (let i = 0; i <= n - m; i++) {
      if (t[i] !== first) continue
      for (let k = 1; k < m; k++) if (t[i + k] !== q[k]) continue outer
      return { lo: i, hi: i + m, err: 0 }
    }
  }
  let prev = new Int32Array(n + 1)
  let prevStart = new Int32Array(n + 1)
  for (let j = 0; j <= n; j++) prevStart[j] = j
  let cur = new Int32Array(n + 1)
  let curStart = new Int32Array(n + 1)
  for (let i = 1; i <= m; i++) {
    cur[0] = i
    curStart[0] = 0
    const qc = q[i - 1]
    for (let j = 1; j <= n; j++) {
      const sub = prev[j - 1]! + (qc === t[j - 1] ? 0 : 1)
      const del = prev[j]! + 1
      const ins = cur[j - 1]! + 1
      if (sub <= del && sub <= ins) {
        cur[j] = sub
        curStart[j] = prevStart[j - 1]!
      } else if (del <= ins) {
        cur[j] = del
        curStart[j] = prevStart[j]!
      } else {
        cur[j] = ins
        curStart[j] = curStart[j - 1]!
      }
    }
    ;[prev, cur] = [cur, prev]
    ;[prevStart, curStart] = [curStart, prevStart]
  }
  let bestJ = 1
  for (let j = 1; j <= n; j++) if (prev[j]! < prev[bestJ]!) bestJ = j
  const start = Math.min(prevStart[bestJ]!, bestJ - 1)
  return { lo: start, hi: bestJ, err: prev[bestJ]! / m }
}
