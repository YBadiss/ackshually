// Port of Core's RetrievalText / PageIndex / PageSelection: BM25 over the PDF text layer so a request can send
// only the relevant pages (docs/speed-report.md).

const stopWords = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'so', 'of', 'to', 'in', 'on', 'at', 'by', 'for',
  'with', 'from', 'into', 'onto', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'it',
  'its', 'this', 'that', 'these', 'those', 'there', 'their', 'they', 'them', 'he', 'she', 'his', 'her',
  'you', 'your', 'yours', 'we', 'us', 'our', 'i', 'me', 'my', 'mine', 'im', 'do', 'does', 'did', 'doing',
  'have', 'has', 'had', 'can', 'could', 'will', 'would', 'should', 'shall', 'may', 'might', 'must',
  'not', 'no', 'yes', 'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how', 'all', 'any',
  'each', 'other', 'some', 'such', 'only', 'own', 'same', 'than', 'too', 'very', 'just', 'also', 'now',
  'up', 'down', 'out', 'about', 'over', 'again', 'still', 'anyway', 'ok', 'okay', 'wait', 'gotta', 'gonna',
  'get', 'got', 'let', 'lets', 's', 't', 'd', 'll', 're', 've', 'don', 'doesn', 'isn', 'aren', "can't",
  'dont', 'cant', 'like', 'one', 'two', 'thing', 'stuff', 'guy', 'even', 'though', 'both', 'already',
])

const synonyms: Record<string, string[]> = {
  guys: ['warrior', 'piece', 'unit', 'troop'],
  fight: ['combat', 'battle', 'conflict'],
  attack: ['battle', 'combat', 'attacker'],
  spot: ['clearing', 'space', 'location', 'city'],
  tie: ['tied', 'tiebreaker'],
  tied: ['tie', 'tiebreaker'],
  win: ['winner', 'victory', 'wins'],
  wins: ['winner', 'victory'],
  points: ['victory', 'score', 'vp'],
  money: ['coin', 'coins', 'money', 'elektro', 'solari', 'gold'],
  pay: ['cost', 'spend'],
  cost: ['pay', 'spend'],
  chill: ['pass'],
  skip: ['pass'],
  dump: ['discard', 'place'],
  throw: ['place', 'put'],
  put: ['place'],
  owns: ['rule', 'rules', 'control'],
  own: ['rule', 'rules', 'control'],
  walk: ['move', 'movement'],
  leave: ['move', 'movement'],
  end: ['end', 'over'],
  over: ['end'],
  good: ['reward', 'first'],
  start: ['first', 'begin'],
  later: ['first', 'round'],
}

/** Case, diacritic and width folding (Foundation's `folding(options:)`). */
const fold = (s: string): string => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
const isLetterOrNumber = (c: string): boolean => /[\p{L}\p{N}]/u.test(c)
const isNumber = (c: string): boolean => /\p{N}/u.test(c)
const len = (s: string): number => [...s].length

