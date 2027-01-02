import { on, type Handle } from 'remix/component'

import type { Words } from '../words.ts'
import { type AskContent, isReading } from './asking.ts'
import { Bubble, type BubbleActions } from './bubble.tsx'
import { Meeple } from './meeple.tsx'

type Props = {
  content: AskContent
  photos: string[]
  see: string
  meeple: string
  /** Questions to start with (Chess's). */
  toTry: string[]
  t: Words
  actions: BubbleActions & { send(question: string): void }
}

/** The Ask screen above its bar: the speech bubble, and the meeple in the room that's left. */
export function AskStage(handle: Handle<Props>) {
  return () => {
    const { content, photos, see, meeple, toTry, t, actions } = handle.props
    return (
      <main data-stage data-state={content.state}>
        <Bubble content={content} photos={photos} see={see} t={t} actions={actions} />
        <Meeple src={meeple} reads={isReading(content.state)} />
        {content.state === 'ready' && toTry.length > 0 && (
          <ul data-to-try>
            {toTry.map((question) => (
              <li key={question}>
                <button type="button" mix={on('click', () => actions.send(question))}>
                  {question}
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    )
  }
}
