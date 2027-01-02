// Mockup for spec screen S14 (docs/spec/screens/s14.html). Helpers: base.js.
SCREENS.s14 = {t:'14 · Adding your own PDFs', ms:'The review · M3', li:['Add a Game → <b>Choose a PDF</b> (several at once; Mac: drop them on My Games) or <b>Scan the Pages</b>','Sheet opens at once; files move from <b>Sorting the pile…</b> into games','<b>Drag</b> a book to another game, or <b>long-press → Move to…</b>','Core / Add-on menu per book; <b>long-press → Rename…</b>','Each book\'s <b>language</b> under its title (detected on the server); <b>long-press → Language</b> to change it','Nothing is saved until <b>Add</b>'],
 h:`${chrome('My Games')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">Cancel</span><b style="font-size:10.5px;white-space:nowrap">Add 5 Rulebooks</b><span class="btn">Add</span></div>
   <div class="sect" style="display:flex;justify-content:space-between"><span>Root</span><span style="text-transform:none;letter-spacing:0">In My Games</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Law of Root<br><span style="color:var(--muted);font-size:7px">🇬🇧 English</span></span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Learning to Play<br><span style="color:var(--muted);font-size:7px">🇬🇧 English</span></span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">La Rivière<br><span style="color:var(--muted);font-size:7px">🇫🇷 French</span></span><span style="color:var(--accent);font-size:8px">Add-on ⌄</span></div>
   <div class="sect" style="display:flex;justify-content:space-between"><span>Azul</span><span style="text-transform:none;letter-spacing:0">New game</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Azul<br><span style="color:var(--muted);font-size:7px">Language unknown</span></span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="sect">Sorting the pile…</div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px;color:var(--muted)"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:var(--line)"></span><span style="flex:1">dune-imperium.pdf</span><span>◌</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px;color:var(--muted)"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:var(--line)"></span><span style="flex:1">Scan 28 Nov<br><span style="font-size:7px">Reading scanned pages…</span></span><span>◌</span></div>
   <div style="color:var(--muted);font-size:8px;margin-top:4px">Suggested by Claude from titles and first pages. Check the groups.</div>
   </div>
  <div class="tap" style="top:160px;left:14px;width:30px"></div><div class="gest" style="top:166px;left:58px">long-press → Move to…</div>`};

// Add a Game: the results of a search (the first page of one is the next step).
const fnd = (c, t, d) => `<div class="qrow" style="display:flex;align-items:center;gap:8px;padding:6px 8px;margin-bottom:3px"><span class="cover" style="background:${c}"></span><span style="flex:1"><b style="display:block">${t}</b><span style="color:var(--muted);font-size:8px">${d}</span></span>${chev}</div>`;
SCREENS.s14find = {t:'14 · Add a Game', ms:'＋', li:['Type a name, <b>Search</b> → up to 5 rulebooks that open','<b>Tap one</b> → its first page → <b>Add to My Games</b> → ready for a question, no review','<b>I already have the rules</b> → a PDF or a scan → the review'],
 h:`${chrome('My Games')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;align-items:center"><span style="color:var(--muted);flex:1">Cancel</span><b style="font-size:10.5px">Add a Game</b><span style="flex:1"></span></div>
   <div class="qrow" style="display:flex;padding:8px;margin:10px 0"><span style="flex:1">Azul</span><span style="color:var(--accent)">⌕</span></div>
   ${fnd('#2f5e8c','Azul','planbgames.example · 6 pages')}${fnd('#8e3825','Azul: rules of play','rules.example · 16 pages')}${fnd('#1f4a43','Azul, summer pavilion','shop.example · 8 pages')}
   <div class="sect">I already have the rules</div>
   <div class="qrow" style="padding:8px;margin-bottom:3px;color:var(--accent)">🗀&ensp;Choose a PDF</div><div class="qrow" style="padding:8px;color:var(--accent)">⎚&ensp;Scan the Pages</div>
  </div>
  <div class="tap" style="top:140px;left:60px"></div>`};
