# MakonBook Mobile — Ground-Up Dual-Platform Redesign & Web Feature Parity Brief

You are performing a **ground-up redesign** of **MakonBook Mobile** (this Expo Router + React Native repository) and bringing it to full feature parity with our web platform (`makonbook-web`) and Go backend (`makonbook-api`).

**Do NOT preserve the current mobile app's visual design, layout, typography, or color palette.** Discard the legacy palette and styling in `MOBILE-DESIGN.md`, `src/global.css`, and `src/design/`. Instead, derive the new brand direction, color personality, visual tone, and feature scope from **`makonbook-web`**, then reinterpret them into two genuinely native mobile experiences: **Apple HIG / iOS 26 Liquid Glass on iOS** and **Material 3 Expressive on Android**.

Before editing any code or generating any images, complete **Phase 0 (Audit & Blueprint)** and wait for my approval.

---

## 1. Mandatory Context & Reference Repositories

### External References (READ-ONLY — mounted via `.claude/settings.json`)
1. **Web App (Primary Design & Feature Influence):** `../../../../nazacd/2026/makonbook-web`
   - Start by reading `makonbook-web/CLAUDE.md` in full.
   - Inspect its styling/theme files, color tokens, typography, component patterns, routing, and feature modules (including everything visible in `app/src/`, `app/public/achievements/`, and `app/mock/` such as **assignments, competitions, gamification/achievements, library, room, universities, vocab-social**, plus classes, attendance, practice, vocabulary, profile, and teacher/parent flows).
   - Inspect `makonbook-web/app/api/openapi.yaml` alongside the backend repo.
2. **Go Backend API (Contract Source of Truth):** `../../../../go/src/github.com/nazacd/makonbook-api`
   - Source of truth for `api/openapi.yaml`, `docs/platform-spec.md`, QR HMAC signing (`internal/attendance/token.go`), and practice scoring (`internal/practice/scoring.go`).

> **STRICT RULE:** Never create, modify, format, or delete any file inside `makonbook-web` or `makonbook-api`. Both directories are strictly read-only.

### Inside This Mobile Repository
1. `AGENTS.md` — Read for **architecture, domain invariants, and NativeWind/Expo technical gotchas**.
   - **Keep:** All technical constraints (routing guards, offline engines, Expo Go compatibility, NativeWind v5 / `lightningcss` / `SafeAreaView` rules, React Compiler purity, verification commands).
   - **Replace:** All legacy design-system rules (old hex colors, Bitter font requirement, old Lucide-only/hairline aesthetic, old component styling). We will update `MOBILE-DESIGN.md` and the design section of `AGENTS.md` once the new system is built.
2. `sat-makon-placement-test-spec.md` — Keep the placement test's functional flow and level-estimation scoring intact while redesigning its UI to match the new visual system.

### Expo Plugin & Versioned Docs
- Use the enabled **`expo@claude-plugins-official`** plugin (`expo-native-ui` skill and Expo MCP server).
- Verify version-sensitive APIs against **Expo SDK 57** docs (`https://docs.expo.dev/versions/v57.0.0/`) before using them.

---

## 2. Core Design & Product Direction

1. **Influenced by `makonbook-web`, Built Natively for Mobile (NOT a Web Clone)**
   - Absorb the **brand energy, color palette, typography direction, gamification vibe, and product architecture** from `makonbook-web/CLAUDE.md` and `makonbook-web/app/src/`.
   - Do **not** copy desktop layouts, sidebars, multi-column web grids, or web CSS verbatim. Reimagine every screen for thumb-first mobile ergonomics, crisp hierarchy, progressive disclosure, bottom sheets, and smooth gestures.
   - Support both **Light** and **Dark** modes built from the new web-influenced token set (still respecting `AppearanceProvider` in `src/lib/appearance.tsx`).

2. **Two Distinct Native Experiences: iOS vs. Android**
   - iOS and Android must intentionally look and feel native to their own platform—never a single generic cross-platform skin.
   - Use **platform-specific files** (`*.ios.tsx` and `*.android.tsx`) for navigation shells, headers, tab bars, floating controls, cards, buttons, sheets, and diverging screen layouts.
   - Keep all business logic, API hooks, offline engines, and state unified in `src/lib/`.

