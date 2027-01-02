// Mockup for spec screen S2 (docs/spec/screens/s2.html). Helpers: base.js.
SCREENS.s2 = {t:'2 · New game, reading', ms:'M2', li:['A book is <b>read before its first question</b>, once','About how long is left, and a new line every 4 seconds','The microphone is grey; 📖 opens the rulebook meanwhile'],
 h:`${backdrop}${gameBar('Root','With Riverfolk')}
  ${bubble(says('', '283 pages! Let me read it first.') + '<div style="font-size:8.5px;color:#6d6258;margin-top:4px">About 2 minutes left. Only this once.</div>')}
  ${reading(84, 104)}${talkBar({off:true, hint:'Reading the rules…'})}`};
