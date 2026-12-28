import type { Game, Library } from './library.ts'
import type { Words } from './public/words.ts'

// Chess, which the server puts in a new account (Server/src/starter.ts): the questions to try on it.

export const STARTER_GAME = 'c4e55000-0000-4000-8000-000000000001'

export const isStarter = (g: Game): boolean => g.id === STARTER_GAME

const questions = (t: Words): string[] => [t('Can I castle out of check?'), t('Is stalemate a win?'), t('What is en passant?')]

/** A question by its place in the list: an address or a form only ever says which one. */
export const suggested = (n: string, t: Words): string | undefined => (/^[0-2]$/.test(n) ? questions(t)[Number(n)] : undefined)

/** Those not asked yet; none for another game. */
export function suggestions(library: Library, g: Game, t: Words): { n: number; text: string }[] {
  if (!isStarter(g)) return []
  const asked = new Set(library.sessions(g.id).flatMap((s) => library.turns(s.id).map((x) => x.question)))
  return questions(t).flatMap((text, n) => (asked.has(text) ? [] : [{ n, text }]))
}
