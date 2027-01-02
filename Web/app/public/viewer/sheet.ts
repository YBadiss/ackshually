import { type Height, type Heights, type TrailPoint, claim, dragged, heightsFor, next, releaseVelocity, settle } from './sheet-heights.ts'

const MOVE = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Moves the answer sheet and the ask field at its foot. Both only ever get a transform: the rulebook under them is
 * never laid out again. The sheet is as tall as its full height all the time, and slides.
 */
export class Sheet {
  heights: Heights = { collapsed: 0, medium: 0, full: 0 }
  /** Null: no answer, only the ask bar. */
  private at: Height | null = null
  private shown = 0
  private body = 0
  /** The header and the body, as last measured. */
  private content = 0
  private checking = false
  private keyboard = 0
  /** A column beside the rulebook: CSS places it and it doesn't move. */
  private column = false
  private drag: { from: number; startX: number; startY: number; claim: 'undecided' | 'sheet' | 'content'; onHeader: boolean; trail: TrailPoint[] } | null = null
  private wheeled = 0

  constructor(
    private readonly sheet: HTMLElement,
    private readonly dock: HTMLElement,
    private readonly onSettle: (height: Height) => void,
    private readonly signal: AbortSignal,
  ) {
    this.listenToTouch()
    this.listenToMouse()
  }

  private part(name: string): HTMLElement {
    return this.sheet.querySelector<HTMLElement>(`[data-${name}]`)!
  }

  get dragging(): boolean {
    return this.drag?.claim === 'sheet'
  }

  /** Measures the content and goes to `height`. While a finger holds the sheet, it only remembers. */
  place(height: Height | null, column: boolean, animated: boolean): void {
    const appearing = this.at === null && height !== null
    this.at = height
    this.column = column
    this.measure(appearing)
    if (this.dragging && height) return
    if (appearing) this.move(0, false)
    this.move(height ? this.heights[height] : 0, animated)
  }

  setKeyboard(height: number): void {
    if (height === this.keyboard) return
    this.keyboard = height
    this.sheet.style.setProperty('--keyboard', `${height}px`)
    if (!this.dragging) this.move(this.shown, true)
  }

  private measure(appearing = false): void {
    const style = getComputedStyle(this.sheet)
    const header = this.part('header').offsetHeight
    // Asked again, it waits at the very height it had.
    const checking = this.sheet.dataset.turn === 'checking'
    if (!checking || !this.checking) this.sheet.toggleAttribute('data-waits', checking && !appearing && this.content > 0)
    this.checking = checking
    const waits = this.sheet.hasAttribute('data-waits')
    const body = this.part('body').offsetHeight
    // Full shows a list where the cards were: medium keeps the height it had with the cards.
    // While an answer is on its way the sheet may make room, but never shrinks: it settles once, when it's done.
    if (waits) this.body = this.content - header
    else if (this.sheet.dataset.height !== 'full' && body) this.body = this.sheet.ariaBusy === 'true' ? Math.max(this.body, body) : body
    this.content = this.body && header + this.body
    this.heights = heightsFor({
      screen: this.sheet.offsetParent?.clientHeight ?? document.documentElement.clientHeight,
      safeTop: parseFloat(style.getPropertyValue('scroll-margin-top')) || 0,
      safeBottom: parseFloat(style.getPropertyValue('scroll-margin-bottom')) || 0,
      header,
      body: this.body || 220,
      dock: this.dock.offsetHeight,
    })
    this.sheet.style.setProperty('--full', `${this.heights.full}px`)
    this.sheet.style.setProperty('--dock', `${this.dock.offsetHeight}px`)
  }

