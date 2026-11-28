import { spawn } from 'node:child_process'
import type { GrayImage, PixelRect } from '../pdf/pdfium.ts'
import type { OcrEngine, OcrLine, OcrPage } from './ocr.ts'

// Tesseract (Apache 2.0) through its command line: `tesseract stdin stdout tsv`, one process per page. The image
// goes in as PGM (no encoder needed); TSV gives every word with its box, confidence and block/paragraph/line
// numbers, in reading order. On the droplet: `apt install tesseract-ocr` (English) plus any `tesseract-ocr-<lang>`.

export interface TesseractOptions {
  /** `-l`, e.g. "eng" or "eng+fra+deu". */
  languages?: string
  binary?: string
  /** Words below this confidence (0–100) are dropped: specks and art read as letters. */
  minConfidence?: number
  /** Tesseract's own threads per page (OMP_THREAD_LIMIT). */
  threads?: number
}

export class TesseractEngine implements OcrEngine {
  readonly name: string
  private readonly o: Required<TesseractOptions>

  constructor(o: TesseractOptions = {}) {
    this.o = { languages: 'eng', binary: 'tesseract', minConfidence: 30, threads: 1, ...o }
    this.name = `tesseract (${this.o.languages})`
  }

  /** True when the binary runs (the server turns OCR off otherwise). */
  async available(): Promise<boolean> {
    return new Promise((resolve) => {
      const p = spawn(this.o.binary, ['--version'], { stdio: 'ignore' })
      p.on('error', () => resolve(false))
      p.on('close', (code) => resolve(code === 0))
    })
  }

  async recognize(image: GrayImage, signal?: AbortSignal): Promise<OcrPage> {
    const tsv = await new Promise<string>((resolve, reject) => {
      const p = spawn(this.o.binary, ['stdin', 'stdout', '-l', this.o.languages, '--psm', '3', '--dpi', String(image.dpi), 'tsv'], {
        env: { ...process.env, OMP_THREAD_LIMIT: String(this.o.threads) },
        signal,
      })
      const out: Buffer[] = []
      const err: Buffer[] = []
      p.stdout.on('data', (c: Buffer) => out.push(c))
      p.stderr.on('data', (c: Buffer) => err.push(c))
      p.on('error', reject)
      p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out).toString('utf8')) : reject(new Error(`tesseract exited ${code}: ${Buffer.concat(err).toString().slice(0, 300)}`))))
      p.stdin.on('error', () => {})
      p.stdin.end(Buffer.concat([Buffer.from(`P5\n${image.width} ${image.height}\n255\n`, 'latin1'), image.data]))
    })
    return { width: image.width, height: image.height, lines: parseTSV(tsv, this.o.minConfidence) }
  }
}

/** Tesseract's TSV → lines of words (level 5 rows grouped by block, paragraph and line). */
export function parseTSV(tsv: string, minConfidence = 30): OcrLine[] {
  const lines = new Map<string, OcrLine>()
  for (const row of tsv.split('\n').slice(1)) {
    const f = row.split('\t')
    if (f.length < 12) continue
    const [level, , block, par, line, , left, top, width, height, conf] = f.map(Number) as number[]
    const text = f.slice(11).join('\t').trim()
    const box: PixelRect = { x: left!, y: top!, w: width!, h: height! }
    const key = `${block}.${par}.${line}`
    if (level === 4) lines.set(key, { box, words: [] })
    if (level !== 5 || !text || conf! < minConfidence) continue
    let l = lines.get(key)
    if (!l) lines.set(key, (l = { box, words: [] }))
    l.words.push({ text, box, confidence: conf! / 100 })
  }
  return [...lines.values()].filter((l) => l.words.length > 0).map(tightenLine)
}

/** A line's box spans its words only (Tesseract's line box can include specks). */
function tightenLine(l: OcrLine): OcrLine {
  const x0 = Math.min(...l.words.map((w) => w.box.x))
  const x1 = Math.max(...l.words.map((w) => w.box.x + w.box.w))
  const y0 = Math.min(l.box.y, ...l.words.map((w) => w.box.y))
  const y1 = Math.max(l.box.y + l.box.h, ...l.words.map((w) => w.box.y + w.box.h))
  return { box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, words: l.words }
}
