import { on, ref, type Handle } from 'remix/component'

import { type Answer, type Step, cards, isBusy, proofLine } from './answer-state.ts'
import type { Height } from './sheet-heights.ts'

export type AnswerActions = {
  step(index: number): void
  more(index: number): void
  branch(index: number | null): void
  height(by: 1 | -1 | 'tap'): void
  stop(): void
  close(): void
  shelf(node: HTMLElement, signal: AbortSignal): void
}

type Props = { answer: Answer | null; branch: number | null; card: number; height: Height; column: boolean; actions: AnswerActions }

const HEIGHT_NAMES: Record<Height, string> = { collapsed: 'small', medium: 'half', full: 'full' }

/**
 * The answer: a header that never changes height while the answer arrives, then the cards (or, at full height, the
 * same steps as a list), then the other cases. `sheet.ts` moves it; it's always in the page so it can slide in.
 */
export function AnswerSheet(handle: Handle<Props>) {
  return () => {
    const { answer, branch, card, height, column, actions } = handle.props
    if (!answer) {
      return (
        <section data-sheet data-height={height} inert aria-label="Answer">
          <div data-header />
          <div data-scroll>
            <div data-body />
          </div>
        </section>
      )
    }
    const steps = cards(answer, branch)
    const busy = isBusy(answer)
    const list = height === 'full' && !column
    const verdict = branch === null ? answer.verdict : answer.branches[branch]!.verdict
    const line = branch === null ? answer.restated || answer.question : `If: ${answer.branches[branch]!.condition}`
    return (
      <section data-sheet data-height={height} aria-label="Answer" aria-busy={busy}>
        <div data-header>
          <button
            type="button"
            data-handle
            aria-label={`Answer height: ${HEIGHT_NAMES[height]}`}
            aria-expanded={height === 'full'}
            mix={[
              on('click', () => actions.height('tap')),
              on('keydown', (e) => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                e.preventDefault()
                actions.height(e.key === 'ArrowUp' ? 1 : -1)
              }),
            ]}
          />
          <div data-header-row>
            <div data-header-text>
              <p data-question>{line}</p>
              <h2 data-verdict data-empty={verdict ? undefined : ''}>
                {verdict}
              </h2>
              <p data-proof>{answer.phase === 'stopped' ? 'Stopped before the end' : proofLine(answer, steps)}</p>
            </div>
            {busy ? (
              <button type="button" data-stop mix={on('click', actions.stop)}>
                Stop
              </button>
            ) : (
              <button type="button" data-close aria-label="Close the answer" mix={on('click', actions.close)}>
                ✕
              </button>
            )}
          </div>
        </div>
        <div data-scroll inert={height === 'collapsed' && !column}>
          <div data-body>
            <div data-shelf role="group" aria-label="Steps" hidden={list} mix={ref((node, signal) => actions.shelf(node as HTMLElement, signal))}>
              {steps.map((s, i) => (
                <Card key={i} step={s} index={i} count={steps.length} current={i === card} actions={actions} />
              ))}
            </div>
            {!list && (
              <p data-dots aria-hidden="true">
                {steps.length > 1 ? steps.map((_, i) => (i === card ? '●' : '○')).join(' ') : ''}
              </p>
            )}
            {list && (
              <ol data-list>
                {steps.map((s, i) => (
                  <li key={i} data-row={i}>
                    <button type="button" aria-current={i === card ? 'step' : undefined} mix={on('click', () => actions.step(i))}>
                      <strong>{caption(s)}</strong>
                      <span>{s.text}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {!busy && (branch !== null || answer.branches.length > 0) && (
              <div data-branches>
                {branch !== null && (
                  <button type="button" mix={on('click', () => actions.branch(null))}>
                    ‹ Main answer
                  </button>
                )}
                {answer.branches.map((b, i) =>
                  i === branch ? null : (
                    <button key={i} type="button" mix={on('click', () => actions.branch(i))}>
                      <span>If: {b.condition}</span>
                      <strong>{b.verdict} ›</strong>
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    )
  }
}

function Card(handle: Handle<{ step: Step; index: number; count: number; current: boolean; actions: AnswerActions }>) {
  return () => {
    const { step, index, count, current, actions } = handle.props
    if (!step.ready) {
      return (
        <article data-card data-loading aria-label="Next step loading">
          <h3>…</h3>
        </article>
      )
    }
    return (
      <div
        data-card
        role="group"
        aria-roledescription="step"
        aria-label={`Step ${index + 1} of ${count}`}
        aria-current={current ? 'step' : undefined}
        mix={on('click', () => {
          if (!current) actions.step(index)
        })}
      >
        <h3>{caption(step)}</h3>
        <p>{step.text}</p>
        <button type="button" data-more tabIndex={current ? 0 : -1} mix={on('click', () => {
            if (current) actions.more(index)
          })}>
          More
        </button>
      </div>
    )
  }
}

const caption = (s: Step): string => [s.title, ...new Set(s.quotes.map((q) => `p.${q.page}`))].join(' · ')