3. **Complete Web Feature Parity**
   - Audit every route, role (Student, Teacher, Parent, Public), and feature in `makonbook-web` and `makonbook-api/api/openapi.yaml`—including newer areas like **Assignments, Competitions, Gamification & Achievements, Library, Study Room, Universities, and Vocab Social** alongside upgraded **Classes, Attendance, Practice Tests, Vocabulary, Profile, Parent Mode, and Placement Test**.
   - Bring all applicable web features to mobile cleanly using exact API contracts and `ApiError.code` handling.

4. **Cohesive Visual Assets via Higgsfield CLI (+ Selective Web Asset Reuse)**
   - Use the **Higgsfield CLI** (`higgsfield`) to generate bespoke, high-craft artwork that elevates the mobile layout (onboarding/welcome heroes, dashboard/feature banners, empty-state illustrations, competition/gamification headers, library/university cards, celebration artwork) styled to match the new `makonbook-web`-influenced aesthetic.
   - Where `makonbook-web` already has canonical game/achievement sprites (e.g., `app/public/achievements/` frames & items) that belong to shared progression mechanics, propose in Phase 0 which web assets should be mirrored into mobile vs. newly generated with Higgsfield CLI.

---

## 3. Platform-Specific UI Specifications

### iOS — Apple HIG & iOS 26 Liquid Glass
- **Authentic, Restrained Liquid Glass:**
  - Use `expo-glass-effect` (`GlassView`) and native translucent headers **only** on navigation chrome, floating tab bars, floating action pills/controls (e.g. student QR Scan), compact floating toolbars, and floating HUD overlays—never on dense scrollable content lists, reading passages, or exam cards.
  - Always check `isGlassEffectAPIAvailable()` and `AccessibilityInfo.isReduceTransparencyEnabled()`, providing clean translucent/material fallbacks for pre-iOS 26 devices and Reduce Transparency mode.
- **Navigation & Ergonomics:**
  - Native large collapsing headers where appropriate, translucent navigation bars, `contentInsetAdjustmentBehavior="automatic"`, and iOS form sheets (`useSheetOptions()`) for secondary tasks and filters.
  - Floating Liquid Glass tab navigation (or `NativeTabs` + floating glass QR Scan action for students) tuned for one-handed reach.
  - Inset grouped sections, clean typography hierarchy, spring physics (`src/design/motion.ts`), press-in feedback (`PressableScale` / `ListRow`), and restrained iOS haptics (`src/design/haptics.ts`).

### Android — Material 3 Expressive Native Design
- **Tonal Depth (No Fake iOS Glass):**
  - Never imitate iOS blur/glass on Android. Use Material 3 tonal surface layers (`surfaceContainerLowest` through `surfaceContainerHighest` equivalents mapped to our new web-influenced palette), expressive rounded shapes, and crisp elevation contrast.
- **Navigation & Ergonomics:**
  - Material 3 Top App Bars (solid/scrolled tonal lift) and a Material 3 Navigation Bar with pill-shaped active indicators.
  - Use a native Material 3 **Floating Action Button (FAB)** (or Extended FAB) for primary student actions like QR Scan instead of mirroring iOS's glass bar layout.
  - Push navigation and Material 3 modal bottom sheets for secondary tasks.
  - Material 3 filled, tonal, outlined, and pill button styles, native press feedback/ripple where appropriate, and Android haptics via `performAndroidHapticsAsync` (keeping `VIBRATE` blocked in `app.json`).

---

## 4. Visual Asset Generation Workflow (Higgsfield CLI)

1. **Inspect CLI Capabilities First:** Check `higgsfield version`, available models (`higgsfield model` / `higgsfield generate create --help`), and auth status. If not logged in, pause and ask me to run `higgsfield auth login`.
2. **Propose an Asset Manifest Before Spending Credits:** In Phase 0, present a table listing:
   - Target screen & UI slot
   - Destination path under `assets/images/generated/`
   - Aspect ratio & target resolution
   - Model choice (e.g., `gpt_image_2_5` or `nano_banana_2`) & exact prompt aligned with `makonbook-web`'s visual language
   - Estimated credit cost
