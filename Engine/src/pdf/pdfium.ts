import { createHash } from 'node:crypto'
import { PDFiumLibrary } from '@hyzyla/pdfium'
import type { PageText, Rect } from './page.ts'

// PDFium (WebAssembly) behind the engine's page interface. PDFium is the PDF engine in Chrome; its text page
// gives one entry per character with that character's own box and font size, indexed exactly like the text.
// That is what PDFKit lacks (its geometry is indexed differently from `PDFPage.string`, see Core's GlyphLocator),
// so this side needs no index-correlation step.
//
// Raw calls on the Emscripten module: the wrapper's object API has no text geometry.

/* eslint-disable @typescript-eslint/no-explicit-any */
type Module = any

let modulePromise: Promise<Module> | undefined

function pdfiumModule(): Promise<Module> {
  modulePromise ??= PDFiumLibrary.init().then((lib) => {
    const m = (lib as unknown as { module: Module }).module
    return m
  })
  return modulePromise
}

export class PdfiumDocument {
  readonly pageCount: number
  private readonly m: Module
  private doc: number
  private readonly bytesPtr: number

  private constructor(m: Module, doc: number, bytesPtr: number) {
    this.m = m
    this.doc = doc
    this.bytesPtr = bytesPtr
    this.pageCount = m._FPDF_GetPageCount(doc)
  }

  /** nil-equivalent (throws) when the bytes aren't a readable PDF. The bytes stay in wasm memory until `close`. */
  static async open(bytes: Uint8Array): Promise<PdfiumDocument> {
    const m = await pdfiumModule()
    const ptr = m._malloc(bytes.length)
    m.HEAPU8.set(bytes, ptr)
    const doc = m._FPDF_LoadMemDocument(ptr, bytes.length, 0)
    if (!doc) {
      m._free(ptr)
      throw new Error(`not a readable PDF (PDFium error ${m._FPDF_GetLastError()})`)
    }
    return new PdfiumDocument(m, doc, ptr)
  }

  /** One page's text layer and geometry. `page` is 1-based. */
  page(page: number): PageText {
    const m = this.m
    if (!this.doc) throw new Error('document closed')
    const p = m._FPDF_LoadPage(this.doc, page - 1)
    if (!p) throw new Error(`cannot load page ${page}`)
    const tp = m._FPDFText_LoadPage(p)
    const scratch = m._malloc(64)
    try {
      // Crop box clipped to the media box (what viewers show), as FS_RECTF {left, top, right, bottom}.
      let left = 0
      let top = m._FPDF_GetPageHeightF(p)
      let right = m._FPDF_GetPageWidthF(p)
      let bottom = 0
      if (m._FPDF_GetPageBoundingBox(p, scratch)) {
        const f = new Float32Array(m.HEAPU8.buffer, scratch, 4)
        ;[left, top, right, bottom] = [f[0]!, f[1]!, f[2]!, f[3]!]
      }
      const width = right - left
      const height = top - bottom
      const n = tp ? m._FPDFText_CountChars(tp) : 0
      const chars: string[] = new Array(n)
      const boxes: (Rect | null)[] = new Array(n)
      const sizes: number[] = new Array(n)
      for (let i = 0; i < n; i++) {
        const u = m._FPDFText_GetUnicode(tp, i) >>> 0
        chars[i] = u > 0 && u <= 0x10ffff && !(u >= 0xd800 && u <= 0xdfff) ? String.fromCodePoint(u) : ' '
        // Effective size: nominal font size × the vertical scale of the character's matrix (rulebooks often
        // set Tf 1 and scale with the matrix).
        const nominal = m._FPDFText_GetFontSize(tp, i)
        let scale = 1
        // Rotation from the matrix's x axis (a, b). Not FPDFText_GetCharAngle: it reports italic shear as an
        // angle too (Azul's slanted text: 10°), and those lines are fine to outline.
        let upright = true
        if (m._FPDFText_GetMatrix(tp, i, scratch)) {
          const f = new Float32Array(m.HEAPU8.buffer, scratch, 6)
          scale = Math.hypot(f[2]!, f[3]!) || 1
          const xAxis = Math.hypot(f[0]!, f[1]!)
          upright = xAxis > 0 && Math.abs(f[1]!) / xAxis < 0.03 && f[0]! > 0
        }
        const size = nominal * scale
        sizes[i] = size
        // Box: horizontal extent from the loose box (the glyph's advance), vertical from the baseline and the
        // font size (ascent ≈ 0.8 em, descent ≈ 0.2 em). The loose box's own height comes from the font's
        // ascent/descent, which some rulebook fonts set absurdly (Azul: 61 pt for 11 pt text); the glyph's
        // ink height varies between "a" and "h". One height per line is what line grouping needs.
        // Rotated text (card text tilted in an illustration) gets no box: an axis-aligned rect can't outline it.
        let box: Rect | null = null
        if (upright && size > 0 && m._FPDFText_GetLooseCharBox(tp, i, scratch)) {
          const f = new Float32Array(m.HEAPU8.buffer, scratch, 4)
          const l = f[0]!, r = f[2]!
          if (r > l && m._FPDFText_GetCharOrigin(tp, i, scratch, scratch + 8)) {
            const o = new Float64Array(m.HEAPU8.buffer, scratch, 2)
            const baseline = o[1]!
            box = { x: l - left, y: top - (baseline + 0.8 * size), w: r - l, h: size }
          }
        }
        boxes[i] = box
      }
      return { chars, boxes, fontSizes: sizes, width, height }
    } finally {
      m._free(scratch)
      if (tp) m._FPDFText_ClosePage(tp)
      m._FPDF_ClosePage(p)
    }
  }

