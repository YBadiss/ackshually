import { on, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'
import type { AskContent } from './asking.ts'
import { photoSource } from './photo.ts'

export type BubbleActions = { see(): void; voice(): void; stop(): void; retry(): void; photos(): void }

type Props = {
  content: AskContent
  /** The ids of the question's photos. */
  photos: string[]
  /** "See the Rule · p. 12"; '' for no button. */
  see: string
  t: Words
  actions: BubbleActions
}

/** What the meeple says: the question, the short answer or what covers the wait, and what can be done with it. */
export function Bubble(handle: Handle<Props>) {
  return () => {
    const { content, photos, see, t, actions } = handle.props
    const { state, question, text, hint, retry } = content
    const answered = state === 'speaking' || state === 'answered'
    const checking = state === 'checking'
    return (
      <div data-bubble data-long={text.length > 160 ? '' : undefined}>
        {(question || photos.length > 0) && (
          <div data-asked>
            {photos.length > 0 && (
              <button type="button" data-photo aria-label={photos.length > 1 ? t('Your %@ photos', photos.length) : t('Your photo')} mix={on('click', actions.photos)}>
                <img src={photoSource(photos[0]!)} alt="" />
                {photos.length > 1 && <small>{photos.length}</small>}
              </button>
            )}
            <span>{question}</span>
          </div>
        )}
        <div role="status">
          <p data-short>{text}</p>
          {hint && <p data-hint>{hint}</p>}
        </div>
        {(answered || checking || retry) && (
          <div data-bubble-foot>
            {answered && see && (
              <button type="button" data-see mix={on('click', actions.see)}>
                <Icon name="book" />
                {see}
              </button>
            )}
            {answered && (
              <button type="button" data-voice aria-label={state === 'speaking' ? t('Stop talking') : t('Say it out loud')} aria-pressed={state === 'speaking'} mix={on('click', actions.voice)}>
                <Icon name={state === 'speaking' ? 'hush' : 'speaker'} />
              </button>
            )}
            {checking && (
              <button type="button" data-stop mix={on('click', actions.stop)}>
                {t('Stop')}
              </button>
            )}
            {retry && (
              <button type="button" data-retry mix={on('click', actions.retry)}>
                {t('Try Again')}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }
}
