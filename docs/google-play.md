# The Android app on Google Play

What the owner does, in order. Nothing here has been done yet: no key, no app in the Play Console, no upload. This repo is public: no
emails, passwords or test links in it.

**Before the first tester:** #217 (privacy policy) is merged, and someone has tried the app on a real Android phone.

## 1. Make the upload key (once)

It proves to Google that a build comes from us. In a terminal, outside the repo:

```sh
cd ~/Documents
/Applications/Android\ Studio.app/Contents/jbr/Contents/Home/bin/keytool -genkeypair -keystore ackshually-upload.jks \
  -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Ackshually"
```

It asks for a new password: let your password manager make it. Then give both to GitHub. The second command asks for the password:

```sh
base64 < ackshually-upload.jks | tr -d '\n' | gh secret set ANDROID_UPLOAD_KEY_BASE64 --env production --repo YBadiss/ackshually
gh secret set ANDROID_UPLOAD_KEY_PASSWORD --env production --repo YBadiss/ackshually
```

Keep `ackshually-upload.jks` in the password manager too, then delete it from `Documents`. If it's ever lost, Google can accept a new
one: [keys.md](keys.md).

## 2. Create the app (once)

[Play Console](https://play.google.com/console) → **Create app**:

| Asked | Answer |
|---|---|
| App name | Ackshually |
| Package name | `app.ackshually.viewer` (can't be changed later) |
| Default language | English |
| App or game | App |
| Free or paid | Free |

Accept the declarations. Let Google make the app signing key: that is its default.

## 3. Build it

GitHub → Actions → **Android release** → **Run workflow**, on `main`. When it's green, download `ackshually-N` at the bottom of the run's
page and unzip it: the `.aab` file is inside. GitHub deletes it after 7 days. Anyone signed in to GitHub can download it too: it holds no
secret, and the app still needs an invitation.

## 4. Give it to testers

Play Console → the app → **Test and release → Testing → Internal testing**.

1. **Testers:** create an email list with the Google account each person uses on their phone. Up to 100 people.
2. **Create a release**, drop the `.aab` in, write a line about what's new, then publish it.
3. Back in **Testers**, copy the link and send it to them. They open it on their phone, accept, and install from Google Play. The first
   time, the link can take a few hours to work.
4. They also need an Ackshually invitation, as on the iPhone.

Internal testing needs none of Google's forms. Next versions: steps 3 and 4.2 only.

## Later: more than internal testing

- **For everyone on Google Play:** a personal account first needs a *closed* test with at least 12 people who stay in it for 14 days in a
  row. Internal testers aren't a closed test.
- **The forms** come with the closed test: store page, content rating, sign-in for the reviewers (the same email and code as Apple's:
  `REVIEW_EMAIL`, `REVIEW_CODE`), and Data safety.

### Data safety: a first draft

Check it against the [privacy policy](https://ackshually.app/privacy) and Google's definitions when the form is filled in.

| Google's name | What it is here | Why |
|---|---|---|
| Email address, name | Signing in, invitations | App functionality, account |
| Photos | Added to a question, or pages scanned | App functionality |
| Voice or sound recordings | Questions asked in Talk. Google turns them into text and can keep them up to 55 days, so this isn't "ephemeral" | App functionality |
| Files and docs | Rulebooks | App functionality |
| Other user-generated content | Questions, answers, games | App functionality |
| App interactions | How many questions, about which games, last visit | Analytics |
| Diagnostics, device or other IDs | Google's scanner sends these to Google, not the pages. Errors and IP addresses on our server | Analytics, functionality |

- Encrypted on the way: yes. Sold, or used for ads: no.
- Shared: companies that work for us (Anthropic, Google, our hosts) don't count as sharing if they only follow our instructions. To check
  for each before answering.
- **Deleting an account:** in the app's Settings, and Google also wants a web page that works without the app. The website's Settings does
  it, but only once signed in; the page we give Google must say so clearly. The privacy policy explains it, under "How long".
