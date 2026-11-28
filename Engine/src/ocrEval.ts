import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type MatchOutcome, outcomeMatch } from './match/quoteMatcher.ts'
import { rasterize } from './ocr/rasterize.ts'
import type { OcrEngine } from './ocr/ocr.ts'
import { TesseractEngine } from './ocr/tesseract.ts'
import { TesseractJsEngine } from './ocr/tesseractjs.ts'
import { addTextLayer, checkPages } from './ocr/textLayer.ts'
import { defaultSelectionOptions } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

// `engine ocr-eval` (#56, spec §6 "scanned variant"): the rulebooks turned into pictures of their pages (no text
// layer), OCR'd into an invisible text layer, then compared with the real text PDF on what the engine does with
// text: words read, page selection, and where recorded quotes are highlighted. No API calls. The scanned and
// OCR'd PDFs are written to evals/out/scanned/ (git-ignored: they are the rulebooks' pages).

interface Variant {
  name: string
  dpi: number
  noise: number
  note: string
}

const variants: Variant[] = [
  { name: 'scan200', dpi: 200, noise: 0, note: 'clean scan, 200 dpi grey' },
  { name: 'scan100n', dpi: 100, noise: 40, note: 'rough: 100 dpi, ±40 grey-level noise' },
]

const games = [
  { id: 'azul', pdf: 'assets/rulebooks/azul.pdf' },
  { id: 'powergrid', pdf: 'assets/rulebooks/powergrid.pdf' },
]

const words = (s: string): string[] =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2)

function overlap(a: string[], b: string[]): number {
  const m = new Map<string, number>()
  for (const w of b) m.set(w, (m.get(w) ?? 0) + 1)
  let n = 0
  for (const w of a) {
    const c = m.get(w) ?? 0
    if (c > 0) {
      n++
      m.set(w, c - 1)
    }
  }
  return n
}

type Box = { x: number; y: number; w: number; h: number }
const bounds = (rs: Box[]): Box | null => {
  if (!rs.length) return null
  const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y))
  return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y }
}
const iou = (a: Box, b: Box): number => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  const i = w > 0 && h > 0 ? w * h : 0
  return i / (a.w * a.h + b.w * b.h - i)
}
const located = (o: MatchOutcome): Box | null => {
  const m = outcomeMatch(o)
  return m && m.rects.length ? bounds(m.rects) : null
}

/** Quotes the model wrote for this game in kept runs, plus the matcher regression set's, deduplicated. */
function recordedQuotes(root: string, game: string): { page: number; quote: string }[] {
  const seen = new Map<string, { page: number; quote: string }>()
  const add = (page: number, quote: string): void => {
    if (quote && Number.isInteger(page)) seen.set(`${page}|${quote}`, { page, quote })
  }
  const dir = join(root, 'evals/results')
  for (const d of readdirSync(dir)) {
    for (const f of [join(dir, d, 'results.jsonl'), join(dir, d, 'live-ts', 'results.jsonl'), join(dir, d, 'live-swift', 'results.jsonl')]) {
      if (!existsSync(f)) continue
      for (const line of readFileSync(f, 'utf8').split('\n')) {
        if (!line.trim()) continue
        const r = JSON.parse(line) as { game?: string; answer?: { steps?: { evidence?: { page: number; quote?: string | null }[] }[]; branches?: { steps?: { evidence?: { page: number; quote?: string | null }[] }[] }[] } }
        if (r.game !== game || !r.answer) continue
        const steps = [...(r.answer.steps ?? []), ...(r.answer.branches ?? []).flatMap((b) => b.steps ?? [])]
        for (const s of steps) for (const e of s.evidence ?? []) add(e.page, e.quote ?? '')
      }
    }
  }
  const set = JSON.parse(readFileSync(join(root, 'evals/fixtures/match-set.json'), 'utf8')) as { quotes: { game: string; page: number; quote: string }[] }
  for (const q of set.quotes) if (q.game === game) add(q.page, q.quote)
  return [...seen.values()]
}

