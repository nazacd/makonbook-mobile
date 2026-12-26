# SATMAKON design

The design source of truth for the app. Read it before any UI change; update it when a decision changes. Token values live in `src/global.css` and `src/design/colors.ts`; this file says why.

The look comes from the web app (`makonbook-web`: `docs/design.md`, `app/src/styles.css`). The phone app is not a copy of it: the same brand, built as an iOS app on iPhones and a Material app on Android.

Every shared piece can be seen on a phone on the **Design kit** screen (`/kit`, development builds only: a button on Welcome, a row in Profile).

## App read

SAT study companion and class tool for **students 16–20** (on their phones between classes), **teachers** (attendance, assignments and progress on the go) and **parents** (read-only, Uzbek or Russian). Android and iOS are both first-class; the web build only has to compile.

**Feel: encouraging and clear.** A bright, soft, rounded app with one strong colour and a mascot. It talks to the student in the second person: short, warm, a little witty. Empty states say what will appear and how.

## Principles

- **One brand colour, a few category colours.** SATMAKON purple is for the main action, the active tab, links and counters. Each area has its own hue (below), used faintly: a card's top tint, its label and icon chip. Colour means something.
- **Big number, tiny label.** A figure in extra-bold tabular numbers beside or above a small uppercase label (`Stat`, the `micro` type style).
- **Soft, rounded, flat.** Near-white canvas, white or tonal cards, no shadows except on things that float.
- **Native on each platform.** Glass, grouped lists and continuous corners on iOS; tones, pills and ripples on Android. Never glass on Android, never a Material look on iOS.
- **The test screens stay Bluebook-like** (white, its blue for the chosen answer) so test day feels familiar.
- **Nothing moves for ever.** See Motion.
- **Our own words.** HolliHop group names are working labels, never titles: `lib/groups.ts` turns "MR SARVAR FOUND MATH 17:00 TTS" into "Foundation Math" + "Mr Sarvar". Names in normal case.

## Colour

Light and dark are both defined; classes switch on their own (never `dark:` variants).

| token | light | dark | use |
|---|---|---|---|
| `brand` | `#fbfbfb` | `#161618` | the canvas |
| `surface` / `surface-2` | `#ffffff` / `#f4f5f7` | `#1f1f22` / `#29292d` | cards; inputs, tiles, tracks |
| `line` / `line-soft` / `line-strong` | `#e6e8ec` / … / `#c9ced8` | `#323238` / … / `#4a4a52` | hairlines, outlines |
| `ink` / `ink-2` / `ink-3` | `#10131a` / `#5b6472` / `#666e7c` | `#eceef2` / `#a3abb8` / `#8a92a0` | text |
| `title` | `#1a0b3d` | `#eceef2` | page titles |
| `primary` / `on-primary` | `#3e008e` / white | `#7c3aed` / white | the main action |
| `accent` / `accent-tint` | `#4b12a6` / `#efe7fb` | `#b9a1ff` / `#2b2340` | links, selection, counters; their background |
| `good` `watch` `bad` `info` (+ `-tint`) | `#157e3c` `#9c5f07` `#b91c1c` `#1d4ed8` | `#4ade80` `#facc15` `#f87171` `#60a5fa` | state text on its tint |
| `track`, `fill-good/watch/bad` | `#ebe5f5`, `#16a34a` `#d97706` `#dc2626` | `#2f2a3c`, `#4ade80` `#fbbf24` `#f87171` | bars and rings |
| `gold` | `#f6c343` | same | goals, medals, celebration |
| `paper` `paper-2` `bar` `engine` `on-engine` | white, `#f1f1f3`, white, `#2f44b7`, white | `#1b1b1e`, `#27272b`, `#1b1b1e`, `#7d8cff`, `#10131a` | test screens |
| `tone-0` … `tone-4` | `#ffffff` `#f7f5fa` `#f2eff7` `#ece8f3` `#e6e1ee` | `#111113` `#1b1a1f` `#201f25` `#2a2930` `#35333c` | Android's surfaces, lowest to highest |

**Category hues** (`Hue` in `colors.ts`): plan = primary · classes = orange · mistakes = blue · week and streak = amber · continue = pink · vocabulary = violet · scores = slate · roadmap = teal · due work = green · Math = math · English = english.

Rules:
- **Every text colour reaches WCAG AA** (4.5:1) on `brand`, `surface`, `surface-2`, `tone-1` and `tone-2`. Five light values are a shade darker than the web's for that reason: `ink-3`, `good`/`green`, `watch`/`amber`, `slate`, `math`.
- **In dark, `primary` is a fill, never text**: it is too dim on the canvas. Text and links use `accent`.
- Raw values come from `useColors()` inside a component; `withAlpha(hex, a)` for ripples and tints.
- The QR code is always dark on white. Question images sit on white tiles in both themes.
- Teacher initials keep the avatar set's six colour pairs (`swatches`), as on the web.

## Type

