import { on, type Handle } from 'remix/component'

import { photoSource } from '../ask/photo.ts'
import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'

/** The question's photos, whole. */
export function PhotoDialog(handle: Handle<{ photos: string[]; t: Words }>) {
  return () => {
    const { photos, t } = handle.props
    return (
      <dialog data-photo-dialog closedby="any" aria-label={t('Your photo')}>
        <div>
          {photos.map((p) => (
            <img key={p} src={photoSource(p)} alt={t('Your photo')} />
          ))}
        </div>
        <button type="button" aria-label={t('Close')} mix={on('click', (e) => e.currentTarget.closest('dialog')!.close())}>
          <Icon name="close" />
        </button>
      </dialog>
    )
  }
}
