import { randomUUID } from 'node:crypto'

import { type Book, booksInPlay, type Game, isLastCore, type Library, nextLanguage } from './library.ts'
import { saveChanges } from './my-library.ts'
import type { Person } from './person.ts'
import { languageFrom, words } from './public/words.ts'
import { routes } from './routes.ts'
import { isStarter, suggested } from './starter.ts'

/** Books just taken out of a game, for Undo: by game, with where they were. Gone after a restart, and that's fine. */
const removed = new Map<string, { book: Book; at: number; when: number }>()
const UNDO_MS = 600_000

export function removedBook(game: string): Book | undefined {
  for (const [k, v] of removed) if (Date.now() - v.when > UNDO_MS) removed.delete(k)
  return removed.get(game)?.book
}

const one = (f: FormData, name: string): string => String(f.get(name) ?? '').trim()

/** Does what a page's form asks (`do`), and gives the address to show next. */
export async function changeGame(person: Person, library: Library, id: string, form: FormData): Promise<string | null> {
  const what = one(form, 'do')
  const game = what === 'restore' ? library.anyGame(id) : library.game(id)
  if (!game) return null
  const page = routes.game.href({ game: id })
  const save = (g: Partial<Game> & { deleted?: boolean }) => saveChanges(person, { games: [{ id, ...g }] })
  const now = new Date().toISOString()
  const book = game.books.find((b) => b.id === one(form, 'book'))

  switch (what) {
    case 'rename':
      if (one(form, 'title')) await save({ title: one(form, 'title') })
      return one(form, 'from') === 'game' ? page : routes.home.href()
    case 'delete':
      await save({ deleted: true })
      return `${routes.home.href()}?removed=${id}`
    case 'restore':
      await save({ deleted: false })
      return routes.home.href()
    case 'edit-book': {
      if (!book) return null
      const role = one(form, 'role')
      const changed: Book = {
        ...book,
        title: one(form, 'title') || book.title,
        language: one(form, 'language') || null,
        // A game keeps a core book.
        role: (role === 'core' || role === 'add_on') && !isLastCore(game, book.id) ? role : book.role,
      }
      await save({ books: game.books.map((b) => (b === book ? changed : b)) })
      return page
    }
    case 'remove-book': {
      if (!book || isLastCore(game, book.id)) return page
      await save({ books: game.books.filter((b) => b !== book) })
      removed.set(id, { book, at: game.books.indexOf(book), when: Date.now() })
      return `${page}?removed`
    }
    case 'restore-book': {
      const r = removed.get(id)
      removed.delete(id)
      if (r && !game.books.some((b) => b.id === r.book.id)) await save({ books: game.books.toSpliced(r.at, 0, r.book) })
      return page
    }
    case 'start': {
      const language = one(form, 'language') || null
      const ticked = new Set(form.getAll('book').map(String))
      // The ticks of the books on screen; another language's stay as they were.
      const books = game.books.map((b) => (b.role === 'add_on' && (!language || !b.language || b.language === 'multi' || b.language === language) ? { ...b, ticked: ticked.has(b.id) } : b))
      const session = randomUUID()
      // The server ends the one under way: a game has one at a time.
      await saveChanges(person, {
        games: [{ id, books, playLanguage: language, lastOpened: now }],
        sessions: [{ id: session, game: id, started: now, ended: null, language, books: booksInPlay(books, language) }],
      })
      return `${routes.session.href({ game: id, session })}${form.has('night') ? '?night' : ''}`
    }
    // One of the starter game's questions: the session under way, or a new one, asks it as it opens (`games.tsx`).
    case 'ask': {
      const reader = languageFrom(person.languages)
      const n = one(form, 'question')
      if (!isStarter(game) || !suggested(n, words(reader))) return page
      let session = library.ongoing(id)?.id
      if (session) await save({ lastOpened: now })
      else {
        session = randomUUID()
        const language = nextLanguage(game, reader)
        await saveChanges(person, {
          games: [{ id, lastOpened: now }],
          sessions: [{ id: session, game: id, started: now, ended: null, language, books: booksInPlay(game.books, language) }],
        })
      }
      return `${routes.session.href({ game: id, session })}?ask=${n}`
    }
    case 'end': {
      const s = library.ongoing(id)
      if (s) await saveChanges(person, { sessions: [{ id: s.id, ended: now }] })
      return page
    }
    case 'resume': {
      const s = library.session(id, one(form, 'session'))
      if (!s) return null
      const other = library.ongoing(id)
      // The other one ends first, or the server would keep whichever started last.
      await saveChanges(person, { sessions: [...(other && other.id !== s.id ? [{ id: other.id, ended: now }] : []), { id: s.id, ended: null }], games: [{ id, lastOpened: now }] })
      return routes.session.href({ game: id, session: s.id })
    }
    default:
      return null
  }
}
