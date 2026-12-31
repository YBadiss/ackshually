import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Answer } from '../src/answer/contract.ts'
import { check, type Expect } from '../src/evalChecks.ts'

const answer = (a: Partial<Answer> = {}): Answer => ({
  restated_question: 'How many points?',
  verdict: '26 points.',
  confidence: 'stated',
  steps: [
    { title: 'Lines', text: 'One line: 2.', evidence: [], points: 2 },
    { title: 'Columns', text: 'Two columns: 14.', evidence: [], points: 14 },
    { title: 'Colors', text: 'All 5 blue: 10.', evidence: [], points: 10 },
  ],
  branches: [],
  assumptions: ['The game is over.'],
  needs_web: false,
  ...a,
})
const wrong = (e: Expect, a: Answer | null = answer()): string[] => check(a, e).filter((c) => !c.ok).map((c) => c.name)

test('an answer that is right passes every check', () => {
  assert.deepEqual(wrong({ confidence: ['stated'], total: 26, steps: [3, 3], verdict: ['\\b26\\b'], says: ['columns'], never: ['purple'], assumes: ['over'] }), [])
})

test('no answer fails', () => {
  assert.deepEqual(wrong({ total: 26 }, null), ['an answer'])
})

test('a total has to be in the verdict and be the sum of the steps', () => {
  assert.deepEqual(wrong({ total: 26 }, answer({ verdict: '27 points.' })), ['says 26'])
  assert.deepEqual(wrong({ total: 26 }, answer({ steps: answer().steps.slice(1) })), ['its steps add up to 26'])
})

test('a verdict check does not accept a number that is only in a step', () => {
  assert.deepEqual(wrong({ says: ['\\b14\\b'] }), [])
  assert.equal(wrong({ verdict: ['\\b14\\b'] }).length, 1)
})
