import type { OcrStatus } from './ocr.ts'

// A book is read before its first question (docs/decisions/2027-01-02-read-first.md): its index is built, and its scanned
// pages have their words. Both start as soon as the book is here, side by side. This is what the apps show meanwhile.

/** Parts of books (20 pages each) read by the model at the same time, over all the books: each holds its PDF in memory. */
export const PARTS_AT_ONCE = 6
/** When the model didn't answer: again after these pauses, then the reader decides ("Try Again"). */
export const RETRY_MS = [5_000, 30_000]

const PART_PAGES = 20
const PART_SECONDS = 15
/** A scanned page, until this book's own pace is known. */
const SCAN_SECONDS = 2

export interface Reading {
  state: 'reading' | 'ready' | 'failed'
  /** The book's. */
  pages: number
  /** About how long is left, in seconds: a guess, for words ("about 2 minutes"), never a countdown. 0 once over. */
  seconds: number
}

/** About how long until the book is read. `since`: seconds since its index was started. */
export function secondsLeft(o: { pages: number; indexed: boolean; since: number; ocr: OcrStatus }): number {
  const rounds = Math.ceil(Math.ceil(o.pages / PART_PAGES) / PARTS_AT_ONCE)
  const index = o.indexed ? 0 : rounds * PART_SECONDS - o.since
  const scans = (o.ocr.pages - o.ocr.done) * (o.ocr.done ? Math.max(1, o.since / o.ocr.done) : SCAN_SECONDS)
  // Late: still not over.
  return Math.round(Math.max(5, index, scans))
}

/** Lets `size` pieces of work through at a time, in the order they came. */
export class Turns {
  private free: number
  private readonly waiting: (() => void)[] = []

  constructor(size: number) {
    this.free = size
  }

  readonly take = async <T>(work: () => Promise<T>): Promise<T> => {
    if (this.free > 0) this.free--
    else await new Promise<void>((r) => this.waiting.push(r))
    try {
      return await work()
    } finally {
      const next = this.waiting.shift()
      if (next) next()
      else this.free++
    }
  }
}
