// Mockup for spec screen S15 (docs/spec/screens/s15.html): Find Online was removed (2026-12-05); this shows what
// replaced it: Search the Web's in-app browser on a PDF, its Share sheet with Add to My Games. Helpers: base.js.
SCREENS.s15 = {t:'15 · Find Online (removed)', ms:'Replaced by ＋ → Search the Web · 2026-12-05', li:['<b>Removed</b>: one Claude web search per search cost more than answers','<b>＋</b> → <b>Search the Web</b>: the game\'s name (filled in on a game page) → the in-app browser on "&lt;game&gt; rules pdf"','Open the PDF, then <b>Share → Add to My Games</b>: the browser closes, the PDF downloads on the device','The usual review (S14) names the game and the role from the PDF','<b>＋</b> → <b>Paste a Link</b> does the same from a link','Older builds: Find Online answers "The search failed. Try again."'],
 h:`${chrome('My Games')}
  <div class="sheet" style="top:40px;padding:0;overflow:hidden">
   <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-bottom:1px solid var(--line)"><span style="color:var(--accent)">Done</span><span style="color:var(--muted);font-size:8px">🔒 ledergames.com</span><span style="color:var(--accent)">⋯</span></div>
   <div class="page" style="margin:8px 10px;min-height:120px"><h5>Law of Root</h5><p>A Game of Woodland Might and Right.</p><p style="color:var(--muted)">Rules reference · PDF</p></div>
   <div style="position:absolute;left:8px;right:8px;bottom:8px;background:var(--card,#fff);border-radius:12px;box-shadow:0 -2px 14px rgba(0,0,0,.16);padding:8px 10px;font-size:9.5px">
    <div style="color:var(--muted);font-size:8px;margin-bottom:5px">Root_Law_Oct2025.pdf · ledergames.com</div>
    <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><b>Add to My Games</b><span>⊞</span></div>
    <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><span>Copy</span><span>⎘</span></div>
    <div style="display:flex;justify-content:space-between;padding:5px 0"><span>Add to Reading List</span><span>∞</span></div>
   </div>
  </div>
  <div class="tap" style="bottom:66px;left:14px;width:110px"></div><div class="gest" style="bottom:128px;right:30px">↓ adds this PDF</div>`};
