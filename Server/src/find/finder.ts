import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, rmSync } from 'node:fs'
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { detectLanguage, type BookLanguage } from '../language.ts'
import { mutoolCommand } from '../shrink.ts'
import { type DownloadOptions, downloadPDF, Refused } from './download.ts'
import { ourFile, type Picks } from './picks.ts'
import type { Result } from './search.ts'
import { foundTitle } from './title.ts'

// Finding a game's rulebooks (decisions 2026-12-28 and 2027-01-01): our own list of links (picks.ts), then a web search
// when the list doesn't have the game. Each PDF they give is downloaded and opened
// here, so that only files that work are shown, with their first page and page count. They stay in a temporary folder
// while the search is on screen: one that's added becomes a book like an uploaded one, the rest go. Whoever searched
// refers to a file by its hash, never by an address: nobody can make the server fetch one of their choosing.

export interface Found {
  /** sha256 of the file: the book's id once added. */
  id: string
  title: string
  /** The site it's from, without `www.`; `ackshually` for a book we wrote. */
  site: string
  pages: number
  /** From its first pages: null when they don't have enough text (a scan). */
  language: BookLanguage
  /** Its place in the search's results: they arrive as they're ready. */
  rank: number
}

/** Opens a PDF: its page count and first pages' text, and pictures of the first page in `dir`; null when it can't. */
export type Inspector = (pdf: string, dir: string) => Promise<{ pages: number; texts: string[] } | null>

const SCRIPT = new URL('./found.mutool.js', import.meta.url).pathname

export function mutoolInspector(o: { bin: string; memoryBytes: number }): Inspector {
  return (pdf, dir) => {
    const [cmd, argv] = mutoolCommand(o.bin, ['run', SCRIPT, pdf, dir], o.memoryBytes)
    return new Promise((resolve) =>
      execFile(cmd, argv, { timeout: 15_000, killSignal: 'SIGKILL', maxBuffer: 1 << 20 }, (e, out) => {
        try {
          const read = JSON.parse(out) as { pages: number; texts: string[] }
          resolve(!e && read.pages > 0 ? read : null)
        } catch {
          resolve(null)
        }
      }),
    )
  }
}

export interface FinderDeps {
  search: (game: string, language: string, signal: AbortSignal) => Promise<Result[]>
  /** Our own list, looked up first. */
  picks?: (game: string, language: string) => Picks
  inspect: Inspector
  /** Its own folder: emptied at the start. */
  dir: string
  maxBytes: number
  log: (fields: Record<string, unknown>) => void
  isAllowedAddress?: DownloadOptions['isAllowedAddress']
  /** How long found files stay. */
  keepMs?: number
}

/** Shown at most. */
export const MAX_FOUND = 5
const DOWNLOADS = 4
const DOWNLOAD_MS = 25_000
const KEEP_MS = 30 * 60_000
/** Searches kept per person. */
export const MAX_SEARCHES = 3

interface Search {
  dir: string
  abort: AbortController
  files: Map<string, string>
  timer?: NodeJS.Timeout
}

export class Finder {
  private readonly deps: FinderDeps
  /** Each person's last searches, oldest first: one on the phone doesn't end one on the computer. */
  private readonly searches = new Map<string, Search[]>()
  private inspecting: Promise<unknown> = Promise.resolve()

  constructor(deps: FinderDeps) {
    this.deps = deps
    rmSync(deps.dir, { recursive: true, force: true })
  }

