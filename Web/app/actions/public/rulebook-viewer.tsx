import { clientEntry, css, on, ref, type Handle } from 'remix/component'

import type { Book } from './book.ts'
import { PageRenderer } from './page-renderer.ts'
import { Spotlight } from './spotlight.tsx'

/** The rulebook, scrolled and zoomed like in the iPhone app, with one quote spotlit at a time. */
export const RulebookViewer = clientEntry(import.meta.url, function RulebookViewer(handle: Handle<{ book: Book; fileHref: string; pagesHref: string }>) {
  let renderer: PageRenderer | null = null
  let current = -1
  let status = ''

  const show = async (index: number) => {
    current = index
    await handle.update()
    const h = handle.props.book.highlights[index]
    const bar = document.querySelector<HTMLElement>('[data-bar]')
    if (h) renderer?.reveal(h.page, h.rects, bar ? innerHeight - bar.getBoundingClientRect().top + 8 : 0)
  }

  return () => {
    const { book, fileHref, pagesHref } = handle.props
    const highlight = book.highlights[current]
    const count = book.highlights.length
    return (
      <div mix={css({ position: 'fixed', inset: 0, background: '#55585c' })}>
        <div
          data-scroller
          mix={[
            css({ position: 'absolute', inset: 0, overflow: 'auto', touchAction: 'pan-x pan-y', overscrollBehavior: 'contain' }),
            ref((node, signal) => {
              renderer = new PageRenderer(node as HTMLElement, book.sizes, fileHref, signal)
              renderer.onError = (message) => {
                status = message
                void handle.update()
              }
            }),
          ]}
        >
          <div data-content mix={css({ width: '100%', transformOrigin: '0 0' })}>
            {book.sizes.map((s, i) => (
              // Gaps are a share of the width, so a zoom scales the whole column evenly.
              <div key={i} data-page={i + 1} mix={css({ position: 'relative', background: '#fff', marginBottom: '2%', overflow: 'hidden' })} style={{ aspectRatio: `${s.w} / ${s.h}` }}>
                <img src={`${pagesHref}${i + 1}`} alt="" decoding="async" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} mix={css({ position: 'absolute', inset: 0, width: '100%', height: '100%' })} />
                <div data-canvases />
                {highlight?.page === i + 1 && <Spotlight size={s} rects={highlight.rects} />}
              </div>
            ))}
          </div>
        </div>
        <div
          data-bar
          mix={css({
            position: 'absolute', left: '12px', right: '12px', bottom: 'max(12px, env(safe-area-inset-bottom))', display: 'flex', gap: '8px', alignItems: 'center',
            padding: '8px 12px', borderRadius: '16px', background: 'light-dark(#fffd, #222d)', fontSize: '14px',
            '& button': { font: 'inherit', padding: '8px 12px' },
          })}
        >
          <a href="/">Books</a>
          <span mix={css({ flex: 1, minWidth: 0 })}>{status || (highlight ? `p.${highlight.page} · ${highlight.label}` : `${count} highlights`)}</span>
          {count > 0 && (
            <button type="button" data-next mix={on('click', () => show((current + 1) % count))}>
              Next
            </button>
          )}
        </div>
      </div>
    )
  }
})
