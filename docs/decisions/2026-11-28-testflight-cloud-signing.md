# TestFlight: sign only at export

**Decision:** Archive unsigned; sign once at export with Apple's cloud-managed distribution certificate, through the App Store Connect API key.

**Why:** Signing the archive made every fresh runner create an Apple Development certificate, until the account hit its limit.
