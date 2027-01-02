// Mockup for spec screen S9 (docs/spec/screens/s9.html). Helpers: base.js.
SCREENS.s9 = {t:'9 · Full answer', ms:'Sheet expanded', li:['<b>Drag up</b>: everything about the answer','<b>Tap a step</b> → jump to it','<b>Tap the branch</b> → its own step cards'],
 h:`${chrome('Power Grid')}${pageBattery()}
  <div class="sheet" style="top:48px;padding-bottom:52px"><div class="grab"></div>${head}
   <div class="head"><div class="sect" style="margin-top:2px">Steps</div>
    <div class="steprow"><div>1 · General rule</div><span>p.12</span></div>
    <div class="steprow on"><div>2 · Exception</div><span>p.14</span></div>
    <div class="steprow"><div>3 · Your 3 energy</div><span>p.14</span></div>
    <div class="sect">Assumes</div><div style="color:var(--muted)">The Battery is already in play.</div></div></div>
  <div class="gest" style="top:52px;right:10px">drag up ↑</div>`};
