// Mockup for spec screen S10 (docs/spec/screens/s10.html). Helpers: base.js.
SCREENS.s10 = {t:'10 · Not covered → web', ms:'', li:['Auto when <b>Not covered / Inferred</b>','Web source = a <b>labeled card</b>, never a PDF highlight','Conflict: rulebook leads, <b>⚠ Designer disagrees</b>'],
 h:`${chrome('Root')}<div class="page"><h5>4.2 · Battle</h5><p>The attacker chooses a clearing where they have warriors or pieces.</p><p><span class="hl">4.2.1 The defender may ambush…</span></p><p>Rolls are resolved with the higher die going to the attacker.</p></div>
  <div class="sheet" style="padding-bottom:52px"><div class="grab"></div><div class="head"><div class="rq">Can the Vagabond move after battling?</div>
   <div class="verdict">Probably yes; the Law doesn't say.</div>
   <div class="meta"><span class="chip alt">? Not covered · closest 4.2</span></div></div>
   <div class="rail mid">${'<div class="card peek"><div class="h"><b>1 · Closest rule</b><span>4.2</span></div>…</div>'}
    <div class="card web"><div class="warnl">⚠ Designer disagrees</div><div class="h"><span>🌐 bgg.com · 2021</span><span>↗</span></div>“Yes, as long as he has boots.”</div>
    <div class="card peek"><div class="h"><b>3</b></div>…</div></div>${dots(1)}</div>`};
