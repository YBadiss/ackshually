import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request as httpRequest, type IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { BlockList, isIP } from 'node:net'
import { open, rm } from 'node:fs/promises'

// The server downloads the rulebooks a search found, to check them and show their first page (finder.ts). Guarded, as
// these addresses come from the web:
//   - http(s) only, default ports only, no credentials in the URL, never a rehost or login-only site;
//   - every address a host resolves to must be public (no loopback, private, link-local, CGNAT, multicast…). The
//     check runs inside the socket's DNS lookup, so the address checked is the one connected to (no rebinding);
//     IP literals are checked directly;
//   - at most `maxRedirects` redirects, each checked like the first URL; one overall timeout;
//   - the body goes to a file, up to `maxBytes`, and must start like a PDF (`%PDF-` in its first 1 KB).

/** Why a file was left out: a short code, for the log. */
export type RefusedReason = 'bad_url' | 'blocked_host' | 'blocked_address' | 'timeout' | 'unreachable' | 'redirects' | 'status' | 'too_big' | 'not_pdf' | 'cut_off' | 'twice'

export class Refused extends Error {
  readonly reason: RefusedReason
  constructor(reason: RefusedReason, detail = '') {
    super(detail ? `${reason}: ${detail}` : reason)
    this.reason = reason
  }
}

/** Sites that only copy other people's files, or ask to sign in before a download. */
// prettier-ignore
const blockedHosts = [
  'scribd.com', 'docdroid.net', 'dokumen.pub', 'documents.pub', 'pdfcoffee.com', 'yumpu.com', 'issuu.com',
  'archive.org', '1library.net', 'studylib.net', 'vdocuments.net', 'vdocuments.mx', 'pdfslide.net', 'fliphtml5.com',
  'idoc.pub', 'kupdf.net', 'pdfroom.com', 'manualslib.com', 'manualzz.com', 'slideshare.net', 'academia.edu',
  'coursehero.com', 'studocu.com', 'docplayer.net', 'docplayer.fr', 'docplayer.org', 'docplayer.es', 'docplayer.it',
  'calameo.com', 'dokumen.tips', 'pdfhost.io', 'drive.google.com', 'drive.usercontent.google.com', 'docs.google.com', 'dropbox.com',
  'dropboxusercontent.com', 'mediafire.com', 'mega.nz', 'box.com', 'onedrive.live.com', '1drv.ms', 'wetransfer.com',
  'reddit.com', 'redd.it', 'imgur.com', 'geekdo-files.com', 'geekdo-static.com', 'ultraboardgames.com',
  'boardgamegeek.com',
]

/** Where some publishers keep their own files: fine for a link on our list, which was looked at; anyone's copy in a search. */
const sharedHosts = ['dropbox.com', 'dropboxusercontent.com', 'drive.google.com', 'drive.usercontent.google.com']

const isOn = (host: string, hosts: string[]): boolean => hosts.some((b) => host === b || host.endsWith(`.${b}`))

export const isBlockedHost = (host: string, listed = false): boolean => isOn(host, blockedHosts) && !(listed && isOn(host, sharedHosts))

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
  /** Nobody waits for it any more: stop downloading. */
  signal?: AbortSignal
  /** The link is on our own list: a publisher's Dropbox or Google Drive is fine. */
  listed?: boolean
}

/** Checks a URL before any connection: scheme, port, credentials, blocked hosts, IP literals. */
export function checkURL(raw: string, allowed: (a: string) => boolean = isPublicAddress, listed = false): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Refused('bad_url')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Refused('bad_url', url.protocol)
  if (url.username || url.password) throw new Refused('bad_url', 'credentials')
  if (url.port && allowed === isPublicAddress) throw new Refused('bad_url', `port ${url.port}`)
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (isBlockedHost(host, listed)) throw new Refused('blocked_host', host)
  const literal = host.replace(/^\[|\]$/g, '')
  if (isIP(literal) && !allowed(literal)) throw new Refused('blocked_address', literal)
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/.test(host) && allowed === isPublicAddress) throw new Refused('blocked_address', host)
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
        headers: { 'user-agent': 'ackshually-rulebooks/1.0', accept: 'application/pdf,*/*;q=0.5' },
        lookup: guardedLookup(allowed) as never,
        signal,
      },
      resolve,
    )
    req.on('error', reject)
    req.end()
  })
}

/** Downloads the PDF at `raw` into `file`; a `Refused` when it can't be had, and then no file is left. */
export async function downloadPDF(raw: string, file: string, o: DownloadOptions): Promise<void> {
  const allowed = o.isAllowedAddress ?? isPublicAddress
  const timeout = AbortSignal.timeout(o.timeoutMs)
  const signal = o.signal ? AbortSignal.any([timeout, o.signal]) : timeout
  let url = checkURL(raw, allowed, o.listed)
  for (let hop = 0; ; hop++) {
    let res: IncomingMessage
    try {
      res = await get(url, allowed, signal)
    } catch (e) {
      if ((e as { code?: string }).code === 'EBLOCKED') throw new Refused('blocked_address', url.hostname)
      throw new Refused(signal.aborted ? 'timeout' : 'unreachable', String(e))
    }
    const status = res.statusCode ?? 0
    if (status >= 300 && status < 400 && res.headers.location) {
      res.destroy()
      if (hop >= o.maxRedirects) throw new Refused('redirects')
      let next: string
      try {
        next = new URL(res.headers.location, url).toString()
      } catch {
        throw new Refused('bad_url', 'redirect')
      }
      url = checkURL(next, allowed, o.listed)
      continue
    }
    if (status !== 200) {
      res.destroy()
      throw new Refused('status', String(status))
    }
    if (Number(res.headers['content-length'] ?? 0) > o.maxBytes) {
      res.destroy()
      throw new Refused('too_big')
    }
    return save(res, file, o.maxBytes, signal)
  }
}

async function save(res: IncomingMessage, file: string, maxBytes: number, signal: AbortSignal): Promise<void> {
  const out = await open(file, 'w', 0o600)
  let head: Buffer | null = Buffer.alloc(0)
  let size = 0
  try {
    for await (const chunk of res as AsyncIterable<Buffer>) {
      size += chunk.length
      if (size > maxBytes) throw new Refused('too_big')
      if (head) {
        head = Buffer.concat([head, chunk])
        // Stop early on a web page or anything else that isn't a PDF.
        if (head.length >= 1024) {
          if (!isPDF(head)) throw new Refused('not_pdf')
          head = null
        }
      }
      await out.write(chunk)
    }
    if (head && !isPDF(head)) throw new Refused('not_pdf')
    await out.close()
  } catch (e) {
    res.destroy()
    await out.close().catch(() => {})
    await rm(file, { force: true })
    if (e instanceof Refused) throw e
    throw new Refused(signal.aborted ? 'timeout' : 'cut_off', String(e))
  }
}

/** `%PDF-` within the first 1 KB (the spec allows leading junk). */
export function isPDF(bytes: Uint8Array): boolean {
  const head = Buffer.from(bytes.subarray(0, 1024)).toString('latin1')
  return head.includes('%PDF-')
}
