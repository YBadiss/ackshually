import type { Answer as SavedAnswer } from '../../Engine/src/answer/contract.ts'
import type { Language, Words } from './public/words.ts'

// Someone's games as the pages need them. The rules are the iPhone app's (Core's LibraryIndex and SessionLog).

export interface Book {
  id: string
  title: string
  role: 'core' | 'add_on'
  /** Add-ons: in play the last time. Core books always are. */
  ticked: boolean
  /** ISO 639-1, `multi` (one book in several languages), or null while unknown. */
  language: string | null
}
export interface Game {
  id: string
  title: string
  added: string
  lastOpened: string
  playLanguage: string | null
  books: Book[]
  deleted: boolean
}
export interface Session {
  id: string
  game: string
  started: string
  ended: string | null
  language: string | null
  books: Book[]
  deleted: boolean
}
export interface Turn {
  id: string
  session: string
  asked: string
  question: string
  answer: SavedAnswer
  rawText: string
  /** The ids of the photos asked with. */
  photos?: string[] | null
  books: string[]
  rating: boolean | null
  deleted: boolean
}
export interface Changes {
  games: Game[]
  sessions: Session[]
  turns: Turn[]
  revision: number
  more: boolean
}

/** Everything of one account, kept up to date with the server's changes. */
export class Library {
  revision = 0
  private readonly allGames = new Map<string, Game>()
  private readonly allSessions = new Map<string, Session>()
  private readonly allTurns = new Map<string, Turn>()

  add(c: Changes): void {
    for (const g of c.games) this.allGames.set(g.id, g)
    for (const s of c.sessions) this.allSessions.set(s.id, s)
    for (const t of c.turns) this.allTurns.set(t.id, t)
    this.revision = c.revision
  }

  /** Last opened first. */
  get games(): Game[] {
    return [...this.allGames.values()].filter((g) => !g.deleted).sort((a, b) => Date.parse(b.lastOpened) - Date.parse(a.lastOpened))
  }

  /** Also a deleted one, for Undo. */
  anyGame(id: string): Game | undefined {
    return this.allGames.get(id)
  }

  game(id: string): Game | undefined {
    const g = this.allGames.get(id)
    return g?.deleted ? undefined : g
  }

  /** In any game, deleted ones too. */
  hasBook(id: string): boolean {
    return [...this.allGames.values()].some((g) => g.books.some((b) => b.id === id))
  }

  /** Latest first. */
  sessions(game: string): Session[] {
    return [...this.allSessions.values()].filter((s) => s.game === game && !s.deleted).sort((a, b) => Date.parse(b.started) - Date.parse(a.started))
  }

  session(game: string, id: string): Session | undefined {
    const s = this.allSessions.get(id)
    return s && !s.deleted && s.game === game ? s : undefined
  }

  /** As they were asked. */
  turns(session: string): Turn[] {
    return [...this.allTurns.values()].filter((t) => t.session === session && !t.deleted).sort((a, b) => Date.parse(a.asked) - Date.parse(b.asked))
  }

  turn(game: string, id: string): Turn | undefined {
    const t = this.allTurns.get(id)
    return t && !t.deleted && this.session(game, t.session) ? t : undefined
  }

  /** Every question of a game, latest first. */
  questions(game: string): Turn[] {
    return this.sessions(game)
      .flatMap((s) => this.turns(s.id))
      .sort((a, b) => Date.parse(b.asked) - Date.parse(a.asked))
  }

  /** The answer a game opens on: its last one, if the evening goes on with the same books. */
  recent(game: string, books: Book[], now: Date): Turn | undefined {
    const last = this.questions(game)[0]
    return last && now.getTime() - Date.parse(last.asked) < EVENING_MS && sameBooks(last.books, books) ? last : undefined
  }
}

/** Later than this after the last question, a game opens on a fresh screen. */
const EVENING_MS = 4 * 3_600_000

// Books

/** In a game played in `language`: a book in several languages, or of an unknown one, is never left out. */
export const belongs = (b: Book, language: string | null): boolean => !language || !b.language || b.language === 'multi' || b.language === language

