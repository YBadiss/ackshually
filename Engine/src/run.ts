import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Answer, Turn } from './answer/contract.ts'
import { ClaudeProvider, defaultConfig } from './answer/provider.ts'
import { costUSD } from './answer/pricing.ts'
import type { AnswerResult } from './answer/stream.ts'
import { type BookRole, joinRulebooks, type JoinedRulebook } from './books/contents.ts'
import { matcherHighlighter, withHighlights } from './highlights.ts'
import { type MatchOutcome, QuoteMatcher } from './match/quoteMatcher.ts'
import { defaultSelectionOptions, type PageSelectionMode } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

// `engine run`: bench's `run` through this engine. Writes `results.jsonl` in bench's record format (judge left
// empty) so `swift run bench judge DIR` grades it with the same judge and writes the same report.

interface BookSpec {
  id: string
  title: string
  role: BookRole
  pdf: string
}
interface Question {
  id: string
  question: string
  expected_verdict: string
  tags?: string[]
  expected_pages?: number[]
  expected_book_pages?: { book: string; page: number }[]
  follows?: string
  add_ons?: string[]
}
interface Game {
  id: string
  name: string
  pdf?: string
  books?: BookSpec[]
  questions: Question[]
}

const label = (o: MatchOutcome): string => {
  const ll = (m: { layout: string; fragments: unknown[]; coverage: number }): string =>
    m.layout === 'fragments'
      ? ` (${m.fragments.length} fragments, ${Math.round(m.coverage * 100)}% of the quote)`
      : m.layout === 'partial'
        ? ` (${Math.round(m.coverage * 100)}% of the quote)`
        : ''
  if (o.kind === 'matched') return (o.match.layout === 'partial' ? 'partial match' : 'matched') + ll(o.match)
  if (o.kind === 'matched_other_page') return `matched on p.${o.match.page} (claimed p.${o.claimedPage})` + ll(o.match)
  return `not matched (${o.reason})`
}

