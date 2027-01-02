import assert from 'node:assert/strict'
import { it } from 'node:test'

import { ruleLink } from '../app/public/ask/rule-link.ts'
import { type Answer, newAnswer, type Step } from '../app/public/viewer/answer-state.ts'
import { words } from '../app/public/words.ts'

const books = [{ sizes: Array(8).fill({ w: 1, h: 1 }) }, { sizes: Array(4).fill({ w: 1, h: 1 }) }]
const step = (page?: number, more: Partial<Step> = {}): Step => ({ title: 'T', text: 'Text', quotes: page ? [{ page, rects: [], note: null }] : [], ready: true, ...more })
const link = (steps: Step[], more: Partial<Answer> = {}, t = words('en')) => ruleLink({ ...newAnswer('Q?'), phase: 'done', confidence: 'stated', steps, ...more }, books, t)

it('says what is behind the short answer', () => {
  assert.equal(link([step(5)]), 'See the Rule · p. 5')
  assert.equal(link([step(10)]), 'See the Rule · p. 2', 'the page of its own book')
  assert.equal(link([step()]), 'See the Rule')
  assert.equal(link(Array(4).fill(step(5))), 'See the Rule · p. 5')
  assert.equal(link(Array(5).fill(step(5))), 'See the Steps')
  assert.equal(link([step(5), step(6, { counted: true })]), 'See the Count')
  assert.equal(link([step(5)], {}, words('fr')), 'Voir la règle · p.\u00a05')
})

it('waits for the first step, and has nothing to show when the answer asks for something', () => {
  assert.equal(link([], { phase: 'streaming' }), '')
  assert.equal(link([step(5, { ready: false })], { phase: 'streaming' }), '')
  assert.equal(link([step(5)], { phase: 'streaming' }), 'See the Rule · p. 5')
  assert.equal(link([], { confidence: 'needs_more' }), '')
})
