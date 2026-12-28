// Mockup for spec screen S4 (docs/spec/screens/s4.html). Helpers: base.js.
SCREENS.s4 = {t:'4 · Answer arriving (t≈1s)', ms:'Streaming · M2', li:['<b>Restated question</b> first','Wrong? <b>Stop</b> and rephrase right away','Verdict streams in next'],
 h:`${chrome('Power Grid')}${pageGeneral.replace('<span class="hl">','<span>')}
  <div class="sheet"><div class="grab"></div><div class="head">
   <div class="rq">You asked</div><div style="font-size:11px;font-weight:600;margin-bottom:8px">3 energy + a Battery, at end of turn</div>
   <div class="skel" style="width:85%;height:13px"></div><div class="skel" style="width:45%"></div>
   <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><span style="color:var(--muted)">Checking the rulebook…</span><span class="btn g">■ Stop</span></div></div></div>
  <div class="tap" style="bottom:4px;right:14px;width:44px"></div>`};
