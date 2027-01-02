# Replacing keys

Every key we use, and how to replace one. This repo is public: never put a value here, in an issue, a pull request or a log.

## If something leaks

Replace the leaked key first: make the new one, put it in place, check it works, then **revoke the old one**. Until it's revoked,
the leak is still open. If the leak is being used right now, revoke first and accept that the feature is down for a few minutes.

| What leaked | Replace, in this order |
|---|---|
| One key | That one |
| The server's env file, or the droplet | Anthropic, database, Resend, Google voice, Gemini, Brave, reviewers' code. For the droplet, the deploy SSH key too |
| GitHub's `production` environment | Deploy SSH key, database, App Store Connect, Android upload key, then the rest of the table below |

Then look at the spend on each provider's site: ours (`/admin`) only counts calls made through our server.

## The keys

| Key | Made at | Used for | Kept in | To check the new one |
|---|---|---|---|---|
| `ANTHROPIC_API_KEY` | [Claude Console](https://platform.claude.com/settings/keys) | Answers, reading and sorting rulebooks, the daily review | The droplet's env file | Ask a question |
| `DATABASE_URL` | [PlanetScale](https://app.planetscale.com), the database's roles | Accounts, libraries, PDFs | GitHub | Open a game on the website |
| `RESEND_API_KEY` | [Resend](https://resend.com/api-keys), sending only | Sign-in codes, invitations, alerts | GitHub | Sign out, then in: the code arrives |
| `BRAVE_API_KEY` | [Brave Search](https://api-dashboard.search.brave.com) | Finding rulebooks on the web | GitHub | Add a Game with a name that isn't in our list |
| `GOOGLE_TTS_API_KEY` | [Google Cloud](https://console.cloud.google.com/apis/credentials), Text-to-Speech only | Game Night's voice | GitHub | Ask something new in Game Night |
| `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey), a project with billing | Hearing questions on the web | GitHub | Ask out loud on the website |
| `REVIEW_CODE` | Any 6 digits | Apple's reviewers signing in | GitHub | See below |
| `ASC_KEY_P8_BASE64`, `ASC_KEY_ID`, `ASC_ISSUER_ID` | [App Store Connect](https://appstoreconnect.apple.com/access/integrations/api) | Signing and uploading the iPhone app | GitHub | See below |
| `ANDROID_UPLOAD_KEY_BASE64`, `ANDROID_UPLOAD_KEY_PASSWORD` | `keytool` ([how](google-play.md)) | Signing the Android app for Google Play | GitHub, and the owner's password manager | See below |
| `SSH_DEPLOY_KEY` | `ssh-keygen` | GitHub deploying to the droplet | GitHub | See below |

"GitHub" is the repository's `production` environment, which only `main` can use. Never add a key as a repository secret: any
branch could read it.

Not secret, so nothing to replace: `DEVELOPMENT_TEAM`, `SSH_KNOWN_HOSTS`, `ADMIN_EMAILS`, `REVIEW_EMAIL`, `SITE_URL`,
`APP_INSTALL_URL`, `EMAIL_FROM`. (The emails are private, though.)

## A key kept in GitHub

1. Make the new key at the provider.
2. Save it. The command asks for the value, so it stays out of your shell's history:
   ```sh
   gh secret set RESEND_API_KEY --env production
   ```
3. Run the **Server** workflow (Actions → Server → Run workflow, on `main`). It writes the key to the droplet and restarts the
   server.
4. Check it, then revoke the old one.

Deleting a secret from GitHub doesn't remove it from the droplet: the deploy leaves what it isn't given. To turn a key off, delete
its line from the env file too.

**The database:** a new password stops the old one, so accounts and libraries are down until the Server workflow has run.

**`REVIEW_CODE`:** after the Server workflow, put the new code in the reviewers' sign-in details in App Store Connect too.

## The Anthropic key

It's only on the droplet, so it's changed by hand:

1. Make the new key in the Claude Console.
2. On the droplet, replace the value, then restart:
   ```sh
   sudo -u ackshually nano /home/ackshually/secrets/ackshually-server.env
   sudo -iu ackshually pm2 restart ackshually-server
   ```
3. Ask a question, then delete the old key in the Console.

The evals use `ANTHROPIC_API_KEY` from your own machine. Use a separate key there, so either can be replaced alone.

## The App Store Connect key

1. Make a key with the same role as the current one and download the `.p8`. Apple gives it only once.
2. Save the three values:
   ```sh
   base64 < AuthKey_XXXXXXXXXX.p8 | tr -d '\n' | gh secret set ASC_KEY_P8_BASE64 --env production
   gh secret set ASC_KEY_ID --env production       # the 10 characters in the file's name
   gh secret set ASC_ISSUER_ID --env production    # above the list of keys; the same for all of them
   ```
3. Run the **TestFlight** workflow. It uploads a build, which is the test.
4. Revoke the old key, and delete the `.p8`.

## The Android upload key

It only proves to Google Play that a build comes from us. Google keeps the key that signs what people install, so this one can be
replaced, and people notice nothing.

1. Make a new key and export its certificate: [google-play.md](google-play.md), step 1, then
   ```sh
   keytool -export -rfc -keystore ackshually-upload.jks -alias upload -file upload-certificate.pem
   ```
2. In the Play Console, open the app's page about app signing, ask to reset the upload key, and give it `upload-certificate.pem`.
3. Save the two new values in GitHub, as in step 1. Once Google says the new key works, run **Android release** and upload the bundle.

## The deploy SSH key

1. Make one, without a passphrase:
   ```sh
   ssh-keygen -t ed25519 -N '' -C ci-deploy-ackshually-production@github-actions -f ackshually-deploy
   ```
2. On the droplet, add a line to two files, `/home/ackshually/.ssh/authorized_keys` and `/home/vhosts/.ssh/authorized_keys`: the
   same options as the line it replaces (`no-agent-forwarding,no-port-forwarding,no-X11-forwarding,no-pty`), then
   `ackshually-deploy.pub`. In the second, leave the other lines: they belong to other sites.
3. Save it, and delete both files:
   ```sh
   gh secret set SSH_DEPLOY_KEY --env production < ackshually-deploy
   rm ackshually-deploy ackshually-deploy.pub
   ```
4. Run the **Server** and **Server nginx** workflows. Once both have worked, remove the old line from both files.

## Sign-ins and developer tokens

- **Someone's sign-in:** they can sign out everywhere from the iPhone app (Settings, their account). An admin can disable the
  account with `PATCH /v1/admin/users/<id>` `{"disabled": true}`; no page has a button for it. The server keeps only hashes of these
  tokens.
- **Developer tokens** (`DEV_TOKENS`): off in production. See [Server/README.md](../Server/README.md), Developer tokens.
- `RESEND_WEBHOOK_SECRET` isn't set in production. If it ever is, it comes from Resend › Webhooks and is replaced like the others.
