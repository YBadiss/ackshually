# One voice, a photo menu, more waiting lines, and /api

*The address is superseded by [2027-01-01-ackshually-app](2027-01-01-ackshually-app.md): `ackshually.app`, and `ackshually.app/api` for the API.*

**Decisions (owner, 2026-12-31):**

- **Game Night always speaks with a man's voice** (Puck). The menu that picked a woman's or a man's is gone: one thing less on
  the page. The phone's own voice, when it steps in, is a man's too if the phone has one. The server ignores the `voice` that
  apps up to build 81 send.
- **Adding a photo opens a menu, everywhere:** Take a Photo, Choose a Photo, Choose a File, as in other iPhone apps. In Game Night
  a tap went straight to the camera, and nobody would have found the hold that offered the library.
- **Waiting lines:** 24 instead of 3, shuffled, each heard once before any comes back. They must be true whatever the answer is,
  and short. Only the next two are fetched ahead.
- **The API is at `ackshually.badyass.xyz/api/v1/…`.** Not `api.ackshually.badyass.xyz`: that needs its own DNS record and
  certificate and gives nothing more. nginx also keeps `/v1/…`, for the builds that call it.

**Replaces:** "A woman's or a man's voice" in [2026-12-29-game-night-google-voice](2026-12-29-game-night-google-voice.md), and
how a photo is added in Game Night in [2026-12-30-photos-in-questions](2026-12-30-photos-in-questions.md).
