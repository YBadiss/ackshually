import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Answer, Turn } from './answer/contract.ts'
import { costUSD, flatCostUSD, parsePrice } from './answer/pricing.ts'
import { type AnswerRequest, ClaudeProvider, defaultConfig } from './answer/provider.ts'
import type { AnswerEvent, AnswerResult, TokenUsage } from './answer/stream.ts'
import { type BookRole, joinRulebooks, type JoinedRulebook } from './books/contents.ts'
import { matcherHighlighter, withHighlights } from './highlights.ts'
import { type BookIndex, bookIndexVersion, buildBookIndex } from './index/bookIndex.ts'
import { claudeJSON } from './index/claudeJSON.ts'
import { buildGlossary, GameIndex, glossaryVersion } from './index/gameIndex.ts'
import { defaultIndexOptions, type IndexAnswerOptions, type PageSelectionMode } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'
import { normalizeString } from './text/normalize.ts'

// `engine conv-eval`: conversations (a question and its follow-ups) through the engine, turn by turn, the way the
// server answers a session: the history it keeps (`keptHistory`), the rule index and router, the prompt cache.
// Each turn records its cost, cache reads and writes, the pages sent, whether it fell back, step-1 latency and
// how many quotes it located. The judge sees the earlier turns (a follow-up like "and the birds?" means nothing
// alone).
//
//   conv-eval check  [--questions F]                         every expected quote is on its page (no API calls)
//   conv-eval run    [--questions F] [--answerer anthropic|openai] [--model M] [--conv c01,c02] [--max-usd 5] [--out DIR]
//                    (openai: --base-url URL --price IN,CACHED,OUT, OPENAI_COMPAT_API_KEY; text path, no PDF retry)
//   conv-eval judge  DIR [--judge-model M]                   grade the turns of a run (Sonnet by default)
//   conv-eval report DIR [DIR…]                              report.md per run; several runs → a comparison table
//
// Question sets: bench's format (`games[].books`, `questions[]` chained by `follows`), plus `conversation`,
// `lang` and `quotes` ({book, page, quote}: exact spans of that book page's text layer).
//
// Answerers: anything with `answer(AnswerRequest) → AnswerEvent stream` (`Answerer` below). The completed event's
// `result.usage` and `result.model` give the cost through `pricing.ts`; an answerer whose model isn't priced
// there sets `costUSD` on its record (`AnswerOutcome.costUSD`). `--answerer anthropic` (default) is the engine's
// `ClaudeProvider`; others register in `answerers`.
//
// Book indexes and glossaries are cached in evals/out/index-cache/ (git-ignored: they summarise the books). A book
// index found in evals/out/prod-index/<sha256>.index.json (copied from the server) is used as is, so the eval
// routes over the same index as production; otherwise it is built (Haiku, a few cents a book).

export interface Answerer {
  /** Shown in config.txt and the report. */
  readonly name: string
  answer(r: AnswerRequest): AsyncGenerator<AnswerEvent>
}

export interface AnswererOptions {
  key: string
  model: string
  effort: string
  /** `--base-url`, `--price IN,CACHED,OUT` (an OpenAI-compatible provider). */
  baseURL?: string
  price?: string
}

/** Index options an answerer needs (the OpenAI-compatible path reads text only: no PDF, no PDF retry). */
export const answererIndexOptions: Record<string, Partial<IndexAnswerOptions>> = {
  openai: { singleBookAsPDF: false, fallbackOnNotCovered: false },
}

/** Answerers by name. A hosted open-weight model plugs in here: map `AnswerRequest` (question, history, the
 *  pages it picks from `r.index`) to its API and stream back `AnswerEvent`s (see `answer/stream.ts`). */
export const answerers: Record<string, (o: AnswererOptions) => Answerer> = {
  anthropic: (o) => {
    const p = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: o.key }, { model: o.model, effort: o.effort, requestTimeout: 120 }))
    return { name: `anthropic ${o.model} (${o.effort})`, answer: (r) => p.answer(r) }
  },
  // An OpenAI-compatible endpoint (docs/open-weights-report.md): OPENAI_COMPAT_API_KEY, --base-url, --price. The
  // page router stays Claude Haiku (ANTHROPIC_API_KEY), as in `engine run --provider openai`.
  openai: (o) => {
    const apiKey = process.env.OPENAI_COMPAT_API_KEY
    if (!apiKey || !o.baseURL || !o.price) throw new Error('--answerer openai needs OPENAI_COMPAT_API_KEY, --base-url and --price IN,CACHED,OUT')
    const price = parsePrice(o.price)
    const router = { apiKey: o.key, baseURL: 'https://api.anthropic.com', anthropicVersion: '2026-10-21', timeoutMs: 20_000 }
    const p = new ClaudeProvider(defaultConfig({ kind: 'apiKey', key: o.key }, { model: o.model, effort: o.effort, requestTimeout: 120, router, openai: { baseURL: o.baseURL, apiKey } }))
    return {
      name: `openai-compatible ${o.baseURL} ${o.model}`,
      async *answer(r) {
        for await (const e of p.answer(r)) {
          // The answer's cost at the provider's flat price (the router's is priced separately).
          yield e.type === 'completed' ? { ...e, result: Object.assign({ ...e.result }, { costUSD: flatCostUSD(price, e.result.usage) }) } : e
        }
      },
    }
  },
}

