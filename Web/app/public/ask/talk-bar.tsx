import type { Handle } from 'remix/component'

import type { Words } from '../words.ts'
import { AddedPhotos, AddPhoto, type PhotoActions } from './added-photos.tsx'
import type { AskState } from './asking.ts'
import { type MicActions, MicButton } from './mic-button.tsx'

type Props = {
  state: AskState
  /** Nothing can be asked yet: a book is still being read. */
  waits: boolean
  /** The ids of the photos waiting for their question. */
  photos: string[]
  level(): number
  t: Words
  actions: MicActions & PhotoActions
}

/** Under the meeple: the microphone in the middle, and a small camera beside it. */
export function TalkBar(handle: Handle<Props>) {
  return () => {
    const { state, waits, photos, level, t, actions } = handle.props
    return (
      <div data-talk-bar data-waits={waits ? '' : undefined}>
        {photos.length > 0 && <AddedPhotos photos={photos} t={t} remove={actions.remove} />}
        <AddPhoto count={photos.length} disabled={waits} t={t} add={actions.add} />
        <MicButton state={state} disabled={waits} level={level} t={t} actions={actions} />
      </div>
    )
  }
}
