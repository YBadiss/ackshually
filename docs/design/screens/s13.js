// Mockup for spec screen S13 (docs/spec/screens/s13.html). Helpers: base.js.
SCREENS.s13 = {t:'13 · Game page', ms:'Tap a game in My Games · M3', li:['The ongoing session: a <b>pile of its covers</b> on the top cover\'s colour, <b>Continue</b> or <b>End</b>','Books in several languages: pick the <b>language</b> with the <b>flags</b> next to New Session (🇬🇧 | 🇫🇷), then its books','<b>New Session</b>: a row of covers, core always on, <b>tap</b> an add-on, ＋ Add, <b>Let’s Play · N books</b>','Each session shows its language as a <b>flag</b>','Start while one is ongoing: <b>action sheet</b> first','<b>Long-press</b> a cover → Make Core / Add-on, Rename, Remove','<b>Good Answers</b> (👍) and <b>Past Sessions</b> below','Back / edge swipe → My Games'],
 h:`<div class="notch"></div><div class="status" style="color:#fff;position:relative;z-index:2"><span>9:41</span><span>●●● ▮</span></div>
  <div style="position:absolute;left:0;right:0;top:0;height:208px;background:linear-gradient(#7a5a2c,#3f2c12)"></div>
  <div class="nav" style="position:relative;z-index:2;color:#fff"><span>‹ My Games</span><b>Root ⌄</b><span>⇪</span></div>
  <div style="position:relative;z-index:2;height:96px;margin-top:4px">
   ${[['#efe6d4',-11,-26,8],['#c98a3a',0,0,0],['#2f5e8c',11,26,8]].map(([c,r,x,y])=>`<div style="position:absolute;left:50%;top:${6+y}px;width:52px;height:70px;margin-left:-26px;border-radius:3px;background:${c};box-shadow:0 3px 8px rgba(0,0,0,.4);transform:translateX(${x}px) rotate(${r}deg)"></div>`).join('')}
  </div>
  <div style="position:relative;z-index:2;text-align:center;color:#fff"><b style="font-size:9.5px;display:block">🇫🇷 Started tonight · 6 questions</b><span style="font-size:8px;opacity:.8">With La Rivière</span>
   <div style="display:flex;gap:6px;justify-content:center;margin-top:7px"><span style="background:#fff;color:#5a4020;font-size:8.5px;font-weight:700;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%">▶</span><span style="background:rgba(255,255,255,.2);font-size:8.5px;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%">■</span></div></div>
  <div class="home" style="top:214px">
   <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px"><span style="font-size:11px;font-weight:700">New Session</span><span style="display:flex;background:rgba(0,0,0,.07);border-radius:6px;padding:1.5px;font-size:8px;text-align:center"><span style="padding:1px 5px">🇬🇧</span><span style="padding:1px 5px;background:#fff;border-radius:5px;box-shadow:0 1px 2px rgba(0,0,0,.2)">🇫🇷</span></span></div>
   <div style="display:flex;gap:6px;overflow:hidden">
    ${[['La Loi de Root','#efe6d4',null,1],['La Rivière','#c98a3a',true,1],['FAQ 🌐','#2f5e8c',false,0]].map(([t,c,on,full])=>`<div style="flex:none;width:40px;text-align:center"><div style="position:relative;height:53px;border-radius:3px;background:${c};opacity:${full?1:.5};box-shadow:0 2px 5px rgba(0,0,0,.25)">${on===null?'':`<span style="position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;box-sizing:border-box;${on?'background:var(--accent);border:1.5px solid #fff;color:#fff;font-size:6px;line-height:7px':'background:#fff;border:1px solid rgba(0,0,0,.45)'}">${on?'✓':''}</span>`}</div><span style="font-size:6.5px;display:block;margin-top:2px;line-height:1.2">${t}${on===null?'<br><span style="color:var(--muted)">Core</span>':''}</span></div>`).join('')}
    <div style="flex:none;width:40px;text-align:center;color:var(--accent)"><div style="height:51px;border:1px dashed var(--accent);border-radius:3px;display:grid;place-items:center">＋</div><span style="font-size:6.5px">Add</span></div>
   </div>
   <div class="btn" style="display:block;text-align:center;margin:6px 0 2px">▶ Let’s Play · 2 books</div><div class="btn" style="display:block;text-align:center;margin:3px 0 2px;background:rgba(162,65,43,.16);color:var(--accent)">🎙 Game Night</div>
   <div class="sect" style="margin:6px 0 2px">Good Answers</div>
   ${crow(two('Yes, during your turn.','Mid-battle? · Tonight'))}
   <div class="sect" style="margin:4px 0 2px">Past Sessions</div>
   ${crow(two('🇬🇧 Saturday','Riverfolk · 3 questions'), chev)}
   </div>
  <div class="tap" style="top:228px;left:120px;width:40px"></div>`}
;
