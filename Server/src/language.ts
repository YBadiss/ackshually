// A rulebook's language (#102), detected once per book from its text layer (after OCR for a scanned book): counts of
// each language's common words, page by page. No model call and no dependency: rulebooks are long, plain prose, so
// a few hundred function words are plenty, and the result only has to tell French from German from English.
//
// `language` is an ISO 639-1 code, "multi" for a book written in several languages (a multilingual rulebook with one
// section per language), or null when there isn't enough text to tell (an image-only book, OCR still running).

export type BookLanguage = string | null

/** Function words and rulebook words that are common in one language and rare in the others. Words shared by two
 *  of these languages ("de", "die", "en", "e", "que", "is", "to"…) are left out. */
const words: Record<string, string> = {
  en: 'the and of you your that with this are each player players turn card cards when if can from any one be it its their they them have has must may which then would will there these those other another until only also after before into than all',
  fr: 'le la les des du et est vous votre vos une pour dans avec qui sur au aux joueur joueurs tour carte cartes chaque peut ne pas sont ou cette ces leur leurs doit peuvent lorsque si puis ainsi être fois tous toutes autre',
  de: 'der das und ist du dein deine deinen ein eine einen einem mit für auf den dem nicht sich von zu im wird spieler karte karten jeder jede kann oder wenn werden musst darf dann alle auch noch nur zum zur bei aus nach diese dieser',
  es: 'el los las del y es una por con para se su sus al jugador jugadores turno carta cartas cada puede más debe pueden cuando si este esta estos otro otra también hasta sobre todos',
  it: 'il lo gli della delle dei di è una per con che si sono nel nella alla al giocatore giocatori turno carta carte ogni può non deve possono quando questo questa altro altra anche tutti tutte',
  nl: 'het een van je jouw jij met voor op niet dat worden wordt speler spelers beurt kaart kaarten elke kan zijn moet mag als dan ook alle deze naar bij uit nog tot',
  pt: 'o os da do das dos um uma com para não seu sua seus suas jogador jogadores turno carta cartas cada pode mais deve podem quando se este esta também até sobre todos',
  pl: 'w z na się nie jest że gracz gracze gracza karta karty kart każdy może lub oraz od jego ich jeśli gdy który która które być ten ta tylko',
}

const lexicon = new Map<string, string>()
for (const [lang, list] of Object.entries(words)) {
  for (const w of list.split(' ')) {
    // A word listed for two languages counts for neither.
    lexicon.set(w, lexicon.has(w) && lexicon.get(w) !== lang ? '' : lang)
  }
}

export const detectableLanguages = Object.keys(words)

/** Common-word hits per language in `text`. */
function hits(text: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const m of text.toLowerCase().matchAll(/\p{L}+/gu)) {
    const lang = lexicon.get(m[0])
    if (lang) counts.set(lang, (counts.get(lang) ?? 0) + 1)
  }
  return counts
}

/** The language of one stretch of text, or null when it has too few common words or two languages are close. */
export function textLanguage(text: string, minHits = 8): string | null {
  const ranked = [...hits(text)].sort((a, b) => b[1] - a[1])
  const [first, second] = ranked
  if (!first || first[1] < minHits) return null
  if (second && second[1] * 2 > first[1]) return null
  return first[0]
}

/**
 * The book's language from its pages' text. Each page with enough text votes; a language with at least 75% of the
 * votes is the book's, and a book whose second language has 15% or more (and two pages at least) is "multi".
 * A short book whose pages are each too thin to vote is judged on all its text at once.
 */
export function detectLanguage(pageTexts: string[]): BookLanguage {
  const votes = new Map<string, number>()
  let voted = 0
  for (const t of pageTexts) {
    const lang = textLanguage(t)
    if (!lang) continue
    votes.set(lang, (votes.get(lang) ?? 0) + 1)
    voted++
  }
  if (voted === 0) return textLanguage(pageTexts.join('\n'))
  const ranked = [...votes].sort((a, b) => b[1] - a[1])
  const [first, second] = ranked as [[string, number], [string, number] | undefined]
  if (first[1] / voted >= 0.75) return first[0]
  if (second && second[1] >= 2 && second[1] / voted >= 0.15) return 'multi'
  return first[0]
}

/** "fr", "fr-FR", "FR" → "fr"; anything that isn't a language code → null. */
export function languageCode(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const code = v.trim().toLowerCase().split(/[-_]/)[0] ?? ''
  return /^[a-z]{2}$/.test(code) ? code : null
}

/** A language code, or "multi"; else null (a Find Online row's language, an override from the app). */
export function bookLanguage(v: unknown): BookLanguage {
  if (typeof v === 'string' && v.trim().toLowerCase() === 'multi') return 'multi'
  return languageCode(v)
}

/** "fr" → "French" (for the search prompt). */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}