  /**
   * Searches and calls `found` for each rulebook as it's ready. Those in another language are held back, and only
   * shown when there are none in the one asked for. A game on our list is not searched for, unless its links fail.
   */
  async find(client: string, game: string, language: string, found: (f: Found) => void, signal: AbortSignal): Promise<{ shown: number; searched: boolean }> {
    const mine = this.searches.get(client) ?? []
    for (const old of mine.slice(0, Math.max(0, mine.length - MAX_SEARCHES + 1))) this.drop(client, old)
    const search: Search = { dir: join(this.deps.dir, randomUUID()), abort: new AbortController(), files: new Map() }
    this.searches.set(client, [...(this.searches.get(client) ?? []), search])
    search.timer = setTimeout(() => this.drop(client, search), this.deps.keepMs ?? KEEP_MS)
    search.timer.unref()
    const stop = AbortSignal.any([signal, search.abort.signal])
    /** Five are shown: the downloads under way aren't needed. */
    const enough = new AbortController()
    const downloads = AbortSignal.any([stop, enough.signal])
    const started = Date.now()
    const picks = this.deps.picks?.(game, language) ?? { exact: false, results: [] }
    /** The list's first, then the search's: a book's rank is its place here. */
    const results: (Result & { language?: string })[] = [...picks.results]
    const left: Record<string, number> = {}
    const others: Found[] = []
    const texts = new Set<string>()
    let shown = 0
    let next = 0
    const worker = async (): Promise<void> => {
      while (next < results.length && shown < MAX_FOUND && !stop.aborted) {
        const rank = next++
        try {
          const f = await this.check(search, results[rank]!, rank, game, texts, downloads)
          if (stop.aborted || shown >= MAX_FOUND) return
          if (f.language !== null && f.language !== 'multi' && f.language !== language) others.push(f)
          else {
            shown++
            found(f)
            if (shown === MAX_FOUND) enough.abort()
          }
        } catch (e) {
          if (downloads.aborted) return
          const why = e instanceof Refused ? e.reason : 'error'
          left[why] = (left[why] ?? 0) + 1
        }
      }
    }
    const check = (): Promise<unknown> => Promise.all(Array.from({ length: DOWNLOADS }, worker))
    await check()
    const picked = shown
    const searched = !stop.aborted && shown < MAX_FOUND && !(picks.exact && shown > 0)
    if (searched) {
      try {
        const known = new Set(picks.results.map((r) => r.url))
        results.push(...(await this.deps.search(game, language, stop)).filter((r) => !known.has(r.url)))
      } catch (e) {
        if (!shown) throw e
      }
      await check()
    }
    if (!shown && !stop.aborted) {
      for (const f of others.sort((a, b) => a.rank - b.rank).slice(0, MAX_FOUND)) {
        shown++
        found(f)
      }
    }
    this.deps.log({ event: 'find', client, language, results: results.length, picked, searched, shown, otherLanguage: others.length, left, durationMs: Date.now() - started })
    // Given up while files were still arriving.
    if (stop.aborted) {
      this.drop(client, search)
      await rm(search.dir, { recursive: true, force: true })
    }
    return { shown, searched }
  }

  private async check(search: Search, result: Result & { language?: string }, rank: number, game: string, seen: Set<string>, signal: AbortSignal): Promise<Found> {
    const dir = join(search.dir, String(rank))
    await mkdir(dir, { recursive: true })
    const pdf = join(dir, 'book.pdf')
    // Only our list names our own files: a search's results are always downloaded.
    const ours = result.language ? ourFile(result.url) : undefined
    if (ours) await copyFile(ours, pdf)
    else await downloadPDF(result.url, pdf, { maxBytes: this.deps.maxBytes, maxRedirects: 5, timeoutMs: DOWNLOAD_MS, isAllowedAddress: this.deps.isAllowedAddress, signal, listed: result.language !== undefined })
    // One at a time: the server has one processor.
    const run = this.inspecting.then(() => (signal.aborted ? null : this.deps.inspect(pdf, dir)))
    this.inspecting = run.catch(() => {})
    const read = await run
    if (!read) throw new Refused('not_pdf', 'unreadable')
    const id = await hashOf(pdf)
    // The same book on two sites, often saved again: the same words on as many pages.
    const words = read.texts.join(' ').replace(/\s+/g, '')
    const same = words.length > 200 ? `${read.pages} ${words}` : id
    if (seen.has(id) || seen.has(same)) throw new Refused('twice')
    seen.add(id).add(same)
    search.files.set(id, dir)
    // What's on our list was looked at: its name and language are known.
    const { title, language } = result.language ? { title: result.title, language: result.language as BookLanguage } : { title: foundTitle(result, game), language: detectLanguage(read.texts) }
    return { id, title, site: ours ? 'ackshually' : new URL(result.url).hostname.replace(/^www\./, ''), pages: read.pages, language, rank }
  }

  /** The first page of a file this person's search found: small (0) or big (1); undefined when it's gone. */
  async picture(client: string, id: string, size: number): Promise<Buffer | undefined> {
    const dir = this.folder(client, id)
    return dir ? readFile(join(dir, `${size}.jpg`)).catch(() => undefined) : undefined
  }

  async pdf(client: string, id: string): Promise<Buffer | undefined> {
    const dir = this.folder(client, id)
    return dir ? readFile(join(dir, 'book.pdf')).catch(() => undefined) : undefined
  }

  forget(client: string): void {
    for (const s of this.searches.get(client) ?? []) this.drop(client, s)
  }

  private folder(client: string, id: string): string | undefined {
    return this.searches.get(client)?.findLast((s) => s.files.has(id))?.files.get(id)
  }

  private drop(client: string, s: Search): void {
    const left = (this.searches.get(client) ?? []).filter((x) => x !== s)
    if (left.length) this.searches.set(client, left)
    else this.searches.delete(client)
    clearTimeout(s.timer)
    s.abort.abort()
    void rm(s.dir, { recursive: true, force: true }).catch(() => {})
  }

  close(): void {
    for (const c of [...this.searches.keys()]) this.forget(c)
  }
}

async function hashOf(file: string): Promise<string> {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(file)) h.update(chunk as Buffer)
  return h.digest('hex')
}
