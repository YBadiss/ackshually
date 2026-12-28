// ackshually screen mockups: shared helpers + renderer. Each screen is its own file, screens/sN.js, which sets
// SCREENS.sN = {t: title, ms: milestone, li: interaction bullets, h: phone HTML}. Load base.js first, then the screens.
window.SCREENS = window.SCREENS || {};
const chrome = (title, right='⋯') => `<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav"><span class="a">‹ Games</span><b>${title}</b><span class="a">${right}</span></div>`;
const pageGeneral = `<div class="page"><h5>5 · Bureaucracy</h5><p>Players earn money for each city they power this round.</p>
  <p><span class="hl"><b>End of turn:</b> discard all unused energy</span> back to the supply.</p><p>Resources stored on plants are not affected.</p><div class="fig"></div></div>`;
const pageBattery = (hl=true) => `<div class="page"><h5>7 · Items</h5><p>Items are bought during phase 3 and stay in front of you.</p>
  <p>${hl?'<span class="hl">':''}<b>Battery:</b> at end of turn, you may keep up to 2 unused energy.${hl?'</span>':''}</p><p>Only one Battery per player. Items cannot be traded.</p><div class="fig"></div><p>See also: Phase 4, Resources.</p></div>`;
const head = `<div class="head"><div class="rq">3 energy + a Battery, at end of turn</div>
  <div class="verdict">Keep 2 energy, discard 1.</div>
  <div class="meta"><span class="chip">✓ Stated · p.12, p.14</span><span class="chip alt">No Battery? Discard 3 ›</span></div></div>`;
const c1 = (peek)=>`<div class="card${peek?' peek':''}"><div class="h"><b>1 · General rule</b><span>p.12</span></div>Unused energy is discarded at end of turn.</div>`;
const c2 = (peek)=>`<div class="card${peek?' peek':''}"><div class="h"><b>2 · Exception</b><span>p.14</span></div>The Battery keeps up to 2 unused energy, overriding the discard.</div>`;
const c3 = (peek)=>`<div class="card${peek?' peek':''}"><div class="h"><b>3 · Your 3 energy</b><span>p.14</span></div>2 stay on the Battery, 1 goes back to the supply.</div>`;
// Follow-up + thumbs: their own row under the shelf (2026-11-21), not a closing "Result" card.
const footer = `<div class="fb" style="margin:6px 11px 0"><span style="flex:4;text-align:left;padding-left:8px;color:var(--muted)">Yes, but what if…</span><span>👍</span><span>👎</span></div>`;
// Grouped list rows for the game page and session mockups (S1, S12, S13).
const lrow = (left, right='', o={}) => `<div class="qrow" style="display:flex;align-items:center;gap:6px;padding:5px 8px;margin-bottom:3px${o.style||''}"><span style="flex:1;min-width:0${o.lstyle||''}">${left}</span>${right}</div>`;
const crow = (l, r='') => lrow(l, r, {style:';padding:3px 8px;margin-bottom:2px'});
const chev = `<span style="color:var(--muted)">›</span>`;
const two = (a, b) => `<b style="font-weight:600;display:block">${a}</b><span style="color:var(--muted);font-size:8px">${b}</span>`;
const dots = n => `<div class="dots">${[0,1,2].map(i=>`<i${i===n?' class="on"':''}></i>`).join('')}</div>`;


// Render: a gallery into #grid (titles link to data-href + sN.html), or any element with data-screen="s5" (phone only).
function screenCard(id, s, href) {
  const title = href ? `<a href="${href}${id.match(/^s\d+/)[0]}.html">${s.t}</a>` : s.t;
  return `<div class="item" id="${id}"><h3>${title}</h3><div class="ms">${s.ms}</div><div class="phone">${s.h}</div><ul>${s.li.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
document.addEventListener('DOMContentLoaded', () => {
  const ids = Object.keys(SCREENS).sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
  const g = document.getElementById('grid');
  if (g) g.innerHTML = ids.map(id => screenCard(id, SCREENS[id], g.dataset.href)).join('');
  document.querySelectorAll('[data-screen]').forEach(el => {
    const s = SCREENS[el.dataset.screen];
    if (s) el.innerHTML = `<div class="phone">${s.h}</div>`;
  });
});
