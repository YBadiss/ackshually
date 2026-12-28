// What to call a found PDF. A search's titles are often the file's first words ("1 Within the charming valley…"), so one
// is used only when it looks like a name; then the file's own name; then the game as it was typed.

const plain = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const wordsOf = (s: string): string[] => plain(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 || /^\d+$/.test(w))

/** Has at least half the game's words, and is short enough to be a name. */
function names(title: string, game: string): boolean {
  const asked = wordsOf(game)
  const has = new Set(wordsOf(title))
  return title.length <= 60 && asked.length > 0 && asked.filter((w) => has.has(w)).length * 2 >= asked.length
}

export function foundTitle(result: { title: string; url: string }, game: string): string {
  const typed = game.trim().replace(/\s+/g, ' ')
  // "Root Learn to Play - 1jour-1jeu.com", "Everdell | PDF": without the site.
  const title = result.title.replace(/<[^>]*>/g, '').replace(/\s+[-–|]\s+\S*\.\w{2,4}$/, '').replace(/\s*\|\s*PDF.*$/i, '').replace(/\s+/g, ' ').trim()
  if (/^\p{L}/u.test(title) && !/(…|\.\.\.)$/.test(title) && names(title, typed)) return title
  let file = ''
  try {
    file = decodeURIComponent(new URL(result.url).pathname.split('/').at(-1) ?? '')
  } catch {}
  const name = file.replace(/\.pdf$/i, '').replace(/[-_+.\s]+/g, ' ').replace(/^[0-9a-f]{2} /i, '').replace(/( (compressed|low|res|web|print|final|hd|v?\d))+$/i, '').trim()
  // Not one with a product code or a checksum in it.
  if (names(name, typed) && !/\d{5,}|[0-9a-f]{12,}/i.test(name)) return name.charAt(0).toUpperCase() + name.slice(1)
  return typed
}
