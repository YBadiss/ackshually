import assert from 'node:assert/strict'
import { it } from 'node:test'
import { secondsLeft, Turns } from '../src/reading.ts'

const none = { state: 'none' as const, pages: 0, done: 0 }

it('says about how long is left: the longer of the index and the scanned pages, never nothing', () => {
  assert.equal(secondsLeft({ pages: 24, indexed: false, since: 0, ocr: none }), 15)
  assert.equal(secondsLeft({ pages: 283, indexed: false, since: 0, ocr: none }), 45)
  assert.equal(secondsLeft({ pages: 283, indexed: false, since: 20, ocr: none }), 25)
  assert.equal(secondsLeft({ pages: 24, indexed: false, since: 300, ocr: none }), 5, 'late')
  assert.equal(secondsLeft({ pages: 283, indexed: true, since: 40, ocr: { state: 'reading', pages: 100, done: 10 } }), 360, 'at the pace so far')
})

it('lets a few through at a time, in order', async () => {
  const turns = new Turns(2)
  const log: string[] = []
  const go: (() => void)[] = []
  const work = (name: string) => turns.take(async () => (log.push(name), new Promise<void>((r) => go.push(r))))
  const all = [work('a'), work('b'), work('c'), turns.take(async () => (log.push('fails'), Promise.reject(new Error('no')))).catch(() => {}), work('d')]
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(log, ['a', 'b'])
  go[0]!()
  await new Promise((r) => setTimeout(r, 5))
  assert.deepEqual(log, ['a', 'b', 'c'])
  for (let i = 1; i < 4; i++) {
    go[i]?.()
    await new Promise((r) => setTimeout(r, 5))
  }
  go[3]?.()
  await Promise.all(all)
  assert.deepEqual(log, ['a', 'b', 'c', 'fails', 'd'])
})