3. **Art Direction Rules:**
   - Every generated image must match the **new `makonbook-web`-influenced palette and mood** (not the old mobile palette).
   - Maintain one consistent illustration/art direction across the entire app, with **no garbled or baked-in text**, and clean edges/lighting suitable for both Light and Dark themes (or explicit light/dark variants for hero banners).
4. **Download & Optimize:**
   - Generate with `--wait --json`, download results locally to `assets/images/generated/`, convert/compress to lightweight WebP/PNG for fast mobile bundling, and expose them through a typed static `require(...)` registry in `src/lib/assets.ts` (or `src/design/assets.ts`).

---

## 5. Non-Negotiable Technical Guardrails (Preserve Even Though Design Changes)

Even though the visual design and color system are being replaced completely, **all of these engineering rules from `AGENTS.md` remain mandatory**:

1. **Expo Go Compatibility (SDK 57):** Do not add native modules requiring custom dev clients/config plugins without verifying Expo Go compatibility first (ask me before introducing anything that breaks Expo Go).
2. **NativeWind v5 Token Architecture:**
   - Keep `metro.config.js` wrapped in `withNativewind(config)`.
   - Keep `react-native-css` pinned to `nativewind`'s exact peer dependency and `lightningcss` pinned to `1.30.1`.
   - Define the **new** web-influenced Light & Dark color tokens in `src/global.css` (`@theme` + `@media (prefers-color-scheme: dark)`) and mirror them in `src/design/colors.ts` (`useColors()`). **Never use `dark:` utility classes.**
   - **Never put `className` on `SafeAreaView`.** Always wrap content with `<SafeAreaView style={{ flex: 1 }} edges={[...]}>` and put layout classes on a nested `<View className="flex-1 ...">`.
   - Keep `AppearanceProvider` (`src/lib/appearance.tsx`) intact — never override React Native's `Appearance` directly.
