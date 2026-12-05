import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Answer, Turn } from './answer/contract.ts'
import { costUSD } from './answer/pricing.ts'
import { ClaudeProvider, defaultConfig } from './answer/provider.ts'
import type { AnswerResult, TokenUsage } from './answer/stream.ts'
import { type BookRole, joinRulebooks, type JoinedRulebook } from './books/contents.ts'
import { matcherHighlighter, withHighlights } from './highlights.ts'
import { PageIndex, type PageSelectionMode, words } from './retrieval/pageIndex.ts'
import { RulebookIndex } from './retrieval/rulebook.ts'
import { type BookIndex as EngineBookIndex, bookIndexVersion, buildBookIndex as buildEngineBookIndex } from './index/bookIndex.ts'
import { GameIndex, type GlossaryEntry, buildGlossary, glossaryVersion } from './index/gameIndex.ts'
import { defaultIndexOptions } from './retrieval/pageIndex.ts'

// `engine index-eval`: the rulebook-index experiment (docs/index-report.md). Builds a rule index per book with a
// cheap model (topics per page + the game's table-talk glossary), compares page routers offline (recall), and runs
// answer strategies live, writing bench-format records (`results.jsonl`, graded by `swift run bench judge DIR`)
// plus `index.jsonl` with each question's routing (router time, pages, recall).
//
//   index-eval build  [--questions F]                       build (or reuse) every book's rule index
//   index-eval recall [--questions F] [--k 4,6]             offline recall of each router (Haiku router: live calls)
//   index-eval run --strategy S [--questions F] [--out DIR] live answers; S in current | bm25-pdf | bm25x-text |
//                                                           route-text | route-pdf | fulltext
//
// Book indexes are cached by sha256 under evals/out/index-cache/ (git-ignored: they summarise copyrighted books).

const indexModel = 'claude-haiku-5-5'
/** Router model: `ROUTER_MODEL` env (default Haiku). */
const routeModel = process.env.ROUTER_MODEL ?? 'claude-haiku-5-5'
const routeThinking = routeModel.startsWith('claude-sonnet-5-5') ? { type: 'between_tools' } : { type: 'disabled' }
const anthropicVersion = '2026-10-21'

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

export interface BookIndex {
  pages: { page: number; topics: string[] }[]
  glossary: { says: string[]; means: string }[]
  buildMs: number
  usage: TokenUsage
}

interface Doc {
  joined: JoinedRulebook
  rulebook: RulebookIndex
  books: BookSpec[]
  /** Per book of the joined document: its index and first page. */
  indexes: { book: BookSpec; index: BookIndex; firstPage: number }[]
  gameIndexText: string
  bm25x: PageIndex
  glossary: { says: string[]; means: string }[]
}

// MARK: Claude calls

async function claude(key: string, body: Record<string, unknown>): Promise<{ json: any; ms: number; usage: TokenUsage; firstTokenMs: number }> {
  const t0 = performance.now()
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': anthropicVersion },
      body: JSON.stringify({ ...body, stream: true }),
    })
    if (res.status !== 200) {
      const text = await res.text()
      if ((res.status === 429 || res.status === 529 || res.status >= 500) && attempt < 4) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
        continue
      }
      throw new Error(`${res.status} ${text.slice(0, 300)}`)
    }
    let text = ''
    let stop = ''
    let firstTokenMs = 0
    const usage: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheCreationInputTokens: 0, cacheReadInputTokens: 0, cacheCreation1hInputTokens: 0 }
    const dec = new TextDecoder()
    let buf = ''
    for await (const chunk of res.body as AsyncIterable<Uint8Array>) {
      buf += dec.decode(chunk, { stream: true })
      let nl: number
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim()
        buf = buf.slice(nl + 1)
        if (!line.startsWith('data:')) continue
        const e = JSON.parse(line.slice(5))
        if (e.type === 'message_start') {
          const u = e.message.usage
          usage.inputTokens = u.input_tokens ?? 0
          usage.cacheCreationInputTokens = u.cache_creation_input_tokens ?? 0
          usage.cacheReadInputTokens = u.cache_read_input_tokens ?? 0
          usage.cacheCreation1hInputTokens = u.cache_creation?.ephemeral_1h_input_tokens ?? 0
        } else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') {
          if (!text) firstTokenMs = performance.now() - t0
          text += e.delta.text
        } else if (e.type === 'message_delta') {
          usage.outputTokens = e.usage?.output_tokens ?? usage.outputTokens
          stop = e.delta?.stop_reason ?? stop
        }
      }
    }
    let json: any
    try {
      json = JSON.parse(text)
    } catch {
      console.error(`  ⚠️  unparsable output (stop: ${stop}, ${usage.outputTokens} tokens): ${text.slice(0, 120)}`)
      if (attempt < 2) continue
      throw new Error(`unparsable output, stop ${stop}`)
    }
    return { json, ms: performance.now() - t0, usage, firstTokenMs }
  }
}

