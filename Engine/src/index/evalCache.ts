import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { costUSD } from '../answer/pricing.ts'
import type { BookIndex } from './bookIndex.ts'
import type { ClaudeJSONConfig } from './claudeJSON.ts'
import { type Glossary, type GlossaryEntry, buildGlossary, glossaryVersion } from './gameIndex.ts'

/** A book's glossary for the evals, built once and kept in `dir` (evals/out/index-cache, git-ignored). `pageTexts` starts at
 *  the book's first page. */
export async function cachedGlossary(dir: string, c: ClaudeJSONConfig | null, bookID: string, title: string, pageTexts: string[], index: BookIndex): Promise<GlossaryEntry[]> {
  const file = join(dir, `book-glossary-v${glossaryVersion}-${bookID.slice(0, 16)}.json`)
  if (existsSync(file)) return (JSON.parse(readFileSync(file, 'utf8')) as Glossary).entries
  if (!c) throw new Error(`${title}: no glossary cached (${file}) and no API key to build one`)
  const g = await buildGlossary(c, pageTexts.slice(0, index.pageCount), index)
  writeFileSync(file, JSON.stringify(g))
  console.error(`  📖 ${title}: glossary (${g.entries.length} entries) in ${(g.ms / 1000).toFixed(1)} s, $${costUSD(g.model, g.usage)?.toFixed(4)}`)
  return g.entries
}
