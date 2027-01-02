// Mockup for spec screen S18 (docs/spec/screens/s18.html). Helpers: base.js.
SCREENS.s18 = {t:'18 · Talk', ms:'Tap a game · M4', li:['<b>Hold the mic</b>, or tap it; 📷 adds photos','The short answer, written and <b>said</b>; 🔊 says it again or hushes it','<b>📖</b> → Rules: the page and the whole answer (S4)','The longer the answer, the smaller the meeple'],
 h:`${backdrop}${gameBar('Power Grid','With Solar Expansion')}
  ${bubble(says('What happens to my energy if I have a Battery?', 'Keep two on your Battery and toss the third. Anything you don’t use is gone at the end of your turn, but a Battery holds two.') + sayIt)}
  ${meeple(90, 'position:absolute;left:50%;margin-left:-45px;bottom:104px')}
  ${talkBar()}<div class="tap" style="bottom:44px;left:50%;margin-left:-14px"></div>`};
