# Hearing a question: Gemini models (#204)

Which Google model should write down what was said in Game Night on the web. 20 questions, 10 in English and 10 in French, about
chess and Root, said by the Mac's voices; each in a quiet room, with table noise, and with someone talking as loud as the asker.
386 calls, no errors. **$0.12** by the script's count; the 8 live calls below aren't in it.

A question is right when every word that changes the ruling was heard (`clips.mjs`). With the game's words as hints:

| | Quiet | Table noise | Talk as loud | Median / p90 | Cost each |
|---|---|---|---|---|---|
| **`gemini-transcribe-1`** (chosen) | 20/20 | 19/20 | 13/20 | 0.50 / 0.57 s | $0.0002 |
| Gemini Helium | 20/20 | 20/20 | 20/20 | 1.1 / 1.75 s | $0.0006 |
| `gemini-3.5-flash-lite` | 19/20 | 14/20 | 7/20 | 0.77 s | $0.0001 |

Without hints: 15, 9 and 3 · 20, 15 and 9 · 12, 9 and 3.

- **Nobody asked anything** (silence, or only the table talking): Transcribe 1 returned nothing every time. Helium made up questions from
  both, Flash-Lite one from the talking. An invented question gets a confident answer to something nobody asked, so this decided it.
- **Live transcription**: 8 of 8 on noisy clips, 0.27 s after the last word. Not worth a second kind of connection.
- **Formats**: what browsers record (webm, mp4) works with all three.

**Limits:** computer voices and mixed-in noise, not people around a table. Compare the first two again on real recordings.

`make.mjs` makes the clips (macOS `say`, ffmpeg), `run.mjs` hears them, `score.mjs` counts. Every answer is in `results.json`.