// MARK: Rule index (one per book, built once)

const indexSchema = {
  type: 'object',
  properties: {
    pages: {
      type: 'array',
      items: {
        type: 'object',
        properties: { page: { type: 'integer' }, topics: { type: 'array', items: { type: 'string' } } },
        required: ['page', 'topics'],
        additionalProperties: false,
      },
    },
    glossary: {
      type: 'array',
      items: {
        type: 'object',
        properties: { says: { type: 'array', items: { type: 'string' } }, means: { type: 'string' } },
        required: ['says', 'means'],
        additionalProperties: false,
      },
    },
  },
  required: ['pages', 'glossary'],
  additionalProperties: false,
}

const indexSystem =
  'You index a board game rulebook so that rules questions asked at the table can be routed to the right pages.\n' +
  'For EVERY page, list its topics: each rule, action, term, exception, timing step, scoring rule, faction or ' +
  'component the page defines or explains, as short phrases (3–10 words) in the rulebook\'s own words, with the ' +
  'section number when the page has one (e.g. "4.2.1 move: must rule origin or destination"). 4–15 topics per ' +
  'page; fewer for covers, credits and pure illustration. Do not summarise rules at length.\n' +
  'Then the glossary: words players actually say at the table for this game\'s things, mapped to the rulebook ' +
  'term: nicknames for factions or players (by the animal or colour on the box or board), slang for pieces, ' +
  'actions and places (e.g. "guys" → warriors, "walk" → move, "spot" → clearing), and abbreviations. Include ' +
  'every faction, piece type and core action. "says" holds the lower-case table-talk words or phrases; "means" ' +
  'the rulebook term.'

export async function buildBookIndex(key: string, title: string, rb: RulebookIndex): Promise<BookIndex> {
  let text = `Rulebook: "${title}" (${rb.pageCount} pages)\n`
  rb.pageTexts.forEach((t, i) => {
    text += `\n=== Page ${i + 1} ===\n${rb.headings[i] ? `[headings: ${rb.headings[i]!.slice(0, 300)}]\n` : ''}${t.trim()}\n`
  })
  const r = await claude(key, {
    model: indexModel,
    max_tokens: 32000,
    system: indexSystem,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: indexSchema } },
    messages: [{ role: 'user', content: text }],
  })
  return { pages: r.json.pages, glossary: r.json.glossary, buildMs: Math.round(r.ms), usage: r.usage }
}

async function bookIndex(root: string, key: string, title: string, pdf: Uint8Array): Promise<BookIndex> {
  const dir = join(root, 'evals/out/index-cache')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${createHash('sha256').update(pdf).digest('hex').slice(0, 16)}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const rb = await RulebookIndex.open(pdf)
  const idx = await buildBookIndex(key, title, rb)
  writeFileSync(file, JSON.stringify(idx))
  console.error(`  🗂  ${title}: indexed ${rb.pageCount} pages in ${(idx.buildMs / 1000).toFixed(1)} s, $${costUSD(indexModel, idx.usage)?.toFixed(4)}`)
  return idx
}

// MARK: Game glossary (one per set of books, from the whole index: a book only knows its own factions)

/** `GLOSSARY_MODEL` env (default Sonnet). */
const glossaryModel = process.env.GLOSSARY_MODEL ?? 'claude-sonnet-5-5'
const glossarySchema = {
  type: 'object',
  properties: { glossary: indexSchema.properties.glossary },
  required: ['glossary'],
  additionalProperties: false,
}

