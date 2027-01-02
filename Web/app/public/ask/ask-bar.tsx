import { on, ref, type Handle } from 'remix/component'

import { focusInPlace } from '../viewer/keyboard.ts'
import type { Words } from '../words.ts'
import { AddedPhotos, AddPhoto } from './added-photos.tsx'
import type { AskState } from './asking.ts'
import { type MicActions, MicButton } from './mic-button.tsx'

export type AskBarActions = MicActions & { type(text: string): void; send(text: string): void; add(photos: File[]): void; remove(photo: string): void }

type Props = {
  state: AskState
  /** Nothing can be asked yet: a book is still being read. */
  waits: boolean
  draft: string
  /** The ids of the photos waiting for their question. */
  photos: string[]
  /** What's wrong with a photo. */
  problem: string
  level(): number
  t: Words
  actions: AskBarActions
}

/** The same at the bottom of every screen of a game: camera, text, and the button to talk. */
export function AskBar(handle: Handle<Props>) {
  return () => {
    const { state, waits, draft, photos, problem, level, t, actions } = handle.props
    const listening = state === 'listening' || state === 'tapped'
    return (
      <>
        {problem && (
          <p data-message role="alert">
            {problem}
          </p>
        )}
        <form
          data-ask-bar
          data-listening={listening ? '' : undefined}
          data-waits={waits ? '' : undefined}
          mix={on('submit', (e) => {
            e.preventDefault()
            actions.send(draft)
          })}
        >
          {photos.length > 0 && <AddedPhotos photos={photos} t={t} remove={actions.remove} />}
          {listening ? (
            <span data-let-go>{state === 'tapped' ? t('Tap to ask') : t('Let go to ask')}</span>
          ) : (
            <>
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
            </>
          )}
          <MicButton key="mic" state={state} disabled={waits} sends={!listening && !!draft.trim()} level={level} t={t} actions={actions} />
        </form>
      </>
    )
  }
}
