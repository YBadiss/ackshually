import type * as PDFJS from 'pdfjs-dist'

import type { Rect } from './book.ts'

type Layer = { canvas: HTMLCanvasElement; width: number }
type Page = { box: HTMLElement; holder: HTMLElement; sharp?: Layer; detail?: { canvas: HTMLCanvasElement; key: string } }
type Job = { page: number; kind: 'sharp' | 'detail'; key: string }

const PDFJS_URL = '/pdfjs/legacy/build/pdf.min.mjs'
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

  private readonly pages: Page[]
  private readonly content: HTMLElement
  private readonly ratios: number[]
  private pdf: PDFJS.PDFDocumentProxy | null = null
  private running: { job: Job; task: PDFJS.RenderTask | null } | null = null
  private zoom = 1
  private move: Animation | null = null
  private settled = true
  private settleTimer = 0
  private lastMove = { top: 0, time: 0 }
  /** Scrolling too fast to read: the server's pictures are enough. */
  private flicking = false

  constructor(
    private readonly scroller: HTMLElement,
    sizes: { w: number; h: number }[],
    href: string,
    private readonly signal: AbortSignal,
  ) {
    this.content = scroller.querySelector<HTMLElement>('[data-content]')!
    this.ratios = sizes.map((s) => s.h / s.w)
    this.pages = [...scroller.querySelectorAll<HTMLElement>('[data-page]')].map((box) => ({ box, holder: box.querySelector<HTMLElement>('[data-canvases]')! }))
    scroller.addEventListener('scroll', () => this.moved(), { passive: true, signal })
    const resize = new ResizeObserver(() => this.moved())
    resize.observe(scroller)
    signal.addEventListener('abort', () => resize.disconnect())
    this.listenForPinch()
    this.open(href).catch((e: unknown) => this.onError(e instanceof Error ? e.message : String(e)))
  }

  /** Zooms to the cited lines with some context, in the part of the screen above `covered` (PDFViewer.apply). */
  reveal(page: number, rects: Rect[], covered: number): void {
    this.move?.finish()
    const { clientWidth, clientHeight } = this.scroller
    const ratio = this.ratios[page - 1]!
    const x = Math.min(...rects.map((r) => r.x))
    const y = Math.min(...rects.map((r) => r.y))
    const w = Math.max(...rects.map((r) => r.x + r.w)) - x
    const h = Math.max(...rects.map((r) => r.y + r.h)) - y
    const visible = Math.max(clientHeight - covered, clientHeight * 0.2)
    // In shares of the page: at zoom 1 the page is as wide as the screen.
    const padded = { w: w + 2 * Math.max(0.04, w * 0.12), h: h + 2 * Math.max(0.045, h * 0.6) }
    const zoom = Math.min(MAX_QUOTE_ZOOM, Math.max(1, Math.min(1 / padded.w, visible / (padded.h * ratio * clientWidth))))

    const [first, last] = this.visible()
    const grow = zoom / this.zoom
    const width = clientWidth * zoom
    const clamp = (v: number, max: number) => Math.min(Math.max(0, v), Math.max(0, max))
    const left = clamp((x + w / 2) * width - clientWidth / 2, width - clientWidth)
    const top = clamp(this.top(page) * grow + (y + h / 2) * ratio * width - visible / 2, this.top(this.pages.length + 1) * grow - clientHeight)
    const commit = () => this.setZoom(zoom, left, top)
    // Another page, or Reduce Motion: jump, as the app does.
    if (page < first || page > last || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit()
    const move = this.content.animate(
      [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${this.scroller.scrollLeft - left}px, ${this.scroller.scrollTop - top}px) scale(${grow})` }],
      { duration: MOVE_MS, easing: 'ease-in-out' },
    )
    this.move = move
    move.onfinish = () => {
      this.move = null
      commit()
    }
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

  private async open(href: string): Promise<void> {
    await this.loadPictures()
    const pdfjs = (await import(PDFJS_URL)) as typeof PDFJS
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/legacy/build/pdf.worker.min.mjs'
    pdfjs.GlobalWorkerOptions.rendererSrc = '/pdfjs/legacy/build/pdf.renderer.min.mjs'
    const params = new URLSearchParams(location.search)
    const loading = pdfjs.getDocument({
      url: href,
      // Only the parts of the file the drawn pages need.
      disableAutoFetch: true,
      disableStream: true,
      rangeChunkSize: 262_144,
      wasmUrl: '/pdfjs/wasm/',
      cMapUrl: '/pdfjs/cmaps/',
      iccUrl: '/pdfjs/iccs/',
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      disableWorkerRendering: params.has('mainthread'),
    })
    this.signal.addEventListener('abort', () => void loading.destroy())
    this.pdf = await loading.promise
    this.pump()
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
    if (!this.pdf || this.signal.aborted) return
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
      const proxy = await this.pdf!.getPage(job.page)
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
        this.onError(e instanceof Error ? e.message : String(e))
        return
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
      if (page.sharp && this.pdf) void this.pdf.getPage(i + 1).then((p) => this.running?.job.page !== i + 1 && p.cleanup())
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
      this.move?.finish()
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

    const end = () => {
      if (!start) return
      const { x, y, zoom } = start
      start = null
      this.setZoom(zoom * scale, x * scale - mid.x, y * scale - mid.y)
    }
    this.scroller.addEventListener('touchend', end, { signal })
    this.scroller.addEventListener('touchcancel', end, { signal })
  }

  private setZoom(zoom: number, left: number, top: number): void {
    this.zoom = zoom
    this.content.style.transform = ''
    this.content.style.width = `${zoom * 100}%`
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
