// Finding a game's rulebooks (S14): reading the server's reply as it comes, and what Add saves.

import type { Adding, GameName } from './batch.ts'

export interface Found {
  id: string
  title: string
  site: string
  pages: number
  /** "fr", "multi", or null when its first pages don't say. */
  language: string | null
  /** Its place in the search: they arrive as they're ready. */
  rank: number
}

export type Problem = 'daily_limit' | 'signed_out' | 'failed'

/** Calls `found` for each rulebook as it arrives; ends when the search has, or throws a `Problem`. */
export async function readFound(r: Response, found: (f: Found) => void): Promise<void> {
  if (!r.ok || !r.body) throw (r.status === 401 ? 'signed_out' : r.status === 403 ? 'daily_limit' : 'failed') satisfies Problem
  let rest = ''
  let done = false
  const decoder = new TextDecoder()
  const reader = r.body.getReader()
  const read = (line: string) => {
    if (!line.trim()) return
    const { type, ...f } = JSON.parse(line) as { type: string } & Found
    if (type === 'found') found(f)
    else if (type === 'done') done = true
    else throw 'failed' satisfies Problem
  }
  for (;;) {
    const { value, done: over } = await reader.read()
    rest += decoder.decode(value, { stream: !over })
    const lines = rest.split('\n')
    rest = over ? '' : lines.pop()!
    lines.forEach(read)
    if (over) break
  }
  // Cut off half-way.
  if (!done) throw 'failed' satisfies Problem
}

/** The game's name as typed, tidied: "  azul " → "Azul". */
export function gameTitle(typed: string): string {
  const name = typed.trim().replace(/\s+/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base', ignorePunctuation: true }) === 0

/** The book in the game it was looked for from, in one that has the name typed, or in a new one. */
export function addingFound(book: { id: string; title: string; language: string | null }, typed: string, games: GameName[], from: string | undefined, newId: () => string): Adding {
  const title = gameTitle(typed)
  const has = games.find((g) => g.id === from) ?? games.find((g) => same(g.title, title))
  return { games: [{ id: has?.id ?? newId(), title: has ? null : title, books: [{ ...book, role: has ? 'add_on' : 'core' }] }], leftOut: [] }
}
