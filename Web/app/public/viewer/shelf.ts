import { reducedMotion } from './sheet.ts'

/** The step cards: the browser scrolls and snaps them; this reports the card a swipe lands on, and brings one into view. */
export class Shelf {
  private index = 0
  private touching = false
  /** Set while the shelf scrolls by itself: passing cards aren't choices. */
  private going = false
  private timer = 0

  constructor(
    private readonly node: HTMLElement,
    private readonly onChoose: (index: number) => void,
    signal: AbortSignal,
  ) {
    node.addEventListener('touchstart', () => { this.touching = true; this.going = false }, { passive: true, signal })
    for (const type of ['touchend', 'touchcancel'] as const) {
      node.addEventListener(type, () => { this.touching = false; this.scrolled() }, { passive: true, signal })
    }
    node.addEventListener('wheel', () => (this.going = false), { passive: true, signal })
    node.addEventListener('scroll', () => this.scrolled(), { passive: true, signal })
    node.addEventListener('scrollend', () => (this.going = false), { signal })
    // Turned phone, or shown again after the full sheet's list: same card, no animation.
    const resize = new ResizeObserver(() => this.show(this.index, false))
    resize.observe(node)
    signal.addEventListener('abort', () => resize.disconnect())
  }

  show(index: number, animated: boolean): void {
    // A swiped card is already on its way: scrolling there too would fight the browser's own snap.
    if (animated && index === this.index) return
    this.index = index
    if (!this.node.offsetWidth || this.touching) return
    const left = this.left(index)
    if (Math.abs(left - this.node.scrollLeft) < 1) return
    this.going = true
    this.node.scrollTo({ left, behavior: animated && !reducedMotion() ? 'smooth' : 'instant' })
    this.rest()
  }

  private left(index: number): number {
    const card = this.node.children[index] as HTMLElement | undefined
    return card ? card.offsetLeft - (this.node.clientWidth - card.offsetWidth) / 2 : 0
  }

  /** For browsers without `scrollend`, and scrolls that turn out not to move. */
  private rest(): void {
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => (this.going = false), 400)
  }

  private scrolled(): void {
    if (this.going) return this.rest()
    // A finger can still change its mind; once it lifts, the card past half-way is the one the snap goes to.
    if (this.touching || !this.node.offsetWidth) return
    const at = this.node.scrollLeft
    let nearest = this.index
    for (let i = 0; i < this.node.children.length; i++) if (Math.abs(this.left(i) - at) < Math.abs(this.left(nearest) - at)) nearest = i
    if (nearest === this.index) return
    this.index = nearest
    this.onChoose(nearest)
  }
}
