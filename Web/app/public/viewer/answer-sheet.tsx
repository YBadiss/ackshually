import { on, ref, type Handle } from 'remix/component'

import { Icon } from '../icon.tsx'
import { Meeple } from '../ask/meeple.tsx'
import type { Words } from '../words.ts'
import { photoSource } from '../ask/photo.ts'
import { type Answer, type Step, cards, isBusy, proofLine } from './answer-state.ts'
import type { Height } from './sheet-heights.ts'

export type AnswerActions = {
  step(index: number): void
  more(index: number): void
  branch(index: number | null): void
  height(by: 1 | -1 | 'tap'): void
  stop(): void
  retry(): void
  close(): void
  photos(): void
  shelf(node: HTMLElement, signal: AbortSignal): void
}

/** More steps than this (setting up a game) are counted instead. */
const MOST_DOTS = 12

/** What the sheet says when it has no answer to show: one is on its way (`checks`), couldn't be had, or nothing was asked. */
export type Turn = { question: string; photos: string[]; text: string; hint: string; checks: boolean; reads: boolean; retry: boolean }

/** A step that isn't here yet. */
const COMING: Step = { title: '', text: '', quotes: [], ready: false }

type Props = {
  turn: Turn | null
  answer: Answer | null
  branch: number | null
  card: number
  height: Height
  column: boolean
  label: (page: number) => string
  meeple: string
  /** The game's settings, where books are added. */
  settings: string
  t: Words
  actions: AnswerActions
}

/**
 * The answer: a header that never changes height while the answer arrives, then the steps as cards (as a list at full
 * height and beside the rulebook), then the other cases. Asked again, it stays where it is and only its words change (`turn`).
 * `sheet.ts` moves it; it's always in the page so it can slide in.
 */
