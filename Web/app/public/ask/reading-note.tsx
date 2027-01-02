import type { Handle } from 'remix/component'

import { Meeple } from './meeple.tsx'

type Props = {
  meeple: string
  /** What the meeple says; another line every few seconds. */
  line: string
  hint: string
}

/** A new book being read, in Rules: what Talk says, small enough to sit on the ask bar. */
export function ReadingNote(handle: Handle<Props>) {
  return () => {
    const { meeple, line, hint } = handle.props
    return (
      <div data-reading-note>
        <Meeple src={meeple} reads />
        <div>
          <p data-line>{line}</p>
          <p>{hint}</p>
        </div>
      </div>
    )
  }
}
