import { on, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import type { Words } from '../words.ts'

/** A question of the session, as its list shows it. */
export type Asked = { id: string; question: string; verdict: string; rating: boolean | null }

export function QuestionList(handle: Handle<{ asked: Asked[]; current: string | null; t: Words; open(id: string): void }>) {
  return () => {
    const { asked, current, t, open } = handle.props
    if (!asked.length) return <p data-none>{t('Ask anything about the rules. Answers come with the passage that proves them.')}</p>
    return (
      <ul class="rows">
        {asked.map((a) => (
          <li key={a.id}>
            <button type="button" aria-current={a.id === current ? 'true' : undefined} mix={on('click', () => open(a.id))}>
              <strong>{a.verdict}</strong>
              <small>{a.question}</small>
              {a.rating !== null && <Icon name={a.rating ? 'up' : 'down'} />}
            </button>
          </li>
        ))}
      </ul>
    )
  }
}
