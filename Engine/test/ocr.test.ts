import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { checkPage } from '../src/ocr/detect.ts'
import { rasterize } from '../src/ocr/rasterize.ts'
import { TesseractJsEngine } from '../src/ocr/tesseractjs.ts'
import { addTextLayer, checkPages } from '../src/ocr/textLayer.ts'
import { outcomeMatch } from '../src/match/quoteMatcher.ts'
import { PdfiumDocument } from '../src/pdf/pdfium.ts'
import { RulebookIndex } from '../src/retrieval/rulebook.ts'

// #56: pages without a text layer are found, OCR'd, and written back as invisible text the engine reads like any
// other. The image-only fixture is the generated sample (Power Plant Rush) rasterised at test time.

const fixture = new Uint8Array(readFileSync(join(import.meta.dirname, '../../evals/fixtures/fake-rulebook.pdf')))
const engine = new TesseractJsEngine()
after(() => engine.close())

test('detection: a real text layer needs nothing, an image-only page needs OCR', async () => {
  assert.deepEqual((await checkPages(fixture)).map((c) => c.reason), ['text', 'text', 'text', 'text'])
  const scanned = await rasterize(fixture, 100)
  const checks = await checkPages(scanned)
  assert.deepEqual(checks.map((c) => c.needsOcr), [true, true, true, true])
  assert.deepEqual(checks.map((c) => c.reason), ['no text', 'no text', 'no text', 'no text'])
})

test('detection: mis-mapped glyphs, a few stray words over a picture, and blank pages', () => {
  const page = (s: string) => ({ chars: [...s], boxes: [...s].map(() => null), fontSizes: [...s].map(() => 10), width: 612, height: 792 })
  const garbage = '!"#$%&\'()*+,-./0123:;<=>?@[\\]^_`{|}~ '.repeat(20)
  assert.equal(checkPage(1, page(garbage), 0.05).reason, 'unreadable text')
  const consonants = 'Grmpf thx bdrk scrn plnts wtch krfft '.repeat(10)
  assert.equal(checkPage(1, page(consonants), 0.05).reason, 'unreadable text')
  assert.equal(checkPage(1, page('Chapter 3 · Setup and the first round of play, with the market and the scoring track'), 0.3).reason, 'mostly image')
  assert.equal(checkPage(1, page(''), 0.001).reason, 'blank')
  const prose = 'Each player takes a board and places their pieces on the starting spaces. '.repeat(20)
  assert.equal(checkPage(1, page(prose), 0.06).reason, 'text')
})

test('OCR words feed the matcher: a quote on a scanned page gets a word-level highlight where the text PDF has it', async () => {
  const scanned = await rasterize(fixture, 150, [2])
  const r = await addTextLayer(scanned, [1], { engine })
  assert.ok(r.pages[0]!.words > 30, `words: ${r.pages[0]!.words}`)
  const quote = 'You may never own more than three plants.'
  const ocr = outcomeMatch((await RulebookIndex.open(r.pdf)).matcher.match(quote, 1))
  const text = outcomeMatch((await RulebookIndex.open(fixture)).matcher.match(quote, 2))
  assert.ok(ocr && text, 'matched on both')
  assert.equal(ocr.layout, 'continuous')
  assert.equal(ocr.rects.length, text.rects.length)
  for (const [i, a] of ocr.rects.entries()) {
    const b = text.rects[i]!
    for (const k of ['x', 'y', 'w', 'h'] as const) assert.ok(Math.abs(a[k] - b[k]) < 0.015, `rect ${i}.${k}: ${a[k]} vs ${b[k]}`)
  }
})

test('the text layer is invisible: the page renders the same', async () => {
  const scanned = await rasterize(fixture, 100, [4])
  const r = await addTextLayer(scanned, [1], { engine })
  const before = await PdfiumDocument.open(scanned)
  const afterOCR = await PdfiumDocument.open(r.pdf)
  try {
    assert.deepEqual(afterOCR.render(1, 72).data, before.render(1, 72).data)
  } finally {
    before.close()
    afterOCR.close()
  }
  // Same input, same bytes (prompt cache): the trailer ID is a content hash.
  assert.deepEqual((await addTextLayer(scanned, [1], { engine })).pdf, r.pdf)
})
