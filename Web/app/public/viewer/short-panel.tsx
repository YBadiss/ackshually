import { on, type Handle } from 'remix/component'

import type { AskContent } from '../ask/asking.ts'
import { Bubble, type BubbleActions } from '../ask/bubble.tsx'
import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'

type Props = { content: AskContent; photos: string[]; see: string; meeple: string; t: Words; actions: BubbleActions & { close(): void } }

/** Asked over the rulebook: the small meeple and its short answer, above the ask bar. The page stays where it is. */
export function ShortPanel(handle: Handle<Props>) {
  return () => {
    const { content, photos, see, meeple, t, actions } = handle.props
    return (
      <section data-short-panel data-state={content.state} aria-label={t('Answer')}>
        <img data-meeple src={meeple} alt="" />
        <Bubble content={content} photos={photos} see={see} t={t} actions={actions} />
        <button type="button" data-close aria-label={t('Hide Answer')} mix={on('click', actions.close)}>
          <Icon name="close" />
        </button>
      </section>
    )
  }
}
