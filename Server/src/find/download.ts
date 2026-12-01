import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request as httpRequest, type IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { BlockList, isIP } from 'node:net'
import { hostOf, isBlockedHost } from './rows.ts'

// Find Online (#57): the server downloads a rulebook the user ticked (one request per row, only after Add N), so
// the phone never talks to the publisher and never uploads the file again. Guarded against SSRF:
//   - http(s) only, default ports only, no credentials in the URL, never a blocked (rehost) host;
//   - every address a host resolves to must be public (no loopback, private, link-local, CGNAT, multicast…). The
//     check runs inside the socket's DNS lookup, so the address checked is the one connected to (no rebinding);
//     IP literals are checked directly;
//   - at most `maxRedirects` redirects, each checked like the first URL; one overall timeout;
//   - the body is read up to `maxBytes`, and must start like a PDF (`%PDF-` in its first 1 KB).

/** Why a row was refused, as a stable code the app maps to its own (localized) text (#102); `FETCH_CODES` lists them.
 *  The English `userMessage` stays for older apps and logs. */
export type FetchCode =
  | 'bad_url' | 'not_publisher' | 'blocked_address' | 'cancelled' | 'site_timeout' | 'site_unreachable'
  | 'too_many_redirects' | 'site_blocked' | 'file_gone' | 'site_error' | 'too_big' | 'not_pdf' | 'cut_off'
  | 'unreadable_pdf' | 'wrong_game'

export class FetchRefused extends Error {
  /** Stable, for the app to show in its own language. */
  readonly code: FetchCode
  /** What the code's text needs: `status` (site_error), `maxMB` (too_big), `game` (wrong_game). */
  readonly params: Record<string, string | number>
  /** Short, in English: the fallback shown by apps that don't know the code. */
  readonly userMessage: string
  readonly status: number
  /** The link still works in a browser (the site blocks downloads that aren't a person's). */
  readonly openInBrowser: boolean
  constructor(code: FetchCode, userMessage: string, status = 422, o: { detail?: string; openInBrowser?: boolean; params?: Record<string, string | number> } = {}) {
    super(o.detail ?? userMessage)
    this.code = code
    this.params = o.params ?? {}
    this.userMessage = userMessage
    this.status = status
    this.openInBrowser = o.openInBrowser ?? false
  }
}

const blocked = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4')
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const) blocked.addSubnet(net, prefix, 'ipv6')

/** True for an address the server may connect to: a public unicast address. */
export function isPublicAddress(address: string): boolean {
  const family = isIP(address)
  if (family === 4) return !blocked.check(address, 'ipv4')
  if (family !== 6) return false
  const lower = address.toLowerCase()
  // IPv4-mapped / -compatible (::ffff:127.0.0.1, ::ffff:7f00:1): judge the IPv4 address inside.
  const mapped = /^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(lower)
  if (mapped) return isPublicAddress(mapped[1]!)
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower)
  if (hex) {
    const n = (parseInt(hex[1]!, 16) << 16) | parseInt(hex[2]!, 16)
    return isPublicAddress([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'))
  }
  return !blocked.check(address, 'ipv6')
}

export interface DownloadOptions {
  maxBytes: number
  maxRedirects: number
  timeoutMs: number
  /** Tests allow the loopback test server; production keeps the default. */
  isAllowedAddress?: (address: string) => boolean
  /** The client hung up: stop downloading. */
  signal?: AbortSignal
  /** Bytes so far and the declared size (0 when the site doesn't say), as they arrive. */
  onProgress?: (bytes: number, total: number) => void
}

export interface Downloaded {
  bytes: Uint8Array
  /** After redirects. */
  finalURL: string
}

/** Checks a URL before any connection: scheme, port, credentials, blocked hosts, IP literals. */
export function checkURL(raw: string, allowed: (a: string) => boolean = isPublicAddress): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new FetchRefused('bad_url', 'Not a web address', 400)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new FetchRefused('bad_url', 'Only web addresses (http, https)', 400)
  if (url.username || url.password) throw new FetchRefused('bad_url', 'Not a plain web address', 400)
  if (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80') && allowed === isPublicAddress) throw new FetchRefused('bad_url', 'Not a plain web address', 400)
  if (isBlockedHost(hostOf(url))) throw new FetchRefused('not_publisher', 'Not from the publisher', 422)
  const literal = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(literal) && !allowed(literal)) throw new FetchRefused('blocked_address', "Can't download from that address", 400, { detail: `private address ${literal}` })
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/i.test(url.hostname) && allowed === isPublicAddress) {
    throw new FetchRefused('blocked_address', "Can't download from that address", 400, { detail: `local name ${url.hostname}` })
  }
  return url
}

/** A DNS lookup that fails when the host resolves to any address that isn't allowed. */
function guardedLookup(allowed: (a: string) => boolean) {
  return (hostname: string, options: { all?: boolean } | number | undefined, callback: (...args: unknown[]) => void): void => {
    dnsLookup(hostname, { all: true }, (err, addresses: LookupAddress[]) => {
      if (err) return callback(err)
      const bad = addresses.find((a) => !allowed(a.address))
      if (bad || addresses.length === 0) return callback(Object.assign(new Error(`blocked address for ${hostname}`), { code: 'EBLOCKED' }))
      if (typeof options === 'object' && options?.all) return callback(null, addresses)
      callback(null, addresses[0]!.address, addresses[0]!.family)
    })
  }
}

