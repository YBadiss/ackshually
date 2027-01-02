import { type Answer, cards, type StreamEvent, type Step } from './answer-state.ts'
import type { Book, Quote } from './book.ts'
import { PageRenderer, type View } from './page-renderer.ts'
import { type Height, next } from './sheet-heights.ts'
import { Sheet } from './sheet.ts'
import { Shelf } from './shelf.ts'

/** The same as in `viewer.css`: the answer is a column beside the rulebook. */
const WIDE = '(min-width: 640px) and (orientation: landscape)'

/** What a reload brings back. */
export type ReaderPlace = { books: Book[] | null; open: boolean; branch: number | null; card: number; quote: number; height: Height; following: boolean; view: View | null }

/** Reading a rulebook with an answer: which step and quote is shown, and where the sheet, the cards and the pages stand. */
export class Reader {
  /** The books on screen; null until the rulebook is needed. */
  books: Book[] | null = null
  /** The sheet is wanted; beside the rulebook it's always there. */
  private open = false
  branch: number | null = null
  card = 0
  quote = 0
  height: Height = 'medium'
  page = 1
  column = false
  /** The pages can't be drawn sharp. */
  failed = false
  /** The rulebook follows the answer, until the reader moves it. */
  private following = true
  /** Double-tap: the quote up close, or its page at full width. */
  private close = true
  private sheet!: Sheet
  private shelf: Shelf | null = null
  private renderer: PageRenderer | null = null
  private view: View | null = null
  private root!: HTMLElement

  constructor(
    private readonly shown: () => Answer | null,
    /** The sheet has something else to say than that answer: the next one is on its way, or couldn't be had. */
    private readonly waits: () => boolean,
    /** Renders, then `place`s everything. */
    private readonly show: (animated?: boolean) => Promise<void>,
    private readonly render: () => void,
  ) {}

  begin(root: HTMLElement, signal: AbortSignal): void {
    this.root = root
    const wide = matchMedia(WIDE)
    this.column = wide.matches
    wide.addEventListener('change', () => {
      this.column = wide.matches
      if (this.column && this.height === 'full') this.height = 'medium'
      void this.show(false)
    }, { signal })
    this.sheet = new Sheet(root.querySelector<HTMLElement>('[data-sheet]')!, this.dock, (height) => this.setHeight(height), signal)
    // Beside a narrow rulebook on a big screen, the wheel still scrolls it.
    root.addEventListener('wheel', (e) => {
      if (e.target === root && !e.ctrlKey) root.querySelector('[data-scroller]')?.scrollBy(e.deltaX, e.deltaY)
    }, { passive: true, signal })
  }

  private get dock(): HTMLElement {
    return this.root.querySelector<HTMLElement>('[data-dock]')!
  }

  /** The pages are in the document. */
  mount = (scroller: HTMLElement, books: Book[], signal: AbortSignal): void => {
    const renderer = new PageRenderer(scroller, books, signal)
    this.renderer = renderer
    this.page = 1
    renderer.onError = (message) => {
      console.warn(message)
      this.failed = true
      this.render()
    }
    renderer.onUserMove = () => (this.following = false)
    renderer.onPage = (p) => {
      this.page = p
      this.render()
    }
    renderer.onDoubleTap = () => {
      if (!this.currentQuote) return
      // After moving the page by hand: back to the quote. Otherwise: quote or whole width.
      this.close = this.following ? !this.close : true
      this.following = true
      this.follow(true)
    }
    this.applyView()
    const resize = new ResizeObserver(() => void this.show(false))
    resize.observe(scroller)
    signal.addEventListener('abort', () => resize.disconnect())
  }

  private applyView(): void {
    if (!this.view || !this.renderer) return
    // Room for it, whatever the answer covers.
    this.renderer.setCovered(0, innerHeight)
    this.renderer.view = this.view
    this.view = null
  }

  // What's shown

  /** The sheet is on screen. */
  get isOpen(): boolean {
    return this.column || (this.open && (this.waits() || !!this.shown()))
  }

  /** The answer with its steps, when it is open. */
  get answer(): Answer | null {
    return this.isOpen && !this.waits() ? this.shown() : null
  }

  get steps(): Step[] {
    return this.answer ? cards(this.answer, this.branch) : []
  }

  get currentQuote(): Quote | undefined {
    return this.steps[this.card]?.quotes[this.quote]
  }

  /** The sheet covers the whole page. */
  get isFull(): boolean {
    return this.isOpen && this.height === 'full' && !this.column
  }

  /** It changes what the page shows: the sheet and the pages move to it. In between, the text fills in and nothing moves. */
  isMovedBy(e: StreamEvent): boolean {
    return e.type === 'completed' || (e.type === 'highlight' && e.target.kind === 'step' && e.target.step === this.card && e.target.index === this.quote)
  }

