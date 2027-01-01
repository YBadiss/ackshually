import { readFileSync } from 'node:fs'
import type { Result } from './search.ts'

// Our own list of well-chosen rulebook links (rulebooks.tsv, decision 2027-01-01): looked up before any web search.
// Links only: the file is downloaded from its publisher each time someone asks, like one a search found. Except `ours:`
// links: rulebooks we wrote ourselves (assets/card-games), in ours/.

/** One line of the list: a game's rulebook in one language, or none when no good link is known. */
export interface Listed {
  game: string
  /** Its French name and other titles. */
  otherNames: string[]
  language: string
  source: string
  /** '' when there is no link the server can use; `ours:scopa-en.pdf` for a book we wrote. */
  url: string
  pages: number | null
  /** The file's size when it was last opened: another one means another file. */
  bytes: number | null
  notes: string
  /** When someone last opened it: YYYY-MM-DD. */
  checked: string
}

export interface Pick extends Result {
  language: string
}

export interface Picks {
  /** The name typed is a game's whole name: nothing else needs searching for. */
  exact: boolean
  results: Pick[]
}

export const LIST = new URL('./rulebooks.tsv', import.meta.url)
export const OURS = new URL('./ours/', import.meta.url)
export const COLUMNS = ['game', 'other names', 'language', 'source', 'link', 'pages', 'bytes', 'notes', 'checked']

export function parseList(tsv: string): Listed[] {
  const [head, ...lines] = tsv.trimEnd().split('\n')
  if (head !== COLUMNS.join('\t')) throw new Error(`rulebooks.tsv: expected the columns ${COLUMNS.join(', ')}`)
  return lines.map((line, i) => {
    const cells = line.split('\t')
    if (cells.length !== COLUMNS.length) throw new Error(`rulebooks.tsv:${i + 2}: ${cells.length} cells, not ${COLUMNS.length}`)
    const [game, others, language, source, url, pages, bytes, notes, checked] = cells as [string, string, string, string, string, string, string, string, string]
    return { game, otherNames: others.split(' / ').filter(Boolean), language, source, url, pages: pages ? Number(pages) : null, bytes: bytes ? Number(bytes) : null, notes, checked }
  })
}

const small = new Set(['the', 'a', 'of', 'and', 'le', 'la', 'les', 'l', 'un', 'une', 'de', 'des', 'du', 'd', 'et'])

/** "Les Aventuriers du Rail : Europe" → aventuriers, rail, europe. Small words only count when there is nothing else. */
export function nameWords(name: string): string[] {
  const words = name.normalize('NFC').toLowerCase().replace(/œ/g, 'oe').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  // Before accents go: "dés" are dice, "des" is a small word.
  const big = words.filter((w) => !small.has(w))
  return (big.length ? big : words).map((w) => w.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''))
}

/** A name that fits more games than this says too little. */
const MAX_GAMES = 3

/** Looks up a game's name, as typed, in either language. */
export function picker(list: Listed[]): (typed: string, language: string) => Picks {
  const games = new Map<string, { names: string[][]; books: Listed[] }>()
  for (const b of list) {
    const g = games.get(b.game) ?? { names: [], books: [] }
    for (const n of [b.game, ...b.otherNames]) g.names.push(nameWords(n))
    g.books.push(b)
    games.set(b.game, g)
  }
  const all = [...games.values()]
  return (typed, language) => {
    const words = nameWords(typed)
    const key = words.join(' ')
    const joined = words.join('')
    let fits = all.filter((g) => g.names.some((n) => n.join('') === joined))
    const exact = fits.length > 0
    // "brass": Brass: Birmingham and Brass: Lancashire.
    if (!exact && key.length >= 4) fits = all.filter((g) => g.names.some((n) => words.every((w) => n.includes(w))))
    if (fits.length > MAX_GAMES) return { exact: false, results: [] }
    const books = fits.flatMap((g) => g.books).filter((b) => b.language === language && b.url)
    return { exact: exact && books.length > 0, results: books.map((b) => ({ title: title(b), url: b.url, language })) }
  }
}

/** The file of an `ours:` link; undefined for any other. */
export function ourFile(url: string): URL | undefined {
  const name = /^ours:([a-z0-9-]+\.pdf)$/.exec(url)?.[1]
  return name === undefined ? undefined : new URL(name, OURS)
}

/** The game's name in the book's language. */
const title = (b: Listed): string => (b.language === 'fr' && b.otherNames[0]) || b.game

/** The list as it ships. */
export const listedRulebooks = (): Listed[] => parseList(readFileSync(LIST, 'utf8'))
