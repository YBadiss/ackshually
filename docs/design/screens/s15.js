// Mockup for spec screen S15 (docs/spec/screens/s15.html). Helpers: base.js.
const frow = (tick, title, line, note='', extra='') => `<div class="qrow" style="display:flex;gap:7px;padding:5px 8px;margin-bottom:3px;align-items:flex-start">
  <span style="width:11px;height:11px;border-radius:50%;flex:none;margin-top:1px;${tick ? 'background:var(--accent);color:#fff;font-size:7px;text-align:center;line-height:11px' : 'border:1px solid var(--muted)'}">${tick ? '✓' : ''}</span>
  <span style="flex:1;min-width:0"><b style="font-weight:600;display:block">${title}</b><span style="color:var(--muted);font-size:8px;display:block">${line}</span>${note}${extra}</span><span style="color:var(--accent);flex:none" title="Open in Browser">🧭</span></div>`;
SCREENS.s15 = {t:'15 · Find Online', ms:'＋ → Find Online · M3', li:['<b>＋</b> → <b>Find Online</b> (a game page: <b>Find Rulebooks</b>, its name filled in)','Type or <b>dictate</b>; rows stream in, <b>ticked</b> when official and current; <b>🧭 Open in Browser</b> to look first','<b>Download 3</b>: nothing is fetched before it','<b>Getting 3 Books</b>: each file Downloading → Shrunk → Read → Core / Add-on, then the confirm comes by itself','One button: <b>Create Woodland Court</b> / <b>Add 2 Books to Root</b>, then the game page'],
 h:`${chrome('My Games')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">Cancel</span><b style="font-size:10.5px">Find Online</b><span class="btn">Download 3</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:5px 8px;margin:7px 0 6px"><span style="color:var(--muted)">⌕</span><span style="flex:1">Woodland Court with Rivers</span><span style="color:var(--accent)">🎙</span></div>
   ${frow(true, 'Law of Woodland Court', 'Core · woodlandgames.example · Oct 2025 · EN')}
   ${frow(false, 'Law of Woodland Court', 'Core · woodlandgames.example · Sep 2024 · EN', '<span style="color:#b7791f;font-size:8px;display:block">↺ a newer Oct 2025 version exists</span>')}
   ${frow(true, 'Learning to Play', 'Core · woodlandgames.example · EN')}
   ${frow(true, 'Rivers Expansion Rules', 'Add-on · woodlandgames.example · EN')}
   <div style="color:var(--muted);font-size:8px;margin-top:4px">Ticked: official and current. Nothing is downloaded until Download.</div>
  </div>
  <div class="tap" style="top:142px;left:14px;width:30px"></div><div class="gest" style="top:146px;left:52px">tap to untick</div>
  <div class="tap" style="top:112px;right:14px;width:26px"></div><div class="gest" style="top:96px;right:44px">look first</div>`};
