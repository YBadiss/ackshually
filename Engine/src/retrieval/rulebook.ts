import type { Evidence } from '../answer/contract.ts'
import { QuoteMatcher } from '../match/quoteMatcher.ts'
import { type PageText, pageString } from '../pdf/page.ts'
import { assemblePDF, readPages } from '../pdf/pdfium.ts'
import {
  excerptNote,
  originalPage,
  PageIndex,
  type PageSelection,
  type PageSelectionOptions,
  fullSelection,
  resolveModelPage,
} from './pageIndex.ts'

// Port of Core's RulebookIndex: a parsed rulebook (per-page text and geometry from PDFium), its BM25 index, a
// quote locator on the same text layer, and excerpt builders. Immutable once built.

export class RulebookIndex {
  readonly pdf: Uint8Array
  readonly pages: PageText[]
  readonly pageTexts: string[]
  readonly headings: string[]
  readonly index: PageIndex
  readonly matcher: QuoteMatcher

  constructor(pdf: Uint8Array, pages: PageText[]) {
    this.pdf = pdf
    this.pages = pages
    this.pageTexts = pages.map(pageString)
    this.headings = headings(pages)
    this.index = new PageIndex(this.pageTexts, this.headings)
    this.matcher = new QuoteMatcher(pages)
  }

  static async open(pdf: Uint8Array): Promise<RulebookIndex> {
    return new RulebookIndex(pdf, await readPages(pdf))
  }

  get pageCount(): number {
    return this.pages.length
  }

  select(question: string, history: { question: string; answer?: { steps: { evidence: Evidence[] }[] } | null }[], o: PageSelectionOptions): PageSelection {
    const pinned = [...new Set(history.flatMap((t) => t.answer?.steps.flatMap((s) => s.evidence.map((e) => e.page)) ?? []))].sort((a, b) => a - b)
    return this.index.select(question, history.map((t) => t.question), pinned, o)
  }

  selection(pages: number[]): PageSelection {
    const p = [...new Set(pages.filter((x) => x >= 1 && x <= this.pageCount))].sort((a, b) => a - b)
    if (p.length === 0 || p.length === this.pageCount) return fullSelection(this.pageCount, p.length === 0 ? 'no valid pages' : null)
    return { pages: p, pageCount: this.pageCount, ranked: [], pinned: [], confidence: 1, isFullDocument: false, reason: null }
  }

  /** Original page for one piece of excerpt evidence: the page the model named, unless its quote is not there but
   *  is on another selected page. */
  resolvePage(e: Evidence, s: PageSelection, excerptPositions = false): number {
    const named = excerptPositions ? (originalPage(s, e.page) ?? e.page) : resolveModelPage(s, e.page)
    if (s.isFullDocument || !e.quote) return named
    return this.matcher.locate(e.quote, [named, ...s.pages]) ?? named
  }

  private readonly excerpts = new Map<string, Promise<Uint8Array>>()

  /** A new PDF holding only `selection.pages`, in order (same pages → same bytes). Kept for a few selections:
   *  each follow-up rebuilds the excerpts of the turns before it. */
  excerptPDF(s: PageSelection): Promise<Uint8Array> {
    const key = s.pages.join(',')
    let e = this.excerpts.get(key)
    if (e) {
      this.excerpts.delete(key)
    } else {
      e = assemblePDF([{ pdf: this.pdf, pages: s.pages }])
      e.catch(() => this.excerpts.delete(key))
    }
    this.excerpts.set(key, e)
    if (this.excerpts.size > 48) this.excerpts.delete(this.excerpts.keys().next().value!)
    return e
  }

  excerptText(s: PageSelection, title: string): string {
    let out = `Rulebook excerpt: ${title}\n`
    for (const p of s.pages) out += `\n=== Rulebook page ${p} ===\n${this.pageTexts[p - 1]!.trim()}\n`
    return out
  }

  excerptNote(s: PageSelection, title: string, fullDocumentFollows = true): string {
    return excerptNote(s, title, fullDocumentFollows)
  }
}

/** Runs set ≥ 1.25× the body size (the most common size by characters), per page. */
export function headings(pages: PageText[]): string[] {
  const sizes = new Map<number, number>()
  for (const p of pages) for (const s of p.fontSizes) if (s > 0) sizes.set(Math.round(s), (sizes.get(Math.round(s)) ?? 0) + 1)
  let body = 0
  let most = -1
  for (const [s, n] of sizes) if (n > most) [body, most] = [s, n]
  if (body <= 0) return pages.map(() => '')
  return pages.map((p) => {
    const runs: string[] = []
    let cur = ''
    let curSize = -1
    for (let i = 0; i < p.chars.length; i++) {
      const s = p.fontSizes[i]!
      const isHeading = s >= body * 1.25 && s <= body * 4
      const size = Math.round(s)
      if (!isHeading || size !== curSize) {
        if (cur) runs.push(cur)
        cur = ''
        curSize = -1
      }
      if (isHeading) {
        cur += p.chars[i]
        curSize = size
      }
    }
    if (cur) runs.push(cur)
    return runs.join(' ')
  })
}