  /** Every page, in order. */
  pages(): PageText[] {
    return Array.from({ length: this.pageCount }, (_, i) => this.page(i + 1))
  }

  /** The PDFium document handle (for page import). */
  get handle(): number {
    return this.doc
  }

  close(): void {
    if (!this.doc) return
    this.m._FPDF_CloseDocument(this.doc)
    this.m._free(this.bytesPtr)
    this.doc = 0
  }
}

/** Parse every page and close the document. */
export async function readPages(bytes: Uint8Array): Promise<PageText[]> {
  const d = await PdfiumDocument.open(bytes)
  try {
    return d.pages()
  } finally {
    d.close()
  }
}

export async function pageCount(bytes: Uint8Array): Promise<number> {
  const d = await PdfiumDocument.open(bytes)
  const n = d.pageCount
  d.close()
  return n
}

/** A new PDF from pages of other PDFs, in order: excerpts (some pages of one book) and joined books (all pages of
 *  several). `pages` are 1-based; omitted = every page. PDFium copies the pages with their resources, so page
 *  images, fonts and the text layer survive.
 *
 *  Same input → same bytes: PDFium writes a random trailer /ID, which is replaced with a hash of the rest of the
 *  file (same length, so the xref offsets stay valid). The prompt cache only hits on identical bytes. */
export async function assemblePDF(sources: { pdf: Uint8Array; pages?: number[] }[]): Promise<Uint8Array> {
  const m = await pdfiumModule()
  const dest = m._FPDF_CreateNewDocument()
  const opened: PdfiumDocument[] = []
  const chunks: Buffer[] = []
  const writer = m.addFunction((_self: number, data: number, size: number) => {
    chunks.push(Buffer.from(m.HEAPU8.slice(data, data + size)))
    return 1
  }, 'iiii')
  const fileWrite = m._malloc(8)
  try {
    for (const s of sources) {
      const src = await PdfiumDocument.open(s.pdf)
      opened.push(src)
      let indices = 0
      if (s.pages) {
        indices = m._malloc(4 * s.pages.length)
        new Int32Array(m.HEAPU8.buffer, indices, s.pages.length).set(s.pages.map((p) => p - 1))
      }
      const ok = m._FPDF_ImportPagesByIndex(dest, src.handle, indices, s.pages?.length ?? 0, m._FPDF_GetPageCount(dest))
      if (indices) m._free(indices)
      if (!ok) throw new Error('PDFium could not import the pages')
    }
    new Int32Array(m.HEAPU8.buffer, fileWrite, 2).set([1, writer])
    if (!m._FPDF_SaveAsCopy(dest, fileWrite, 2 /* FPDF_NO_INCREMENTAL */)) throw new Error('PDFium could not save the PDF')
  } finally {
    m.removeFunction(writer)
    m._free(fileWrite)
    m._FPDF_CloseDocument(dest)
    for (const d of opened) d.close()
  }
  return stableID(Buffer.concat(chunks))
}

function stableID(pdf: Buffer): Uint8Array {
  const tail = pdf.subarray(Math.max(0, pdf.length - 4096)).toString('latin1')
  const match = /\/ID\s*\[\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\]/.exec(tail)
  if (!match) return pdf
  const start = pdf.length - Buffer.byteLength(tail, 'latin1') + match.index
  const zeroed = Buffer.from(pdf)
  zeroed.fill(0x30, start, start + match[0].length)
  const hex = createHash('sha256').update(zeroed).digest('hex').toUpperCase()
  const id = (n: number): string => hex.repeat(Math.ceil(n / hex.length)).slice(0, n)
  const replacement = match[0].replace(match[1]!, id(match[1]!.length)).replace(match[2]!, id(match[2]!.length))
  const out = Buffer.from(pdf)
  out.write(replacement, start, 'latin1')
  return out
}
