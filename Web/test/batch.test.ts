import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Batch, type Suggestion } from '../app/public/add/batch.ts'

describe('books being added', () => {
  const setUp = (files: string[], from?: string) => {
    let n = 0
    const batch = new Batch([{ id: 'rush', title: 'Rush' }], from, () => `new-${++n}`)
    const books = files.map((f) => batch.add(f))
    books.forEach((b) => batch.arrived(b, `id-${b.file}`, 'en'))
    return { batch, books }
  }
  const s = (file: string, o: Partial<Suggestion> = {}): Suggestion => ({ id: `id-${file}`, game: null, name: 'Garden', role: 'core', title: file, reason: '', notARulebook: false, ...o })
  const shape = (b: Batch) => b.groups.map((g) => [g.title, g.isNew, ...g.books.map((x) => `${x.title}:${x.role}`)])

  it('groups by suggestion: games there already, new ones by name, and what isn’t a rulebook left out', () => {
    const { batch, books } = setUp(['a', 'b', 'c', 'd'])
    assert.equal(batch.canAdd, false)
    batch.place(books, [s('a', { name: 'garden', role: 'add_on' }), s('b', { name: 'Garden', role: 'add_on' }), s('c', { game: 'rush', role: 'add_on' }), s('d', { notARulebook: true })])
    // A new game needs a core book.
    assert.deepEqual(shape(batch), [['garden', true, 'a:core', 'b:add_on'], ['Rush', false, 'c:add_on']])
    assert.deepEqual(batch.leftOut.map((b) => b.file), ['d'])
    assert.equal(batch.edited, false)
    assert.deepEqual(batch.toAdd(), {
      games: [
        { id: 'new-1', title: 'garden', books: [{ id: 'id-a', title: 'a', role: 'core', language: 'en' }, { id: 'id-b', title: 'b', role: 'add_on', language: 'en' }] },
        { id: 'rush', title: null, books: [{ id: 'id-c', title: 'c', role: 'add_on', language: 'en' }] },
      ],
      leftOut: ['id-d'],
    })
  })

  it('without a suggestion: a game each, or the game it was opened from', () => {
    const alone = setUp(['Azul_rules.pdf', 'b.pdf'])
    alone.batch.place(alone.books, [])
    assert.deepEqual(shape(alone.batch), [['Azul rules', true, 'Azul rules:core'], ['b', true, 'b:core']])
    const from = setUp(['faq.pdf'], 'rush')
    from.batch.place(from.books, [])
    assert.deepEqual(shape(from.batch), [['Rush', false, 'faq:add_on']])
  })

  it('moves books, and keeps a core one in a new game', () => {
    const { batch, books } = setUp(['a', 'b'])
    const [a, b] = books as [typeof books[0] & {}, typeof books[0] & {}]
    batch.place(books, [s('a'), s('b', { role: 'add_on' })])
    batch.setRole(a, 'add_on')
    assert.equal(a.role, 'core', 'the last core book stays one')
    batch.move(a, 'rush')
    assert.deepEqual(shape(batch), [['Rush', false, 'a:add_on'], ['Garden', true, 'b:core']])
    batch.move(b, null)
    assert.deepEqual([batch.groups.length, batch.names.size, batch.canAdd], [1, 0, true])
    batch.move(a, 'new')
    assert.deepEqual(shape(batch), [['a', true, 'a:core']])
    assert.equal(batch.edited, true)
  })

  it('keeps a PDF picked twice once, and a name that isn’t empty', () => {
    const { batch, books } = setUp(['a.pdf'])
    const again = batch.add('copy.pdf')
    batch.arrived(again, 'id-a.pdf', 'en')
    assert.equal(batch.books.length, 1)
    batch.place(books, [])
    books[0]!.title = '  '
    batch.names.set('new-1', '')
    assert.deepEqual(batch.toAdd().games.map((g) => [g.title, g.books[0]!.title]), [['a', 'a']])
  })
})
