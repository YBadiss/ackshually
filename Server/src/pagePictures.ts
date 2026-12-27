import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { mutoolCommand } from './shrink.ts'

// A picture of every page of a rulebook, for the web version: a book opens on them while PDF.js is still loading, and
// the first one is its cover. Made the first time someone opens the book, by MuPDF, a few pages at a time and one group
// at a time (one processor), the pages someone is waiting for first. Kept next to the book, and removed with it.

/** Draws these pages (1-based; 0: a small picture of the first) of the PDF as `<dir>/<page>.jpg`; false when it couldn't. */
export type PageDrawer = (pdf: string, pages: number[], dir: string) => Promise<boolean>

const WIDTH = 1000
const QUALITY = 68
/** Pages drawn by one run of the tool. */
const GROUP = 6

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
  done: Promise<void>
  finish: () => void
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
  async get(book: { id: string; pdf: string; dir: string; pageCount: number }, page: number): Promise<string | undefined> {
    if (page < 1 || page > book.pageCount) return undefined
    const drawn = this.drawn(book.dir, page)
    if (drawn) return drawn
    const file = join(book.dir, `${page}.jpg`)
    const first = Math.floor((page - 1) / GROUP) * GROUP + 1
    for (let p = 1; p <= book.pageCount; p += GROUP) if (p !== first) this.want(book, p, false)
    await this.want(book, first, true)
    return existsSync(file) ? file : undefined
  }

  /** The picture if it's there already; the book itself isn't needed. */
  drawn(dir: string, page: number): string | undefined {
    const file = join(dir, `${page}.jpg`)
    return existsSync(file) ? file : undefined
  }

  /** The small picture for lists of games. Only that: a shelf of covers doesn't draw whole books. */
  async cover(book: { id: string; pdf: string; dir: string }): Promise<string | undefined> {
    await this.want({ ...book, pageCount: 0 }, 0, true)
    return this.drawn(book.dir, 0)
  }

  private want(book: { id: string; pdf: string; dir: string; pageCount: number }, first: number, now: boolean): Promise<void> {
    const key = `${book.id} ${first}`
    if (this.failed.has(key)) return Promise.resolve()
    let g = this.groups.get(key)
    if (!g) {
      const pages = (first ? Array.from({ length: Math.min(GROUP, book.pageCount - first + 1) }, (_, i) => first + i) : [0]).filter((p) => !existsSync(join(book.dir, `${p}.jpg`)))
      if (!pages.length) return Promise.resolve()
      let finish = (): void => {}
      const done = new Promise<void>((r) => (finish = r))
      g = { key, id: book.id, pdf: book.pdf, dir: book.dir, pages, done, finish }
      this.groups.set(key, g)
      void done.then(() => this.groups.delete(key))
      this.waiting.push(g)
    }
    const at = this.waiting.indexOf(g)
    if (now && at > 0) this.waiting.unshift(...this.waiting.splice(at, 1))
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
