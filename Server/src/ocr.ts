import type { OcrEngine } from '../../Engine/src/ocr/ocr.ts'
import { addTextLayer, checkPages } from '../../Engine/src/ocr/textLayer.ts'

// Server-side OCR (spec S2, §7, #56). Each uploaded rulebook is checked once; when pages have no real text layer
// (scans, photos, outlined text, mis-mapped glyphs) they are OCR'd in the background and written into a copy of
// the PDF as an invisible text layer. The copy replaces the upload under the same id (the upload's sha256), so
// page selection, the document sent to the model and highlight placement read the scanned pages like any other.
//
// One book at a time (OCR is CPU-bound); the book a client is looking at (its status was asked for last) goes
// first. A book that is removed (DELETE, or dropped from the cache) has its OCR cancelled.

export type OcrState =
  /** Detection hasn't run yet. */
  | 'checking'
  /** Pages need OCR; waiting for its turn. */
  | 'queued'
  | 'reading'
  /** OCR finished; `pages` pages got a text layer. */
  | 'done'
  /** Every page already has real text (or is blank). */
  | 'none'
  | 'failed'
  /** OCR is off on this server. */
  | 'off'

export interface OcrStatus {
  state: OcrState
  /** Pages that need OCR. */
  pages: number
  /** Of those, pages read so far. */
  done: number
  /** The words read on the book's first `leadPages` pages, once those of them that need OCR are read ('' when none
   *  does). The app's rulebook sorter (S14) waits for it to name a scanned book at import, not for the whole book. */
  firstPages?: string
}

/** Pages read for `firstPages`, and how much of their text is kept (as RulebookSorter.File). */
export const leadPages = 2
export const firstPagesLimit = 1500

interface Job {
  id: string
  pdf: Uint8Array
  status: OcrStatus
  pages: number[]
  /** OCR'd text of the lead pages read so far. */
  lead: Map<number, string>
  wanted: number
  added: number
  abort: AbortController
}

export interface OcrQueueOptions {
  engine: OcrEngine | null
  /** The OCR'd copy of book `id` is ready. */
  onDone: (id: string, pdf: Uint8Array) => void
  /** The book's OCR is over (any outcome but a cancel): it can be indexed, and its outcome kept. */
  onFinished?: (id: string, status: OcrStatus) => void
  log: (fields: Record<string, unknown>) => void
  now?: () => number
}

export class OcrQueue {
  private readonly jobs = new Map<string, Job>()
  /** Finished books keep their outcome (until removed), so a re-upload of the same bytes isn't read again. */
  private readonly finished = new Map<string, OcrStatus>()
  private running: Job | null = null
  private readonly o: OcrQueueOptions
  private readonly now: () => number
  private seq = 0
  /** Settles when the queue is idle (tests). */
  private idleWaiters: (() => void)[] = []

  constructor(o: OcrQueueOptions) {
    this.o = o
    this.now = o.now ?? Date.now
  }

  get enabled(): boolean {
    return this.o.engine !== null
  }

  status(id: string): OcrStatus {
    if (!this.o.engine) return { state: 'off', pages: 0, done: 0 }
    const j = this.jobs.get(id)
    return j ? { ...j.status } : (this.finished.get(id) ?? { state: 'checking', pages: 0, done: 0 })
  }

  /** A new upload: checked, and queued when it has pages to read. No-op when known. */
  add(id: string, pdf: Uint8Array): void {
    if (!this.o.engine || this.jobs.has(id) || this.finished.has(id)) return
    this.jobs.set(id, {
      id,
      pdf,
      status: { state: 'checking', pages: 0, done: 0 },
      pages: [],
      lead: new Map(),
      wanted: 0,
      added: this.seq++,
      abort: new AbortController(),
    })
    this.pump()
  }

  /** A book whose OCR finished before (kept on disk): its outcome, without reading it again. */
  restore(id: string, status: OcrStatus): void {
    if (!this.o.engine || this.jobs.has(id)) return
    this.finished.set(id, status)
  }

