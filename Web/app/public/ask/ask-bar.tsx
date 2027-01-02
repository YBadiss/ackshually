import { on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import { focusInPlace } from '../viewer/keyboard.ts'
import type { Words } from '../words.ts'
import { AddedPhotos, AddPhoto, type PhotoActions } from './added-photos.tsx'

type Props = {
  /** Nothing can be asked yet: a book is still being read. */
  waits: boolean
  draft: string
  /** The ids of the photos waiting for their question. */
  photos: string[]
  t: Words
  actions: PhotoActions & { type(text: string): void; send(text: string): void }
}

/** Under the rulebook: camera, text, send. */
export function AskBar(handle: Handle<Props>) {
  return () => {
    const { waits, draft, photos, t, actions } = handle.props
    const canSend = !waits && !!draft.trim()
    return (
      <form
        data-ask-bar
        data-waits={waits ? '' : undefined}
        mix={on('submit', (e) => {
          e.preventDefault()
          actions.send(draft)
        })}
      >
        {photos.length > 0 && <AddedPhotos photos={photos} t={t} remove={actions.remove} />}
        <AddPhoto count={photos.length} disabled={waits} t={t} add={actions.add} />
        <textarea
          rows={1}
          disabled={waits}
          maxLength={2000}
          aria-label={t('Ask a question…')}
          placeholder={waits ? t('Reading the rules…') : t('Ask a question…')}
          enterkeyhint="send"
          value={draft}
          mix={[
            ref((node, signal) => focusInPlace(node as HTMLElement, signal)),
            on('input', (e) => actions.type(e.currentTarget.value)),
            // The phone's Send key arrives as a line break, not always as a key press.
            on('beforeinput', (e) => {
              if (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph') return
              e.preventDefault()
              actions.send(e.currentTarget.value)
            }),
            on('keydown', (e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
              e.preventDefault()
              actions.send(e.currentTarget.value)
            }),
          ]}
        />
        <button type="submit" data-send data-theme={canSend ? 'light' : undefined} aria-label={t('Send')} disabled={!canSend}>
          <Icon name="send" />
        </button>
      </form>
    )
  }
}