3. **Android Text & Scaling Safety:**
   - Keep `TextConfigEpoch` re-measurement and safe Android font defaults in `src/components/Text.tsx` so Android never clips labels after theme/font-size changes.
   - Keep `<FixedTextScale>` on timed exam screens.
   - When loading any new custom fonts (based on `makonbook-web`'s typography), bind each weight family properly so Android never synthesizes fake bold.
4. **Routing Guards:**
   - Keep all access control strictly in `Stack.Protected` guards (`src/app/_layout.tsx` and `src/app/(app)/_layout.tsx`). Never manually redirect inside `useEffect` on session changes.
   - After adding any new dynamic route (`[param].tsx`), run `npx expo start` briefly to regenerate `.expo/types/router.d.ts` before relying on `tsc`.
5. **Domain & Offline Invariants (Do Not Break):**
   - **Practice Tests:** Offline downloads (`Paths.document/practice`), timed module runner, `<RichContent>` (never `<MathText>`), grading parity with `makonbook-api/internal/practice/scoring.go`, Desmos key via `EXPO_PUBLIC_DESMOS_API_KEY`.
   - **Vocabulary:** Exact pinned `ts-fsrs` version, `enable_fuzz: false`, append-only review log + replay architecture (`useVocabSync`).
   - **Attendance:** HMAC QR parity with `makonbook-api/internal/attendance/token.go` and deep link `makonbookmobile://att/[sessionId]/[window]/[sig]`.
   - **Placement Test:** `<MathText>` rendering and exact scoring rules from `sat-makon-placement-test-spec.md`.
   - **Parent Mode:** Read-only per-child token isolation (`requestAs`), Uzbek (Latin) & Russian i18n strictly via `src/lib/parent/i18n.ts` (zero hardcoded UI strings).
6. **React Compiler & Build Checks:**
   - Keep render pure (no `Date.now()`, ref writes during render, or synchronous `setState` in effects).
   - Every milestone must pass:
     - `npm run typecheck`
     - `npm run lint`
     - `npx expo export --platform android`
     - `npx expo export --platform web`

---

## 6. Phased Execution Plan

Work incrementally—never attempt a single massive rewrite.

### Phase 0 — Discovery, Web Design Extraction, Parity Audit & Blueprint *(START HERE — NO CODE EDITS YET)*
1. Read `makonbook-web/CLAUDE.md`, inspect `makonbook-web/app/src/` (styles, themes, routes, features, gamification/achievements) and `makonbook-api/api/openapi.yaml` + `docs/platform-spec.md`.
2. Read this repo's `AGENTS.md` and `sat-makon-placement-test-spec.md`.
3. Inspect the local Higgsfield CLI (`higgsfield version`, models, auth status).
4. Present a clear blueprint containing:
   - **Web Design DNA Extraction:** The exact palette, surface tones, accent colors, typography, and visual personality extracted from `makonbook-web`, and how we will translate them into a fresh Light + Dark token set for mobile (replacing the old mobile colors completely).
   - **Full Feature Parity Matrix:** Every feature in `makonbook-web` / `makonbook-api` vs. `makonbook-mobile` (Existing / Needs Upgrade / Missing), grouped by role (Student, Teacher, Parent, Public), with exact API endpoints and proposed mobile navigation placement (so tabs stay clean and uncrowded).
   - **iOS vs. Android Dual-Platform Architecture:** Exact divergence plan (iOS Liquid Glass + HIG vs. Android Material 3) and which components/shells get `.ios.tsx` / `.android.tsx` splits.
   - **Visual Asset Plan:**
     - Which shared assets (e.g., achievement frames/icons from `makonbook-web/app/public/achievements/`) to bring over as-is, if any.
     - **Higgsfield CLI Asset Manifest** (screen slot, file path, prompt, model, aspect ratio, estimated credits).
   - **Milestone Order:** Vertical slices so I can review and test each milestone live on Expo Go.
5. **STOP and ask for my approval** before writing code or generating images.

### Phase 1 — New Web-Influenced Design System & Visual Assets
- Generate and optimize approved Higgsfield images into `assets/images/generated/` (and import any approved shared web sprites).
- Replace `src/global.css`, `src/design/`, and core UI primitives with the new web-influenced tokens, typography, and dual-platform (`.ios.tsx` / `.android.tsx`) primitives (navigation bars, tabs/FAB, glass & tonal surfaces, cards, buttons, sheets, badges, empty states).
- Rewrite `MOBILE-DESIGN.md` to document the brand-new dual-platform design system.

### Phase 2 — API, Types & Data Layer Expansion
- Expand `src/lib/api/` (types, client methods, React Query hooks, error mappings) and any new domain modules in `src/lib/` to cover all approved web-parity features against `api/openapi.yaml`.

### Phase 3 — Vertical-Slice Redesign & Feature Buildout
Build and verify one milestone at a time, pausing after each for my review:
1. **Navigation Shell, Welcome & Auth** (iOS Glass Tabs vs. Android M3 Nav Bar + FAB, Onboarding/Welcome with new hero art, Sign-in, Forced Password Change)
2. **Home / Dashboard, Classes & Attendance** (Student & Teacher redesigned hubs, QR check-in & live teacher QR)
3. **New Web-Parity Features** (Assignments, Competitions, Gamification & Achievements, Library, Study Room, Universities, Vocab Social — prioritized per our approved Phase 0 plan)
4. **Practice Tests & Reviews** (Redesigned catalog, detail, offline runner, results, question review, teacher group analytics)
5. **Words / Vocabulary & Social** (FSRS study session, lists, social features, teacher progress)
6. **Profile, Settings & Parent Mode** (Redesigned account/achievements showcase, theme switcher, Uzbek/Russian parent experience)
7. **Public Level Check (Placement Test)** (Redesigned UI strictly preserving `sat-makon-placement-test-spec.md`)

### Phase 4 — Final Audit & Documentation
- Verify `npm run typecheck`, `npm run lint`, `npx expo export --platform android`, and `npx expo export --platform web`.
- Audit iOS Liquid Glass fallbacks + Reduce Transparency, Android Material 3 tonal surfaces + text clipping, Light/Dark modes, Reduce Motion, and Parent Uzbek/Russian i18n coverage.
- Update `AGENTS.md` to reflect the new design system, routes, modules, and assets.

**Begin Phase 0 now.** Inspect `makonbook-web`, `makonbook-api`, this repo, and the Higgsfield CLI, then present your complete blueprint for my approval.