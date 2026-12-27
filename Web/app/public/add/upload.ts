// Sends the picked PDFs, two at a time. XMLHttpRequest, because `fetch` can't say how much has been sent.

import type { NewBook } from './batch.ts'

const AT_ONCE = 2
/** The server's limit (its `maxPDFBytes`, and nginx's). */
export const MAX_MB = 150

export type Failure = 'not_pdf' | 'too_big' | 'unreadable' | 'signed_out' | 'lost'

export class Uploads {
  private readonly files = new Map<NewBook, File>()
  private readonly running = new Map<NewBook, XMLHttpRequest>()
  private pausedUntil = 0

  constructor(
    private readonly on: {
      change(): void
      arrived(b: NewBook, id: string, language: string | null): void
      failed(b: NewBook, why: Failure): void
    },
  ) {}

  add(b: NewBook, file: File): void {
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return this.on.failed(b, 'not_pdf')
    if (file.size > MAX_MB * 1024 * 1024) return this.on.failed(b, 'too_big')
    this.files.set(b, file)
    this.pump()
  }

  cancel(b: NewBook): void {
    this.files.delete(b)
    const r = this.running.get(b)
    this.running.delete(b)
    r?.abort()
    this.pump()
  }

  cancelAll(): void {
    this.files.clear()
    for (const b of [...this.running.keys()]) this.cancel(b)
  }

  private pump(): void {
    const wait = this.pausedUntil - Date.now()
    if (wait > 0) return void setTimeout(() => this.pump(), wait)
    for (const [b, file] of this.files) {
      if (this.running.size >= AT_ONCE) break
      if (!this.running.has(b)) this.send(b, file)
    }
    this.on.change()
  }

  private send(b: NewBook, file: File): void {
    const r = new XMLHttpRequest()
    this.running.set(b, r)
    b.state = 'sending'
    b.share = 0
    r.open('PUT', '/books')
    r.setRequestHeader('content-type', 'application/pdf')
    r.responseType = 'json'
    r.upload.onprogress = (e) => {
      b.share = e.loaded / e.total
      this.on.change()
    }
    r.upload.onload = () => {
      b.state = 'preparing'
      this.on.change()
    }
    const end = (after: () => void) => {
      if (this.running.get(b) !== r) return // Cancelled.
      this.running.delete(b)
      after()
      this.pump()
    }
    const fail = (why: Failure) => {
      this.files.delete(b)
      this.on.failed(b, why)
    }
    r.onload = () =>
      end(() => {
        const { id, language } = (r.response ?? {}) as { id?: string; language?: string | null }
        if (r.status === 429) {
          // Many books at once: the server takes a few a minute from each person.
          b.state = 'waiting'
          this.pausedUntil = Date.now() + 1000 * Math.min(60, Number(r.getResponseHeader('retry-after')) || 5)
        } else if (r.status === 200 && id) {
          this.files.delete(b)
          this.on.arrived(b, id, language ?? null)
        } else fail(r.status === 422 ? 'unreadable' : r.status === 413 ? 'too_big' : r.status === 401 ? 'signed_out' : 'lost')
      })
    r.onerror = () => end(() => fail('lost'))
    r.send(file)
  }
}
