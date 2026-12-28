// The rulebook's drawings: our own pieces, boards and arrows, as SVG.

const INK = '#3b2a20'
const PAPER = '#fffdf9'
const BRICK = '#a2412b'

/** Each piece in a 100 × 100 box, standing on y = 88. `line` is drawn over it, in the other colour on a dark piece. */
const FOOT = 'M24 88 V83 Q24 74 33 74 H67 Q76 74 76 83 V88 Z'
const SHAPES = {
  P: { body: 'M50 46 C59 52 59 64 66 74 H34 C41 64 41 52 50 46 Z M37 48 a13.5 13.5 0 1 1 26 0 Q50 54 37 48 Z' },
  R: { body: 'M29 22 H40 V30 H45 V22 H55 V30 H60 V22 H71 V40 L64 46 V74 H36 V46 L29 40 Z', line: 'M37 47 H63' },
  B: { body: 'M50 19 C64 30 68 43 59 55 C60 63 63 69 67 74 H33 C37 69 40 63 41 55 C32 43 36 30 50 19 Z M50 9 a5 5 0 1 1 -0.01 0 Z', line: 'M42 56 H58 M50 31 V43 M44 37 H56' },
  Q: { body: 'M24 30 L37 50 L38 23 L50 47 L62 23 L63 50 L76 30 L67 74 H33 Z M24 23 a4.5 4.5 0 1 1 -0.01 0 Z M38 15 a4.5 4.5 0 1 1 -0.01 0 Z M62 15 a4.5 4.5 0 1 1 -0.01 0 Z M76 23 a4.5 4.5 0 1 1 -0.01 0 Z', line: 'M35 65 H65' },
  K: { body: 'M47 9 H53 V15 H59 V21 H53 V32 Q60 28 68 33 C82 42 73 60 65 74 H35 C27 60 18 42 32 33 Q40 28 47 32 V21 H41 V15 H47 Z', line: 'M36 65 H64' },
  N: { body: 'M33 74 C33 61 47 58 48 46 C42 51 36 50 33 54 C29 58 21 54 21 47 C21 41 29 35 32 28 C34 23 38 20 42 19 L43 10 L51 17 C68 21 75 44 69 74 Z', line: 'M39 31 h.01 M56 27 C64 35 65 50 62 63' },
}

export function piece(code, x = 0, y = 0, size = 100) {
  const dark = code[0] === 'b'
  const s = SHAPES[code[1]]
  const k = size / 100
  return `<g transform="translate(${x} ${y}) scale(${k})" stroke-linejoin="round" stroke-linecap="round" fill-rule="nonzero">
    <path d="${s.body} ${FOOT}" fill="${dark ? INK : PAPER}" stroke="${INK}" stroke-width="4"/>
    ${s.line ? `<path d="${s.line}" fill="none" stroke="${dark ? '#e2d3bd' : INK}" stroke-width="4"/>` : ''}</g>`
}

/**
 * A board, or the part of one from `from` to `to` ("a1", "h8").
 * `pieces`: { e1: 'wK' }; `dots`: squares it can go to; `crosses`: squares it can't; `glow`: squares that matter;
 * `arrows`: [from, to, 'dashed'?].
 */
export function board({ from = 'a1', to = 'h8', pieces = {}, dots = [], crosses = [], glow = [], arrows = [], ghosts = {} }) {
  const col = (s) => s.charCodeAt(0) - 97
  const row = (s) => Number(s[1]) - 1
  const [c0, r0, c1, r1] = [col(from), row(from), col(to), row(to)]
  const [w, h] = [(c1 - c0 + 1) * 100, (r1 - r0 + 1) * 100]
  const at = (s) => [(col(s) - c0) * 100, (r1 - row(s)) * 100]
  const mid = (s) => at(s).map((v) => v + 50)
  let out = `<rect width="${w}" height="${h}" fill="#f6ecdc"/>`
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if ((c + r) % 2 === 0) out += `<rect x="${(c - c0) * 100}" y="${(r1 - r) * 100}" width="100" height="100" fill="#cfa983"/>`
  for (const s of glow) out += `<rect x="${at(s)[0]}" y="${at(s)[1]}" width="100" height="100" fill="${BRICK}" opacity=".38"/>`
  for (const [s, p] of Object.entries(ghosts)) out += `<g opacity=".35">${piece(p, at(s)[0] - 7, at(s)[1] - 10, 114)}</g>`
  for (const [s, p] of Object.entries(pieces)) out += piece(p, at(s)[0] - 7, at(s)[1] - 10, 114)
  for (const s of dots) out += pieces[s]
    ? `<circle cx="${mid(s)[0]}" cy="${mid(s)[1]}" r="45" fill="none" stroke="${BRICK}" stroke-width="7"/>`
    : `<circle cx="${mid(s)[0]}" cy="${mid(s)[1]}" r="14" fill="${BRICK}"/>`
  for (const s of crosses) { const [x, y] = mid(s); out += `<path d="M${x - 17} ${y - 17} l34 34 m0 -34 l-34 34" stroke="${BRICK}" stroke-width="10" stroke-linecap="round"/>` }
  for (const [a, b, dashed] of arrows) {
    const [[x0, y0], [x1, y1]] = [mid(a), mid(b)]
    const d = Math.hypot(x1 - x0, y1 - y0)
    const [ux, uy] = [(x1 - x0) / d, (y1 - y0) / d]
    const [ex, ey] = [x1 - ux * 12, y1 - uy * 12]
    const [bx, by] = [ex - ux * 34, ey - uy * 34]
    out += `<path d="M${x0 + ux * 46} ${y0 + uy * 46} L${bx} ${by}" stroke="${BRICK}" stroke-width="13" stroke-linecap="round" ${dashed ? 'stroke-dasharray="1 25"' : ''}/>
      <path d="M${ex} ${ey} L${bx - uy * 22} ${by + ux * 22} L${bx + uy * 22} ${by - ux * 22} Z" fill="${BRICK}" stroke="${BRICK}" stroke-width="6" stroke-linejoin="round"/>`
  }
  return `<svg viewBox="-3 -3 ${w + 6} ${h + 6}" aria-hidden="true">${out}<rect x="-1" y="-1" width="${w + 2}" height="${h + 2}" rx="6" fill="none" stroke="${INK}" stroke-width="4"/></svg>`
}

