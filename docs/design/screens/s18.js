// Mockup for spec screen S18 (docs/spec/screens/s18.html). Helpers: base.js.
SCREENS.s18 = {t:'18 · Ask', ms:'Tap a game · M4', li:['<b>Hold the mic, or type</b>: the same short answer','Asked out loud, it is also <b>said</b>; 🔊 says it again or hushes it','<b>See the Rule</b> → the page, the steps and the quotes (S5)','The longer the answer, the smaller the meeple','On top, always: the rulebook, your questions, game settings'],
 h:`${backdrop}${gameBar('Power Grid','With Solar Expansion')}
  ${bubble(says('What happens to my energy if I have a Battery?', 'Keep two on your Battery and toss the third. Anything you don’t use is gone at the end of your turn, but a Battery holds two.') + seeRule('See the Rule · p.12'))}
  ${meeple(100, 'position:absolute;left:50%;margin-left:-50px;bottom:34px')}
  ${askBar({dark:true})}<div class="tap" style="bottom:6px;right:5px"></div>`};
