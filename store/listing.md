# Store listings: SATMAKON 1.2.0

Everything to paste into Play Console and App Store Connect. The steps are in
`store/release.md`. Character limits are the stores'; all text below fits.
Demo passwords are not in this repository (it is public): type them into the
consoles yourself.

What is said here was read in the app's code and in the API's code and spec
on 25 December 2026.

## Texts

**Name** (8/30, both stores)

```
SATMAKON
```

**Short description** (Google Play, 71/80)

```
SAT practice, lessons, vocabulary, live duels and classes at SAT MAKON.
```

**Subtitle** (App Store, 29/30)

```
SAT practice, words and duels
```

**Keywords** (App Store, 96/100)

```
digital sat,test prep,math,reading,writing,vocabulary,flashcards,mock test,uzbekistan,attendance
```

**Full description** (Google Play and App Store, 2084/4000)

```
SATMAKON is the app for preparing for the SAT, made by SAT MAKON. Make a free account to start, or sign in with your school account if you study with us.

Practise
• Mock tests: timed Reading and Writing and Math modules like the digital SAT, with your scores and an explanation for every question. Download a test once and take it without internet
• Question bank and Training Hall: practise a topic, race the clock, and come back to the questions you missed
• Roadmap: answer a few questions about your goal and get a path of lessons, level checks and homework
• Words: vocabulary lists with spaced repetition, word games, and decks you make yourself
• Library: SAT MAKON's own books, to read in the app
• Desmos graphing calculator for Math

Play
• The Arena: live one-to-one duels on SAT questions, with ratings, friends, cups and chat. You can report messages and players and block people
• Competitions: timed contests with a results board

For SAT MAKON students
• Classes, schedule and attendance: check in by scanning your teacher's QR code
• Homework, level checks and exams from your teachers, with their deadlines
• Mako, an AI tutor: hints and explanations, one question at a time. He is an AI and can make mistakes
• Support lessons: ask a support teacher for help with a topic
• Lesson ratings and exam results

For parents
Enter your child's 5-digit parent code and see, in simple words in Uzbek or Russian: how today went and when the next lesson is; grades out of 5; a diary with attendance and homework for every lesson; and the teachers, to call or message. You can also write to the school. No account needed.

For teachers
Take attendance with a rotating QR code, set work, rate lessons, check homework and follow each group's results.

Level check
New to the SAT? Take the free level check: a timed placement test in Math or English (50 questions, 60 minutes) that recommends where to start: Foundation, Pre-SAT or Advanced. No account needed, and it works offline.

Some tests, lessons and features are open only to students in SAT MAKON's groups.

SAT® is a trademark registered by the College Board, which is not affiliated with, and does not endorse, this app.
```

**Release notes 1.2.0** (411/500, both stores)

```
A new SATMAKON:
• Make a free account and get a study plan for your SAT goal
• The Arena: live duels, friends, cups and chat
• Question bank, Training Hall, competitions and the Library
• Homework and lessons from your teachers
• Mako, the AI tutor, for students in our groups
• Notifications about your classes, homework and results
• A simpler app for parents: today, grades, diary and teachers
• A new look, light and dark
```

**Graphics**

| Field | File | Spec |
|---|---|---|
| App icon (Play) | `store/icon-512.png` | 512×512 PNG |
| Feature graphic (Play) | `store/feature-graphic.png` | 1024×500 PNG, no transparency |
| Phone screenshots | new ones, taken on phones | Play: 2 to 8, 16:9 or 9:16. App Store: 1 to 10 in the sizes App Store Connect asks for |

The old screenshots show the app of 1.1.0: replace them all. In this order:
Home, a mock test question with the calculator, a result, a duel in the Arena,
the roadmap, a word card, Mako on a question, Classes, the parent's screen.
Take them with the demo accounts. In the Arena's global chat and boards other
people's names and photos show: leave those screens out.

**Store settings**: App, Education; tags Education, Test preparation; contact
support@satmakon.com, +998555111600, https://sat-makon.uz.

## Privacy policy

Replace the page at https://sites.google.com/view/makonbook-privacy-policy/
with `store/privacy-policy.html` (plain text: `store/privacy-policy.txt`)
**before** either version is submitted. The address stays the same.

## Sign-in for the reviewers

Google Play: App content → App access → restricted; leave "Allow Android to use
the credentials…" unchecked. App Store: App Review Information → sign-in
required, with the student in the two fields and the rest in the notes.

**Student**: `demo.student`. **Teacher**: `demo.teacher`. Both have the demo
password.

Student, any other information:

```
The first time, tap Skip, choose "I study at SAT MAKON", then "Sign in", and use the username and password. The round button in the middle is Home; on Home it opens every section (the Arena, Library, Competitions...). Mock tests are under Practice. Mako, the AI tutor: Practice, Question bank, start a set, tap Ask Mako under a question. The first time the app asks whether your text may be sent to the AI company; "Report this answer" is under each answer. Me shows the parent code. Parents: sign out, tap "Ota-onalar uchun" and enter that code. The Level Check needs no account.
```

Teacher, any other information:

```
Today lists the lessons of a demo group that is open at any hour. Start attendance to show a rotating QR code; "Scan" in the student account on a second phone checks in with it.
```

For Apple's notes add:

