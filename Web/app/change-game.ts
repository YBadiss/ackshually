import { type Book, type Game, isLastCore, languagesOf, type Library } from './library.ts'
import { saveChanges } from './my-library.ts'
import type { Person } from './person.ts'
import { routes } from './routes.ts'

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
  const page = routes.gameSettings.href({ game: id })
  const save = (g: Partial<Game> & { deleted?: boolean }) => saveChanges(person, { games: [{ id, ...g }] })
  const book = game.books.find((b) => b.id === one(form, 'book'))

  switch (what) {
    case 'rename':
      if (one(form, 'title')) await save({ title: one(form, 'title') })
      return one(form, 'from') === 'settings' ? page : routes.home.href()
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
    case 'add-on':
      if (book?.role === 'add_on') await save({ books: game.books.map((b) => (b === book ? { ...b, ticked: one(form, 'on') === '1' } : b)) })
      return page
    case 'language':
      if (languagesOf(game.books).includes(one(form, 'language'))) await save({ playLanguage: one(form, 'language') })
      return page
    default:
      return null
  }
}
