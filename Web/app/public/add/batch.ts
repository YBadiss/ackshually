// The books being added, sorted into games before anything is saved. The rules are the iPhone app's (Core's ImportBatch):
// a new game always has a core book, and a book the suggestion says nothing about is a game of its own.

export interface NewBook {
  key: number
  file: string
  title: string
  role: 'core' | 'add_on'
  language: string | null
  /** Its id on the server, once it's there. */
  id?: string
  state: 'waiting' | 'sending' | 'preparing' | 'sorting' | 'placed' | 'failed'
  /** How much of it is sent, 0 to 1. */
  share: number
  error?: string
  /** Once placed: the game it goes to (a new game's id is made here), or null to leave it out. */
  game: string | null
  reason?: string
}
export interface GameName {
  id: string
  title: string
}
export interface Suggestion {
  id: string
  game: string | null
  name: string
  role: 'core' | 'add_on'
  title: string
  reason: string
  notARulebook: boolean
}
/** What Add sends. */
export interface Adding {
  games: { id: string; title: string | null; books: { id: string; title: string; role: 'core' | 'add_on'; language: string | null }[] }[]
  leftOut: string[]
}

const titleOf = (file: string): string => file.replace(/\.pdf$/i, '').replace(/[_\s]+/g, ' ').trim() || file

export class Batch {
  books: NewBook[] = []
  /** New games' names, by id. */
  readonly names = new Map<string, string>()
  /** Something was changed by hand: closing asks first. */
  edited = false
  private next = 0

  constructor(
    readonly games: GameName[],
    /** Opened from this game's page: books nobody placed go there. */
    readonly from: string | undefined,
    private readonly newID: () => string,
  ) {}

  add(file: string): NewBook {
    const b: NewBook = { key: this.next++, file, title: titleOf(file), role: 'core', language: null, state: 'waiting', share: 0, game: null }
    this.books.push(b)
    return b
  }

  drop(b: NewBook): void {
    this.books = this.books.filter((x) => x !== b)
    this.tidy()
  }

  /** The book is on the server. The same PDF picked twice stays once. */
  arrived(b: NewBook, id: string, language: string | null): void {
    if (this.books.some((x) => x !== b && x.id === id)) return this.drop(b)
    b.id = id
    b.language = language
    b.state = 'sorting'
  }

  get arriving(): boolean {
    return this.books.some((b) => b.state === 'waiting' || b.state === 'sending' || b.state === 'preparing')
  }
  get sorting(): NewBook[] {
    return this.books.filter((b) => b.state === 'sorting')
  }
  get canAdd(): boolean {
    return !this.arriving && !this.sorting.length && this.books.some((b) => b.state === 'placed' && b.game)
  }

  /** Places these books by their suggestions; one without any becomes a new game, or joins the page's game. */
  place(books: NewBook[], suggestions: Suggestion[]): void {
    for (const b of books) {
      if (!this.books.includes(b) || b.state !== 'sorting') continue
      b.state = 'placed'
      const s = suggestions.find((x) => x.id === b.id)
      if (!s) {
        b.role = this.from ? 'add_on' : 'core'
        b.game = this.from ?? this.newGame(b.title)
        continue
      }
      b.title = s.title
      b.role = s.role
      b.reason = s.reason || undefined
      b.game = s.notARulebook ? null : s.game && this.games.some((g) => g.id === s.game) ? s.game : this.named(s.name)
    }
    this.tidy()
  }

  /** To a game, to a new one of its own (`'new'`), or out (null). */
  move(b: NewBook, to: string | null): void {
    this.edited = true
    if (to === 'new') {
      b.role = 'core'
      b.game = this.newGame(b.title)
    } else {
      // An existing game has its core books already.
      if (to && !this.names.has(to) && b.game !== to) b.role = 'add_on'
      b.game = to
    }
    this.tidy()
  }

  setRole(b: NewBook, role: 'core' | 'add_on'): void {
    if (role === 'add_on' && this.isLastCore(b)) return
    this.edited = true
    b.role = role
  }

  /** The only core book of a new game. */
  isLastCore(b: NewBook): boolean {
    return !!b.game && this.names.has(b.game) && b.role === 'core' && this.of(b.game).filter((x) => x.role === 'core').length === 1
  }

  /** The games that get books, in the order their first book came; `isNew`: made by Add. */
  get groups(): { id: string; title: string; isNew: boolean; books: NewBook[] }[] {
    const ids = [...new Set(this.books.flatMap((b) => (b.state === 'placed' && b.game ? [b.game] : [])))]
    return ids.map((id) => ({ id, title: this.names.get(id) ?? this.games.find((g) => g.id === id)?.title ?? '', isNew: this.names.has(id), books: this.of(id) }))
  }

  get leftOut(): NewBook[] {
    return this.books.filter((b) => b.state === 'placed' && !b.game)
  }

  private titleFor(b: NewBook): string {
    return b.title.trim() || titleOf(b.file)
  }

  toAdd(): Adding {
    return {
      games: this.groups.map((g) => ({
        id: g.id,
        title: g.isNew ? g.title.trim() || this.titleFor(g.books[0]!) : null,
        books: g.books.map((b) => ({ id: b.id!, title: this.titleFor(b), role: b.role, language: b.language })),
      })),
      leftOut: this.leftOut.map((b) => b.id!),
    }
  }

  private of(game: string): NewBook[] {
    return this.books.filter((b) => b.state === 'placed' && b.game === game)
  }

  private named(name: string): string {
    for (const [id, n] of this.names) if (n.toLowerCase() === name.toLowerCase()) return id
    return this.newGame(name)
  }

  private newGame(name: string): string {
    const id = this.newID()
    this.names.set(id, name)
    return id
  }

  private tidy(): void {
    for (const id of this.names.keys()) {
      const books = this.of(id)
      if (!books.length) this.names.delete(id)
      else if (!books.some((b) => b.role === 'core')) books[0]!.role = 'core'
    }
  }
}
