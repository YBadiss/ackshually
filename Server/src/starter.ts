import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

// Chess, the game a new account finds in My Games (docs/decisions/2026-12-28-starter-game.md): our own rulebook, in
// English and in French (assets/chess), one game. When an account gets it: library.ts.
//
// A book is known by the sha256 of its bytes, so the PDFs in starter/ never change: a new edition gets a file name of its
// own, and the earlier files stay for the accounts that have them.

/** The game's id in every account (ids are only unique within one). The app and the web know the game by it. */
export const STARTER_GAME = 'c4e55000-0000-4000-8000-000000000001'

const DIR = new URL('./starter/', import.meta.url)
const files = new Map(readdirSync(DIR).filter((f) => f.endsWith('.pdf')).map((f) => [createHash('sha256').update(readFileSync(new URL(f, DIR))).digest('hex'), f]))
const idOf = (file: string): string => [...files].find(([, f]) => f === file)![0]

export const STARTER_BOOKS = [
  { id: idOf('chess-en.pdf'), title: 'The Rules of Chess', role: 'core', ticked: true, language: 'en' },
  { id: idOf('chess-fr.pdf'), title: 'Les règles des échecs', role: 'core', ticked: true, language: 'fr' },
]

/** The PDF of one of the starter game's books. */
export function starterPDF(id: string): Uint8Array | undefined {
  const file = files.get(id)
  return file === undefined ? undefined : new Uint8Array(readFileSync(new URL(file, DIR)))
}

/** The game for someone with these languages (`Accept-Language`, which iOS sends too): its title, and their book first,
 *  which is its cover. */
export function starterGame(languages = ''): { title: string; books: typeof STARTER_BOOKS } {
  const first = languages.split(',').map((l) => l.trim().slice(0, 2).toLowerCase()).find((l) => l === 'fr' || l === 'en')
  return first === 'fr' ? { title: 'Échecs', books: STARTER_BOOKS.toReversed() } : { title: 'Chess', books: STARTER_BOOKS }
}