async function buildGameGlossary(root: string, key: string, game: string, indexText: string): Promise<{ says: string[]; means: string }[]> {
  // v2: the model's own knowledge of the game first; the per-book drafts only as hints (v1 copied their mistakes).
  // v3: no per-book draft glossaries in the input (v2 still copied their mistakes); keyed by model too.
  indexText = indexText.split('\n## Glossary')[0]!
  const file = join(root, 'evals/out/index-cache', `glossary-v3-${glossaryModel}-${createHash('sha256').update(indexText).digest('hex').slice(0, 16)}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')).glossary
  const r = await claude(key, {
    model: glossaryModel,
    max_tokens: 16000,
    system:
      `You write the table-talk glossary for the board game "${game}": the words players actually say at the table, ` +
      'mapped to the terms of its rulebooks. Start from what YOU know about this game and how its players talk: ' +
      'what each faction or player role is drawn as on the box, board and pieces (the animal, colour or theme ' +
      'players name it by), nicknames for pieces, actions and places, common slang and abbreviations. Then use the ' +
      'rulebook index below to cover every faction, piece and action it names and to spell the rulebook terms ' +
      'exactly. Each table-talk word maps to ONE ' +
      'term. Lower-case "says".',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: glossarySchema } },
    messages: [{ role: 'user', content: indexText }],
  })
  writeFileSync(file, JSON.stringify({ glossary: r.json.glossary, ms: Math.round(r.ms), usage: r.usage }))
  console.error(`  📖 ${game}: game glossary, ${r.json.glossary.length} entries, ${(r.ms / 1000).toFixed(1)} s, $${costUSD(glossaryModel, r.usage)?.toFixed(4)}`)
  return r.json.glossary
}

// MARK: Routers

/** The game's index as the router reads it: one line per page of the joined document. */
function gameIndexText(d: Omit<Doc, 'gameIndexText' | 'bm25x' | 'glossary'>, glossary?: { says: string[]; means: string }[]): string {
  let s = ''
  for (const { book, index, firstPage } of d.indexes) {
    const n = d.joined.contents.parts.find((p) => p.title === book.title)?.pageCount ?? index.pages.length
    s += `\n## "${book.title}" (${book.role === 'core' ? 'core' : 'add-on'}), file pages ${firstPage}–${firstPage + n - 1}\n`
    const byPage = new Map(index.pages.map((p) => [p.page, p.topics]))
    for (let p = 1; p <= n; p++) s += `p${firstPage + p - 1}: ${(byPage.get(p) ?? []).join('; ')}\n`
  }
  const gl = glossary ?? mergedGlossary(d.indexes.map((x) => x.index))
  s += `\n## Glossary (table talk → rulebook term)\n${gl.map((g) => `${g.says.join(', ')} → ${g.means}`).join('\n')}\n`
  return s.trim()
}

function mergedGlossary(ix: BookIndex[]): { says: string[]; means: string }[] {
  const m = new Map<string, Set<string>>()
  for (const i of ix) for (const g of i.glossary) {
    const k = g.means.trim()
    const set = m.get(k) ?? new Set()
    for (const s of g.says) if (s.trim()) set.add(s.trim().toLowerCase())
    m.set(k, set)
  }
  return [...m].map(([means, says]) => ({ means, says: [...says] }))
}

/** BM25 over page text, with the rule index's topics counted as headings, and the question expanded with the
 *  glossary (a table-talk phrase in the question adds its rulebook term). */
function expand(question: string, glossary: { says: string[]; means: string }[]): string {
  const w = ` ${words(question).join(' ')} `
  const add: string[] = []
  for (const g of glossary) {
    if (g.says.some((s) => {
      const p = words(s).join(' ')
      return p && w.includes(` ${p} `)
    })) add.push(g.means)
  }
  return add.length ? `${question} ${add.join(' ')}` : question
}

export function rankBM25x(d: Doc, question: string, history: string[]): number[] {
  const s = d.bm25x.scores(PageIndex.queryTerms(expand(question, d.glossary), history.map((h) => expand(h, d.glossary))))
  return s
    .map((v, i) => [v, i] as const)
    .filter(([v]) => v > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .map(([, i]) => i + 1)
}

const routeSchema = {
  type: 'object',
  properties: { pages: { type: 'array', items: { type: 'integer' } } },
  required: ['pages'],
  additionalProperties: false,
}

const routeSystem =
  'You route board-game rules questions to rulebook pages. Below is the index of the rulebooks in play (file ' +
  'page → topics) and a glossary of table talk. Given a question, return the file pages a referee must read to ' +
  'rule on it, most relevant first: the page with the general rule AND the pages with exceptions or ' +
  'faction-specific rules that change it (prefer the rules reference over a learning guide or walkthrough, but ' +
  'include the add-on\'s own page when the question is about an add-on). Return at most MAX pages; fewer when ' +
  'fewer suffice.'

async function routeHaiku(key: string, d: Doc, question: string, history: string[], max: number): Promise<{ pages: number[]; ms: number; usage: TokenUsage; firstTokenMs: number }> {
  const q = (history.length ? `Earlier questions in this conversation: ${history.map((h) => `"${h}"`).join('; ')}\n` : '') + `Question: ${question}`
  const r = await claude(key, {
    model: routeModel,
    max_tokens: 1000,
    thinking: routeThinking,
    system: [{ type: 'text', text: routeSystem.replace('MAX', String(max)) }, { type: 'text', text: d.gameIndexText, cache_control: { type: 'ephemeral', ttl: '1h' } }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: routeSchema } },
    messages: [{ role: 'user', content: q }],
  })
  const pages = [...new Set((r.json.pages as number[]).filter((p) => p >= 1 && p <= d.rulebook.pageCount))].slice(0, max)
  return { pages, ms: r.ms, usage: r.usage, firstTokenMs: r.firstTokenMs }
}

