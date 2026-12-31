// Mockup for spec screen S3 (docs/spec/screens/s3.html). Helpers: base.js.
SCREENS.s3 = {t:'3 · Ask: hold to talk', ms:'Viewer idle · M2', li:['<b>Hold 🎙</b>: live transcript, <b>release</b> sends','<b>Slide left</b> cancels','<b>Tap 🎙</b>: dictation, edit before sending','<b>📷</b> in front of the field: up to 4 photos go with the question'],
 h:`${chrome('Power Grid')}${pageGeneral.replace('<span class="hl">','<span>')}
  <div class="ask" style="flex-direction:column;align-items:stretch;gap:5px;padding:8px 8px 8px 10px;border-radius:16px;color:var(--ink)">
   <div>“what happens to my energy at end of turn if I have the batt…”</div>
   <div style="display:flex;align-items:center;gap:8px;color:var(--muted)"><span>‹ slide to cancel</span><div class="wave" style="margin-left:auto"><i style="height:4px"></i><i style="height:10px"></i><i style="height:14px"></i><i style="height:7px"></i><i style="height:11px"></i><i style="height:5px"></i></div><span class="mic" style="margin-left:0;transform:scale(1.25)">🎙</span></div></div>
  <div class="tap" style="bottom:12px;right:9px"></div><div class="gest" style="bottom:72px;right:8px">hold</div>`};