/** The languages a game can be played in: each with a core book. */
export const languagesOf = (books: Book[]): string[] => [...new Set(books.flatMap((b) => (b.role === 'core' && b.language && b.language !== 'multi' ? [b.language] : [])))]

/** The one chosen last, else the reader's, else the game's first; null for a game with no known language. */
export function nextLanguage(g: Game, reader: string): string | null {
  const all = languagesOf(g.books)
  if (g.playLanguage && all.includes(g.playLanguage)) return g.playLanguage
  return all.includes(reader) ? reader : (all[0] ?? null)
}

const inPlay = (b: Book) => b.role === 'core' || b.ticked
/** What the next question is asked about. */
export const booksInPlay = (g: Game, language: string | null): Book[] => g.books.filter((b) => inPlay(b) && belongs(b, language))

/** Add-ons the game has but that aren't on the table: the rules may mention them, and the answer should know. */
export const notInPlay = (g: Game, language: string | null): string[] => g.books.filter((b) => b.role === 'add_on' && !b.ticked && belongs(b, language)).map((b) => b.title)

/** In the same order: pages are counted through all of them. */
export const sameBooks = (ids: string[], books: { id: string }[]): boolean => ids.length === books.length && ids.every((id, i) => id === books[i]!.id)

export const isLastCore = (g: Game, id: string): boolean => {
  const core = g.books.filter((b) => b.role === 'core')
  return core.length === 1 && core[0]!.id === id
}

/** The cover: the first core book's first page. */
export const coverBook = (g: Game): string | undefined => (g.books.find((b) => b.role === 'core') ?? g.books[0])?.id

/** What came before a question that follows `last`: the questions up to it asked about the same books. Earlier ones cite other pages. */
export function conversation(turns: Turn[], last: Turn): Turn[] {
  const until = turns.slice(0, turns.findIndex((t) => t.id === last.id) + 1)
  return until.slice(until.findLastIndex((t) => !sameBooks(t.books, last.books.map((id) => ({ id })))) + 1)
}

// Words

export interface Clock {
  language: Language
  timeZone: string
  now: Date
}

const parts = (d: Date, c: Clock) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: c.timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, Number(x.value)]))
  return { day: Date.UTC(p.year!, p.month! - 1, p.day!) / 86_400_000, year: p.year!, hour: p.hour! }
}

type Day = { kind: 'tonight' | 'today' | 'yesterday' } | { kind: 'weekday' | 'date'; text: string }

function dayOf(iso: string, c: Clock): Day {
  const d = new Date(iso)
  const [then, now] = [parts(d, c), parts(c.now, c)]
  const ago = now.day - then.day
  if (ago <= 0) return { kind: then.hour >= 17 ? 'tonight' : 'today' }
  if (ago === 1) return { kind: 'yesterday' }
  const format = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(c.language === 'fr' ? 'fr-FR' : 'en-GB', { ...o, timeZone: c.timeZone }).format(d)
  if (ago < 7) return { kind: 'weekday', text: format({ weekday: 'long' }) }
  return { kind: 'date', text: format({ day: 'numeric', month: 'short', ...(then.year === now.year ? {} : { year: 'numeric' }) }) }
}

/** "Tonight", "Yesterday", "Saturday", "14 Nov". */
export function dayText(iso: string, c: Clock, t: Words): string {
  const d = dayOf(iso, c)
  if (d.kind === 'tonight') return t('Tonight')
  if (d.kind === 'today') return t('Today')
  if (d.kind === 'yesterday') return t('Yesterday')
  return 'text' in d ? d.text[0]!.toUpperCase() + d.text.slice(1) : ''
}

/** Under a game's title: "With Riverfolk and Underworld", "With A, B and 3 more", "Base game only"; '' when it has no add-on. */
export function withText(g: Game, books: Book[], language: Language, t: Words): string {
  if (!g.books.some((b) => b.role === 'add_on')) return ''
  const a = books.filter((b) => b.role === 'add_on').map((b) => b.title)
  if (!a.length) return t('Base game only')
  if (a.length > 2) return t('With %@, %@ and %@ more', a[0]!, a[1]!, a.length - 2)
  return t('With %@', new Intl.ListFormat(language, { type: 'conjunction' }).format(a))
}
