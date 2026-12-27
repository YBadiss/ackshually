import { on, ref, type Handle } from 'remix/component'

import { focusInPlace } from './keyboard.ts'
import type { Voice } from './voice.ts'

export type AskActions = { type(text: string): void; send(text: string): void; stop(): void; try(question: string): void }

type Props = {
  draft: string
  /** The question being read, before the first word of its answer. */
  waiting: string | null
  /** An answer is arriving: the field keeps its place but can't be used. */
  busy: boolean
  followUp: boolean
  suggestion: string | null
  error: string
  voice: Voice | null
  actions: AskActions
}

/** The ask field at the bottom of the screen: alone over the rulebook, or at the foot of the answer. */
export function AskBar(handle: Handle<Props>) {
  let startX = 0
  return () => {
    const { draft, waiting, busy, followUp, suggestion, error, voice, actions } = handle.props
    const mode = voice?.mode ?? 'idle'
    const talking = mode === 'holding' || mode === 'finishing'
    const message = error || voice?.error
    if (waiting !== null) {
      return (
        <div data-dock>
          <div data-ask-row role="status">
            <span data-waiting>
              Reading the rulebook…<small>{waiting}</small>
            </span>
            <button type="button" data-stop mix={on('click', actions.stop)}>
              Stop
            </button>
          </div>
        </div>
      )
    }
    return (
      <div data-dock>
        {suggestion && !draft && mode === 'idle' && (
          <button type="button" data-suggestion mix={on('click', () => actions.try(suggestion))}>
            {suggestion}
          </button>
        )}
        {message && (
          <p data-message role="alert">
            {message} {message.includes('https://') && <a href={`https://${location.host}${location.pathname}`}>Open it</a>}
          </p>
        )}
        {talking && (
          <p data-transcript aria-live="polite">
            {voice!.transcript || 'Listening…'}
          </p>
        )}
        <form
          data-ask-row
          data-mode={mode}
          mix={on('submit', (e) => {
            e.preventDefault()
            actions.send(draft)
          })}
        >
          {/* Stays in the page while talking, so nothing moves under the finger. */}
          <textarea
            rows={1}
            aria-label={followUp ? 'Ask a follow-up' : 'Ask about the rules'}
            placeholder={busy ? 'Answer arriving…' : followUp ? 'Ask a follow-up' : 'Ask about the rules'}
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
          {talking && (
            <span data-hint data-armed={voice!.cancelArmed ? '' : undefined}>
              {voice!.cancelArmed ? 'Release to cancel' : '‹ Slide left to cancel'}
            </span>
          )}
          {draft.trim() && mode === 'idle' ? (
            <button type="submit" data-send aria-label="Send">
              ↑
            </button>
          ) : (
            <button
              type="button"
              data-mic
              aria-label={mode === 'dictating' ? 'Stop dictation' : 'Microphone: hold to talk, tap to dictate'}
              disabled={busy}
              mix={[
                on('touchstart', (e) => e.preventDefault()),
                on('mousedown', (e) => e.preventDefault()),
                on('contextmenu', (e) => e.preventDefault()),
                on('pointerdown', (e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  startX = e.clientX
                  voice?.press()
                }),
                on('pointermove', (e) => voice?.slide(e.clientX - startX, innerWidth)),
                // A finger's release is taken from touchend: Safari counts that one as something the reader did.
                on('touchend', () => void voice?.release()),
                on('pointerup', (e) => {
                  if (e.pointerType !== 'touch') void voice?.release()
                }),
                on('pointercancel', () => voice?.cancel()),
                on('click', (e) => {
                  if (e.detail === 0) void voice?.toggle()
                }),
              ]}
            >
              {mode === 'dictating' ? '■' : '🎙'}
            </button>
          )}
        </form>
      </div>
    )
  }
}
