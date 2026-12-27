import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Layers } from '../app/actions/public/layers.ts'

/** A browser's history: `go` lands later, with a popstate. */
function browser() {
  const entries: unknown[] = [null]
  let at = 0
  let layers: Layers
  const backs: number[] = []
  const pending: (() => void)[] = []
  const history = {
    get state() { return entries[at] },
    pushState(state: unknown) { entries.splice(++at, Infinity, state) },
    replaceState(state: unknown) { entries[at] = state },
    go(by = 0) { pending.push(() => { at += by; layers.popped() }) },
  }
  layers = new Layers(history, (l) => backs.push(l))
  return { layers, backs, get at() { return at }, land: () => pending.splice(0).forEach((f) => f()), back: () => { at--; layers.popped() } }
}

test('Back closes the full sheet, then the answer, then leaves the book', () => {
  const b = browser()
  b.layers.set(1)
  b.layers.set(2)
  b.back()
  b.back()
  assert.deepEqual(b.backs, [1, 0])
  assert.equal(b.at, 0) // the next Back is the browser's
})

test('closing on the page takes its entries back out, without reporting a Back', () => {
  const b = browser()
  b.layers.set(2)
  b.layers.set(0)
  b.land()
  assert.equal(b.at, 0)
  assert.deepEqual(b.backs, [])
})

test('opened again before the history has caught up', () => {
  const b = browser()
  b.layers.set(2)
  b.layers.set(1)
  b.layers.set(2)
  b.land()
  assert.equal(b.at, 2)
  b.back()
  assert.deepEqual(b.backs, [1])
})
