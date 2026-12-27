import type * as PDFJS from 'pdfjs-dist'

import { type Book, locate, type Rect } from './book.ts'

/** Where the reader is, in page widths, so it means the same on another screen size. */
export type View = { zoom: number; left: number; top: number }

type Layer = { canvas: HTMLCanvasElement; width: number }
type Page = { box: HTMLElement; holder: HTMLElement; sharp?: Layer; detail?: { canvas: HTMLCanvasElement; key: string } }
type Job = { page: number; kind: 'sharp' | 'detail'; key: string }

const PDFJS_URL = '/pdfjs/legacy/build/pdf.min.mjs'
/** Books PDF.js has open at once: each keeps its fonts and pictures in memory. */
const OPEN_BOOKS = 2
const MAX_PIXELS = 6_000_000
const MAX_ZOOM = 6
/** Pages kept sharp on each side of the visible ones. */
const AHEAD = 1
/** CSS pixels per millisecond. */
const FLICK = 2.5
/** Zooming to a quote, as in the iPhone app (Theme: `maxEvidenceZoom`, `pdfMoveDuration`). */
const MAX_QUOTE_ZOOM = 3.2
const MOVE_MS = 350

/**
 * Draws a PDF's pages into the boxes the component laid out. The browser scrolls them; this only keeps canvases
 * near the reader, over the server's picture of each page: a sharp one around the visible pages and, zoomed in, one
 * more of just what's on screen. PDF.js parses and draws in workers.
 */
export class PageRenderer {
  onError: (message: string) => void = () => {}
  /** The reader scrolled or pinched the rulebook themselves. */
  onUserMove: () => void = () => {}
  onDoubleTap: () => void = () => {}
  /** The page in the middle of the screen changed. */
  onPage: (page: number) => void = () => {}

  private readonly pages: Page[]
  private readonly content: HTMLElement
  private readonly ratios: number[]
  private pdfjs: typeof PDFJS | null = null
  private worker: PDFJS.PDFWorker | null = null
  /** By book, the one used last at the end. */
  private readonly open = new Map<number, PDFJS.PDFDocumentLoadingTask>()
  private failed = false
  private running: { job: Job; task: PDFJS.RenderTask | null } | null = null
  private zoom = 1
  /** What covers the page's top and bottom, in pixels. */
  private covered = { top: 0, bottom: 0 }
  /** The last scroll position and width: a resize is put back from them. */
  private last = { left: 0, top: 0, width: 0 }
  private move: Animation | null = null
  private settled = true
  private settleTimer = 0
  private lastMove = { top: 0, time: 0 }
  /** Scrolling too fast to read: the server's pictures are enough. */
  private flicking = false
  private current = 0

  constructor(
    private readonly scroller: HTMLElement,
    private readonly books: Book[],
    private readonly signal: AbortSignal,
  ) {
    this.content = scroller.querySelector<HTMLElement>('[data-content]')!
    this.ratios = books.flatMap((b) => b.sizes.map((s) => s.h / s.w))
    this.pages = [...scroller.querySelectorAll<HTMLElement>('[data-page]')].map((box) => ({ box, holder: box.querySelector<HTMLElement>('[data-canvases]')! }))
    scroller.addEventListener('scroll', () => this.moved(), { passive: true, signal })
    this.last.width = scroller.clientWidth
    const resize = new ResizeObserver(() => this.resized())
    resize.observe(scroller)
    signal.addEventListener('abort', () => resize.disconnect())
    this.listenForPinch()
    this.listenForTaps()
    this.start().catch((e: unknown) => this.fail(e))
  }

  /** What the answer covers. Room for it is added under the last page, so its lines can still be brought into view. */
  setCovered(top: number, bottom: number): void {
    this.covered = { top, bottom }
    this.makeRoom()
  }

  /** Zooms to the cited lines with some context, in the middle of the page left uncovered (PDFViewer.apply). No lines: the page at full width. */
  reveal(page: number, rects: Rect[], animated = true): void {
    this.stopMove()
    if (!rects.length) return this.go(page, { x: 0, y: 0, w: 1, h: 1 }, 1, animated)
    const { clientWidth, clientHeight } = this.scroller
    const x = Math.min(...rects.map((r) => r.x))
    const y = Math.min(...rects.map((r) => r.y))
    const w = Math.max(...rects.map((r) => r.x + r.w)) - x
    const h = Math.max(...rects.map((r) => r.y + r.h)) - y
    const visible = this.visibleHeight(clientHeight)
    // In shares of the page: at zoom 1 the page is as wide as the screen.
    const padded = { w: w + 2 * Math.max(0.04, w * 0.12), h: h + 2 * Math.max(0.045, h * 0.6) }
    const zoom = Math.min(MAX_QUOTE_ZOOM, Math.max(1, Math.min(1 / padded.w, visible / (padded.h * this.ratios[page - 1]! * clientWidth))))
    this.go(page, { x, y, w, h }, zoom, animated)
  }

