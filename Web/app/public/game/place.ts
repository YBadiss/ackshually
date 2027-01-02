import { type Kept, RECOVER_MS } from '../ask/conversation.ts'
import type { Mode } from './mode.ts'
import type { ReaderPlace } from '../viewer/reader.ts'
import { isBusy } from '../viewer/answer-state.ts'

/** What a game's page looked like, kept in this tab for a reload or the browser's Back. */
export type Place = { mode: Mode; conversation: Kept; reader: ReaderPlace; draft: string; saved: number }

const key = (href: string) => `place:${href}`

export function keepPlace(href: string, place: Omit<Place, 'saved'>): void {
  try {
    sessionStorage.setItem(key(href), JSON.stringify({ ...place, saved: Date.now() }))
  } catch {} // Private mode, or full: a reload starts afresh.
}

export function keptPlace(href: string): Place | null {
  try {
    return JSON.parse(sessionStorage.getItem(key(href)) ?? 'null') as Place | null
  } catch {
    return null
  }
}

/** Left in the middle of a question, a moment ago: its answer is on its way. */
export const isUnderWay = ({ conversation: { shown, waiting }, saved }: Place): boolean => Date.now() - saved < RECOVER_MS && (!!waiting || (!!shown && isBusy(shown.answer)))
