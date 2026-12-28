import assert from 'node:assert/strict'
import { it } from 'node:test'

import { addingFound, type Found, readFound } from '../app/public/add/finding.ts'

const line = (rank: number) => JSON.stringify({ type: 'found', id: `b${rank}`, title: 'Règles', site: 'a.com', pages: 4, language: 'fr', rank })
const reply = (text: string, status = 200) => {
  const bytes = new TextEncoder().encode(text)
  // In pieces that cut lines, and letters, in two.
  return new Response(new ReadableStream({ start: (c) => (Array.from({ length: Math.ceil(bytes.length / 7) }, (_, i) => c.enqueue(bytes.slice(i * 7, i * 7 + 7))), c.close()) }), { status })
}

it('reads each rulebook as it comes, and says when the search was cut off', async () => {
  const found: Found[] = []
  await readFound(reply(`${line(1)}\n${line(0)}\n{"type":"done"}\n`), (f) => found.push(f))
  assert.deepEqual(found.map((f) => [f.rank, f.title]), [[1, 'Règles'], [0, 'Règles']])
  await assert.rejects(readFound(reply(`${line(1)}\n`), () => {}), (e) => e === 'failed')
  await assert.rejects(readFound(reply('{"type":"error"}\n'), () => {}), (e) => e === 'failed')
  await assert.rejects(readFound(reply('{}', 403), () => {}), (e) => e === 'daily_limit')
})

it('puts the book into the game it’s for', () => {
  const games = [{ id: 'azul', title: 'Azul' }, { id: 'pic', title: 'Les Aventuriers du Rail' }]
  const b = { id: 'x', title: 'Rules', language: 'en' }
  const to = (typed: string, from?: string) => {
    const g = addingFound(b, typed, games, from, () => 'new').games[0]!
    return [g.id, g.title, g.books[0]!.role]
  }
  assert.deepEqual(to('  root '), ['new', 'Root', 'core'])
  assert.deepEqual(to('azul'), ['azul', null, 'add_on'])
  assert.deepEqual(to('Azul Summer Pavilion', 'azul'), ['azul', null, 'add_on'])
  assert.deepEqual(to('Azul Summer Pavilion'), ['new', 'Azul Summer Pavilion', 'core'])
})
