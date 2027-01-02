import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'

import type { AccountServer } from '../../Server/test/support/account-server.ts'
import { scaleTop } from '../app/scale.ts'
import { ADMIN, OWNER, postgres, review, save, spend, startApi, startWeb } from './support/api.ts'
import { Visitor } from './support/visitor.ts'

it('ends the scale on a round number', () => {
  assert.deepEqual([0, 1, 2, 3, 7, 11, 21, 41, 180].map((n) => scaleTop(n)), [2, 2, 2, 4, 10, 20, 40, 100, 200])
  assert.deepEqual([0, 0.03, 0.7, 1.2].map((n) => scaleTop(n, 0.01)), [0.02, 0.04, 1, 2], 'in cents')
})

describe('the admin page', { skip: !postgres && 'no Postgres here' }, () => {
  let api: AccountServer
  let web: Awaited<ReturnType<typeof startWeb>>
  let owner: Visitor
  before(async () => {
    api = await startApi()
    web = await startWeb(api)
    await api.join('ann@example.com')
    owner = await new Visitor(() => web.base).signIn(api, OWNER)
  })
  after(async () => {
    await web.stop()
    await api.stop()
    await postgres!.stop()
  })

  it('is there for admins only, from Settings', async () => {
    assert.match((await owner.go('/settings')).html, /href="\/admin"/)
    const page = await owner.go('/admin')
    assert.equal(page.status, 200)
    assert.match(page.html, /Questions per day[\s\S]*ann@example\.com/)
    const ann = await new Visitor(() => web.base).signIn(api, 'ann@example.com')
    assert.doesNotMatch((await ann.go('/settings')).html, /\/admin/)
    assert.equal((await ann.go('/admin')).status, 404)
    assert.equal((await ann.go('/admin/limits', { total: '50' })).status, 404)
    assert.equal((await new Visitor(() => web.base).go('/admin')).to, '/sign-in')
  })

  it("names someone and sets their limit, and everyone's", async () => {
    const subject = /name="subject" value="(user:[^"]+)"/.exec((await owner.go('/admin')).html.split('id="person-').find((d) => d.includes('>ann@example.com</h2>'))!)![1]!
    const saved = await owner.go('/admin/limits', { subject, label: 'Ann', limit: '3.5', days: '7', team: '0' })
    assert.equal(saved.to, '/admin?days=7&team=0#people')
    assert.match((await owner.go('/admin?days=7')).html, /<strong>Ann<\/strong><small>ann@example\.com<\/small>[\s\S]*of \$3\.50/)
    await owner.go('/admin/limits', { subject, label: '', limit: '' })
    assert.doesNotMatch((await owner.go('/admin')).html, /of \$3\.50/)

    await owner.go('/admin/limits', { total: '12', limit: '2' })
    assert.match((await owner.go('/admin')).html, /of \$12\.00 today, everyone \(\$0\.00 of it for the voice\)\. Each person: up to \$2\.00 a day/)
    const refused = await owner.go('/admin/limits', { total: '1000', limit: '2' })
    assert.match((await owner.go(refused.to!.split('#')[0]!)).html, /Not saved/)
    assert.match((await owner.go('/admin')).html, /of \$12\.00 today/)
  })

  it('lists what the daily review found, day by day, without who asked', async () => {
    const ann = await api.signIn('ann@example.com')
    api.clock = Date.now()
    const empty = (await owner.go('/admin')).html
    assert.match(empty, /id="review"[\s\S]*No questions in this period\.[\s\S]*id="spend"/)
    const [game, session] = [randomUUID(), randomUUID()]
    const book = { id: 'a'.repeat(64), title: 'Rules', role: 'core', language: 'en', ticked: true }
    const turn = (days: number, question: string, rating: boolean | null = null) => ({ id: randomUUID(), session, asked: new Date(api.clock - days * 86_400_000).toISOString(), question, answer: { confidence: 'stated', verdict: 'Yes.' }, rawText: '{}', books: [book.id], rating })
    const [today, before, other] = [turn(0, 'Today?'), turn(1, 'Can <b>two</b> foxes stack?', false), turn(1, 'Who starts?')]
    await save(api, ann.token, {
      games: [{ id: game, title: 'Fox Trot', added: today.asked, lastOpened: today.asked, books: [book] }],
      sessions: [{ id: session, game, started: before.asked, books: [book] }],
      turns: [today, before, other],
    })
    await review(api, before.asked.slice(0, 10), 2, [{ user: ann.account.id, turn: before.id, note: 'The quote is about moving, not stacking.' }])
    const { html } = await owner.go('/admin')
    const section = html.slice(html.indexOf('id="review"'), html.indexOf('id="spend"'))
    assert.match(section, /1 asked · read tonight[\s\S]*2 asked · 1 rated wrong<\/small>[\s\S]*Fox Trot[\s\S]*Can &lt;b&gt;two&lt;\/b&gt; foxes stack\?[\s\S]*The quote is about moving/)
    assert.doesNotMatch(section, /Who starts|ann@|0 failed/)
  })

  it('shows what was spent, by person and by use, and keeps the other choices in sight', async () => {
    const { users } = (await api.call('GET', '/v1/admin/users', undefined, (await api.signIn(ADMIN)).token)).body
    const ann = users.find((u: { email: string }) => u.email === 'ann@example.com').subject
    const me = users.find((u: { email: string }) => u.email === OWNER).subject
    spend(api, ann, 'question', 0.5)
    spend(api, ann, 'night', 0.25, 3)
    spend(api, me, 'score', 2, 1)
    spend(api, 'user:gone', 'find', 0.125, 20)
    spend(api, 'server:index', 'read', 1, 40)
    const read = async (query: string) => {
      const { html } = await owner.go(`/admin${query}`)
      const section = html.slice(html.indexOf('id="spend"'), html.indexOf('id="people"'))
      const lines = [...section.matchAll(/<a href="([^"]*)" title="([^"]*)"( aria-current="true")?/g)].map((m) => ({ to: m[1]!.replaceAll('&amp;', '&'), text: m[2]!, chosen: !!m[3] }))
      return { section, lines, texts: lines.map((l) => l.text), total: /<strong>([^<]*)/.exec(section)![1] }
    }
    const all = await read('')
    assert.equal(all.total, '$2.88')
    assert.deepEqual(all.texts, ['All uses: $2.88', 'Scores: $2.00', 'Questions: $0.50', 'Asked out loud: $0.25', 'Finding and sorting rulebooks: $0.13', `Everyone: $2.88`, `${OWNER}: $2.00`, 'ann@example.com: $0.75', 'Deleted account: $0.13'])
    assert.match((await read('?days=90')).section, /The server: new rulebooks: \$1\.00/)

    const hers = await read(all.lines.find((l) => l.text.startsWith('ann@'))!.to.replace(/^\/admin|#.*/g, ''))
    assert.equal(hers.total, '$0.75')
    assert.deepEqual(hers.texts.slice(0, 3), ['All uses: $0.75', 'Questions: $0.50', 'Asked out loud: $0.25'])
    assert.deepEqual(hers.lines.filter((l) => l.chosen).map((l) => l.text), ['All uses: $0.75', 'ann@example.com: $0.75'])
    assert.equal(hers.lines.length, 7, 'the other people are still there')

    const mine = await read(`?team=0&who=${me}&use=score`)
    assert.equal(mine.total, '$0.00')
    assert.deepEqual(mine.lines.filter((l) => l.chosen).map((l) => l.text), ['Scores: $0.00', `${OWNER}: $0.00`], 'what is chosen can be undone')
    assert.equal((await owner.go('/admin/limits', { limit: '', total: '', days: '7', who: ann, use: 'night' })).to, `/admin?days=7&who=${encodeURIComponent(ann)}&use=night#people`)
  })
})
