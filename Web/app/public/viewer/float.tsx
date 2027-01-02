import { on, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'
import type { Reader } from './reader.ts'

/** What floats over the top of the page: what to know about the quote, the other quotes of the step, and the answer that was hidden. */
export function Float(handle: Handle<{ reader: Reader; note: string; reopen: boolean; t: Words; open(): void }>) {
  return () => {
    const { reader, note, reopen, t, open } = handle.props
    const quote = reader.currentQuote
    const count = reader.steps[reader.card]?.quotes.length ?? 0
    const notes = { missing: t('Line not found · here’s the whole page'), partial: t('Part of the passage highlighted'), figure: t('See the figure on this page') }
    const text = quote?.note ? notes[quote.note] : note
    return (
      <div data-float>
        {text && <span data-note>{text}</span>}
        {count > 1 && (
          <button type="button" data-pager mix={on('click', () => reader.nextQuote())}>
            {t('Quote %@ of %@', reader.quote + 1, count)}
            <Icon name="next" />
          </button>
        )}
        {reopen && (
          <button type="button" data-reopen mix={on('click', open)}>
            {t('Show Answer')}
          </button>
        )}
      </div>
    )
  }
}
