import { on, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'
import { MOST, photoSource } from './photo.ts'

export type PhotoActions = { add(photos: File[]): void; remove(photo: string): void }

/** The photos waiting in the bar for their question. */
export function AddedPhotos(handle: Handle<{ photos: string[]; t: Words; remove(photo: string): void }>) {
  return () => {
    const { photos, t, remove } = handle.props
    return (
      <span data-added-photos>
        {photos.map((p) => (
          <span key={p}>
            <img src={photoSource(p)} alt={t('Your photo')} />
            <button type="button" aria-label={t('Remove Photo')} mix={on('click', () => remove(p))}>
              <Icon name="close" />
            </button>
          </span>
        ))}
      </span>
    )
  }
}

/** A phone offers its camera or its photos. */
export function AddPhoto(handle: Handle<{ count: number; disabled: boolean; t: Words; add(photos: File[]): void }>) {
  return () => {
    const { count, disabled, t, add } = handle.props
    return (
      <>
        <button type="button" data-add-photo aria-label={t('Add a Photo')} disabled={disabled || count >= MOST} mix={on('click', (e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click())}>
          <Icon name="camera" />
        </button>
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          mix={on('change', (e) => {
            const files = [...(e.currentTarget.files ?? [])]
            // The same picture can be chosen again after it was removed.
            e.currentTarget.value = ''
            if (files.length) add(files)
          })}
        />
      </>
    )
  }
}
