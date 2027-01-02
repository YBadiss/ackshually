// Mockup for spec screen S1 (docs/spec/screens/s1.html). Helpers: base.js.
SCREENS.s1 = {t:'1 · My Games', ms:'Home · M2', li:['<b>Tap a game</b> → ready for a question (S18), Back returns here','<b>＋</b> → Add a Game (S14)','<b>Long press</b> → Game Settings, Rename…, Delete','<b>Swipe left</b> → Delete (undoable)'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div><div class="home">
  <div style="display:flex;justify-content:space-between;color:var(--accent);font-size:13px;margin:2px 0 4px"><span>⚙︎</span><b style="color:var(--fg,#222)">My Games</b><span>＋</span></div>
  <div class="game"><div class="cover" style="background:#fff;border:1px solid var(--line)"></div><div style="flex:1"><b>Root</b><span>7 rulebooks</span></div><span style="color:var(--muted)">›</span></div>
  <div class="game"><div class="cover" style="background:#fff;border:1px solid var(--line)"></div><div style="flex:1"><b>Power plant rush</b><span>Opened 2 minutes ago</span></div><span style="color:var(--muted)">›</span></div>
  <div class="game"><div class="cover" style="background:#fff;border:1px solid var(--line)"></div><div style="flex:1"><b>Azul</b><span>Opened yesterday</span></div><span style="color:var(--muted)">›</span></div>
  </div>
  <div class="gest" style="top:210px;left:120px">← swipe</div>`};

// A new account: Chess, and a place for their own.
SCREENS.s1new = {t:'1 · My Games, new account', ms:'First sign-in', li:['<b>Chess</b> is there: tap → three questions to try','<b>Add Your First Game</b> → Add a Game; gone once there is one'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div><div class="home">
  <div style="display:flex;justify-content:space-between;color:var(--accent);font-size:13px;margin:2px 0 4px"><span>⚙︎</span><b style="color:var(--fg,#222)">My Games</b><span>＋</span></div>
  <div class="game"><div class="cover" style="background:#8e3825;color:#fff;display:grid;place-items:center;font-size:14px">♞</div><div style="flex:1"><b>Chess</b><span>2 rulebooks<br>On the house</span></div><span style="color:var(--muted)">›</span></div>
  <div class="game"><div class="cover" style="background:none;border:1px dashed var(--accent);color:var(--accent);display:grid;place-items:center">＋</div><div style="flex:1"><b style="color:var(--accent)">Add Your First Game</b><span>We’ll find its rules</span></div></div>
  </div>`};
