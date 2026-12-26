# Releasing 1.2.0

The last builds sent to the stores are Android 1.1.0 (31 October) and iOS 1.1.0
(1 November). This one adds native modules (notifications, Apple sign-in,
photos, sound, the sign-in sheet, choosing a file, and on Android receiving a
shared one), so it needs new builds of both apps.

Nothing is submitted until the owner says so: the release waits for the rest of the
teaching workflow.

**[owner]** marks what only the owner can do: it needs the owner's Expo,
Firebase, Google Play or Apple account, the server, or a decision. The texts to
paste are in `store/listing.md`.

## 1. The server [owner]

`https://api.makonbook.uz/v1/app/config` said on 25 December 2026:
`"apple": false`, `"push": false`.

1. In the API's `.env`: `APPLE_CLIENT_ID=uz.makonbook.app`, then
   `docker compose up -d`. Without it iPhones show Google and Telegram but not
   Apple, which Apple refuses (4.8).
2. When the new version is on a test phone: `PUSH_PROVIDER=expo`, again
   `docker compose up -d`. Version 1.1.0 is not affected by it.
3. For homework from teachers' PDFs: the API's import must be on, with its limits.
   Off, or an older API: the app hides it.
4. The API with the store changes must be on the server: until then the app asks
   nothing about AI, and has no reports of Mako's answers and no chat rules
   before the first message. Its settings (steps in the API's `deploy/DEPLOY.md`):
   `CONTACT_EMAIL` for the chat rules, `PRIVACY_URL` (empty: the page in
   `store/listing.md`), and `APPLE_TEAM_ID`, `APPLE_KEY_ID` and
   `APPLE_PRIVATE_KEY` for ending Sign in with Apple when an account is
   deleted.
4. Check: `curl https://api.makonbook.uz/v1/app/config` says `true` for both and has `privacy_url`.
5. The demo accounts work with the demo password (sign in once with each).

## 2. Firebase, for Android notifications [owner]

1. https://console.firebase.google.com → the project (or a new one) → Add app →
   Android, package `com.nazacd.makonbookmobile` → download
   `google-services.json`. Do not commit it: the repository is public (git
   ignores it).
2. Give it to EAS, from the project folder:

   ```
   eas login
   eas env:set production --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
   eas env:list production
   ```

   The list must show `GOOGLE_SERVICES_JSON` and `EXPO_PUBLIC_DESMOS_API_KEY`
   (without the second the calculator says "not configured").
   `app.config.js` puts the file into the build. Without the variable the build
   works as before, with no notifications on Android.
3. The key Expo sends with: Firebase → Settings → Service accounts → Generate
   new private key. Then `eas credentials` → Android → production → Google
   Service Account → Manage your Google Service Account Key for Push
   Notifications (FCM V1) → upload it. Never commit this file: it is a secret.
4. If the API key in `google-services.json` is restricted in Google Cloud, allow
   the Firebase Installations and FCM Registration APIs, and use the SHA-1 of
   Play's app signing key (Play Console → App integrity), not the upload key.

## 3. Build [owner's Expo account]

From `main`, with a clean checkout:

```
npm ci
npm run typecheck && npm run lint
eas build --platform android --profile production
eas build --platform ios --profile production
```

- The version (1.2.0) comes from `app.json`; EAS counts the build numbers.
- iOS asks for the Apple account the first time. Say yes to setting up Push
  Notifications, and let EAS renew the provisioning profile: the app now has
  Sign in with Apple and notifications.
- Leave the build image alone (the default is the one for this Expo version).

## 4. Try it on real phones, before submitting

Android from the alpha track, iOS from TestFlight (step 5 puts both there):

- sign in with a password, Google and Telegram, and on iPhone with Apple; make
  a new account and delete it. Google and Telegram must open over the app, not
  in the browser, and come back signed in. Close the page once without signing
  in: the app must be as before. For Telegram, go to its app and come back;
- allow notifications, then on the server
  `docker compose exec api makonbook push test student <client id>`: it arrives,
  and a tap opens the right screen;
- scan an attendance code; take a mock test offline; the calculator opens;
- a question to Mako: the app asks about AI first; say no, see that he is off,
  switch him on; report one of his answers;
- an Arena duel and a chat message: first the rules; report and block;
- the privacy policy from Me, Welcome and the parents' settings;
- as a teacher: import a PDF with the file picker; then from Telegram, on
  Android both by tapping the PDF ("Open with") and by sharing it, on iPhone
  with share → SATMAKON ("Open in" or "Copy to"), each with the app closed and
  with it open; switch the internet off while it is being sent, close the app,
  open it again: it goes on. As a student: the PDF must only get a kind "no";
- choose a profile photo; a homework check;
- as a parent, with the 5-digit code: the four pages in Uzbek and Russian, with
  the phone's largest text too; a notification for a lesson, a week and an exam
  opens the right page and line, also with the app closed; "Qo‘ng‘iroq qilish"
  opens the phone's dialer and "Telegram" the chat; two children, one press to
  change between them;
- as a teacher: More, "What parents see": the phone number is right, and the
  Telegram username appears for a parent only after "Yes, this is me".

## 5. Submit

```
eas submit --platform android --profile production --latest
eas submit --platform ios --profile production --latest
```

Android goes to **Closed testing – Alpha** (`eas.json`), iOS to TestFlight.
Android needs the Play service account key and iOS an App Store Connect key;
if EAS does not have them it asks for them **[owner]**.

## 6. The store forms [owner]

First put the new privacy policy online (`store/listing.md`, "Privacy policy").

**Play Console**

| Form | Answer |
|---|---|
| Store listing, screenshots, release notes | `store/listing.md`, "Texts" and "Graphics" |
| Privacy policy | the same address, new text |
| App access | the two demo accounts and their notes |
| Data safety | the table; accounts **can** be created now; deletion link = the privacy policy |
| Content rating | fill in again: users **can** interact |
| Target audience | 13 and over |
| Ads, Advertising ID | No |

When the testers are content: Testing → Closed testing → the release →
**Promote release → Production**. If production is not open for the app yet:
Dashboard → Apply for production.

**App Store Connect**

| Form | Answer |
|---|---|
| New version 1.2.0: texts, screenshots, What's New | `store/listing.md` |
| Build | the one from TestFlight |
| App Privacy | the table: collected and linked, no tracking |
| Age rating | answer again: chat and user content are new |
| App Review Information | demo student, and the notes (teacher, chat, deletion, phone number) |
| Export compliance | asked only if the build does not say it: exempt encryption |
| Release | "Manually release this version" is the safe choice |

## 7. After it is live [owner]

- `min_app_version` on the server only when older apps must stop working. On
  iPhone its button opens the App Store's page, which exists once the app is
  public there.
- Watch the Arena's reports in the admin panel daily.
