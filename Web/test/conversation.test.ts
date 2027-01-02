import assert from 'node:assert/strict'
import { it } from 'node:test'

import { Conversation } from '../app/public/ask/conversation.ts'
import type { Photo } from '../app/public/ask/photo.ts'
import { type AskEvent, type Question, Refused, type Shown } from '../app/public/ask/server.ts'
import { newAnswer } from '../app/public/viewer/answer-state.ts'
import { words } from '../app/public/words.ts'

const BOOKS = [{ id: 'a', title: 'Core', sizes: [{ w: 1, h: 1 }], pdf: '', pictures: '' }]
const WHOLE: AskEvent[] = [
  { type: 'books', books: BOOKS },
  { type: 'first_token' },
  { type: 'verdict', text: 'No.' },
  { type: 'step', index: 0, step: { title: 'T', text: 'Text', evidence: [] } },
  { type: 'completed' },
]
const before: Shown = { id: 'before', answer: { ...newAnswer('Before?'), phase: 'done', verdict: 'Yes.' }, books: BOOKS, rating: null }

/** A conversation whose answers stop where `script` does: `hold` waits there, an error is thrown. */
function talk(shown: Shown | null, script: (AskEvent | 'hold' | Error)[]) {
  const asked: Question[] = []
  const stopped: string[] = []
  const back: Photo[][] = []
  let reached = () => {}
  const held = new Promise<void>((done) => (reached = done))
  const c = new Conversation(
    shown,
    {
      async *ask(question, signal) {
        asked.push(question)
        for (const e of script) {
          if (e instanceof Error) throw e
          if (e === 'hold') {
            reached()
            await new Promise((done) => signal.addEventListener('abort', done))
            return
          }
          yield e
        }
      },
      answer: async (id) => ({ ...before, id }),
      stop: (id) => void stopped.push(id),
      rate: async () => false,
    },
    words('en'),
    async () => {},
    (photos) => void back.push(photos),
  )
  return { c, asked, stopped, back, held }
}

it('follows the answer on screen, with the books each was asked with', async () => {
  const { c, asked } = talk(null, WHOLE)
  await c.ask('One?', [], false)
  assert.deepEqual([c.shown!.answer.verdict, c.shown!.books, c.shown!.rating], ['No.', BOOKS, null])
  await c.ask('Two?', [], true)
  assert.deepEqual(asked.map((q) => [q.follows, q.aloud]), [[null, false], [asked[0]!.id, true]])
})

it('stopped before its first step: the answer before is back, with the photos, and is still the one followed', async () => {
  const photo = { id: 'p', base64: 'x' }
  for (const script of [['hold'], [...WHOLE.slice(0, 3), 'hold']] as const) {
    const { c, asked, stopped, back, held } = talk(before, [...script] as never)
    void c.ask('One?', [photo], false)
    await held
    c.stop()
    assert.deepEqual([c.shown, c.waiting, stopped, back], [before, null, [asked[0]!.id], [[photo]]])
    void c.ask('Two?', [], false)
    assert.equal(asked[1]!.follows, 'before')
  }
})

it('stopped later: its steps stay, but it isn’t saved, so it can’t be rated or followed', async () => {
  const { c, asked, back, held } = talk(before, [...WHOLE.slice(0, 4), 'hold'])
  void c.ask('One?', [], false)
  await held
  c.stop()
  assert.deepEqual([c.shown!.answer.phase, c.shown!.rating, back], ['stopped', undefined, []])
  void c.ask('Two?', [], false)
  assert.equal(asked[1]!.follows, 'before')
})

it('says why there is no answer, and keeps the one before', async () => {
  const { c } = talk(before, [new Refused('Out of questions for today.')])
  await c.ask('One?', [], false)
  assert.deepEqual([c.error, c.shown], ['Out of questions for today.', before])
})

it('finds the answer again after a lost connection', async () => {
  const { c, asked } = talk(null, WHOLE.slice(0, 3))
  await c.ask('One?', [], false)
  assert.deepEqual([c.shown!.id, c.shown!.answer.phase, c.waiting], [asked[0]!.id, 'done', null])
})

it('takes a thumb back when it couldn’t be saved', async () => {
  const { c } = talk(before, [])
  const saving = c.rate(true)
  assert.equal(c.shown!.rating, true)
  assert.equal(await saving, false)
  assert.equal(c.shown!.rating, null)
})
