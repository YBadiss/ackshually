# The app asks to sign in first, and App Attest goes

**Decision** (#141, 26 December 2026): the iPhone app opens on a sign-in screen (S17): the email, then the 6-digit code.
Everything the app asks the server goes through the account. App Attest is removed from the app now, not after a period
with both: nobody else uses the app yet, so nobody is locked out.

- The device keeps a long-lived token in the Keychain and exchanges it for 60-minute sessions. It lasts a year from its
  last use. When the server ends it (signed out elsewhere, a changed email), the app asks to sign in again.
- Being offline never signs anyone out: the games on the phone stay readable.
- Signing out works offline on this device; everywhere needs the server. What happens to the games:
  [library sync](2026-12-26-library-sync.md).
- Settings has an Account page for everyone: the email, Sign Out (here or everywhere), Delete Account.
- An admin account also gets the developer settings, so the owner's account needs no extra configuration.
- Debug builds don't ask, because the simulator and UI tests use a developer token. They can sign in from Settings, and
  `-requireAccount YES` makes them ask at launch.

**Next:** remove App Attest from the server once the owner's phone has the new build. Done:
[2027-01-02-app-attest-off-the-server](2027-01-02-app-attest-off-the-server.md).

**Replaces:** [App Attest in the app](2026-11-28-app-attest-in-app.md), and "older app builds keep working until the last
step" in the #141 plan, for the app.
