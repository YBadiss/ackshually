import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import type { Answer, Photo, Turn } from './answer/contract.ts'
import { ClaudeProvider, defaultConfig } from './answer/provider.ts'
import { costUSD, type FlatPrice, flatCostUSD, parsePrice } from './answer/pricing.ts'
import type { TokenUsage } from './answer/stream.ts'
import type { GameIndex } from './index/gameIndex.ts'
import type { AnswerResult } from './answer/stream.ts'
import { type BookRole, joinRulebooks, type JoinedRulebook } from './books/contents.ts'
import { check, type Expect } from './evalChecks.ts'
import { matcherHighlighter, withHighlights } from './highlights.ts'
import { type MatchOutcome, QuoteMatcher } from './match/quoteMatcher.ts'
import { defaultIndexOptions, defaultSelectionOptions, type PageSelectionMode } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'

// `engine run`: the live eval of a question set. Writes `results.jsonl` in bench's record format (judge left
// empty) so `swift run bench judge DIR` grades it and writes the report.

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
  /** From the repository's root; not committed (assets/photos). */
  photos?: string[]
  /** Asked with a `spoken_answer` even with `--no-spoken`. */
  spoken?: boolean
  /** The app's language, when not `--answer-language`. */
  language?: string
  /** Checked by code, right away (`evalChecks.ts`). */
  expect?: Expect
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
  // --provider openai: an OpenAI-compatible endpoint (open-weight models, docs/open-weights-report.md), key in
  // OPENAI_COMPAT_API_KEY, --base-url, --price IN,CACHED,OUT (USD per million tokens) for the cost, and optionally
  // --reasoning-effort. Text paths only: --pages text, or --pages index-text, which still needs ANTHROPIC_API_KEY
  // for the index (page router, Haiku).
  const providerKind = option('--provider') ?? 'claude'
  const pagesOption = option('--pages') ?? 'index'
  const key = process.env.ANTHROPIC_API_KEY ?? ''
  if (!key && !(providerKind === 'openai' && pagesOption === 'text')) {
    console.error('ANTHROPIC_API_KEY is not set (Claude answers, and the rulebook index and router)')
    process.exit(2)
  }
  const openaiKey = process.env.OPENAI_COMPAT_API_KEY
  // Also without --provider: something that speaks Claude's API, such as a translator to another model.
  const baseURL = option('--base-url')
  const price: FlatPrice | null = option('--price') ? parsePrice(option('--price')!) : null
  if (providerKind === 'openai' && (!openaiKey || !baseURL || !price)) {
    console.error('--provider openai needs OPENAI_COMPAT_API_KEY, --base-url and --price IN,CACHED,OUT')
    process.exit(2)
  }
  // --budget USD: stop before the next question once the answers (and router calls) cost this much.
  const budget = Number(option('--budget') ?? Infinity)
  let spent = 0
  const questionsFile = resolve(root, 'evals', option('--questions') ?? 'questions/m1.json')
  // --pdf-dir DIR: a book whose file name is in DIR is read from there (the scanned variants, `engine ocr-eval`).
  const pdfDir = option('--pdf-dir')
  const pdfPath = (p: string): string => {
    const alt = pdfDir ? join(resolve(pdfDir), p.split('/').pop()!) : null
    return alt && existsSync(alt) ? alt : join(root, p)
  }
  const model = option('--model') ?? 'claude-sonnet-5-6'
  const effort = option('--effort') ?? 'low'
  const timeout = Number(option('--timeout') ?? 120)
  // --answer-language fr: the app's language (#102), as the app sends it.
  const answerLanguage = option('--answer-language') ?? null
  // --old-client: asked as by builds that don't know setting up, points and needs_more.
  const kinds = !args.includes('--old-client')
  // --no-spoken: without the short `spoken_answer`, which every client now asks for (2027-01-02, one ask screen).
  const spoken = !args.includes('--no-spoken')
  // --repeat 3: each question that many times (an answer isn't the same twice).
  const repeat = Number(option('--repeat') ?? 1)
  const failed: string[] = []
  let checked = 0
  const onlyGames = new Set((option('--game') ?? '').split(',').filter(Boolean))
  const onlyIDs = new Set((option('--id') ?? '').split(',').filter(Boolean))
  // --pages index (the default): as in production (text, one book as its PDF with a photo, PDF retry on not_covered).
  // full: every book as PDF, always. index-text: the
  // same with text only (no PDF anywhere), for a model that can't read PDFs. text: every page's text, no index and no router.
  const pages: PageSelectionMode =
    pagesOption === 'auto'
      ? { kind: 'automatic', options: defaultSelectionOptions({ topK: Number(option('--k') ?? 3), neighbors: Number(option('--neighbors') ?? 1) }) }
      : pagesOption === 'index'
        ? { kind: 'index', options: defaultIndexOptions() }
        : pagesOption === 'index-text'
          ? { kind: 'index', options: defaultIndexOptions({ singleBookAsPDF: 'never', fallbackOnNotCovered: false }) }
          : { kind: 'full' }
  const wholeText = pagesOption === 'text'
  if (providerKind === 'openai' && !wholeText && pagesOption !== 'index-text') {
    console.error('--provider openai answers from text only: add --pages text or --pages index-text')
    process.exit(2)
  }
  const reasoningEffort = option('--reasoning-effort')
  const extraBody = reasoningEffort ? { reasoning_effort: reasoningEffort } : undefined
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  const outDir = resolve(option('--out') ?? join(root, 'evals/out', `${stamp}-ts-${model.split('/').pop()}-json-${effort}`))
  mkdirSync(outDir, { recursive: true })
  const jsonl = join(outDir, 'results.jsonl')
  writeFileSync(
    join(outDir, 'config.txt'),
    `engine: TypeScript (Engine/, PDFium)${pdfDir ? `\npdfs: ${pdfDir}` : ''}${answerLanguage ? `\nanswer language: ${answerLanguage}` : ''}${providerKind === 'openai' ? `\nprovider: OpenAI-compatible ${baseURL}\nprice: ${JSON.stringify(price)}\nreasoning effort: ${reasoningEffort ?? '(provider default)'}` : ''}\nmodel: ${model}\nmode: json\neffort: ${effort}\nclient: ${kinds ? 'knows the other kinds' : 'old'}\nspoken answer: ${spoken ? 'every question' : 'only where the set says so'}\nquestions: ${relative(join(root, 'evals'), questionsFile)}\npages: ${wholeText ? 'whole book as text' : JSON.stringify(pages)}\njudge: (bench judge)\n`,
  )
  if (!existsSync(jsonl)) writeFileSync(jsonl, '')

  const router = { apiKey: key, baseURL: 'https://api.anthropic.com', anthropicVersion: '2026-10-21', timeoutMs: 20_000 }
  const set = JSON.parse(readFileSync(questionsFile, 'utf8')) as { games: Game[] }
  const provider = new ClaudeProvider(
    defaultConfig(
      { kind: 'apiKey', key },
      { model, effort, requestTimeout: timeout, router, ...(baseURL ? { baseURL } : {}), openai: providerKind === 'openai' ? { baseURL: baseURL!, apiKey: openaiKey!, extraBody } : null },
    ),
  )
  const cost = (m: string, u: TokenUsage): number | null => (price ? flatCostUSD(price, u) : costUSD(m, u))
  for (const g of set.games) {
    if (onlyGames.size && !onlyGames.has(g.id)) continue
    const specs: BookSpec[] = g.books ?? [{ id: g.id, title: g.name, role: 'core', pdf: g.pdf! }]
    const missing = specs.filter((b) => !existsSync(join(root, b.pdf)))
    if (missing.length) {
      console.error(`⚠️  ${g.name}: PDF not found (${missing.map((b) => b.pdf).join(', ')}), skipping`)
      continue
    }
    const docs = new Map<string, { joined: JoinedRulebook; rulebook: RulebookIndex; books: BookSpec[]; index: GameIndex | null }>()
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
      const rulebook = await RulebookIndex.open(joined.pdf)
      let index: GameIndex | null = null
      if (pages.kind === 'index') {
        const { buildEngineGameIndex } = await import('./indexEval.ts')
        index = await buildEngineGameIndex(root, key, g.name, { books: inPlay, joined, rulebook })
      }
      d = { joined, rulebook, books: inPlay, index }
      console.error(`📘 ${g.name} [${inPlay.map((b) => b.title).join(' + ')}]: ${d.rulebook.pageCount} pages, ${Math.round(joined.pdf.length / 1024)} KB`)
      docs.set(k, d)
      return d
    }
    const turnsByID = new Map<string, Turn[]>()
    const seen = new Set<string>()
    for (const q of g.questions.flatMap((q) => Array.from({ length: repeat }, () => q))) {
      if (onlyIDs.size && !onlyIDs.has(q.id)) continue
      if (spent >= budget) {
        console.error(`🛑 budget: $${spent.toFixed(4)} spent of $${budget}, stopping before ${q.id}`)
        break
      }
      const absent = (q.photos ?? []).filter((p) => !existsSync(join(root, p)))
      if (absent.length) {
        console.error(`⚠️  ${q.id}: ${absent.join(', ')} not found, skipping`)
        continue
      }
      const photos: Photo[] = (q.photos ?? []).map((p) => new Uint8Array(readFileSync(join(root, p)))).map((jpeg) => ({ id: createHash('sha256').update(jpeg).digest('hex'), jpeg }))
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
      const sent: PageSelectionMode = wholeText
        ? { kind: 'pages', pages: Array.from({ length: doc.rulebook.pageCount }, (_, i) => i + 1), representation: 'text' }
        : pages
      const rec = await ask(provider, q, g, doc, history, position, sent, expected, timeout, model, effort, q.language ?? answerLanguage, cost, kinds, spoken || q.spoken === true, photos)
      spent += ((rec.costUSD as number) ?? 0) + ((rec.routerCostUSD as number) ?? 0)
      turnsByID.set(q.id, [...history, { question: q.question, photos, answer: rec.answer as Answer | null, rawAssistantText: (rec.rawText as string) ?? '' }])
      const hl = (rec.highlights as { quote: string | null; outcome: string }[]).filter((h) => h.quote)
      const f = (x: unknown): string => (typeof x === 'number' ? `${x.toFixed(1)}s` : '–')
      console.error(
        `    ${rec.status} verdict@${f(rec.tVerdict)} step1@${f(rec.tFirstStep)} highlight1@${f(rec.tFirstHighlight)} total@${f(rec.tTotal)} highlights ${hl.filter((h) => h.outcome === 'matched').length}/${hl.length} cost=$${((rec.costUSD as number) ?? 0).toFixed(4)} (run $${spent.toFixed(4)})${rec.error ? ` err=${String(rec.error).slice(0, 160)}` : ''}`,
      )
      if (q.expect) {
        const checks = check(rec.answer as Answer | null, q.expect)
        rec.checks = checks
        checked++
        const wrong = checks.filter((c) => !c.ok)
        if (wrong.length) failed.push(q.id)
        for (const c of wrong) console.error(`    ❌ ${c.name}${c.got === undefined ? '' : `; got: ${c.got.replaceAll('\n', ' / ')}`}`)
        if (!wrong.length) console.error(`    ✅ ${(rec.answer as Answer).verdict}`)
      }
      appendFileSync(jsonl, JSON.stringify(rec) + '\n')
    }
  }
  console.error(`💵 answers${pages.kind === 'index' ? ' + router' : ''}: $${spent.toFixed(4)}`)
  if (checked) console.error(`${failed.length ? '❌' : '✅'} ${checked - failed.length} of ${checked} pass${failed.length ? `; not: ${failed.join(', ')}` : ''}`)
  console.log(outDir)
}

async function ask(
  provider: ClaudeProvider,
  q: Question,
  g: Game,
  doc: { joined: JoinedRulebook; rulebook: RulebookIndex; books: BookSpec[]; index: GameIndex | null },
  history: Turn[],
  position: string,
  pages: PageSelectionMode,
  expected: number[],
  timeout: number,
  model: string,
  effort: string,
  answerLanguage: string | null,
  cost: (model: string, u: TokenUsage) => number | null,
  kinds: boolean,
  spoken: boolean,
  photos: Photo[],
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
    index: doc.index,
    answerLanguage,
    kinds,
    photos,
    spoken,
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
      // When the first step's spotlight is ready (highlights come in the answer stream).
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
    rec.costUSD = cost(r.model, r.usage)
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
        strategy: ri.strategy,
        route: ri.route ?? undefined,
      }
      if (ri.route) rec.routerCostUSD = costUSD(ri.route.model, ri.route.usage)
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
