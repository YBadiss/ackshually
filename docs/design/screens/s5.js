// Mockup for spec screen S5 (docs/spec/screens/s5.html). Helpers: base.js.
SCREENS.s5 = {t:'5 · Verdict + step 1', ms:'Sheet', li:['Fixed <b>answer header</b>: verdict, confidence, branch','<b>Step card</b> below; PDF jumps + highlights','Peeking card = <b>swipe or tap</b> for next'],
 h:`${chrome('Power Grid')}${pageGeneral}<div class="sheet" style="padding-bottom:52px"><div class="grab"></div>${head}
  <div class="rail">${c1()}${c2(true)}</div>${dots(0)}</div>
  <div class="gest" style="bottom:92px;right:6px">← swipe or tap</div>`};
