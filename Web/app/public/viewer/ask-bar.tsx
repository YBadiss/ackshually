import { on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'
import { focusInPlace } from './keyboard.ts'
import { MOST, photoSource } from './photo.ts'

export type AskActions = { type(text: string): void; send(text: string): void; stop(): void; add(photos: File[]): void; remove(photo: string): void }

type Props = {
  draft: string
  /** The ids of the photos waiting for their question. */
  photos: string[]
  /** The question being read, before the first word of its answer. */
  waiting: string | null
  /** An answer is arriving: the field keeps its place but can't be used. */
  busy: boolean
  followUp: boolean
  error: string
  /** A past session can't be asked: what resumes it. */
  resume: { action: string; session: string } | null
  t: Words
  actions: AskActions
}

/** The ask field at the bottom of the screen: alone over the rulebook, or at the foot of the answer. */
export function AskBar(handle: Handle<Props>) {
  return () => {
    const { draft, photos, waiting, busy, followUp, error, resume, t, actions } = handle.props
    if (resume) {
      return (
        <form data-dock data-past method="post" action={resume.action} data-rmx-document>
          <input type="hidden" name="session" value={resume.session} />
          <span>{t('This one’s over. Resume it for a rematch.')}</span>
          <button class="button" name="do" value="resume">
            {t('Resume Session')}
          </button>
        </form>
      )
    }
    if (waiting !== null) {
      return (
        <div data-dock>
          <div data-ask-row role="status">
            <span data-waiting>
              {t('Checking the rulebook…')}
              <small>{waiting}</small>
            </span>
            <button type="button" data-stop mix={on('click', actions.stop)}>
              {t('Stop')}
            </button>
          </div>
        </div>
      )
    }
    const hint = busy ? t('Well, ackshually…') : followUp ? t('Yes, but what if…') : t('What are we arguing about?')
    return (
      <div data-dock>
        {error && (
          <p data-message role="alert">
            {error}
          </p>
        )}
        <form
          data-ask-row
          mix={on('submit', (e) => {
            e.preventDefault()
            actions.send(draft)
          })}
        >
          {photos.length > 0 && (
            <span data-added-photos>
              {photos.map((p) => (
                <span key={p}>
                  <img src={photoSource(p)} alt={t('Your photo')} />
                  <button type="button" aria-label={t('Remove Photo')} mix={on('click', () => actions.remove(p))}>
                    <Icon name="close" />
                  </button>
                </span>
              ))}
            </span>
          )}
          {/* A phone offers its camera or its photos. */}
          <button type="button" data-add-photo aria-label={t('Add a Photo')} disabled={busy || photos.length >= MOST} mix={on('click', (e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click())}>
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
              if (files.length) actions.add(files)
            })}
          />
          <textarea
            rows={1}
            maxLength={2000}
            aria-label={hint}
            placeholder={hint}
            enterkeyhint="send"
            disabled={busy}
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
          <button type="submit" data-send aria-label={t('Send')} disabled={busy || !draft.trim()}>
            <Icon name="send" />
          </button>
        </form>
      </div>
    )
  }
}
