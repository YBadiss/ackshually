// Mockup for spec screen S13 (docs/spec/screens/s13.html). Helpers: base.js.
SCREENS.s13 = {t:'13 · Game settings', ms:'🎚 on every screen of a game · M3', li:['<b>Playing with</b>: a switch per add-on, from the next question on','<b>Language</b> when the books come in several','<b>Rulebooks</b>: add, rename, core or add-on, remove','Rename, export or delete the game'],
 h:`${backdrop}${gameBar('Root','With Riverfolk')}
  <div class="sheet" style="top:58px;padding:10px 12px">
   <div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--muted)">✕</span><span style="text-align:center;line-height:1.1"><b style="font-size:12px">Game Settings</b><br><span style="color:var(--muted);font-size:8.5px">Root</span></span><span></span></div>
   <div class="sect">Playing with</div>
   ${[['Riverfolk',1],['Underworld',0]].map(([t,on])=>lrow(t, `<span style="width:22px;height:13px;border-radius:7px;background:${on?'#34c759':'var(--line)'};position:relative"><i style="position:absolute;top:1.5px;${on?'right':'left'}:1.5px;width:10px;height:10px;border-radius:50%;background:#fff"></i></span>`)).join('')}
   <div class="sect">Language</div>
   ${lrow('Answers from', '<span style="color:var(--muted)">🇬🇧 English ⌃</span>')}
   <div class="sect">Rulebooks</div>
   ${[['Law of Root','Core','#efe6d4'],['Riverfolk','Add-on','#c98a3a'],['Underworld','Add-on','#2f5e8c']].map(([t,k,c])=>lrow(`<span style="display:flex;gap:6px;align-items:center"><span style="width:15px;height:20px;border-radius:2px;background:${c}"></span><span>${two(t,k)}</span></span>`,'<span class="a">⋯</span>',{style:';padding:3px 8px'})).join('')}
   ${lrow('<span class="a">＋ Add a Rulebook</span>')}
   ${lrow('Rename Game')}${lrow('<span style="color:#b3261e">Delete Game</span>')}
   </div>
  <div class="tap" style="top:106px;right:16px"></div>`};
