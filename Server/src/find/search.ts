import { HttpError } from '../engine.ts'

// A web search for a game's rulebooks (Brave Search): PDFs only, in the player's language. Its terms don't allow keeping
// results, so only the files someone looks at stay, for as long as the search is on screen (finder.ts).

export interface Result {
  title: string
  url: string
}

/** What one search costs: https://api-dashboard.search.brave.com/documentation/pricing (December 2026). */
export const SEARCH_USD = 0.005

const inLanguage: Record<string, { rules: string; country: string }> = {
  en: { rules: 'board game rules', country: 'US' },
  fr: { rules: 'règles du jeu', country: 'FR' },
}

/** The search for a game's name: the name can't add operators of its own (`site:`, `-word`, quotes). */
export function searchQuery(game: string, language: string): string {
  const name = game.replace(/["():]/g, ' ').replace(/(^|\s)[-+]+/g, '$1').replace(/\s+/g, ' ').trim()
  return `${name} ${(inLanguage[language] ?? inLanguage.en!).rules} filetype:pdf`
}

export async function searchWeb(o: { apiKey: string; baseURL: string }, game: string, language: string, signal: AbortSignal): Promise<Result[]> {
  const known = inLanguage[language] ? language : 'en'
  const query = new URLSearchParams({ q: searchQuery(game, known), search_lang: known, country: inLanguage[known]!.country, count: '10' })
  let body: { web?: { results?: unknown } }
  try {
    const r = await fetch(`${o.baseURL}/res/v1/web/search?${query}`, { headers: { accept: 'application/json', 'x-subscription-token': o.apiKey }, signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) })
    if (!r.ok) throw new Error(`status ${r.status}`)
    body = (await r.json()) as typeof body
  } catch (e) {
    throw new HttpError(502, 'api_error', `The search failed (${e instanceof Error ? e.message : 'error'})`, { code: 'search_failed' })
  }
  const rows = Array.isArray(body.web?.results) ? (body.web.results as Record<string, unknown>[]) : []
  return rows.flatMap((r) => (typeof r?.url === 'string' ? [{ url: r.url, title: typeof r.title === 'string' ? r.title : '' }] : []))
}
