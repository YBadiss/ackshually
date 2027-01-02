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
// Grouped list rows for the game page and session mockups (S1, S12, S13).
const lrow = (left, right='', o={}) => `<div class="qrow" style="display:flex;align-items:center;gap:6px;padding:5px 8px;margin-bottom:3px${o.style||''}"><span style="flex:1;min-width:0${o.lstyle||''}">${left}</span>${right}</div>`;
const crow = (l, r='') => lrow(l, r, {style:';padding:3px 8px;margin-bottom:2px'});
const chev = `<span style="color:var(--muted)">›</span>`;
const two = (a, b) => `<b style="font-weight:600;display:block">${a}</b><span style="color:var(--muted);font-size:8px">${b}</span>`;
// Talk and Rules (S2, S3, S4, S12, S13, S18): the top bar, the meeple, its bubble, Talk's microphone, the text bar of Rules.
// `go`: where the coloured button leads: 📖 in Talk, 🎙 in Rules.
const logo = document.currentScript.src.replace(/screens\/base\.js.*$/, 'meeple.png');
const meeple = (w, style = '') => `<img src="${logo}" alt="" style="width:${w}px;${style}">`;
const gameBar = (title, sub = '', light = true, go = '📖') => `<div class="notch"></div><div class="status"${light ? ' style="color:#fff"' : ''}><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav" style="justify-content:flex-start;gap:7px${light ? ';background:none;color:#fff' : ''}"><span>‹</span><span style="flex:1;line-height:1.1"><b>${title}</b>${sub ? `<br><span style="font-size:7.5px;opacity:.7;white-space:nowrap">${sub}</span>` : ''}</span><span style="display:flex;gap:9px;align-items:center"><span style="background:var(--accent);color:#fff;border-radius:50%;width:18px;height:18px;display:grid;place-items:center;font-size:9px">${go}</span><span>🕘</span><span>🎚</span></span></div>`;
const backdrop = `<div style="position:absolute;inset:0;background:linear-gradient(#5d2012,#120604)"></div>`;
const bubble = (html, top = 64) => `<div style="position:absolute;top:${top}px;left:10px;right:10px;background:#fffdf9;color:#1f1a16;border-radius:14px;padding:10px 11px;z-index:2">${html}<i style="position:absolute;bottom:-5px;left:50%;width:11px;height:11px;margin-left:-5px;background:#fffdf9;transform:rotate(45deg)"></i></div>`;
const says = (q, a) => `${q ? `<div style="font-size:8.5px;color:#6d6258;margin-bottom:3px">${q}</div>` : ''}<b style="font-size:12.5px;line-height:1.2;display:block">${a}</b>`;
// The book the meeple flips through while it reads or checks.
const reading = (w, bottom) => `<div style="position:absolute;left:50%;margin-left:-${w/2}px;bottom:${bottom}px;width:${w}px;transform:rotate(3deg)">${meeple(w)}<span style="position:absolute;left:50%;bottom:${w*0.1}px;transform:translateX(-50%);font-size:${w*0.36}px">📖</span></div>`;
const talkBar = ({icon = '🎙', hint = 'Hold to ask', off = false, big = false} = {}) => `<div style="position:absolute;left:0;right:0;bottom:12px;z-index:8;text-align:center;color:#cfc6bd;font-size:8.5px"><div style="position:relative;width:60px;height:60px;margin:0 auto 5px;border-radius:50%;background:${off ? '#6a5a50' : 'var(--accent)'};color:#fff;display:grid;place-items:center;font-size:24px${big ? ';box-shadow:0 0 0 8px rgba(226,119,92,.35)' : ''}">${icon}<span style="position:absolute;right:-52px;top:14px;width:32px;height:32px;border-radius:50%;background:rgba(70,62,56,.95);display:grid;place-items:center;font-size:13px">📷</span></div>${hint}</div>`;
const sayIt = `<div style="text-align:right;margin-top:6px">🔊</div>`;
// Rules. `on`: something to send.
const textBar = ({text = 'Ask a question…', icon = '↑', photos = '', on = false} = {}) => `<div style="position:absolute;left:10px;right:10px;bottom:14px;z-index:8;border-radius:17px;padding:${photos ? '7px' : '0'} 36px 0 10px;background:var(--bg);border:1px solid var(--line);color:${on ? 'var(--ink, inherit)' : 'var(--muted)'};font-size:9.5px">${photos}<div style="height:30px;display:flex;align-items:center;gap:7px"><span>📷</span><span>${text}</span></div><span style="position:absolute;right:4px;bottom:3px;width:24px;height:24px;border-radius:50%;background:${on ? 'var(--accent)' : 'var(--line)'};color:#fff;display:grid;place-items:center;font-size:12px">${icon}</span></div>`;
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
