import { createHash } from 'node:crypto'
import type { TokenUsage } from '../answer/stream.ts'
import type { BookRole, RulebookContents } from '../books/contents.ts'
import { PageIndex, words } from '../retrieval/pageIndex.ts'
import type { RulebookIndex } from '../retrieval/rulebook.ts'
import type { BookIndex } from './bookIndex.ts'
import { type ClaudeJSONConfig, claudeJSON } from './claudeJSON.ts'

// The books in play, indexed (docs/index-report.md): each book's index placed at its pages in the joined
// document, the game's table-talk glossary, and what is built from them per question: the page router's view of
// the game, BM25 with the index's topics and the glossary, and the text excerpt sent to the answer model.

export const glossaryVersion = 2
export const glossaryModel = 'claude-sonnet-5-5'
export const routerModel = 'claude-haiku-5-5'

export interface GlossaryEntry {
  says: string[]
  means: string
}

export interface Glossary {
  version: number
  entries: GlossaryEntry[]
  model: string
  usage: TokenUsage
  ms: number
}

export interface IndexedBook {
  title: string
  role: BookRole
  index: BookIndex
}

export class GameIndex {
  readonly rulebook: RulebookIndex
  readonly contents: RulebookContents
  readonly books: IndexedBook[]
  readonly glossary: GlossaryEntry[]
  /** Topics and figure notes per page of the joined document (0-based). */
  private readonly topics: string[][]
  private readonly figures: string[][]
  readonly bm25: PageIndex

  constructor(rulebook: RulebookIndex, contents: RulebookContents, books: IndexedBook[], glossary: GlossaryEntry[] | null) {
    this.rulebook = rulebook
    this.contents = contents
    this.books = books
    this.glossary = glossary ?? []
    this.topics = rulebook.pageTexts.map(() => [])
    this.figures = rulebook.pageTexts.map(() => [])
    books.forEach((b, i) => {
      const first = contents.parts[i]?.firstPage ?? 1
      for (const p of b.index.pages) {
        const k = first + p.page - 2
        if (k >= 0 && k < this.topics.length) {
          this.topics[k] = p.topics
          this.figures[k] = p.figures
        }
      }
    })
    this.bm25 = new PageIndex(
      rulebook.pageTexts.map((t, i) => `${t}\n${this.figures[i]!.join('\n')}`),
      rulebook.headings.map((h, i) => `${h} ${this.topics[i]!.join(' ')}`),
    )
  }

  get pageCount(): number {
    return this.rulebook.pageCount
  }

  /** Text layer plus figure notes, every page: what the whole-text answer reads. ~2.2 characters a token, measured
   *  on rulebooks (French 2.2, English 2.5–3.2): the high side. */
  get textTokens(): number {
    let n = 0
    for (let i = 0; i < this.pageCount; i++) n += this.rulebook.pageTexts[i]!.length + this.figures[i]!.join(' ').length
    return Math.round(n / 2.2)
  }

  /** The books and their page topics, one line a page: the router's (cached) view of the game. */
  outline(): string {
    let s = ''
    this.contents.parts.forEach((part, i) => {
      if (!this.books[i]) return
      s += `\n## "${part.title}" (${part.role === 'core' ? 'core' : 'add-on'}), file pages ${part.firstPage}–${part.firstPage + part.pageCount - 1}\n`
      for (let p = part.firstPage; p < part.firstPage + part.pageCount; p++) s += `p${p}: ${this.topics[p - 1]!.join('; ')}\n`
    })
    return s.trim()
  }

  routerText(): string {
    const g = this.glossary.map((e) => `${e.says.join(', ')} → ${e.means}`).join('\n')
    return g ? `${this.outline()}\n\n## Table talk (what players say → rulebook term)\n${g}` : this.outline()
  }

  /** The glossary entries whose table talk the text uses, with the words it used. */
  matches(text: string): { said: string; means: string }[] {
    const w = ` ${words(text).join(' ')} `
    const out: { said: string; means: string }[] = []
    for (const g of this.glossary) {
      const said = g.says.find((s) => {
        const p = words(s).join(' ')
        return p !== '' && w.includes(` ${p} `)
      })
      if (said) out.push({ said, means: g.means })
    }
    return out
  }

  /** The question with each table-talk phrase it uses followed by its rulebook term. */
  expand(question: string): string {
    const add = this.matches(question)
    return add.length ? `${question} (${add.map((g) => g.means).join('; ')})` : question
  }

  /** Pages by BM25 over text, figure notes and topics, the question expanded with the glossary. */
  rank(question: string, history: string[] = []): number[] {
    const s = this.bm25.scores(PageIndex.queryTerms(this.expand(question), history.map((h) => this.expand(h))))
    return s
      .map((v, i) => [v, i] as const)
      .filter(([v]) => v > 0)
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .map(([, i]) => i + 1)
  }

