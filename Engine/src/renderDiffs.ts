import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { rectIoU } from './compare.ts'
import { renderPage } from './render.ts'

interface Row {
  game: string
  page: number
  quote: string
  kind: string
  matchedPage: number | null
  rects: { x: number; y: number; w: number; h: number }[]
}

const readJSONL = (p: string): Row[] =>
  readFileSync(p, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Row)

/** One crop per quote where the engines' highlights differ: Swift's rects in red, TS's in blue. */
export async function renderDiffs(root: string, swiftDir: string, tsDir: string): Promise<void> {
  const books = new Map((JSON.parse(readFileSync(join(swiftDir, 'books.json'), 'utf8')) as { id: string; pdf: string }[]).map((b) => [b.id, b.pdf]))
  const ts = new Map(readJSONL(join(tsDir, 'ts-matches.jsonl')).map((r) => [`${r.game}|${r.page}|${r.quote}`, r]))
  const out = join(tsDir, 'diffs')
  mkdirSync(out, { recursive: true })
  const index: string[] = []
  let n = 0
  for (const s of readJSONL(join(swiftDir, 'swift-matches.jsonl'))) {
    const t = ts.get(`${s.game}|${s.page}|${s.quote}`)
    if (!t) continue
    const same = s.kind === t.kind && s.rects.length > 0 === t.rects.length > 0 && (s.rects.length === 0 || (s.matchedPage === t.matchedPage && rectIoU(s.rects, t.rects) >= 0.75))
    if (same) continue
    n++
    const page = t.matchedPage ?? s.matchedPage ?? s.page
    const pdf = new Uint8Array(readFileSync(join(root, books.get(s.game)!)))
    const outlines = [
      ...(s.matchedPage === page ? [{ rects: s.rects, color: [230, 30, 30] as [number, number, number] }] : []),
      ...(t.matchedPage === page ? [{ rects: t.rects, color: [30, 80, 230] as [number, number, number] }] : []),
    ]
    const name = `${String(n).padStart(2, '0')}-${s.game}-p${page}.png`
    writeFileSync(join(out, name), await renderPage(pdf, page, outlines))
    index.push(`${name}\t${s.kind}/${s.rects.length}\t${t.kind}/${t.rects.length}\t${s.quote.replace(/\s+/g, ' ').slice(0, 90)}`)
  }
  writeFileSync(join(out, 'index.tsv'), index.join('\n') + '\n')
  console.log(`${n} crops in ${out}`)
}
