import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { mutoolCommand } from './shrink.ts'

// A picture of every page of a rulebook, for the web version: a book opens on them while PDF.js is still loading, and
// the first one is its cover. Made by MuPDF once the book is here, before anyone opens it: two pages at a time and one
// run at a time (one processor), the pages someone is waiting for first. Kept next to the book, and removed with it.

/** Draws these pages (1-based; 0: a small picture of the first) of the PDF as `<dir>/<page>.jpg`; false when it couldn't. */
export type PageDrawer = (pdf: string, pages: number[], dir: string) => Promise<boolean>

const WIDTH = 1000
const QUALITY = 68
/** Pages drawn by one run of the tool: few, as whoever waits for one gets it when the run ends. */
const GROUP = 2

const SCRIPT = new URL('./pagePictures.mutool.js', import.meta.url).pathname

export function mutoolDrawer(o: { bin: string; memoryBytes: number; timeoutMs?: number }): PageDrawer {
  return (pdf, pages, dir) => {
    const [cmd, argv] = mutoolCommand(o.bin, ['run', SCRIPT, pdf, dir, String(WIDTH), String(QUALITY), ...pages.map(String)], o.memoryBytes)
    const [c, a] = process.platform === 'linux' ? ['nice', ['-n', '10', cmd, ...argv]] : [cmd, argv]
    return new Promise((resolve) => execFile(c as string, a as string[], { timeout: o.timeoutMs ?? 60_000, killSignal: 'SIGKILL' }, (e) => resolve(!e)))
  }
}

interface Group {
  key: string
  id: string
  pdf: string
  dir: string
  pages: number[]
  /** Someone is waiting for it. */
  now: boolean
  done: Promise<void>
  finish: () => void
}

interface Book {
  id: string
  pdf: string
  dir: string
  pageCount: number
}

export class PagePictures {
  private readonly draw: PageDrawer
  private readonly log: (fields: Record<string, unknown>) => void
  private readonly waiting: Group[] = []
  private readonly groups = new Map<string, Group>()
  /** Groups that failed: not tried again until the server restarts. */
  private readonly failed = new Set<string>()
  private busy = false

  constructor(draw: PageDrawer, log: (fields: Record<string, unknown>) => void) {
    this.draw = draw
    this.log = log
  }

  /** The picture's file once it's there; undefined when it can't be made. The book's other pages follow. */
  async get(book: Book, page: number): Promise<string | undefined> {
    if (page < 1 || page > book.pageCount) return undefined
    const drawn = this.drawn(book.dir, page)
    if (drawn) return drawn
    const file = join(book.dir, `${page}.jpg`)
    const first = Math.floor((page - 1) / GROUP) * GROUP + 1
    const asked = this.want(book, first, true)
    void this.ahead(book)
    await asked
    return existsSync(file) ? file : undefined
  }

  /** Draws what's missing of the book while nobody waits for anything else; resolves at its end. */
  async ahead(book: Book): Promise<void> {
    await Promise.all([this.want(book, 0, false), ...Array.from({ length: Math.ceil(book.pageCount / GROUP) }, (_, i) => this.want(book, i * GROUP + 1, false))])
  }

  /** The picture if it's there already; the book itself isn't needed. */
  drawn(dir: string, page: number): string | undefined {
    const file = join(dir, `${page}.jpg`)
    return existsSync(file) ? file : undefined
  }

  /** The small picture for lists of games. Only that: a shelf of covers doesn't draw whole books. */
  async cover(book: Omit<Book, 'pageCount'>): Promise<string | undefined> {
    await this.want({ ...book, pageCount: 0 }, 0, true)
    return this.drawn(book.dir, 0)
  }

  private want(book: Book, first: number, now: boolean): Promise<void> {
    const key = `${book.id} ${first}`
    if (this.failed.has(key)) return Promise.resolve()
    let g = this.groups.get(key)
    if (!g) {
      const pages = (first ? Array.from({ length: Math.min(GROUP, book.pageCount - first + 1) }, (_, i) => first + i) : [0]).filter((p) => !existsSync(join(book.dir, `${p}.jpg`)))
      if (!pages.length) return Promise.resolve()
      let finish = (): void => {}
      const done = new Promise<void>((r) => (finish = r))
      g = { key, id: book.id, pdf: book.pdf, dir: book.dir, pages, now: false, done, finish }
      this.groups.set(key, g)
      void done.then(() => this.groups.delete(key))
      this.waiting.push(g)
    }
    const at = this.waiting.indexOf(g)
    // After those already waited for: a browser asks for the page on screen, then for the ones below it.
    if (now && !g.now && at >= 0) this.waiting.splice(this.waiting.filter((x) => x.now).length, 0, ...this.waiting.splice(at, 1))
    g.now ||= now
    void this.next()
    return g.done
  }

  private async next(): Promise<void> {
    if (this.busy) return
    const g = this.waiting.shift()
    if (!g) return
    this.busy = true
    const started = Date.now()
    let ok = false
    try {
      // Removed meanwhile: nothing to draw.
      if (existsSync(g.pdf)) {
        await mkdir(g.dir, { recursive: true })
        const tmp = await mkdtemp(join(g.dir, 'tmp-'))
        try {
          ok = await this.draw(g.pdf, g.pages, tmp)
          // Whole pictures only; a run that failed half-way keeps what it finished but the last one.
          const drawn = g.pages.filter((p) => existsSync(join(tmp, `${p}.jpg`)))
          for (const p of ok ? drawn : drawn.slice(0, -1)) await rename(join(tmp, `${p}.jpg`), join(g.dir, `${p}.jpg`))
        } finally {
          await rm(tmp, { recursive: true, force: true })
        }
      }
    } catch {
      ok = false
    }
    if (!ok) this.failed.add(g.key)
    this.log({ event: ok ? 'pages_drawn' : 'pages_failed', id: g.id.slice(0, 12), first: g.pages[0], count: g.pages.length, durationMs: Date.now() - started })
    this.busy = false
    g.finish()
    void this.next()
  }
}
