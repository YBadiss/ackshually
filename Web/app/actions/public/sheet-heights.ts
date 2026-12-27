// The answer sheet's three heights and who gets a finger's drag. Numbers in, decisions out: `sheet.ts` moves the DOM.

export type Height = 'collapsed' | 'medium' | 'full'
export type Heights = Record<Height, number>
export const ORDER: Height[] = ['collapsed', 'medium', 'full']

/** Page kept visible above the full sheet. */
const TOP_GAP = 56
/** The medium sheet leaves at least this share of the screen to the rulebook. */
const PAGE_SHARE = 0.36
const MIN_STEP = 48
/** Pixels per millisecond: a release faster than this is a flick. */
const FLICK = 0.35
/** A finger moves this far before its gesture is decided. */
const SLOP = 4

/** `header` and `body` are the content's own heights; `dock` is the ask field at the bottom. */
export function heightsFor(m: { screen: number; safeTop: number; safeBottom: number; header: number; body: number; dock: number }): Heights {
  const full = Math.max(m.screen - m.safeTop - TOP_GAP, MIN_STEP * 3)
  const collapsed = Math.min(m.header + m.safeBottom, full - 2 * MIN_STEP)
  const medium = Math.min(m.header + m.body + m.dock, m.screen * (1 - PAGE_SHARE), full - MIN_STEP)
  return { collapsed, medium: Math.max(medium, collapsed + MIN_STEP), full }
}

/** Where a released sheet goes. `velocity` is px/ms, up positive. A flick goes to the next height that way. */
export function settle(shown: number, velocity: number, h: Heights): Height {
  if (velocity > FLICK) return ORDER.find((k) => h[k] > shown + 1) ?? 'full'
  if (velocity < -FLICK) return ORDER.findLast((k) => h[k] < shown - 1) ?? 'collapsed'
  return ORDER.reduce((best, k) => (Math.abs(h[k] - shown) < Math.abs(h[best] - shown) ? k : best))
}

export type TrailPoint = { y: number; t: number }

/** The finger's speed as it lifts, px/ms, up positive: over its last 100 ms of moving, or none if it rested first. */
export function releaseVelocity(trail: TrailPoint[], lifted: number): number {
  const last = trail.at(-1)
  if (!last || lifted - last.t > 90) return 0
  const first = trail.findLast((p) => last.t - p.t >= 100) ?? trail[0]!
  return last.t > first.t ? (first.y - last.y) / (last.t - first.t) : 0
}

/** The sheet follows the finger between its heights, and resists past them. */
export function dragged(from: number, up: number, h: Heights): number {
  const to = from + up
  if (to > h.full) return h.full + (to - h.full) * 0.15
  if (to < h.collapsed) return h.collapsed - (h.collapsed - to) * 0.25
  return to
}

export type Claim = 'undecided' | 'sheet' | 'content'

/** Whether a finger on the sheet moves the sheet, or is left to the browser (scrolling the text, swiping the cards). */
export function claim(g: { dx: number; dy: number; onHeader: boolean; height: Height; scrollTop: number }): Claim {
  if (Math.hypot(g.dx, g.dy) < SLOP) return 'undecided'
  if (Math.abs(g.dx) > Math.abs(g.dy)) return 'content'
  if (g.onHeader || g.height !== 'full') return 'sheet'
  return g.dy > 0 && g.scrollTop <= 0 ? 'sheet' : 'content'
}

export const next = (h: Height, by: 1 | -1): Height => ORDER[Math.min(2, Math.max(0, ORDER.indexOf(h) + by))]!