/** The turns the server keeps of a session (Server `keptHistory`, Core `AnswerRequest.keptHistory`): all up to
 *  10, then the most recent 6 to 10, the first one moving every 5 questions. */
export function keptHistory<T>(turns: T[], max = 10, step = 5): T[] {
  if (turns.length <= max) return turns
  return turns.slice(Math.ceil((turns.length - max) / step) * step)
}

// MARK: Question set

interface BookSpec {
  id: string
  title: string
  role: BookRole
  pdf: string
}
interface QuoteSpec {
  book: string
  page: number
  quote: string
}
export interface ConvQuestion {
  id: string
  question: string
  expected_verdict: string
  expected_confidence?: string
  expected_book_pages?: { book: string; page: number }[]
  quotes?: QuoteSpec[]
  follows?: string
  conversation?: string
  lang?: string
  tags?: string[]
}
interface Game {
  id: string
  name: string
  books: BookSpec[]
  questions: ConvQuestion[]
}
export interface Conversation {
  id: string
  game: Game
  turns: ConvQuestion[]
}

/** Chains of `follows`, in file order; a question that follows nothing starts a conversation. */
export function conversations(set: { games: Game[] }): Conversation[] {
  const out: Conversation[] = []
  for (const g of set.games) {
    const byID = new Map<string, Conversation>()
    for (const q of g.questions) {
      const c = q.follows ? byID.get(q.follows) : undefined
      if (q.follows && !c) throw new Error(`${q.id} follows ${q.follows}, which comes later or is missing`)
      const conv = c ?? { id: q.conversation ?? q.id, game: g, turns: [] }
      if (!c) out.push(conv)
      conv.turns.push(q)
      byID.set(q.id, conv)
    }
  }
  return out
}

interface Doc {
  joined: JoinedRulebook
  rulebook: RulebookIndex
  books: BookSpec[]
  index: GameIndex
}

const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')

async function loadDoc(root: string, key: string | null, g: Game): Promise<Doc> {
  const pdfs = g.books.map((b) => new Uint8Array(readFileSync(join(root, b.pdf))))
  const joined = (await joinRulebooks(g.books.map((b, i) => ({ title: b.title, role: b.role, pdf: pdfs[i]! })), g.name))!
  const rulebook = await RulebookIndex.open(joined.pdf)
  const cache = join(root, 'evals/out/index-cache')
  mkdirSync(cache, { recursive: true })
  const c = key ? { apiKey: key, baseURL: 'https://api.anthropic.com', anthropicVersion: '2026-10-21' } : null
  const books = []
  for (const [i, b] of g.books.entries()) {
    const id = sha(pdfs[i]!)
    const file = join(cache, `book-v${bookIndexVersion}-${id.slice(0, 16)}.json`)
    const prod = join(root, 'evals/out/prod-index', `${id}.index.json`)
    let idx: BookIndex
    if (existsSync(prod)) idx = (JSON.parse(readFileSync(prod, 'utf8')) as { index: BookIndex }).index
    else if (existsSync(file)) idx = JSON.parse(readFileSync(file, 'utf8'))
    else {
      if (!c) throw new Error(`${b.title}: no book index cached and no API key to build one`)
      const part = joined.contents.parts[i]!
      idx = await buildBookIndex(c, pdfs[i]!, rulebook.pageTexts.slice(part.firstPage - 1, part.firstPage - 1 + part.pageCount), b.title)
      writeFileSync(file, JSON.stringify(idx))
      console.error(`  🗂  ${b.title}: book index built, $${costUSD(idx.model, idx.usage)?.toFixed(4)}`)
    }
    books.push({ title: b.title, role: b.role, index: idx })
  }
  const bare = new GameIndex(rulebook, joined.contents, books, null)
  const gkey = GameIndex.key(g.name, g.books.map((b, i) => ({ id: sha(pdfs[i]!), title: b.title, role: b.role })))
  const gfile = join(cache, `game-glossary-v${glossaryVersion}-${gkey.slice(0, 16)}.json`)
  let entries
  if (existsSync(gfile)) entries = JSON.parse(readFileSync(gfile, 'utf8')).entries
  else {
    if (!c) throw new Error(`${g.name}: no glossary cached (${gfile}) and no API key to build one`)
    const gl = await buildGlossary(c, g.name, bare.outline())
    writeFileSync(gfile, JSON.stringify(gl))
    entries = gl.entries
    console.error(`  📖 ${g.name}: glossary built (${entries.length} entries), $${costUSD(gl.model, gl.usage)?.toFixed(4)}`)
  }
  return { joined, rulebook, books: g.books, index: new GameIndex(rulebook, joined.contents, books, entries) }
}

