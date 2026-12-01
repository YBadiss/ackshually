// Mockup for spec screen S12 (docs/spec/screens/s12.html). Helpers: base.js.
SCREENS.s12 = {t:'12 · Sessions', ms:'Viewer ⋯ → Questions · M3', li:['The session\'s <b>questions</b> in order, with verdicts and 👍/👎','Its <b>language</b> as a flag under the title: answers use only that language\'s books','<b>Tap a question</b> → its answer on the sheet','Follow-ups continue the session','<b>End Session</b> → Past Sessions, back to the game page'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav"><span class="a">‹ Root</span><span style="text-align:center;line-height:1.05"><b>Root ⌄</b><br><span style="color:var(--muted);font-size:7.5px">🇫🇷 · La Rivière</span></span><span class="a">⋯</span></div>
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">✕</span><span style="text-align:center;line-height:1.1"><b style="font-size:12px">Questions</b><br><span style="color:var(--muted);font-size:8.5px">Tonight · 21:04</span></span><span class="a" style="font-size:9px">End Session</span></div>
   <div class="sect">Questions</div>
   ${lrow(two('Yes, during your turn.','👍 Can I buy a service mid-battle?'), chev)}
   ${lrow(two('No, it\'s a token.','Does the Ferry count as a building?'), chev)}
   ${lrow(two('Only adjacent clearings.','Tunnels and the Lake map?'), '<span class="a">✓</span>')}
   ${lrow(two('Yes, tunnels ignore rivers.','👎 Can moles dig under the river?'), chev)}
   </div>
  <div class="tap" style="top:150px;left:40px;width:60px"></div>`}
;