**Nunito everywhere** the app draws text, in four weights (Medium 500 for reading, SemiBold, Bold, ExtraBold) and two italics (practice passages use them). The system font stays only where the OS draws: tab bar labels, navigation bar titles, alerts.

- Each weight is its own font file and family. Use `<Text variant="…">`, or `weight="bold"`; never `fontWeight` or a `font-*` class on top (Android and browsers would fake the weight). `Text` turns a `fontWeight` or italic it is given into the right family.
- Scale (`src/design/typography.ts`): largeTitle 32 · title 26 · title2 21 · title3 18 · headline 16 bold · body 16 · callout 15 · subhead 14 · footnote 13 · caption 12 · micro 11 uppercase. Big figures: `fonts.extraBold`, tabular numbers, about −0.03 em tracking.
- Text follows the phone's font size, capped at 1.4× (1.2× for display sizes); the timed test screens are fixed.
- **Uzbek o‘ and g‘ are written with ‘ (U+2018)**, as `lib/parent/i18n.ts` does. Nunito draws ʻ (U+02BB) very wide.
- The pixel font (`fonts.pixel`, `fonts.pixelBold`) is for achievement toasts and slabs only.

## Shape and space

- Radius: chip 10 · control 12 · card 16 · panel 20 · full. iOS corners are continuous (`borderCurve`). Android buttons, the segmented control and the navigation indicator are full pills; its cards are 20.
- iOS separates with 1 px hairlines; Android with tone steps, no hairlines on cards or between list rows.
- Shadows only on what floats: the Android FAB. Glass on iOS.
- Screen gutter 16 dp; card padding 18; touch targets ≥ 44 dp (48 on Android controls). Heights that must be exact are in dp (`style`), not classes.
- A card may carry its category's **top tint** (`<Card tint="teal">`) and label (`<CardLabel>`).

## Motion

- **Respond on press-in**: `Tappable` (sinks on iOS, ripples on Android) or a list row's highlight. Never feedback only on release.
- **Springs, not durations** (`src/design/motion.ts`); bounce only after a gesture with momentum.
- **Nothing repeats without end.** On Android every animated frame is work on the main thread (measured on an Honor, debug build: one endless loop held about a third of it; fourteen animated mascots froze the app and stopped images from loading). An animation plays, then rests. The exception is a loader, while it is on screen.
- Reduce Motion: movement becomes a fade, or nothing.
- Haptics only for success, error and a changed selection.

## Two platforms

Shared components that differ are three files: `X.ios.tsx`, `X.android.tsx`, and `X.tsx`, which re-exports the Android one for TypeScript and the web build. Their props live in `X.types.ts`. Route files are never split.

| | iOS | Android |
|---|---|---|
| `Tappable` | sinks on press-in | ripple, clipped to the corners |
| `Glass` | Liquid Glass (iOS 26), the system material before, opaque with Reduce Transparency | a solid tone |
| `Button` | primary filled, `tonal` tinted, `secondary` grey; 50 pt, radius 14 | filled, tonal, `secondary` outlined; 52 dp pills |
| `Card` | white, hairline, radius 16 | `tone-1`, no border, radius 20 |
| `Section` + `ListRow` | inset grouped, chevrons, inset hairlines | Material list: 56 dp rows, no chevrons, no dividers, accent subheader |
| `SegmentedControl` | raised segment on a grey track | one outlined pill, the chosen segment tinted with a check |
| `TextField` | filled, label above, ring on focus or error | outlined, the label rises onto the outline (`on` = the surface behind it) |
| `Chip` | status pill; filter capsule | status pill; 8 dp filter chip with a check |
| `FloatingAction` | purple glass circle | FAB, radius 16, can carry its label |
| `SheetHeader` | centred title, Done | drag handle, title, close |

Shared as they are: `TopTint`, `CardLabel`, `Stat`, `ProgressBar`, `ProgressRing`, `Skeleton`, `EmptyState` (icon or picture), `ErrorState`, `Notice`, `Icon`, `Avatar`.

**Glass is for chrome only**: tab bars, navigation bars, the Scan button, small floating toolbars and HUDs. Never on lists, reading passages or exam cards. Never fade a glass view with opacity (at 0 it stops drawing).

**Sheets**: a short side task opens with `useFormSheetOptions()` (the system form sheet on iOS, a bottom sheet on Android; no navigation bar inside, start with `<SheetHeader>`). A form with a title bar uses `useSheetOptions()` (iOS sheet, Android push).

**Icons**: Lucide everywhere the app draws, through `<Icon as={…}>` (1.75 stroke), the tab bar included.

## The tab bar and the sections

After the SATASHKENT app's, by the user's decision (30 Nov 2026): the app's own bar, not the system's.

