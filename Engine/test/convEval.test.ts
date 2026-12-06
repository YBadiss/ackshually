import assert from 'node:assert/strict'
import { test } from 'node:test'
import { conversations, keptHistory } from '../src/convEval.ts'

const q = (id: string, follows?: string) => ({ id, question: id, expected_verdict: '', follows })

test('conversations: chains of follows, in file order', () => {
  const g = { id: 'g', name: 'G', books: [], questions: [q('a1'), q('b1'), q('a2', 'a1'), q('b2', 'b1'), q('a3', 'a2')] }
  const cs = conversations({ games: [g] })
  assert.deepEqual(cs.map((c) => c.turns.map((t) => t.id)), [['a1', 'a2', 'a3'], ['b1', 'b2']])
})

test('conversations: a turn that follows a later or missing one is an error', () => {
  const g = { id: 'g', name: 'G', books: [], questions: [q('a2', 'a1'), q('a1')] }
  assert.throws(() => conversations({ games: [g] }))
})

test('keptHistory: as the server keeps it (10, then 6–10 moving by 5)', () => {
  const t = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
  assert.equal(keptHistory(t(10)).length, 10)
  assert.deepEqual(keptHistory(t(11)), t(11).slice(5))
  assert.deepEqual(keptHistory(t(15)), t(15).slice(5))
  assert.deepEqual(keptHistory(t(16)), t(16).slice(10))
})
