import { on, ref, type Handle } from 'remix/component'

import { Icon } from '../../icon.tsx'
import type { Words } from '../../words.ts'
import { MOST, photoSource } from '../photo.ts'
import type { NightContent } from './game-night.ts'

export type NightActions = {
  press(): void
  release(): void
  cancelPress(): void
  sayAgain(): void
  showMe(): void
  retry(): void
  add(photos: File[]): void
  remove(photo: string): void
}

type Props = {
  content: NightContent
  title: string
  back: string
  logo: string
  /** Its colours are the page's. */
  cover: string
  /** The last question's photos, and the ones for the next. */
  asked: string[]
  photos: string[]
  /** How loud the voice is, theirs or its own: read at every frame. */
  level(): number
  t: Words
  actions: NightActions
}

/** S18 · Game Night: the phone in the middle of the table. What it heard, the big button, and the answer only heard. */
export function NightScreen(handle: Handle<Props>) {
  return () => {
    const { content, title, back, logo, cover, asked, photos, t, actions } = handle.props
    const { state, headline, note, retry } = content
    const listening = state === 'listening' || state === 'tapped'
    const taken = listening || state === 'checking'
    const hint = {
      ready: t('Hold to ask'),
      listening: t('Let go when you’re done'),
      tapped: t('Tap when you’re done'),
      checking: t('Checking the rulebook…'),
      speaking: t('Tap to hush me'),
      answered: t('Hold to ask the next one'),
      failed: t('Hold to ask'),
    }[state]
    const label = listening ? t('Done, ask it') : state === 'checking' ? t('Cancel') : state === 'speaking' ? t('Stop talking') : t('Ask out loud')
    return (
      <section data-night data-state={state} aria-label={t('Game Night')} style={{ '--cover': `url("${cover}")` }}>
        <header>
          <a href={back} data-rmx-document>
            <Icon name="back" />
            <span>{title}</span>
          </a>
          <button type="button" data-rulebook mix={on('click', actions.showMe)}>
            <Icon name="book" />
            {t('Rulebook')}
          </button>
        </header>
        <div data-night-words>
          {asked.length > 0 && !listening && (
            <div data-night-asked>
              {asked.map((p) => (
                <img key={p} src={photoSource(p)} alt={t('Your photo')} />
              ))}
            </div>
          )}
          <div role="status">
            <h1>{headline}</h1>
            {note && <p>{note}</p>}
          </div>
        </div>
        <div data-night-talk>
          <button
            type="button"
            data-talk
            aria-label={label}
            mix={[
              ref((node, signal) => {
                const beat = () => {
                  if (signal.aborted) return
                  ;(node as HTMLElement).style.setProperty('--level', handle.props.level().toFixed(2))
                  requestAnimationFrame(beat)
                }
                beat()
              }),
              on('pointerdown', (e) => {
                if (e.button !== 0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                handle.props.actions.press()
              }),
              on('pointerup', () => handle.props.actions.release()),
              on('pointercancel', () => handle.props.actions.cancelPress()),
              // A long press isn't for a menu here.
              on('contextmenu', (e) => e.preventDefault()),
              // A keyboard or a screen reader: one click starts, another one asks.
              on('click', (e) => {
                if (e.detail !== 0) return
                handle.props.actions.press()
                handle.props.actions.release()
              }),
            ]}
          >
            <Icon name={listening ? 'wave' : 'mic'} />
            <img src={logo} alt="" />
          </button>
          <p aria-hidden="true">
            {hint}
            {!taken && state !== 'speaking' && <kbd>{t('space')}</kbd>}
          </p>
        </div>
        <div data-night-more>
          {(state === 'speaking' || state === 'answered') && (
            <div>
              <button type="button" data-say-again mix={on('click', actions.sayAgain)}>
                <Icon name="again" />
                {t('Say It Again')}
              </button>
              <button type="button" data-show-me mix={on('click', actions.showMe)}>
                <Icon name="book" />
                {t('Show Me')}
              </button>
            </div>
          )}
          {retry && (
            <div>
              <button type="button" data-retry mix={on('click', actions.retry)}>
                <Icon name="again" />
                {t('Try Again')}
              </button>
            </div>
          )}
          {/* While they talk or wait, changing something would cut in. */}
          {(!taken || photos.length > 0) && (
            <div data-night-photos inert={taken}>
              {photos.map((p) => (
                <span key={p}>
                  <img src={photoSource(p)} alt={t('Your photo')} />
                  <button type="button" aria-label={t('Remove Photo')} mix={on('click', () => actions.remove(p))}>
                    <Icon name="close" />
                  </button>
                </span>
              ))}
              {photos.length < MOST && (
                <button type="button" data-night-add aria-label={t('Add a Photo')} mix={on('click', (e) => (e.currentTarget.nextElementSibling as HTMLInputElement).click())}>
                  <Icon name="camera" />
                </button>
              )}
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                mix={on('change', (e) => {
                  const files = [...(e.currentTarget.files ?? [])]
                  e.currentTarget.value = ''
                  if (files.length) actions.add(files)
                })}
              />
            </div>
          )}
        </div>
      </section>
    )
  }
}