const docPages = (d: Doc, ps: { book: string; page: number }[] | undefined): number[] =>
  (ps ?? []).flatMap((p) => {
    const b = d.books.find((x) => x.id === p.book)
    const dp = b ? d.joined.contents.documentPage(b.title, p.page) : null
    return dp ? [dp] : []
  })

// MARK: Records

export interface TurnRecord {
  id: string
  conversation: string
  turn: number
  lang?: string
  question: string
  expectedVerdict: string
  expectedConfidence?: string
  answerer: string
  model: string
  status: 'ok' | 'api_error' | 'invalid_output'
  error?: string
  answer?: Answer | null
  rawText?: string
  /** The answer's tokens (both attempts when it fell back; every model when it escalated). */
  usage?: TokenUsage
  routeUsage?: TokenUsage
  answerCostUSD?: number
  routeCostUSD?: number
  costUSD?: number
  tFirstToken?: number
  tVerdict?: number
  tFirstStep?: number
  tTotal?: number
  historyTurns: number
  strategy?: string
  routed?: number[]
  /** Pages this turn picked, and every page the request carried (earlier turns' included). */
  pages?: number[]
  seen?: number[]
  /** Pages of the expected quotes (document pages); recall = one of them in the request. */
  quotedPages: number[]
  expectedPages: number[]
  recallTurn?: boolean
  recallRequest?: boolean
  fellBack?: boolean
  fallbackAfter?: number
  /** Escalations to another model (the tier), with why. */
  escalations?: { from: string; to: string; reason: string; afterSeconds: number }[]
  highlights: { page: number; quote: string | null; outcome: string }[]
  quotesMatched: number
  quotesTotal: number
  judge?: { label: string; reason: string; model: string; costUSD: number | null }
  hand?: { label: string; note: string }
}

const f = (x: unknown): string => (typeof x === 'number' ? `${x.toFixed(1)}s` : '–')

async function askTurn(a: Answerer, d: Doc, q: ConvQuestion, conv: string, turn: number, history: Turn[], pageSelection: PageSelectionMode, answerLanguage: string | null): Promise<TurnRecord> {
  const quoted = [...new Set(docPages(d, q.quotes))]
  const rec: TurnRecord = {
    id: q.id,
    conversation: conv,
    turn,
    lang: q.lang,
    question: q.question,
    expectedVerdict: q.expected_verdict,
    expectedConfidence: q.expected_confidence,
    answerer: a.name,
    model: '',
    status: 'ok',
    historyTurns: history.length,
    quotedPages: quoted,
    expectedPages: [...new Set(docPages(d, q.expected_book_pages))],
    highlights: [],
    quotesMatched: 0,
    quotesTotal: 0,
  }
  const c = d.joined.contents
  const highlighter = matcherHighlighter(d.rulebook.matcher)
  const t0 = performance.now()
  const t = (): number => (performance.now() - t0) / 1000
  let result: (AnswerResult & { costUSD?: number; escalations?: TurnRecord['escalations'] }) | null = null
  try {
    const events = a.answer({ pdf: d.joined.pdf, documentTitle: c.gameTitle, question: q.question, history, pageSelection, rulebook: d.rulebook, contents: c.needsPromptNote ? c : null, index: d.index, answerLanguage })
    for await (const e of withHighlights(events, highlighter)) {
      if (e.type === 'first_token') rec.tFirstToken ??= t()
      else if (e.type === 'verdict') rec.tVerdict ??= t()
      else if (e.type === 'step' && e.index === 0) rec.tFirstStep ??= t()
      else if (e.type === 'completed') {
        rec.tTotal = t()
        result = e.result
      }
    }
  } catch (e) {
    rec.status = 'api_error'
    rec.error = String(e).slice(0, 500)
  }
  const r = result as (AnswerResult & { costUSD?: number; escalations?: TurnRecord['escalations'] }) | null
  if (r) {
    rec.model = r.model
    rec.usage = r.usage
    rec.answer = r.answer
    rec.rawText = r.rawText
    if (!r.answer) {
      rec.status = 'invalid_output'
      rec.error = r.parseError ?? 'no answer'
    }
    rec.answerCostUSD = r.costUSD ?? costUSD(r.model, r.usage) ?? undefined
    if (r.escalations?.length) rec.escalations = r.escalations
    const ri = r.retrieval
    if (ri) {
      rec.strategy = ri.strategy
      rec.pages = ri.selection.pages
      rec.seen = ri.seenPages ?? ri.selection.pages
      rec.fellBack = ri.fallbackAfterSeconds !== null
      rec.fallbackAfter = ri.fallbackAfterSeconds ?? undefined
      if (ri.route) {
        rec.routed = ri.route.pages
        rec.routeUsage = ri.route.usage
        rec.routeCostUSD = costUSD(ri.route.model, ri.route.usage) ?? undefined
      }
      if (quoted.length) {
        rec.recallTurn = quoted.some((p) => ri.selection.pages.includes(p))
        rec.recallRequest = ri.selection.isFullDocument || quoted.some((p) => (rec.seen ?? []).includes(p))
      }
    }
    rec.costUSD = (rec.answerCostUSD ?? 0) + (rec.routeCostUSD ?? 0)
  } else if (rec.status === 'ok') {
    rec.status = 'invalid_output'
    rec.error = 'stream ended without an answer'
  }
  if (r?.answer) {
    for (const s of [...r.answer.steps, ...r.answer.branches.flatMap((b) => b.steps)]) {
      for (const e of s.evidence) {
        const o = highlighter.highlight(e)
        const outcome = !o ? 'no_quote' : o.kind === 'matched' ? (o.match.layout === 'partial' ? 'partial' : 'matched') : o.kind
        rec.highlights.push({ page: e.page, quote: e.quote, outcome })
      }
    }
    const quotes = rec.highlights.filter((h) => h.quote)
    rec.quotesTotal = quotes.length
    rec.quotesMatched = quotes.filter((h) => h.outcome === 'matched' || h.outcome === 'partial' || h.outcome === 'matched_other_page').length
  }
  return rec
}