function get(url: URL, allowed: (a: string) => boolean, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? httpsRequest : httpRequest)(
      url,
      {
        method: 'GET',
        headers: { 'user-agent': 'ackshually-rulebooks/1.0 (+https://ackshually.badyass.xyz)', accept: 'application/pdf,*/*;q=0.5' },
        lookup: guardedLookup(allowed) as never,
        signal,
      },
      resolve,
    )
    req.on('error', reject)
    req.end()
  })
}

export async function downloadPDF(raw: string, o: DownloadOptions): Promise<Downloaded> {
  const allowed = o.isAllowedAddress ?? isPublicAddress
  const timeout = AbortSignal.timeout(o.timeoutMs)
  const signal = o.signal ? AbortSignal.any([timeout, o.signal]) : timeout
  let url = checkURL(raw, allowed)
  for (let hop = 0; ; hop++) {
    let res: IncomingMessage
    try {
      res = await get(url, allowed, signal)
    } catch (e) {
      const code = (e as { code?: string }).code
      if (code === 'EBLOCKED') throw new FetchRefused('blocked_address', "Can't download from that address", 400, { detail: String(e) })
      if (o.signal?.aborted) throw new FetchRefused('cancelled', 'Cancelled', 499)
      if (signal.aborted) throw new FetchRefused('site_timeout', 'The site took too long', 504)
      throw new FetchRefused('site_unreachable', "Couldn't reach the site", 502, { detail: String(e) })
    }
    const status = res.statusCode ?? 0
    if (status >= 300 && status < 400 && res.headers.location) {
      res.resume()
      if (hop >= o.maxRedirects) throw new FetchRefused('too_many_redirects', 'Too many redirects', 502)
      url = checkURL(new URL(res.headers.location, url).toString(), allowed)
      continue
    }
    if (status !== 200) {
      res.resume()
      // Bot checks (Cloudflare's challenge, a plain 401/403): the user can still open the link in the browser.
      if (status === 401 || status === 403 || status === 429 || res.headers['cf-mitigated']) throw new FetchRefused('site_blocked', "The site doesn't allow app downloads. Open it in Safari", 502, { detail: `blocked ${status}`, openInBrowser: true })
      throw status === 404 || status === 410
        ? new FetchRefused('file_gone', 'The file is gone from the site', 502)
        : new FetchRefused('site_error', `The site answered ${status}`, 502, { params: { status } })
    }
    const declared = Number(res.headers['content-length'] ?? 0)
    if (declared > o.maxBytes) {
      res.destroy()
      throw tooBig(o.maxBytes)
    }
    const chunks: Buffer[] = []
    let size = 0
    let checked = false
    try {
      for await (const chunk of res as AsyncIterable<Buffer>) {
        size += chunk.length
        if (size > o.maxBytes) {
          res.destroy()
          throw tooBig(o.maxBytes)
        }
        chunks.push(chunk)
        o.onProgress?.(size, declared)
        // Stop early on a web page or anything else that isn't a PDF.
        if (!checked && size >= 1024) {
          checked = true
          if (!isPDF(Buffer.concat(chunks))) {
            res.destroy()
            throw new FetchRefused('not_pdf', 'Not a PDF', 422)
          }
        }
      }
    } catch (e) {
      if (e instanceof FetchRefused) throw e
      if (o.signal?.aborted) throw new FetchRefused('cancelled', 'Cancelled', 499)
      if (signal.aborted) throw new FetchRefused('site_timeout', 'The site took too long', 504)
      throw new FetchRefused('cut_off', 'The download was cut off', 502, { detail: String(e) })
    }
    const bytes = new Uint8Array(Buffer.concat(chunks))
    if (!isPDF(bytes)) throw new FetchRefused('not_pdf', 'Not a PDF', 422)
    return { bytes, finalURL: url.toString() }
  }
}

const tooBig = (max: number): FetchRefused => {
  const maxMB = Math.round(max / 1024 / 1024)
  return new FetchRefused('too_big', `Too big (over ${maxMB} MB)`, 413, { params: { maxMB } })
}

/** `%PDF-` within the first 1 KB (the spec allows leading junk). */
export function isPDF(bytes: Uint8Array): boolean {
  const head = Buffer.from(bytes.subarray(0, 1024)).toString('latin1')
  return head.includes('%PDF-')
}

const stopwords = new Set(['the', 'and', 'of', 'a', 'an', 'rules', 'rule', 'rulebook', 'game', 'board', 'edition', 'expansion', 'pdf', 'en', 'de', 'la', 'le', 'les', 'des', 'der', 'die', 'das', 'with'])

export const words = (s: string): string[] =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 || /^\d+$/.test(w))
    .filter((w) => !stopwords.has(w))

/**
 * The PDF is the book asked for: at least half the words of one of `names` (the game, the row's title) appear in
 * its first pages' text or its file name. A scan with no text is judged on its file name alone.
 */
export function matchesBook(names: string[], firstPagesText: string, url: string): boolean {
  let file = ''
  try {
    file = decodeURIComponent(new URL(url).pathname)
  } catch {}
  const hay = new Set([...words(firstPagesText), ...words(file)])
  // Also match words glued together in file names ("powergrid", "duneimperium").
  const glued = words(file).join('') + ' ' + file.toLowerCase().replace(/[^a-z0-9]/g, '')
  return names.some((name) => {
    const w = [...new Set(words(name))]
    if (w.length === 0) return false
    const hits = w.filter((x) => hay.has(x) || glued.includes(x)).length
    return hits >= Math.ceil(w.length / 2)
  })
}
