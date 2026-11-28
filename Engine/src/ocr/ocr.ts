import type { GrayImage, PixelRect } from '../pdf/pdfium.ts'

// What the engine needs from an OCR engine: the words on a page image, with their boxes, grouped in lines, in
// reading order. Tesseract is the one in use (`tesseract.ts`); another engine (a cloud API) only has to produce
// these values.

export interface OcrWord {
  text: string
  box: PixelRect
  /** 0–1 */
  confidence: number
}

export interface OcrLine {
  box: PixelRect
  words: OcrWord[]
}

export interface OcrPage {
  /** The image's size in pixels (the boxes' space). */
  width: number
  height: number
  lines: OcrLine[]
}

export interface OcrEngine {
  readonly name: string
  recognize(image: GrayImage, signal?: AbortSignal): Promise<OcrPage>
}
