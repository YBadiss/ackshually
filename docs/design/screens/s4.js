// Mockup for spec screen S4 (docs/spec/screens/s4.html). Helpers: base.js.
SCREENS.s4 = {t:'4 · Asking over the rulebook', ms:'Rulebook · M2', li:['The <b>short answer</b> in a low panel, with a small meeple: the page doesn’t move','<b>See the Rule</b> unfolds the whole answer and goes to the page (S5)','📖 or back → the ask screen, with the same answer'],
 h:`${gameBar('Power Grid','With Solar Expansion',false,'📕')}${pageGeneral.replace('<span class="hl">','<span>')}
  <div class="sheet" style="padding-bottom:56px"><div class="grab"></div><div class="head">
   <div style="display:flex;gap:8px;align-items:flex-start">${meeple(30)}<div style="flex:1">${says('And with two batteries?', 'Each one keeps 2 energy, so 4 in all. Anything above that goes back.')}</div><span style="color:var(--muted)">✕</span></div>
   ${seeRule('See the Rule · p.14')}</div></div>
  ${askBar()}<div class="tap" style="bottom:62px;right:20px;width:60px"></div>`};
