import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Rulebooks on disk (docs/index-report.md): what the server keeps of a book between restarts and after it leaves
// the in-memory store, so the app doesn't upload it again every evening and its index is built once. Per book id
// (the sha256 of the bytes the app sent): `<id>.pdf` (the bytes the engine reads: shrunk, then OCR'd), `<id>.json`
// (its OCR outcome and language), `<id>.index.json` (its rule index and glossary) and `<id>.pages/` (pictures of its
// pages). A book unused for `days` days is removed (its PDF's modification time is its last use).

const isID = (id: string): boolean => /^[0-9a-f]{64}$/.test(id)

export class BookDisk {
  readonly dir: string
  private readonly maxAgeMs: number
  private readonly now: () => number
  private readonly touched = new Map<string, number>()

  constructor(dir: string, days: number, now: () => number = Date.now) {
    this.dir = dir
    this.maxAgeMs = days * 86_400_000
    this.now = now
    mkdirSync(dir, { recursive: true })
  }

  private path(id: string, ext: string): string {
    if (!isID(id)) throw new Error('bad book id')
    return join(this.dir, `${id}${ext}`)
  }

  private write(path: string, data: Uint8Array | string): void {
    const tmp = `${path}.tmp-${process.pid}`
    writeFileSync(tmp, data)
    renameSync(tmp, path)
  }

  private readJSON<T>(path: string): T | undefined {
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as T
    } catch {
      return undefined
    }
  }

  /** The book's file, for tools that read it themselves. */
  file(id: string): string {
    return this.path(id, '.pdf')
  }

  /** Where the pictures of its pages go (pagePictures.ts). */
  picturesDir(id: string): string {
    return this.path(id, '.pages')
  }

  ids(): string[] {
    return readdirSync(this.dir).flatMap((f) => /^([0-9a-f]{64})\.pdf$/.exec(f)?.[1] ?? [])
  }

  has(id: string): boolean {
    return existsSync(this.path(id, '.pdf'))
  }

  readPDF(id: string): Uint8Array | undefined {
    try {
      const pdf = new Uint8Array(readFileSync(this.path(id, '.pdf')))
      this.touch(id)
      return pdf
    } catch {
      return undefined
    }
  }

  writePDF(id: string, pdf: Uint8Array): void {
    this.write(this.path(id, '.pdf'), pdf)
    this.touched.set(id, this.now())
  }

  /** One of the book's files as it is, for the archive (bookArchive.ts). Doesn't count as a use. */
  read(id: string, part: '.pdf' | '.json' | '.index.json'): Uint8Array | undefined {
    try {
      return new Uint8Array(readFileSync(this.path(id, part)))
    } catch {
      return undefined
    }
  }

  /** The same file, back from the archive. */
  writePart(id: string, part: '.pdf' | '.json' | '.index.json', bytes: Uint8Array): void {
    this.write(this.path(id, part), bytes)
  }

  /** Marks the book used (at most once an hour per book). */
  touch(id: string): void {
    const t = this.now()
    if (t - (this.touched.get(id) ?? 0) < 3_600_000) return
    this.touched.set(id, t)
    try {
      utimesSync(this.path(id, '.pdf'), new Date(t), new Date(t))
    } catch {
      // gone meanwhile
    }
  }

  readMeta<T>(id: string): T | undefined {
    return this.readJSON<T>(this.path(id, '.json'))
  }

  writeMeta(id: string, meta: unknown): void {
    if (this.has(id)) this.write(this.path(id, '.json'), JSON.stringify(meta))
  }

  /** Sets some of the book's meta fields (its OCR outcome, its language), keeping the others. */
  updateMeta(id: string, fields: Record<string, unknown>): void {
    this.writeMeta(id, { ...(this.readMeta<Record<string, unknown>>(id) ?? {}), ...fields })
  }

  readIndex<T>(id: string): T | undefined {
    return this.readJSON<T>(this.path(id, '.index.json'))
  }

  writeIndex(id: string, index: unknown): void {
    if (this.has(id)) this.write(this.path(id, '.index.json'), JSON.stringify(index))
  }

  /** Nobody has the book any more: forget everything about it. */
  delete(id: string): void {
    for (const ext of ['.pdf', '.json', '.index.json']) rmSync(this.path(id, ext), { force: true })
    // Its pictures may still be being drawn: moved aside first, so nothing lands in the folder while it is emptied.
    const pictures = this.picturesDir(id)
    if (existsSync(pictures)) {
      const gone = `${pictures}.gone`
      rmSync(gone, { recursive: true, force: true })
      renameSync(pictures, gone)
      rmSync(gone, { recursive: true, force: true, maxRetries: 3, retryDelay: 10 })
    }
    this.touched.delete(id)
  }

  /** Removes books unused for longer than `days` that `mayExpire`. Returns the ids removed. */
  sweep(mayExpire: (id: string) => boolean = () => true): string[] {
    const cutoff = this.now() - this.maxAgeMs
    const removed: string[] = []
    for (const f of readdirSync(this.dir)) {
      const full = join(this.dir, f)
      let mtime: number
      try {
        mtime = statSync(full).mtimeMs
      } catch {
        continue
      }
      if (mtime >= cutoff) continue
      const book = /^([0-9a-f]{64})\.pdf$/.exec(f)
      if (book) {
        if (!mayExpire(book[1]!)) continue
        this.delete(book[1]!)
        removed.push(book[1]!)
      } else if (/^glossary-[0-9a-f]+\.json$/.test(f) /* one per set of books, until December 2026 */ || f.includes('.tmp-')) {
        rmSync(full, { force: true })
      }
    }
    return removed
  }
}