  /** A client is looking at this book: it goes first. */
  want(id: string): void {
    const j = this.jobs.get(id)
    if (j) j.wanted = this.now()
  }

  /** The book is gone: stop reading it. */
  cancel(id: string): void {
    const j = this.jobs.get(id)
    if (j) {
      j.abort.abort()
      this.jobs.delete(id)
    }
    this.finished.delete(id)
  }

  /** Resolves once nothing is checking, queued or reading. */
  idle(): Promise<void> {
    if (this.jobs.size === 0 && !this.running) return Promise.resolve()
    return new Promise((r) => this.idleWaiters.push(r))
  }

  private next(): Job | undefined {
    let best: Job | undefined
    for (const j of this.jobs.values()) {
      if (!best || j.wanted > best.wanted || (j.wanted === best.wanted && j.added < best.added)) best = j
    }
    return best
  }

  private pump(): void {
    if (this.running) return
    const j = this.next()
    if (!j) {
      const w = this.idleWaiters
      this.idleWaiters = []
      for (const r of w) r()
      return
    }
    this.running = j
    void this.process(j).finally(() => {
      this.running = null
      setImmediate(() => this.pump())
    })
  }

  private async process(j: Job): Promise<void> {
    const started = this.now()
    const finish = (s: OcrStatus): void => {
      if (this.jobs.get(j.id) !== j) return
      this.jobs.delete(j.id)
      const done = j.status.firstPages === undefined ? s : { ...s, firstPages: j.status.firstPages }
      this.finished.set(j.id, done)
      this.o.onFinished?.(j.id, done)
    }
    // Pages are read in order, so the first ones come within seconds of the book's turn.
    const leadNeeded = (): number[] => j.pages.filter((p) => p <= leadPages)
    const leadText = (): string | undefined =>
      leadNeeded().every((p) => j.lead.has(p))
        ? leadNeeded().map((p) => j.lead.get(p)).join('\n').slice(0, firstPagesLimit)
        : undefined
    try {
      if (j.status.state === 'checking') {
        const checks = await checkPages(j.pdf)
        j.pages = checks.filter((c) => c.needsOcr).map((c) => c.page)
        if (j.pages.length === 0) return finish({ state: 'none', pages: 0, done: 0 })
        j.status = { state: 'queued', pages: j.pages.length, done: 0, ...(leadNeeded().length ? {} : { firstPages: '' }) }
        this.o.log({ event: 'ocr_queued', id: j.id.slice(0, 12), pages: j.pages.length, of: checks.length })
        // Back in line: another book may be wanted more.
        if (this.next() !== j) return
      }
      j.status = { ...j.status, state: 'reading' }
      const r = await addTextLayer(j.pdf, j.pages, {
        engine: this.o.engine!,
        signal: j.abort.signal,
        onPage: (done, _total, read) => {
          if (read.page <= leadPages) j.lead.set(read.page, read.text)
          const firstPages = j.status.firstPages ?? leadText()
          j.status = { ...j.status, done, ...(firstPages === undefined ? {} : { firstPages }) }
        },
      })
      if (j.abort.signal.aborted || this.jobs.get(j.id) !== j) return
      if (r.pdf !== j.pdf) this.o.onDone(j.id, r.pdf)
      finish({ state: 'done', pages: j.pages.length, done: j.pages.length })
      this.o.log({
        event: 'ocr_done',
        id: j.id.slice(0, 12),
        pages: j.pages.length,
        words: r.pages.reduce((n, p) => n + p.words, 0),
        ms: this.now() - started,
      })
    } catch (e) {
      if (j.abort.signal.aborted) return
      finish({ state: 'failed', pages: j.pages.length, done: j.status.done })
      this.o.log({ event: 'ocr_failed', id: j.id.slice(0, 12), error: String(e) })
    }
  }
}
