// The pages, the same in every language: the words come from en.mjs and fr.mjs.
import { coverArt, figures as f, icon } from './drawings.mjs'

const list = (tag, items) => `<${tag}>${items.map((x) => `<li>${x}</li>`).join('')}</${tag}>`
const ps = (items) => items.map((x) => `<p>${x}</p>`).join('')
const fig = (svg, caption, style = '') => `<figure style="${style}">${svg}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`

/** French puts a space before these signs; a line never breaks there. */
const french = (html) => html.replace(/ (?=[:;!?»%](?![^<]*>))/g, '\u00a0').replace(/« /g, '«\u00a0')

export function pages(t) {
  const tag = `<span class="tag">${t.tournamentTag}</span>`
  const inside = [
    `<h1>${t.start.title}</h1><p class="lead">${t.start.lead}</p>
     <div class="row" style="margin-top:4mm"><div style="flex:1.05">${f.setup}</div>
       <div><h2 style="margin-top:0">${t.start.setup}</h2>${list('ol', t.start.steps)}</div></div>
     <h2>${t.start.goal}</h2>${ps(t.start.goalText)}
     <h2>${t.start.turns}</h2>${list('ul', t.start.turnsText)}`,

    `<h1>${t.pieces.title}</h1><p class="lead">${t.pieces.lead}</p>
     <div class="pieces" style="margin-top:4mm">${['king', 'queen', 'rook', 'bishop', 'knight'].map((k) => `<div>${f[k]}<div><h3>${t.pieces[k][0]}</h3><p>${t.pieces[k][1]}</p></div></div>`).join('')}
       <div style="grid-template-columns:1fr"><div class="box" style="margin:0"><h3>${t.pieces.key[0]}</h3><p>${t.pieces.key[1]}</p></div></div></div>
     <h2>${t.pieces.blocked}</h2>${ps(t.pieces.blockedText)}
     <h2>${t.pieces.pinned}</h2>${ps(t.pieces.pinnedText)}`,

    `<h1>${t.pawn.title}</h1><p class="lead">${t.pawn.lead}</p>
     <div class="row" style="margin-top:3.5mm"><div style="flex:1.7">${list('ul', t.pawn.moves)}</div>
       ${fig(f.pawnMove, t.pawn.moveCaption, 'flex:.62')}${fig(f.pawnTake, t.pawn.takeCaption, 'flex:.62')}</div>
     <h2>${t.pawn.promotion}</h2><div class="row"><div style="flex:3.1">${ps(t.pawn.promotionText)}</div><div style="flex:.68">${f.promotion}</div></div>
     <h2>${t.pawn.passant}</h2>${ps(t.pawn.passantText)}
     <div class="row" style="margin-top:2.5mm;gap:12mm;padding:0 3mm">${fig(f.passant1, t.pawn.passantCaptions[0])}${fig(f.passant2, t.pawn.passantCaptions[1])}${fig(f.passant3, t.pawn.passantCaptions[2])}</div>`,

    `<h1>${t.castling.title}</h1>${ps(t.castling.text)}
     <div style="margin-top:3.5mm">${fig(f.castleBefore, t.castling.before)}</div>
     <div class="row" style="margin-top:3mm;gap:8mm">${fig(f.castleQueen, t.castling.queenside, 'flex:1.25')}${fig(f.castleKing, t.castling.kingside)}</div>
     <h2>${t.castling.when}</h2>${list('ol', t.castling.conditions)}
     <div class="box"><h3>${t.castling.fine}</h3>${list('ul', t.castling.fineText)}</div>`,

    `<h1>${t.check.title}</h1>${ps(t.check.text)}
     <h2>${t.check.out}</h2>${list('ol', t.check.ways)}${ps(t.check.double)}
     <div class="row" style="margin-top:4.5mm"><div style="flex:1">${f.mate}</div><div style="flex:2"><h2 style="margin-top:0">${t.check.mate}</h2>${ps(t.check.mateText)}</div></div>
     <div class="row" style="margin-top:4.5mm"><div style="flex:1">${f.stalemate}</div><div style="flex:2"><h2 style="margin-top:0">${t.check.stalemate}</h2>${ps(t.check.stalemateText)}</div></div>`,

    `<h1>${t.end.title}</h1>
     <h2 style="margin-top:0">${t.end.win}</h2>${list('ul', t.end.winText)}<p>${t.end.winException}</p>
     <h2>${t.end.draw}</h2><p>${t.end.drawText}</p>${list('ul', t.end.draws)}
     <h2>${t.end.repetition} ${tag}</h2>${ps(t.end.repetitionText)}
     <h2>${t.end.fifty} ${tag}</h2>${ps(t.end.fiftyText)}
     <div class="box"><p>${t.end.home}</p></div>`,

    `<h1>${t.table.title}</h1><p class="lead">${t.table.lead}</p>
     <table><tr>${t.table.heads.map((h) => `<th>${h}</th>`).join('')}</tr>${t.table.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>
     <h2>${t.table.settled}</h2>${list('ul', t.table.settledText)}
     <p style="margin-top:auto;font-size:8pt;color:#6d6258">${t.table.imprint}</p>`,
  ]
  const html = `<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><title>${t.title}</title><link rel="stylesheet" href="book.css"></head><body>
    <section class="page cover"><p class="by">ackshually</p><h1>${t.coverTitle}</h1><p>${t.subtitle}</p>${coverArt()}</section>
    ${inside.map((html, i) => `<section class="page">${html}<footer><span>${t.title}</span><b>${i + 2}</b></footer></section>`).join('')}</body></html>`
  return t.lang === 'fr' ? french(html) : html
}
