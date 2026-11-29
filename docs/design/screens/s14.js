// Mockup for spec screen S14 (docs/spec/screens/s14.html). Helpers: base.js.
SCREENS.s14 = {t:'14 · Adding rulebooks', ms:'＋ with several PDFs · M3', li:['<b>＋</b> → pick <b>several PDFs</b> (Mac: drop them on My Games)','Sheet opens at once; files move from <b>Sorting…</b> into games','<b>Drag</b> a book to another game, or <b>long-press → Move to…</b>','Core / Add-on menu per book; <b>long-press → Rename…</b>','Nothing is saved until <b>Add</b>'],
 h:`${chrome('My Games')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">Cancel</span><b style="font-size:10.5px;white-space:nowrap">Add 5 Rulebooks</b><span class="btn">Add</span></div>
   <div class="sect" style="display:flex;justify-content:space-between"><span>Root</span><span style="text-transform:none;letter-spacing:0">In My Games</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Law of Root</span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Learning to Play</span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Riverfolk</span><span style="color:var(--accent);font-size:8px">Add-on ⌄</span></div>
   <div class="sect" style="display:flex;justify-content:space-between"><span>Azul</span><span style="text-transform:none;letter-spacing:0">New game</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:#fff;border:1px solid var(--line)"></span><span style="flex:1">Azul</span><span style="color:var(--accent);font-size:8px">Core ⌄</span></div>
   <div class="sect">Sorting…</div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px;color:var(--muted)"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:var(--line)"></span><span style="flex:1">dune-imperium.pdf</span><span>◌</span></div>
   <div class="qrow" style="display:flex;align-items:center;gap:6px;padding:4px 7px;margin-bottom:3px;color:var(--muted)"><span class="cover" style="width:13px;height:17px;border-radius:2px;background:var(--line)"></span><span style="flex:1">Scan 28 Nov<br><span style="font-size:7px">Reading scanned pages…</span></span><span>◌</span></div>
   <div style="color:var(--muted);font-size:8px;margin-top:4px">Suggested by Claude from titles and first pages. Check the groups.</div>
   </div>
  <div class="tap" style="top:160px;left:14px;width:30px"></div><div class="gest" style="top:166px;left:58px">long-press → Move to…</div>`};
