import type { Answer } from '../viewer/answer-state.ts'
import { type Book, locate } from '../viewer/book.ts'
import type { Words } from '../words.ts'

/** More steps than this read as a how-to, not a ruling with its exceptions (the iPhone app's `RuleLink`). */
const MOST_RULE_STEPS = 4

/** The button under a short answer: what the whole one is, and where it's written. '' when there is nothing more to see:
 *  the answer only asks for what's missing, or its first step is still to come. */
export function ruleLink(a: Answer, books: Pick<Book, 'sizes'>[], t: Words): string {
  const first = a.steps[0]
  if (a.confidence === 'needs_more' || (!first?.ready && a.phase === 'streaming')) return ''
  if (a.steps.some((s) => s.counted)) return t('See the Count')
  if (a.steps.length > MOST_RULE_STEPS) return t('See the Steps')
  const quote = first?.quotes[0]
  return quote ? `${t('See the Rule')} · ${t('p. %@', locate(books, quote.page).page)}` : t('See the Rule')
}