  private move(shown: number, animated: boolean): void {
    this.shown = shown
    const { full, medium } = this.heights
    // The keyboard lifts the sheet by its height, as far as the sheet can go.
    const lifted = shown ? Math.max(shown, Math.min(full, shown + this.keyboard)) : 0
    const transition = animated && !reducedMotion() ? MOVE : 'none'
    if (this.column) {
      this.sheet.style.transform = ''
    } else {
      if (transition === 'none' || this.sheet.style.transition === 'none') void this.sheet.offsetHeight
      this.sheet.style.transition = transition
      this.sheet.style.transform = `translateY(${full - lifted}px)`
    }
    // Below medium the ask field leaves with the sheet's foot; it isn't part of the collapsed sheet.
    const away = this.at && !this.column ? Math.min(this.dock.offsetHeight, Math.max(0, medium - shown)) : 0
    this.dock.style.transition = transition
    this.dock.style.transform = `translateY(${away - this.keyboard}px)`
    this.dock.toggleAttribute('inert', this.at === 'collapsed' && !this.column && !this.dragging)
  }

  // Dragging

  private begin(x: number, y: number, t: number, onHeader: boolean): void {
    this.drag = { from: this.shown, startX: x, startY: y, claim: 'undecided', onHeader, trail: [{ y, t }] }
  }

  /** True when the sheet takes the move. */
  private moveTo(x: number, y: number, t: number): boolean {
    const d = this.drag
    if (!d || !this.at || this.column) return false
    if (d.claim === 'undecided') {
      d.claim = claim({ dx: x - d.startX, dy: y - d.startY, onHeader: d.onHeader, height: this.at, scrollTop: this.part('scroll').scrollTop })
      if (d.claim !== 'sheet') return false
      // Caught while moving: it stops under the finger.
      const now = new DOMMatrix(getComputedStyle(this.sheet).transform).m42
      d.from = this.heights.full - now
      // What the finger did before the drag was decided isn't jumped over, up to a touch screen's own tolerance.
      d.startY += Math.max(-15, Math.min(15, y - d.startY))
      const field = document.activeElement
      if (field instanceof HTMLElement && this.dock.contains(field)) field.blur()
    }
    if (d.claim !== 'sheet') return false
    d.trail.push({ y, t })
    if (d.trail.length > 12) d.trail.shift()
    this.move(dragged(d.from, d.startY - y, this.heights), false)
    return true
  }

  private end(t: number): void {
    const d = this.drag
    this.drag = null
    if (d?.claim !== 'sheet') return
    this.onSettle(settle(this.shown, releaseVelocity(d.trail, t), this.heights))
  }

  private listenToTouch(): void {
    const { sheet, signal } = this
    const header = this.part('header')
    sheet.addEventListener('touchstart', (e) => {
      if (e.touches.length > 1) return
      const t = e.touches[0]!
      this.begin(t.clientX, t.clientY, e.timeStamp, header.contains(e.target as Node))
    }, { passive: true, signal })
    sheet.addEventListener('touchmove', (e) => {
      const t = e.touches[0]!
      if (this.moveTo(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault()
    }, { passive: false, signal })
    sheet.addEventListener('touchend', (e) => this.end(e.timeStamp), { signal })
    sheet.addEventListener('touchcancel', (e) => this.end(e.timeStamp), { signal })
  }

  private listenToMouse(): void {
    const { sheet, signal } = this
    const header = this.part('header')
    header.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      const moves = new AbortController()
      let moved = false
      this.begin(e.clientX, e.clientY, e.timeStamp, true)
      window.addEventListener('pointermove', (m) => { moved = this.moveTo(m.clientX, m.clientY, m.timeStamp) || moved }, { signal: moves.signal })
      const up = (u: PointerEvent) => {
        moves.abort()
        this.end(u.timeStamp)
        // The button under a drag isn't clicked by it.
        if (moved) window.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true, signal: AbortSignal.timeout(50) })
      }
      window.addEventListener('pointerup', up, { signal: moves.signal })
      window.addEventListener('pointercancel', up, { signal: moves.signal })
    }, { signal })
    // The wheel, below the full height, raises or lowers the sheet by one.
    sheet.addEventListener('wheel', (e) => {
      if (!this.at || this.column || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const top = this.part('scroll').scrollTop <= 0
      if (this.at === 'full' && !(top && e.deltaY < 0)) return
      const quiet = e.timeStamp - this.wheeled > 250
      this.wheeled = e.timeStamp
      if (quiet) this.onSettle(next(this.at, e.deltaY > 0 ? 1 : -1))
    }, { passive: true, signal })
  }
}