  /** Double-tap with a quote: the page at full width, with the quote still in the middle. */
  showPage(page: number, rects: Rect[]): void {
    this.stopMove()
    const y = rects.length ? Math.min(...rects.map((r) => r.y)) : 0
    const bottom = rects.length ? Math.max(...rects.map((r) => r.y + r.h)) : 1
    this.go(page, { x: 0, y, w: 1, h: bottom - y }, 1, true)
  }

  get view(): View {
    const { scrollLeft, scrollTop, clientWidth } = this.scroller
    return { zoom: this.zoom, left: scrollLeft / clientWidth, top: scrollTop / clientWidth }
  }

  set view(v: View) {
    const { clientWidth } = this.scroller
    this.setZoom(v.zoom, v.left * clientWidth, v.top * clientWidth)
  }

  private visibleHeight(clientHeight: number): number {
    return Math.max(clientHeight - this.covered.top - this.covered.bottom, clientHeight * 0.2)
  }

  private go(page: number, box: Rect, zoom: number, animated: boolean): void {
    const { clientWidth, clientHeight } = this.scroller
    const [first, last] = this.visible()
    const grow = zoom / this.zoom
    const width = clientWidth * zoom
    const clamp = (v: number, max: number) => Math.min(Math.max(0, v), Math.max(0, max))
    const left = clamp((box.x + box.w / 2) * width - clientWidth / 2, width - clientWidth)
    const middle = this.top(page) * grow + (box.y + box.h / 2) * this.ratios[page - 1]! * width
    const top = clamp(middle - this.covered.top - this.visibleHeight(clientHeight) / 2, this.top(this.pages.length + 1) * grow + this.covered.bottom - clientHeight)
    const commit = () => this.setZoom(zoom, left, top)
    // Another page, or Reduce Motion: jump, as the app does.
    if (!animated || page < first || page > last || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit()
    const { scrollLeft, scrollTop } = this.scroller
    if (Math.abs(left - scrollLeft) < 1 && Math.abs(top - scrollTop) < 1 && Math.abs(grow - 1) < 0.001) return
    const move = this.content.animate(
      [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${scrollLeft - left}px, ${scrollTop - top}px) scale(${grow})` }],
      { duration: MOVE_MS, easing: 'ease-in-out' },
    )
    this.move = move
    move.onfinish = () => {
      this.move = null
      commit()
    }
  }

  /** Stops a move where it is, for a finger on the page or another move. */
  private stopMove(): void {
    if (!this.move) return
    const at = new DOMMatrix(getComputedStyle(this.content).transform)
    const { scrollLeft, scrollTop } = this.scroller
    this.move.onfinish = null
    this.move.cancel()
    this.move = null
    this.setZoom(this.zoom * at.a, scrollLeft - at.e, scrollTop - at.f)
  }

  /** The room under the last page. It shrinks only as far as the reader isn't using it, or the page would jump. */
  private makeRoom(top = this.scroller.scrollTop): void {
    const room = parseFloat(this.content.style.paddingBottom) || 0
    const used = Math.min(room, top + this.scroller.clientHeight - this.top(this.pages.length + 1))
    this.content.style.paddingBottom = `${Math.max(this.covered.bottom, used)}px`
  }

  /** Everything scales with the width, so the same place is at the same share of it. */
  private resized(): void {
    const { clientWidth } = this.scroller
    const { left, top, width } = this.last
    if (clientWidth && clientWidth !== width) {
      const scale = clientWidth / width
      this.stopMove()
      this.last.width = clientWidth
      this.setZoom(this.zoom, left * scale, top * scale)
    }
    this.moved()
  }

  // Layout, computed instead of measured: reading element positions while scrolling forces a layout.

  private get width(): number {
    return this.scroller.clientWidth * this.zoom
  }

  private height(page: number): number {
    return this.ratios[page - 1]! * this.width
  }

  private top(page: number): number {
    let y = 0
    for (let p = 1; p < page; p++) y += this.height(p) + this.width * 0.02
    return y
  }

  private visible(): [first: number, last: number] {
    const from = this.scroller.scrollTop
    const to = from + this.scroller.clientHeight
    let first = this.pages.length
    let last = 1
    let y = 0
    for (let p = 1; p <= this.pages.length; p++) {
      const bottom = y + this.height(p)
      if (bottom > from && y < to) {
        first = Math.min(first, p)
        last = Math.max(last, p)
      }
      y = bottom + this.width * 0.02
    }
    return [Math.min(first, last), last]
  }

  // Drawing

  private fail(e: unknown): void {
    if (this.signal.aborted) return
    this.failed = true
    this.onError(e instanceof Error ? e.message : String(e))
  }

  private async start(): Promise<void> {
    await this.loadPictures()
    const pdfjs = (await import(PDFJS_URL)) as typeof PDFJS
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/legacy/build/pdf.worker.min.mjs'
    pdfjs.GlobalWorkerOptions.rendererSrc = '/pdfjs/legacy/build/pdf.renderer.min.mjs'
    this.worker = new pdfjs.PDFWorker()
    this.signal.addEventListener('abort', () => {
      for (const task of this.open.values()) void task.destroy()
      this.worker?.destroy()
    })
    this.pdfjs = pdfjs
    this.pump()
  }

  private async page(page: number): Promise<PDFJS.PDFPageProxy> {
    const at = locate(this.books, page)
    let task = this.open.get(at.book)
    if (!task) {
      task = this.pdfjs!.getDocument({
        url: this.books[at.book]!.pdf,
        worker: this.worker!,
        // Only the parts of the file the drawn pages need.
        disableAutoFetch: true,
        disableStream: true,
        rangeChunkSize: 262_144,
        wasmUrl: '/pdfjs/wasm/',
        cMapUrl: '/pdfjs/cmaps/',
        iccUrl: '/pdfjs/iccs/',
        standardFontDataUrl: '/pdfjs/standard_fonts/',
      })
    }
    this.open.delete(at.book)
    this.open.set(at.book, task)
    if (this.open.size > OPEN_BOOKS) {
      const [oldest, unused] = this.open.entries().next().value!
      this.open.delete(oldest)
      void unused.destroy()
    }
    return (await task.promise).getPage(at.page)
  }

  /** Zooms around the middle of the screen, for the buttons. */
  zoomBy(factor: number): void {
    this.onUserMove()
    this.stopMove()
    const { clientWidth, clientHeight, scrollLeft, scrollTop } = this.scroller
    const zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * factor))
    const grow = zoom / this.zoom
    this.setZoom(zoom, (scrollLeft + clientWidth / 2) * grow - clientWidth / 2, (scrollTop + clientHeight / 2) * grow - clientHeight / 2)
  }

  /** The page in the middle of what the answer leaves uncovered. */
  private middle(): number {
    const y = this.scroller.scrollTop + this.covered.top + this.visibleHeight(this.scroller.clientHeight) / 2
    let page = 1
    while (page < this.pages.length && this.top(page + 1) <= y) page++
    return page
  }

  /** The visible page's picture, then all the others (2-6 MB a book), and only then PDF.js: they share the connection. */
  private async loadPictures(): Promise<void> {
    const pictures = [...this.content.querySelectorAll('img')]
    const loaded = (img: HTMLImageElement | undefined) => img?.decode().catch(() => {})
    await loaded(pictures[this.visible()[0] - 1])
    for (const img of pictures) img.loading = 'eager'
    await Promise.race([Promise.all(pictures.slice(0, 4).map(loaded)), new Promise((r) => setTimeout(r, 1500))])
  }

  private moved(): void {
    const now = performance.now()
    const top = this.scroller.scrollTop
    if (now > this.lastMove.time) this.flicking = Math.abs(top - this.lastMove.top) / (now - this.lastMove.time) > FLICK
    this.lastMove = { top, time: now }
    // A scroll that comes with a new width isn't the reader's: `resized` puts the old place back first.
    if (this.scroller.clientWidth === this.last.width) Object.assign(this.last, { left: this.scroller.scrollLeft, top })
    const page = this.middle()
    if (page !== this.current) this.onPage((this.current = page))
    this.settled = false
    clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => {
      this.settled = true
      this.flicking = false
      this.pump()
    }, 120)
    this.pump()
  }

  /** What to draw next: what's on screen first, then the pages around it, then the remaining previews. */
  private nextJob(): Job | null {
    const [first, last] = this.visible()
    const near: number[] = []
    for (let p = first; p <= last; p++) near.push(p)
    for (let d = 1; d <= AHEAD; d++) near.push(...[last + d, first - d].filter((p) => p >= 1 && p <= this.pages.length))
    this.evict(new Set(near))

    if (!this.flicking) {
      const width = this.sharpWidth()
      for (const p of near) {
        if (this.pages[p - 1]!.sharp?.width !== width) return { page: p, kind: 'sharp', key: String(width) }
        if (p === last && this.zoom > 1.05 && this.settled) {
          for (let v = first; v <= last; v++) {
            const key = this.detailKey()
            if (this.pages[v - 1]!.detail?.key !== key) return { page: v, kind: 'detail', key }
          }
        }
      }
    }
    return null
  }

  private sharpWidth(): number {
    return Math.round(this.scroller.clientWidth * Math.min(devicePixelRatio, 3))
  }

  private detailKey(): string {
    return `${this.zoom}|${Math.round(this.scroller.scrollLeft)}|${Math.round(this.scroller.scrollTop)}`
  }

  private pump(): void {
    if (!this.pdfjs || this.failed || this.signal.aborted) return
    const job = this.nextJob()
    if (this.running) {
      const r = this.running.job
      // A page that's needed now doesn't wait for one that has been scrolled past.
      if (job && (job.page !== r.page || job.kind !== r.kind || job.key !== r.key) && (r.kind === 'detail' || this.far(r.page))) this.running.task?.cancel()
      return
    }
    if (job) void this.draw(job)
  }

  private far(page: number): boolean {
    const [first, last] = this.visible()
    return page < first - AHEAD || page > last + AHEAD
  }

  private async draw(job: Job): Promise<void> {
    const running: NonNullable<typeof this.running> = { job, task: null }
    this.running = running
    const page = this.pages[job.page - 1]!
    try {
      const proxy = await this.page(job.page)
      const base = proxy.getViewport({ scale: 1 })
      const canvas = document.createElement('canvas')
      let transform: number[] | undefined
      let viewport: PDFJS.PageViewport
      let place = 'left:0;top:0;width:100%;height:100%'
      if (job.kind === 'detail') {
        const dpr = Math.min(devicePixelRatio, 3)
        const width = this.width
        const height = this.height(job.page)
        const x = this.scroller.scrollLeft
        const y = Math.max(0, this.scroller.scrollTop - this.top(job.page))
        const w = Math.min(this.scroller.clientWidth, width - x)
        const h = Math.min(this.scroller.clientHeight, height - y)
        viewport = proxy.getViewport({ scale: (width * dpr) / base.width })
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
        transform = [1, 0, 0, 1, -x * dpr, -y * dpr]
        place = `left:${(x / width) * 100}%;top:${(y / height) * 100}%;width:${(w / width) * 100}%;height:${(h / height) * 100}%`
      } else {
        const width = Math.min(Number(job.key), Math.sqrt((MAX_PIXELS * base.width) / base.height))
        viewport = proxy.getViewport({ scale: width / base.width })
        canvas.width = Math.round(viewport.width)
        canvas.height = Math.round(viewport.height)
      }
      canvas.dataset.kind = job.kind
      canvas.style.cssText = `position:absolute;${place}`
      running.task = proxy.render({ canvas, viewport, ...(transform ? { transform } : {}) })
      await running.task.promise
      if (this.signal.aborted) return
      if (job.kind === 'detail') {
        page.detail?.canvas.remove()
        page.detail = { canvas, key: job.key }
        page.holder.append(canvas)
      } else {
        free(page.sharp?.canvas)
        page.sharp = { canvas, width: Number(job.key) }
        page.holder.insertBefore(canvas, page.detail?.canvas ?? null)
      }
      // PDF.js keeps a drawn page's decoded pictures (tens of MB each): only worth it for a page being zoomed.
      if (job.kind !== 'detail' && this.zoom <= 1.05) proxy.cleanup()
    } catch (e) {
      if (!(e instanceof Error && e.name === 'RenderingCancelledException') && !this.signal.aborted) {
        return this.fail(e)
      }
    } finally {
      this.running = null
    }
    this.pump()
  }

  /** Frees full-size canvases away from the reader: phones cap a tab's canvas memory. */
  private evict(near: Set<number>): void {
    this.pages.forEach((page, i) => {
      if (near.has(i + 1)) return
      free(page.sharp?.canvas)
      free(page.detail?.canvas)
      const at = locate(this.books, i + 1)
      if (page.sharp) void this.open.get(at.book)?.promise.then((pdf) => pdf.getPage(at.page)).then((p) => this.running?.job.page !== i + 1 && p.cleanup(), () => {})
      delete page.sharp
      delete page.detail
    })
  }

  // Pinch: the column follows the fingers with a transform, then takes its new width when they lift.

  private listenForPinch(): void {
    let start: { distance: number; zoom: number; x: number; y: number } | null = null
    let scale = 1
    let mid = { x: 0, y: 0 }
    const middle = (t: TouchList) => {
      const box = this.scroller.getBoundingClientRect()
      return { x: (t[0]!.clientX + t[1]!.clientX) / 2 - box.left, y: (t[0]!.clientY + t[1]!.clientY) / 2 - box.top }
    }
    const distance = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY)
    const { signal } = this

    this.scroller.addEventListener('touchstart', (e) => {
      this.stopMove()
      if (e.touches.length !== 2) return
      e.preventDefault()
      mid = middle(e.touches)
      start = { distance: distance(e.touches), zoom: this.zoom, x: this.scroller.scrollLeft + mid.x, y: this.scroller.scrollTop + mid.y }
      scale = 1
    }, { passive: false, signal })

    this.scroller.addEventListener('touchmove', (e) => {
      if (!start || e.touches.length !== 2) return
      e.preventDefault()
      scale = Math.min(MAX_ZOOM, Math.max(1, (start.zoom * distance(e.touches)) / start.distance)) / start.zoom
      mid = middle(e.touches)
      const x = mid.x + this.scroller.scrollLeft - start.x * scale
      const y = mid.y + this.scroller.scrollTop - start.y * scale
      this.content.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
    }, { passive: false, signal })

    // On a computer, a pinch on the trackpad arrives as a wheel with ctrl.
    this.scroller.addEventListener('wheel', (e) => {
      this.onUserMove()
      this.stopMove()
      if (!e.ctrlKey) return
      e.preventDefault()
      const box = this.scroller.getBoundingClientRect()
      const at = { x: e.clientX - box.left, y: e.clientY - box.top }
      const zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * Math.exp(-e.deltaY / 100)))
      const grow = zoom / this.zoom
      this.setZoom(zoom, (this.scroller.scrollLeft + at.x) * grow - at.x, (this.scroller.scrollTop + at.y) * grow - at.y)
    }, { passive: false, signal })

    const end = () => {
      if (!start) return
      const { x, y, zoom } = start
      start = null
      this.setZoom(zoom * scale, x * scale - mid.x, y * scale - mid.y)
    }
    this.scroller.addEventListener('touchend', end, { signal })
    this.scroller.addEventListener('touchcancel', end, { signal })
  }

  private listenForTaps(): void {
    const { scroller, signal } = this
    let down: { x: number; y: number; t: number } | null = null
    let tapped: { x: number; y: number; t: number } | null = null
    let moved = false
    scroller.addEventListener('touchstart', (e) => {
      const t = e.touches[0]!
      down = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: e.timeStamp } : null
      moved = false
    }, { passive: true, signal })
    scroller.addEventListener('touchmove', (e) => {
      const t = e.touches[0]!
      if (moved || (down && Math.hypot(t.clientX - down.x, t.clientY - down.y) < 8)) return
      moved = true
      down = null
      this.onUserMove()
    }, { passive: true, signal })
    scroller.addEventListener('touchend', (e) => {
      const tap = down && e.timeStamp - down.t < 250 ? down : null
      down = null
      const double = tap && tapped && tap.t - tapped.t < 400 && Math.hypot(tap.x - tapped.x, tap.y - tapped.y) < 40
      tapped = double ? null : tap
      if (!double) return
      e.preventDefault()
      doubled = e.timeStamp
      this.onDoubleTap()
    }, { signal })
    // A mouse, or a browser that kept the second tap to itself.
    let doubled = -Infinity
    scroller.addEventListener('dblclick', (e) => e.timeStamp - doubled > 500 && this.onDoubleTap(), { signal })
  }

  private setZoom(zoom: number, left: number, top: number): void {
    this.zoom = zoom
    this.content.style.transform = ''
    this.content.style.width = `${zoom * 100}%`
    this.makeRoom(top)
    this.scroller.scrollTo({ left, top, behavior: 'instant' })
    for (const p of this.pages) {
      free(p.detail?.canvas)
      delete p.detail
    }
    this.moved()
  }
}

function free(canvas: HTMLCanvasElement | undefined): void {
  if (!canvas) return
  canvas.remove()
  canvas.width = canvas.height = 0
}