// MARK: Commands

export async function convEval(root: string, args: string[]): Promise<void> {
  const option = (name: string): string | undefined => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const cmd = args[0]
  const questionsFile = resolve(root, 'evals', option('--questions') ?? 'questions/root-followups.json')
  const set = JSON.parse(readFileSync(questionsFile, 'utf8')) as { games: Game[] }

  if (cmd === 'check') {
    let bad = 0
    let n = 0
    for (const g of set.games) {
      const d = await loadDoc(root, process.env.ANTHROPIC_API_KEY ?? null, g).catch(async () => {
        // No index yet: the quotes only need the text.
        const pdfs = g.books.map((b) => new Uint8Array(readFileSync(join(root, b.pdf))))
        const joined = (await joinRulebooks(g.books.map((b, i) => ({ title: b.title, role: b.role, pdf: pdfs[i]! })), g.name))!
        return { joined, rulebook: await RulebookIndex.open(joined.pdf), books: g.books } as Omit<Doc, 'index'> as Doc
      })
      const convs = conversations({ games: [g] })
      console.log(`${g.name}: ${convs.length} conversations, ${g.questions.length} turns (${convs.map((c) => c.turns.length).join(', ')})`)
      for (const q of g.questions) {
        if (!q.quotes?.length) {
          console.log(`  ✗ ${q.id}: no quote`)
          bad++
          continue
        }
        for (const qt of q.quotes) {
          n++
          const p = docPages(d, [qt])[0]
          const text = p ? d.rulebook.pageTexts[p - 1]! : ''
          // Exact span of the text layer, line breaks read as spaces.
          const flat = text.replace(/\s+/g, ' ')
          const exact = flat.includes(qt.quote.replace(/\s+/g, ' '))
          const folded = (x: string): string => String.fromCodePoint(...normalizeString(x).chars)
          const loose = folded(flat).includes(folded(qt.quote))
          const o = p ? d.rulebook.matcher.match(qt.quote, p) : null
          const hl = o?.kind === 'matched' ? o.match.layout : o?.kind ?? 'no page'
          if (!exact) bad++
          console.log(`  ${exact ? '✓' : loose ? '~' : '✗'} ${q.id} ${qt.book} p.${qt.page} (doc p.${p}) highlight: ${hl}${exact ? '' : `  "${qt.quote}"`}`)
        }
      }
    }
    console.log(`\n${n - bad}/${n} quotes exact on their page${bad ? `; ${bad} to fix` : ''}`)
    if (bad) process.exit(1)
    return
  }

  if (cmd === 'judge') return judgeRun(root, args[1]!, option('--judge-model') ?? 'claude-sonnet-5-5', set)
  if (cmd === 'report') {
    const dirs = args.slice(1).filter((a) => !a.startsWith('--') && a !== option('--questions'))
    for (const d of dirs) writeFileSync(join(d, 'report.md'), runReport(d))
    if (dirs.length > 1) console.log(compareRuns(dirs))
    else console.log(readFileSync(join(dirs[0]!, 'report.md'), 'utf8'))
    return
  }
  if (cmd !== 'run') {
    console.error('usage: conv-eval check | run | judge DIR | report DIR [DIR…]')
    process.exit(1)
  }

  const key = process.env.ANTHROPIC_API_KEY
  if (!key) {
    console.error('ANTHROPIC_API_KEY is not set')
    process.exit(2)
  }
  const model = option('--model') ?? 'claude-sonnet-5-5'
  const effort = option('--effort') ?? 'low'
  const answererName = option('--answerer') ?? 'anthropic'
  const make = answerers[answererName]
  if (!make) throw new Error(`unknown answerer ${answererName} (${Object.keys(answerers).join(', ')})`)
  const answerer = make({ key, model, effort, baseURL: option('--base-url'), price: option('--price') })
  // The owner's app is in French: answers in French, as production writes them. `--answer-language none`: no rule.
  const lang = option('--answer-language') ?? 'fr'
  const answerLanguage = lang === 'none' ? null : lang
  const indexOptions: IndexAnswerOptions = defaultIndexOptions({ ...answererIndexOptions[answererName], ...JSON.parse(option('--index-options') ?? '{}') })
  const only = new Set((option('--conv') ?? '').split(',').filter(Boolean))
  const maxUSD = Number(option('--max-usd') ?? 5)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  const label = option('--label') ?? `${answererName}-${model}`
  const outDir = resolve(option('--out') ?? join(root, 'evals/out', `${stamp}-conv-${label}`))
  mkdirSync(outDir, { recursive: true })
  writeFileSync(
    join(outDir, 'config.txt'),
    `engine: TypeScript (Engine/, conv-eval)\nanswerer: ${answerer.name}\nmodel: ${model}\neffort: ${effort}\nanswer language: ${answerLanguage ?? '(none)'}\nquestions: ${relative(join(root, 'evals'), questionsFile)}\npages: index ${JSON.stringify(indexOptions)}\nhistory: keptHistory (10, step 5)\n`,
  )
  const jsonl = join(outDir, 'turns.jsonl')
  const done = new Set(existsSync(jsonl) ? readFileSync(jsonl, 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as TurnRecord).id) : [])
  const prior = existsSync(jsonl) ? readFileSync(jsonl, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as TurnRecord) : []
  let spent = prior.reduce((n, r) => n + (r.costUSD ?? 0), 0)
  const docs = new Map<string, Doc>()
  for (const conv of conversations(set)) {
    if (only.size && !only.has(conv.id)) continue
    let d = docs.get(conv.game.id)
    if (!d) {
      d = await loadDoc(root, key, conv.game)
      docs.set(conv.game.id, d)
      console.error(`📘 ${conv.game.name}: ${d.rulebook.pageCount} pages, ${Math.round(d.joined.pdf.length / 1024)} KB, glossary ${d.index.glossary.length} entries`)
    }
    const history: Turn[] = []
    for (const [i, q] of conv.turns.entries()) {
      const old = prior.find((r) => r.id === q.id)
      if (done.has(q.id) && old) {
        history.push({ question: q.question, answer: old.answer ?? null, rawAssistantText: old.rawText ?? '' })
        continue
      }
      if (spent > maxUSD) {
        console.error(`⛔ spent $${spent.toFixed(2)} > --max-usd ${maxUSD}: stopping`)
        console.log(outDir)
        return
      }
      const rec = await askTurn(answerer, d, q, conv.id, i + 1, keptHistory(history), { kind: 'index', options: indexOptions }, answerLanguage)
      spent += rec.costUSD ?? 0
      appendFileSync(jsonl, JSON.stringify(rec) + '\n')
      history.push({ question: q.question, answer: rec.answer ?? null, rawAssistantText: rec.rawText ?? '' })
      const u = rec.usage
      console.error(
        `${q.id} [${rec.historyTurns}h] ${rec.status} ${rec.answer?.confidence ?? ''} step1 ${f(rec.tFirstStep)} total ${f(rec.tTotal)} pages ${JSON.stringify(rec.pages ?? [])} recall ${rec.recallRequest ?? '-'}${rec.fellBack ? ' FELL BACK' : ''}${rec.escalations?.length ? ` ESCALATED(${rec.escalations.map((e) => e.reason).join(',')})` : ''} quotes ${rec.quotesMatched}/${rec.quotesTotal} read ${u?.cacheReadInputTokens ?? 0} write ${u?.cacheCreationInputTokens ?? 0} in ${u?.inputTokens ?? 0} $${(rec.costUSD ?? 0).toFixed(4)} (run $${spent.toFixed(3)})${rec.error ? ` err=${rec.error.slice(0, 200)}` : ''}`,
      )
    }
  }
  console.error(`run total $${spent.toFixed(3)}`)
  console.log(outDir)
}