export async function run(root: string, args: string[]): Promise<void> {
  const option = (name: string): string | undefined => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) {
    console.error('ANTHROPIC_API_KEY is not set')
    process.exit(2)
  }
  const questionsFile = resolve(root, 'evals', option('--questions') ?? 'questions/m1.json')
  // --pdf-dir DIR: a book whose file name is in DIR is read from there (the scanned variants, `engine ocr-eval`).
  const pdfDir = option('--pdf-dir')
  const pdfPath = (p: string): string => {
    const alt = pdfDir ? join(resolve(pdfDir), p.split('/').pop()!) : null
    return alt && existsSync(alt) ? alt : join(root, p)
  }
  const model = option('--model') ?? 'claude-sonnet-5-5'
  const effort = option('--effort') ?? 'low'
  const timeout = Number(option('--timeout') ?? 120)
  // --answer-language fr: the app's language (#102), as the app sends it.
  const answerLanguage = option('--answer-language') ?? null
  const onlyGames = new Set((option('--game') ?? '').split(',').filter(Boolean))
  const onlyIDs = new Set((option('--id') ?? '').split(',').filter(Boolean))
  const pages: PageSelectionMode =
    option('--pages') === 'auto'
      ? { kind: 'automatic', options: defaultSelectionOptions({ topK: Number(option('--k') ?? 3), neighbors: Number(option('--neighbors') ?? 1) }) }
      : { kind: 'full' }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  const outDir = resolve(option('--out') ?? join(root, 'evals/out', `${stamp}-ts-${model}-json-${effort}`))
  mkdirSync(outDir, { recursive: true })
  const jsonl = join(outDir, 'results.jsonl')
  writeFileSync(
    join(outDir, 'config.txt'),
    `engine: TypeScript (Engine/, PDFium)${pdfDir ? `\npdfs: ${pdfDir}` : ''}${answerLanguage ? `\nanswer language: ${answerLanguage}` : ''}\nmodel: ${model}\nmode: json\neffort: ${effort}\nquestions: ${relative(join(root, 'evals'), questionsFile)}\npages: ${JSON.stringify(pages)}\njudge: (bench judge)\n`,
  )
  if (!existsSync(jsonl)) writeFileSync(jsonl, '')

  const provider = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key }, { model, effort, requestTimeout: timeout }))
  const set = JSON.parse(readFileSync(questionsFile, 'utf8')) as { games: Game[] }
  for (const g of set.games) {
    if (onlyGames.size && !onlyGames.has(g.id)) continue
    const specs: BookSpec[] = g.books ?? [{ id: g.id, title: g.name, role: 'core', pdf: g.pdf! }]
    const missing = specs.filter((b) => !existsSync(join(root, b.pdf)))
    if (missing.length) {
      console.error(`⚠️  ${g.name}: PDF not found (${missing.map((b) => b.pdf).join(', ')}), skipping`)
      continue
    }
    const docs = new Map<string, { joined: JoinedRulebook; rulebook: RulebookIndex; books: BookSpec[] }>()
    const document = async (q: Question) => {
      const ticked = new Set(q.add_ons ?? [])
      const k = [...ticked].sort().join('+')
      let d = docs.get(k)
      if (d) return d
      const inPlay = specs.filter((b) => b.role === 'core' || ticked.has(b.id))
      const notInPlay = specs.filter((b) => b.role === 'add_on' && !ticked.has(b.id)).map((b) => b.title)
      const joined = await joinRulebooks(
        inPlay.map((b) => ({ title: b.title, role: b.role, pdf: new Uint8Array(readFileSync(pdfPath(b.pdf))) })),
        g.name,
        notInPlay,
      )
      if (!joined) throw new Error(`cannot join ${g.name}`)
      d = { joined, rulebook: await RulebookIndex.open(joined.pdf), books: inPlay }
      console.error(`📘 ${g.name} [${inPlay.map((b) => b.title).join(' + ')}]: ${d.rulebook.pageCount} pages, ${Math.round(joined.pdf.length / 1024)} KB`)
      docs.set(k, d)
      return d
    }
    const turnsByID = new Map<string, Turn[]>()
    const seen = new Set<string>()
    for (const q of g.questions) {
      if (onlyIDs.size && !onlyIDs.has(q.id)) continue
      const doc = await document(q)
      const k = [...new Set(q.add_ons ?? [])].sort().join('+')
      const history = (q.follows && turnsByID.get(q.follows)) || []
      const position = q.follows ? 'followup' : seen.has(k) ? 'warm' : 'cold'
      seen.add(k)
      const expected = q.expected_book_pages
        ? q.expected_book_pages.flatMap((p) => {
            const b = doc.books.find((x) => x.id === p.book)
            const dp = b ? doc.joined.contents.documentPage(b.title, p.page) : null
            return dp ? [dp] : []
          })
        : (q.expected_pages ?? [])
      console.error(`  → ${q.id} [${position}] ${q.question.slice(0, 70)}`)
      const rec = await ask(provider, q, g, doc, history, position, pages, expected, timeout, model, effort, answerLanguage)
      turnsByID.set(q.id, [...history, { question: q.question, answer: rec.answer as Answer | null, rawAssistantText: (rec.rawText as string) ?? '' }])
      const hl = (rec.highlights as { quote: string | null; outcome: string }[]).filter((h) => h.quote)
      const f = (x: unknown): string => (typeof x === 'number' ? `${x.toFixed(1)}s` : '–')
      console.error(
        `    ${rec.status} verdict@${f(rec.tVerdict)} step1@${f(rec.tFirstStep)} highlight1@${f(rec.tFirstHighlight)} total@${f(rec.tTotal)} highlights ${hl.filter((h) => h.outcome === 'matched').length}/${hl.length} cost=$${((rec.costUSD as number) ?? 0).toFixed(4)}${rec.error ? ` err=${String(rec.error).slice(0, 160)}` : ''}`,
      )
      appendFileSync(jsonl, JSON.stringify(rec) + '\n')
    }
  }
  console.log(outDir)
}

