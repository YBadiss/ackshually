// Mockup for spec screen S7 (docs/spec/screens/s7.html). Helpers: base.js.
SCREENS.s7 = {t:'7 · Show the skeptic', ms:'Sheet collapsed · M2', li:['<b>Drag sheet down</b>: page near full-screen','Verdict stays pinned as one line','Drag up to restore'],
 h:`${chrome('Power Grid')}${pageBattery()}
  <div class="sheet" style="padding:7px 11px 12px"><div class="grab"></div><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:11.5px">Keep 2 energy, discard 1.</b><span class="chip" style="font-size:7.5px;white-space:nowrap">✓ p.14</span></div></div>
  <div class="gest" style="bottom:52px;left:50%;transform:translateX(-50%)">drag down ↓</div>`};
