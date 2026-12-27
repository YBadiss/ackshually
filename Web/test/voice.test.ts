import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'

import { type Listener, Voice, joinResults } from '../app/actions/public/voice.ts'

mock.timers.enable({ apis: ['setTimeout'] })

let log: string[]
let heard: (text: string) => void
let ended: (error: string | null) => void
let voice: Voice
beforeEach(() => {
  log = []
  const listener: Listener = {
    start(h, e) { [heard, ended] = [h, e] },
    finish: async () => 'final words',
    abort: () => void log.push('abort'),
  }
  voice = new Voice(() => listener, { change() {}, dictated: (t) => log.push(`dictated ${t}`), send: (t) => log.push(`send ${t}`) })
})

test('hold, talk, release: sends the last words', async () => {
  voice.press()
  mock.timers.tick(300)
  assert.equal(voice.mode, 'holding')
  heard('final')
  assert.equal(voice.transcript, 'final')
  await voice.release()
  assert.deepEqual(log, ['send final words'])
  assert.equal(voice.mode, 'idle')
})

test('slide left cancels, sliding back changes your mind', async () => {
  voice.press()
  mock.timers.tick(300)
  voice.slide(-100, 390)
  assert.equal(voice.cancelArmed, true)
  voice.slide(-20, 390)
  assert.equal(voice.cancelArmed, false)
  voice.slide(-100, 390)
  await voice.release()
  assert.deepEqual(log, ['abort'])
})

test('a tap dictates until the next tap', async () => {
  voice.press()
  mock.timers.tick(100)
  await voice.release()
  assert.equal(voice.mode, 'dictating')
  heard('some words')
  voice.press()
  await voice.release()
  assert.equal(voice.mode, 'idle')
  assert.deepEqual(log, ['dictated some words', 'abort'])
})

test('a refused microphone says so', () => {
  voice.press()
  ended('The microphone is blocked.')
  assert.deepEqual([voice.mode, voice.error], ['idle', 'The microphone is blocked.'])
})

test('results are joined, without Android’s repeats', () => {
  const r = (...t: string[]) => t.map((transcript) => ({ transcript }))
  assert.equal(joinResults(r('can I', ' keep it')), 'can I keep it')
  assert.equal(joinResults(r('can', 'can I', 'can I keep it')), 'can I keep it')
  assert.equal(joinResults(r('')), '')
})
