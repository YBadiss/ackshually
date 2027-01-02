// The drawings: our own playing cards, as SVG. A card is its rank and its suit's letter.
//   French suits: s spades, h hearts, d diamonds, c clubs ("10h", "Ks": K, Q, J are written R, D, V in French)
//   Italian and Spanish suits: o coins, u cups, w swords, b clubs ("7o"; the rank is written as given)
//   "*" a joker, "?" a card face down. After "!", the card stands out: "7d!".

const INK = '#3b2a20'
const PAPER = '#fffdf9'
const BRICK = '#a2412b'
const GOLD = '#c98a2b'

// Each suit in a 100 × 100 box.
const SUITS = {
  s: [INK, 'M50 8 C58 26 88 42 88 62 A19 19 0 0 1 55 72 Q56 84 66 92 H34 Q44 84 45 72 A19 19 0 0 1 12 62 C12 42 42 26 50 8 Z'],
  h: [BRICK, 'M50 90 C40 74 10 56 10 34 A21 21 0 0 1 50 26 A21 21 0 0 1 90 34 C90 56 60 74 50 90 Z'],
  d: [BRICK, 'M50 6 Q64 32 84 50 Q64 68 50 94 Q36 68 16 50 Q36 32 50 6 Z'],
  c: [INK, 'M50 8 A20 20 0 0 1 67 39 A20 20 0 1 1 55 66 Q56 82 66 92 H34 Q44 82 45 66 A20 20 0 1 1 33 39 A20 20 0 0 1 50 8 Z'],
}
const LATIN = {
  o: `<circle cx="50" cy="50" r="40" fill="${GOLD}"/><circle cx="50" cy="50" r="29" fill="none" stroke="${PAPER}" stroke-width="5"/><path d="M50 30 L56 44 L70 50 L56 56 L50 70 L44 56 L30 50 L44 44 Z" fill="${PAPER}"/>`,
  u: `<path d="M18 12 H82 C82 42 70 56 56 60 V76 Q72 78 74 90 H26 Q28 78 44 76 V60 C30 56 18 42 18 12 Z" fill="${BRICK}"/><path d="M27 24 H73" stroke="${PAPER}" stroke-width="5"/>`,
  w: `<path d="M50 4 L58 18 V62 H42 V18 Z" fill="#5d7183"/><path d="M26 62 H74 V71 H26 Z M45 71 H55 V86 H45 Z" fill="${INK}"/><circle cx="50" cy="90" r="7" fill="${INK}"/>`,
  b: `<path d="M38 8 Q50 0 62 8 L57 92 Q50 97 43 92 Z" fill="#5f7a3c"/><path d="M39 34 L24 24 M60 50 L76 40 M42 66 L28 58" stroke="#5f7a3c" stroke-width="9" stroke-linecap="round"/>`,
}
const suit = (s, x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 100})">${SUITS[s] ? `<path d="${SUITS[s][1]}" fill="${SUITS[s][0]}"/>` : LATIN[s]}</g>`

const FRENCH = { K: 'R', Q: 'D', J: 'V' }

/** One card, 60 × 84. */
export function card(code, lang, x = 0, y = 0, turn = 0) {
  const loud = code.endsWith('!')
  const c = loud ? code.slice(0, -1) : code
  const edge = `<rect x="1" y="1" width="58" height="82" rx="6" fill="${c === '?' ? '#8e3825' : PAPER}" stroke="${loud ? GOLD : '#b9a68f'}" stroke-width="${loud ? 3 : 1.2}"/>`
  let face
  if (c === '?') face = `<rect x="6" y="6" width="48" height="72" rx="3" fill="none" stroke="#e7b9a6" stroke-width="1.5"/><path d="M30 20 L44 42 L30 64 L16 42 Z" fill="none" stroke="#e7b9a6" stroke-width="1.5"/>`
  else if (c === '*') face = `<path d="M30 20 L36 37 L54 37 L40 48 L45 65 L30 55 L15 65 L20 48 L6 37 L24 37 Z" fill="${GOLD}"/>`
  else {
    const s = c.at(-1)
    if (!SUITS[s] && !LATIN[s]) throw new Error(`No such card: ${code}`)
    const rank = c.slice(0, -1)
    const label = SUITS[s] && lang === 'fr' ? (FRENCH[rank] ?? rank) : rank
    face = `<text x="6" y="22" font-family="Display" font-size="19" fill="${SUITS[s]?.[0] ?? INK}">${label}</text>${suit(s, 15, 34, 36)}`
  }
  return `<g transform="translate(${x} ${y}) rotate(${turn} 30 42)">${edge}${face}</g>`
}

/** Cards side by side; "|" leaves a gap. */
export function row(codes, lang) {
  let x = 0
  const drawn = codes.map((c) => {
    if (c === '|') return (x += 22), ''
    const svg = card(c, lang, x)
    x += 64
    return svg
  })
  const width = x - 4
  return `<svg viewBox="0 0 ${width} 84" style="width:${(width * 0.19).toFixed(1)}mm" aria-hidden="true">${drawn.join('')}</svg>`
}

/** The cover's fan of cards. */
export function fan(codes, lang) {
  const n = codes.length
  return `<svg class="art" viewBox="0 0 300 230" aria-hidden="true">${codes
    .map((c, i) => {
      const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
      return `<g transform="translate(150 330) rotate(${t * 34}) scale(1.75) translate(-30 -158)">${card(c, lang)}</g>`
    })
    .join('')}</svg>`
}
