// A book's pages from its text (games/*.mjs). The blocks a text can use are in README.md.
import { fan, row } from './cards.mjs'

/** French puts a space before these signs; a line never breaks there. */
const french = (html) => html.replace(/ (?=[:;!?»%](?![^<]*>))/g, '\u00a0').replace(/« /g, '«\u00a0')

const WORDS = {
  en: { players: 'Players', cards: 'Cards', goal: 'To win', imprint: 'Written and drawn by ackshually. The rules of this game belong to everyone; families and clubs change them, so agree on yours before the first deal.' },
  fr: { players: 'Joueurs', cards: 'Cartes', goal: 'Pour gagner', imprint: 'Textes et dessins : ackshually. Les règles de ce jeu sont à tout le monde ; chaque famille et chaque club les change un peu, alors mettez-vous d’accord avant la première donne.' },
}

function block(b, lang) {
  if (typeof b === 'string') return `<p>${b}</p>`
  const items = (tag, list) => `<${tag}>${list.map((x) => `<li>${x}</li>`).join('')}</${tag}>`
  if (b.h) return `<h2>${b.h}</h2>`
  if (b.ul) return items('ul', b.ul)
  if (b.ol) return items('ol', b.ol)
  if (b.cards) return `<figure>${row(b.cards, lang)}${b.caption ? `<figcaption>${b.caption}</figcaption>` : ''}</figure>`
  if (b.table) return `<table>${b.heads ? `<tr>${b.heads.map((h) => `<th>${h}</th>`).join('')}</tr>` : ''}${b.table.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`
  if (b.box) return `<div class="box"><h3>${b.box}</h3>${b.text.map((x) => block(x, lang)).join('')}</div>`
  throw new Error(`Unknown block: ${JSON.stringify(b)}`)
}

export function pages(game, lang) {
  const t = game[lang]
  const w = WORDS[lang]
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${t.title}</title><link rel="stylesheet" href="book.css">
    <style>@page { @bottom-left { content: "${t.title}"; font: 8pt Text; color: #6d6258 } @bottom-right { content: counter(page); font: 700 9pt Text; color: #a2412b } } @page cover { @bottom-left { content: none } @bottom-right { content: none } }</style></head><body>
    <section class="cover"><p class="by">ackshually</p><h1>${t.coverTitle ?? t.title}</h1><p>${t.subtitle}</p>${fan(game.cover, lang)}</section>
    <p class="lead">${t.lead}</p>
    <div class="facts"><div><b>${w.players}</b>${t.players}</div><div><b>${w.cards}</b>${t.cards}</div><div><b>${w.goal}</b>${t.goal}</div></div>
    ${t.sections.map((s) => `<h1${s.newPage ? ' class="new"' : ''}>${s.title}</h1>${s.text.map((b) => block(b, lang)).join('')}`).join('')}
    <p class="imprint">${w.imprint}</p></body></html>`
  return lang === 'fr' ? french(html) : html
}
