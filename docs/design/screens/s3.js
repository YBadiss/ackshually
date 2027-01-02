// Mockup for spec screen S3 (docs/spec/screens/s3.html). Helpers: base.js.
SCREENS.s3 = {t:'3 · The ask bar', ms:'Every screen of a game · M2', li:['<b>Hold 🎙</b>, ask, <b>let go</b>; a tap starts and another asks','<b>Type</b> and the microphone is Send; <b>■</b> while it checks or talks','<b>📷</b> up to 4 photos wait in the bar and go with the question, typed or said'],
 h:`${backdrop}${gameBar('Power Grid','With Solar Expansion')}
  ${bubble(says('', 'what happens to my energy at the end of my turn if I have the batt…'))}
  ${meeple(150, 'position:absolute;left:50%;margin-left:-75px;bottom:34px;transform:rotate(-4deg)')}
  ${askBar({text:'Let go to ask', dark:true, big:true, photos:`<span style="display:flex;gap:5px">${['#cfe0bd','#d9c3a0'].map(c=>`<span style="width:26px;height:26px;border-radius:6px;background:${c};position:relative"><i style="position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#1f1a16;color:#fff;font-size:6px;font-style:normal;display:grid;place-items:center">✕</i></span>`).join('')}</span>`})}
  <div class="tap" style="bottom:6px;right:5px"></div><div class="gest" style="bottom:62px;right:8px">hold</div>`};
