// Mockup for spec screen S6 (docs/spec/screens/s6.html). Helpers: base.js.
SCREENS.s6 = {t:'6 · Step 2', ms:'Sheet', li:['Header <b>never changes</b> while stepping','PDF <b>follows the card</b>: page turn + zoom','<b>Swipe right</b> / tap left peek = back'],
 h:`${chrome('Power Grid')}${pageBattery()}<div class="sheet" style="padding-bottom:52px"><div class="grab"></div>${head}
  <div class="rail mid">${c1(true)}${c2()}${c3(true)}</div>${dots(1)}</div>
  <div class="gest" style="top:150px;left:50%;transform:translateX(-50%)">page follows the card</div>`};
