import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import type { AccountServer } from '../../Server/test/support/account-server.ts'
import { scaleTop } from '../app/scale.ts'
import { OWNER, postgres, startApi, startWeb } from './support/api.ts'
import { Visitor } from './support/visitor.ts'

it('ends the scale on a round number', () => {
  assert.deepEqual([0, 1, 2, 3, 7, 11, 21, 41, 180].map(scaleTop), [2, 2, 2, 4, 10, 20, 40, 100, 200])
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
})