export async function ocrEval(root: string, args: string[]): Promise<void> {
  const option = (name: string): string | undefined => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const out = join(root, 'evals/out/scanned')
  mkdirSync(out, { recursive: true })
  // The server's engine (tesseract.js), and the native binary when it's installed (same model family, faster).
  const js = new TesseractJsEngine()
  const engines: OcrEngine[] = [js]
  const native = new TesseractEngine({ languages: option('--lang') ?? 'eng', threads: Number(option('--threads') ?? 1) })
  if (await native.available()) engines.push(native)
  const questions = JSON.parse(readFileSync(join(root, 'evals/questions/m1.json'), 'utf8')) as {
    games: { id: string; questions: { id: string; question: string; expected_pages?: number[] }[] }[]
  }
  const rows: string[] = []
  const detail: string[] = []
  for (const g of games) {
    const path = join(root, g.pdf)
    if (!existsSync(path)) {
      console.error(`⚠️  ${g.pdf} missing, skipping`)
      continue
    }
    const textPDF = new Uint8Array(readFileSync(path))
    const text = await RulebookIndex.open(textPDF)
    const quotes = recordedQuotes(root, g.id)
    const qs = questions.games.find((x) => x.id === g.id)?.questions.filter((q) => q.expected_pages?.length) ?? []
    const baseLocated = quotes.map((q) => located(text.matcher.match(q.quote, q.page)))
    const recall = (rb: RulebookIndex): number =>
      qs.filter((q) => {
        const s = rb.select(q.question, [], defaultSelectionOptions())
        return q.expected_pages!.some((p) => s.pages.includes(p))
      }).length
    const textRecall = recall(text)
    rows.push(
      `| ${g.id} | text PDF | — | — | — | — | ${baseLocated.filter(Boolean).length}/${quotes.length} | — | ${textRecall}/${qs.length} |`,
    )
    for (const v of variants) {
      const scanned = await rasterize(textPDF, v.dpi, undefined, v.noise)
      writeFileSync(join(out, `${g.id}-${v.name}.pdf`), scanned)
      const t0 = performance.now()
      const checks = await checkPages(scanned)
      const detectMs = performance.now() - t0
      const need = checks.filter((c) => c.needsOcr).map((c) => c.page)
      for (const engine of engines) {
        const r = await addTextLayer(scanned, need, { engine })
        const name = `${g.id}-${v.name}-ocr${engine === js ? '' : '-native'}.pdf`
        writeFileSync(join(out, name), r.pdf)
        const ocr = await RulebookIndex.open(r.pdf)
        // Words: the text PDF's words found in the OCR text (recall) and OCR words that are in the text (precision).
        let tw = 0, ow = 0, both = 0
        for (let p = 0; p < text.pageCount; p++) {
          const a = words(text.pageTexts[p]!), b = words(ocr.pageTexts[p]!)
          tw += a.length
          ow += b.length
          both += overlap(a, b)
        }
        let loc = 0, same = 0
        const misses: string[] = []
        for (const [i, q] of quotes.entries()) {
          const o = located(ocr.matcher.match(q.quote, q.page))
          if (o) loc++
          const b = baseLocated[i]
          if (o && b && iou(o, b) > 0.5) same++
          if (b && !o) misses.push(`p.${q.page} "${q.quote.slice(0, 70)}"`)
        }
        const perPage = r.pages.map((x) => x.ms)
        const median = [...perPage].sort((a, b) => a - b)[Math.floor(perPage.length / 2)] ?? 0
        rows.push(
          `| ${g.id} | ${v.name} (${v.note}) | ${engine.name} | ${need.length}/${checks.length} (${Math.round(detectMs)} ms) | ${(both / tw * 100).toFixed(1)}% / ${(both / Math.max(ow, 1) * 100).toFixed(1)}% | ${(median / 1000).toFixed(1)} s | ${loc}/${quotes.length} | ${same} | ${recall(ocr)}/${qs.length} |`,
        )
        detail.push(`### ${g.id} · ${v.name} · ${engine.name}\n\nPer page (ms): ${r.pages.map((x) => `p${x.page} ${x.ms} (${x.words} words)`).join(', ')}\n\nQuotes located on the text PDF but not here (${misses.length}):\n${misses.map((m) => `- ${m}`).join('\n') || '- none'}\n`)
        console.error(rows[rows.length - 1])
      }
    }
  }
  const report = `# OCR on scanned rulebooks (offline)

Each rulebook is rasterised (every page becomes a picture; no text layer), then the server's pipeline runs:
detection → OCR of the flagged pages at 300 dpi → words written back as an invisible text layer. The engine then
reads the OCR'd PDF like any other. Compared with the real text PDF:

- **Pages OCR'd**: flagged by detection / all pages (detection time for the book).
- **Words**: recall / precision of the OCR'd words against the text PDF's own text layer (bag of words, ≥ 2 letters,
  case and accents folded). The text layer also holds text the scan can't show well (tiny print in illustrations),
  so recall under 100% isn't all OCR error.
- **Per page**: median render + OCR time on this Mac (one worker / one thread).
- **Quotes located**: recorded quotes (every quote in the kept runs for the game, plus the matcher regression set)
  that get a spotlight. **Same place**: located on both, with the outlines' bounding boxes overlapping (IoU > 0.5).
- **Page selection**: M1 questions whose expected page is among the 4 pages page selection picks.

| Game | PDF | OCR | Pages OCR'd | Words recall / precision | Per page | Quotes located | Same place | Page selection |
|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}

${detail.join('\n')}`
  await js.close()
  writeFileSync(join(out, 'report.md'), report)
  console.log(report)
}