// MARK: Judge (with the conversation)

const judgeSchema = {
  type: 'object',
  properties: { label: { type: 'string', enum: ['correct', 'partially_correct', 'incorrect'] }, reason: { type: 'string' } },
  required: ['label', 'reason'],
  additionalProperties: false,
}

async function judgeRun(root: string, dir: string, model: string, set: { games: Game[] }): Promise<void> {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error('ANTHROPIC_API_KEY is not set')
  const file = join(dir, 'turns.jsonl')
  const recs = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as TurnRecord)
  const convs = conversations(set)
  const docs = new Map<string, Doc>()
  let cost = 0
  for (const rec of recs) {
    if (rec.judge || !rec.answer) continue
    const conv = convs.find((c) => c.turns.some((t) => t.id === rec.id))
    if (!conv) continue
    let d = docs.get(conv.game.id)
    if (!d) docs.set(conv.game.id, (d = await loadDoc(root, key, conv.game)))
    const c = d.joined.contents
    const a = rec.answer
    const earlier = recs.filter((r) => r.conversation === rec.conversation && r.turn < rec.turn).sort((x, y) => x.turn - y.turn)
    const cited = [...new Set([...a.steps.flatMap((s) => s.evidence.map((e) => e.page)), ...rec.expectedPages])].filter((p) => p >= 1 && p <= d.rulebook.pageCount).sort((x, y) => x - y)
    const pages = cited.map((p) => {
      const ref = c.reference(p)
      return `--- page ${p} (${ref.book ?? ''} p.${ref.page}) ---\n${d.rulebook.pageTexts[p - 1]!.slice(0, 6000)}`
    })
    const branches = a.branches.map((b) => `- if ${b.condition}: ${b.verdict}`).join('\n')
    const prompt =
      'You grade a board-game rules assistant. Compare its ruling with the expected ruling.\n' +
      '"correct": same outcome for the situation asked (wording may differ; extra correct detail is fine).\n' +
      '"partially_correct": right direction but misses or gets wrong an important condition/exception, or only gives the right answer as a branch.\n' +
      '"incorrect": different outcome, or claims the rulebook says something it does not.\n' +
      'Use the RULEBOOK PAGES below to check any extra claims (branches, examples, exceptions). A claim supported by those pages is fine even if the expected ruling does not mention it. Only treat a claim as invented if it is absent from or contradicts the pages (PDF text may be scrambled by layout; read generously).\n' +
      'If the expected ruling says the rulebook does not cover it, a response that clearly says so (confidence not_covered or inferred, flagged as not stated) is correct.\n' +
      'The question is a turn of a conversation at the table: read it with the earlier turns (who "I", "they", "it" are).\n' +
      'The rulebooks and the answer may be in French; judge the meaning.\n\n' +
      `Rulebooks in play: ${c.parts.map((p) => p.title).join(', ')}.\n` +
      (earlier.length ? `Earlier in the conversation:\n${earlier.map((e) => `- Q: ${e.question}\n  A: ${e.answer?.verdict ?? '(no answer)'}`).join('\n')}\n` : '') +
      `Question: ${rec.question}\nExpected ruling: ${rec.expectedVerdict}${rec.expectedConfidence ? ` (expected confidence: ${rec.expectedConfidence})` : ''}\n\n` +
      `Assistant verdict: ${a.verdict}\nAssistant confidence: ${a.confidence}\n` +
      (branches ? `Assistant branches:\n${branches}\n` : '') +
      (a.assumptions.length ? `Assistant assumptions:\n${a.assumptions.map((x) => `- ${x}`).join('\n')}\n` : '') +
      `Assistant reasoning steps:\n${a.steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n')}\n\n` +
      `RULEBOOK PAGES (text layer):\n${pages.join('\n') || '(none)'}`
    try {
      const r = await claudeJSON<{ label: string; reason: string }>(
        { apiKey: key, baseURL: 'https://api.anthropic.com', anthropicVersion: '2026-10-21', timeoutMs: 120_000 },
        { model, max_tokens: 4000, output_config: { effort: 'low', format: { type: 'json_schema', schema: judgeSchema } }, messages: [{ role: 'user', content: prompt }] },
      )
      const jc = costUSD(r.model, r.usage)
      cost += jc ?? 0
      rec.judge = { label: r.value.label, reason: r.value.reason, model: r.model, costUSD: jc }
      console.error(`  ${rec.id}: ${rec.judge.label}`)
    } catch (e) {
      console.error(`  ${rec.id}: judge failed ${String(e).slice(0, 200)}`)
    }
  }
  writeFileSync(file, recs.map((r) => JSON.stringify(r)).join('\n') + '\n')
  writeFileSync(join(dir, 'report.md'), runReport(dir))
  console.error(`judge cost $${cost.toFixed(3)}`)
  console.log(join(dir, 'report.md'))
}