  /** Another answer: from its first step. */
  reset(): void {
    this.branch = null
    this.card = this.quote = 0
    this.height = 'medium'
    this.following = this.close = true
  }

  /** The answer, over the books it was asked with; only the books, without one. */
  read(books: Book[]): void {
    this.books = books
    this.open = true
    this.following = this.close = true
  }

  /** Something was asked: the sheet waits where it is, without covering the page. */
  wait(): void {
    this.open = true
    this.height = 'medium'
  }

  /** Puts the sheet, the cards and the pages where the state says. `over`: the rulebook is on screen. */
  place(over: boolean, animated: boolean): void {
    this.sheet.place(over && this.isOpen ? this.height : null, this.column, animated)
    this.shelf?.show(this.card, animated)
    this.markLongCards()
    if (over) this.follow(animated)
  }

  markLongCards(): void {
    for (const c of this.root.querySelectorAll<HTMLElement>('[data-card]')) {
      const text = c.querySelector('p')
      c.toggleAttribute('data-long', !!text && text.scrollHeight > text.clientHeight + 1)
    }
  }

  private follow(animated: boolean): void {
    // The full sheet leaves nothing of the page to centre a quote in: it waits for the sheet to come down.
    if (!this.renderer || this.isFull) return
    this.renderer.setCovered(0, this.column ? 0 : this.isOpen ? this.sheet.heights[this.height] : this.dock.offsetHeight)
    const q = this.currentQuote
    if (!q || !this.following) return
    if (this.close) this.renderer.reveal(q.page, q.rects, animated)
    else this.renderer.showPage(q.page, q.rects)
  }

  keyboard(height: number): void {
    // Talk's meeple makes room, too.
    this.root.style.setProperty('--keyboard', `${height}px`)
    this.sheet.setKeyboard(height)
  }

  // What the reader does

  setHeight(to: Height): void {
    this.height = to
    void this.show()
  }

  raise(by: 1 | -1 | 'tap'): void {
    this.setHeight(by === 'tap' ? (this.height === 'medium' ? 'full' : 'medium') : next(this.height, by))
  }

  async goTo(index: number): Promise<void> {
    const count = this.steps.length
    if (!count) return
    this.card = Math.min(count - 1, Math.max(0, index))
    this.quote = 0
    if (this.isFull) this.height = 'medium'
    this.following = this.close = true
    await this.show()
    if (this.column) this.row(this.card)?.scrollIntoView({ block: 'nearest' })
  }

  /** The whole text of a step that doesn't fit its card. */
  async more(index: number): Promise<void> {
    this.card = index
    this.height = 'full'
    await this.show()
    this.row(index)?.scrollIntoView({ block: 'nearest' })
  }

  private row(index: number): Element | null {
    return this.root.querySelector(`[data-row="${index}"]`)
  }

  toBranch(index: number | null): void {
    this.branch = index
    void this.goTo(0)
  }

  nextQuote(): void {
    this.quote = (this.quote + 1) % (this.steps[this.card]?.quotes.length || 1)
    this.following = this.close = true
    void this.show()
  }

  /** Only the page is left. */
  hide(): void {
    if (this.column) return
    const q = this.currentQuote
    this.open = false
    this.height = 'medium'
    if (q && this.following) this.renderer?.showPage(q.page, q.rects)
    void this.show()
  }

  zoomBy(factor: number): void {
    this.renderer?.zoomBy(factor)
  }

  cards(node: HTMLElement, signal: AbortSignal): void {
    this.shelf = new Shelf(node, (i) => void (i !== this.card && this.goTo(i)), signal)
  }

  /** True when the key was for the answer. */
  key(key: string): boolean {
    if (!this.answer) return false
    const by = { ArrowRight: 1, ArrowLeft: -1, ...(this.column ? { ArrowDown: 1, ArrowUp: -1 } : {}) }[key]
    if (by) void this.goTo(this.card + by)
    else if (key !== 'Escape') return false
    else if (this.height === 'full') this.setHeight('medium')
    else this.hide()
    return true
  }

  // A reload

  get kept(): ReaderPlace {
    const { books, open, branch, card, quote, height, following } = this
    return { books, open, branch, card, quote, height, following, view: this.renderer?.view ?? null }
  }

  restore({ books, open, branch, card, quote, height, following, view }: ReaderPlace): void {
    const same = this.books?.map((b) => b.id).join() === books?.map((b) => b.id).join()
    Object.assign(this, { books, open, branch, card, quote, following, view })
    this.height = this.column && height === 'full' ? 'medium' : height
    if (same) this.applyView()
  }
}