- **The bar**: 64 dp above the bottom inset; glass on iOS, `tone2` on Android. Tabs are an icon over a caption; the open one has a pill of `accentTint` behind its icon, the icon in `accent` and the word in `ink`; the others are `ink2`.
- **Home is the round button in the middle**: 60 dp, `primary`, standing 14 dp above the bar's top edge, ringed in the bar's colour on Android (on glass it floats on a shadow). It shows a house from other tabs (go Home) and a grid on Home (open the sections). Holding it anywhere opens the sections.
- **The sections sheet**: a form sheet titled "Everything". Sections in a four-column grid under small-caps headings, each a `SectionTile` (a 56 dp rounded square in the section's hue with a glyph) over its name on two lines at most; under a hairline, quiet links in two columns.
- **A section's hue is its identity**: the same tile wherever the section is named. The hues are light in the dark theme and dark in the light one, so the glyph takes the other end (near-black on dark, white on light); the brand purple keeps white.

## The first run

After the SATASHKENT app's (`.design/reference-satashkent-mobile.md`): the account comes last.

- **Slides**: a night sky behind the shield and name (`art.startSky`, over the brand purple until it has loaded; "Sign in" as a quiet pill in the top corner), a sheet with a 32 dp top radius rising over it. One headline and line stay while the slides turn ("Your road to 1600 starts here"). Each slide is **a small phone, drawn in code** on a tinted stage (`accentTint`, radius 28): a bezel in `primaryDeep`, a speaker bar, a tiny app row with the shield, then one of the app's screens in miniature, with one piece lifted out as a chip half over the phone's edge. The phone is taller than its stage, so its lower end is cut off. Under it a title (`title2`) and two lines; dots with the current one as a pill; one full-width button; "Skip" plain under it (its room stays on the last slide, so the button doesn't move). The night cards inside (the road, the podium) keep one deep violet in both themes. Text inside the phone is 8–13 dp and never scales. Each slide plays **one entrance, about 1.8 s, the first time it is shown** (the phone rises, the road draws itself, the ring fills, the podium grows, the chip drops in) and then rests; Reduce Motion shows the end at once. The stage's height follows the room there is (190–300 dp).
- **The Level Check, offered**: after the last question, a screen in the questions' frame: the title, Mako reacting to what stands (a score named, a test paused, one done, both done), the two subject cards of the Level Check's own screen, each saying how its test stands (a chip "In progress" with what is answered and the minutes left; "Done" with the level and "about 560 of 800"), two quiet lines (how long, what is kept), and the footer: "Back", then "Skip for now" as a secondary button until a test is done, "Continue" as the main one after.
- **A question a screen**: "Skip" as an outlined pill top left, dots and "3 of 7" top right, the question as a title, **Mako beside a speech bubble** answering the last choice (`MakoSays`: one line, an emotion, still), then the answers. A footer with a hairline: "Back" plain on the left, the main button filling the rest. Choices are outlined tiles; the chosen one takes the accent's outline and tint, an icon tile filled with `primary`, and a tick.
- **The goal** is a row of rising bars from today's score to 1600: filled up to the goal (the goal's at full strength), dashed outlines beyond, "+330" in a pill over it. Tap or drag; the steppers under it split it by section.
- Words are ours and short. Mako never repeats the title; he reacts.

## Home

A launch pad first, reading second (after the SATASHKENT app's; the user's decision of 30 Nov 2026).

- **Header**: the person's picture (opens Me), "Hi, name" over their level, then two 44 dp chips on `surface`: the streak (a flame and the count; grey when today hasn't continued it) and the bell with its count.
- **Mako's line**: Mako at 64 dp beside a bubble with his headline, a line of why, and his first step in `accent` with an arrow. The whole bubble is the button. He stands in the day's mood and plays once.
- **The banner**: 176 dp, radius 24, one slide at a time. A slide is one of the night scenes, darkened from the left under the words: a small-caps label, a headline of two lines at most, the action with an arrow, all white. Dots under it, the current one a pill. It turns by itself once through (5 s a slide) and then rests; a touch stops it.
- **Today's plan**: one card to press: a round `primary` mark, "Today's plan" in small caps, the thing, a line about it; a cross in its corner puts it away for the day.
- **Shortcuts**: four cards two by two, 116 dp tall: the section's name, a line about it now ("4 to repair", "5 due"), its `SectionTile` (40 dp) in the bottom right corner.
- **Section headings**: a 4 dp bar of `primary`, then the title.
- **"More to do"**: the other sections as tiles 132 × 108, radius 22, solid in the section's hue, with its glyph small on top, large and faint in the corner, the name at the bottom, and a count in an outlined pill when there is one. The row scrolls sideways to the screen's edges.
- **"Your numbers"**: the reading cards, 14 dp apart, each with its `CardLabel` and top tint in its hue. One is solid: **Your SAT**, the brand purple in both themes with white text. **Big number, tiny label** inside every card; a card's one action is a button at its start, or the whole card is the button.
- A status is a `Chip` (word and colour, never colour alone): marks, lesson states, "nothing yet today".
- The answer to a check-in is Mako with a mark at his side: he cheers on time, worries when it failed.

## Practice tests