// MARK: Set loading

export async function loadDocs(root: string, key: string, questionsFile: string) {
  const set = JSON.parse(readFileSync(questionsFile, 'utf8')) as { games: Game[] }
  const out: { g: Game; q: Question; doc: Doc; expected: number[] }[] = []
  for (const g of set.games) {
    const specs: BookSpec[] = g.books ?? [{ id: g.id, title: g.name, role: 'core', pdf: g.pdf! }]
    if (specs.some((b) => !existsSync(join(root, b.pdf)))) {
      console.error(`⚠️  ${g.name}: PDF missing, skipped`)
      continue
    }
    const docs = new Map<string, Doc>()
    for (const q of g.questions) {
      const ticked = new Set(q.add_ons ?? [])
      const k = [...ticked].sort().join('+')
      let doc = docs.get(k)
      if (!doc) {
        const inPlay = specs.filter((b) => b.role === 'core' || ticked.has(b.id))
        const notInPlay = specs.filter((b) => b.role === 'add_on' && !ticked.has(b.id)).map((b) => b.title)
        const pdfs = inPlay.map((b) => new Uint8Array(readFileSync(join(root, b.pdf))))
        const joined = (await joinRulebooks(inPlay.map((b, i) => ({ title: b.title, role: b.role, pdf: pdfs[i]! })), g.name, notInPlay))!
        const rulebook = await RulebookIndex.open(joined.pdf)
        const indexes = []
        for (const [i, b] of inPlay.entries()) {
          indexes.push({ book: b, index: await bookIndex(root, key, b.title, pdfs[i]!), firstPage: joined.contents.parts[i]!.firstPage })
        }
        const base = { joined, rulebook, books: inPlay, indexes }
        const topics: string[] = rulebook.headings.slice()
        for (const { index, firstPage } of indexes) for (const p of index.pages) {
          const i = firstPage + p.page - 2
          if (i >= 0 && i < topics.length) topics[i] = `${topics[i]} ${p.topics.join(' ')}`
        }
        const gameGlossary = await buildGameGlossary(root, key, g.name, gameIndexText(base))
        doc = {
          ...base,
          gameIndexText: gameIndexText(base, gameGlossary),
          bm25x: new PageIndex(rulebook.pageTexts, topics),
          glossary: gameGlossary,
        }
        docs.set(k, doc)
      }
      const expected = q.expected_book_pages
        ? q.expected_book_pages.flatMap((p) => {
            const b = doc!.books.find((x) => x.id === p.book)
            const dp = b ? doc!.joined.contents.documentPage(b.title, p.page) : null
            return dp ? [dp] : []
          })
        : (q.expected_pages ?? [])
      out.push({ g, q, doc, expected })
    }
  }
  return out
}

const history = (all: { q: Question }[], q: Question): string[] => {
  const h: string[] = []
  let f = q.follows
  while (f) {
    const p = all.find((x) => x.q.id === f)?.q
    if (!p) break
    h.unshift(p.question)
    f = p.follows
  }
  return h
}

// MARK: The engine's index (strategy `index`)

const engineIndexes = new Map<Doc, Promise<GameIndex>>()

async function engineGameIndex(root: string, key: string, g: Game, doc: Doc): Promise<GameIndex> {
  let p = engineIndexes.get(doc)
  if (p) return p
  p = buildEngineGameIndex(root, key, g.name, doc)
  engineIndexes.set(doc, p)
  return p
}

/** The engine's index for a set of books (each book's index and the game's glossary), cached under
 *  evals/out/index-cache/. Also used by `engine run --pages index`. */
