# One way in: a link for one person

*The address is superseded by [2027-01-01-ackshually-app](2027-01-01-ackshually-app.md): `ackshually.app`, and `ackshually.app/api` for the API.*

**Decision** (28 December 2026)

- **The link** (`https://ackshually.badyass.xyz/join/…`) lets one person in, within 30 days. They type their email, then the
  6-digit code we send, and that makes their account. Nobody approves anything: whoever has the link was chosen.
- Opening it changes nothing, because mail and chat programs open links by themselves. It's used up when an account is made
  with it. Someone who already has an account is signed in, and the link stays good.
- **Then**, on an iPhone: a page with the app (TestFlight), *Open ackshually* and *Use It Here Instead*. Anywhere else: the site.
- **Invite People** (Settings) makes the links, on the site and on the iPhone. It lists them: who joined, and those nobody
  used yet, to share again or cancel. 5 each (`INVITES_PER_PERSON`); a cancelled or expired one gives its place back. An
  admin has no limit.
- The person who made the link sees the email of whoever joined with it (the privacy policy says so).
- **One sign-in:** *Open ackshually* opens the iPhone app already signed in, with a pass made at the tap that works once,
  for 5 minutes (`ackshually://signin/…`; a universal link doesn't open the app from its own site). Someone who opens the
  app by themselves signs in there with their email and a code. An app that is already signed in ignores the pass.
- Kept: an admin can still add an email in the admin settings, which sends an email. So does Apple's review account.

**How it's kept:** links are stored as they are, not as hashes, so they can be shown again. A link only ever makes one new
account, and never opens one that exists. It sends 10 codes a day at most, so it isn't a way to write to strangers.
App passes are stored as hashes.

**Why:** there were three ways in (an email typed by a friend, a request to the admin, the admin settings), and each needed
the other person's exact email address or someone to answer. A link can be sent from any chat.

**Replaces:** inviting by email ([invites](2026-12-26-invites.md)) and *Ask for an Invitation*
([the web version](2026-12-27-web-site.md)). iPhone builds from before this have no Invite People anymore.
