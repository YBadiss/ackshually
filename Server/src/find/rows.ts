// Find Online (#57): the rows a rulebook search returns, and the rules the server enforces on them.
//
// The model writes one JSON object per line once it has searched. Each line is parsed and checked here before it
// reaches the app, so the rules don't depend on the model following them:
//   - http(s) URLs only, no credentials in the URL;
//   - never a rehost, file locker or document-sharing site (`blockedHosts`);
//   - a link only to a site the model actually saw in its search or fetch results (no guessed URLs);
//   - any other site may be listed (a retailer, a rules site; #102, owner's rule 2026-12-01): `isOfficial` says
//     whether the model judged it the publisher's own file, for the app to tick, and never filters;
//   - BoardGameGeek is a link to the game's page, never a download (its files need a login).
// `sourceDomain` is always taken from the URL, never from the model.

import { bookLanguage } from '../language.ts'

export type Role = 'core' | 'add_on'

export interface FoundRow {
  /** The base game's name ("Root" for Riverfolk's rules too): the app groups the books under it (S14). */
  game: string | null
  title: string
  role: Role
  url: string
  /** The URL's host without `www.`. */
  sourceDomain: string
  /** "Oct 2025", "2nd edition", "v1.2"; null when unknown. */
  version: string | null
  /** ISO 639-1 ("en"), or "multi"; null when unknown. */
  language: string | null
  /** The model judged it the publisher's (or localiser's) own file, wherever it's hosted: the app ticks it. Information,
   *  not a filter (#102). */
  isOfficial: boolean
  /** False when a newer version of the same book exists (the note says which). */
  isCurrent: boolean
  /** A PDF the server can fetch. False: a page to open in the browser (BoardGameGeek, a publisher page). */
  downloadable: boolean
  note: string | null
}

/** Rehosts, file lockers and document-sharing sites: never a source, whatever the model says. */
export const blockedHosts = [
  'scribd.com',
  'docdroid.net',
  'dokumen.pub',
  'documents.pub',
  'pdfcoffee.com',
  'yumpu.com',
  'issuu.com',
  'archive.org',
  '1library.net',
  'studylib.net',
  'vdocuments.net',
  'vdocuments.mx',
  'pdfslide.net',
  'fliphtml5.com',
  'idoc.pub',
  'kupdf.net',
  'pdfroom.com',
  'manualslib.com',
  'manualzz.com',
  'slideshare.net',
  'academia.edu',
  'coursehero.com',
  'studocu.com',
  'docplayer.net',
  'docplayer.fr',
  'docplayer.org',
  'docplayer.es',
  'docplayer.it',
  'calameo.com',
  'dokumen.tips',
  'pdfhost.io',
  'drive.google.com',
  'docs.google.com',
  'dropbox.com',
  'dropboxusercontent.com',
  'mediafire.com',
  'mega.nz',
  'box.com',
  'onedrive.live.com',
  '1drv.ms',
  'wetransfer.com',
  'reddit.com',
  'redd.it',
  'imgur.com',
  'geekdo-files.com',
  'geekdo-static.com',
  'ultraboardgames.com',
]

const bggHosts = ['boardgamegeek.com']

export const hostOf = (url: URL): string => url.hostname.toLowerCase().replace(/^www\./, '')

/** `host` is `domain` or one of its subdomains. */
export const onDomain = (host: string, domain: string): boolean => host === domain || host.endsWith('.' + domain)

export const isBlockedHost = (host: string): boolean => blockedHosts.some((d) => onDomain(host, d))

export type RowCheck = { row: FoundRow } | { rejected: string }

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  return s ? s.slice(0, max) : null
}

function role(v: unknown): Role {
  const s = typeof v === 'string' ? v.toLowerCase().replace(/[^a-z]/g, '') : ''
  return s === 'addon' || s === 'expansion' || s === 'add' ? 'add_on' : 'core'
}

/**
 * One row from the model, checked. `seen` is every tool result of the search (search results, fetched pages and
 * their links), lowercased: a download's host must appear in it.
 */
export function checkRow(raw: unknown, seen: string): RowCheck {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { rejected: 'not an object' }
  const r = raw as Record<string, unknown>
  const title = str(r.title, 200)
  if (!title) return { rejected: 'no title' }
  let url: URL
  try {
    url = new URL(typeof r.url === 'string' ? r.url.trim() : '')
  } catch {
    return { rejected: 'bad url' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { rejected: 'not http(s)' }
  if (url.username || url.password) return { rejected: 'credentials in url' }
  url.hash = ''
  const host = hostOf(url)
  if (isBlockedHost(host)) return { rejected: 'rehost' }
  if (!seen.includes(host)) return { rejected: 'unseen host' }

  const base = {
    game: str(r.game, 100),
    title,
    role: role(r.role),
    url: url.toString(),
    sourceDomain: host,
    version: str(r.version, 60),
    language: bookLanguage(r.language),
    isCurrent: r.isCurrent !== false,
    note: str(r.note, 200),
  }
  if (bggHosts.some((d) => onDomain(host, d))) return { row: { ...base, isOfficial: false, downloadable: false } }
  return { row: { ...base, isOfficial: r.isOfficial === true, downloadable: r.kind !== 'page' } }
}

/** Splits the model's text into lines and turns each JSON line into a checked row; other lines are ignored. */
export class RowLineParser {
  private buffer = ''
  private readonly urls = new Set<string>()
  readonly rejected: { reason: string; line: string }[] = []
  private readonly maxRows: number
  private count = 0

  constructor(maxRows = 24) {
    this.maxRows = maxRows
  }

  /** Text as it streams; `seen()` is read when a line completes, so it includes every result so far. */
  push(text: string, seen: () => string): FoundRow[] {
    this.buffer += text
    const out: FoundRow[] = []
    let nl: number
    while ((nl = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, nl)
      this.buffer = this.buffer.slice(nl + 1)
      const row = this.line(line, seen)
      if (row) out.push(row)
    }
    return out
  }

  /** A line break between text blocks that a tool call separated (not between blocks a citation split). */
  breakLine(): void {
    if (this.buffer && !this.buffer.endsWith('\n')) this.buffer += '\n'
  }

  finish(seen: () => string): FoundRow[] {
    const rest = this.buffer
    this.buffer = ''
    const row = this.line(rest, seen)
    return row ? [row] : []
  }

  private line(raw: string, seen: () => string): FoundRow | null {
    // Tolerate list markers, trailing commas and code fences around otherwise valid lines.
    const line = raw.trim().replace(/^[-*]\s+/, '').replace(/,$/, '')
    if (!line.startsWith('{')) return null
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      this.rejected.push({ reason: 'bad json', line: line.slice(0, 300) })
      return null
    }
    const c = checkRow(parsed, seen())
    if ('rejected' in c) {
      this.rejected.push({ reason: c.rejected, line: line.slice(0, 300) })
      return null
    }
    if (this.urls.has(c.row.url) || this.count >= this.maxRows) return null
    this.urls.add(c.row.url)
    this.count++
    return c.row
  }
}
