import type { AccountServer } from '../../../Server/test/support/account-server.ts'

/** A browser without scripts: keeps cookies, doesn't follow redirects. */
export class Visitor {
  readonly cookies = new Map<string, string>()
  constructor(private readonly base: () => string, private readonly language = 'en') {}
  async go(path: string, form?: Record<string, string> | string[][], headers: Record<string, string> = {}) {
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

  async json(path: string, body?: unknown): Promise<{ status: number; body: any }> {
    const r = await fetch(this.base() + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await r.text()
    return { status: r.status, body: r.headers.get('content-type')?.includes('ndjson') ? text.trim().split('\n').map((l) => JSON.parse(l)) : JSON.parse(text) }
  }

  /** Signs in with the code from the email. */
  async signIn(api: AccountServer, email: string): Promise<this> {
    const n = api.emails.length
    await this.go('/sign-in', { email })
    const code = /\d{6}/.exec((await api.email(email, n)).subject)![0]
    if ((await this.go('/sign-in/code', { code })).to !== '/') throw new Error('not signed in')
    return this
  }
}