export function AnswerSheet(handle: Handle<Props>) {
  return () => {
    const { turn, answer, branch, card, height, column, label, meeple, settings, t, actions } = handle.props
    if (!answer && !turn) {
      return (
        <section data-sheet data-height={height} inert aria-label={t('Answer')}>
          <div data-header />
          <div data-scroll>
            <div data-body />
          </div>
        </section>
      )
    }
    const steps = turn ? (turn.checks ? [COMING] : []) : cards(answer!, branch)
    const busy = turn ? turn.checks : isBusy(answer!)
    const photos = turn?.photos ?? answer!.photos
    const list = height === 'full' || column
    const other = turn || branch === null ? null : answer!.branches[branch]!
    const verdict = turn?.text ?? (other ?? answer!).verdict
    const line = turn?.question ?? (other ? t('If: %@', other.condition) : answer!.restated || answer!.question)
    const caption = (s: Step, i: number) => ({ title: `${i + 1} · ${s.title || t('Step %@', i + 1)}`, pages: [...new Set(s.quotes.map((q) => label(q.page)))].join(' · ') })
    const heights: Record<Height, string> = { collapsed: t('small'), medium: t('half'), full: t('full') }
    return (
      <section data-sheet data-height={height} data-turn={turn ? (turn.checks ? 'checking' : 'said') : undefined} aria-label={t('Answer')} aria-busy={busy}>
        <div data-header>
          <button
            type="button"
            data-handle
            aria-label={t('Answer height: %@', heights[height])}
            aria-expanded={height === 'full'}
            mix={[
              on('click', () => actions.height('tap')),
              on('keydown', (e) => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                e.preventDefault()
                e.stopPropagation()
                actions.height(e.key === 'ArrowUp' ? 1 : -1)
              }),
            ]}
          />
          <div data-header-row>
            <Meeple src={meeple} reads={!!turn?.reads} />
            <div data-header-text>
              <p data-question>{line}</p>
              <h2 data-verdict data-empty={verdict ? undefined : ''}>
                {verdict}
              </h2>
              {turn ? (
                <p key="hint" data-proof="">
                  <span>{turn.hint}</span>
                </p>
              ) : (
                <p key="proof" data-proof={answer!.confidence ?? ''}>
                  {answer!.confidence && answer!.confidence !== 'needs_more' && answer!.phase !== 'stopped' && <Icon name={answer!.confidence === 'not_covered' ? 'search' : 'seal'} />}
                  <span>{answer!.phase === 'stopped' ? t('Stopped early') : proofLine(answer!, steps, label, t)}</span>
                </p>
              )}
            </div>
            {busy ? (
              <button type="button" data-stop mix={on('click', actions.stop)}>
                {t('Stop')}
              </button>
            ) : (
              (!turn || turn.retry) && (
                <button type="button" data-close aria-label={t('Hide Answer')} mix={on('click', actions.close)}>
                  <Icon name="close" />
                </button>
              )
            )}
          </div>
        </div>
        <div data-scroll inert={height === 'collapsed' && !column}>
          <div data-body>
            <div data-shelf role="group" aria-label={t('Steps')} hidden={list} mix={ref((node, signal) => actions.shelf(node as HTMLElement, signal))}>
              {steps.map((s, i) => (
                <Card key={i} step={s} caption={caption(s, i)} index={i} count={steps.length} current={i === card} t={t} actions={actions} />
              ))}
            </div>
            {list && (
              <ol data-list>
                {steps.map((s, i) => (
                  <li key={i} data-row={i}>
                    {s.ready ? (
                      <button type="button" aria-current={i === card ? 'step' : undefined} mix={on('click', () => actions.step(i))}>
                        <Caption {...caption(s, i)} />
                        <span>{s.text}</span>
                      </button>
                    ) : (
                      <div data-ghost aria-label={t('Next step loading')} />
                    )}
                  </li>
                ))}
              </ol>
            )}
            <div data-foot>
              {photos.length > 0 && (
                <button type="button" data-photo aria-label={photos.length > 1 ? t('Your %@ photos', photos.length) : t('Your photo')} mix={on('click', actions.photos)}>
                  <img src={photoSource(photos[0]!)} alt="" />
                  {photos.length > 1 && <small>{photos.length}</small>}
                </button>
              )}
              <span data-dots aria-hidden="true">
                {!list && steps.length > 1 && (steps.length > MOST_DOTS ? `${card + 1} / ${steps.length}` : steps.map((_, i) => <i key={i} data-on={i === card ? '' : undefined} />))}
              </span>
            </div>
            {turn?.retry && (
              <button type="button" data-retry class="button" mix={on('click', actions.retry)}>
                {t('Try Again')}
              </button>
            )}
            {answer && !busy && (branch !== null || answer.branches.length > 0) && (
              <div data-branches>
                {branch !== null && (
                  <button type="button" mix={on('click', () => actions.branch(null))}>
                    <Icon name="back" />
                    <strong>{t('Main Answer')}</strong>
                  </button>
                )}
                {answer.branches.map((b, i) =>
                  i === branch ? null : (
                    <button key={i} type="button" mix={on('click', () => actions.branch(i))}>
                      <span>
                        <small>{t('If: %@', b.condition)}</small>
                        <strong>{b.verdict}</strong>
                      </span>
                      <Icon name="next" />
                    </button>
                  ),
                )}
              </div>
            )}
            {answer && !busy && branch === null && answer.confidence === 'not_covered' && (
              <p data-missing>
                {t('Missing a book? An FAQ or an expansion may settle it.')}{' '}
                <a href={settings} data-rmx-document>
                  {t('Add a book')}
                </a>
              </p>
            )}
            {answer && list && !busy && branch === null && answer.assumptions.length > 0 && (
              <div data-assumes>
                <h3>{t('Assumes')}</h3>
                {answer.assumptions.map((a, i) => (
                  <p key={i}>{a}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    )
  }
}

type CaptionProps = { title: string; pages: string }

function Caption(handle: Handle<CaptionProps>) {
  return () => (
    <span data-caption>
      <strong>{handle.props.title}</strong>
      <span>{handle.props.pages}</span>
    </span>
  )
}

function Card(handle: Handle<{ step: Step; caption: CaptionProps; index: number; count: number; current: boolean; t: Words; actions: AnswerActions }>) {
  return () => {
    const { step, caption, index, count, current, t, actions } = handle.props
    if (!step.ready) return <article data-card data-loading aria-label={t('Next step loading')} />
    return (
      <div
        data-card
        role="group"
        aria-label={t('Step %@ of %@', index + 1, count)}
        aria-current={current ? 'step' : undefined}
        mix={on('click', () => {
          if (!current) actions.step(index)
        })}
      >
        <Caption {...caption} />
        <p>{step.text}</p>
        <button
          type="button"
          data-more
          tabIndex={current ? 0 : -1}
          mix={on('click', () => {
            if (current) actions.more(index)
          })}
        >
          {t('More')}
        </button>
      </div>
    )
  }
}