/** The cover: the board running to the horizon, with a king and the knight that's about to argue. */
export function coverArt() {
  let squares = ''
  for (let r = 0; r < 7; r++) for (let c = -2; c < 10; c++) if ((c + r) % 2 === 0) squares += `<rect x="${c * 100}" y="${r * 100}" width="100" height="100" fill="#7a2e1e"/>`
  return `<svg class="art" viewBox="0 0 740 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g transform="translate(-60 60) rotate(-8 370 320) scale(1.08)">${squares}</g>
    ${piece('bK', 330, 60, 470)}${piece('wN', 5, 175, 420)}</svg>`
}

export const icon = (code) => `<svg class="icon" viewBox="14 4 72 88" aria-hidden="true">${piece(code)}</svg>`

const FULL = { a1: 'wR', b1: 'wN', c1: 'wB', d1: 'wQ', e1: 'wK', f1: 'wB', g1: 'wN', h1: 'wR', a8: 'bR', b8: 'bN', c8: 'bB', d8: 'bQ', e8: 'bK', f8: 'bB', g8: 'bN', h8: 'bR' }
for (const c of 'abcdefgh') { FULL[`${c}2`] = 'wP'; FULL[`${c}7`] = 'bP' }

const line = (s, dc, dr, n = 8) => {
  const out = []
  for (let i = 1; i <= n; i++) { const [c, r] = [s.charCodeAt(0) + dc * i, Number(s[1]) + dr * i]; if (c >= 97 && c <= 101 && r >= 1 && r <= 5) out.push(String.fromCharCode(c) + r) }
  return out
}
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const moves = (code, dirs, n) => board({ to: 'e5', pieces: { c3: code }, dots: dirs.flatMap(([a, b]) => line('c3', a, b, n)) })

export const figures = {
  setup: board({ pieces: FULL }),
  king: moves('wK', [...STRAIGHT, ...DIAGONAL], 1),
  queen: moves('wQ', [...STRAIGHT, ...DIAGONAL]),
  rook: moves('wR', STRAIGHT),
  bishop: moves('wB', DIAGONAL),
  knight: moves('wN', [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], 1),
  pawnMove: board({ from: 'b1', to: 'd4', pieces: { c2: 'wP' }, dots: ['c3', 'c4'] }),
  pawnTake: board({ from: 'b1', to: 'd4', pieces: { c2: 'wP', b3: 'bN', c3: 'bP', d3: 'bB' }, dots: ['b3', 'd3'] }),
  promotion: board({ from: 'b5', to: 'd8', pieces: { c7: 'wP' }, ghosts: { c8: 'wQ' }, arrows: [['c7', 'c8']] }),
  passant1: board({ from: 'c5', to: 'f7', pieces: { d5: 'wP', e7: 'bP' }, arrows: [['e7', 'e5']] }),
  passant2: board({ from: 'c5', to: 'f7', pieces: { d5: 'wP', e5: 'bP' }, glow: ['e6'], arrows: [['d5', 'e6']] }),
  passant3: board({ from: 'c5', to: 'f7', pieces: { e6: 'wP' }, crosses: ['e5'] }),
  castleBefore: board({ from: 'a1', to: 'h2', pieces: { a1: 'wR', e1: 'wK', h1: 'wR', a2: 'wP', b2: 'wP', c2: 'wP', f2: 'wP', g2: 'wP', h2: 'wP' }, arrows: [['e1', 'g1'], ['e1', 'c1']] }),
  castleKing: board({ from: 'e1', to: 'h2', pieces: { g1: 'wK', f1: 'wR', f2: 'wP', g2: 'wP', h2: 'wP' } }),
  castleQueen: board({ from: 'a1', to: 'e2', pieces: { c1: 'wK', d1: 'wR', a2: 'wP', b2: 'wP', c2: 'wP' } }),
  mate: board({ from: 'e5', to: 'h8', pieces: { h8: 'bK', g7: 'wQ', f6: 'wK' }, glow: ['h8'] }),
  stalemate: board({ from: 'e5', to: 'h8', pieces: { h8: 'bK', g6: 'wQ', f5: 'wK' }, crosses: ['g8', 'g7', 'h7'] }),
}