export function terms(s: string): string[] {
  const folded = fold(s).replace(/’/g, "'")
  const out: string[] = []
  let cur = ''
  const flush = (): void => {
    const w = cur.replace(/'/g, '')
    cur = ''
    if (!w || stopWords.has(w)) return
    if (len(w) < 2 && ![...w].every(isNumber)) return
    out.push(stem(w))
  }
  for (const ch of folded) {
    if (isLetterOrNumber(ch) || ch === "'") cur += ch
    else flush()
  }
  flush()
  return out
}

export function indexTerms(s: string): string[] {
  const t = terms(s)
  if (t.length <= 1) return t
  const out = [...t]
  for (let i = 1; i < t.length; i++) out.push(`${t[i - 1]}_${t[i]}`)
  return out
}

export function words(s: string): string[] {
  return fold(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

export function stem(w: string): string {
  let s = [...w]
  const has = (suf: string): boolean => s.join('').endsWith(suf)
  const strip = (suf: string, minStem = 3): boolean => {
    const n = len(suf)
    if (!has(suf) || s.length - n < minStem) return false
    s = s.slice(0, s.length - n)
    return true
  }
  if (strip('ies')) s.push('y')
  else if (strip('sses')) s.push('s', 's')
  else if (has('s') && !has('ss') && !has('us') && !has('is') && s.length > 3) s.pop()
  let stripped = strip('ing')
  if (!stripped && has('ed')) {
    stripped = strip('ed')
    if (!stripped) s.pop()
  }
  if (stripped) {
    const last = s[s.length - 1]
    if (last && s.length >= 4 && s[s.length - 2] === last && !'lsz'.includes(last)) s.pop()
    if (has('e') && s.length > 3) s.pop()
  } else if (has('e') && s.length > 3) {
    s.pop()
  }
  strip('ly', 4)
  return s.join('')
}

export type Query = Map<string, number>

export class PageIndex {
  readonly pageCount: number
  readonly termFreqs: Map<string, number>[]
  readonly lengths: number[]
  readonly docFreq = new Map<string, number>()
  readonly avgLength: number
  k1 = 1.2
  b = 0.75

  constructor(pageTexts: string[], headings: string[] = [], headingBoost = 3) {
    this.pageCount = pageTexts.length
    this.termFreqs = []
    this.lengths = []
    pageTexts.forEach((t, i) => {
      const ts = indexTerms(t)
      const tf = new Map<string, number>()
      for (const x of ts) tf.set(x, (tf.get(x) ?? 0) + 1)
      if (i < headings.length) for (const x of terms(headings[i]!)) tf.set(x, (tf.get(x) ?? 0) + headingBoost)
      for (const x of tf.keys()) this.docFreq.set(x, (this.docFreq.get(x) ?? 0) + 1)
      this.termFreqs.push(tf)
      this.lengths.push(ts.length)
    })
    const total = this.lengths.reduce((a, b) => a + b, 0)
    this.avgLength = pageTexts.length === 0 ? 1 : Math.max(1, total / pageTexts.length)
  }

  static queryTerms(question: string, history: string[] = []): Query {
    const q: Query = new Map()
    const add = (text: string, weight: number): void => {
      for (const t of indexTerms(text)) {
        if (t.split('_').some((p) => p.length > 0 && [...p].every(isNumber))) continue
        q.set(t, Math.max(q.get(t) ?? 0, weight))
      }
      for (const w of words(text)) {
        for (const syn of synonyms[w] ?? []) for (const t of terms(syn)) q.set(t, Math.max(q.get(t) ?? 0, weight * 0.5))
      }
    }
    for (const h of history) add(h, 0.5)
    add(question, 1)
    return q
  }

  scores(query: Query): number[] {
    const n = this.pageCount
    return Array.from({ length: n }, (_, i) => {
      let s = 0
      const l = this.lengths[i]!
      for (const [term, w] of query) {
        const f = this.termFreqs[i]!.get(term)
        if (!f) continue
        const df = this.docFreq.get(term) ?? 0
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
        s += (w * idf * f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * l) / this.avgLength))
      }
      return s
    })
  }

  select(question: string, history: string[], pinned: number[], o: PageSelectionOptions): PageSelection {
    if (this.pageCount === 0) return fullSelection(0, 'empty document')
    const s = this.scores(PageIndex.queryTerms(question, history))
    const ranked = s
      .map((v, i) => [v, i] as const)
      .filter(([v]) => v > 0)
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .map(([, i]) => i + 1)
    const sorted = [...s].sort((a, b) => a - b)
    const top = sorted[sorted.length - 1] ?? 0
    const median = sorted[Math.floor(sorted.length / 2)]!
    const confidence = top > 0 ? (top - median) / top : 0
    const pins = pinned.filter((p) => p >= 1 && p <= this.pageCount)
    if (ranked.length === 0) return fullSelection(this.pageCount, 'no keyword hits')
    if (confidence < o.minConfidence) {
      return { ...fullSelection(this.pageCount, `low retrieval confidence ${confidence.toFixed(2)}`), ranked, confidence }
    }
    const chosen: number[] = []
    const add = (p: number): void => {
      if (p < 1 || p > this.pageCount || chosen.includes(p)) return
      if (o.maxPages !== null && chosen.length >= o.maxPages + pins.length) return
      chosen.push(p)
    }
    pins.forEach(add)
    const tops = ranked.slice(0, Math.max(1, o.topK))
    tops.forEach(add)
    if (o.neighbors > 0) {
      for (const p of tops) {
        for (let d = 1; d <= o.neighbors; d++) {
          add(p + d)
          add(p - d)
        }
      }
    }
    const pages = chosen.sort((a, b) => a - b)
    if (pages.length >= o.fullIfCoverage * this.pageCount) {
      return {
        ...fullSelection(this.pageCount, `selection covers ${pages.length}/${this.pageCount} pages`),
        ranked,
        confidence,
        pinned: pins,
      }
    }
    return { pages, pageCount: this.pageCount, ranked, pinned: pins, confidence, isFullDocument: false, reason: null }
  }
}

export interface PageSelectionOptions {
  topK: number
  neighbors: number
  maxPages: number | null
  fullIfCoverage: number
  minConfidence: number
  fallbackOnNotCovered: boolean
  representation: 'pdf' | 'text'
}

export const defaultSelectionOptions = (o: Partial<PageSelectionOptions> = {}): PageSelectionOptions => ({
  topK: 4,
  neighbors: 0,
  maxPages: null,
  fullIfCoverage: 0.75,
  minConfidence: 0,
  fallbackOnNotCovered: true,
  representation: 'pdf',
  ...o,
})

/** Answers through the rulebook index (docs/index-report.md): the whole text when the books are short, else the
 *  pages the router picks (plus BM25's best), as text with figure notes; a PDF retry when that says not_covered. */
export interface IndexAnswerOptions {
  /** Books whose text (and figure notes) is at most this many tokens go whole, as text: one cached block, shared
   *  by every conversation on them, no router, no missed page. */
  wholeTextTokens: number
  /** Pages the router may pick. */
  routedPages: number
  /** BM25's best pages added to the router's. */
  keywordPages: number
  /** On not_covered: re-ask with a PDF (the whole book when it can be sent, else a wider excerpt). */
  fallbackOnNotCovered: boolean
  /** Pages of that wider excerpt, at most. */
  fallbackPages: number
  /** On not_covered, before the PDF: the pages sent so far widened to this many, as text added to the question
   *  (the conversation before it stays cached). 0: straight to the PDF. */
  widerRetryPages: number
  /** The same, when the whole text was sent: this many pages as PDF, for their pictures. */
  figurePages: number
  /** When one book that can be sent whole goes as its PDF (pictures and layout) rather than as text. `photos`: when
   *  the conversation has a photo, to compare it with the book's pictures; otherwise text, half the cost of a first
   *  question and as right (docs/decisions/2026-12-31-books-as-text.md). */
  singleBookAsPDF: 'always' | 'photos' | 'never'
  /** Books with more pages are never sent whole as PDF, whatever the reason: a 283-page one cost $2.42 a question. */
  wholePDFPages: number
}

export const defaultIndexOptions = (o: Partial<IndexAnswerOptions> = {}): IndexAnswerOptions => ({
  wholeTextTokens: 110_000,
  routedPages: 5,
  keywordPages: 2,
  fallbackOnNotCovered: true,
  fallbackPages: 12,
  widerRetryPages: 28,
  figurePages: 6,
  singleBookAsPDF: 'photos',
  wholePDFPages: 60,
  ...o,
})

export type PageSelectionMode =
  | { kind: 'full' }
  | { kind: 'automatic'; options: PageSelectionOptions }
  | { kind: 'pages'; pages: number[]; representation: 'pdf' | 'text' }
  | { kind: 'index'; options: IndexAnswerOptions }

export interface PageSelection {
  pages: number[]
  pageCount: number
  ranked: number[]
  pinned: number[]
  confidence: number
  isFullDocument: boolean
  reason: string | null
}

export function fullSelection(pageCount: number, reason: string | null = null): PageSelection {
  return {
    pages: Array.from({ length: Math.max(pageCount, 1) }, (_, i) => i + 1),
    pageCount,
    ranked: [],
    pinned: [],
    confidence: 1,
    isFullDocument: true,
    reason,
  }
}

export const originalPage = (s: PageSelection, excerptPage: number): number | null =>
  excerptPage >= 1 && excerptPage <= s.pages.length ? s.pages[excerptPage - 1]! : null

/** Page number the model wrote → original page (it may have counted excerpt positions). */
export function resolveModelPage(s: PageSelection, p: number): number {
  if (s.isFullDocument || s.pages.includes(p)) return p
  return originalPage(s, p) ?? p
}

export function excerptNote(s: PageSelection, title: string, fullDocumentFollows = true): string {
  const list = s.pages.map((p, i) => `excerpt page ${i + 1} = rulebook page ${p}`).join(', ')
  const pages = s.pages.join(', ')
  return (
    `The attached document is an EXCERPT of the rulebook "${title}" (${s.pageCount} pages in full): only the ` +
    `pages most relevant to the question were sent. It contains rulebook pages ${pages} ` +
    `(${list}). In evidence, cite the RULEBOOK page number (the physical page index in the full rulebook file, ` +
    `i.e. one of ${pages}), never the position inside the excerpt. ` +
    `Use "inferred" only when the ruling follows from rules that ARE on these pages. If a rule you need is not ` +
    `on these pages (for example the general rule for the action asked about), set confidence to "not_covered" ` +
    `instead of guessing${fullDocumentFollows ? ': the full rulebook will then be checked' : ''}.`
  )
}

/** The note for the pages a follow-up adds (the first turn's carry `excerptNote`): `seen` is every rulebook page
 *  the conversation has sent so far, these included. */
export function addedPagesNote(s: PageSelection, seen: number[], title: string, fullDocumentFollows = true): string {
  const list = s.pages.map((p, i) => `excerpt page ${i + 1} = rulebook page ${p}`).join(', ')
  return (
    `More of the rulebook "${title}" for this question: the attached excerpt holds rulebook pages ` +
    `${s.pages.join(', ')} (${list}). With the excerpts sent earlier in this conversation, you have rulebook pages ` +
    `${seen.join(', ')}. In evidence, cite the RULEBOOK page number, never the position inside an excerpt. ` +
    `If a rule you need is not on these pages, set confidence to "not_covered" instead of guessing` +
    `${fullDocumentFollows ? ': the full rulebook will then be checked' : ''}.`
  )
}
