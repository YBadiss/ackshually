import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// The few files every page needs, read once. Their address changes with their content, so browsers can keep them.

const design = path.resolve(process.env.DESIGN_DIR ?? '../design')
const file = (name: string, type: string, body: Buffer) => ({ name, type, body, href: `/files/${name}?v=${createHash('sha256').update(body).digest('hex').slice(0, 10)}` })

const css = Buffer.concat([readFileSync(path.join(design, 'tokens.css')), readFileSync(path.resolve('app/app.css')), readFileSync(path.resolve('app/viewer.css'))])
export const stylesheet = file('app.css', 'text/css; charset=utf-8', css)
export const logo = file('logo.png', 'image/png', readFileSync(path.resolve('app/logo.png')))

export function serveFile(name: string): Response {
  const f = [stylesheet, logo].find((x) => x.name === name)
  if (!f) return new Response('Not Found', { status: 404 })
  return new Response(new Uint8Array(f.body), { headers: { 'content-type': f.type, 'cache-control': 'public, max-age=31536000, immutable' } })
}
