// Mockup for spec screen S11 (docs/spec/screens/s11.html). Helpers: base.js.
SCREENS.s11 = {t:'11 · 👎 feedback', ms:'Feedback row · 👎 reason not built yet', li:['<b>👍</b> saved silently','<b>👎</b>: one-tap reason, optional step + note','Game page share button → <b>Export Game</b> as JSON'],
 h:`${chrome('Power Grid')}${pageBattery()}<div class="dim"></div>
  <div class="modal"><div class="grab"></div><b style="font-size:11.5px">What was wrong?</b>
   <div class="opts" style="margin-top:4px"><span>Wrong verdict</span><span>Missed exception</span><span class="on">Wrong highlight</span><span>Wrong page</span><span>Too slow</span><span>Other</span></div>
   <div style="margin-top:7px;color:var(--muted)">Which step? <span class="opts"><span>1</span><span class="on">2</span><span>3</span></span></div>
   <div class="note">Note (optional)…</div>
   <div style="text-align:right;margin-top:8px"><span class="btn">Send</span></div></div>`};