// MARK: Report

const pct = (a: number, b: number): string => (b ? `${Math.round((100 * a) / b)}%` : '–')
const quantile = (xs: number[], q: number): number | null => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!
}
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const usd = (x: number | null | undefined, d = 4): string => (x == null ? '–' : `$${x.toFixed(d)}`)
const sec = (x: number | null | undefined): string => (x == null ? '–' : `${x.toFixed(1)} s`)

export function loadRun(dir: string): TurnRecord[] {
  const recs = readFileSync(join(dir, 'turns.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as TurnRecord)
  // Hand checks (hand.json: {id: {label, note}}) override the judge.
  const hf = join(dir, 'hand.json')
  if (existsSync(hf)) {
    const hand = JSON.parse(readFileSync(hf, 'utf8')) as Record<string, { label: string; note: string }>
    for (const r of recs) if (hand[r.id]) r.hand = hand[r.id]
  }
  return recs
}

export interface RunSummary {
  turns: number
  correct: number
  partial: number
  incorrect: number
  judged: number
  handCorrect: number
  handPartial: number
  handIncorrect: number
  allQuotesMatched: number
  quotesMatched: number
  quotesTotal: number
  step1Median: number | null
  step1P90: number | null
  firstCost: number | null
  followCost: number | null
  followCostMedian: number | null
  totalCost: number
  fallbacks: number
  escalated: number
  recall: number
  recallOf: number
  cacheRead: number
  cacheWrite: number
  input: number
}

export function summarize(recs: TurnRecord[]): RunSummary {
  const label = (r: TurnRecord): string | undefined => r.hand?.label ?? r.judge?.label
  const follow = recs.filter((r) => r.turn > 1)
  return {
    turns: recs.length,
    correct: recs.filter((r) => r.judge?.label === 'correct').length,
    partial: recs.filter((r) => r.judge?.label === 'partially_correct').length,
    incorrect: recs.filter((r) => r.judge && r.judge.label === 'incorrect').length,
    judged: recs.filter((r) => r.judge).length,
    handCorrect: recs.filter((r) => label(r) === 'correct').length,
    handPartial: recs.filter((r) => label(r) === 'partially_correct').length,
    handIncorrect: recs.filter((r) => label(r) === 'incorrect').length,
    allQuotesMatched: recs.filter((r) => r.quotesTotal > 0 && r.quotesMatched === r.quotesTotal).length,
    quotesMatched: recs.reduce((n, r) => n + r.quotesMatched, 0),
    quotesTotal: recs.reduce((n, r) => n + r.quotesTotal, 0),
    step1Median: quantile(recs.flatMap((r) => (r.tFirstStep != null ? [r.tFirstStep] : [])), 0.5),
    step1P90: quantile(recs.flatMap((r) => (r.tFirstStep != null ? [r.tFirstStep] : [])), 0.9),
    firstCost: mean(recs.filter((r) => r.turn === 1).map((r) => r.costUSD ?? 0)),
    followCost: mean(follow.map((r) => r.costUSD ?? 0)),
    followCostMedian: quantile(follow.map((r) => r.costUSD ?? 0), 0.5),
    totalCost: recs.reduce((n, r) => n + (r.costUSD ?? 0), 0),
    fallbacks: recs.filter((r) => r.fellBack).length,
    escalated: recs.filter((r) => r.escalations?.length).length,
    recall: recs.filter((r) => r.recallRequest).length,
    recallOf: recs.filter((r) => r.recallRequest !== undefined).length,
    cacheRead: recs.reduce((n, r) => n + (r.usage?.cacheReadInputTokens ?? 0), 0),
    cacheWrite: recs.reduce((n, r) => n + (r.usage?.cacheCreationInputTokens ?? 0), 0),
    input: recs.reduce((n, r) => n + (r.usage?.inputTokens ?? 0), 0),
  }
}

export function runReport(dir: string): string {
  const recs = loadRun(dir)
  const s = summarize(recs)
  const cfg = existsSync(join(dir, 'config.txt')) ? readFileSync(join(dir, 'config.txt'), 'utf8') : ''
  let md = `# Conversation eval\n\n\`\`\`\n${cfg.trim()}\n\`\`\`\n\n`
  md += '| Metric | Value |\n|---|---|\n'
  md += `| Turns | ${s.turns} (${new Set(recs.map((r) => r.conversation)).size} conversations) |\n`
  md += `| Correct — LLM judge | ${s.correct}/${s.turns} (+${s.partial} partial, ${s.incorrect} incorrect; ${s.turns - s.judged} not judged) |\n`
  if (recs.some((r) => r.hand)) md += `| Correct — after hand check | ${s.handCorrect}/${s.turns} (+${s.handPartial} partial, ${s.handIncorrect} incorrect) |\n`
  md += `| Every quote located | ${s.allQuotesMatched}/${s.turns} turns (${s.quotesMatched}/${s.quotesTotal} quotes) |\n`
  md += `| Step 1 median / p90 | ${sec(s.step1Median)} / ${sec(s.step1P90)} |\n`
  md += `| Cost: first turn (mean) / follow-up (mean, median) | ${usd(s.firstCost)} / ${usd(s.followCost)}, ${usd(s.followCostMedian)} |\n`
  md += `| Total answer cost (router included, judge not) | ${usd(s.totalCost, 3)} |\n`
  md += `| Fallbacks (not_covered retry) | ${s.fallbacks}/${s.turns} (${pct(s.fallbacks, s.turns)}) |\n`
  if (s.escalated) md += `| Escalated to the stronger model | ${s.escalated}/${s.turns} (${pct(s.escalated, s.turns)}) |\n`
  md += `| Quoted page in the request | ${s.recall}/${s.recallOf} |\n`
  md += `| Tokens: cache read / cache write / uncached input | ${s.cacheRead} / ${s.cacheWrite} / ${s.input} |\n\n`
  md += '| Turn | Hist | Judge | Hand | Conf | Pages (turn) | Quoted p. in request | Fell back | Esc. | Quotes | Step 1 | Read | Write | Cost |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n'
  for (const r of recs) {
    md += `| ${r.id} | ${r.historyTurns} | ${r.judge?.label ?? '–'} | ${r.hand?.label ?? ''} | ${r.answer?.confidence ?? r.status} | ${(r.pages ?? []).join(',')} | ${r.recallRequest === undefined ? '–' : r.recallRequest ? '✓' : `✗ (${r.quotedPages.join(',')})`} | ${r.fellBack ? `yes @${f(r.fallbackAfter)}` : ''} | ${r.escalations?.map((e) => e.reason).join(', ') ?? ''} | ${r.quotesMatched}/${r.quotesTotal} | ${sec(r.tFirstStep)} | ${r.usage?.cacheReadInputTokens ?? 0} | ${r.usage?.cacheCreationInputTokens ?? 0} | ${usd(r.costUSD)} |\n`
  }
  const notes = recs.filter((r) => (r.judge && r.judge.label !== 'correct') || r.hand || r.error)
  if (notes.length) {
    md += '\n## Notes\n\n'
    for (const r of notes) {
      md += `- **${r.id}** (${r.question}) → "${r.answer?.verdict ?? r.error ?? ''}"`
      if (r.judge && r.judge.label !== 'correct') md += `\n  - judge **${r.judge.label}**: ${r.judge.reason}`
      if (r.hand) md += `\n  - hand **${r.hand.label}**: ${r.hand.note}`
      md += '\n'
    }
  }
  return md
}

export function compareRuns(dirs: string[]): string {
  let md = '| Run | Correct (judge) | After hand check | Every quote located | Step 1 median / p90 | First turn | Follow-up mean / median | Fallbacks | Escalated | Total |\n|---|---|---|---|---|---|---|---|---|---|\n'
  for (const d of dirs) {
    const recs = loadRun(d)
    const s = summarize(recs)
    const name = d.split('/').filter(Boolean).pop()
    md += `| ${name} | ${s.correct}/${s.turns} +${s.partial} partial (${s.incorrect} wrong) | ${recs.some((r) => r.hand) ? `${s.handCorrect}/${s.turns} +${s.handPartial} (${s.handIncorrect} wrong)` : '–'} | ${s.allQuotesMatched}/${s.turns} | ${sec(s.step1Median)} / ${sec(s.step1P90)} | ${usd(s.firstCost)} | ${usd(s.followCost)} / ${usd(s.followCostMedian)} | ${s.fallbacks}/${s.turns} | ${s.escalated}/${s.turns} | ${usd(s.totalCost, 2)} |\n`
  }
  return md
}

/** Runs in a folder, oldest first (for scripts). */
export const runDirs = (dir: string): string[] => readdirSync(dir).map((x) => join(dir, x)).filter((x) => existsSync(join(x, 'turns.jsonl'))).sort()
