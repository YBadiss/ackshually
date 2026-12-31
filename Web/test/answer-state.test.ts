import assert from 'node:assert/strict'
import { test } from 'node:test'

import { words } from '../app/public/words.ts'
import { type StreamEvent, apply, cards, newAnswer, proofLine, stop } from '../app/public/viewer/answer-state.ts'

const rect = { x: 0.1, y: 0.2, w: 0.5, h: 0.02 }
const evidence = (page: number) => ({ page, quote: 'words', box: null })
const match = (page: number, layout: 'continuous' | 'partial' = 'continuous') => ({
  kind: 'matched' as const,
  match: { page, errorRate: 0, rects: [rect], matchedText: 'words', geometryScore: null, layout, coverage: 1, fragments: [], layoutScore: null },
})
const quoteAt = (step: number, index: number, page: number): StreamEvent => ({ type: 'highlight', target: { kind: 'step', step, index }, evidence: evidence(page), outcome: match(page) })
const stepDone = (index: number, pages: number[]): StreamEvent => ({ type: 'step', index, step: { title: `T${index}`, text: 'Text', evidence: pages.map(evidence) } })
const play = (events: StreamEvent[]) => events.reduce(apply, newAnswer('Q?'))

const opening: StreamEvent[] = [{ type: 'first_token' }, { type: 'restated_question', text: 'R' }, { type: 'verdict', text: 'V' }, { type: 'confidence', confidence: 'stated' }]

test('a step fills in where its placeholder was', () => {
  let a = play(opening)
  assert.deepEqual(cards(a, null).map((s) => s.ready), [false])
  a = apply(a, quoteAt(0, 0, 4)) // the rulebook can already go there
  assert.deepEqual(cards(a, null).map((s) => [s.ready, s.quotes[0]?.page]), [[false, 4]])
  a = apply(a, stepDone(0, [4]))
  assert.deepEqual(cards(a, null).map((s) => s.ready), [true, false])
  a = apply(a, { type: 'completed' })
  assert.deepEqual(cards(a, null).map((s) => s.title), ['T0'])
})

test('a step keeps its two quotes in order, and the proof line lists each page once', () => {
  const a = play([...opening, quoteAt(0, 0, 4), quoteAt(0, 1, 6), stepDone(0, [4, 6]), quoteAt(1, 0, 4), stepDone(1, [4])])
  assert.deepEqual(a.steps[0]!.quotes.map((q) => q.page), [4, 6])
  assert.equal(proofLine(a, a.steps, (p) => `p.${p}`, words('en')), 'It’s in the rules · p.4 · p.6')
})

test('needing more is one sentence, with no card to wait for', () => {
  const a = play([...opening.slice(0, 3), { type: 'confidence', confidence: 'needs_more' }])
  assert.deepEqual(cards(a, null), [])
  assert.equal(proofLine(a, [], String, words('en')), '')
})

test('counted points show after what scores', () => {
  const a = play([...opening, { type: 'step', index: 0, step: { title: 'Trees', text: 'Text', points: 18, evidence: [] } }])
  assert.equal(a.steps[0]!.title, 'Trees: 18')
})

test('a branch has its own cards', () => {
  const branch = { condition: 'C', verdict: 'Yes', steps: [{ title: 'B', text: 'Text', evidence: [evidence(3)] }] }
  const a = play([
    ...opening, quoteAt(0, 0, 4), stepDone(0, [4]), { type: 'branch', branch },
    { type: 'highlight', target: { kind: 'branch', branch: 0, step: 0, index: 0 }, evidence: evidence(3), outcome: match(3) }, { type: 'completed' },
  ])
  assert.deepEqual(cards(a, 0).map((s) => [s.title, s.quotes[0]?.page]), [['B', 3]])
  assert.deepEqual(cards(a, null).map((s) => s.title), ['T0'])
})

test('a missing or partial highlight is said, never silent', () => {
  const missing = play([{ type: 'highlight', target: { kind: 'step', step: 0, index: 0 }, evidence: evidence(2), outcome: { kind: 'not_matched', bestErrorRate: null, reason: '' } }])
  assert.deepEqual(missing.steps[0]!.quotes[0], { page: 2, rects: [], note: 'missing' })
  const partial = play([{ type: 'highlight', target: { kind: 'step', step: 0, index: 0 }, evidence: evidence(2), outcome: match(2, 'partial') }])
  assert.equal(partial.steps[0]!.quotes[0]!.note, 'partial')
})

test('Stop keeps the finished steps, or nothing when there are none', () => {
  assert.equal(stop(play([...opening, quoteAt(0, 0, 4)])), null)
  const a = stop(play([...opening, quoteAt(0, 0, 4), stepDone(0, [4]), quoteAt(1, 0, 5)]))!
  assert.equal(a.phase, 'stopped')
  assert.deepEqual(cards(a, null).map((s) => s.title), ['T0'])
})
