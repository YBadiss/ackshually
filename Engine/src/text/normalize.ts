// Port of Core's NormalizedText: NFKD compatibility (ligatures ﬁ → fi), case and diacritic folding, then only
// letters and digits. Whitespace, line breaks, hyphenation and punctuation vanish, so "dis-\ncard all  unused"
// matches "discard all unused".

export interface NormalizedText {
  /** Normalized characters as code points (fast comparison). */
  chars: Int32Array
  /** Index of the source character (in the input array) for each normalized char. */
  origin: Int32Array
}

const keep = /[\p{Alphabetic}\p{N}]/u
const mark = /\p{M}/gu
const foldCache = new Map<string, number[]>()

/** Folded, kept code points for one source character. */
function fold(c: string): number[] {
  let f = foldCache.get(c)
  if (f) return f
  // NFKD, drop combining marks (diacritics), case fold (lowercase plus the full folds that change length).
  const s = c.normalize('NFKD').replace(mark, '').toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ')
  f = []
  for (const ch of s) if (keep.test(ch)) f.push(ch.codePointAt(0)!)
  foldCache.set(c, f)
  return f
}

/** `source`: one entry per character (a page's `chars`, or a quote split into code points). */
export function normalize(source: readonly string[]): NormalizedText {
  const chars: number[] = []
  const origin: number[] = []
  for (let i = 0; i < source.length; i++) {
    for (const c of fold(source[i]!)) {
      chars.push(c)
      origin.push(i)
    }
  }
  return { chars: Int32Array.from(chars), origin: Int32Array.from(origin) }
}

export const normalizeString = (s: string): NormalizedText => normalize([...s])

/** Source-character range [start, end) covered by normalized range [lo, hi). */
export function originalRange(n: NormalizedText, lo: number, hi: number): [number, number] {
  return [n.origin[lo]!, n.origin[hi - 1]! + 1]
}

/** Normalized chars that start a word: the first one, and any that follow dropped characters. */
export function wordStarts(n: NormalizedText): boolean[] {
  const out: boolean[] = new Array(n.chars.length)
  for (let i = 0; i < n.chars.length; i++) out[i] = i === 0 || n.origin[i]! > n.origin[i - 1]! + 1
  return out
}
