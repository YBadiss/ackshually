// Mockup for spec screen S16 (docs/spec/screens/s16.html). Helpers: base.js.
// Settings for everyone: Appearance, Account and the build line. Developers (Debug builds, developer: true) also get the
// sections below the dashed line.
const seg = `<div style="display:flex;border-radius:7px;background:var(--line);padding:2px;gap:2px;font-size:8.5px;text-align:center"><span style="flex:1;padding:3px 0;border-radius:5px;background:var(--card, #fff);font-weight:600">System</span><span style="flex:1;padding:3px 0">Light</span><span style="flex:1;padding:3px 0">Dark</span></div>`;
const hdr = t => `<div style="font-size:7.5px;color:var(--muted);text-transform:uppercase;margin:8px 10px 3px">${t}</div>`;
SCREENS.s16 = {t:'16 · Settings', ms:'M2 · decision 2026-11-29-settings-for-developers',
 li:['<b>Appearance</b> for everyone: System / Light / Dark (segmented, default System), applied to the whole app',
     '<b>Account</b> for everyone: the email; its page has Games (Saved / Saving… / Not All Saved), the privacy policy, Sign Out and Delete Account. <b>Invite People</b>: an email, how many are left, who joined',
     '<b>Admin</b> for admins only (<code>admin: true</code>): today\'s total, default cap, spend per device; tap to edit a device\'s label and cap',
     'Developers only (Debug builds, or the server says <code>developer: true</code>): route, Demo Answers, Developer, Answer Engine',
     'The build line last, for everyone', 'No settings for a user → no Settings button on My Games'],
 h:`<div class="notch"></div><div class="status"><span>9:41</span><span>●●● ▮</span></div>
  <div class="nav"><span class="a">✕</span><b>Settings</b><span class="a"></span></div>
  <div style="height:48px"></div>${hdr('Appearance')}<div style="margin:0 10px">${seg}</div>
  ${hdr('Account')}${crow('sam@example.com', chev)}${crow('Invite People', chev)}
  ${hdr('Admin')}
  ${crow('Today, Everyone', '<span style="color:var(--muted)">$5.43 of $20.00</span> ' + chev)}
  <div style="margin:-2px 14px 4px;height:3px;border-radius:2px;background:var(--line)"><div style="width:27%;height:3px;border-radius:2px;background:var(--accent, #2a6)"></div></div>
  ${crow('Default per Device', '<span style="color:var(--muted)">$5.00</span> ' + chev)}
  ${hdr('Devices')}
  ${crow(two('Yacine\'s iPhone', 'device:28321e727978'), '<span style="color:#c33">$5.01 of $5.00</span> ' + chev)}
  <div style="margin:-2px 14px 4px;height:3px;border-radius:2px;background:#c33"></div>
  ${crow(two('Friend', '7 days: $1.87 · Own cap'), '<span style="color:var(--muted)">$0.42 of $2.00</span> ' + chev)}
  <div style="margin:-2px 14px 4px;height:3px;border-radius:2px;background:var(--line)"><div style="width:21%;height:3px;border-radius:2px;background:var(--accent, #2a6)"></div></div>
  <div style="margin:10px 10px 4px;border-top:1px dashed var(--muted);font-size:7.5px;color:var(--muted);padding-top:3px">developers only</div>
  <div style="opacity:.75">
  ${lrow(two('Answers by ackshually server', 'Your account · ackshually.badyass.xyz'))}
  ${crow('Demo Answers', '<span style="color:var(--muted)">○</span>')}
  ${crow('Developer', chev)}
  ${hdr('Answer Engine')}${crow('Model', '<span style="color:var(--muted)">claude-sonnet-5-5</span>')}
  </div>
  <div style="text-align:center;font-size:7.5px;color:var(--muted);margin-top:10px">Version 0.3.0 (42) · abc1234 · 29 Nov</div>`};