```
Chat between people: open Home, the round button, Arena, Chat. Before the first message the app shows the chat rules and asks whether messages may be checked by an AI. Hold a message (or tap its "more" button) to report it or block its writer; a player's page has Report and Block too. Messages are checked automatically before others see them, and reports go to our office.

AI: before any text goes to an AI (Anthropic), the app asks once and says what is sent. "No, thanks" switches those parts off; the answer can be changed in Me, "My text and AI". The privacy policy is linked on the first screens and in Me.

Deleting an account: accounts people make in the app have "Delete account" at the end of Me. To see it without a phone number: Create an account with an email address; the next screen asks for a phone number and has "Delete this account". The demo accounts belong to the school and do not show it.

Phone number: a new account must add one because the school finds a student's classes by it. SMS codes go to Uzbek numbers only; Telegram works with any number. Please use the demo accounts for everything else.
```

## Google Play: App content

### Data safety

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes |
| Which methods of account creation does your app support? | Username and password; username and other authentication (email code); OAuth (Google, Telegram) |
| Link where people can ask for their account to be deleted | the privacy policy's address (its section "Deleting your account and information") |
| Can people ask for some data to be deleted without deleting the account? | No |

All types below are **collected**. None is **shared**: Google does not count
service providers who work on our instructions (hosting, Expo, Anthropic, the
SMS and email senders), nor what people choose to show others in the Arena.
None is processed ephemerally.

| Category → type | What it is | Required? | Purposes |
|---|---|---|---|
| Personal info → Name | name on the account; checked by the AI only with permission | Required | App functionality, Account management |
| Personal info → Email address | email sign-up, Google | Optional | App functionality, Account management |
| Personal info → User IDs | username, account id, linked Google or Telegram account | Required | App functionality, Account management |
| Personal info → Phone number | sign-in; free accounts must add one | Required | App functionality, Account management |
| Personal info → Other info | school year, SAT dates, scores and target, dream university | Optional | App functionality, Personalization |
| Photos and videos → Photos | the profile picture | Optional | App functionality, Account management |
| Messages → Other in-app messages | Arena chat, questions to Mako, parents' messages, notes to support teachers | Optional | App functionality; Fraud prevention, security, and compliance |
| App activity → App interactions | the days an account was used | Required | Analytics |
| App activity → Other user-generated content | answers, vocabulary ratings, decks, saved questions with notes, reports | Optional | App functionality |
| App activity → Other actions | attendance check-ins, matches | Optional | App functionality |
| Files and docs → Files and docs | a teacher's PDF with exercises, sent to be read as homework | Optional | App functionality |
| Device or other IDs → Device or other IDs | random install id, push token | Required | App functionality; Fraud prevention, security, and compliance |

Not collected: location, financial info, health, videos, audio, calendar,
contacts, crash logs and diagnostics (there is no such SDK), web browsing,
advertising ID.

### Content rating

Fill in the questionnaire again: the answers of 1.0 are no longer true.

| Question | Answer |
|---|---|
| Category | Reference, news or educational |
| Can users interact or exchange content? | **Yes**: public chat, chat with friends, usernames and photos in the Arena, shared vocabulary decks |
| Is the content moderated, can users report and block? | Yes: rules shown first, an automatic check, reports to the office, blocking |
| Does it share users' location with others? | No |
| Digital purchases, gambling, violence, sex, drugs, bad language | No |

### Other declarations

| Section | Answer |
|---|---|
| Ads | No |
| Target audience | 13–15, 16–17, 18 and over; no under-13 group |
| Advertising ID | No |
| Government, Financial, Health, News | No |
| AI-generated content, if asked | Yes, text: Mako. People can report each answer in the app ("Report this answer"). Teachers check every question read from their PDF before students get it |
| Permissions | Camera (QR code), notifications. No form is needed for these |

## App Store: App Privacy

"Do you or your third-party partners collect data from this app?" → **Yes**.
Every type below is **linked to the user** and **not used for tracking**.

| Type | What it is | Purposes |
|---|---|---|
| Contact Info → Name, Email Address, Phone Number | the account | App Functionality |
| User Content → Photos or Videos | the profile picture | App Functionality |
| User Content → Customer Support | parents' messages to the office | App Functionality |
| User Content → Other User Content | Arena messages, questions to Mako, answers, decks, notes, reports, teachers' PDFs with exercises | App Functionality |
| Identifiers → User ID, Device ID | account id and username; random install id and push token | App Functionality |
| Usage Data → Product Interaction | the days an account was used | Analytics |
| Other Data | study plan, attendance, ratings and results | App Functionality, Product Personalization |

## App Store: other answers

| Question | Answer |
|---|---|
| Age rating: messaging and chat | Yes |
| Age rating: user-generated content | Yes |
| Age rating: advertising, gambling, loot boxes, violence, mature themes, medical | No |
| Age rating: contests | Yes if a competition with a prize is planned (Competitions can show one), else None |
| Made for Kids | No |
| Sign in with Apple | on in the app; it shows only once the server has it (`store/release.md`, step 1) |
| Export compliance | uses only exempt encryption (`usesNonExemptEncryption` is false in the app) |
| Content rights | contains third-party content: say yes only if you hold the rights |
| Advertising identifier | No |