export async function buildEngineGameIndex(
  root: string,
  key: string,
  gameName: string,
  doc: { books: BookSpec[]; joined: JoinedRulebook; rulebook: RulebookIndex },
): Promise<GameIndex> {
  const g = { name: gameName }
  {
    const dir = join(root, 'evals/out/index-cache')
    const c = { apiKey: key, baseURL: 'https://api.anthropic.com', anthropicVersion }
    const books = []
    for (const [i, b] of doc.books.entries()) {
      const pdf = new Uint8Array(readFileSync(join(root, b.pdf)))
      const file = join(dir, `book-v${bookIndexVersion}-${createHash('sha256').update(pdf).digest('hex').slice(0, 16)}.json`)
      let idx: EngineBookIndex
      if (existsSync(file)) idx = JSON.parse(readFileSync(file, 'utf8'))
      else {
        const part = doc.joined.contents.parts[i]!
        const texts = doc.rulebook.pageTexts.slice(part.firstPage - 1, part.firstPage - 1 + part.pageCount)
        idx = await buildEngineBookIndex(c, pdf, texts, b.title)
        writeFileSync(file, JSON.stringify(idx))
        console.error(`  🗂  ${b.title}: book index v${bookIndexVersion} (${idx.pages.length} pages, ${idx.pages.reduce((n, x) => n + x.figures.length, 0)} figure notes) in ${(idx.ms / 1000).toFixed(1)} s, $${costUSD(idx.model, idx.usage)?.toFixed(4)}`)
      }
      books.push({ title: b.title, role: b.role, index: idx })
    }
    const bare = new GameIndex(doc.rulebook, doc.joined.contents, books, null)
    const gkey = GameIndex.key(g.name, doc.books.map((b) => ({ ...b, id: createHash('sha256').update(readFileSync(join(root, b.pdf))).digest('hex') })))
    const gfile = join(dir, `game-glossary-v${glossaryVersion}-${gkey.slice(0, 16)}.json`)
    let entries: GlossaryEntry[]
    if (existsSync(gfile)) entries = JSON.parse(readFileSync(gfile, 'utf8')).entries
    else {
      const gl = await buildGlossary(c, g.name, bare.outline())
      writeFileSync(gfile, JSON.stringify(gl))
      entries = gl.entries
      console.error(`  📖 ${g.name}: glossary (${entries.length} entries) in ${(gl.ms / 1000).toFixed(1)} s, $${costUSD(gl.model, gl.usage)?.toFixed(4)}`)
    }
    return new GameIndex(doc.rulebook, doc.joined.contents, books, entries)
  }
}

// MARK: Commands

