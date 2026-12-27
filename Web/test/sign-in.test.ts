import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'

import { OWNER, postgres, startApi, startWeb } from './support/api.ts'

type Api = Awaited<ReturnType<typeof startApi>>

/** A browser without scripts: keeps cookies, doesn't follow redirects. */
class Visitor {
  readonly cookies = new Map<string, string>()
  constructor(private readonly base: () => string, private readonly language = 'en') {}
  async go(path: string, form?: Record<string, string>, headers: Record<string, string> = {}) {
    const r = await fetch(this.base() + path, {
      method: form ? 'POST' : 'GET',
      body: form && new URLSearchParams(form),
      redirect: 'manual',
      headers: { accept: 'text/html', 'accept-language': this.language, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...headers },
    })
    for (const c of r.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(c)!
      if (/max-age=0/i.test(c)) this.cookies.delete(name!)
      else this.cookies.set(name!, value!)
    }
    return { status: r.status, to: r.headers.get('location'), html: await r.text(), headers: r.headers }
  }
}

describe('signing in on the web', { skip: !postgres && 'no Postgres here' }, () => {
  let api: Api
  let web: Awaited<ReturnType<typeof startWeb>>
  const calls: { path: string; ip: string | null }[] = []
  const realFetch = globalThis.fetch
  before(async () => {
    api = await startApi()
    web = await startWeb(api)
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
    assert.match(home.html, /owner@example\.com/)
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
    const v = await signIn()
    assert.equal((await v.go('/sign-out', {}, { 'sec-fetch-site': 'cross-site' })).status, 403)
    assert.equal((await v.go('/')).status, 200)
  })

  it('tells the server the visitor’s own address', async () => {
    await visitor().go('/sign-in', { email: 'x@example.com' }, { 'x-forwarded-for': '203.0.113.9' })
    assert.deepEqual(calls, [{ path: '/v1/auth/email', ip: '203.0.113.9' }])
  })

  it('lets a stranger ask, in their language, and the admin answer from the email', async () => {
    const v = visitor('fr-FR,fr;q=0.9')
    assert.match((await v.go('/sign-in', { email: 'nope' })).html, /ne ressemble pas/)
    const n = api.emails.length
    await v.go('/sign-in', { email: 'ann@example.com' })
    assert.match((await v.go('/sign-in/code')).html, /Demander une invitation/)
    assert.equal((await v.go('/sign-in/ask', {})).to, '/sign-in/code?asked')
    assert.match((await v.go('/sign-in/code?asked')).html, /Votre demande est partie/)
    const link = /https:\/\/example\.com(\/let-in\/\S+)/.exec((await api.email(OWNER, n)).text)![1]!
    const admin = visitor()
    assert.match((await admin.go(link)).html, /Let ann@example\.com in\?/)
    assert.equal(api.emails.length, n + 1, 'opening it does nothing')
    assert.match((await admin.go(link, {})).html, /ann@example\.com is invited/)
    assert.match((await api.email('ann@example.com', n)).subject, /invité/)
    assert.equal((await admin.go(link)).status, 404)
    await signIn('ann@example.com')
  })
})
