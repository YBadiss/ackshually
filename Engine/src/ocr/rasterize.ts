import { PdfiumDocument } from '../pdf/pdfium.ts'

// Test fixtures and the scanned-variant eval: a PDF turned into pictures of its pages (no text layer at all), as
// a scanner or a print-to-image export would give. Never used on users' books.

/* eslint-disable @typescript-eslint/no-explicit-any */
/** `noise`: ± grey levels of deterministic pixel noise, for a rougher "photographed" variant. */
export async function rasterize(pdf: Uint8Array, dpi = 150, pages?: number[], noise = 0): Promise<Uint8Array> {
  let seed = 12345
  const rand = (): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const src = await PdfiumDocument.open(pdf)
  const m = (src as any).m
  const dest = m._FPDF_CreateNewDocument()
  try {
    const list = pages ?? Array.from({ length: src.pageCount }, (_, i) => i + 1)
    for (const [i, p] of list.entries()) {
      const img = src.render(p, dpi)
      const wPt = (img.width * 72) / dpi
      const hPt = (img.height * 72) / dpi
      const page = m._FPDFPage_New(dest, i, wPt, hPt)
      // Grey pixels → a BGRx bitmap PDFium can embed (Flate-compressed in the file).
      const bmp = m._FPDFBitmap_Create(img.width, img.height, 0)
      const buf = m._FPDFBitmap_GetBuffer(bmp)
      const stride = m._FPDFBitmap_GetStride(bmp)
      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          const v = noise ? Math.max(0, Math.min(255, img.data[y * img.width + x]! + Math.round((rand() * 2 - 1) * noise))) : img.data[y * img.width + x]!
          const o = buf + y * stride + x * 4
          m.HEAPU8[o] = v
          m.HEAPU8[o + 1] = v
          m.HEAPU8[o + 2] = v
          m.HEAPU8[o + 3] = 255
        }
      }
      const obj = m._FPDFPageObj_NewImageObj(dest)
      m._FPDFImageObj_SetBitmap(0, 0, obj, bmp)
      m._FPDFImageObj_SetMatrix(obj, wPt, 0, 0, hPt, 0, 0)
      m._FPDFPage_InsertObject(page, obj)
      m._FPDFPage_GenerateContent(page)
      m._FPDFBitmap_Destroy(bmp)
      m._FPDF_ClosePage(page)
    }
    return saveAs(m, dest)
  } finally {
    m._FPDF_CloseDocument(dest)
    src.close()
  }
}

function saveAs(m: any, doc: number): Uint8Array {
  const chunks: Buffer[] = []
  const writer = m.addFunction((_s: number, data: number, size: number) => {
    chunks.push(Buffer.from(m.HEAPU8.slice(data, data + size)))
    return 1
  }, 'iiii')
  const fw = m._malloc(8)
  try {
    new Int32Array(m.HEAPU8.buffer, fw, 2).set([1, writer])
    if (!m._FPDF_SaveAsCopy(doc, fw, 2)) throw new Error('PDFium could not save the PDF')
  } finally {
    m.removeFunction(writer)
    m._free(fw)
  }
  return Buffer.concat(chunks)
}
