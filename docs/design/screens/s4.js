// Mockup for spec screen S4 (docs/spec/screens/s4.html). Helpers: base.js.
SCREENS.s4 = {t:'4 · Rules', ms:'M2', li:['The page, one sheet with the whole answer (S5), the text bar','<b>Asking again</b> keeps the sheet where it is: only its words change','🎙 → Talk, with the same answer; ‹ leaves the game'],
 h:`${gameBar('Power Grid','With Solar Expansion',false,'🎙')}${pageGeneral.replace('<span class="hl">','<span>')}
  <div class="sheet" style="padding-bottom:56px;min-height:150px"><div class="grab"></div><div class="head">
   <div style="display:flex;gap:8px;align-items:flex-start">${meeple(30)}<div style="flex:1">${says('And with two batteries?', 'Nobody touch anything.')}</div><span style="font-size:9px;border-radius:8px;padding:4px 8px;background:var(--line)">Stop</span></div></div></div>
  ${textBar()}`};
