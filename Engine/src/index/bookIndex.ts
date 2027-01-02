import { addUsage, emptyUsage, type TokenUsage } from '../answer/stream.ts'
import { assemblePDF } from '../pdf/pdfium.ts'
import { type ClaudeJSONConfig, claudeJSON } from './claudeJSON.ts'

// A book's rule index (docs/index-report.md), built once when the book arrives (after OCR): for each page, the
// rules and topics it covers and what its figures show that the text doesn't (values printed on a board, costs
// on cards, the outcome of an example). Haiku reads the PDF itself, page images included, in parts of
// `partPages` pages. The page router reads the topics; answers sent as text carry the figure notes.

export const bookIndexVersion = 1
export const bookIndexModel = 'claude-haiku-5-5'

export interface IndexedPage {
  page: number
  topics: string[]
  figures: string[]
}

export interface BookIndex {
  version: number
  pageCount: number
  pages: IndexedPage[]
  model: string
  usage: TokenUsage
  ms: number
}

const schema = {
  type: 'object',
  properties: {
    pages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          topics: { type: 'array', items: { type: 'string' } },
          figures: { type: 'array', items: { type: 'string' } },
        },
        required: ['page', 'topics', 'figures'],
        additionalProperties: false,
      },
    },
  },
  required: ['pages'],
  additionalProperties: false,
}

const system =
  'You index a board game rulebook so that rules questions asked at the table can be routed to the right pages.\n' +
  'For EVERY page:\n' +
  '- topics: each rule, action, term, exception, timing step, scoring rule, faction or component the page ' +
  "defines or explains, as short phrases (3–10 words) in the rulebook's own words, with the section number " +
  'when there is one (e.g. "4.2.1 move: must rule origin or destination"). 4–15 per page; fewer for covers, ' +
  'credits and pure illustration.\n' +
  "- figures: rules, numbers or outcomes shown ONLY in the page's pictures, diagrams, tables, icons or printed " +
  'boards and cards, not in its text (values printed on spaces, costs, the result of a worked example), as plain ' +
  'sentences. Empty when the pictures add nothing to the text.'

export interface BuildBookIndexOptions {
  model?: string
  partPages?: number
  /** Parts larger than this are halved, and a single page that is goes as text instead of PDF (request size limit). */
  maxPartBytes?: number
  concurrency?: number
  /** Waits for a part's turn: books read at the same time share it. */
  turn?: <T>(part: () => Promise<T>) => Promise<T>
  signal?: AbortSignal
}

/** Index of `pdf` (`pageTexts`: its text layer, for parts too large to send as PDF). */
export async function buildBookIndex(
  c: ClaudeJSONConfig,
  pdf: Uint8Array,
  pageTexts: string[],
  title: string,
  o: BuildBookIndexOptions = {},
): Promise<BookIndex> {
  const t0 = performance.now()
  const model = o.model ?? bookIndexModel
  const n = pageTexts.length
  const size = o.partPages ?? 20
  const ranges: [number, number][] = []
  for (let a = 1; a <= n; a += size) ranges.push([a, Math.min(n, a + size - 1)])
  const results: IndexedPage[] = []
  const turn = o.turn ?? ((part) => part())
  let usage = emptyUsage()
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < ranges.length) {
      const range = ranges[next++]!
      await turn(() => readPart(range))
    }
  }
  const readPart = async ([a, b]: [number, number]): Promise<void> => {
    const pages = Array.from({ length: b - a + 1 }, (_, k) => a + k)
    const all = pages.length === n
    const part = all ? pdf : await assemblePDF([{ pdf, pages }])
    const fits = part.length <= (o.maxPartBytes ?? 20_000_000)
    if (!fits && b > a) {
      const middle = (a + b) >> 1
      await readPart([a, middle])
      return readPart([middle + 1, b])
    }
    const where =
      `Rulebook "${title}", ${n} pages. ` +
      (all ? '' : `This part holds rulebook pages ${a}–${b}: its page 1 is rulebook page ${a}. `) +
      'Number pages as rulebook pages.'
    const content: unknown[] =
      fits
        ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: Buffer.from(part).toString('base64') } }, { type: 'text', text: where }]
        : [{ type: 'text', text: `${where}\n${pages.map((p) => `\n=== Page ${p} ===\n${pageTexts[p - 1]!.trim()}`).join('\n')}` }]
    const r = await claudeJSON<{ pages: IndexedPage[] }>(
      c,
      {
        model,
        max_tokens: 32000,
        thinking: { type: 'disabled' },
        system,
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        messages: [{ role: 'user', content }],
      },
      o.signal,
    )
    usage = addUsage(usage, r.usage)
    results.push(...r.value.pages.filter((p) => p.page >= a && p.page <= b))
  }
  await Promise.all(Array.from({ length: Math.min(o.concurrency ?? 2, ranges.length) }, worker))
  const byPage = new Map(results.map((p) => [p.page, p]))
  const pages = Array.from({ length: n }, (_, i) => {
    const p = byPage.get(i + 1)
    return { page: i + 1, topics: p?.topics ?? [], figures: p?.figures ?? [] }
  })
  return { version: bookIndexVersion, pageCount: n, pages, model, usage, ms: Math.round(performance.now() - t0) }
}
