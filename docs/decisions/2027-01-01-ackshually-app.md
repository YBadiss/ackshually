# The address: ackshually.app

**Decision (owner, 2027-01-01):** the site and invitation links are at `https://ackshually.app`, the API at
`https://ackshually.app/api/v1/…`. `www.ackshually.app` goes to it.

- **The old address keeps working.** `ackshually.badyass.xyz` still answers API calls itself (`/api/v1/…` and `/v1/…`): app
  builds already installed call it, and a redirect can lose a request's body or its sign-in. Its pages go to the same page at the
  new address, so invitation links and emails already sent still open.
- **Signing in again:** a browser keeps its sign-in per address, so people signed in on the site sign in once more. The iPhone app
  keeps its sign-in: same server, same accounts.
- **One certificate for the three names.** If the old address ever goes away, make the certificate again without it first, or
  its renewal fails.
- **The DNS stays at Namecheap.**
- **Emails still come from `mail.badyass.xyz`.** Moving the sender needs the new domain verified at Resend (its DNS records at
  Namecheap), then `EMAIL_FROM` changed.

**Why:** it's the product's own name, short enough to say out loud.

**Replaces:** the address in [2026-12-27-web-site](2026-12-27-web-site.md),
[2026-12-28-invitation-links](2026-12-28-invitation-links.md) and
[2026-12-31-one-voice-photo-menu-api-address](2026-12-31-one-voice-photo-menu-api-address.md).