- **The Practice tab** (7 Dec 2026, after the web's Practice page; the path of dots is gone): the title, four shortcuts two by two (the same cards as Home's), a "Mock tests" heading, a slim score strip (latest full test, its change, the best, the sparkline), a search once there are seven tests or more, **All / In progress / Passed** with counts, then the tests as **cover cards** (`components/practice/TestCard.tsx`): a 16:9 cover (the web's own eight pictures, the same one per test as on the web: `coverOf`), a chip top left (New, Due 9 Dec when a teacher set it, In progress, Done, Locked), the day's name and one line at the foot, the score "of 1600" or "Module 2 of 4" with a bar along the foot, and the actions under it (Start; Continue and a discard; See results, Retake and History; or why it is locked). All is every test in the catalog's order with the locked ones greyed at the end; a pill bottom left, clear of Scan, goes to **the first test still to do** whenever its card is out of view. The phone's own: the cover's other corner says what is on the phone (its size to download, "On this phone", "Update", or "Needs internet" offline). A cover's words and chips are fixed colours (white on the picture), not the theme's: they sit on a picture. A locked cover is greyed with a grey laid over it in `mixBlendMode: 'saturation'` (the `filter` greyscale works on Android only). The list is virtualised: a full program is fifty cards.
- **A test's page**: its mark large in the section's hue, "Mock test" as a chip and the name, centred; "What to take" as three choices side by side (full test, R&W, Math: the time large, the questions under it); the facts as rows in a card (icon, label, value on the right); "What to expect" as four lines with small icons; History as a row; one button fixed at the bottom, which downloads, updates, continues or starts what was chosen.
- **A result**: the score on `primaryDeep` in both themes (small caps "Estimated score", the number at 64, "of 1600", the sections under it), a line saying whether it reached the teachers, a card per module with its counts and the grid of questions, and a tonal button on to the Training Hall when something was wrong or blank.
- **A question's review**: where it is from, the verdict as chips (`bad` for the student's answer, `good` for the right one), a thin bar with "81% got it right" in the colour of how it went, the question, the choices (the right one outlined in `good`, a wrong pick in `bad`), "Why" in a card with an `info` edge, then two outlined pills, "Ask later" and "Report", and a footer with Back, "4 of 6" and Next.
- **Reporting** is a sheet: a flag in a circle, a line saying the score isn't affected, reasons as chips, a note, "Send report". The pill then reads "Reported" in `good`.

## Me, the dashboard layout, parents

