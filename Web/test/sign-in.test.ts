import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { ADMIN, OWNER, postgres, startApi, startWeb } from './support/api.ts'
import { Visitor } from './support/visitor.ts'

type Api = Awaited<ReturnType<typeof startApi>>

describe('signing in on the web', { skip: !postgres && 'no Postgres here' }, () => {
  let api: Api
  let web: Awaited<ReturnType<typeof startWeb>>
  const calls: { path: string; ip: string | null }[] = []
  const realFetch = globalThis.fetch
  before(async () => {
    api = await startApi()
    web = await startWeb(api)
    await api.call('POST', '/v1/admin/users', { email: 'host@example.com' }, (await api.signIn(OWNER)).token)
    globalThis.fetch = (url, init) => {
      const u = String(url)
      if (u.startsWith(api.base)) calls.push({ path: u.slice(api.base.length), ip: new Headers(init?.headers).get('x-forwarded-for') })
      return realFetch(url, init)
    }
  })
  beforeEach(() => void (calls.length = 0))
  after(async () => {
    globalThis.fetch = realFetch
    await web.stop()
    await api.stop()
    await postgres!.stop()
  })
  const visitor = (language?: string) => new Visitor(() => web.base, language)
  const code = async (to: string, n: number) => /\d{6}/.exec((await api.email(to, n)).subject)![0]!
  const signIn = async (email = OWNER) => {
    const v = visitor()
    const n = api.emails.length
    await v.go('/sign-in', { email })
    assert.equal((await v.go('/sign-in/code', { code: await code(email, n) })).to, '/')
    return v
  }

  it('serves the files its pages name, to keep for good', async () => {
    const files = [...(await visitor().go('/sign-in')).html.matchAll(/(?:href|src)="(\/(?:files|assets)[^"]+)"/g)].map((m) => m[1]!.replaceAll('&amp;', '&'))
    assert.ok(files.length > 3)
    for (const f of files) assert.equal((await visitor().go(f)).status, 200, f)
  })

  it('says how it works to someone new, in their language, without a picture they can’t load', async () => {
    const en = (await visitor().go('/sign-in')).html
    assert.match(en, /How it works/)
    assert.ok(en.indexOf('id="email"') < en.indexOf('How it works'), 'the form first')
    const fr = (await visitor('fr').go('/sign-in')).html
    assert.match(fr, /Comment ça marche/)
    for (const [html, cover] of [[en, 'chess-en'], [fr, 'chess-fr']]) {
      const src = new RegExp(`src="(/files/${cover}[^"]+)"`).exec(html!)![1]!
      assert.equal((await visitor().go(src)).headers.get('content-type'), 'image/jpeg')
      assert.doesNotMatch(html!, /src="\/books/)
    }
  })

  it('says it again from Settings, to someone signed in', async () => {
    assert.equal((await visitor().go('/how-it-works')).to, '/sign-in')
    const v = await inviter()
    assert.match((await v.go('/settings')).html, /href="\/how-it-works"/)
    assert.match((await v.go('/how-it-works')).html, /<h1[^>]*>How it works/)
  })

  it('has a page for an address that leads nowhere', async () => {
    const lost = await visitor().go('/nope')
    assert.equal(lost.status, 404)
    assert.match(lost.html, /this page doesn’t exist[\s\S]*Sign In/)
    assert.match((await (await inviter()).go('/nope')).html, /this page doesn’t exist[\s\S]*My Games/)
    const picture = await visitor().go('/files/nope.png', undefined, { accept: 'image/*' })
    assert.equal(picture.html, 'Not Found', 'nothing but the status for a picture')
  })

  it('has a page for something that broke', async () => {
    const working = globalThis.fetch
    const log = console.error
    const v = await inviter()
    globalThis.fetch = (url, init) => (String(url).startsWith(api.base) ? Promise.reject(new Error('down')) : working(url, init))
    console.error = () => {}
    const r = await v.go('/settings').finally(() => void ((globalThis.fetch = working), (console.error = log)))
    assert.equal(r.status, 500)
    assert.match(r.html, /Something went wrong/)
  })

  it('links to the iPhone app, for anyone', async () => {
    assert.match((await visitor().go('/sign-in')).html, /href="\/app"/)
    assert.equal((await visitor().go('/app')).to, 'https://example.com/app')
    assert.equal((await visitor().go('/app', undefined, IPHONE)).to, 'https://example.com/app')
    assert.equal((await (await inviter()).go('/app', undefined, IPHONE)).to, '/welcome', 'which signs the app in too')
  })

  it('sends a code, takes it once typed, and stays signed in', async () => {
    const v = visitor()
    assert.equal((await v.go('/')).to, '/sign-in')
    const n = api.emails.length
    assert.equal((await v.go('/sign-in', { email: ` ${OWNER} ` })).to, '/sign-in/code')
    assert.match((await v.go('/sign-in/code')).html, /owner@example\.com/)
    const good = await code(OWNER, n)
    const wrong = await v.go('/sign-in/code', { code: good === '000000' ? '111111' : '000000' })
    assert.equal(wrong.status, 422)
    assert.match(wrong.html, /Wrong or expired code/)
    const done = await v.go('/sign-in/code', { code: good })
    assert.equal(done.to, '/')
    const set = done.headers.getSetCookie().find((c) => c.startsWith('ackshually='))!
    assert.match(set, /HttpOnly/i)
    assert.match(set, /SameSite=Lax/i)
    assert.match(set, /Max-Age=31536000/i)
    const home = await v.go('/')
    assert.equal(home.status, 200)
    assert.match(home.html, /<strong>Chess<\/strong>/, 'the game every account starts with')
    assert.doesNotMatch(home.html, /ackr_|acks_/, 'no token in the page')
    assert.equal(home.headers.get('cache-control'), 'no-store')
    assert.equal((await v.go('/sign-in')).to, '/')
    assert.equal(calls.filter((c) => c.path === '/v1/auth/refresh').length, 1, 'one session for all of it')
  })

  it('signs out here, and the cookie is worth nothing afterwards', async () => {
    const v = await signIn()
    const stolen = new Map(v.cookies)
    assert.equal((await v.go('/sign-out', {})).to, '/sign-in')
    assert.equal(v.cookies.size, 0)
    for (const [k, c] of stolen) v.cookies.set(k, c)
    assert.equal((await v.go('/')).to, '/sign-in')
    assert.equal(v.cookies.size, 0)
  })

  it('goes back to signing in when the account signed out everywhere', async () => {
    const v = await signIn()
    await v.go('/')
    const other = await api.signIn(OWNER)
    await api.call('POST', '/v1/auth/signout', { refreshToken: other.refreshToken, everywhere: true })
    assert.equal((await v.go('/')).to, '/sign-in')
  })

  it('refuses a form sent from another site', async () => {
    const v = await inviter()
    assert.equal((await v.go('/sign-out', {}, { 'sec-fetch-site': 'cross-site' })).status, 403)
    assert.equal((await v.go('/')).status, 200)
  })

  it('tells the server the visitor’s own address', async () => {
    await visitor().go('/sign-in', { email: 'x@example.com' }, { 'x-forwarded-for': '203.0.113.9' })
    assert.deepEqual(calls, [{ path: '/v1/auth/email', ip: '203.0.113.9' }])
  })

  const IPHONE = { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X)' }
  // One for these tests: an email gets 5 codes an hour.
  let host: Promise<Visitor> | undefined
  const inviter = () => (host ??= signIn('host@example.com'))
  /** A new link, made in Settings, as its path. */
  const newLink = async (by: Visitor): Promise<string> => {
    const { to } = await by.go('/settings/invites', {})
    return /data-url="https:\/\/example\.com(\/join\/[^"]+)"/.exec((await by.go(to!.replace(/#.*/, ''))).html)![1]!
  }

  it('lets someone in with a link made in Settings, in their language', async () => {
    const owner = await inviter()
    const link = await newLink(owner)
    const v = visitor('fr-FR,fr;q=0.9')
    const page = await v.go(link)
    assert.match(page.html, /Tu es invité/)
    assert.equal(page.headers.get('referrer-policy'), 'no-referrer')
    assert.match((await v.go(link, { email: 'nope' })).html, /ne ressemble pas/)
    const n = api.emails.length
    assert.equal((await v.go(link, { email: 'ann@example.com' })).to, '/sign-in/code')
    assert.match((await v.go('/sign-in/code')).html, new RegExp(`href="${link}"`), 'another email, same link')
    assert.equal((await v.go('/sign-in/code', { code: await code('ann@example.com', n) })).to, '/')
    assert.equal((await v.go('/')).status, 200)
    assert.match((await owner.go('/settings')).html, /ann@example\.com<\/strong><small>At the table/)
    assert.match((await v.go(link)).html, /déjà ta place/)
    const late = await visitor().go(link)
    assert.equal(late.status, 404)
    assert.match(late.html, /seat is taken/)
    await signIn('ann@example.com')
  })

  it('shows the app to someone who joins on an iPhone', async () => {
    const link = await newLink(await inviter())
    const v = visitor()
    const n = api.emails.length
    await v.go(link, { email: 'phone@example.com' }, IPHONE)
    assert.equal((await v.go('/sign-in/code', { code: await code('phone@example.com', n) }, IPHONE)).to, '/welcome')
    const page = (await v.go('/welcome')).html
    assert.match(page, /href="https:\/\/example\.com\/app"/)
    assert.match(page, /phone@example\.com/)
    assert.match((await v.go('/settings', undefined, IPHONE)).html, /href="\/welcome"/)
    const open = async () => /^ackshually:\/\/signin\/([\w-]{43})$/.exec((await v.go('/open-app')).to!)![1]!
    const pass = await open()
    assert.notEqual(await open(), pass, 'a new one at each tap')
    const app = await api.call('POST', '/v1/auth/app', { pass, platform: 'ios' })
    assert.equal(app.body.account.email, 'phone@example.com')
    assert.equal((await v.go('/open-app', undefined, { 'sec-fetch-site': 'cross-site' })).to, '/welcome')
  })

  it('lets a group in with an admin’s link; nobody else is offered one', async () => {
    assert.doesNotMatch((await (await inviter()).go('/settings')).html, /Invite a Group/)
    const owner = await signIn(ADMIN)
    const { to } = await owner.go('/settings/invites', { seats: '2' })
    const link = /data-url="https:\/\/example\.com(\/join\/[^"]+)"/.exec((await owner.go(to!.replace(/#.*/, ''))).html)![1]!
    const join = async (email: string) => {
      const v = visitor()
      const n = api.emails.length
      await v.go(link, { email })
      assert.equal((await v.go('/sign-in/code', { code: await code(email, n) })).to, '/')
    }
    await join('group1@example.com')
    assert.match((await owner.go('/settings')).html, /Group link<\/strong><small>1 of 2 joined, until/)
    await join('group2@example.com')
    assert.match((await owner.go('/settings')).html, /All 2 at the table/)
    assert.equal((await visitor().go(link)).status, 404)
  })

  it('cancels a link, and says so to whoever has it', async () => {
    const owner = await inviter()
    const link = await newLink(owner)
    const v = visitor()
    const n = api.emails.length
    await v.go(link, { email: 'late@example.com' })
    const cancel = /action="(\/settings\/invites\/[^"]+\/cancel)"/.exec((await owner.go('/settings')).html)![1]!
    assert.equal((await owner.go(cancel, {})).to, '/settings#invite')
    assert.equal((await owner.go(cancel, {})).to, '/settings#invite', 'twice is fine')
    assert.equal((await visitor().go(link)).status, 404)
    assert.equal((await v.go('/sign-in/code', { code: await code('late@example.com', n) })).status, 422)
    assert.match((await v.go('/sign-in/new-code', {})).html, /Ask for a new link/)
  })

  it('signs in when a browser sends the code twice at once, as iPhone autofill does', async () => {
    const v = visitor()
    const n = api.emails.length
    await v.go('/sign-in', { email: 'ann@example.com' })
    const form = { code: await code('ann@example.com', n) }
    const both = await Promise.all([v.go('/sign-in/code', form), v.go('/sign-in/code', form)])
    assert.deepEqual(both.map((r) => r.to), ['/', '/'])
    assert.equal((await v.go('/')).status, 200)
    assert.equal(calls.filter((c) => c.path === '/v1/auth/email/verify').length, 1)
  })
})