async function ask(
  provider: ClaudeProvider,
  q: Question,
  g: Game,
  doc: { joined: JoinedRulebook; rulebook: RulebookIndex; books: BookSpec[] },
  history: Turn[],
  position: string,
  pages: PageSelectionMode,
  expected: number[],
  timeout: number,
  model: string,
  effort: string,
  answerLanguage: string | null,
): Promise<Record<string, unknown>> {
  const rec: Record<string, unknown> = {
    id: q.id,
    game: g.id,
    question: q.question,
    model,
    mode: 'json',
    effort,
    position,
    status: 'ok',
    highlights: [],
    expectedVerdict: q.expected_verdict,
    tags: q.tags ?? [],
  }
  if (g.books) {
    rec.books = doc.books.map((b) => b.title)
    rec.documentBytes = doc.joined.pdf.length
  }
  const matcher: QuoteMatcher = doc.rulebook.matcher
  const highlighter = matcherHighlighter(matcher)
  const start = performance.now()
  const t = (): number => (performance.now() - start) / 1000
  const c = doc.joined.contents
  const events = provider.answer({
    pdf: doc.joined.pdf,
    documentTitle: c.gameTitle,
    question: q.question,
    history,
    pageSelection: pages,
    rulebook: doc.rulebook,
    contents: c.needsPromptNote ? c : null,
    answerLanguage,
  })
  let result: AnswerResult | null = null
  const deadline = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), timeout * 1000).unref())
  const consume = (async () => {
    for await (const e of withHighlights(events, highlighter)) {
      if (e.type === 'first_token') rec.tFirstToken ??= t()
      else if (e.type === 'restated_question') rec.tRestated ??= t()
      else if (e.type === 'verdict') rec.tVerdict ??= t()
      else if (e.type === 'evidence' && e.step === 0) rec.tFirstEvidence ??= t()
      else if (e.type === 'step' && e.index === 0) rec.tFirstStep ??= t()
      // New: when the first step's spotlight is ready (Swift's app matches after the step, on the phone).
      else if (e.type === 'highlight' && e.target.kind === 'step' && e.target.step === 0) rec.tFirstHighlight ??= t()
      else if (e.type === 'completed') {
        rec.tTotal = t()
        result = e.result
      }
    }
  })()
  try {
    if ((await Promise.race([consume.then(() => 'done' as const), deadline])) === 'timeout') {
      rec.status = 'timeout'
      rec.error = `no complete answer within ${timeout}s`
      void events.return(undefined)
    }
  } catch (e) {
    rec.status = 'api_error'
    rec.error = String(e)
  }
  const r = result as AnswerResult | null
  if (r) {
    rec.usage = r.usage
    rec.model = r.model
    rec.costUSD = costUSD(r.model, r.usage)
    rec.answer = r.answer
    rec.rawText = r.rawText
    if (!r.answer) rec.status = 'invalid_output'
    rec.error = r.parseError ?? undefined
    if (r.retrieval) {
      const ri = r.retrieval
      const sent = new Set(ri.selection.pages)
      rec.retrieval = {
        pages: ri.selection.pages,
        pageCount: ri.selection.pageCount,
        fullDocument: ri.selection.isFullDocument,
        reason: ri.selection.reason ?? undefined,
        confidence: ri.selection.confidence,
        ranked: ri.selection.ranked.slice(0, 8),
        recall: expected.length ? expected.every((p) => sent.has(p)) : undefined,
        anyExpected: expected.length ? expected.some((p) => sent.has(p)) : undefined,
        representation: ri.representation,
        excerptBytes: ri.excerptBytes,
        prepareSeconds: ri.prepareSeconds,
        fellBack: ri.fellBackToFullDocument,
        fallbackAfter: ri.fallbackAfterSeconds ?? undefined,
        discardedUsage: ri.discardedUsage ?? undefined,
        remappedPages: ri.remappedPages,
      }
    }
  } else if (rec.status === 'ok') {
    rec.status = 'invalid_output'
    rec.error ??= 'stream ended without answer'
  }
  const a = r?.answer
  if (a) {
    const cited = new Set(a.steps.flatMap((s) => s.evidence.map((e) => e.page)))
    if (expected.length) rec.evidencePageCorrect = expected.some((p) => cited.has(p))
    const hs: Record<string, unknown>[] = []
    a.steps.forEach((s, si) => {
      for (const e of s.evidence) {
        const h: Record<string, unknown> = { step: si, page: e.page, quote: e.quote ?? undefined, outcome: 'no_quote', detail: '' }
        if (c.isJoined) {
          const ref = c.reference(e.page)
          h.reference = ref.book ? `${ref.book} p.${ref.page}` : `p.${ref.page}`
        }
        const o = highlighter.highlight(e)
        if (o) {
          h.detail = label(o)
          if (o.kind === 'matched') {
            h.outcome = o.match.layout === 'partial' ? 'partial' : 'matched'
            h.matchedPage = o.match.page
            h.errorRate = o.match.errorRate
          } else if (o.kind === 'matched_other_page') {
            h.outcome = 'matched_other_page'
            h.matchedPage = o.match.page
            h.errorRate = o.match.errorRate
          } else {
            h.outcome = 'not_matched'
            h.errorRate = o.bestErrorRate ?? undefined
          }
          if (o.kind !== 'not_matched') {
            h.rects = o.match.rects.length
            h.geometryScore = o.match.geometryScore ?? undefined
            h.layout = o.match.layout
            h.coverage = o.match.coverage
            h.fragments = o.match.fragments.length
          }
        }
        if (e.box) {
          h.box = e.box
          h.boxCheck = QuoteMatcher.checkBox(e.box)
        }
        hs.push(h)
      }
    })
    rec.highlights = hs
  }
  return rec
}