- **Me** leads with the person: the picture at 104 dp with a small camera badge on its edge (it opens Edit profile), the name as a title, the username under it, then one or two chips (the school's own or a free account; the level). Under it the parent code as a card: five digits at 38 with wide spacing, a tinted Share pill beside them, one line of explanation. Everything else is lists (`Section`, `ListRow`): inset grouped boxes with hairlines on iOS, tonal groups with accent subheaders on Android. Values sit at the row's end; the appearance control is a segmented control inside its group; Sign out and Delete are a group of their own in `bad`, with the version under it.
- **Dashboard layout** is a sheet of rows, each a card of Home by name: its tile in its hue, its name and a line, then three small buttons (up, down, a minus in `bad`). What is not shown sits under its own small heading, dimmed, with a plus in `good`. No dragging: the arrows are easier to hit and to read aloud. A plain "Back to the usual layout" shows once anything was changed.
- **Parents** have an app of their own inside the app, for people who may not be used to apps: four pages, each understood in five seconds. One main thing a page, first and largest (Home's sentence, the grade at 52, the month's sentence, the call button); text no smaller than 15, mostly 17; whole short sentences, no short forms, no charts, no percent on the first look; every colour with a word and a sign; at most one press to anything more. Amber is the strongest colour (something to keep an eye on), never red. Buttons are full-width and say what they do.

## Words

- **The tab**, top to bottom: the title with two round buttons (how it works, lists and pace); a hero on `primaryDeep` in both themes (the count at 60, a line, small pills, a white "Start studying", and a fan of three cards in the corner with the word that comes first); "Ways to practise", four cards two by two (a tile in the way's hue, a chip for where it stands, a name, two lines); "Your lists" as cards with a bar; "Decks", two tiles (mine on a surface, the community's filled teal); then "Your numbers": today as a ring with the week's seven circles and the streak, the leaderboard's top three, progress as a stacked bar and three small figures.
- **Studying**: a close cross, a thin bar, what is left as three chips (the kind in hand is lit); the card, 24 dp corners, at least 340 dp tall: the word alone at 44, and on its back the word, the meaning at 20, the sentence with the word in bold behind a rule, the picture. It turns on the default spring around its upright axis; with Reduce Motion it changes in place. Then four tinted buttons, each rating in its own state colour (`bad`, `watch`, `good`, `info`) with when the word returns.
- **A game** is full screen: close, its name, a small pill on the right (the clock, a run of right answers), "3 / 10", a 4 dp bar. Pairs: two columns of 92 dp tiles, words centred and bold, meanings small; chosen is outlined in `accent`, joined is `good` and fades, wrong is `bad` and shakes. Unscramble: the meaning in a card, slots with a 3 dp lower edge, letters as purple keys on a darker edge that go down when pressed, three helpers under them. Fill the gap: the sentence at 20 with the gap as a run of low lines in `accent`, four rows to choose from, the word's meaning after the answer. A wrong answer shakes once; nothing else moves.
- **The end of a round or a session**: an icon in a tinted circle, a headline, a line, figures at 30 with their words under them, "Worth another look" as a card of the words missed, two buttons.
- **The leaderboard**: a podium on `primaryDeep` (second, first, third; steps of white at 15 %; medals in their fixed gold, silver and bronze), the rest as rows in a card, the student's own row tinted; on a long board their place stays in a bar at the bottom.
- **A deck** has a colour of its own, picked from six hues by its id: a square cover with its first letter in lists, and on its page a wide card in that colour with the letter large and faint. What can be done is a stack of buttons under it. Its editor is a plain form on the canvas, a word a block (word, meaning, and two more fields behind "Part of speech and an example"), with the count and the button in a footer that rides above the keyboard.

## The teacher's assignments

- **Assign**: the title with "New" beside it, the three states as one segmented control with their counts, chips for the group and the kind, then a row per assignment: the kind's icon in its hue, the title with its state as a chip, a line of facts, and a thin bar with "3/6 done · avg 75%" and the late count in `bad`.
- **The wizard** is full screen: a cross, "New assignment", and the steps as small circles (done ones ticked in `accentTint`, the current one `primary`). Choices are outlined rows that take the `accent` outline and tint when chosen, with a round mark on the right. A footer holds Back and one filled button: Continue, then "Publish to the group".
- **A day and a time** are two rows of chips (Today, Tomorrow, then the dates; six times of day): the same on both phones, no system picker.
- **A question, for a teacher**: its number on ink, its skill and difficulty (green, amber, red), the passage in an inset, the choices as rows with the key in `good` and a student's wrong pick in `bad`, and the explanation folded under a link.
- **Results**: four tiles two by two (Done with a bar, Late, In progress, Average), a segmented control (Students, Questions, Skills). A student is a row with their state and score, and opens their work in a sheet; a question is a card with the share right in the colour of how it went, and the answers given as small boxes with the right one in `good`.
- **A group's roadmap** is a row of 12 dp squares per student, a square a lesson: `good` done, `fillWatch` check passed, `accent` open, `track` locked, with a legend above and "Now: the lesson" under each.

## Mako's room

- The drawings and their colours are the web's own, the same in both themes; **night** is the dark theme's: a veil of `#0d0f2e` at 42 %, the night sky in the window, a warm glow around the lamps placed.
- **The page**: a line of what the room is, three figures in a row (Level, Items, Trophies, the last one a link to Progress), then the room in a card with a 24 dp radius: the scene, Mako on the rug (pressing him says hi), and under it "MAKO" in small caps with what he says. A dark pill in the scene's corner names a locked item while it is being shown.
- **The picker**: a card with a tab for each part of the room, three to a row (icon, name, "1/4"; the open one in `accentTint` with an `accent` outline; a dot of `fillWatch` when it holds something new), then that part's items as rows: a thumbnail (the item through a small window, faded when locked), its name with a "New" tag, a line about it, and for a locked one what it takes with a bar. The item in the room has an `accent` outline and a tick; a locked one a padlock.

## Universities

- **Browse**: the dream university first, as a bar of `primaryDeep` with a gold star and a gold-ringed badge; then search with a square filter button beside it (outlined in `accent` with a count once filters are on); All / My list; a row of sort chips and a row of continent chips, both scrolled sideways; the count; the cards.
- **A card**: the badge (logo in a white ring, or the university's letters on its own colour), small tags (QS place, Dream, Full profile), the name, a flag and the place; the yearly tuition large; then facts as quiet tags (aid in `good`, admitted %, the SAT range, how the student's target fits in its tone, the next deadline). A bookmark in the corner saves it.
- **Filters** are a sheet: groups under small-caps headings, choices as chips, checks as rows with how many each would leave, "Clear all" and "Show 43 universities" fixed at the bottom.
- **A university's page**: a hero of `primaryDeep` (badge, QS place, type, the name, the place, and buttons: the main one white, the rest a wash of white); four tiles two by two; then cards of rows (label on the left in `ink2`, value on the right, "Not collected yet" in `ink3`). The student's target against the admitted range is one bar: the track, the range in `primary`, the target as a gold mark with "You 1400". Deadlines are rows of `accentTint`, passed ones grey.
- **"Work while studying"**: an inset in Costs: the hours a week between two round buttons, the yearly earnings in `good`, a bar of the year's cost they cover, and a line saying it is an estimate.

## The Library

- **The shelf**: a line of how many books, a search field, filter chips with counts (All, On this phone, Math, Reading & Writing), then "Continue reading" as a row of small cards scrolled sideways (cover, title, "Page 2 of 31", a bar), then the books two to a row.
- **A book's card**: the cover (three wide to four tall, a line of light down its spine, a soft shadow) standing on a stage tinted with its subject's colour; a pill in the stage's corner with the page reached, or "Finished"; the subject in small caps, the title on two lines at most, "24 pages · 68 KB", a green tick once it is kept on the phone, an eye with the readers, and a thin bar while it is being read.
- **A book's page**: the cover large on the tinted stage, chips, title, author, three figures in a row (pages, size, readers), where the reader is, "About this book", and one button fixed at the bottom: Read, "Continue · page 3", or Read again. The first Read shows the download as a bar in the button's place.
- **The reader**: a dark room (`#17151c`) in both themes, the white page across the full width. A bar on top (close, title) and one below (previous, "3 of 24" over a thin bar in `accent`, next), both of the room's colour, nearly opaque; a press in the middle of the page hides and shows them.

## Competitions

- **The list**: "Live now", "Coming up", "Ended" as headings; a card each (a live one takes the pink tint): chips (subject, Live, Handed in, In progress), the title, the prize with a gift, a line of facts with small icons, and under a hairline what happens next on the left and the action in `accent` with a chevron on the right.
- **The page**: one card with the chips, title, description, the prize in a box of `accentTint`, four facts two by two (icon and label in `ink3`, value bold), and under a hairline the one thing the student can do now.
- **The board** leads with a **podium**: second, first, third on an inset of `surface2`, each a picture ringed in its medal's colour (gold `#e8b923`, silver `#c4ccd6`, bronze `#d08a52`, the same in both themes), first larger with a crown, the place in a pill over the ring's foot, the first name, and "7/8 · 2:37". An open place is a dashed ring. Fourth and below are rows; the student's own row takes `accentTint`.
- **"Your position"**: a bar of `primary` floating above the bottom inset whenever the student is on the board: the place in a circle, the name, the score and time.
- **"How it works"**: the rules as numbered lines.

## The homework check

- **One hand, a noisy room, about a minute** (24 Dec 2026): a card a student fills the screen with the name, the photo or initials, and one coloured line of what the app knows (done, partly, not started, or "check the notebook"). The two buttons sit where the thumb is, 76 high, red left and green right, the same sides as the swipe; Return is between them, smaller.
- The card turns green or red at its edge as it moves and says the word in its corner; a light tap when it is far enough, and a mark lands only past that point or with a flick. With Reduce Motion the card fades in its place. Colour never stands alone: a tick or a cross and the word go with it.
- **The connection is quiet until it matters**: "No connection, 4 to send" beside the count, in amber, and nothing else changes until Finish, whose place says what it waits for.
- **A student's mistake is work left, not a fault**: amber and purple, the next step filled and the others outlined, "That happens" after a wrong one. A parent's diary says at each lesson whether it was done, in amber or green, and Home asks them to keep an eye on it.

## The weekly rating

- **Fifteen students in about three minutes, standing, with one hand.** One student a screen: the name on top, the five things below it as six large buttons each, and Next at the bottom, 60 high. On a short phone everything shrinks a little so that all five are in sight without scrolling.
- **A proposal never looks like a choice**: a suggested score is tinted with a dashed edge and its reason in a few words on the right; a chosen one is filled. Last week's score stands small beside the name of the row.
- What is missing is amber until Next is pressed on it, then its row turns red and says "Choose a score". Rated is a number, not a colour.

## Booking a support lesson

- **What fits is already chosen**, and one line over the button reads it back: who, what about, when. Everything else on the page is only there to change it.
- A clash is said by name and lesson, in the quiet ink, with the way out beside it; the time stays in sight, dashed. No red: nobody did anything wrong.
- What happened to a booking (a lesson moved, the support teacher can't) is amber with one main button, "Choose a new time". For the support teacher the same, "Move".

## Teachers' own homework

- **It is done standing in a corridor**: one thing a screen, the main button at the bottom and saying exactly what it does ("Give to Foundation Math", "Right: B"), a line over it that sums everything up. What has a good default is folded away.
- **A group without homework is a fact, not a fault**: "No homework yet" in the quiet ink, never red or amber, with the same button as every other group. "Given on paper" and "No homework this time" weigh as much as giving one.
- **A question to check looks as students get it**; why it needs a look is one blue line above it. Where an answer comes from (the PDF, our solution) stands small under the choice. The PDF's print is white in the dark too.
- Amber only for "Had this homework": a reminder before giving, never a stop.

## The Arena

The Arena keeps **the web's own look**, unlike everything else in the app (the user's decision, 7 Dec 2026): a dark "chess site". Its palette is its own (`components/arena/theme.tsx`, dark and light, chosen by its own switch in its top bar, not by the app's appearance); titles and figures in Newsreader, clocks and codes in JetBrains Mono, everything else in Nunito; corners 6 to 10, hairlines, no shadows except the challenge banner; SATMAKON purple (`brandFill`) is the one main action, the chosen segment and a switch that is on. Its pictures (`ART`) are dark in both themes, framed cards with white type over a fade. No glass, no tone steps, no `Button` or `Card` of the app's: the Arena's own parts in `components/arena/parts.tsx`. Nothing animates without end there either: the web's looping videos are stills and its pinging "live" dots are still dots; a result's confetti rises once and not at all with Reduce Motion.

- **Play**: the rating card over its picture (the figure large in serif, the tier's emblem), subject and Ranked, topics, bots, single or best of three, the three formats as rows that start the search at once, then four picture tiles (Play a friend, Cups, Play a bot, Watch live) and who is around.
- **The duel**: the two seats with points and the clock ring between them (red in the last five seconds), the question scrolling in the middle, the four choices and Submit pinned below; the reveal marks the right choice, the reader's and the opponent's, with a short badge. Leaving doesn't end a match. Resign asks first.
- **Chat**: an inverted list; a message's actions on a long press or its "more" button, in a sheet; the box stays above the keyboard and sends on its button (the return key adds a line).
- **Cups**: the list with its picture head, making a cup in a sheet, a cup's page with a podium, its bracket one round at a time (the web's side-by-side columns don't fit a phone), groups and players.

## Test screens

- A set or a test is taken on `paper`, with `bar` for its top and bottom bars; the chosen answer and the next step are `engine` blue, as on the real exam, not the brand purple. Text is at a fixed size there.
- One set of parts frames every test (`components/assessment/chrome.tsx`): a server's set, a mock test and the Level Check look the same.
- The top bar: back at the start (a house where leaving pauses the test), the clock in the middle (press it to hide it; red at the end and then always shown), the calculator at the end for Math. The bottom bar: Back, the question list ("3 of 12"), the next step; a thin line along its top says how much is answered.
- A question starts with its strip: the number on `ink`, Mark for Review, and the cross-out tool, which gives every choice a button to strike it out.
- Right and wrong are green and red with a check and a cross; blank is dashed. Never colour alone.
- The result is a normal screen again (canvas, cards): the score in a ring, then every question, the missed ones open.
- The question list is a sheet over the test: its name, how much is answered, every question as a cell (dashed when blank, tinted when answered, a ring on the one on screen, a dot for review), the legend, and the button that hands it in, which asks first.
- **The Level Check**: its way in is a card per subject in the subject's tint with its picture and its size; the page before it is the page before a mock test (the picture, a chip, the name, the facts as rows, what to expect, one button at the bottom). Its result leads with the level on `primaryDeep` at 48 over a three-step scale, then three small counts with their marks, then every question in a card. A question read again sits on the paper with its verdict as a chip in the strip; the answer and the reason stay hidden until "Show the answer".

## The journey

- A roadmap's map is a place of its own, like the achievements' rock: a night sky per country (`REGION_COLORS`), gold for what is done, white for what is open, grey for what is locked, the same in light and dark. It runs edge to edge under its own translucent header.
- A stop is a university's medallion (its logo on a white coin, or its letters) with its number, a check or a lock, and a label. The current one has a soft gold halo, still, not pulsing.
- A border is a castle wall with a gate; a locked one shows a lock on the gate and on its name.
- The stop's own page starts with a card in the map's night; from there on (lessons, notes, examples) it is the app's normal cards.
- Onboarding is one question a screen: a title, the choices as outlined tiles that fill with the accent's tint when chosen, a dash per question along the top, Back and the next step at the bottom.

## Brand, mascot, pictures

- **Mark**: the SATMAKON shield and wordmark (`components/brand/Logo.tsx`, the web's paths). In dark the name takes `accent`. The name is SATMAKON everywhere a person reads it, the app's name under its icon, the update screen, the version line and the message a student shares with parents included (since 6 Dec 2026; before, those few said MakonBook, the store's name then).
- **Mako the panda** (`components/mascot/Mako.tsx`): the web's drawing and its 13 emotions. He moves on a change of emotion and when he blinks, then rests; `still` holds a pose with no movement (rows of him, small sizes). He wears the season (blossom, cap, chinar leaf, scarf). In dark his ears, arms and legs get a soft rim. On Home and across the app he is a companion whose lines come from rules (`lib/mako.ts`), never a chatbot. **On a question he is also the tutor** (the API's spec 34, since 7 Dec 2026; `components/tutor`): hints, "solve it together", typed questions and remixes, for students in the school's groups. There his answers are written by an AI model, and his sheet says so in one quiet line ("Mako is an AI and can make mistakes"), as the web does. He holds the answer back while the work is open, and says that too. Never generate pictures of him.
- **Artwork** (`src/design/assets.ts`, `art`): 10 night scenes that carry their own background and serve both themes (the tenth, `startSky`, is the sky behind the brand on the first run's slides: its middle is left empty for the name), and 16 transparent spots for empty states, celebrations and the Level Check. One hand: flat, soft, purple and gold, no text, no people. New pictures are generated with the two style anchors as references (`.design/bin/gen-one.sh`).
- **The icon**: the shield in white on the brand's violet, a little lighter in the middle, with even margins; nothing else on it. On Android the shield is smaller inside its mask (half the canvas) so a round icon leaves it room. The launch screen shows the icon itself as a rounded tile, on the canvas colour of the theme. Files and how they are made: AGENTS.md, "The app's icon".
- **Achievements**: the web's set, mirrored: 45 pixel item icons (stored at 96 px with hard pixels), six frames, the pit, the pixel font. They are the one place that doesn't use the app's own surfaces: a slab is square, hard-edged, light in the light theme and the old games' dark one in dark, with its own colours (`components/achievements/Slab.tsx`). In the tree, grey is earned, purple is to do, a still ring of light is what comes next, and the frame pressed is read from a slab under the rock. The table of achievements is `lib/gamification/catalogue.ts`, the same as the web's.
- **Avatars**: students get one of 20 illustrations by the first letter of their first name; teachers, initials on a swatch.

## Screens still on the old layout

The tokens and the typeface changed under every screen at once; the layouts change one milestone at a time. Until its milestone, a screen keeps its old structure and decorations (`SubjectSpill`, `ThrownObjects`), which are removed with it (`PageRow`, `GroupCard`, `NextClass` and `ClassBlock` went with milestone 6; `PlacementObjects`, `AnswerChoice`, `Timer`, `BottomNavBar` and `QuestionNavigatorGrid` with milestone 7). Done so far: the tab shell, Welcome, every way of signing in and deleting an account; the student's Home, Classes, attendance, the scanner's result, notifications, the SAT goal, Progress with its achievement toasts, assigned work and roadmaps (Learn), onboarding, the assessment runner, the question bank, the Training Hall and problem questions, competitions, the Library, universities, Mako's room, the practice tests (their tab, a test's page, results, a question's review), Words (the tab, studying, the games, the leaderboard, decks); the teacher's Today, attendance session, assignments, groups and the decks to check. Me (and the teacher's More), editing the name, the dashboard layout, and parents' home, attendance and report. The Level Check (its way in, the page before it, the test, the result, a question read again) and the mock test's question screen. The audit of Phase 4 found the forms (password, username, the parent's code) and the teacher's lists already on the current components. What keeps an older frame: a list's page and the lists sheet in Words (plain rows on the canvas, the old bottom sheet), and a mock test's module and break pages with the Practice tab's path of tests (the last users of `ThrownObjects`).

## Audit (Phase 4)

What was checked on 3 Dec 2026, and how. The phone was not connected that day, so the looking was done in a browser (the web build, which shows the Android variants).

- **Rules, by search through the code**: no `dark:` variants; no `font-*` classes, and no `fontWeight` left on a label (the last fourteen became `weight`); no size classes mixed with a variant; no text glyphs as icons; glass only in the tab bar's and the Scan button's iOS files; nothing that animates without end but the loading skeleton (Mako's movements all stop); every spring takes the system's Reduce Motion setting; no English literal in the parents' screens; raw colour values only where a colour is fixed on purpose (achievements, the journey map, medals, the heroes on `primaryDeep`); every confirmation through `lib/confirm` (the last two system alerts were moved).
- **Light theme, by eye**: Home, Learn, Practice, Words, Me, Progress, universities, the Library, competitions, Mako's room, classes, decks, the leaderboard, the dashboard layout; the teacher's Today, Assign and a group; the Level Check's test. Nothing was unreadable or out of place.
- **Fixed**: Learn still said the Library and universities were "on the way" (they are rows there now); a segmented control with four segments cut its chosen word on Android (the check mark is left out from four segments up); `PressableScale`, the last old press component, is gone.
- **On the Honor, same day** (dark, mock API): the Level Check from the way in to a question's review (the calculator, a typed answer, a picture opened full screen, leaving and coming back with the clock paused, the question list, submitting, the result); a mock test's module, its question list, the next module starting at its full time, and its result; a homework set; a group's four-segment control; Learn's new rows. Fixed there: the Math card's arrow wrapped onto its own line; a formula standing alone (the expression a question is about, a choice that is only a formula) now draws larger, because MathJax's glyphs read smaller than Nunito's at the same size; the picture viewer's close button had no spoken label.
- **Still to check on devices**: everything on iOS (glass, its fallback before iOS 26 and with Reduce Transparency, the inset grouped lists, sheets); Reduce Motion with the setting on; the phone's largest font size.

## Decisions and risks

- **The web's look, native on each platform** (user decision, 26 Nov 2026), replacing the earlier navy-and-cream design.
- **Nunito everywhere**; **the web's achievement art mirrored as it is**; **full web parity**, including teacher tools and every sign-in method (user decisions, same day).
- **Darker than the web where AA needs it** (five light text colours).
- **Mako rests** instead of looping, and endless animation is ruled out, after the freeze found on a real phone.
- `package.json` asks Reanimated to update animated props off the main thread on Android (`ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS`). It takes effect only in a new build and is not yet measured.
- Font scaling on (capped). The Honor text-clipping bug after a system theme or font-size change is handled by re-measuring all text on those events (`TextConfigEpoch`); the in-app theme switch was re-checked on that phone with Nunito.
