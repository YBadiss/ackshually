import { type InvisibleLine, PdfiumDocument } from '../pdf/pdfium.ts'
import type { PageText } from '../pdf/page.ts'
import { checkPage, inkShare, type PageCheck } from './detect.ts'
import type { OcrEngine, OcrLine } from './ocr.ts'

// OCR into the PDF itself (spec §7, #56): the pages that need it are rendered, read by the OCR engine, and the
// words are written back as an invisible text layer. Everything downstream (page selection, the excerpt and
// document sent to the model, quote → highlight, and on the phone PDFKit search and selection) then reads the
// scanned pages like any other text, with no second code path.

/** Every page checked (`detect.ts`), with a quick low-resolution render for its ink. */
export async function checkPages(pdf: Uint8Array): Promise<PageCheck[]> {
  const d = await PdfiumDocument.open(pdf)
  try {
    const out: PageCheck[] = []
    for (let p = 1; p <= d.pageCount; p++) {
      out.push(checkPage(p, d.page(p), inkShare(d.render(p, 36).data)))
      if (p % 8 === 0) await yieldToEventLoop()
    }
    return out
  } finally {
    d.close()
  }
}

export interface TextLayerOptions {
  engine: OcrEngine
  /** Render resolution for OCR; pages larger than `maxPixels` at this resolution get less. */
  dpi?: number
  maxPixels?: number
  signal?: AbortSignal
  /** After each page: pages done, of `pages.length`, and the page just read (1-based) with the words read on it. */
  onPage?: (done: number, total: number, read: { page: number; text: string }) => void
}

export interface TextLayerResult {
  pdf: Uint8Array
  pages: { page: number; words: number; ms: number }[]
}

/** `pdf` with the OCR'd words of `pages` (1-based) as an invisible text layer. Words over text the page already
 *  has are left out, so a page with a real caption over a scanned body isn't doubled. */
export async function addTextLayer(pdf: Uint8Array, pages: number[], o: TextLayerOptions): Promise<TextLayerResult> {
  const d = await PdfiumDocument.open(pdf)
  const dpi = o.dpi ?? 300
  const maxPixels = o.maxPixels ?? 14_000_000
  try {
    const done: TextLayerResult['pages'] = []
    for (const p of pages) {
      o.signal?.throwIfAborted()
      const started = performance.now()
      const existing = d.page(p)
      const area = (existing.width * existing.height) / (72 * 72)
      const pageDpi = Math.max(72, Math.min(dpi, Math.floor(Math.sqrt(maxPixels / Math.max(area, 1)))))
      const image = d.render(p, pageDpi)
      await yieldToEventLoop()
      const ocr = await o.engine.recognize(image, o.signal)
      const lines = withoutExisting(ocr.lines, existing, image.width / Math.max(existing.width, 1))
      const words = d.addInvisibleText(p, image, lines)
      done.push({ page: p, words, ms: Math.round(performance.now() - started) })
      const text = ocr.lines.map((l) => l.words.map((w) => w.text).join(' ')).join('\n')
      o.onPage?.(done.length, pages.length, { page: p, text })
    }
    return { pdf: done.some((x) => x.words > 0) ? d.save() : pdf, pages: done }
  } finally {
    d.close()
  }
}

/** Drops OCR words that sit on characters the text layer already has (boxes compared in image pixels). */
function withoutExisting(lines: OcrLine[], page: PageText, scale: number): InvisibleLine[] {
  const boxes = page.boxes.filter((b): b is NonNullable<typeof b> => b !== null).map((b) => ({ x: b.x * scale, y: b.y * scale, w: b.w * scale, h: b.h * scale }))
  if (boxes.length === 0) return lines
  const covered = (r: { x: number; y: number; w: number; h: number }): boolean => {
    let overlap = 0
    for (const b of boxes) {
      const w = Math.min(r.x + r.w, b.x + b.w) - Math.max(r.x, b.x)
      const h = Math.min(r.y + r.h, b.y + b.h) - Math.max(r.y, b.y)
      if (w > 0 && h > 0) overlap += w * h
    }
    return overlap > 0.3 * r.w * r.h
  }
  return lines.map((l) => ({ box: l.box, words: l.words.filter((w) => !covered(w.box)) })).filter((l) => l.words.length > 0)
}

const yieldToEventLoop = (): Promise<void> => new Promise((r) => setImmediate(r))
