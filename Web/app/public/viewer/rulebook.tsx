import { ref, type Handle } from 'remix/component'

import type { Words } from '../words.ts'
import { type Book, pageLabel, type Quote } from './book.ts'
import { Spotlight } from './spotlight.tsx'

/** The pages of the books, one under the other; `PageRenderer` (given by `mount`) draws them sharp. Other books: other pages,
 *  so it is keyed by them. */
export function Rulebook(handle: Handle<{ books: Book[]; quote: Quote | undefined; t: Words; mount(scroller: HTMLElement, books: Book[], signal: AbortSignal): void }>) {
  return () => {
    const { books, quote, t, mount } = handle.props
    const pages = books.flatMap((b) => b.sizes.map((size, i) => ({ size, picture: `${b.pictures}/${i + 1}` })))
    return (
      <div data-scroller tabIndex={0} role="region" aria-label={t('Rulebook')} mix={ref((node, signal) => mount(node as HTMLElement, books, signal))}>
        <div data-content>
          {pages.map(({ size, picture }, i) => (
            // The first page starts on the small cover the list of games has already loaded.
            // Gaps are a share of the width, so a zoom scales the whole column evenly.
            <div key={i} data-page={i + 1} role="img" aria-label={pageLabel(books, i + 1)} style={{ aspectRatio: `${size.w} / ${size.h}`, backgroundImage: i === 0 ? `url(${books[0]!.pictures}/0)` : undefined }}>
              <img src={picture} alt="" decoding="async" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} />
              <div data-canvases />
              {quote?.page === i + 1 && quote.rects.length > 0 && <Spotlight size={size} rects={quote.rects} />}
            </div>
          ))}
        </div>
      </div>
    )
  }
}
