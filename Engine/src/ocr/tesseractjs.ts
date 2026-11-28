import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { createWorker, PSM, type Worker } from 'tesseract.js'
import type { GrayImage } from '../pdf/pdfium.ts'
import type { OcrEngine, OcrLine, OcrPage } from './ocr.ts'

// Tesseract (Apache 2.0) compiled to WebAssembly (tesseract.js, MIT): the server's OCR (spec §7, #56). It installs
// with `npm ci` like PDFium, so the droplet needs no system package; the English model ("best", integer) ships in
// @tesseract.js-data/eng, so nothing is downloaded at run time. About 2.4× slower than the native binary
// (`tesseract.ts`, kept for comparisons): ~4 s a page on an M-series Mac, one worker.

export interface TesseractJsOptions {
  /** Parallel workers (each a WebAssembly instance, ~150 MB). */
  workers?: number
  /** Words below this confidence (0–100) are dropped: specks and art read as letters. */
  minConfidence?: number
}

const require = createRequire(import.meta.url)
const langPath = join(dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int')

export class TesseractJsEngine implements OcrEngine {
  readonly name = 'tesseract.js (eng, best_int)'
  private readonly workers: Promise<Worker>[] = []
  private readonly idle: Worker[] = []
  private readonly waiting: ((w: Worker) => void)[] = []
  private readonly size: number
  private readonly minConfidence: number

  constructor(o: TesseractJsOptions = {}) {
    this.size = Math.max(1, o.workers ?? 1)
    this.minConfidence = o.minConfidence ?? 30
  }

  private async take(): Promise<Worker> {
    const w = this.idle.pop()
    if (w) return w
    if (this.workers.length < this.size) {
      const p = createWorker('eng', 1 /* LSTM */, { langPath, gzip: true, cacheMethod: 'none' })
      this.workers.push(p)
      return p
    }
    return new Promise((resolve) => this.waiting.push(resolve))
  }

  private give(w: Worker): void {
    const next = this.waiting.shift()
    if (next) next(w)
    else this.idle.push(w)
  }

  async recognize(image: GrayImage, signal?: AbortSignal): Promise<OcrPage> {
    signal?.throwIfAborted()
    const w = await this.take()
    try {
      // Automatic page segmentation (PSM 3, the native default): tesseract.js defaults to one block, which reads across
      // columns.
      await w.setParameters({ user_defined_dpi: String(image.dpi), tessedit_pageseg_mode: PSM.AUTO })
      const pgm = Buffer.concat([Buffer.from(`P5\n${image.width} ${image.height}\n255\n`, 'latin1'), image.data])
      const r = await w.recognize(pgm, {}, { blocks: true, text: false })
      const lines: OcrLine[] = []
      for (const b of r.data.blocks ?? []) {
        for (const p of b.paragraphs) {
          for (const l of p.lines) {
            const words = l.words
              .filter((x) => x.text.trim() && x.confidence >= this.minConfidence)
              .map((x) => ({ text: x.text.trim(), box: { x: x.bbox.x0, y: x.bbox.y0, w: x.bbox.x1 - x.bbox.x0, h: x.bbox.y1 - x.bbox.y0 }, confidence: x.confidence / 100 }))
            if (!words.length) continue
            const x0 = Math.min(...words.map((x) => x.box.x))
            const x1 = Math.max(...words.map((x) => x.box.x + x.box.w))
            const y0 = Math.min(l.bbox.y0, ...words.map((x) => x.box.y))
            const y1 = Math.max(l.bbox.y1, ...words.map((x) => x.box.y + x.box.h))
            lines.push({ box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, words })
          }
        }
      }
      return { width: image.width, height: image.height, lines }
    } finally {
      this.give(w)
    }
  }

  async close(): Promise<void> {
    const all = await Promise.all(this.workers)
    await Promise.all(all.map((w) => w.terminate()))
    this.workers.length = 0
    this.idle.length = 0
  }
}
