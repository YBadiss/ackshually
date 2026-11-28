import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Turn } from './answer/contract.ts'
import { ClaudeProvider, defaultConfig } from './answer/provider.ts'
import { RulebookContents } from './books/contents.ts'
import { outcomeKind, outcomeMatch } from './match/quoteMatcher.ts'
import { defaultSelectionOptions } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

// `engine dump`: the same outputs as `bench engine-dump`, from this engine, for the same inputs (the books and
// quotes Swift's dump lists), so `engine compare` can diff them.

interface Book {
  id: string
  pdf: string
}
interface QuoteInput {
  game: string
  page: number
  quote: string
  source: string
}
interface QuestionSet {
  games: { id: string; questions: { id: string; question: string; follows?: string; expected_pages?: number[] }[] }[]
}

export async function dump(root: string, swiftDir: string, out: string): Promise<void> {
  mkdirSync(join(out, 'texts'), { recursive: true })
  const books = JSON.parse(readFileSync(join(swiftDir, 'books.json'), 'utf8')) as Book[]
  const timings: Record<string, number> = {}
  const indexes = new Map<string, RulebookIndex>()

  for (const b of books) {
    const bytes = readFileSync(join(root, b.pdf))
    const t0 = performance.now()
    const rb = await RulebookIndex.open(new Uint8Array(bytes))
    timings[`parse.${b.id}`] = (performance.now() - t0) / 1000
    indexes.set(b.id, rb)
    const pages = rb.pages.map((p, i) => ({ page: i + 1, text: rb.pageTexts[i], headings: rb.headings[i], width: p.width, height: p.height }))
    writeFileSync(join(out, 'texts', `${b.id}.json`), JSON.stringify(pages))
  }

  const quotes = JSON.parse(readFileSync(join(swiftDir, 'quotes.json'), 'utf8')) as QuoteInput[]
  const lines: string[] = []
  const t0 = performance.now()
  for (const q of quotes) {
    const rb = indexes.get(q.game)
    if (!rb) continue
    const o = rb.matcher.match(q.quote, q.page)
    const m = outcomeMatch(o)
    lines.push(
      JSON.stringify({
        game: q.game,
        page: q.page,
        quote: q.quote,
        kind: outcomeKind(o),
        matchedPage: m?.page ?? null,
        errorRate: m?.errorRate ?? null,
        coverage: m?.coverage ?? null,
        rects: m?.rects ?? [],
        reason: o.kind === 'not_matched' ? o.reason : null,
      }),
    )
  }
  timings['match.all'] = (performance.now() - t0) / 1000
  writeFileSync(join(out, 'ts-matches.jsonl'), lines.join('\n') + '\n')

  // Page selection, as `bench retrieve` / `bench engine-dump`.
  const qs = JSON.parse(readFileSync(join(root, 'evals/questions/m1.json'), 'utf8')) as QuestionSet
  const settings = [
    ['k4', defaultSelectionOptions({ topK: 4, neighbors: 0 })],
    ['k3n1', defaultSelectionOptions({ topK: 3, neighbors: 1 })],
  ] as const
  const retrieval: unknown[] = []
  for (const g of qs.games) {
    const rb = indexes.get(g.id)
    if (!rb) continue
    for (const [name, po] of settings) {
      const asked = new Map<string, Turn[]>()
      for (const q of g.questions) {
        const history = (q.follows && asked.get(q.follows)) || []
        const prevPages = (q.follows && g.questions.find((x) => x.id === q.follows)?.expected_pages) || []
        const hist = history.map((t) => ({
          question: t.question,
          answer: { steps: [{ evidence: prevPages.map((p) => ({ page: p, quote: null, box: null })) }] },
        }))
        const sel = rb.select(q.question, hist, po)
        asked.set(q.id, [...history, { question: q.question, answer: null, rawAssistantText: '' }])
        retrieval.push({
          setting: name,
          id: q.id,
          game: g.id,
          pages: sel.pages,
          ranked: sel.ranked.slice(0, 10),
          full: sel.isFullDocument,
          reason: sel.reason,
          confidence: sel.confidence,
        })
      }
    }
  }
  writeFileSync(join(out, 'ts-retrieval.json'), JSON.stringify(retrieval))

  // The same request as Swift's dump.
  const fixture = new Uint8Array(readFileSync(join(root, 'evals/fixtures/fake-rulebook.pdf')))
  const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: 'unused' }))
  const contents = new RulebookContents(
    'Power Plant Rush',
    [
      { title: 'Rules', role: 'core', pageCount: 4 },
      { title: 'FAQ', role: 'add_on', pageCount: 4 },
    ],
    ['Big Expansion'],
  )
  const body = provider.requestBody({
    pdf: fixture,
    documentTitle: 'Power Plant Rush',
    question: 'And if I have 3 plants?',
    history: [{ question: 'How many plants can I own?', answer: null, rawAssistantText: '{"verdict":"3"}' }],
    pageSelection: { kind: 'full' },
    contents,
  })
  writeFileSync(join(out, 'request-body.json'), body)
  writeFileSync(join(out, 'timings.json'), JSON.stringify(timings))
  console.log(`wrote ${out}: ${books.length} books, ${lines.length} quotes, ${retrieval.length} selections`)
}