export async function indexEval(root: string, args: string[]): Promise<void> {
  const option = (name: string): string | undefined => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) {
    console.error('ANTHROPIC_API_KEY is not set')
    process.exit(2)
  }
  const cmd = args[0]
  const questionsFile = resolve(root, 'evals', option('--questions') ?? 'questions/m1.json')
  const only = new Set((option('--id') ?? '').split(',').filter(Boolean))
  const items = (await loadDocs(root, key, questionsFile)).filter((x) => !only.size || only.has(x.q.id))

  if (cmd === 'build') {
    const seen = new Set<Doc>()
    for (const { doc } of items) {
      if (seen.has(doc)) continue
      seen.add(doc)
      for (const { book, index } of doc.indexes) {
        console.log(`${book.title}: ${index.pages.length} pages, ${index.glossary.length} glossary entries, ${(index.buildMs / 1000).toFixed(1)} s, ${index.usage.inputTokens + index.usage.cacheCreationInputTokens} in / ${index.usage.outputTokens} out, $${costUSD(indexModel, index.usage)?.toFixed(4)}`)
      }
      console.log(`game index: ~${Math.round(doc.gameIndexText.length / 4)} tokens`)
    }
    return
  }

  if (cmd === 'recall') {
    const ks = (option('--k') ?? '3,4,6').split(',').map(Number)
    const withHaiku = !args.includes('--no-haiku')
    const rows: Record<string, unknown>[] = []
    const hits: Record<string, number> = {}
    const routeMs: number[] = []
    let routeCost = 0
    for (const it of items) {
      const { q, doc, expected } = it
      if (!expected.length) continue
      const h = history(items, q)
      const bm = doc.rulebook.index.scores(PageIndex.queryTerms(q.question, h))
      const bm25 = bm.map((v, i) => [v, i] as const).filter(([v]) => v > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i + 1)
      const x = rankBM25x(doc, q.question, h)
      const row: Record<string, unknown> = { id: q.id, expected }
      const score = (name: string, ranked: number[]) => {
        for (const k of ks) {
          const sent = new Set(ranked.slice(0, k))
          const any = expected.some((p) => sent.has(p))
          hits[`${name}@${k}`] = (hits[`${name}@${k}`] ?? 0) + (any ? 1 : 0)
          row[`${name}@${k}`] = any ? '✓' : '✗'
        }
        row[name] = ranked.slice(0, 6)
      }
      score('bm25', bm25)
      score('bm25x', x)
      if (withHaiku) {
        const r = await routeHaiku(key, doc, q.question, h, Math.max(...ks))
        routeMs.push(r.ms)
        routeCost += costUSD(routeModel, r.usage) ?? 0
        score('haiku', r.pages)
        // Haiku's pages, then BM25x's best ones not already in.
        score('haiku+x', [...new Set([...r.pages.slice(0, Math.max(...ks) - 2), ...x.slice(0, 2), ...r.pages])])
        score('haiku+bm25', [...new Set([...r.pages.slice(0, Math.max(...ks) - 2), ...bm25.slice(0, 2), ...r.pages])])
        row.haikuMs = Math.round(r.ms)
      }
      rows.push(row)
      console.error(`${q.id} exp ${expected.join(',')} | bm25 ${bm25.slice(0, 6).join(',')} | bm25x ${x.slice(0, 6).join(',')} | haiku ${(row.haiku as number[] | undefined)?.join(',') ?? '-'} ${row.haikuMs ?? ''}ms`)
    }
    const n = rows.length
    console.log(`\n${n} questions with expected pages (hit = at least one expected page among those sent)`)
    for (const [k, v] of Object.entries(hits)) console.log(`${k.padEnd(12)} ${v}/${n}`)
    if (routeMs.length) {
      const s = [...routeMs].sort((a, b) => a - b)
      console.log(`haiku router: median ${(s[Math.floor(s.length / 2)]! / 1000).toFixed(2)} s, p90 ${(s[Math.floor(s.length * 0.9)]! / 1000).toFixed(2)} s, $${routeCost.toFixed(4)} total`)
    }
    const out = option('--out')
    if (out) writeFileSync(resolve(out), JSON.stringify(rows, null, 1))
    return
  }

  if (cmd === 'run') {
    const strategy = option('--strategy') ?? 'current'
    const k = Number(option('--k') ?? 5)
    const model = option('--model') ?? 'claude-sonnet-5-5'
    const effort = option('--effort') ?? 'low'
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
    const outDir = resolve(option('--out') ?? join(root, 'evals/out', `${stamp}-index-${strategy}`))
    mkdirSync(outDir, { recursive: true })
    writeFileSync(
      join(outDir, 'config.txt'),
      `engine: TypeScript (Engine/, index-eval)\nstrategy: ${strategy}${args.includes('--no-thinking') ? ' (thinking off)' : ''}\nk: ${k}\nmodel: ${model}\nmode: json\neffort: ${effort}\nquestions: ${questionsFile.split('/evals/')[1]}\nrouter: ${routeModel}\njudge: (bench judge)\n`,
    )
    const jsonl = join(outDir, 'results.jsonl')
    const side = join(outDir, 'index.jsonl')
    const done = new Set(existsSync(jsonl) ? readFileSync(jsonl, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : [])
    const noThinking = args.includes('--no-thinking')
    const provider = noThinking
      ? new NoThinkingProvider(defaultConfig({ kind: 'apiKey', key }, { model, effort, requestTimeout: 120 }))
      : new ClaudeProvider(defaultConfig({ kind: 'apiKey', key }, { model, effort, requestTimeout: 120 }))
    const turns = new Map<string, Turn[]>()
    const seen = new Set<Doc>()
    for (const it of items) {
      const { g, q, doc, expected } = it
      const position = q.follows ? 'followup' : seen.has(doc) ? 'warm' : 'cold'
      seen.add(doc)
      const hist = (q.follows && turns.get(q.follows)) || []
      if (done.has(q.id)) continue
      // The index is built before the clock starts: on the server it's built at upload, not per question.
      const prebuilt = strategy === 'index' ? await engineGameIndex(root, key, g, doc) : null
      const t0 = performance.now()
      let pages: PageSelectionMode = { kind: 'full' }
      const route: Record<string, unknown> = { id: q.id, strategy, position, expected }
      let routeUsage: TokenUsage | null = null
      const h = history(items, q)
      const textTokens = Math.round(doc.rulebook.pageTexts.reduce((n, s) => n + s.length, 0) / 4)
      let gameIndex: GameIndex | null = null
      if (strategy === 'index') {
        gameIndex = prebuilt
        pages = { kind: 'index', options: defaultIndexOptions() }
      } else if (strategy === 'bm25-pdf') {
        pages = { kind: 'automatic', options: { topK: k, neighbors: 0, maxPages: null, fullIfCoverage: 0.75, minConfidence: 0, fallbackOnNotCovered: true, representation: 'pdf' } }
      } else if (strategy === 'bm25x-text') {
        pages = { kind: 'pages', pages: rankBM25x(doc, q.question, h).slice(0, k), representation: 'text' }
      } else if (strategy === 'route-text' || strategy === 'route-pdf' || (strategy === 'fulltext' && textTokens > 25_000)) {
        const r = await routeHaiku(key, doc, q.question, h, k)
        routeUsage = r.usage
        route.routeMs = Math.round(r.ms)
        route.routeFirstTokenMs = Math.round(r.firstTokenMs)
        const sel = r.pages.length ? r.pages : rankBM25x(doc, q.question, h).slice(0, k)
        pages = { kind: 'pages', pages: sel, representation: strategy === 'route-pdf' ? 'pdf' : 'text' }
      } else if (strategy === 'fulltext') {
        pages = { kind: 'pages', pages: [], representation: 'text' }
      }
      if (pages.kind === 'pages' && pages.pages.length === 0 && strategy === 'fulltext') {
        // Whole book as text (cached): the 'pages' mode needs at least one page short of all of them, so build it here.
        pages = { kind: 'pages', pages: Array.from({ length: doc.rulebook.pageCount }, (_, i) => i + 1), representation: 'text' }
      }
      route.pages = pages.kind === 'pages' ? pages.pages : pages.kind
      if (pages.kind === 'pages' && expected.length) route.recall = expected.some((p) => (pages as { pages: number[] }).pages.includes(p))
      const rec = await ask(provider, q, g, doc, hist, position, pages, expected, model, effort, t0, gameIndex)
      const ri = (rec as { _retrieval?: AnswerResult['retrieval'] })._retrieval
      delete (rec as { _retrieval?: unknown })._retrieval
      if (ri?.route) {
        routeUsage = ri.route.usage
        route.routeMs = Math.round(ri.route.seconds * 1000)
        route.routedPages = ri.route.pages
      }
      if (ri) {
        route.strategyUsed = ri.strategy
        route.pages = ri.selection.pages
        if (expected.length) route.recall = expected.some((p) => ri.selection.pages.includes(p))
        route.fellBack = ri.fallbackAfterSeconds !== null
      }
      if (routeUsage) {
        route.routeCost = costUSD(routeModel, routeUsage)
        rec.costUSD = ((rec.costUSD as number) ?? 0) + (route.routeCost as number)
      }
      route.retrieval = rec.indexRetrieval
      route.tFirstToken = rec.tFirstToken
      route.tFirstStep = rec.tFirstStep
      route.tTotal = rec.tTotal
      route.usage = rec.usage
      turns.set(q.id, [...hist, { question: q.question, answer: rec.answer as Answer | null, rawAssistantText: (rec.rawText as string) ?? '' }])
      appendFileSync(jsonl, JSON.stringify(rec) + '\n')
      // bench judge rewrites results.jsonl; this copy stays as recorded.
      appendFileSync(join(outDir, 'results.raw.jsonl'), JSON.stringify(rec) + '\n')
      appendFileSync(side, JSON.stringify(route) + '\n')
      const f = (x: unknown): string => (typeof x === 'number' ? `${x.toFixed(1)}s` : '–')
      console.error(`${q.id} [${position}] route ${f((route.routeMs as number | undefined) && (route.routeMs as number) / 1000)} ft ${f(rec.tFirstToken)} step1 ${f(rec.tFirstStep)} total ${f(rec.tTotal)} pages ${JSON.stringify(route.pages).slice(0, 60)} recall ${route.recall ?? '-'} conf ${(rec.answer as Answer | undefined)?.confidence ?? rec.status} $${((rec.costUSD as number) ?? 0).toFixed(4)}`)
    }
    console.log(outDir)
    return
  }
  console.error('usage: index-eval build | recall | run --strategy S')
  process.exit(1)
}

