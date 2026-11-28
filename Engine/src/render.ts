import { deflateSync } from 'node:zlib'
import { PDFiumLibrary } from '@hyzyla/pdfium'

// Hand-checking aid: a page (crop) rendered by PDFium with highlight rects outlined, as PNG. Not part of the
// engine; used by `engine render-diffs` to look at where the two engines disagree. Images may show real
// rulebook pages: they stay in the git-ignored out/ folder.

export interface Outline {
  rects: { x: number; y: number; w: number; h: number }[]
  /** RGB */
  color: [number, number, number]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function renderPage(pdf: Uint8Array, page: number, outlines: Outline[], scale = 2): Promise<Buffer> {
  const lib = await PDFiumLibrary.init()
  const doc = await lib.loadDocument(pdf)
  try {
    const p = doc.getPage(page - 1)
    const img = await p.render({ scale, render: 'bitmap' })
    const { width, height } = img
    const rgba = Buffer.from(img.data)
    // Crop around all rects (normalized) with a margin.
    const all = outlines.flatMap((o) => o.rects)
    let x0 = 0, y0 = 0, x1 = 1, y1 = 1
    if (all.length) {
      x0 = Math.max(0, Math.min(...all.map((r) => r.x)) - 0.06)
      y0 = Math.max(0, Math.min(...all.map((r) => r.y)) - 0.04)
      x1 = Math.min(1, Math.max(...all.map((r) => r.x + r.w)) + 0.06)
      y1 = Math.min(1, Math.max(...all.map((r) => r.y + r.h)) + 0.04)
    }
    const set = (x: number, y: number, c: [number, number, number]): void => {
      if (x < 0 || y < 0 || x >= width || y >= height) return
      const i = (y * width + x) * 4
      rgba[i] = c[0]
      rgba[i + 1] = c[1]
      rgba[i + 2] = c[2]
      rgba[i + 3] = 255
    }
    for (const [k, o] of outlines.entries()) {
      for (const r of o.rects) {
        const off = k // offset each outline by a pixel so overlapping boxes stay visible
        const ax = Math.round(r.x * width) - off, ay = Math.round(r.y * height) - off
        const bx = Math.round((r.x + r.w) * width) + off, by = Math.round((r.y + r.h) * height) + off
        for (let t = 0; t < 2; t++) {
          for (let x = ax; x <= bx; x++) {
            set(x, ay - t, o.color)
            set(x, by + t, o.color)
          }
          for (let y = ay; y <= by; y++) {
            set(ax - t, y, o.color)
            set(bx + t, y, o.color)
          }
        }
      }
    }
    const cx0 = Math.floor(x0 * width), cy0 = Math.floor(y0 * height)
    const cw = Math.max(1, Math.ceil(x1 * width) - cx0), ch = Math.max(1, Math.ceil(y1 * height) - cy0)
    return png(rgba, width, cx0, cy0, cw, ch)
  } finally {
    doc.destroy()
    lib.destroy()
  }
}

function png(rgba: Buffer, stride: number, x0: number, y0: number, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    rgba.copy(raw, y * (w * 4 + 1) + 1, ((y0 + y) * stride + x0) * 4, ((y0 + y) * stride + x0 + w) * 4)
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (b: Buffer): number => {
    let c = 0xffffffff
    for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type), data])
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(td))
    return Buffer.concat([len, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
