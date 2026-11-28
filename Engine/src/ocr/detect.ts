import type { PageText } from '../pdf/page.ts'

// Which pages need OCR (spec S2, #56): pages with no text layer (scans, photos, image-only exports), text drawn as
// outlines, and text layers that aren't real (glyphs mapped to the wrong characters, a few stray words over a
// scanned page). Measured on the page's own text and on its ink: a blank page or a picture with no text needs
// nothing.

export interface PageCheck {
  page: number
  /** Letters and digits in the text layer. */
  letters: number
  /** Share of the page's pixels that are dark, at low resolution (0–1). */
  ink: number
  needsOcr: boolean
  reason: 'text' | 'blank' | 'no text' | 'unreadable text' | 'mostly image'
}

const letter = /[\p{L}\p{N}]/u
const vowel = /[aeiouyàâäéèêëîïôöùûüœæåøáíóú]/i
const space = /\s/u

/** Thresholds. A text page at 9–11 pt has 1,500–4,000 letters and 4–10% ink. */
export const detectLimits = {
  /** Under this much ink the page is blank (a white page, a page number). */
  blankInk: 0.003,
  /** Fewer letters than this: no text layer worth the name. */
  minLetters: 40,
  /** A text layer with more symbols than this (of its non-space characters) is mis-mapped glyphs. */
  maxSymbolShare: 0.35,
  /** Real text in Latin scripts has 30–45% vowels among its letters; mis-mapped glyphs are far off. */
  minVowelShare: 0.18,
  maxVowelShare: 0.7,
  /** A page this dark with fewer letters than `fewLetters` is mostly a picture of text (a scan with a caption). */
  imageInk: 0.08,
  fewLetters: 250,
}

export function checkPage(page: number, text: PageText, ink: number, l = detectLimits): PageCheck {
  let letters = 0
  let symbols = 0
  let vowels = 0
  let latin = 0
  for (const c of text.chars) {
    if (space.test(c)) continue
    if (letter.test(c)) {
      letters++
      if (/[\p{Script=Latin}]/u.test(c)) {
        latin++
        if (vowel.test(c)) vowels++
      }
    } else symbols++
  }
  const base = { page, letters, ink }
  if (ink < l.blankInk) return { ...base, needsOcr: false, reason: 'blank' }
  if (letters < l.minLetters) return { ...base, needsOcr: true, reason: 'no text' }
  const vowelShare = latin > 0 ? vowels / latin : 0.4
  if (symbols / (letters + symbols) > l.maxSymbolShare || (latin >= l.minLetters && (vowelShare < l.minVowelShare || vowelShare > l.maxVowelShare))) {
    return { ...base, needsOcr: true, reason: 'unreadable text' }
  }
  if (ink > l.imageInk && letters < l.fewLetters) return { ...base, needsOcr: true, reason: 'mostly image' }
  return { ...base, needsOcr: false, reason: 'text' }
}

/** Share of pixels that aren't paper (darker than light gray) in a low-resolution grayscale image: at 36 dpi a line
 *  of body text blurs to mid-grays. */
export function inkShare(gray: Uint8Array): number {
  let dark = 0
  for (let i = 0; i < gray.length; i++) if (gray[i]! < 200) dark++
  return gray.length ? dark / gray.length : 0
}
