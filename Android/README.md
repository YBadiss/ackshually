# The Android app

Kotlin and Jetpack Compose, Android 12 and later. Same server, accounts and screens as the iPhone app and the website. What it does and
why: [the spec](../docs/spec/index.html) and [the decision](../docs/decisions/2027-01-02-android-app.md). What's next: #135.

Needs Android Studio (or its SDK and a Java 21), and Node for the scripts.

```sh
cd Android
./gradlew :app:testDebugUnitTest :app:lintDebug   # what CI checks
./gradlew :app:installDebug                       # on the phone or emulator that is connected
```

## Where things are
`app/src/main/java/app/ackshually/viewer/`, one folder per subject, named as in the spec:

| Folder | What |
|---|---|
| `app/` | The app's start, who is signed in, which game is open |
| `account/` | Sign In (S17) |
| `library/` | My Games (S1), Game Settings (S13). `LibraryModel` keeps what the server said and what changed here since; `LibraryEditor` makes the changes. `LibraryFiles` keeps both on the phone, a file for each account, so games and past answers open without a connection; changes are sent when it's back |
| `add/` | Add a Game (S14): by name (`AddGameModel`), or PDFs picked, scanned (`Scanner`) or shared (`ReviewModel`, and `Batch` for the sorting rules) |
| `settings/` | Settings (S16): light or dark, the account, inviting people |
| `questions/` | Your Questions (S12) |
| `game/` | An open game: `ViewerModel` ties the rest together, `GameScreen` shows it in Talk (S18) or Rules (S4) |
| `talk/` | Asking out loud: `TalkModel` (the button's rules), the microphone, the voice, and the screen |
| `photo/` | Photos that go with a question: made small, added, shown |
| `ask/` `reading/` | The conversation both modes share, and the text bar (S3); a new book being read (S2) |
| `answer/` | The answer as it arrives, its sheet and cards (S5, S9), and the column beside the page on tablets and phones on their side (`AnswerColumn`) |
| `rulebook/` | The pages: sizes and small pictures from the server, sharp ones drawn from the PDF, the highlight (S6) |
| `server/` | The server's routes, the session, the answer's events |
| `design/` | Theme, meeple, shared parts |

- Models are plain classes with state that Compose sees; views take values and functions, and have `@Looks` previews (light, dark, French,
  largest text). Only `app/` says where things really are.
- **Colours and sizes:** `DesignTokens.kt` is generated. Edit `design/tokens.json`, run `node design/generate.mjs`.
- **Texts** are the iPhone's, English and French. Write `R.string.the_english_words` in Kotlin, then run `node Android/scripts/texts.mjs`.
- **TalkBack** reads each screen in order. What needs a drag or a swipe has a button or an action too (the sheet's grabber, the rulebook's pages).
- **Tests** run on the computer, against a scripted server (`support/ScriptedServer.kt`).

## Releasing
Actions → **Android release** → Run workflow, on `main`: a signed bundle to upload to Google Play by hand. The version people see is
`versionName` in `app/build.gradle.kts`; the build number is the workflow's own. First time, and testers: [google-play.md](../docs/google-play.md).

## Trying it without paying
A real server on a throwaway database, with scripted answers. Needs Postgres, `npm ci` in `Engine/`, `Server/` and `Web/`, and the rulebook PDFs.

```sh
cd Web && RULEBOOKS_DIR=… node --import remix/node-tsx ../Android/scripts/demo-server.ts
cd Android && ./gradlew :app:installDebug -PserverURL=http://10.0.2.2:44200
adb shell pm grant app.ackshually.viewer android.permission.ACCESS_LOCAL_NETWORK   # Android 17 and later
```
Sign in as `owner@example.com`; the code is printed by the server. Whatever is said in Talk, it hears `HEARS` ("Can I build twice in one
turn?") and answers with a hum; `GOOGLE=off` tries the phone's own voice. Add a Game finds "Carcassonne" and "Root". In the review, a file whose
name starts with "rush" goes to Power Plant Rush, and one with "score" in it isn't a rulebook.