  /** The pages' text and figure notes, labelled with their page in the joined document (and the book's own). */
  excerptText(pages: number[], title: string): string {
    let out = `Rulebook text: ${title}\n`
    for (const p of pages) {
      const ref = this.contents.reference(p)
      const label = ref.book ? `${p} (${ref.book} p.${ref.page})` : `${p}`
      out += `\n=== Rulebook page ${label} ===\n${this.rulebook.pageTexts[p - 1]!.trim()}\n`
      const f = this.figures[p - 1]!
      if (f.length) out += `[What this page's pictures show: ${f.join(' ')}]\n`
    }
    return out
  }

  /** Same books, same index and glossary → same key (the glossary's cache key). */
  static key(gameTitle: string, books: { title: string; role: BookRole; id: string }[]): string {
    return createHash('sha256')
      .update(JSON.stringify([glossaryVersion, gameTitle, books.map((b) => [b.id, b.title, b.role])]))
      .digest('hex')
  }
}

// MARK: Glossary (once per set of books)

const glossarySchema = {
  type: 'object',
  properties: {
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
  required: ['glossary'],
  additionalProperties: false,
}

/** The game's table-talk glossary, from the model's own knowledge of the game, spelled as the index has it.
 *  (Built from per-book drafts it copied their mistakes: a book alone doesn't know what players call things.) */
export async function buildGlossary(c: ClaudeJSONConfig, gameTitle: string, outline: string, model = glossaryModel): Promise<Glossary> {
  const r = await claudeJSON<{ glossary: GlossaryEntry[] }>(c, {
    model,
    max_tokens: 16000,
    system:
      `You write the table-talk glossary for the board game "${gameTitle}": the words players actually say at the ` +
      'table, mapped to the terms of its rulebooks. Start from what YOU know about this game and how its players ' +
      'talk: what each faction or player role is drawn as on the box, board and pieces (the animal, colour or ' +
      'theme players name it by), nicknames for pieces, actions and places, common slang and abbreviations, and ' +
      'the everyday words players use for the game\'s key terms (e.g. "own" or "control" for a rule term, "walk" or ' +
      '"go" for movement, "spot" or "space" for a location, "guys" for pieces). Then ' +
      'use the rulebook index below to cover every faction, piece and action it names and to spell the rulebook ' +
      'terms exactly. Each table-talk word maps to ONE term. Lower-case "says".',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: glossarySchema } },
    messages: [{ role: 'user', content: outline }],
  })
  return { version: glossaryVersion, entries: r.value.glossary, model, usage: r.usage, ms: Math.round(r.ms) }
}

// MARK: Router (per question)

const routeSchema = {
  type: 'object',
  properties: { pages: { type: 'array', items: { type: 'integer' } } },
  required: ['pages'],
  additionalProperties: false,
}

const routeSystem = (max: number): string =>
  'You route board-game rules questions to rulebook pages. Below is the index of the rulebooks in play (file ' +
  'page → topics) and a glossary of table talk. Given a question, return the file pages a referee must read to ' +
  'rule on it, most relevant first: the page with the general rule AND the pages with exceptions or ' +
  'faction-specific rules that change it (prefer the rules reference over a learning guide or walkthrough, but ' +
  `include the add-on's own page when the question is about an add-on). Return at most ${max} pages; fewer when ` +
  'fewer suffice.'

export interface RouteResult {
  pages: number[]
  usage: TokenUsage
  model: string
  ms: number
}

export async function routePages(
  c: ClaudeJSONConfig,
  gi: GameIndex,
  question: string,
  history: string[],
  max: number,
  model = routerModel,
  signal?: AbortSignal,
): Promise<RouteResult> {
  const q = (history.length ? `Earlier questions in this conversation: ${history.map((h) => `"${h}"`).join('; ')}\n` : '') + `Question: ${question}`
  const r = await claudeJSON<{ pages: number[] }>(
    c,
    {
      model,
      max_tokens: 1000,
      thinking: { type: 'disabled' },
      system: [
        { type: 'text', text: routeSystem(max) },
        { type: 'text', text: gi.routerText(), cache_control: { type: 'ephemeral', ttl: '1h' } },
      ],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: routeSchema } },
      messages: [{ role: 'user', content: q }],
    },
    signal,
  )
  const pages = [...new Set(r.value.pages.filter((p) => Number.isInteger(p) && p >= 1 && p <= gi.pageCount))].slice(0, max)
  return { pages, usage: r.usage, model: r.model, ms: Math.round(r.ms) }
}
