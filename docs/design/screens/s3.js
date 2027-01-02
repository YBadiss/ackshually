// Mockup for spec screen S3 (docs/spec/screens/s3.html). Helpers: base.js.
SCREENS.s3 = {t:'3 · The text bar', ms:'Rules · M2', li:['<b>Type</b>, then ↑','<b>📷</b> up to 4 photos wait in the bar and go with the question','No microphone here: 🎙 on top goes to Talk'],
 h:`${gameBar('Power Grid','With Solar Expansion',false,'🎙')}${pageGeneral.replace('<span class="hl">','<span>')}
  ${textBar({text:'How many points is this?', on:true, photos:`<span style="display:flex;gap:5px">${['#cfe0bd','#d9c3a0'].map(c=>`<span style="width:26px;height:26px;border-radius:6px;background:${c};position:relative"><i style="position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#1f1a16;color:#fff;font-size:6px;font-style:normal;display:grid;place-items:center">✕</i></span>`).join('')}</span>`})}
  <div class="tap" style="bottom:12px;right:9px"></div>`};
