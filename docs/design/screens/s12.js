// Mockup for spec screen S12 (docs/spec/screens/s12.html). Helpers: base.js.
SCREENS.s12 = {t:'12 · Your Questions', ms:'🕘 on every screen of a game · M3', li:['<b>Good Answers</b> (👍) first, then by day, newest first','<b>Tap one</b> → its short answer is back, and the next question follows it'],
 h:`${backdrop}${gameBar('Root','With Riverfolk')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">✕</span><b style="font-size:12px">Your Questions</b><span></span></div>
   <div class="sect">Good Answers</div>
   ${lrow(two('Yes, during your turn.','Can I buy a service mid-battle?'), '👍')}
   <div class="sect">Tonight</div>
   ${lrow(two('Only adjacent clearings.','Tunnels and the Lake map?'), '<span class="a">✓</span>')}
   ${lrow(two('No, it’s a token.','Does the Ferry count as a building?'))}
   <div class="sect">Saturday</div>
   ${lrow(two('Yes, tunnels ignore rivers.','Can moles dig under the river?'), '👎')}
   </div>
  <div class="tap" style="top:190px;left:40px;width:60px"></div>`};
