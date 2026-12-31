# Game Night speaks with Google's voice

**Decision (owner, 2026-12-29):** the iPhone's own voice sounds bad unless someone downloads a better one in Settings, and
nobody will. Game Night speaks with Google's Chirp 3 HD voices, through our server (`POST /v1/speech`), so the key stays there
and another client can use them later.

- **A woman's or a man's voice**, picked at the bottom of the Game Night page (its bar has no room: iOS hid it in ⋯), where picking one lets you hear it; not in Settings. Kept
  per device. Aoede and Puck, in both languages; changing them is one line in `Server/src/speech.ts`.
  *Superseded by [2026-12-31](2026-12-31-one-voice-photo-menu-api-address.md): always a man's.*
- **One daily limit per person for everything.** The voice counts in the same limit as the answers; the admin page shows its
  share. It is counted at list price ($30 per million characters, about $0.004 an answer) although the first million
  characters of a month are free, so the page can say more than the bill.
- **The phone's voice steps in** for a line that doesn't come: no internet, the limit, or more than 5 seconds.
- **Paid once:** the server keeps the latest lines in memory ("Let me check." is the same for everyone), the app those of the
  evening (Say It Again).
- **No tone** (cheeky, having fun): it needs Google's Gemini voices and another kind of key. Dropped for now.
- ElevenLabs: about $5 to $10 per 1,000 answers, and its free plan leaves out the shared voice library through the API.

**Replaces:** "The system's voice" in [2026-12-28-game-night-mode](2026-12-28-game-night-mode.md).
