import { on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'
import type { AskState } from './asking.ts'

export type MicActions = { press(): void; release(): void; cancelPress(): void }

/** The big red button: hold it to talk, or tap. */
export function MicButton(handle: Handle<{ state: AskState; disabled: boolean; level(): number; t: Words; actions: MicActions }>) {
  return () => {
    const { state, disabled, t } = handle.props
    const listening = state === 'listening' || state === 'tapped'
    const label = listening ? t('Done, ask it') : state === 'checking' ? t('Cancel') : state === 'speaking' ? t('Stop talking') : t('Ask out loud')
    return (
      <button
        type="button"
        data-mic
        disabled={disabled}
        data-theme="light"
        aria-label={label}
        mix={[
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
        {listening && <Ring level={() => handle.props.level()} />}
        <Icon name="mic" />
      </button>
    )
  }
}

/** Grows with their voice. */
function Ring(handle: Handle<{ level(): number }>) {
  return () => (
    <i
      data-ring
      mix={ref((node, signal) => {
        const beat = () => {
          if (signal.aborted) return
          ;(node as HTMLElement).style.setProperty('--level', handle.props.level().toFixed(2))
          requestAnimationFrame(beat)
        }
        beat()
      })}
    />
  )
}
