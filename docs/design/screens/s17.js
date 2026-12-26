// Mockup for spec screen S17 (docs/spec/screens/s17.html). Helpers: base.js.
// Sign In: the code step (the email step has one field and Send Code).
const s17note = t => `<div style="font-size:7.5px;color:var(--muted);margin:4px 14px 8px">${t}</div>`;
SCREENS.s17 = {t:'17 · Sign In', ms:'M3 · decision 2026-12-26-sign-in-first',
 li:['The whole app until someone is signed in: an invited email, then the 6-digit code sent to it',
     'iOS suggests the code from the email; <b>the sixth digit sends it</b>', 'Errors show under the buttons'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav"><span class="a"></span><b>Sign In</b><span class="a"></span></div>
  <div style="padding:58px 10px 0">${s17note('Enter the code sent to sam@example.com')}
  ${crow('<span style="letter-spacing:3px">1234</span>', '')}
  ${s17note('It can take a minute. If nothing comes, look in spam and check that this is the email you were invited with.')}
  ${crow('<span style="color:var(--muted)">Sign In</span>', '')}
  ${crow('<span style="color:#3b82f6">Send a New Code</span>', '')}
  ${crow('<span style="color:#3b82f6">Use Another Email</span>', '')}<div style="height:8px"></div>${crow('<span style="color:#3b82f6">Privacy Policy</span>', '')}</div>`};
