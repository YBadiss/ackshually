import { isPDF } from './download.ts'
import type { Listed } from './picks.ts'

// Checks the links of our list (scripts/check-links.ts, weekly): only the first bytes of each file are read.

/** 'not checked': the site refused or didn't answer, which says nothing about the link. */
export type LinkState = 'ok' | 'dead' | 'changed' | 'not checked'

export const AGENT = 'ackshually-rulebooks/1.0'

/** Whether robots.txt lets every robot (`*`) have a path: the longest rule that fits wins, and Allow on a tie. */
export function allows(robots: string, path: string): boolean {
  let inGroup = false
  let naming = false
  let best = { length: -1, allow: true }
  for (const raw of robots.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*(?:#.*)?$/i.exec(raw)
    if (!m) continue
    const key = m[1]!.toLowerCase()
    const value = m[2]!
    if (key === 'user-agent') {
      if (!naming) inGroup = false
      naming = true
      if (value === '*' || value.toLowerCase().startsWith('ackshually')) inGroup = true
      continue
    }
    naming = false
    if (!inGroup || (key !== 'allow' && key !== 'disallow') || !value) continue
    const pattern = new RegExp(`^${value.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$')}`)
    if (!pattern.test(path)) continue
    if (value.length > best.length || (value.length === best.length && key === 'allow')) best = { length: value.length, allow: key === 'allow' }
  }
  return best.allow
}

export async function checkLink(b: Listed, get: typeof fetch = fetch, why: (reason: string) => void = () => {}): Promise<LinkState> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), 30_000)
  try {
    const r = await get(b.url, { headers: { 'user-agent': AGENT, accept: 'application/pdf,*/*;q=0.5' }, signal: abort.signal })
    if (r.status === 404 || r.status === 410) return 'dead'
    if (!r.ok || !r.body) return why(`status ${r.status}`), 'not checked'
    let head = Buffer.alloc(0)
    for await (const chunk of r.body) {
      head = Buffer.concat([head, chunk as Uint8Array])
      if (head.length >= 1024) break
    }
    if (!isPDF(head)) return 'dead'
    const size = Number(r.headers.get('content-length') ?? 0)
    return size && b.bytes && !r.headers.get('content-encoding') && size !== b.bytes ? 'changed' : 'ok'
  } catch (e) {
    return why(String((e as Error).cause ?? e)), 'not checked'
  } finally {
    clearTimeout(timer)
    abort.abort()
  }
}
