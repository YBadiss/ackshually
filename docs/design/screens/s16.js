// Mockup for spec screen S16 (docs/spec/screens/s16.html). Helpers: base.js.
// Settings: Appearance, Account and the build line for everyone. Admin is on the website.
const seg = `<div style="display:flex;border-radius:7px;background:var(--line);padding:2px;gap:2px;font-size:8.5px;text-align:center"><span style="flex:1;padding:3px 0;border-radius:5px;background:var(--card, #fff);font-weight:600">System</span><span style="flex:1;padding:3px 0">Light</span><span style="flex:1;padding:3px 0">Dark</span></div>`;
const hdr = t => `<div style="font-size:7.5px;color:var(--muted);text-transform:uppercase;margin:8px 10px 3px">${t}</div>`;
SCREENS.s16 = {t:'16 · Settings', ms:'M2 · decision 2026-12-26-simpler-settings',
 li:['<b>Appearance</b> for everyone: System / Light / Dark (segmented, default System), applied to the whole app',
     '<b>Account</b> for everyone: the email; its page has Games (Saved / Saving… / Not All Saved), the privacy policy, Sign Out and Delete Account. <b>Invite People</b>: a link per person, shared at once; how many are left, who joined',
     'The build line last, for everyone'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav"><span class="a">✕</span><b>Settings</b><span class="a"></span></div>
  <div style="height:48px"></div>${hdr('Appearance')}<div style="margin:0 10px">${seg}</div>
  ${hdr('Account')}${crow('sam@example.com', chev)}${crow('Invite People', chev)}
  <div style="text-align:center;font-size:7.5px;color:var(--muted);margin-top:10px">Version 0.3.0 (42) · abc1234 · 29 Nov</div>`};
