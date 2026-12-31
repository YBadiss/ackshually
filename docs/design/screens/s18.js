// Mockup for spec screen S18 (docs/spec/screens/s18.html). Helpers: base.js.
SCREENS.s18 = {t:'18 · Game Night', ms:'M4 · decision 2026-12-28-game-night-mode',
 li:['The phone in the middle of the table: <b>hold</b> the button, ask, let go','The answer is <b>spoken</b>: in words written to be heard, not read','While it thinks or talks, the button is the meeple: <b>tap</b> to hush it','The dashed tile <b>adds photos</b>: they line up beside it, then hold and ask','<b>Say It Again</b>, or <b>Show Me</b> for the rulebook and the quotes'],
 h:`<div style="position:absolute;inset:0;background:linear-gradient(#2c4a43,#0a100f)"></div>
  <div class="notch"></div><div class="status" style="color:#fff"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav" style="background:none;color:#fff"><span>‹</span><b>Power Grid</b><span>📖 ⋯</span></div>
  <div style="position:absolute;inset:60px 12px auto;height:62px;display:flex;align-items:flex-end;justify-content:center;text-align:center;color:#fff;font-weight:700;font-size:13px;line-height:1.2">“What happens to my energy if I have a Battery?”</div>
  <div style="position:absolute;top:134px;left:50%;width:112px;height:112px;margin-left:-56px;border-radius:50%;background:#a2412b;border:2px solid #fff;box-sizing:border-box;display:grid;place-items:center;font-size:40px">🎙</div>
  <div style="position:absolute;top:254px;left:0;right:0;text-align:center;color:#fff;opacity:.85">Hold to ask the next one</div>
  <div style="position:absolute;bottom:62px;left:0;right:0;display:flex;gap:6px;justify-content:center;color:#fff">${['↺ Say It Again','📖 Show Me'].map(t=>`<span style="background:rgba(255,255,255,.2);border-radius:12px;padding:5px 9px;font-size:8.5px">${t}</span>`).join('')}</div>
  <div style="position:absolute;bottom:29px;left:0;right:0;display:flex;gap:5px;justify-content:center;color:#fff">${['#cfe0bd','#d9c3a0'].map(c=>`<span style="width:28px;height:28px;border-radius:6px;background:${c}"></span>`).join('')}<span style="width:28px;height:28px;border-radius:6px;border:1px dashed #fff9;box-sizing:border-box;display:grid;place-items:center;font-size:11px">📷</span></div>
  <div style="position:absolute;bottom:10px;left:0;right:0;text-align:center;color:#fff;opacity:.85;font-size:8.5px">🗣 Woman ⌄</div>`};
