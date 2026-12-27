import assert from 'node:assert/strict'
import { test } from 'node:test'

import { claim, dragged, heightsFor, next, releaseVelocity, settle } from '../app/actions/public/sheet-heights.ts'

const h = { collapsed: 120, medium: 400, full: 760 }

test('heights fit the content, leave the page visible, and stay in order on every screen', () => {
  const content = { safeTop: 0, safeBottom: 20, header: 116, body: 190, dock: 70 }
  assert.deepEqual(heightsFor({ ...content, screen: 844 }), { collapsed: 136, medium: 376, full: 788 })
  assert.equal(heightsFor({ ...content, screen: 844, body: 900 }).medium, 844 * 0.64)
  for (const screen of [320, 480, 568, 667, 1180]) {
    const { collapsed, medium, full } = heightsFor({ ...content, screen })
    assert.ok(collapsed < medium && medium < full && full < screen, String(screen))
  }
})

test('a slow release goes to the nearest height', () => {
  assert.equal(settle(200, 0, h), 'collapsed')
  assert.equal(settle(300, 0.1, h), 'medium')
  assert.equal(settle(600, -0.1, h), 'full')
})

test('a flick goes to the next height that way, however short', () => {
  assert.equal(settle(410, 1, h), 'full')
  assert.equal(settle(390, -1, h), 'collapsed')
  assert.equal(settle(750, -1, h), 'medium')
  assert.equal(settle(130, 1, h), 'medium')
  assert.equal(settle(790, 2, h), 'full')
  assert.equal(settle(90, -2, h), 'collapsed')
})

test('the speed of a release, from as little as one move', () => {
  assert.equal(releaseVelocity([{ y: 500, t: 0 }, { y: 440, t: 60 }], 70), 1)
  assert.equal(releaseVelocity([{ y: 500, t: 0 }, { y: 440, t: 60 }], 300), 0) // rested before lifting
  assert.equal(releaseVelocity([{ y: 900, t: 0 }, { y: 500, t: 400 }, { y: 550, t: 500 }], 505), -0.5) // only the end counts
})

test('the sheet follows the finger and resists past its ends', () => {
  assert.equal(dragged(400, 50, h), 450)
  assert.ok(dragged(760, 100, h) < 780)
  assert.ok(dragged(120, -100, h) > 90)
})

test('who gets a drag', () => {
  const g = { dx: 0, dy: 0, onHeader: false, height: 'medium' as const, scrollTop: 0 }
  assert.equal(claim({ ...g, dy: 2 }), 'undecided')
  assert.equal(claim({ ...g, dx: 12, dy: 5 }), 'content') // a swipe of the cards
  assert.equal(claim({ ...g, dy: 12 }), 'sheet')
  assert.equal(claim({ ...g, height: 'full', dy: -12 }), 'content') // scrolls the text
  assert.equal(claim({ ...g, height: 'full', dy: 12 }), 'sheet') // from the top of the text
  assert.equal(claim({ ...g, height: 'full', dy: 12, scrollTop: 40 }), 'content')
  assert.equal(claim({ ...g, height: 'full', dy: 12, scrollTop: 40, onHeader: true }), 'sheet')
})

test('steps between heights stop at the ends', () => {
  assert.equal(next('medium', 1), 'full')
  assert.equal(next('full', 1), 'full')
  assert.equal(next('collapsed', -1), 'collapsed')
})