async function ask(
  provider: ClaudeProvider,
  q: Question,
  g: Game,
  doc: Doc,
  history: Turn[],
  position: string,
  pages: PageSelectionMode,
  expected: number[],
  model: string,
  effort: string,
  t0: number,
  gameIndex: GameIndex | null = null,
): Promise<Record<string, unknown>> {
  const rec: Record<string, unknown> = {
    id: q.id, game: g.id, question: q.question, model, mode: 'json', effort, position, status: 'ok', highlights: [],
    expectedVerdict: q.expected_verdict, tags: q.tags ?? [],
  }
  if (g.books) {
    rec.books = doc.books.map((b) => b.title)
    rec.documentBytes = doc.joined.pdf.length
  }
  const highlighter = matcherHighlighter(doc.rulebook.matcher)
  const t = (): number => (performance.now() - t0) / 1000
  const c = doc.joined.contents
  let result: AnswerResult | null = null
  try {
    for await (const e of withHighlights(
      provider.answer({ pdf: doc.joined.pdf, documentTitle: c.gameTitle, question: q.question, history, pageSelection: pages, rulebook: doc.rulebook, contents: c.needsPromptNote ? c : null, index: gameIndex }),
      highlighter,
    )) {
      if (e.type === 'first_token') rec.tFirstToken ??= t()
      else if (e.type === 'restated_question') rec.tRestated ??= t()
      else if (e.type === 'verdict') rec.tVerdict ??= t()
      else if (e.type === 'evidence' && e.step === 0) rec.tFirstEvidence ??= t()
      else if (e.type === 'step' && e.index === 0) rec.tFirstStep ??= t()
      else if (e.type === 'completed') {
        rec.tTotal = t()
        result = e.result
      }
    }
  } catch (e) {
    rec.status = 'api_error'
    rec.error = String(e)
  }
  const r = result as AnswerResult | null
  if (r) {
    rec.usage = r.usage
    rec.costUSD = costUSD(r.model, r.usage)
    rec.answer = r.answer
    rec.rawText = r.rawText
    if (!r.answer) rec.status = 'invalid_output'
    if (r.retrieval) {
      rec._retrieval = r.retrieval
      // Not `retrieval`: bench's record type has its own, and `bench judge` drops lines it can't decode.
      rec.indexRetrieval = {
        pages: r.retrieval.selection.pages.length,
        fullDocument: r.retrieval.selection.isFullDocument,
        reason: r.retrieval.selection.reason ?? undefined,
        excerptBytes: r.retrieval.excerptBytes,
        prepareSeconds: r.retrieval.prepareSeconds,
        fellBack: r.retrieval.fellBackToFullDocument,
        fallbackAfter: r.retrieval.fallbackAfterSeconds ?? undefined,
        recall: expected.length ? expected.some((p) => r.retrieval!.selection.pages.includes(p)) : undefined,
      }
    }
  } else if (rec.status === 'ok') rec.status = 'invalid_output'
  const a = r?.answer
  if (a) {
    const cited = new Set(a.steps.flatMap((s) => s.evidence.map((e) => e.page)))
    if (expected.length) rec.evidencePageCorrect = expected.some((p) => cited.has(p))
    rec.highlights = a.steps.flatMap((s, si) =>
      s.evidence.map((e) => {
        const o = highlighter.highlight(e)
        const h: Record<string, unknown> = { step: si, page: e.page, quote: e.quote ?? undefined, outcome: 'no_quote', detail: '' }
        if (c.isJoined) {
          const ref = c.reference(e.page)
          h.reference = ref.book ? `${ref.book} p.${ref.page}` : `p.${ref.page}`
        }
        if (o) {
          h.outcome = o.kind === 'matched' ? (o.match.layout === 'partial' ? 'partial' : 'matched') : o.kind
          if (o.kind !== 'not_matched') h.matchedPage = o.match.page
        }
        return h
      }),
    )
  }
  return rec
}


/** The answer request with thinking off (Sonnet 5.5: `between_tools`, the only off-switch it accepts). */
class NoThinkingProvider extends ClaudeProvider {
  override requestBody(...a: Parameters<ClaudeProvider['requestBody']>): string {
    const b = JSON.parse(super.requestBody(...a))
    b.thinking = { type: this.config.model.startsWith('claude-sonnet-5-5') ? 'between_tools' : 'disabled' }
    return JSON.stringify(b)
  }
}
