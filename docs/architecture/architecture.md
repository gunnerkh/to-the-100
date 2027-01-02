# To-the-100: technical architecture (Version 1)

| | |
|---|---|
| Status | Draft 0.3 |
| Last updated | 25 December 2026, RF-196 (new 11.2: crash reports, design with Dr. Fatima's ruling). 22 December 2026, RF-126 (5.3.3: design of the account gate, built the same day in two PRs; "As built" lists the differences). 22 December 2026 (new 5.3.11: F10 Family tab plan; 5.2, 5.3.2 decision 6 and section 8 point to it). 21 December 2026 (5.3.2 decision 1: the rekey order on the phone after RF-115 and RF-116, crash recovery and the accepted gaps; the old "acknowledge first" text replaced). 20 December 2026 (new 4.1: Japanese line breaks, no BudouX in Version 1; hand-placed word joiners stay). 18 December 2026, RF-111 follow-up (5.3.2 decision 7: what `sync_pull`'s `held_back` means and where it is absent; decision 4: reconcile only after a full pull whose last page held nothing back; 6.3 rule 1: the onboarding copies wait for the first complete pull that held nothing back, and the `settleHeld` pass at 12 s). 17 December 2026, RF-67 follow-up (5.3.2 decision 6: a buddy leaves a link with `leave_buddy_link`, ended is final, what the phone does with 42501 and `forbidden`, and re-inviting needs a new link). 17 December 2026, RF-73 (section 3: built and planned packages; 5.1: the 17 phone tables, planned rows marked; 5.2; new 5.3.10: every migration is forward-only, with server rollback files; 7.1 and 7.2: the item schema as built, no standard-drink estimate, no MET or sleep from the model). 12 December 2026 (7.2, with the diagram and sections 3, 4, 15 and 16: the app never records or sends audio; cloud speech fallback not built, out of scope for Version 1). 10 December 2026, RF-97 (section 12 CI: new "Edge function tests" job with a pinned Deno). 6 December 2026, RF-13 follow-up (7.5 brought up to date with the built package: Russian list, what the app imports, the native-review condition and the gate signature). 4 December 2026, round 26 (self-harm check for Azerbaijani and Japanese, and its package 7.5). 4 December 2026 (sign-out copy questions answered 5.3.3). 2 December 2026 (deletion receipt in the app 5.4.2; vaper quit-plan scoring 6.2, built; quit-plan storage, finished plans and the anniversary end 6.3). 1 December 2026 (account-delete retry after the token expires 5.4.1; Node pin 13.1; consent release checks 13.2; health-consent version proposal 13.3). 30 November 2026 (sign-out and account switch 5.3.3; weekly review data decisions 5.3.4) |
| Related | [PRD](../product/prd.md), [scoring spec](../scoring/scoring-spec.md), [compliance](../compliance/compliance.md), [tech-lead review](../research/expert-reviews/tech-lead.md) |

## 1. Goals and constraints

- iOS and Android from one codebase; English, Azerbaijani, Japanese.
- **Privacy by design:** raw health data stays on the phone. The person's own answers sync; what else reaches the account from health data is listed in the [PRD, "F6. Health data import (P0)"](../product/prd.md#f6-health-data-import-p0). Photos and audio are never stored.
- **Works offline** for everything except AI logging, sign-in and purchases.
- **Deterministic, versioned scoring** that runs on the phone and is fully unit-tested.
- Small team: prefer managed services and few moving parts.
- Hosting region must follow the legal checks (EU by default; Azerbaijan pending the data-localisation answer).

## 2. System overview

```mermaid
flowchart LR
  subgraph Phone
    UI[Mobile app<br/>Expo / React Native]
    DB[(Encrypted SQLite)]
    SC[core-scoring]
    HK[Apple Health / Health Connect]
    OCR[On-device OCR]
    NT[Local notifications]
  end
  subgraph EU backend
    AUTH[Supabase Auth]
    PG[(Postgres with row-level security)]
    FN[Edge functions<br/>AI proxy, quotas, webhooks, deletion]
  end
  AI[AI vendor<br/>EU region, no retention]
  RC[RevenueCat]
  UI --> DB --> SC --> UI
  HK --> UI
  OCR --> UI
  UI --> NT
  UI <-->|sync totals and answers| PG
  UI --> AUTH
  UI -->|photo or text| FN --> AI
  RC -->|webhooks| FN --> PG
```

## 3. Repository layout

A Turborepo monorepo with pnpm workspaces. Dependencies only point downward: `apps → feature → platform → core`. Every package is reached through its `index.ts`; named exports only.

**Version 1 (T-RS3, 3.2):** the `feature-*` packages in the tree below are not built for Version 1. Features stay in `apps/mobile/src`; the folders in `src/features/` are planned, and none exists yet (3.2).

Built so far (checked against `main`, 1 Jan 2027): `apps/mobile`, `apps/backend`, `apps/e2e` (Maestro flows), `packages/core-scoring`, `packages/core-i18n`, `packages/core-health-numbers`, `packages/core-ai-extraction`, `packages/core-self-harm-check`, `packages/platform-auth`, `packages/platform-storage`, `packages/platform-health`, `packages/platform-sync` (types, merge, outbox, and the push/pull client with its Supabase transport), `packages/platform-notifications`, `packages/platform-crash-reports` and `tools/ai-eval`. Every entry marked *(planned)* in the tree below does not exist yet.

```
apps/
  mobile/                  Expo app: navigation, wiring, app config
  backend/                 Supabase project: SQL migrations, RLS policies, edge functions
  e2e/                     Maestro end-to-end flows
tools/
  ai-eval/                 AI evaluation harness (gold sets, metrics, cost); not shipped in the app
  self-harm-collisions/    (planned) Development-time collision check of the self-harm lists against word lists (7.5); not shipped. The package exports `selfHarmRowsForReview` for it
packages/
  core-scoring/            Score engine + versioned config (pure TypeScript)
  core-types/              (planned) Shared domain types (pillars, inputs, records)
  core-content/            (planned) Actions, crisis lines, food and drink catalogues per language
  core-i18n/               Translations and formatting helpers
  core-health-numbers/     Health number units, conversions, entry checks and default units (5.3.7)
  core-ai-extraction/      AI extraction contract: taxonomy, prompts, strict output schemas, vendor adapters (7); shared by `ai-extract` and `tools/ai-eval`
  core-self-harm-check/    On-phone self-harm phrase check and its per-language lists (7.5)
  platform-auth/           Supabase Auth sign-in and the backend client for Auth, sync RPCs and edge function calls (8)
  platform-health/         HealthKit and Health Connect adapters
  platform-storage/        Encrypted SQLite, migrations, repositories
  platform-sync/           Sync record types, merge rules (delete wins), outbox, push/pull client and Supabase transport
  platform-notifications/  Local reminder scheduling and the 1-a-day budget
  platform-crash-reports/  Crash reports after a yes, listed fields only (11.2); the only package with `@sentry/*`
  platform-capture/        (planned) Camera, on-device OCR (no speech: voice is the keyboard's dictation)
  platform-ui/             (planned) React Native UI kit (cards, chips, steppers, score ring)
  feature-onboarding/      (planned, after launch: 3.2)
  feature-check-in/        (planned, after launch)
  feature-capture/         (planned, after launch) Snap or say flow and confirm sheet
  feature-home/            (planned, after launch)
  feature-pillars/         (planned, after launch) Pillar detail, How your score works, Areas to add
  feature-weekly-review/   (planned, after launch)
  feature-progress/        (planned, after launch)
  feature-family/          (planned, after launch)
  feature-quit/            (planned, after launch)
  feature-paywall/         (planned, after launch)
  feature-settings/        (planned, after launch) Me tab, privacy, consents, export and deletion, Need help
docs/                      Product, scoring, design, compliance, architecture, research
```

Workspace scope: `@tothe100/*`.

### 3.1 How the rules are enforced

One ESLint flat config at the repo root (`eslint.config.mjs`); each package runs `eslint .` through `turbo run lint` (`pnpm lint` at the root).

| Rule | Enforced by |
|---|---|
| Dependency direction `apps/tools → feature → platform → core`; `core` may use other `core` packages | `eslint-plugin-boundaries` (`boundaries/dependencies`, default disallow) |
| No imports between feature folders in `apps/mobile/src/features/`; the rest of the app reaches a feature folder only through its `index.ts` (3.2) | `boundaries/dependencies`, element `app-feature` |
| Logic in `apps/mobile/src` (its own files, `hooks/`, `sync/`, `consts/`, `consents/`) never imports from `components/` (3.2); tests and test harnesses may | `no-restricted-imports`; one named exception, the type `HealthNumberEntryServices` in `healthNumberServices.ts` |
| Another package only through its `index.ts` (no deep imports) | `boundaries/dependencies` (only `index.ts` is an allowed target) plus `no-restricted-imports` for `@tothe100/<name>/...` paths |
| Named exports only | `no-restricted-syntax`; exceptions: Expo Router route files in `apps/mobile/src/app/` and tool config files (`*.config.*`), which need a default export |
| `type` over `interface` | `@typescript-eslint/consistent-type-definitions` (module augmentation that needs declaration merging uses an inline disable with a reason) |
| Arrow functions | `func-style: expression` |
| No `any` | `@typescript-eslint/no-explicit-any` |
| No forgotten `await` (RF-300). Where nobody waits on purpose: `void` in front | `@typescript-eslint/no-floating-promises`, `@typescript-eslint/no-misused-promises`, in `src`, the packages' `index.ts`, `platform-storage/testing` and `apps/mobile/release` |
| No skipped React hook and no forgotten dependency (RF-300). Left out on purpose: `eslint-disable-next-line` with the reason | `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps`, in `apps/mobile/src` without the tests |

Two lint rules use the types (RF-300), through `projectService`; `pnpm typecheck` covers the rest.

**Turbo cache keys (18 Dec 2026, RF-71 follow-up).** Packages are consumed as TypeScript source, so there is no build task to chain on. The root `turbo.json` has a script-less `transit` task with `dependsOn: ["^transit"]`, and `test` and `typecheck` depend on `transit`: each package's cache key then includes the source of every workspace package it depends on, so a change only in, say, `core-i18n` re-runs the tests and typecheck of `apps/mobile` and `apps/e2e`. Transit tasks run no command and are not counted in the task total, and tasks still run in parallel. `lint` depends on `transit` too since RF-300, because two rules read the types of other packages. Its key also includes `eslint.config.mjs` and `tsconfig.base.json`. Files read from outside any dependency (migrations, docs) go in that package's own `turbo.json` `inputs`, which extends the root (#385, #393).

### 3.2 Features as folders in the app (Version 1; 6 Dec 2026, Hirao; team decision T-RS3, RF-28)

**Decision.** For Version 1, features stay in `apps/mobile`. Existing features stay where they are; every new feature starts in its own folder, `apps/mobile/src/features/<name>/` (changed 1 Jan 2027, Hirao). A lint rule stops one feature folder importing another. 5.3.1 decision 4 (feature packages) is amended to match.

- **Why.** About 44,000 lines across about 390 files in `apps/mobile/src` are organised by kind (`components/`, `hooks/`, `consts/`, flat logic files), not by feature. Moving them into `feature-*` packages before launch means new `package.json`s, Jest set-ups and import rewrites across nearly every file, plus conflicts with every open mobile PR. It costs more than the boundary saves while one developer writes the app.
- **Trade-off.** A folder is a weaker boundary than a package: there is no separate build or version, and a feature can still import shared app code. The lint rule enforces the boundary that matters, which is no feature-to-feature coupling.

**The rules (`eslint.config.mjs`, element `app-feature`):**

| From | May import |
|---|---|
| A feature folder | Its own files; shared app code (`components/`, `hooks/`, `consts/`, `i18n.ts`, `sync/` and the other files outside `features/`); packages through their `index.ts`, as the app may |
| Shared app code and route files (`src/app/`) | A feature folder only through its `index.ts` |
| A feature folder | **Never** another feature folder, not even through its `index.ts`. Anything two features share moves to shared app code, or to a `core-*` or `platform-*` package if it is pure or a device adapter |

**Status.** The rule is in place but matches nothing yet, because no `features/` folder exists. It applies from the first new feature, which is Family. Existing features don't move for Version 1 (1 Jan 2027; until then the plan was to move each one when it was next touched): they share screens and logic with each other, so a move costs many conflicts and changes nothing for the person using the app.

- **Logic never imports from `components/`** (1 Jan 2027). A type that a screen and the logic both need lives in a small file beside the logic: `areaLink.ts`, `scoreReasonLink.ts`, `needHelpServiceTypes.ts`. One exception is left, `HealthNumberEntryServices`; it moves the next time the health number screens change.

- **Pure rules go to `core-*` as they are touched** (5.3.1 decision 4: scoring rules to `core-scoring`, health number rules to `core-health-numbers`).
- **Route files stay in `src/app/`** (Expo Router) and import the screen from the feature's `index.ts`.
- **Tested.** A temporary `features/alpha` and `features/beta` with cross-imports gave 3 errors: beta to alpha's file, beta to alpha's `index.ts`, and an app file to alpha's internal file. App to alpha's `index.ts`, a feature to shared `consts`, and a feature to `@tothe100/core-scoring` passed. The fixture was not committed.
- **Revisit after launch.** If a second app, such as web, needs a feature, or a second developer works in `apps/mobile` full time, promote the busiest folders to `feature-*` packages along the plan in 5.3.1 decision 4.

## 4. Mobile app

Checked against `apps/mobile/package.json` on 1 Jan 2027. *(planned)* means the library isn't installed.

| Concern | Choice | Notes |
|---|---|---|
| Framework | Expo (latest SDK), React Native New Architecture, TypeScript strict | EAS Build and Submit; EAS Update (`expo-updates`) *(planned)* |
| Navigation | Expo Router | Tabs: Home, Progress, Family, Me; check-in as a modal |
| State | React state and context over small stores that read the local database; no state library | The local database is the source of truth for health data |
| Local database | SQLite with SQLCipher encryption (expo-sqlite) | Key in Keychain / Keystore via expo-secure-store |
| Health data | iOS: `@kingstinct/react-native-healthkit`; Android: `react-native-health-connect` | Read-only. Writing alcohol and State of Mind back on iOS, if the user agrees, is *(planned)* |
| Camera and photos | The system camera and photo picker (expo-image-picker), expo-image-manipulator | Resize to about 1024 px and strip metadata before upload |
| On-device OCR *(planned)* | Apple Vision / Google ML Kit text recognition | Lab reports: text extracted on the phone; only text is sent for structuring |
| Speech-to-text | None in the app: the phone keyboard's own dictation gives text; the app never records or sends audio | A cloud speech fallback is not built and out of scope for Version 1; building it needs a new safety review (SF1) and counsel sign-off |
| Notifications | expo-notifications, local scheduling only | Neutral text; budget enforced in `platform-notifications` |
| Purchases *(planned)* | RevenueCat (`react-native-purchases`) | Individual and family entitlements |
| Auth | Supabase Auth: a code by email; Apple and Google *(planned)*; no passwords (8.1) | Session tokens in secure storage |
| App lock | expo-local-authentication | Blur app-switcher snapshot when lock is on |
| i18n | i18next with ICU plurals; `Intl` for dates and numbers | Start/end layout props only |
| Crash reporting | Sentry (EU region), JavaScript errors only, allow-listed fields (11.2; built in `platform-crash-reports`, off until an address is set) | No messages, breadcrumbs or native capture |
| Product metrics | Own `events` table, linked to the account by user id, neutral names | No third-party analytics SDK |

### Step-only devices
Version 1 targets phones and wearables that record steps into Apple Health or Health Connect. The app does not run its own background step counter. If no steps arrive for 4 days, the app shows the "No step data" help screen (see the [scoring spec](../scoring/scoring-spec.md) edge cases).

### Health permission states
- iOS cannot tell "denied" from "no data". The app shows one neutral message and a "How to connect" help sheet.
- Android: detect Health Connect availability (`getSdkStatus`), prompt install where needed, request history and background permissions only if used.
- Android: at least one of steps and sleep allowed counts as connected, and only the allowed types are read; the other is "no data", never 0 (RF-155). The status is read without a prompt at start and on each return to the app (`useHealthAccess`).
- After setup, this phone is connected from one step (RF-154, permissions 7.1): `ConnectHealthScreen`, shown in place by the health agreement route after a "yes" that counts, or opened from the row in Me and the links on Home and Activity (`/health-consent?step=connect`). Never from Snap or say.

### 4.1 Japanese line breaks: no BudouX in Version 1 (20 Dec 2026, Hirao)

**Decision.** We do not add BudouX. Japanese strings keep hand-placed word joiners (U+2060, `\u2060` in `ja.ts`), following the glossary rule: one between a number and its counter, and one inside a word only where a split was found at 200% text and confirmed as bad (as in `progress.moved.then`, #434). No word joiners "just in case". If too many bad splits are confirmed, the next step is a build-time BudouX script, never BudouX at runtime (see "Revisit" below).

**What the platforms give us** (checked 20 Dec 2026):
- **iOS:** none. In our React Native (0.88.1, `Libraries/Text/TextProps.js`), `lineBreakStrategyIOS` takes `none`, `standard`, `hangul-word` and `push-out` ([RN Text docs](https://reactnative.dev/docs/text)). `hangul-word` is for Korean, and none of the four breaks Japanese by phrase. Some design specs say `lineBreakStrategyIOS="standard"` gives phrase breaks; it does not. On iOS, a word joiner in the string is the only tool.
- **Android:** Android 13 (API 33) and later can break Japanese by phrase (`LineBreakConfig.LINE_BREAK_WORD_STYLE_PHRASE`, [Android reference](https://developer.android.com/reference/android/graphics/text/LineBreakConfig)). The current RN docs list a `wordBreak="auto-phrase"` Text prop for it, but RN 0.88.1 doesn't have it yet (no `wordBreak` in `TextProps.js`, no `LineBreakConfig` in ReactAndroid). It will come with an RN upgrade (RF-96).
- **BudouX** ([repo](https://github.com/google/budoux), [JS README](https://github.com/google/budoux/blob/main/javascript/README.md)): Google's phrase splitter, Apache-2.0, about 15 KB with its model. `Parser.parse()` works on plain strings with no DOM. It returns a list of phrases. In React Native, a zero-width space (U+200B) between phrases doesn't help: it adds break points, but Japanese can already break between any two characters. So we would have to put U+2060 between every pair of characters inside each phrase.

**Why not BudouX at runtime.** The size (about 15 KB) and the CPU cost are small, so they are not why. These are:
1. **Reach.** It would have to run after ICU formatting, on every Japanese `Text`: in `AppText` (used in about 80 files) and in about 50 files that use `Text` directly.
2. **Nobody reviews the result.** The model decides where phrases end, nobody checks it, and a new model version can move the breaks. Seima and the native reviewer check every `ja.ts` line today; they couldn’t check these.
3. **The hard cases stay hard.** At 200% text, a long phrase (a katakana compound, a date) is wider than the line and still breaks mid-phrase.
4. **Tests and screen readers.** Every Japanese string on screen would differ from `ja.ts`, so Jest and Maestro checks would need to strip U+2060 everywhere. Nobody has checked yet whether Japanese VoiceOver reads strings joined at every character correctly.

**How a split is found and fixed.**
1. Seima's 200% review lists each split word: string key, screen, text size, and where it broke (for example 「ふりかえ / り」).
2. A native Japanese reviewer confirms which splits read badly. Only those get a joiner (Seima is not a native speaker).
3. Kinsoku: iOS and Android already stop a line starting with 。、」）. A line can still start with a small kana (ッ, ゃ) or ー; the review lists those, and a joiner before that character fixes it. Never put a joiner next to punctuation.
4. Don't join anything that is close to a full line wide at 200%: rewrite the string or allow a natural break.

**Trade-off.** iPhone users and Android phones older than 13 (no automatic phrase breaks), and most of all our 40-70 users at large text, may see long Japanese body text (onboarding, explanations) break at awkward points until the 200% review has run and the confirmed splits are fixed by hand.

**Revisit.** If more than about 10 bad splits are confirmed (step 2 above), or in long paragraphs where placing joiners by hand isn't practical, Hirao runs a spike for a **build-time** script (about 1.5 days): run BudouX (as a dev dependency) over the literal text in `ja.ts`, leaving placeholders alone; write the U+2060 joiners into the source; Seima and the native reviewer review the diff like any string change; a `core-i18n` test checks that each string, with U+2060 removed, still matches the reviewed text. The app ships no BudouX code.

**Follow-ups.**
- ~~Halimat (0.25 day): correct the specs that promise phrase breaks from `lineBreakStrategyIOS="standard"` / Android `LineBreaker` (`weekly-review.md`, `daily-check-in.md`, `snap-confirm.md`, and the wireframe notes) and point them to this section.~~ done (Halimat, #461)
- Sulaman (0.5 day, after the RN upgrade that brings `wordBreak`; Hirao tracks it under RF-96): set `wordBreak="auto-phrase"` on Japanese text in `AppText` and the shared text styles; check it on an Android 13+ phone when Android testing resumes.
- Malik (0.25 day): one quick Japanese screen-reader check of the hand-placed joiners, starting with 「7日中」 and 「ふりかえり」: VoiceOver on the iPhone simulator now, TalkBack when Android testing resumes.

## 5. Data architecture

### 5.1 On-device tables (encrypted SQLite)

Checked against `main` on 1 Jan 2027: 20 tables after phone migration 26, the same list as `allTables` in `packages/platform-storage/src/runMigrations.test.ts`. Rows marked **Planned** have a server table but no phone table yet; each needs a phone migration, a sync mode and its place in the table lists before anything writes to it.

| Table | Contents |
|---|---|
| `profile` | Birth year, sex, height, wheelchair, typical day, region, language, hide-weight flag |
| `consents` | Purpose, version, granted/withdrawn, timestamp; for health rows the language of the text shown (13.4) |
| `user_settings` | The consent market (`eu`, `uk`, `us`, `jp`, `az`, `ww`), set once by the user, never from location (13.4) |
| `health_daily` | **On the phone and syncing: the latest weight only** (phone migration 24, 5.3.4 H4), and whether its date was wrong (`date_was_wrong`, phone migration 28, RF-286). The other columns are planned. Per day, from Apple Health or Health Connect only: steps, active minutes, sleep start/end, weight, VO2 max, mindful minutes (no stand data: sitting and TV are weekly answers for everyone, see scoring spec 6.1) |
| `checkins` | Per day: the user's own answers: mood, mood tags, drinks, smoke-free answer, rested face, and the food answers (`good_groups`, `limit_answer`, `limit_groups`); the done time (synced, 5.3.4 decision 9); the sleep times the person confirmed (synced, [RF-210 part S](rf210-answers-sync.md#5-part-s)). On the server also `drinks_by`, the phone that gave the number of drinks (5.3, RF-267). `drinks_from_log`: set while the number of drinks comes from a confirmed log and the person hasn't answered (RF-212, scoring spec 6.8); it is sent with its number and is in the export (RF-312, 5.3.4). Without a valid health agreement a new drinks or smoke-free answer is refused inside the save; the others and "Done" are saved on this phone only, and are sent after a later "yes" ([RF-250](rf250-agreement-inside-saves.md)) |
| `food_days` | Per day: food groups from confirmed AI meal logs (photo, voice), grams of alcohol computed on the phone, log count. The grams and the count never sync, so the alcohol safety rule (RF-147) can't see drinks logged on another phone. The phone therefore marks a day on which another phone logged food or drink (`logged_on_other_phone`, never sent), and such a day counts as not known (RF-157). It learns this from the other phone's name on the row, or from the server: `several_phones` says that more than one phone logged the day, because then the row can carry this phone's name (RF-267; yes or no only, nothing about alcohol). The server also joins the food groups of both phones (5.3). When the day also has a check-in food answer, scoring uses the check-in answer (team decision, Kataoka, 29 Nov 2026; [snap-confirm 14](../design/snap-confirm.md#14-team-decisions)). Without a valid health agreement a log with alcohol is refused as a whole; one without is saved on this phone only (RF-250) |
| `activities` | **On the server, no phone table yet.** Per logged activity: the day, one of seven kinds, and the minutes if the person gave them (empty = not given). `met` and `source` are optional and nobody fills them in: MET values live in code, never from the AI (7.2), and how an activity was logged isn't saved (step 3c) |
| `people_time` | **On the server, no phone table yet.** Per logged time with people: the day and the kind (`family`, `friends`, `call`). Nothing about who or how long (step 3c) |
| `health_numbers` | Type, value and second value (diastolic) as entered, unit, measured date, target-range answer, source (`manual`, `lab_photo` or `health`), saved at, the check-in day its date was set on. For blood pressure from the health app also the time it was measured, and its numbers, which stay on this phone (5.3.7) |
| `health_number_settings` | One row: "Leave blood sugar out of my score" with its date (no reason), remembered unit per number (5.3.7) |
| `weekly_answers` | Week, social days, call share, strength days, sitting, TV, cigarettes, completed at (5.3.4) |
| `periodic_answers` | WHO-5, purpose, close people, groups, waist, typed weight (5.3.4 decision 4), with dates, and whether a typed weight's date was wrong (`date_was_wrong`, phone migration 28, RF-286) |
| `tobacco` | The current tobacco answer and the quit plan: status (`never`, `former`, `current`, `quitting`), quit date, products, smoking at home, answered on, how long ago a former smoker stopped (6.3). Built: phone migrations 11 and 12 |
| `extras` | **Planned (no phone table).** Day, extra type (non-food Extras only) |
| `focus` | Week, pillar, action, counts from (mid-week change), dismissed pillars; progress days is deprecated (5.3.6) |
| `focus_days` | One row per counted focus day: week, day, action, source (tap or automatic), marked on (5.3.6) |
| `score_snapshots` | Day, score, measured count, config version, per-pillar fractions. Built: phone migration 16; written by the phone after each recalculation since RF-23 PR C (#420), see section 6 |
| `setup_answers` | One row per setup question (alcohol, main focus and the three alcohol questions of 2f) with the chosen answer. After the one-time copy from `onboarding_state`, no row means not answered; before it, the answer may still be there. Phone migration 20 (RF-210), the three questions 26; filled once from `onboarding_state`. Health data ([design](rf210-answers-sync.md#the-three-alcohol-questions-2f)) |
| `review_days` | Phone migration 20 (RF-210). One row per change of the weekly review day: from day, day. A setting: kept by the health delete |
| `events` | **Planned (no phone table).** Product events (neutral names), linked to the account by user id |
| `onboarding_state` | One row: current step, answers so far, completed at. Local only. Setup finishes in one transaction: the finished state and the `profile` row, its queued upload included, are both stored or neither; so is a review day chosen in setup, for an account that already has one. The alcohol answer, main focus, weight and close people leave it with their one-time copy (RF-210). The mood and drinks of setup become the check-in of the day setup finished only while it is still that day; later they are cleared, saved for no day and never scored. While setup isn't finished, its health answers are cleared when there is no answer to the health agreement, or a "no" this phone hasn't handled, also from another phone and also with a "yes" after it. A "no" from before the "yes" they were given under clears nothing; with the same time it does. `sync_state` (`setupAnswers.healthDecision`) holds that "yes", or the last "no" that was handled; a "no" is handled in the transaction that clears, and until then the answers aren't shown, used or sent. They are cleared with a "no" on this phone in the same transaction, otherwise as soon as this phone learns of it, at the next app start, before a new "yes" is stored (if that fails, the "yes" isn't stored), or when setup finishes. After a "yes" that no longer counts they stay, unused and unsent, until the person answers (RF-248, [ruling](../compliance/rulings-2026-12-31-setup-profile.md)) |
| `weekly_review_state` | Key and value for the weekly review screens (5.3.4). Local only |
| `sync_outbox` | Changes waiting to push: table, record, sequence, rejections, parked (5.3.2) |
| `sync_state` | Key and value: pull cursors, full-pull marks, the bound account (5.3.3) |

Raw Health samples are not copied into the database; the app stores only daily totals it needs. One exception: blood pressure readings from the health app are stored one by one, with their time and, on the phone that read them, their numbers (5.3.7).

### 5.2 What syncs to the server

| Synced | Not synced |
|---|---|
| Profile, consents, the market setting (`user_settings`), check-ins, food days, activities, time with people, health numbers, weekly and periodic answers, tobacco status, extras, focus, focus days, score snapshots, setup answers, review days, buddy relationships and sharing settings (planned to leave sync with F10, 5.3.11), subscription status. From `health_daily` only the weight from the health app syncs (5.3.4, H4). Activities, time with people, extras and the other Health day totals have server tables but no phone table yet (5.1), so nothing syncs them today. | Raw Health samples, photos, audio, OCR text, transcripts (only the confirmed result is kept), app-lock settings |

### 5.3 Sync model
- Every record has `id` (UUID), `user_id`, `updated_at`, `deleted` and `device_id`.
- Push local changes, then pull changes since the last cursor; last-write-wins per record, except that a delete always wins (5.3.1). Safe because each record has one owner (the user).
- "Last write" means last to reach the server: the server sets `updated_at` on every write, so only server times are compared, never phone clocks (a phone with a wrong clock cannot win or lose a conflict). A local change not yet pushed wins over a pulled copy, because it reaches the server later, unless the pulled copy is a delete. Deletes are tombstones (`deleted = true`) that sync like any change and are final: a deleted record is never brought back. Implemented in `platform-sync` (`mergeRecord`) and the `sync_push` and `sync_pull` RPCs; follow-up rules for same-day records, old cursors, rejected changes and dropped updates are in 5.3.2.
- Runs on app open and every return to the front, 2 seconds after a save, and after sign-in. Only for a signed-in person, checked before every pass.
- Also when the connection returns while the app is in front (RF-263): 2 seconds after it, so one that comes and goes gives one pass, and at least 30 seconds between two of these. A pass that already runs is joined; one more follows only if it fails. A retry that waits is brought forward and the back-off starts again. A state the phone can't tell counts as online.
- On the way to the background, only if a change or a health deletion waits for the server (RF-263). Best effort: the app asks for no extra time and has no background task, so the phone may stop it. What was not sent waits for the next opening; sending it twice changes nothing.
- A pass stops at the first request that fails: offline, a server error, signed out, no consent, a health deletion or a restore of the server. **One exception (RF-264):** when the server refuses a single table (it doesn't know it yet, or calls the request invalid), that table is skipped in both directions and the others go on. The pass still counts as failed, so the first download isn't finished. Nothing is parked or counted, and what waits goes once the server takes the table. `user_settings` and `consents` still stop the pass, and so does a server without the sync function (`PGRST202`).
- **Stopped for good (RF-270, 31 Dec 2026, Hirao).** `stop()` runs when the phone is about to be wiped: after a sign-out, the mismatch delete, or the server's yes to "Delete my account", never before that answer (a failed deletion would need a resume). No pass starts after it, and one that runs sends nothing more. That is checked before every request, tries again included, also for the consent floors and a waiting health deletion, and for passes started by `syncNow`. The pass ends with its own error kind, `stopped`, which isn't tried again; what waits is neither counted nor parked. A request already on its way isn't cut off: on the server a late row goes with the login.
- Three tables follow another one, both ways. If the first is refused, the second waits too: `health_daily` after `score_snapshots` (an older weight never goes before the past days' scores, RF-245), `checkins` after `food_days` (RF-157) and `health_numbers` after `health_number_settings` (a blood sugar number never arrives without "Leave blood sugar out of my score"). Known limit: a single refused record doesn't hold the second table back.
- Server tables mirror the synced tables. Row-level security: users can read and write only their own rows; buddies can read only the `shared_status` view (newest score, today's check-in, focus progress) for items the owner has turned on. Steps are Part 2 (5.3.11).

- **Limits on the server (RF-278, 1 Jan 2027).** Migration `20270130100000`. A refused record is `invalid`: the phone keeps it, parks it and sends the others. Only a refused event isn't kept: the phone drops it at once (`handleRejections` in `syncClient.ts`). Every app version knows that answer.
  - **Dates:** a day is from 1 January 1969 to 400 days after the server's date (UTC), as a check on `checkins`, `food_days`, `health_daily`, `score_snapshots`, `activities`, `extras`, `weekly_answers`, `focus`, `focus_days` (by its week) and `periodic_answers`. Wide on purpose: a phone's clock can be months off, and the backup must still work. 1969 and not 1970, because a phone that starts at 1 January 1970 can be on 31 December west of UTC, and its week began in 1969. A deleted row may keep any day. The upper limit only moves forward, so a stored row never becomes invalid.
  - `people_time` has the same limit since 20270202100000.
  - Stricter limits stay as they were: `health_numbers` one day ahead, `review_days` 14 days. A new date column gets a limit or a place in the list of pgTAP 65.
  - **Rows:** at most 50,000 for one person in one table, deleted ones included; about 137 years of one row a day. `sync_push` counts once per call and stops counting at the limit, so a call that starts below it is stored whole (at most 500 changes). Only a new row is refused: edits, deletes, a record sent twice and a second record for a stored day still work. No limit for `consents`: a "no" is never refused.
  - Deleted rows go with the clean-up after 30 days, and "Delete my health information" makes room at once. After a restore of the server most tables keep their deleted rows longer (5.3.12), so these count longer too.
  - Not here: how many requests one person may send in a time. That belongs in front of the database and is on the [launch checklist](../compliance/compliance.md#11-launch-checklist) (row 20).

- **Can this phone know the last days' drinks? (RF-267, Dr. Fatima, 31 Dec 2026)** `appSync.drinkDays` answers without a network call, for "An alcohol-free day" only:
  - `onePhone`: no account, or nothing from the server ever had another phone's name on it. Everything is as before, also offline.
  - `known`: another phone is there, and a full pass has finished that began after the app was opened (start or return to the front), on this check-in day. The pass must have downloaded `food_days` and `checkins` and left no change of them waiting, parked ones included.
  - `notYet`: anything else, and an account not yet downloaded to the end (`firstFullPullFor`). A restart begins at `notYet`.
  - "Another phone" is one key in `sync_state` (`otherPhoneSeen`, value `1`; no name, no time), written before the rows of the answer that showed it. It also marks all food days that are here. It stays until the database goes; "Delete my health information" keeps it. It is never sent and not in the export. A reinstalled app takes its older self for another phone, and so does the same phone after signing out and in: the wipe gives it a new `deviceId`. On a server without `several_phones`, someone who logs a meal every day then never gets the idea, so the migration below must be live before accounts open. Marks already set fade within about 8 days after that.
  - Showing and saving the idea use the same answer. Saving reads the stored days once more, because a pull can be saved before the screen has read it. The check-in's drinks card (RF-211) doesn't use it: it must not come and go with the connection.

- **Two phones, one day: what the server adds (RF-267 PR 2, 1 Jan 2027).** Migration `20270119100000`: three small triggers, no change in `sync_push` or `sync_pull`. It goes live before the phone part. An older app ignores the columns.
  - `food_days.several_phones`: set when an update of a live day names another phone than the stored row, also for two new rows of one day. Never taken back while the day lives; what a phone sends in it is ignored; a deleted day loses it. It is in every answer, every download and the export. Live days from before the migration start as "yes".
  - The phone then marks a day that is new here, that carries another phone's name, or that has `several_phones`. "Yes" also sets `otherPhoneSeen`. From a server without the column, every food day is marked once another phone is known. After a restore of the server the phone marks its live food days once more if it knows another phone: the backup can be older than the other phone's log.
  - The food groups of two versions of a live day are joined, in `food_days` only. The food answers in the check-in are not: the last list counts there, also for the score, so a meal logged on the other phone can be missing in the food score (RF-269, open).
  - `checkins.drinks`: a number above 0 from another phone is lowered or cleared only by a change on a phone that was showing it; otherwise the higher number stays, whichever arrives first. The phone says what it was showing in `drinks_seen` (only sent, never stored; PR 3). The "from a log" mark and the exact rules: next bullet. Until PR 3 no app sends it, so a lower number entered on the other phone doesn't replace a higher one yet; on the phone that gave the number it does. After a reinstall or a new sign-in the phone counts as another one, so a person's own correction can be undone there. So PR 3 too must be live before accounts open to anyone outside the team, and no app version without it may sync after that (Dr. Fatima and Hirao, 1 Jan 2027).

- **A log and an own answer for one day: the server's part (RF-312 part 2, RF-267 PR 3, 2 Jan 2027; Dr. Fatima, ruling 3.2).** Migration `20270201100000`, pgTAP 68. It goes live before the phone part; until then no app sends the new fields, and older apps work as before.
  - `checkins.drinks_from_log`: a confirmed log filled in the number. It always travels with its number. A number from an app that doesn't know the mark counts as an own answer.
  - If neither phone had the other's number, the higher one stays with its own mark or none, whichever arrives first, also a log over "None". An equal or lower logged number leaves the own answer. Once the person has seen the logged number, the next tap counts, also on the same number, and also when another phone's log lowered it meanwhile. The full list is at the top of the migration.
  - The server compares two numbers and never adds them, so a push repeated after a lost answer doesn't count a drink twice.
  - The trigger runs only when a push names the drinks. So a changed mood, sleep times, or a night filled in after a restore leave the number, its mark and its phone alone.
  - `log_good_groups` and `log_limit_groups` (only sent, never stored) carry the groups of one new log. The server adds them to the day's food answers; a group we limit sets "Yes". `good_groups` and `limit_groups` are still the person's whole answer and replace the list. They are fields of their own because one change can hold both an own answer and a log.
  - Limits, accepted for Version 1 (physician): a second try after a lost answer can bring back a group or the higher number that the person corrected meanwhile on the other phone; an own food answer that arrives after a log replaces the log's groups; if phone B clears a number it has seen from phone A and then logs fewer drinks before it syncs, A's higher number stays (too high, and the person can correct it).
  - Known limit, accepted (Hirao, 2 Jan 2027; ruling 3.2, limit 6): when one phone clears or lowers an own answer, and the other clears it and logs a lower number, the result can still depend on which arrives first. The same holds when a phone changes the number and then logs a lower one, while another phone's tap on the old number still waits or is sent again after a lost reply.
  - The rollback refuses while there are marks (`tothe100.accept_log_mark_loss`).

### 5.3.1 Sync decisions (29 Nov 2026, Hirao)

Answers to Gunduz's questions from the start of `platform-sync`.

**1. Tombstone field: boolean `deleted`, no `deletedAt`.** Keep `deleted` as it is in the server migrations, `platform-storage` and `SyncRecord`.
- Reason: deletes are final (decision 3), so the tombstone's own `updated_at`, stamped by the server, is the delete time. The 30-day purge selects `deleted and updated_at < now() - interval '30 days'`. A `deleted_at` column would hold the same value and could drift from it.
- Trade-off: "when was this deleted" is only readable from `updated_at`. That is enough for the purge and for support.

**2. No `core-sync` package for now. The merge rules stay in `platform-sync`.** The `core-sync` line is removed from the tree in section 3.
- Reason: the rules have one consumer (`platform-sync`'s own pull path), and feature packages may already depend on `platform-*`. The server does not merge: it stamps `updated_at` and enforces decision 3 in SQL. A separate package would add a `package.json`, a build and lint entry, and a boundary with nothing on the other side.
- Condition: `mergeRecord`, `mergePulledRecords` and the types stay pure TypeScript with no React Native, Expo or Supabase imports, so they can move out unchanged. Split them into `core-sync` when a second consumer appears that is not allowed to use `platform-*`, for example a `core-*` package or `tools/`.
- Trade-off: pure logic sits in a platform package for a while. Moving it later takes an hour, and the files do not change.

**3. Delete wins.** An edit that reaches the server after a delete does **not** bring the record back. This replaces plain last-write-wins for deletes.
- Users: someone who deletes a meal log, a drink or a weight entry on their phone and then sees it come back from their tablet (or from the same phone after an offline edit) reads that as a bug, and the score is wrong until they delete it again. Deleting health data is also a privacy action: it has to stick.
- Family plan and buddies: every record has one owner, so the only real conflict is the same user's two devices. A family organiser never edits a member's records. The sharing case matters most: if a user removes a buddy share and an old offline edit brings it back, data is shared again without consent. Delete wins rules that out.
- Undo: "Undo" right after a delete works locally, because it replaces the outbox entry before the push. After the delete has reached the server, restoring creates a new record with a new id.
- Trade-off: an edit made offline on a second device after a delete on the first is lost. That is rare, and it is the outcome that matches what the user did last on purpose.

New merge order (`mergeRecord`):
1. No local copy: take the remote one (including a tombstone).
2. Either copy is deleted: the deleted copy wins. A pulled tombstone beats an unpushed local edit, and that local edit is dropped from the outbox. A local unpushed delete beats a pulled edit. If both are deleted, take the remote one.
3. The local copy has an unpushed change: keep it.
4. Otherwise the later `updatedAt` wins. On equal times the server copy wins.

The server enforces the same rule, so a client that skips it cannot bring a row back. An update to a row with `deleted = true` is ignored and the push returns the tombstone. A tombstone purged after 30 days cannot come back either: the push client updates (never upserts) records the server already has, so an update that matches 0 rows is dropped. Only records created on the phone and never pushed are inserted. Per-day tables (`checkins`, `food_days`, `health_daily`, `extras`) need their `unique (user_id, day…)` constraints to cover live rows only, so a user can redo a deleted check-in for the same day as a new record.

Storing a pulled or answered row queues nothing, with three exceptions: the mark of a deleted weight, when the server deleted its row (5.3.4, H4), what the storage rule for blood pressure from the health app removes or marks again (5.3.7), and older sleep times. When a pulled check-in has no sleep times and nobody cleared them, but this phone holds times for that night it never sent, it keeps them and queues them (`queueSleepImport`, `checkInRepository.ts`).

Two things are unchanged: append-only tables (`consents`, `events`) never update or delete over sync, and account deletion (5.4) removes rows rather than writing tombstones.

**A consent decision's time (RF-225, 27 Dec 2026).** The latest decision counts, and its time comes from the phone, whose clock can be wrong. Three rules correct a clock that was ahead:

1. The phone records a new decision later than every earlier one it must follow (health and AI reading share one order), at least 1 ms.
2. The server never stores a time in the future (beyond a few milliseconds when many arrive together): `private.limit_decided_at` changes it to the moment the decision is stored, in whole milliseconds (phones keep no more) and at least 1 ms after the person's other decisions. Decisions of one person are stored one after another, also from two phones at once: with `private.lock_people`, the lock that buddy links use as well. A "yes" and a "no" to the same question with the same time come from two phones, and nobody knows which was first: the "no" counts, on the server (it goes 1 microsecond after the "yes", so it never passes a later one) and on the phone. A decision is never refused for a time in the future; one without a time is still refused.
3. The phone takes over the server's time when it is earlier than its own. The answer, version and language of a stored decision never change. An unsent AI "yes" before it moves along.

An AI "no" also takes older AI grants off the phone's queue. A refused grant would otherwise be sent again and stored after the "no".

**Not covered (RF-226): two phones that haven't synced, one with a wrong clock.** The server orders their decisions by the times it gets, so one that is sent late can win over a newer one from the other phone. The fix is in 5.3.13: a "yes" beats another phone's "no" only if its phone had received that "no".

**4. Move onboarding out of `apps/mobile` before the check-in screens start.** That move is now the first task of the next mobile feature, not "later".

> **Amended for Version 1 (6 Dec 2026, team decision T-RS3, RF-28).** The move below never happened, and about 44,000 lines now live in `apps/mobile/src`. Features stay in the app for Version 1: existing ones where they are, new ones as folders under `apps/mobile/src/features/<name>`, with a lint rule that blocks imports between feature folders. Pure rules still move to `core-*` as they are touched. The rules are in 3.2. The plan below is kept for after launch and is not a task now.
- Trigger: the second feature that needs the same parts. Check-in will reuse `AnswerButton`, `ChoiceGroup`, `Stepper`, `Toggles`, `AppText`, `Disclosure` and the theme tokens. `feature-check-in` cannot import from `apps/mobile` (dependency direction), so these parts have to be in a package before check-in is built. Otherwise they get copied.
- Order, each step a pure move with no behaviour change, in its own PR, after Sulaman's in-flight onboarding changes are merged:
  1. `platform-ui` (about 1 day): `components/OnboardingParts/*` with generic names, plus `consts/theme.ts`, `useThemeColors` and `useReducedMotion`. No i18n keys and no domain types inside.
  2. `feature-onboarding` (about 2 days): the steps, `onboardingFlow`, `onboardingAnswers`, `onboardingStore`, the hooks, the provider and the test harness. It exports the step screens, `OnboardingProvider`, `useOnboarding`, `stepPaths` and the `OnboardingServices` type. Jest moves with the RNTL tests (`jest-expo` preset in the package).
  3. `apps/mobile` keeps the route files under `src/app/onboarding/`, the tab redirect, and the wiring in `onboardingServices.ts` (real adapters, `openEncryptedDatabase`, `expo-crypto`).
- Scoring rules move to `core-scoring`, not to `feature-onboarding`. The rules in `firstScore.ts` (the default age when the birth year is skipped, the quit-year lower bounds, vape-only detection, the 7-day window) are scoring logic, so they go into the versioned config. The feature keeps only the mapping from its answer types.
- Feature packages may list `expo-router` as a peer dependency for `useRouter`. Route files stay in the app. Trade-off: features are tied to Expo Router, which is acceptable because we ship one app.

### 5.3.2 Sync decisions, round 2 (29 Nov 2026, Hirao)

Answers to Gunduz's seven questions from PR #36 (`sync_push`, `sync_pull`, delete wins, sync client). The changes for Gunduz are listed under each decision; together they come to about 5 days.

**1. Two phones create the same day offline: the server adopts the second record into the live row for that day.** No deterministic ids, no field-level merge.
- Rule: an `insert` that hits a live natural-key conflict (same user and same day, week or extra type, or the one-per-user `profile` and `tobacco` row) is applied as an **update of the existing live row**. Every field the record names is written, so the last copy to reach the server wins. That is the rule we already use for one record on two devices (5.3). The server answers with the stored row and the id the phone sent; the phone drops its own id and keeps the server's.
- Why not deterministic ids (for example a UUIDv5 of user, table and day): with delete wins, a deleted day would keep its tombstone under the only id that day can ever have, so the user could never redo a deleted check-in (5.3.1 requires that). Every app version would also have to derive ids the same way forever.
- Why not a field merge on the server: merging drinks, food groups or mood is domain logic, and it would sit in SQL, away from `core-scoring` and `platform-sync`. A user who fills in today's check-in on two phones expects one check-in, not the sum of both. Two exceptions since 1 Jan 2027 (RF-267, 5.3): the food groups of the meal log are joined, and an unseen higher number of drinks stays.
- Trade-off: the first phone's values for that day are replaced, not combined. That only happens when the same person fills in the same day on two offline devices, and the result matches what they entered last.
- `conflict` stays for the cases that cannot be adopted: an update that moves a record onto a day that already has a live row, and an insert whose id belongs to another user. Decision 5 handles those.

Changes for Gunduz (about 1.5 days):
- Migration: `private.sync_natural_key(p_table text) returns text[]`, the natural-key columns per table: `checkins`, `food_days`, `health_daily`, `score_snapshots` → `{day}`; `extras` → `{day,extra_type}`; `weekly_answers`, `focus` → `{week_start}`; `profile`, `tobacco` → `{}` (one live row per user); every other table → `null`. A pgTAP guard checks it against the partial unique indexes from decision 2.
- `sync_push`: in the `insert` branch of edit tables, on `unique_violation`, if the table has a natural key, find the caller's live row with the same key values and run the existing update against that row's id (all pushed columns except `id`). Return it in a new list `rekeyed: [{"from_id": <pushed id>, "record": <stored row>}]`. Every other unique violation stays `conflict`. If the live row is gone by the time of the update (deleted in between), return `conflict`; the next push tries again and inserts.
- `platform-sync` types: `PushResult.rekeyed: readonly { fromId: string; record: SyncRecord }[]`; `SyncRunSummary.rekeyed: readonly OutboxKey[]`.
- `SyncStore`: add `removeRecords(table, ids)`, a hard delete of local rows that never reached the server (not a tombstone: no other device knows that id).
- `syncClient.applyPushResult`: for each rekeyed entry, remove the local row `fromId`, drop its insert from the outbox and store `record`. An edit of `fromId` made during the push moves onto `record.id` as an `update`. The order of these writes is fixed by RF-116 (below); the original text acknowledged the entry first, which is no longer the case.
- Tests: two inserts for the same day in two pushes; a rekey with an edit in flight; an insert for a day whose only row is a tombstone (inserted as a new live row, no rekey); pgTAP for all eight natural-key tables.

**The rekey order on the phone (RF-115, #474; RF-116, #475; 21 Dec 2026, Hirao).** `applyRekey` in `platform-sync/src/syncClient.ts`. F is the pushed row (`fromId`), S the server's record. **Since 27 Dec 2026 (#587, Gunduz) the app runs all of it in one transaction** (`SyncClientOptions.inTransaction`): everything read and written around one push answer, one pulled page or the end of a full pull. The order below stays, for a store without transactions, and survives a stop between any two steps.
- **What moves onto S.** Two cases. (1) An edit made during the push: F is still pending and its local copy differs from the pushed record. This is found by comparing content (`sameContent` over `canonical`, which ignores key order and unset fields), not by acknowledging first: an acknowledge would turn the entry into an update of an id the server does not have before the move is safe in the outbox. (2) RF-115: S is a tombstone on this phone and its delete has not reached the server (refused, or parked). The day was entered again since, so the new entry wins: F's content moves onto S and replaces the delete. Without this the tombstone stayed, the day vanished on this phone, and the delete, pushed later, removed the merged day on the server.
- **Order.** (1) Enqueue the moved record as an `update` of S. One outbox entry per record, so this also replaces a pending or parked delete of S. (2) `removeRecords(F)`, with `mergeInto: S` when S is already on the phone, so what only F has (sleep times, grams, meal-log count) goes onto S or into its carry (RF-114). (3) Discard F's insert from the outbox. (4) Write S: the moved record, or the server's record when nothing moved and S has no pending change of its own.
- **After a crash.** Before (1): nothing changed; F's insert is pushed again and the server rekeys it again. Between (1) and (3): F's insert is still queued, so the next pass pushes it, the server rekeys it again, and the queued update follows. After (3): the queued update brings the day back on S; with nothing to move, the next pull does, because the server stamped S on this write. At no point is S left as a tombstone with nothing pending. Test: `syncClient.test.ts` "the app stops part-way through a rekey (RF-116)", which stops a plain rekey, an edit during the push and a rekey onto a parked delete at every write and syncs again.
- **Known gaps, accepted.**
  - Closed 27 Dec 2026 (#587): an edit of F made after `applyRekey` had read the outbox and the store, and before step 3, was lost. It now waits for the transaction. Test: `sleepTimesSync.test.ts` "an answer saved while the phone handles what the server sent".
  - An insert pushed again after a crash is stored over S as a whole record. If another phone edited S in between, that edit is overwritten. This is ordinary last-write-wins (5.3), not a new rule. If S was deleted and the day made again in between, the retry lands on the new record: register row RF-229.
  - Carried values (check-in sleep times, and the number of drinks that a log filled in; food-day alcohol grams and meal-log count) stay in `sync_state` under `carry.<table>.<day>` until a sync write revives that day. A completed full re-pull and "Delete my health information" clear them (RF-114). Grams and the count never sync; sleep times that land on a record whose account copy has none are sent from there (RF-210 part S).

**2. Yes: every natural-key unique constraint becomes live-only (`where not deleted`).** That covers `profile (user_id)`, `tobacco (user_id)`, `weekly_answers (user_id, week_start)`, `focus (user_id, week_start)`, `score_snapshots (user_id, day)`, and also `buddies (user_id, buddy_user_id)`.
- Reason: with delete wins a tombstone stays for 30 days. A table that keeps its plain constraint cannot get a new record for the same key in that time: a reset profile, a new focus for a week whose focus was deleted, a re-invited buddy. One rule for every table is also easier to guard than a list of exceptions.
- Trade-off: lookups by natural key must now add `and not deleted`. Decision 1 needs that anyway.

Changes for Gunduz (about 0.5 day):
- Migration: drop `profile_user_id_key`, `tobacco_user_id_key`, `weekly_answers_user_id_week_start_key`, `focus_user_id_week_start_key`, `score_snapshots_user_id_day_key` and `buddies_user_id_buddy_user_id_key`; create the matching `..._live_key` unique indexes `where not deleted`. Rollback script as for `20261129100000`.
- pgTAP guard: no public table has a unique constraint or unique index, other than its primary key, that is not partial on `not deleted`.
- The `invite` edge function, when it is built, looks for an existing link with `and not deleted`.

**3. Yes: after a dropped update the phone writes a local tombstone.** Not a hard delete.
- Reason: `dropped` means the server has no row for that id (deleted and purged). Without a tombstone the local copy stays live forever: it counts in the score on this phone only, and no pull will ever correct it, because the server's tombstone is gone. A tombstone rather than a hard delete keeps one rule on the phone: deleted rows are left out of every query, are never brought back, and stay on the phone, emptied, until a health erase (health tables) or a wipe. Only the server purges them after 30 days.
- The tombstone keeps the record's last server `updatedAt`; the phone does not invent a time. It is not pushed.
- Trade-off: the user's last offline edit of that record is lost. It was an edit of something already deleted on another device, so delete wins applies.

Changes for Gunduz (about 0.5 day):
- `SyncStore`: add `markDeleted(table, ids)` (sets `deleted = true`, keeps `updatedAt`).
- `syncClient.applyPushResult`: after `outbox.discard(dropped)`, call `store.markDeleted(table, droppedIds)`.
- Test: a dropped update leaves a local tombstone and an empty outbox. Remove the matching line from the README's "Not built yet".

**4. Old cursors: the server flags them, and the phone re-pulls that table in full and then tombstones what it did not see.**
- Rule: `sync_pull` answers `cursor_expired: true` with no records when the cursor's time is more than **29 days** old. Tombstones are purged at 30 days, so a newer cursor cannot have missed one; the extra day is margin for the daily purge job. The phone then pulls the table from `null`. When that full pull is complete, every local record of the table that it did not return and that is not a pending `insert` gets a local tombstone (as in decision 3), and pending updates of those ids are discarded.
- Why the server decides: the cursor is opaque to the phone (5.3 keeps it so), and the server owns the purge window. Why a flag and not an error: an error is retried four times by `withRetry` and then stops the whole pass.
- Trade-off: a phone that was away for a month downloads its full history for that table once. That is a few thousand small rows at most.
- **What the cursor says about deletes (RF-261, 1 Jan 2027).** The first bullet is no longer the whole rule. The time of the last row alone called a cursor expired too often: a full download whose first page ended on a row older than 29 days started again on its second page, every time, and a table without new rows was downloaded in full at every sync. Migration `20270120100000` gives the cursor a third part: `<updated_at>,<id>,<deletes known up to>`, a time of the server. It says how far deletes are known, not how old the latest delete is.
  - Expired only when the position **and** the third part are both over 29 days old. A third part that is missing or in the future doesn't count: the position alone decides. So an old position with a recent third part is still valid.
  - A pull from the beginning with more pages sets it to now, and the next pages keep it. The last page sets it to now. When nothing is new it changes at most once a day. A cursor from before the migration gets one on its last page. Without any row the cursor stays `null`.
  - Safe because every delete is either later than the position, and then its tombstone is still there, or known up to the third part.
  - The phone doesn't read the third part. What it reads of a cursor is only its first time (`made_after`, and following a restore).
  - On the phone a second "expired" for one table in a pass counts as a refused table (RF-264): the table that waits for it is skipped too, the others go on, the pass counts as failed, and the next one tries again. For `user_settings` and `consents` it stops the pass.
- **After an app update every table is downloaded once more in full (RF-242, RF-261, 1 Jan 2027).** The old version left out what it didn't know, and an older one could keep a record deleted long ago. `unparkAfterUpdate` first sets `fullPull.<table>` to `[]` and then deletes the cursor, for every pulled table that has one. Without that mark nothing would be cleaned up, as the server can't call a missing cursor expired. Any full download without a cursor starts with no seen ids, also when the app stopped before the first cursor was saved. Not `consents`: its position goes with every new decision as `made_after`.
  - An update is another version **or** another commit: test builds keep their version. The commit comes from `EAS_BUILD_GIT_COMMIT_HASH` through `extra.buildCommit` in `app.config.ts`. A local build has none, so there only the version counts. Product events keep the plain version. EAS Update doesn't set that variable: before we use it, it must set `buildCommit` itself, or a second update with the same version goes unnoticed.
- **A record the phone can never store is left out (RF-230, 1 Jan 2027, Gunduz; approved by Hirao, 1 Jan).** Before, one such record undid the whole answer on every pass, and the tables after it waited. Now the others are stored and the position goes past it. No known record does this. Code: `putStorableRecords` in `platform-storage`.
  - **The rule.** Bad for good is only a record with a value that the phone's own table refuses (a check, a missing value or a wrong type), and that is refused again when it is stored alone. It would fail on every pass until an app update changes the table.
  - **Everything else is not a bad record**: the database is busy or closed, the disk is full, a unique key, an error we don't know, or the phone's own refusal (the health agreement of RF-250, a health erase, a restore another pass followed). The whole answer is undone, the position stays, and the same answer comes again, as before. So does a delete that fails: left out, what was deleted elsewhere would stay here.
  - **Only tables with a row per day, week or reading:** `checkins`, `food_days`, `health_numbers`, `score_snapshots`, `weekly_answers`, `focus`, `focus_days`. Not `health_daily`: a weight left out could leave the low-weight protection off without anyone noticing, so there a record the table refuses stops the pass. Never widen the server's weight range before the app's: the decoder drops a weight outside the app's range before it reaches the table, and nothing stops (RF-291). In the others (consents, settings, profile, tobacco, setup answers, review days, periodic answers) a bad record still stops the pass: without it the phone would go on by an older answer, or send that one over the account's. Known limit.
  - **In a push answer** the phone keeps what it sent, and it isn't sent again. If the bad record replaces this phone's own one for the same day (decision 1), the own one stays and is parked at once, with the reason `unstorable`: sent on every pass, it would replace what another phone saves meanwhile. Only the version that was sent is parked: an edit made during the push stays waiting, and the next pass sends it.
    - A parked replacement waits until the next app update. Then the old insert goes out first, push before pull, and can replace what another phone saved for that day meanwhile.
    - An accepted record that can't be stored keeps this phone's own time. If that clock was ahead, a later version from another phone is ignored until the difference has passed.
  - **Counted without content:** only records refused by the table are counted, not those the decoder drops (RF-291). `skipped` in the result of a run is a number per table, and `skipped.<table>` in `sync_state` holds the ids, nothing else. An id goes when a later version is stored; all of a table go when its download starts again, and with "Delete my health information". While one of `checkins` or `food_days` is there and another phone is known, the last days' drinks are not known (RF-267).
  - It gets another chance with the full download after an app update. It counts as seen in a full download, so an older copy here isn't taken for a deleted one.
- **Order: the migration is live (deployed, not only merged) before an app build with the phone part.** An older app works with the new server and gets the fix from it. A new app on the older server: a long download ends as a failed pass and never finishes.

Changes for Gunduz (about 1 day):
- `sync_pull`: if `p_cursor` is given and its time is older than `now() - interval '29 days'`, return `{"records": [], "next_cursor": null, "has_more": false, "cursor_expired": true}`; every other answer carries `cursor_expired: false`. Keep the 29 and 30 days in one place (`private.tombstone_retention()` and the cursor limit next to it), with a pgTAP guard that the cursor limit is shorter than the purge.
- `platform-sync` types: `PullPage.cursorExpired: boolean`; `SyncStore.listIds(table)` (all local ids, tombstones included).
- `syncClient.pullTable`: on `cursorExpired`, restart the table from `null`, collect the ids seen across all pages, and at the end tombstone the local ids not seen (skipping pending inserts) and discard their pending updates. The cursor is still saved page by page, so a pass that fails half way would resume from a valid cursor and skip the reconcile step: keep a per-table "reconcile pending" flag and the seen ids in the store until a full pull completes. Add `reconciled: readonly OutboxKey[]` to the summary.
- Tests: an expired cursor; a full re-pull that tombstones a purged record; a re-pull that fails half way and completes on the next pass.

**Reconcile only after a full pull that held nothing back (RF-111, #401; 18 Dec 2026, Hirao).** A full re-pull whose last page says `held_back` (decision 7) has not seen the whole table: a record it did not return may be younger than the settle window, not purged, and that includes this phone's own pushes of the last 10 seconds. So `syncClient.pullTable` reconciles only when the last page has `has_more` false and `held_back` not true. Otherwise it skips the reconcile, keeps the full-pull state (the "reconcile pending" flag and the seen ids), and the next pass goes on from the saved cursor, adds what it sees, and reconciles once a last page holds nothing back. No extra pass is asked for: that is the next pass that did not push to the table and comes after the window (decision 7, Cost). Test: `syncClient.test.ts`, a held-back full re-pull keeps the young row live and reconciles on the next pass.

**5. Yes: a change the server rejects 3 times is parked, not pushed again every pass.**
- Count only answers from the server (`conflict`, `invalid`, `forbidden`). Network failures and timeouts say nothing about the change and are not counted. `unanswered` counts against a higher limit of 10, since it points to a server bug rather than a bad record.
- Parked: the entry stays in the outbox with `parked: true` and `peek` skips it. The local record keeps the user's value, so nothing they entered is lost on the phone. Parked entries are unparked once after an app update (decision 4 says what counts as one), because a new version (a schema or validation fix) is the usual way out.
- `events`: a rejected event is discarded at once, not parked. Product events have no value to the user, and `forbidden` there means no consent.
- Each parked change records the neutral product event `sync_change_parked` with the table and reason only, never values or ids, so we see it in aggregate without reading anyone's data.
- Trade-off: a parked record differs between this phone and the server until a new version fixes it. Pushing it forever would not fix it either, and costs battery and a server call on every pass.

Changes for Gunduz (about 0.5 day):
- `OutboxEntry`: replace `attempts` with `rejections` (server answers only) and add `parked: boolean`. Rename `Outbox.recordFailure` to `recordRejection`, and stop calling it from the transport-failure path in `pushAll`.
- `Outbox`: `peek` and `size` skip parked entries; add `park(keys)` and `unparkAll()` (the app calls it once after an app update).
- `syncClient`: after `recordRejection`, park entries that reached 3 rejections (10 for `unanswered`); discard rejected `events` at once. Add `parked: readonly PushRejection[]` to the summary; the app turns it into the neutral event.
- Constants `maxRejections = 3` and `maxUnanswered = 10` in `src/consts`. A test for each path.

**6. Buddy links on the buddy's side: yes, pull returns only the links the caller owns. That is intended.**
- Sync carries records the caller owns and can change. The buddy cannot change the owner's link (row-level security lets only the owner update it), so there is nothing for the buddy to push, and a synced copy could only go stale.
- Consent: a synced copy of someone else's sharing switches would stay on the buddy's phone after the owner turns sharing off, until the next pull. What a buddy sees of another person is read live through `buddy_shared_status()` (security definer; checks the switch, the latest item consent and, since #105, that the owner's health grant counts at the floor for their market, on every call; 13.4) and is not stored in the encrypted database.
- When F10 is built, the buddy's list of incoming links comes from the same kind of live call. Ending a link from the buddy's side is not sync either: it is `leave_buddy_link` (below).
- **Changed for F10 (22 Dec 2026):** `buddies` left sync completely in `20270104100000`: no push, no pull. `end_buddy_link` (replaces `leave_buddy_link`) follows in PR 2b and `family_overview()`, which both sides read, in PR 3. SQL functions replace the `invite` edge function named below. What a buddy shares is still read live and never stored (5.3.11).

Changes for Gunduz (about 15 minutes): a comment in `sync_pull` and a line in the `platform-sync` README saying that buddy-side links are deliberately not pulled, pointing here.

**Leaving a link, and ended is final (RF-67, #383; 17 Dec 2026, Hirao).** Migration `20270102100000_buddy_leave_and_ended_final`, pgTAP `33_buddy_leave_and_ended_final`.
- **The buddy leaves with `public.leave_buddy_link(p_link_id)`.** Security definer, because the buddy has no write grant on the owner's row; it checks `auth.uid()` itself and only sets `status = 'ended'` on a live link where the caller is the buddy. The owner's sharing switches are left as they are.
- **Since `20270104100000` both directions end together,** by a trigger, and neither person can read an ended link: the read policy covers a person's own active rows only. That row still shows the other person's account id (`buddy_user_id`) until PR 3. The owner's phone no longer learns of it by pull, and `sync_push` refuses `buddies`. Until PR 2a the data export can still list a person's own ended link.
- **One answer for everything else.** An owner's own link, a stranger's link, a deleted link and an id that does not exist all give the same 42501, so link ids cannot be probed. Leaving an ended link again is a no-op, so the phone can retry.
- **Ended is final on every path.** The `keep_buddy_ended` trigger (before update on `buddies`) refuses any change from `ended` to another status, whether it comes from a function, a direct update, `service_role` or `postgres`. It raises 42501. Other columns of an ended link can still change, so it can still be tombstoned.
- **Phone rule, until `end_buddy_link` replaces this function (PR 2b).** A 42501 from `leave_buddy_link` counts as done: the link is already gone or was never the caller's, and there is nothing to retry.
- **Sharing with the same person again is a new link.** The `invite` edge function, when it is built, creates it. Because `buddies (user_id, buddy_user_id)` is unique only among live rows (decision 2), it must first tombstone the old ended row for that pair, then insert the new one.

**7. The 10-second settle window is acceptable for Version 1, but the 8-second timeout must be pinned and guarded, not assumed.**
- Why it works: every app write is one RPC, so one statement in one transaction, and the `authenticated` role's statement timeout ends it within 8 seconds. A row whose `updated_at` is more than 10 seconds old belongs to a transaction that has already committed or rolled back.
- Why it is not enough as it stands: the 8 seconds is a Supabase default we do not set, so a dashboard or platform change would break pulls without any test failing. And the `service_role` has no statement timeout, while the `invite` edge function and scheduled jobs write synced tables (`buddies`) with it.
- Alternative considered: a commit-order cursor (transaction ids and `pg_snapshot_xmin`). It is exact, but needs an extra column on every table and is harder to reason about. Not worth it while every writer is short.
- Trade-off: other devices see a change up to 10 seconds late. The device that made it has it at once.

Changes for Gunduz (about 0.5 day):
- Migration: `alter role authenticated set statement_timeout = '8s'`, so the value is ours and in version control. Move the window into `private.sync_settle_window()` and use it in `sync_pull`.
- pgTAP guard: the `authenticated` role's `statement_timeout` is set and at least 2 seconds shorter than the settle window.

- Rule for service-role writers to synced tables (`invite`, scheduled jobs): one statement per transaction, or `set local statement_timeout = '5s'` at the start. Add it to the backend part of `docs/process/pr-checklist.md`.
- Account deletion and the purge are `DELETE`s, which pull does not report, so the window does not affect them.

**The pull says when it held rows back: `held_back` (RF-111, #401; 18 Dec 2026, Hirao).** The settle window applies to every pull, a phone's first pull included, so a pull within 10 seconds of another phone's write could come back with `has_more` false and still miss that row. A phone that then settled its held onboarding copy as "the account has no row" sent it as an insert, and decision 1 adopted it into the other phone's live row (6.3).
- **Meaning.** Migration `20270103100000_sync_pull_held_back` (rollback in `supabase/rollbacks/`) adds `held_back` (boolean) to every normal `sync_pull` answer. It is true when the caller has rows in that table younger than the settle window, which this pull therefore left out: live rows, tombstones, and the phone's own pushes of the last 10 seconds, because the server cannot tell which phone wrote a row. It is computed per page; the phone reads it from the last page (`has_more` false). A table is complete only when `has_more` and `held_back` are both false.
- **Where it is absent.** The `cursor_expired` answer (decision 4) is unchanged and has no `held_back` field. A missing field means false (`supabaseTransport` maps it with `=== true`), so an older server reads as "nothing held back" and an older app ignores the field.
- **Cost.** One `exists` probe of the `(user_id, updated_at)` index per page. A pass pushes before it pulls (`syncClient.run`), so a pass that pushed to a table always gets `held_back` for it. Settle: one extra pass at most (the `settleHeld` pass, 6.3 rule 1). Reconcile: waits for the next pass that did not push to that table and comes after the window; no pass is asked for it. That is harmless, because until then the phone only keeps showing rows the server has already purged.
- **Who uses it.** `PullPage.heldBack`; each run lists the tables whose last page held rows back (`SyncRunResult.heldBack`). The full-pull reconcile waits for an unheld last page (decision 4), and the held onboarding copies settle only after an unheld pull (6.3, rule 1). Test: pgTAP 36.

**Implementation status (1 Dec 2026, Hirao, branch `sync-followups`):** all seven are coded and tested (migrations `20261202100000` to `20261202100300` with rollbacks, pgTAP in `01_schema_guards` and `34_sync_round_two`, `platform-sync` tests). One change from the text above: `sync_settle_window()`, `sync_cursor_max_age()` and `sync_natural_key()` are in `public`, not `private`. `sync_push` and `sync_pull` run as the caller, and app users have no usage on the `private` schema, so a call from them to a `private` function fails. They are immutable, read-only and executable by `authenticated` only. `private.tombstone_retention()` stays private: only the purge job (service role) reads it. Still open: the Supabase transport must map `rekeyed` and `cursor_expired`, the app must record `sync_change_parked` and call `unparkAll()` after an app update, and the purge job is not built (see the `platform-sync` README).

### 5.3.3 Sign-out and account switch on one phone (30 Nov 2026, Hirao)

Answers Gunduz's TODO in `apps/mobile/src/sync/appSync.ts`: the previous account's local records must never be pushed to a new account.

**Decision: the local database belongs to one account. Signing out wipes it. Losing the session without signing out keeps it, locked to that account.**

| Case | What happens on the phone |
|---|---|
| Before the first sign-in (onboarding, "data stays on the device until sign-in") | The database has no owner. The first account that signs in **adopts** it: everything queued is pushed to that account. This is the onboarding path and also "I already have an account" on a phone with pre-sign-in data |
| Signed in | The database is bound to that user id (`sync_state.syncedUserId`). Every sync pass and every RPC checks it |
| Explicit sign-out (Me) | One last sync pass, a warning if anything has not reached the server, then the database, its key, the session, the outbox, the cursors and the scheduled notifications are deleted. The app starts again at onboarding screen 1 |
| Session lost without sign-out (refresh token expired or revoked, sign-out on the web) | Nothing is deleted. Sync stops; the app keeps working offline. Signing in again **as the same account** resumes sync with the cursors and outbox as they were. Exception (RF-126): once another account has signed in on this phone, the data stays closed until the owner signs in ([the account gate](#rf-126-account-gate)) |
| A **different** account signs in while the database is bound | Sync never runs: no push, no pull, no cursor reset. The app shows "This phone has data from another account" with two choices: sign in with the earlier account, or delete the data on this phone (the sign-out wipe, with the same unsynced warning) and continue with the new account, which then pulls its own data |
| Account deletion (5.4) | The same wipe, after the server deletion |

**Why wipe on sign-out, not "keep it locked" and not "one database per account":**
- **Apple Health and Health Connect belong to the phone, not to our account.** A second account on the same phone would read the same person's Health data into its own score. One person per phone is the only model that keeps health data with the right person, so a per-account database would still mix two people's data where it matters most. Family plans are one person per phone, several phones.
- **Sign-out means "I am leaving this phone".** People sign out before handing a phone on, selling it or lending it. Health data is special-category data (compliance 3.1); keeping it at rest after the user asked to leave goes against storage limitation and against what the user expects. Everything that matters is on the server and comes back with a pull.
- **Consents are per person.** A kept database would carry the first person's consent records into the second person's session (`hasHealthConsent` reads the local `consents` table). A wipe makes the next person give their own consent, as onboarding already requires.
- **Keep-locked** needs a locked mode on every screen, a way out for the next person, and still a wipe for them. That is more code for a worse privacy story. We keep it only for the involuntary case, where deleting data the user did not ask to delete would be wrong.
- **Per-account databases** multiply migrations, export, deletion and key handling by the number of accounts, for a case (two people sharing one phone) that Health integration does not support anyway.
- **Trade-off:** a sign-out while offline, or with parked changes, loses those changes. The warning names how many and offers "Try again". Local-only fields (sleep read from Health, the Need help country, app lock, onboarding progress) are gone too; sleep and Health totals are read again from Health, the rest are settings the user sets once. The check-in done time is no longer local-only (5.3.4, decision 9).

**Guard, independent of the UI:** the binding is checked before every pass (`canSync`) **and** inside the RPC caller before every `sync_push` and `sync_pull`, so a session that changes during a pass cannot push one account's records to another. The check in the RPC caller answers like an auth error (`status: 401`, code `account_mismatch`), which the transport already treats as not retryable.

**Changes for Gunduz (about 3 days):**

1. `apps/mobile/src/sync/appSync.ts`: replace `resetCursorsOnAccountChange` (and its TODO) with an account binding. Keep the key name `syncedUserId`: installs from #57 already store it.
   ```ts
   export type AccountBinding = 'adopted' | 'bound' | 'otherAccount'

   /** The local database belongs to one account (architecture 5.3.3). Never resets cursors, never re-binds. */
   export const bindAccount = async (state: SyncStateRepository, userId: string): Promise<AccountBinding> => {
     const owner = await state.get(syncedUserKey)
     if (owner === userId) return 'bound'
     if (owner !== null) return 'otherAccount'
     await state.set(syncedUserKey, userId)
     return 'adopted'
   }
   ```
   `canSync` returns `false` for `'otherAccount'` and notifies a new `onAccountMismatch(listener)` on `AppSync` (same pattern as `onCheckInsChanged`), so the app can show the screen. Remove the cursor reset entirely: a bound database never changes owner.
2. Same file: wrap `backend.rpc` before passing it to `createSupabaseTransport`:
   ```ts
   const boundRpc = (rpc: RpcCaller, auth: AuthService, state: SyncStateRepository): RpcCaller => async (fn, args) => {
     const [{ userId }, owner] = await Promise.all([auth.current(), state.get(syncedUserKey)])
     if (userId === null || userId !== owner) {
       return { data: null, error: { code: 'account_mismatch' }, status: 401 }
     }
     return rpc(fn, args)
   }
   ```
3. `AppSync.signOut(): Promise<SignOutCheck>` and `AppSync.wipe(): Promise<void>`, split so the screen can show the warning in between:
   - `signOut` runs `syncNow()` with a 15-second limit (no error if offline), then returns `{ unsynced: number }`: outbox entries **including parked ones** and excluding `events`, plus live rows in local tables that do not sync yet (none today, `food_days` syncs since #65; split into `pending` and `stuck` on 4 Dec, below; the list is `appPullTables`' complement, kept next to it).
   - `wipe`, in this order: write the marker `tothe100.wipe-pending.v1` to secure storage; `scheduler.stop()` (a running pass sends nothing more, 5.3) and `await scheduler.settled()`; `auth.signOut()`; close the database; delete the database file; delete the database key; cancel scheduled local notifications; clear the marker. On app start, if the marker is there, finish the wipe before opening the database (a crash half way must not leave a bound database without a session, or a key without its file).
4. `packages/platform-auth/src/authService.ts`: `signOut` calls `auth.signOut({ scope: 'local' })`. The supabase-js default is `global`, which would sign the user out of their other phones too.
5. `packages/platform-storage`:
   - `SecureKeyStore` gains `removeItem`; `expoSecureKeyStore` maps it to `SecureStore.deleteItemAsync` with the same options.
   - New `deleteEncryptedDatabase({ name, keyStore })`: closes the connection, `deleteDatabaseAsync(name)` (removes the `-wal` and `-shm` files as well), then removes `databaseKeyStorageKey`. Export it from `index.ts`.
   - `SyncOutboxRepository.unsyncedCount()`: `SELECT count(*) FROM sync_outbox WHERE table_name <> 'events'` (parked included, unlike `size`).
6. `apps/mobile/src/onboardingServices.ts`: a `resetAppServices()` that clears `openingDatabase` and `openingSync` after a wipe, so the next screen opens a fresh database (new key, new device id, no owner). Delete account (5.4) uses the same wipe.
7. Tests: adoption on first sign-in pushes the pre-sign-in check-ins; a second account gets `'otherAccount'`, no push and no pull (the two-device integration test, with account B on phone A); the RPC guard refuses a call after the session changed mid-pass; the unsynced count includes parked entries and `food_days`; an interrupted wipe completes on the next start; `signOut` uses `scope: 'local'`.
8. Remove the sign-out line from "Not built yet" in `packages/platform-auth/README.md` and point to this section.

**Changes for Sulaman (about 1 day) and Halimat (copy):** a "Sign out" row in Me (section 10, under Help and contact); the confirm sheet ("Sign out? Your data stays in your account and is removed from this phone.") and the unsynced variant ("{count} answers haven't reached your account yet. If you sign out now, they are deleted from this phone." with "Try again" and "Sign out anyway"); the "This phone has data from another account" screen. Halimat writes the final text, Seima translates, Dr. Fatima checks the wording on deletion.

**Decided 4 Dec 2026 (Hirao): Halimat's five questions on the copy (other-screens.md, "Sign out and the account mismatch screen", PR #180).** Read against the code on `main` at `bc25f15`.

1. **Mismatch "Try again": removed, as Halimat proposed.** `canSync` and `boundRpc` refuse every pass while the new account is signed in, so a retry on the mismatch screen can never push the earlier account's changes. The only way to keep them is "Sign in with the earlier account". The table row above ("with the same unsynced warning") means the count, not the Try again button. Gap in the build: `signInEarlier` in `app/account-mismatch.tsx` only signs the new account out and goes back (its TODO): there is no sign-in entry outside onboarding yet.
2. **Meals do sync; the warning is not permanent.** `food_days` has synced since #65 (`appPullTables`, `mealLogSyncTables`) and `localOnlyRecordTables` is empty, so `countUnsynced` counts only outbox entries. The line above "(today `food_days`)" is out of date. The real case that Try again can't clear is **parked** entries (rejected 3 times, 5.3.2 decision 5) plus any future `localOnlyRecordTables` row. Decision: `signOut()` returns `{ pending, stuck }`. `pending`: outbox entries not parked, `events` left out (Try again can clear them). `stuck`: parked entries plus live rows of `localOnlyRecordTables` (only a new app version can clear them). Halimat's three cases keep their shape with "stuck" in place of "phone-only": pending only, stuck only (no Try again), both.
3. **Two states, and Try again after a partial wipe runs the wipe again.** Today the flow sets `failed` for both and its Try again calls `check()`, which would run a sync pass on a half-deleted database. The wipe itself supports finishing: the marker stays, every `PendingWipeSteps` step is written to be safe to run again, and `runLocalDataWipe` re-runs them all with the same mode. Decision: `SignOutPhase` gains `{ kind: 'wipeFailed' }`; `failed` (the check threw, nothing deleted) keeps Try again → `check()` plus Cancel; `wipeFailed` has only Try again → `wipe()` with the same `wipeMode`, no ✕, no Cancel, Back does nothing. Confirmed: a `keepSession` marker finished at start-up skips `signOut` (`finishBeforeMarker`), so the new account stays signed in. **Added 23 Dec (RF-139), so it also works in the same run:** closing a closed database counts as done; a close that fails for another reason stops the wipe, and that connection is closed first on the next try; one wipe runs at a time and a second call joins it, in the mode of the first; a failed `deleteAccount` stays one if a sign-out follows; after a wipe has finished, that sync never wipes again; after a failed `deleteAccount` wipe, the check at the front and "Keep my account" run the wipe directly, because the database may be closed. **Changed 23 Dec (RF-145):** the phase `wipeFailed` is gone. `appSync.ts` reports the start and the end of every wipe to `wipeState.ts`, and the root layout shows one failed screen over everything. Its Try again calls the wipe directly. After a failure, a silent wipe, or when the wipe's screen has gone, the root layout starts the app again, once, with the notice of the wipe's own kind. At start-up the `catch` of `openAppDatabase` reads the marker: found, the failed screen of that kind; unreadable, `unreadable` in both builds; not there, the existing error screens. Links and reminder taps are blocked meanwhile. Try again there is `openAppDatabase()` once more; the account gate answers first, then the app starts, on the database that is already open (a second connection would keep the file from being deleted later).
4. **After the mismatch delete: onboarding screen 1 (welcome), signed in as the new account, with `account.mismatch.doneNotice` there once.** That is what the code already does (`router.replace('/')`; the tabs layout redirects to onboarding because the new database has no onboarding progress). The new account adopts the fresh database on the first pass and pulls its own data, consents first. Onboarding asks for consent again on this phone, as 5.3.3 requires (consents are per person on the phone). Onboarding must not ask the already signed-in person to sign in again at the save step. Skipping the onboarding answers for an account that already has them is the existing open item "restore an account that already has onboarding answers" (`SignInStep` TODO), not part of this change.
5. **No email or name on screen.** The phone never has the earlier account's email once the new account is signed in, and keeping it would put the earlier person's identifier on a phone someone else is holding. A hint of the sign-in method ("You used Sign in with Apple before.") identifies no one and would help people find the right account. Recommendation: build it only if Dr. Fatima agrees (privacy call, not a founder decision); store the provider in `sync_state` when `bindAccount` adopts, never the email; it goes with the wipe. Until then the copy names no account.

**Round 25 work (from these answers):**
- Gunduz (`apps/mobile/src/sync/appSync.ts`, `platform-storage`), about 0.5 day: `SignOutCheck = { pending: number; stuck: number }`; `SyncOutboxRepository.unsyncedCount()` split into pending and parked counts; `countUnsynced` adds `localOnlyRecordTables` rows to `stuck`. Test: a wipe that throws at each step, then `wipe()` again, ends with no database, no key, no marker and, for `keepSession`, the session kept. If Dr. Fatima agrees to item 5: store the sign-in provider at adoption (key `syncedProvider`), about 2 hours.
- Sulaman (`apps/mobile`), about 1.5 days: `signOutFlow.ts` adds `wipeFailed` and passes `{ pending, stuck }` to the unsynced state; `SignOutScreen` follows Halimat's copy (mismatch unsynced primary is "Sign in with the earlier account", no Try again; no ✕ and Back disabled on mismatch ask and on `wipeFailed`; Cancel on `failed`); a sign-in entry outside onboarding for `signInEarlier` (also used after a lost session); the save step skips sign-in when a session exists; `doneNotice` on the welcome screen after a mismatch delete.

<a id="rf-126-account-gate"></a>
**RF-126: the account gate (22 Dec 2026, Hirao). Built 22 Dec (part 1: #501; part 2: the screens). Where the code differs, [As built](#rf-126-as-built) wins.** Row and rulings: [review findings, RF-126](../process/review-findings-2026-12-05.md). Halimat, Dr. Fatima and Sulaman see their items at the end.

**Decision.** One gate decides if personal screens and personal work may run. It is closed until this phone has answered "whose data is this, and who is signed in?". Screens close with `Stack.Protected`. Work closes with one small queue in front of the database, the Health reads and the export. No screen, repository or save checks the account itself.

**1. States and routes**

| State | When | Screens | Personal work |
|---|---|---|---|
| `checking` | App start, until the first answer | The `Stack` is not mounted; a plain cover with the app name (as app lock), with "Loading…" after 1 s | Waits |
| `open` | The signed-in user owns the data; or the data has no owner; or nobody is signed in and `otherAccountSeen` (below) is not set; or a build without a backend. Online or offline makes no difference | All except the mismatch screen | Runs |
| `switching` | From the tap that signs in until the new answer is read | No change: sign-in is on top. Links and reminder taps open nothing | Waits |
| `rechecking` | While the gate reads again after a report of another user (section 3) | The same plain cover as `checking`, **at once**, over everything, open modals too; "Loading…" after 1 s. Not over an open Need help or self-harm sheet (section 4). Links and reminder taps open nothing | Waits |
| `otherAccount` | Another user is signed in, or `otherAccountSeen` is set and the owner is not signed in | `account-mismatch`, `sign-in`, `need-help` only | Refused |
| `unreadable` | The database or secure storage failed, or gave no answer in 10 s, and no earlier answer may be kept (section 3) | `AccountUnreadableView` (Try again, Need help?) | Waits |

- **`delete-account` is not on the allowed list** (a change from the row, which left it optional). Its reminder opens only over a tab (`canOpenPendingReminder`), so it can never open over the mismatch screen, and boundRpc refuses its calls for the other user anyway. It waits and opens once the owner is back. Its own email sign-in must use the new sign-in order (section 5).
- **`otherAccountSeen`** is a new `sync_state` key, value `1`, never a user id. **It is set whenever the gate finds another user**, from any of three sources: the stored session (`accountState()`, section 3), the user id in auth's `onChange`, and `bindAccount` answering `otherAccount`. Only `bindAccount` answering `bound` removes it; every wipe removes it with the database. Without it there is a second way in: B taps "Sign in with the earlier account" (which signs B out), goes back, and Home shows A's data on a phone that is "only signed out". The same happens when B's session is revoked, also when the app closed after B's sign-in and before `bindAccount` ran. If writing the mark fails, the answer is still `otherAccount`, and the next read writes it again. **Trade-off:** after B has signed in once, A must sign in online before the data shows again. A phone where nobody else signed in keeps working signed out and offline, as decided.

**2. `Stack.Protected` fits.** Checked on 22 Dec with a throwaway test of expo-router 58.0.34 (removed again; a small layout, not the app's):

- Closing the guard removes every guarded screen from the stack, open modals too, and shows the redirect. History under it is gone. `need-help` stays mounted when it is on top.
- A link to a guarded route never renders that route, on a cold start too.
- With the Stack not mounted during `checking`, the first link is kept and opens once the gate is `open`.
- A route that is not listed inside a `Stack.Protected` is **not guarded**. That is why the route test below is needed.
- A link while the mismatch screen is on top is redirected to a **second** mismatch screen. `dangerouslySingular` does not stop it. So links are dropped before the router: `app/+native-intent.ts`, `redirectSystemPath` returns `null` for a link that is not `initial` while the state is not `open`, except `/need-help`. Read in the expo-router source, not run.

Two groups, both with an explicit `redirectTo`:

```tsx
<Stack.Protected guard={state !== 'otherAccount'} redirectTo="/account-mismatch">{/* every gated route */}</Stack.Protected>
<Stack.Protected guard={state === 'otherAccount'} redirectTo="/">{/* account-mismatch */}</Stack.Protected>
{/* need-help and sign-in: outside both */}
```

**Only a phone can show:** that iOS keeps Need help on screen when the modal under it is removed (check-in → Need help → mismatch), and that no frame of the old screen shows. If iOS closes Need help, use the hold of section 4 for that route as well and close it with `router.replace('/')`.

**3. How the answer is read and kept current**

- `AppSync.accountState(): Promise<{ state: 'open' | 'otherAccount'; isSignedIn: boolean }>`, no server call. It writes one thing, the mark `otherAccountSeen`, when the database has an owner and the stored user is someone else. A database with no owner never sets it, or the first sign-in on a new phone would. It reads the owner, `otherAccountSeen`, and the user id of the **stored** session (new `AuthService.storedUserId()`, read from the session storage without a refresh). Don't use `auth.current()` here: with an expired token `getSession()` calls the server, which would hold the cover offline, and its failure reads as "signed out", which would open A's data to B offline. `isSignedIn` (a stored session exists) picks the mismatch screen's texts.
- **At app start, `storedUserId()` is read before Supabase touches the session.** Creating the Supabase client starts a refresh, which removes a revoked session from the phone (tested by Gunduz). Read later, B's session could already be gone and A's data would open. **The order lives inside `appBackend()`,** because `_layout.tsx`, `SyncProvider` and `snapServices` can all create the client before the gate runs: the session storage given to Supabase waits for this read before its first get, set or remove. If the read fails, Supabase's storage calls fail too and change nothing, until a read has succeeded. So it doesn't matter who creates the client first. While this first read fails, `getSession()` throws; callers such as `isSignedIn()` must not treat that as "signed out". The gate keeps the id in memory and passes it to the first `accountState()`. A failed read of it is `unreadable`, never "signed out".
- After a sign-in the gate calls `accountBinding()` first (it adopts data without an owner), then `accountState()`.
- Read again in two ways:
  - **Nothing points to another user** (return to the foreground, auth reports no user, `resetAppServices()`): the last answer stays during the read, and a failed read keeps it, so A sees no flash.
  - **Something does** (auth's `onChange` reports a user who is not the one in the last answer, or sync reports `onAccountMismatch`): the state is `rechecking` during the read: the cover hides A's screen at once and work waits. A never sees it in normal use, because only a report of another user starts it. The gate calls `cutOff()` here too (section 5). It also calls it whenever an answer is `otherAccount`, however the read began. Whenever the state becomes `open` after the door was closed, the gate calls `sync.resume()` and asks for one pass. During `switchAccount` `onChange` only notes the user and starts no read: a read of its own could open the gate before `accountBinding()` has run. If the noted user is not the one in the final answer, the gate reads again afterwards. **The `onChange` listener returns nothing** and starts its work separately: Supabase waits for its listeners before `verifyOtp` returns, so a returned promise that waits for the gate would block the sign-in. **If this read fails or takes 10 s, the state is `unreadable`; the last answer is not kept.** It stays so until a read succeeds: a later return to the foreground can't bring the old answer back.
- Going to `otherAccount` raises `servicesGeneration`: the providers above the Stack remount and drop A's data from memory. The six store openers wait for `open`, so the providers stay `loading`: no score write, no Health read, and `ReminderSync` changes nothing.
- `unreadable` at start is drawn in place of the Stack. After a sign-in or a failed re-read it is a cover over it (a `Modal` in this design; see As built), hidden while app lock is locked. Need help opens inside the view, as on the lock screen. Try again reads again; a failed open is already not kept.
- **The 10 s limit** counts from app start, and again from each Try again. It only changes what is shown; it cancels nothing. An answer that comes later still counts and opens the app by itself (a slow start can be a wipe being finished, or the deletion check, which may wait 5 s for the server). While an open is still running, Try again waits for that one and doesn't start a second.
- **Android Back** on `unreadable` leaves the app (the `Modal` needs this in `onRequestClose`). With Need help open inside it, Back returns to the view.

**4. Need help and the self-harm sheet**

- `need-help` is a route outside the guards: the check-in under it goes, it stays. Its close becomes "back if possible, else `replace('/')`", which leads to the mismatch screen with no check-in in between.
- The self-harm sheet (`AutoHelpSheet`) is drawn inside `snap` and onboarding's first screen, so removing them would remove it. While it is open it takes a hold (`gate.holdScreens()`): personal work is refused at once, but the routes and the remount wait. On close, release first; if a mismatch is waiting, leave the sheet drawn until the screen goes, so the log never shows. The text can't be saved: work is already refused, and the remount drops it.
- **During `rechecking`** the cover waits while `/need-help` is on top or the self-harm sheet holds the screens. It comes when they close, if the read hasn't ended.
- App lock's Need help is above everything and doesn't change.
- **Inside `unreadable`** it works without the database: `createNeedHelpServices()` uses the phone's region and the saved country in secure storage, read once at app start. If only the database fails, the saved country is still used. If secure storage fails too, the phone's region is used and nothing waits. Draw `NeedHelpScreen` itself, as `LockScreen` does, not the route.
- **On the mismatch screen** the link pushes `/need-help`. The mismatch screen stays mounted under it, so closing returns to the same step.

**5. Running work before a sign-in completes.** New `apps/mobile/src/accountGate.ts` holds the state and one queue:

- `gate.run(work)`: `open` → runs and is counted; `checking`, `switching`, `rechecking`, `unreadable` → waits; `otherAccount` → rejects. `gate.settled()` resolves when nothing counted is running.
- **Database:** `openPersonalDatabase()` wraps `openAppDatabase()`; each `run`, `execute`, `getAll`, `getFirst` and each whole `transaction` goes through `gate.run`. Statements inside a transaction use the inner handle and don't queue again, or they would wait for themselves. **`createAppSync` builds two full sets of repositories.** Gated: the ones screens use, and `recordEvent` as one `gate.run`, so everything inside it uses the plain handle. Plain: everything a pass touches, because a pass must never wait for the gate that waits for it. That is all of `localSyncTables({...})`, `settleOnboardingCopies`, the pass's outbox and `sync_state`, `recordParked`, and `hasHealthConsent` and `allowsProductEvents` when a pass asks (`onboardingServices.ts`). Binding, erase and wipe are plain too, and so is every read of the export inside its own `gate.run`. The other personal uses of `openAppDatabase()` (`openConsents`, `lastAppOpenDay`, the store openers) move to the gated one.
- **Health:** each read of `createFlooredHealthAdapter` goes through `gate.run`. It must wait or reject, **not** answer "no data": that would score A's day without Health and send it later. Today `healthImportFloor()` still answers `canReadHealth: true` under a mismatch.
- **Export:** `buildDocument` and `writeFile` are one `gate.run`. Check the cut-off (below) right before the file is written and the gate right before `share`; not `open` → delete the file, `failed`. `exportSources()` throws on `otherAccount` instead of exporting the phone's data as today.
- **Reminders:** left as scheduled. `ReminderTapRouter` keeps a tap during `checking`, `switching` and `rechecking`, and drops it on `otherAccount`.

`gate.switchAccount(signIn)` wraps **all three** ways a session starts: `services.signIn`, `services.emailSignIn.verifyCode`, and the `verifyCode` of `app/delete-account.tsx`, which calls auth directly today. The order matters:

1. State `switching`. New personal work waits from here.
2. `sync.pause()`: no new pass starts; wait for `scheduler.settled()` and `directPasses`. A pass uses only the plain set (above). On a gated repository it would wait for the gate while the gate waits for the pass: every sign-in during a pull would take the full 5 s and cut the pass off for no reason.
3. `gate.settled()`: saves, Health reads and an export's file finish.
4. Steps 2 and 3 share a limit of 5 s. Then, always, `gate.cutOff()`: work that still runs may only finish writing to A's own database. No file, no share, no server call (rules below).
5. Only now `auth.verifyEmailCode` or `auth.signInWithProvider`.
6. **After every result, read `storedUserId()` again; the result alone is not trusted.** Supabase can store B's session and still throw, which `authService` reports as `failed` (tested). If the stored user is not the one from step 1, do step 7; the promise then answers `signedIn` or `otherAccount`, not `failed`. If nobody is stored now, the answer is never `signedIn`: keep the cancelled or failed result (a reported `signedIn` becomes `failed`), and read the state again. If this read fails: `unreadable`.
   Cancelled, wrong code or failed, **and the stored user is unchanged**: back to the state before. Work that was cut off stays cut off. If that state is `open`: server calls open again, `sync.resume()` (it asks for one pass), waiting work runs. If it is still `checking` (the sign-in began during the first read): server calls open again, but sync stays paused and work waits until the answer is `open`; the gate remembers that it must resume (Gunduz, 22 Dec). In `otherAccount`, `rechecking` or `unreadable`, server calls stay closed and sync stays paused.
7. Signed in: `accountBinding()`, `accountState()`.
   - `open`: server calls open again, waiting work runs, `sync.resume()` (the `signedIn` request made meanwhile runs now), then the promise resolves and `onSignedIn` runs.
   - `otherAccount`: waiting work is rejected, server calls stay closed, sync stays paused, routes close. The sign-in resolves with a new result `otherAccount`, so `SaveStep` does **not** call `complete()`; `/sign-in` runs its normal close.
   - A failed read: `unreadable`; the promise waits for Try again.

**The cut-off (Dr. Fatima, 22 Dec; the token gap is RF-128, fixed in PR 1).** Read in the code on 22 Dec: today's code does **not** guarantee it. `boundRpc` checks the user, but supabase-js reads the token again just before it sends (`fetchWithAuth`), so a session that changes in between sends A's changes with B's token. `boundInvoke` has the same gap for `delete-account`, and the export's and AI reading's edge calls have no owner check. Three rules close it:

- **One closed door for server calls.** A wrapper around the innermost `fetch`: the `fetch` option of `createBackendClient`, and the same one for the edge function callers.
  - **The state decides.** Closed in `otherAccount`, `rechecking` and `unreadable`, and in `switching` from `cutOff()` on. An app start with B signed in never calls `cutOff()`, so the door can't depend on that alone. Open in `checking` (nothing personal has started, and `boundRpc` checks the user) and in steps 1 to 3, so running work can finish. Whenever the state becomes `open` after the door was closed, the gate calls `sync.resume()` and asks for one pass.
    Known and accepted: if a `quota` call meets the door during `rechecking`, Snap or say can briefly show its signed-out state; trying again fixes it.
  - **Let through:** paths that start with `/auth/v1/` (the sign-in itself) and exactly `/functions/v1/account-deletion-status` (a receipt, no session). Compare the path, never "contains".
  - **A new call at a closed door is answered 401, code `account_mismatch`, and never sent,** the same answer as `boundRpc`. Sync already treats 401 as not retryable, so the pass ends at once. Thrown as a network error, it would be tried 4 times.
  - **A call already in flight is aborted** and fails like a lost connection, because the server may have handled it. Its retry then meets the 401.
  - Join the caller's abort signal and the door's by hand, as `requestTimeout.ts` does. `AbortSignal.any` has not been checked in React Native.
- **The checked token is the sent token.** `boundRpc` and `boundInvoke` read the session once (user id and access token together), compare the user with the owner, and send that same token (`setHeader('Authorization', …)`: supabase-js keeps a header that is already set). The export's server copy goes through `boundInvoke` too. **AI reading (`quota`, `ai-extract`) gets its own bound caller,** because `boundInvoke` takes no abort signal (Cancel would stop working) and answers in another shape. It keeps the platform-auth shape, passes the signal on, and answers `signedOut` when the user is not the owner. It reads the owner from the **current** database on each call, since `appClient` in `snapServices.ts` outlives a wipe, and calls `accountBinding()` first, as the export does, or a signed-in user on a database without an owner would be refused. So no call can carry A's data under B's session, with or without the limit.
- **`gate.run` hands its work a cut-off signal.** Health reads and the export reject when it is set, even if the work itself finished.

| Work still running after 5 s | What it can still do | Why nothing else |
|---|---|---|
| Export | Finish reading A's database | `folder.create()` to `file.write()` has no `await`, so a check just before it can't be overtaken. `buildDocument` rejects, so no file and no share. A file written just before the cut-off is deleted by the check before `share` |
| Health import | The phone finishes the read (it can't be cancelled); the result is dropped | The read rejects, so it never becomes "no data". Saving it is a new database call, which waits and is refused on `otherAccount` |
| Sync pass | Write rows it already received to A's database | Its next call is refused at the door (401) and the pass ends without a retry. While paused, its retry timer starts nothing. Unsent changes stay in A's outbox |
| A save | Finish the statement or transaction that has begun | The next statement goes through `gate.run` and waits |

A write lands in A's database because a sign-in never changes the open database. All statements share one queue, so the answer in step 7 is read after writes already queued. **One limit:** a request that left the phone before the cut-off can still be completed by the server. It carries A's token, so it only reaches A's account.

**Sending again after the cut-off** (checked by Gunduz). Sync is safe: ids stay the same, a repeated insert is ignored and an update writes the same row. The health erase is safe too since RF-129: every try sends the same request id, and the server runs an id once ([F15 plan, 5.3](f15-privacy-and-account-plan.md)). One call outside the outbox can still run twice: **an AI read may count twice against the quota.** A lost connection can already cause that today. Accepted.

A second call to `switchAccount` while one runs gets the first one's result: steps 2 and 3 can take up to 5 s. The Apple and Google buttons and the email form get a visible busy state in PR 2 (Dr. Fatima, 22 Dec; look and rules: [other-screens, "While someone signs in"](../design/other-screens.md#3-this-phone-has-information-from-another-account-mismatch)). The email form ignores a second tap today but shows nothing. While sync is paused, `syncNow()` answers `notAllowed` at once, or the mismatch screen's delete would wait for it.

`pause`/`resume` are new on the scheduler. `stop()` can't be used: it is final and also ends the auth listener.

**6. The mismatch screen and RF-125**

- It shows and leaves only by the state. Nothing navigates to it. When the answer is `open` again the second guard removes it and shows `/`.
- Remove from `app/_layout.tsx`: `tabPaths`, `hasSeenMismatch`, `showAccountMismatch` and the recheck on tabs. `onAccountMismatch` stays and now asks the gate to read again. Keep RF-125's 11 tests; the case "a reminder tap over the mismatch screen" changes: it must now stay there.
- `account-mismatch.tsx`: `onWiped` keeps the notice and `resetAppServices()` and loses its navigation. `signInEarlier` stays as it is, but the screen keeps the texts it was showing from that tap on: signing B out makes the gate read again and `isSignedIn` turns false before `/sign-in` opens. A mismatch screen opened later starts with the signed-out texts.

**7. Work.** About **6.5 days** for Sulaman (5 before Gunduz's review of 22 Dec, which adds 1.5 to PR 1: two sets of repositories 0.5, the AI caller 0.5, the start order, the door by state and the read after every sign-in result 0.5), plus 1 day for Malik with a phone. Two PRs; **no build leaves the team between them**:

- **PR 1, state and work (4 days). One PR, two commits:** first RF-128 (the checked token is the sent token, the two bound callers, test 4c), then the gate and the door. Not two PRs: they change the same files, most of it is written already, and no build leaves the team before PR 2.
  Files: `platform-storage` (`accountBinding.ts`), `platform-auth` (`authService.ts`: `storedUserId` and the session read with its token; `createBackendClient.ts`; `edgeFunctionCaller.ts`), `sync/syncScheduler.ts`, `sync/appSync.ts`, new `accountGate.ts`, `onboardingServices.ts`, `aiConsentServices.ts`, `snapServices.ts`, `healthImportFloor.ts` or its seam, `exportFlow.ts`, `exportServices.ts`, `SignInStep.tsx`, `SaveStep.tsx`, `EmailSignInForm.tsx`, `app/delete-account.tsx`. All three sign-in components must know the new result `otherAccount`: today the email form shows any unknown result as "failed", and `SignInStep` treats it as signed in. The `rechecking` state and its waiting work are here too. The RF-125 navigation stays until PR 2.
- **PR 2, screens (2.5 days).** New `routeGate.ts` (the list of gated and allowed routes, which the layout draws from), `app/_layout.tsx`, `app/+native-intent.ts`, `app/account-mismatch.tsx`, `app/need-help.tsx`, `useAutoHelpSheet.ts`, `ReminderTapRouter.tsx`, new `AccountUnreadableView`, the cover for `checking` and `rechecking` (one component, a `Modal` over the Stack for `rechecking`), the texts below, and the busy state: `SignInStep.tsx`, `SaveStep.tsx` and `EmailSignInForm.tsx` ("Send code", "Send a new code" and checking the code). The form tells its parent when it is busy, so Back and Android Back are ignored too, also on the email sign-in of `DeleteAccountScreen.tsx`, which uses the same form.

**Tests** (real root layout, as in `otherAccountHome.test.tsx`, unless noted):

1. Route list: reads the files in `src/app` and fails when a route is in neither list. `(tabs)` and `onboarding` cover their children; `debug/*` is gated.
2. For every gated route, opened by link, cold and warm, with B signed in: none of A's answers is rendered, and one mismatch screen is in the stack.
3. A reminder tap on `otherAccount` changes nothing on screen, and the answers, scores and outbox in A's database are the same after taps, a midnight change and a return to the foreground.
4. A save, a Health read, an export and a sync pass, each held half way when B signs in. Repeat for each of the three sign-in ways:
   - **4a. It finishes within 5 s:** auth is not called before it has finished; nothing is written after that.
   - **4a, sync:** a pull that writes check-ins is held inside its write when the sign-in starts, then let go. Auth is called right after the pass ends, well before 5 s, and the rows are in A's database. Repeat with a pass that settles the tobacco and profile copies, and one that asks for the health consent and records a parked event.
   - **4b. It is still held after 5 s:** auth is called; then the work is let go. Only A's database may change, and only with A's own data. No export file is left, `share` is not called, and no request leaves except to `/auth/v1/`. The held Health read rejects and no score is stored from it. Also with a cancelled sign-in: sync runs again and the Health read is made again, never scored as "no data".
   - **4c. Token:** the session changes from A to B between the check and the send. The request carries A's token or isn't sent, never B's. One table-driven test over **every** call, not one example:
     - through `boundRpc`: `sync_push` with a consent "yes", a consent "no" (health, AI reading), `user_settings`, an event and a health row; `sync_pull`; `erase_my_health_data`; `health_erase_status`; `register_account_deletion`; `cancel_account_deletion`;
     - through `boundInvoke`: `delete-account`, `export-data`;
     - through the AI caller: `quota`, `ai-extract`. Also: Cancel aborts the request; after a wipe the new database's owner is used; signed in with no owner yet, the read binds first and is sent;
     - added by the PR that builds them: `health_consent_floors` (F10 PR H) and every Family call (F10 PR 5).
     - A second test reads the source and fails when the client's own `rpc` or an edge caller is used without `boundRpc`, `boundInvoke` or the AI caller, so a new call can't skip the check. Only `account-deletion-status` is allowed.
   - **4d. Door:** closed in `otherAccount` after an app start with B signed in (no `cutOff()` ran), in `rechecking` and in `unreadable`; open in steps 1 to 3. A sync call at the closed door is tried once, not 4 times. `/auth/v1/token` and `/functions/v1/account-deletion-status` pass; `/functions/v1/account-deletion-status-x` and a query that contains `/auth/v1/` don't. A pass gets the 401 during `rechecking` and the answer is `open`: one new pass sends the changes.
5. A cancelled sign-in and a wrong code: waiting saves are stored, sync runs again.
   - **The sign-in lies:** auth stores B's session and then throws, or answers `failed` or `cancelled`. The state is `otherAccount`, never A's Home. The same with A's session: `open`, and the result is `signedIn`. The read after it fails: `unreadable`.
   - **Nobody is stored:** a wrong code while A's revoked session is removed. The result is `failed` and `complete()` is not called. The same when `signedIn` is reported and nobody is stored.
   - **`onChange` during a sign-in:** the listener is called before `verifyOtp` returns and the sign-in doesn't wait for it. No save goes through before `accountBinding()` has answered.
6. Export on `otherAccount`: no file, no share; a file already written is deleted.
7. B signs out from the mismatch screen (the texts don't change before sign-in opens) and goes back; B's token is expired and the phone is offline: both stay closed.
   - B signs in, the app closes before `bindAccount`, B's session is revoked. On the next start the mark is set and A's data stays closed; on the start after that, with no session left, it still does. **Start order:** with an expired, revoked session of B, create the client first, from each of `_layout.tsx`, `SyncProvider` and `snapServices`. Supabase's storage is not touched before the stored user is read. If that read fails, nothing is removed and a good retry still finds B.
8. A signed out, and A offline with an expired token, on a phone nobody else used: Home opens, and no server call is waited for.
9. Database or secure storage fails, or never answers: Try again and Need help? work, no personal screen; after a good retry the first link opens. Need help? opens with the database failing (saved country) and with secure storage failing (phone's region). An answer after 11 s opens the app without a tap.
   - With A's data open: auth reports B, or sync reports a mismatch, and the read fails or never answers: `unreadable`, no save goes through, and a return to the foreground doesn't bring Home back. A failed read on a normal return to the foreground keeps Home.
   - **Cover:** with A's Home open, and again with a log open in a modal, hold the read after a report of B. The cover is there in the next render, before any timer, and none of A's answers can be seen or read by a screen reader; "Loading…" after 1 s; `unreadable` after 10 s. If the answer is `open`, the same screen comes back with its text. With Need help or the self-harm sheet open, it stays, and the cover comes when it closes. A normal return to the foreground shows no cover. (The state is tested in PR 1, the screen in PR 2.)
10. Need help over the check-in, and the self-harm sheet over a log: both stay when the mismatch is found; closing shows the mismatch screen, never the check-in; the text is not stored.
11. A signs back in: the mismatch screen is gone, Home shows A's data, sync runs.
12. First sign-in in onboarding still adopts the data, and `complete()` runs once. `otherAccountSeen` is not set, before or after.

<a id="rf-126-as-built"></a>
**As built: where part 2 differs from the design above (Sulaman, 22 Dec; for Hirao's review)**

- **The guards follow the last answer, not `state !== 'otherAccount'`** (`accountGateView.ts`). With the mismatch screen open, a new read would otherwise open the personal routes under the cover until its answer comes.
- **Before the first answer the providers aren't mounted either,** not only the Stack. A failed first read shows `unreadable` in place of onboarding's storage-error screen, and one Try again is enough. A return to the foreground reads again too.
- **The remount key is raised by the mismatch alone** (`mismatchCount`), not by `servicesGeneration`, which would restart app lock as well.
- **Need help the route takes the same hold as the self-harm sheet,** so it isn't remounted or closed when the screen under it goes. A hold counts only while its own screen is on top: a check-in opened above Need help is covered. Closing it goes to `/` when the account changed meanwhile, else back.
- **Need help inside `unreadable` or the checking cover stays open** when a late answer comes; the app opens when it is closed.
- **A read that never returns.** Try again starts a new read once the old one has run out of its 10 s, and a late answer of the old one is ignored. `storedUserId()` before and after a sign-in has the same limit. So a sign-in goes on after Try again. **What stays:** all reads share one open database, so if the database itself never answers, each Try again ends on `unreadable` again, with Need help working, and the app must be closed and opened. Reopening the database under a running statement was not tried.
- **The covers are not a `Modal` on iOS** (`WindowCover`, for the account gate and app lock, RF-133). iOS doesn't open a second modal from the root while a check-in or a dialog is open, so the `Modal` never appeared there. It is a view on the window (`FullWindowOverlay`, react-native-screens); Android keeps the `Modal`, which also answers Back. The content under the account cover has opacity 0 as well. **On iOS nothing opened from inside a cover may use a `Modal`, a share sheet or another system sheet: it opens under the cover.** So Need help inside a cover opens Messages by link instead of the share sheet (need-help.md 3 item 5); links to other apps are fine.
- **Open screens close before the remount.** When the answer is `otherAccount`, the screens above the first one are dismissed under the cover, and 0.7 s later (`closeScreensMs`) the guards change and the providers remount. Remounting the Stack with two modals open leaves the lower one on screen in iOS, empty and black (react-native-screens 4.30.1, `prepareForRecycle`). With nothing open there is no wait. "Nothing open" counts routes only: a dialog over a tab is one modal, and the remount closes it (seen on the iPhone 17 simulator, 22 Dec: no black screen). A second report meanwhile waits only for what is left. The database already refuses every read and write in that time, unless the owner is back.
- **A wipe takes the same way (RF-137).** Sign-out, a deleted account (here or on another phone) and the mismatch delete call `requestAppRestart()`; the root layout closes the open screens under the cover, waits, goes to `/` and only then calls `resetAppServices()`. Nothing else may call that. Need help and the self-harm sheet stay open until the person closes them.
- **Links and reminder taps from a confirmed wipe until the app has reset** (`screenLinks.ts`, RF-140): dropped and forgotten. **The start:** when the person confirms a deletion, a sign-out or the mismatch delete, or taps "Keep my account" (`useBlockLinks`), because a screen opened while the server answers or the last pass runs would stay on top of the result. If it stops without a wipe (offline, failed, cancelled, sign-in needed, unsent changes, the screen closed), links work again. A wipe without a confirm step (a deletion found on return to the app) starts it before its first step (`localData.onStart`). **After the wipe began** it stays, because the gate still says `open` and the screens in memory still show the deleted person's information. Need help opens as usual. After a failed wipe this lasts until a later try works or the app restarts. A later try works in the same run, also once the database is closed (RF-139). **While the open screens close:** Need help opens after the wait, any other link is dropped.
- **The export share sheet (RF-138; run on the simulator four times on 24 Dec).** When the answer is `otherAccount`, the export file is deleted first ("Save to Files" and "Copy" then give nothing: simulator, 22 Dec) and then the sheet is closed, with anything opened from it. A wipe and a health erase that changed this phone, its own or one learned from the server (RF-178), do the same, and so does the server's confirmation of this phone's own erase, if the export can hold a server copy (RF-181). None of them waits for the sheet. On iPhone the sheet comes from a small local module, `apps/mobile/modules/export-share-sheet` (`share`, `dismiss`, `endAbandoned`), because `expo-sharing` can't close its sheet and shows a picture of the file's text; ours shows "To-the-100" and a plain icon. A build without the module can't export: it never falls back to `expo-sharing`. `expo prebuild` finds the module by itself; it needs a new native build. iOS shows the sheet a moment after it is asked for (about 0.4 s on the simulator), so a close in that moment waits for the sheet and then closes it: "no sheet on screen" counts as closed only after the sheet has been there. The waiting is limited to 5 seconds, and a sheet that opens later is closed when it opens. A sheet that never opens ends the export as failed after 10 seconds. The export ends, and its file is deleted, only when the sheet is gone: iOS can report the end when "Save to Files" is cancelled while the sheet stays open. If the navigation library takes an open sheet away (a Need help link) and iOS doesn't report it, the export ends as a normal close after half a second with nothing of the sheet on screen; never while the sheet or a screen from it is open. If iOS has asked for the file, or the closed sheet still names its old screen, it waits until 10 seconds have passed with nothing of the sheet on screen and the app in front; time in another app doesn't count, because that app may be reading the file. **Passed on the simulator on 24 Dec (iOS 26.4).** Nothing reaches the clipboard without a tap on "Copy". iOS asks for the file itself (`CopyToPasteboard`) before the sheet shows (47 of 47 exports), and the app can't tell that from a real choice. So without a report the 10-second rule, or a new tap on Export, ends the export. The half-second rule applies only if iOS did not ask; that didn't happen in the run, and we leave the rule as it is. Known and accepted risk (Dr. Fatima, 24 Dec): an app that still needs the file after those 10 seconds, without showing anything, loses that one share. The person can export again. A new tap on Export can end it sooner, with the same risk. During `rechecking` and `unreadable` the sheet stays open: our cover lies over it and takes the taps (simulator, 24 Dec). Android keeps `expo-sharing`, and its sheet stays open (RF-166).
- **Need help before the first answer (RF-135).** The checking cover has the link too, from 1 second on. A Need help link that comes before the app's screens are mounted opens Need help inside the cover at once (`startNeedHelp.ts`, asked from `+native-intent.ts`); a link that started the app then goes on as `/`, so it doesn't open twice. The app starts when Need help is closed.
- **A Need help link while the cover is up** opens without the slide, which would show the screen under it. The mismatch screen comes without a slide too.
- **`/sign-in` replaces itself with `/`** when the answer is `otherAccount`, instead of going back.

**New texts (final English by Halimat, 22 Dec; answered by Dr. Fatima, 22 Dec; next: Seima translates)**

| Key | English (Halimat, 22 Dec 2026) | Where | Sign-off |
|---|---|---|---|
| `account.unreadable.title` | To-the-100 can't open right now | `unreadable` | Signed (Dr. Fatima, 22 Dec) |
| `account.unreadable.body` | The app couldn't read what is saved on this phone. Try again, or close the app and open it again. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | `unreadable` | Signed (Dr. Fatima, 22 Dec) |
| `account.mismatch.titleSignedOut` | Sign in to see the information on this phone | Mismatch ask, nobody signed in now | Signed (Dr. Fatima, 22 Dec) |
| `account.mismatch.bodySignedOut` | It belongs to the earlier account, the one used here before another account signed in. Sign in with the earlier account to see it, or delete it from this phone. | Mismatch ask, nobody signed in now | Signed (Dr. Fatima, 22 Dec) |
| `account.mismatch.deleteBodySignedOut` | This deletes everything To-the-100 has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then the app starts again from the welcome screen. | Confirm delete, nobody signed in now | Approved (Dr. Fatima, 22 Dec); **LEGAL** until counsel |
| `help.link` (existing) | Need help? | `unreadable` and, after 1 second, the checking cover: fixed at the bottom (RF-135). Mismatch: directly under the title, except while checking and working. Layout and states: [other-screens, section 3](../design/other-screens.md#3-this-phone-has-information-from-another-account-mismatch) | Not needed |

Reused: `common.tryAgain`, `common.loading`, `help.link`, `app.name`. The `unreadable` texts don't say "your information", because a stranger may be holding the phone. Layout, screen reader and test IDs: [other-screens, section 3](../design/other-screens.md#3-this-phone-has-information-from-another-account-mismatch).

**Decided (Halimat, 22 Dec):** five new texts (table above), and a "Need help?" link on the mismatch screen. It is needed: without it B could reach Need help only from app lock or a link.

**Answered (Dr. Fatima, 22 Dec):** `otherAccountSeen` is approved. Four texts are signed; `account.mismatch.deleteBodySignedOut` is approved but stays LEGAL until counsel. The Apple and Google buttons get a busy state, in PR 2. Nothing is left to confirm here except counsel's answer.

### 5.3.4 Weekly review data decisions (H1-H8) and the check-in done time (30 Nov 2026, Hirao)

Answers to Halimat's H1-H8 in [weekly review 1.0](../design/weekly-review.md#open-questions), plus the done-time issue from PR #57. Every scoring rule below goes into `core-scoring` and the versioned config (`scoringConfigV1`), not into the review screens or the score input builder in the app; the app maps its rows and calls the helpers.

**1 (H1). `call_share`: three answers (0, 0.5, 1). A skipped follow-up stays `null` in storage and scores as 0.5.**
- Reason: the stepper answer is the part that matters (how many days with real contact). Treating a skipped follow-up as "all in person" (0) overcounts by up to half; leaving the week unmeasured throws away an answer the user did give. 0.5 is the middle: the error is at most a quarter of `social_days`.
- Storage never gets the default: `null` means "not answered" (rule 9 of the review). The 0.5 lives in config as `familyFriends.callShareWhenUnanswered`, next to `familyFriends.callWeight: 0.5` (calls count as half a day).
- Trade-off: a user who only calls is scored slightly high until they answer the follow-up once.
- Changes (Sulaman, about 0.5 day): `core-scoring` gets `familyFriendsFromWeeks(weeks, config)` that turns the last 4 `{ socialDays, callShare }` weeks into `familyFriends.weeksAnswered` and `socialDaysAvg` (effective days = `socialDays × (1 − callWeight × (callShare ?? callShareWhenUnanswered))`); spec tests for null, 0, 0.5 and 1; the scoring spec 6.7 and the config table in scoring spec section 11 get the two values. No migration (`numeric(3,2)` 0-1 already fits).

**2 (H2). Yes: the onboarding strength answer counts as one answered week.** It is stored as a `weekly_answers` row with only `strength_days` set (0, 1 or 2 for "2+"; nothing for "Not sure"), for the week of the last review day **before** the onboarding day.
- Reason: the question is the same question about a normal week, and `firstScore.ts` already passes it as `weeksAnswered: 1`. Counting it means the first review (day 3 to 9) measures strength days, instead of the user waiting two more weeks for an area they already answered. Storing it as a real weekly row means it syncs, survives sign-out, and ages out of the 4-week window by itself: no special case in the input builder.
- Why the week before: the first review writes the review week's row. If the onboarding answer sat in that row, the review answer would replace it and the user would still have one week.
- Trade-off: a habit answer ("a normal week") counts like a "this week" answer for at most 4 weeks.
- Changes (Sulaman, about 0.5 day): `feature-onboarding` writes the row when onboarding completes (with health consent only, as for every answer). The mapping 0 · 1 · 2+ → 0, 1, 2 moves from `firstScore.ts` into `core-scoring` (5.3.1, decision 4). Written for everyone who answers, also with recorded strength (Dr. Fatima, 27 Dec 2026, [ruling 6.3](../compliance/rulings-2026-12-27-active-minutes.md#63-the-weekly-strength-question-accepted)).

**3 (H3). Strength days per week follow one rule, per review week, worked out in `core-scoring`:**
1. The weekly answer, if not null. **The answer wins** over logged sessions and over workouts.
2. Otherwise, the number of distinct local days in that week with at least 10 minutes of recorded strength, added together (27 Dec 2026; `strengthDaysFromWorkouts` returns the days themselves), **or** a strength session logged by voice or chip (`activities`). A day with both counts once.
3. Otherwise `null` (not answered), never 0. `fitness.weeksAnswered` counts the last 4 weeks that have them (ended less than 28 days ago).
- **Changed 27 Dec 2026 (Kataoka, Dr. Fatima, [ruling 6.3](../compliance/rulings-2026-12-27-active-minutes.md#63-the-weekly-strength-question-accepted)): everyone is asked every week.** The recorded days are shown as information, never filled in. The "automatic" user, the hidden question, the automatic 0 and the 28 days are gone, also from the config.
- Reason: the user's own answer is the most deliberate source, and recorded days fill a skipped question. A watch doesn't see push-ups at home, so "nothing recorded" isn't "nothing done".
- Trade-off: someone who skips the question in weeks without strength can look better than they are. That is already so for everyone without a watch.
- Open: recorded weeks aren't saved, so on Android the fourth week back drops out from day 3 after the review day (scoring spec 6.4). The place for them is built (phone table `recorded_strength_days`, migration 29: the day and yes or no, kept 49 days, never sent; [ruling of 2 Jan 2027, 2](../compliance/rulings-2027-01-02-workouts-in-the-score.md)). A day gets a new row only in a review week that may count: no day before the week that ends on the first weekly review day, and no week whose review day fell between a "no" to health information and the new "yes" (step 3 ruling of 2 Jan 2027, section 5, `rulings-2027-01-02-step3.md`). A day that has a row keeps it until its end date and is still corrected while it can be read, because another review day can put it in another week. While a phone misses a "yes" given on another phone, it saves no new rows for those days, so an old week can become "not answered". If it misses a "no", it can save and count a week that should stay out, until it syncs. Nothing saves a day yet.
- Changes (Sulaman, about 1 day): `core-scoring` helper `fitnessFromWeeks(weeks, config)` taking the answer and the recorded or logged days per week; spec tests for each of the three steps; scoring spec 6.4 text.

**4 (H4). Typed weight goes in `periodic_answers` with `answer_type 'weight'`, not in `health_daily`.**
- Reason: `health_daily` stays a pure copy of what Apple Health or Health Connect reported, one row per day, which the import can overwrite and rebuild at any time. A `weight_source` column would make the import column-aware ("do not overwrite a typed weight") and still allow only one weight per day. Typed weight is a user answer with a date, exactly like typed waist, which already lives in `periodic_answers`.
- Scoring: the latest weight from either table by date wins; on the same day the typed weight wins (the user's explicit answer).
- Trade-off: the weight input builder reads two tables. That is one query each.
- **As built (27 Dec 2026), the weight from the health app.** Dr. Fatima's conditions: [rulings, section 5](../compliance/rulings-2026-12-27.md).
  - One weight, no history (one exception: next to a weight with a wrong date, below). A newer one replaces it: the older day's row stays live with `weight_kg` null. That happens only once the past days' scores are saved (or the newer weight is 7 or more days old); until then both stay, or up to 7 past days would lose Body. Pulled after `score_snapshots` for the same reason. **Only when another phone saved the older weight does it also wait until the day after the newer weight's day** (RF-277; Dr. Fatima, 1 Jan 2027): the row right before one of today stays while its `device_id` is set and isn't this phone's; all others go. That phone can still be in the day before; there the older weight is the newest, so it would copy it again and the two phones would undo each other at every round. A row of this phone goes at once. If the other phone then copies it again, the row carries that phone's `device_id` and stays, so it happens once. With one phone there is one weight. After a reinstall the phone's own old row looks like another phone's, and goes a day later. **Known limit:** when the first phone clears its own row that one time, the other phone is without that weight from the sync until it next reads its health app. If that weight was low and the one dated tomorrow isn't, the low-weight protection there can be off for that moment.
  - **A weight dated after today** (the check-in day) never counts as the newest, never keeps a newer one from being copied and never clears an older one (RF-277; Dr. Fatima). It comes from a phone whose clock was ahead, from another phone that is a day ahead, or from before a long flight to an earlier time zone. Its row is left alone until its day comes, with one exception (two copies ahead, below); then it is a weight like any other. The comparison when a weight is typed and the weight question of the weekly review leave out such a weight too, also a typed one.
  - **The low-weight protection** (`hasLowWeight`; Dr. Fatima, 1 Jan 2027) is on when the newest weight up to today is low, or when a weight dated tomorrow (the next check-in day, nothing further) is low, from the health app, typed or from setup. Tomorrow's weight can only switch it on. One further ahead counts only when no other weight is known.
  - **A phone remembers one of its own copies, or two, never more:** the latest (`healthWeight.savedHere`, below) and, next to it, the other one that stays (`healthWeight.savedAhead`): one whose day hasn't come yet, or the real one next to a weight with a wrong date (RF-286; the newest copy without a yes, else the newest). So it can tell for each whether the health app still has it (one exception: the clock was ahead twice, known limits below). Same rules for both, and both are remembered while both weights stay; a copy goes once its number goes. **There is no third place:** when the clock goes back twice, two copies can be ahead of today while a third is saved. The one furthest ahead then loses its number, as a replaced weight does, so no copy stays that nobody checks. A weight dated tomorrow always stays, because the protection needs it. If the health app still has the cleared one, it is copied again on its day. A row that another phone wrote last is left alone: that phone checks it. No past score follows this. An older weight that another phone saved is checked by that phone, and a delete there arrives by sync.
  - **A weight with a wrong date** (RF-279, RF-286; Hirao and Dr. Fatima, 1 Jan 2027). Example: 80 kg dated 5 January was saved on 1 January, and 48 kg was measured on 4 January. On 5 January nobody can tell which is right, so both stay and the protection looks at both.
    - **How it is told:** it is more than 14 hours before its day begins in UTC (`isSavedEarly`), so that day hasn't begun anywhere. Moments are compared, never local dates: a morning weigh-in in Tokyo and then a flight west isn't early. This only sets the yes, `date_was_wrong` (below). Everything else reads the yes, because `updated_at` says nothing once the server has written its own.
    - **Setting the yes on the phone** (`markWrongDates`, phone migration 28): at the start of each reading (`settleReading`, also with `null`), after the check of the health agreement, for weights from the health app and for typed ones. Also for a day the app emptied, because the same weight can be copied again on its day; never for a weight deleted in our app. (The server's own check only looks at weights with a number; for an emptied day it keeps the yes the phone sends.) "Now" is the phone's time or, when later, the latest server time it holds (`cursor.*` and the weight rows), so a clock that is behind marks less. `updated_at` stays. A record that waits gets the field and goes to the end of the queue, so a push on its way can't count as sent; otherwise the row is queued as an update. The record has `dateWasWrong` only when it is true: leaving it out never takes a yes back.
    - **Nothing from the server takes it back:** a download keeps the yes if either side has it. When the server's row takes the place of this phone's for the day (a rekey), the yes moves onto it (`keepWrongDays`; in between it waits as `carry.health_daily.<day>` in `sync_state`, the day only). Not when the server deleted the row: a new row for that day starts without one. Deleting the weight in our app empties it. Another number for the same day keeps it, so a right weight that replaces the wrong one on that day carries the yes too. The phone's export has it for days with a number; the server's also for emptied days.
    - **Keeping** (`settleReading`, `keepsWeightBefore`): while the newest weight up to today has a yes, the newest one without it stays next to it. It ends with a weight of a later day, typed or from the health app, that has no yes itself, or after day 90 from its date (`isPeriodicAnswerCurrent`, so score, keeping and protection end together). It may keep an older weight, never copy one. Typed weights are never cleared. When the health app can't be read, `settleReading(null)` still does this clean-up: it copies nothing and takes nothing for deleted. So it also runs on a phone where the health app was never connected (`mayRead` false in `healthWeight.ts`: the health app isn't asked at all), and only with a valid health agreement.
    - **Protection** (`hasLowWeight`): both count, also typed ones and one typed for the same day. A weight with a yes counts from the start until day 90 after its date, without a pause, so one dated a year ahead counts that long unless it is deleted. The newest other one with a yes counts as long as the newest one does, because storage can keep it that long, also when an older weight without a yes is known. A weight without a yes for the same or a later day than the low one ends that, even if storage still has the low one (Dr. Fatima, 1 Jan 2027). Tomorrow's always counts. In the score nothing counts before its own day.
    - **When one of three has to go,** it isn't the newest one saved on its own day: of two early ones the first goes the day after the second one's day, and of two copies ahead the one furthest ahead goes when a third is copied. **Never more than two stay, except for one day in this case** (Dr. Fatima, 1 Jan 2027): cleared on the day itself, the first would be copied again by a phone that is still in the day before, and the two phones would undo each other. The one that was emptied for a third can be copied again on its day; its row still has the yes, so the real one stays.
    - **Condition:** the first version anyone outside the team gets must contain this and RF-286 (compliance 6.3).
  - **Known limits of a wrong date** (accepted by Dr. Fatima, 1 Jan 2027):
    - Health information is off until after the wrong date: nothing is marked meanwhile, and then the weight looks normal. When it is on again before that date, the weight is marked then.
    - Deleted in the health app of one phone, and copied on its day by a second phone that still has it: a new row, which looks normal. A weight deleted in Hale never comes back on either phone.
    - The score uses the wrong-dated weight from its date until the next weigh-in, for at most 90 days. Past scores, "too old" and "Why your score moved" follow the date too. Deleting it in Profile makes the real one count at once.
    - A clock that was wrong by less than about a day isn't recognised on that day. The day before, tomorrow's weight counts.
    - A wrong date is never recognised when the clock wasn't right again, or Hale wasn't opened, before that day, or when Hale first copied the weight on the day itself.
    - A real weight from before the wrong date that wasn't copied before that day isn't copied afterwards.
    - The clock is behind, and the phone holds no later server time: a right weight can get a yes, for good. It normally only keeps the protection on. The exception: if a right weight has a yes and a later weight with a wrong date is saved too, the app keeps an older weight without a yes and empties the right one. If only the right one was low, the protection can be off until the next normal weight or day 90. When each saved weight has one, the newest two stay, until a newer weight comes or after day 90.
    - The setup weight that waits for its one-time copy has no yes of its own. Once it is a typed weight it gets one, but only while its date is still too far ahead. Copied after that date, it looks normal.
    - Team builds only: migration 28 sets no yes on weights that are already saved. The next reading does, if the date is still too far ahead; one whose wrong date has passed by the update looks normal from then on. Nobody outside the team gets a version without RF-286.
    - The clock was ahead twice, further the second time. When the first weight is copied again on its day while the second is still ahead, those two are remembered and the real one isn't. If the real one is then deleted in the health app, Hale doesn't notice: it stays until a normal weight of a later day, or day 90. It can only keep the protection on. Deleting it in Hale works.
    - Another phone with an app from before RF-279 can clear the real weight, once. A phone whose clock is far ahead still clears the other phone's weights.
    - Hale reads 30 days back on Android and 91 on iPhone. When an older kept weight is deleted in the health app, Hale doesn't notice. Deleting it in Hale always works. This phone can't check a copy that another phone made.
  - **`date_was_wrong` on the server (RF-286; Hirao and Dr. Fatima, 1 Jan 2027).** Migration `20270131100000`: one yes or no in `health_daily` and in `periodic_answers` (typed weights only). No time, no reason.
    - True or null. The phone sends it. The server sets it too, for apps that don't know the column: only on a weight with a number that arrives more than 14 hours before its day begins in UTC, the limit of `isSavedEarly`. Exactly 14 hours isn't early.
    - Once yes, always yes for that row. A "no", a push that doesn't name it and another phone's new row for the day change nothing. It also stays on a day whose number was emptied for a newer weight, so the same weight copied again on its day is still known.
    - It goes with the weight: empty on a tombstone, on a weight deleted in our app (`weight_deleted`) and on any answer that isn't a weight. One trigger (`keep_date_was_wrong`) does all of this; there is no check constraint.
    - In the export, also for a day without a number. Not for buddies or the AI. `sync_push` and `sync_pull` don't change, stored rows don't either, and nothing depends on the region.
    - The server goes live before the phone part: a server without the column drops it without an error. After a rollback a phone keeps its own yes but doesn't send it again, so the rollback is only for the time before anyone outside the team uses the app.
    - Known limit: after a restore of the server, a row sent again that loses against a newer stored version loses its yes too; a phone that has the yes keeps it.
  - Rounded to 1 decimal before saving. "Deleted in the health app" means that the health app has no weight for that day any more; another number that day is a correction, not a delete. Only the phone that copied the weight decides it (`sync_state` key `healthWeight.savedHere`, not `device_id`), and only for the number it copied: if the day now has another phone's number, that number stays and this phone forgets its own copy. The day's row then becomes a tombstone, not an emptied row, so every phone can tell a weight that is gone from one that was replaced (RF-236). If the weight is in the health app again, the day gets a new row. **A tombstone empties the whole server row, steps included.** Nothing fills those columns today; whoever adds them must change this first. Known limit: if the phone that copied the remaining number is never opened again, the number stays until a newer weight comes or the person deletes it in our app. It counts when the import floor allowed the reading and that day was read. Android: the permission is granted. iPhone: the same reading has another weight.
  - Deleted in our app: `weight_deleted` is true and the number is gone. The server keeps the mark whatever a phone sends, so no weight from the health app comes back for that day. A pushed delete of the whole row empties the rest and leaves the day and the mark. Not in the export. A day whose number was just replaced, or gone from the health app, while its delete window was open gets the mark too: the window promises that nothing from that day is copied again. If the day's row is a tombstone by then, the mark goes on a new live row.
  - **The mark against a tombstone.** The mark first: the server keeps the row live and answers the tombstone with the marked row, which the phone stores. The tombstone first: the server ignores the mark (delete wins). So when a server tombstone lands on a row this phone holds with the mark, the phone puts the mark on the day's live row, or on a new one, and queues it in the same transaction (`keepMarks`). **This is one of the three exceptions to the rule that storing rows from the server queues nothing** (5.3.1). The row goes out in the next sync pass; until then the mark on this phone already keeps the health app's weight away. "Delete my health information" wins: it deletes rows without tombstones, and another phone is refused until it has erased its own, so no mark is left to keep. Known limit: a phone that stays offline until the tombstone is purged (30 days) loses a mark it hadn't sent.
  - **The list past scores follow** (`scoreSnapshots.changes` in `sync_state`; `scoreChanges.ts`; [scoring spec 8.1](../scoring/scoring-spec.md#81-past-scores-what-changes-them-and-what-doesnt)): a deleted weight or waist adds its kind and day in the transaction of the delete. Here: gone from the health app, deleted in our app, a typed weight or waist, the weight from setup. From another phone: a tombstone, a mark, or a row the server no longer has, but only for a row this phone held with a number, or a replaced day that now gets the mark or has no live row left. A replaced weight adds nothing, and neither does the tombstone of a rekey. Cleared sleep times (`sleepCleared`, `checkInRepository.ts`), here or from another phone, and a deleted check-in that had them add the night's day; the app reads these entries before the stored check-ins (`clearedNights`). Health readings are in 5.3.7. **Answers that count on a past day are on it too (RF-243), so closing the app before those days are scored loses nothing:** `checkInAnswered` for that one day (`checkInRepository.saveAnswers`), and `weeklyAnswered` from the review day or the answer's own day, given here or from another phone after the first full pull (`answersFromServer.ts`). Check-ins from another phone aren't put on the list: the phone that got the answer scores that day. The entries for answers are no deletion: they never let a phone remove another phone's row. The writer reads `checkInAnswered` just before it reads the check-ins (`answeredDays`); after a late weekly or periodic answer the app reads the weekly answers again, with the list. The app reads the list with the weekly answers, before the rows (each store takes only its own kinds), and clears it by token once the past days and today are written. After the one-time copy of the setup answers (RF-210), no row is written for a past day and none is removed until the weekly answers are read again. An entry has the date it was added and ends 7 days later, at the next start of the app, also without a valid health agreement (RF-272, `expireScoreChanges`).
  - The copied number in `healthWeight.savedHere` goes as soon as its day has no live row with a number, whoever removed it: at the end of a reading, at a delete here, and in the transaction that stores rows from the server. Not in a rekey, where the row is gone only for a moment.
  - Replaced or deleted (RF-234): `load` gives the replaced days (a live row without a number or mark, and a later day with a weight or a mark) and the days deleted in our app. A reading gives the days whose weight was gone from the health app. A saved past score keeps Body for a replaced weight and loses it for a deleted one. The dates of replaced weights stay for this. The rule is `areasPastDayKeeps` (`scoreSnapshots.ts`), with the kept areas of RF-219 and the reasons. The check-in reads the weights twice per load, the second time only once the past days are written, and once on each return to the app.
  - Read only with a valid health agreement: `healthWeight.ts` puts the import floor around the phone's adapter itself, and that floor asks for the agreement last, right before the native read. The account gate is around both.
  - Known limit: the health app's day follows the phone's time zone, so after a long flight a weight can come back under the neighbouring day.
  - Code: `healthWeightRepository.ts` (platform-storage), `healthDaily.ts` (platform-sync), `healthWeight.ts` (app). Server: `20270113100000_health_weight_deleted.sql`, `20270131100000_weight_date_was_wrong.sql`.
- Changes for Gunduz (about 0.5 day): migration that replaces the `answer_type` check on `periodic_answers` with one that adds `'weight'`, plus `check (answer_type <> 'weight' or value between 20 and 400)`; rollback script; pgTAP for the new type and the range; export already includes the table.
- Changes for Sulaman: the local `periodic_answers` table (with the same check); the review saves weight there in kg (converted from lb in app code); the weight input in `core-scoring` takes both sources.

**5 (H5). Yes: `weekly_answers.completed_at timestamptz null`, synced.** (Since RF-321, 2 Jan 2027, an answer doesn't send it, so the trade-off below is gone.)
- It is set once, from the phone clock, when "Save my week" is tapped, and the app never clears it (changing answers after done keeps it). Next week's focus is stored in the same transaction: both or neither (RF-250). It is information, not a sync time: conflicts are still decided by the server's `updated_at`.
- Trade-off: with whole-row writes (decision 7), an offline edit on a second phone that had not yet pulled the done row could write `null` back. The other phone would then show the review card again, with every answer in place. Rare, harmless, and fixed by the next "Save my week".
- Changes for Gunduz (about 0.5 day, same migration as decision 4): add the column; `sync_push` and `sync_pull` already copy every column of the table; transport mapping `completedAt`; pgTAP that the column syncs.

**6 (H6). Row creation as specified is fine:** a row at the first saved answer, or an all-`null` row with only `completed_at` when the review is saved empty. Every answer column is nullable, so the server accepts it; two phones creating the same week use the rekey path (5.3.2, decision 1). Clearing every answer never deletes the row (it keeps `completed_at`). The input builder counts answered weeks per question (non-null values), never rows.
- Changes for Gunduz: a pgTAP case for an all-null row with `completed_at`, and its rekey from a second insert for the same week.

**7 (H7). `edit` sync is last write wins per row, not per question.** The design's "per question, as for check-ins" is a misreading: check-ins are per row too (5.3, 5.3.2 decision 1). Since 2 Jan 2027 check-ins do go per answer (RF-312, see "Sync rules" of `health_number_settings`), and so do the weekly review (RF-321) and the tobacco row (RF-326). Focus, periodic answers and food days still go per row. What follows is the reason from 2026 and no longer holds for weekly answers.
- Reason: per-column merging needs either domain logic in SQL (rejected in 5.3.2) or a patch-based push for every edit table. One person answering the same week on two phones while both are offline is rare; the weekly review is one sitting on one phone.
- What the user sees: the later save of that week's row wins as a whole. An answer given only on the phone that lost can disappear.
- Upgrade path if Malik's two-phone tests show it matters: the outbox stores the changed fields, and `sync_push` updates only those columns (about 3 days, all edit tables at once).
- Changes: Halimat changes weekly review section 13 ("the later save of the week wins"); Malik's two-phone case expects that.

**8 (H8). The buddy's focus is the owner's latest live focus row that started on or before the day, at most 10 days back.** The current join (`f.week_start > d.day - 7 and f.week_start <= d.day`) loses the focus for the last days of an 8-10 day focus week, and returns **two** rows per day when a 4-6 day week overlaps the previous focus.
- The same rule is Home's "this week's focus": the latest live `focus` row with `week_start` on or before today. On the phone a saved review also ends the focus of its week (`runningFocusRows`, 31 Dec 2026): if it wrote no new row, there is no focus from the next day. After a skipped review it ends on its last day and starts again once, worked out and not stored (5.3.6, RF-294, RF-295). The buddy's view on the server reads only the saved rows: it doesn't know this yet, and can show the old focus up to day 10 and then none (RF-271). The 10 days is the longest focus week (review-day change, section 2 of the review) and lives in one function.
- `progress_days` is checked `between 0 and 7`, which a 10-day focus week can exceed. Widen it to the same 10.
- Changes for Gunduz (about 0.5 day): migration with `public.focus_week_max_days()` (immutable, returns 10); `buddy_shared_status()` uses a `left join lateral (select ... from public.focus f where f.user_id = l.owner_id and not f.deleted and f.week_start <= d.day and f.week_start > d.day - public.focus_week_max_days() order by f.week_start desc limit 1)`; `focus.progress_days` check becomes `between 0 and 10`; rollback; pgTAP for a 4-day and a 10-day focus week (one row per day, focus shown on every day).
- Changes for Sulaman: Home's focus card and the review's "this week's focus" read the latest live row as above.

**9. The check-in done time syncs: `checkins.done_at timestamptz null`.**
- Problem (#57): `done_at` is local only, so a second phone shows a day as done only when every card is answered, and a sign-out (5.3.3) loses it. Home, the "1 question left" line and the reminder then disagree between phones.
- Reason: "done" is the user's own action and drives what they see on every phone. It reveals nothing beyond what the row's `updated_at` already does.
- Rules: Done sets it; it is cleared only when every answer is cleared (as today). Closing the sheet with every card answered also sets it, so the synced state matches the "Same as Done" rule in the daily check-in spec.
- Buddies: `buddy_shared_status()` keeps `checkin_done` as "a live check-in exists" for now. Switching it to `done_at is not null` changes what buddies see; Kataoka decides, it is a one-line change.
- Trade-off: as in decision 5, an offline edit on another phone can write `null` back. Same rarity, same harmless result.
- Changes for Gunduz (about 1 day): migration adding the column, rollback, pgTAP; `doneAt` in the check-in wire format (`apps/backend` README) and in `toCheckInSyncRecord`; `checkInRepository.setDoneAt` queues the record and restamps `updated_at` like any answer (today it does neither); `putSyncRecords` writes the pulled `done_at` instead of carrying the local one; a local migration that queues an update for live check-ins of the last 7 days with `done_at` set, so existing installs publish their done state once; tests in `checkInSync.test.ts` replace "does not queue or restamp a change of local-only fields" for the done time (sleep times stayed local until RF-210 part S, phone migration 21).

**Summary of migrations (Gunduz, one PR):** `periodic_answers` weight type and range (4), `weekly_answers.completed_at` (5), `focus_week_max_days()`, the lateral focus join and `progress_days` 0-10 (8), `checkins.done_at` (9). About 2.5 days with pgTAP and rollbacks. Sulaman's local tables (`weekly_answers` with `completed_at`, `periodic_answers` with weight, `focus`) follow the same columns.

**Docs to update:** Halimat marks H1-H8 as decided in the weekly review and changes the build notes (weight in `periodic_answers`, `completed_at` no longer a proposal, section 13 "per row"); Dr. Fatima and Kataoka sign off the scoring spec text for decisions 1-3.

### 5.3.5 Tombstones keep no content: the server and the rest of the phone (2 Dec 2026, Hirao)

**Why:** Dr. Fatima's export privacy check R2. A deleted record must keep only what sync needs: `id`, the natural key, `deleted`, `updated_at` and `device_id`. Gunduz's phone migration 9 (#151, branch `gunduz-tombstone-clear`) empties every other column on the phone, on every path. It leaves three gaps, which this plan closes:
1. **Six columns are `NOT NULL` on both sides**, so they still hold content: `food_days.source`, `periodic_answers.answer_type`, `answered_on` and `value`, and `focus.pillar` and `action`. (`periodic_answers` has no natural key, so its date is content too.)
2. **Server tombstones keep everything.** `export_user_data` includes soft-deleted rows until the 30-day purge, so the export hands back data the person deleted.
3. **Already-deleted server rows can't be emptied by sync.** `private.keep_tombstone` (trigger `tombstone_wins`) ignores every update to a row that is already deleted, so a one-time clean-up has to go round it.

**Decision: the server first, then the phone rebuild, in one release window, both by Gunduz.** No one outside the team has the app yet, so the two steps don't need separate app releases. After launch, the same change would need three steps: the phone accepts null, then the server sends null, then the phone sends null.

**Step 1: server migration** (Gunduz, about 0.75 day):
- **Relax the six columns.** Drop `NOT NULL` and add `check (deleted or <column> is not null)` for each, so a live row still needs them. The existing value checks (`source in (...)`, `value >= 0`, the pillar list, the action length) pass for null.
  - **As built (#158, accepted in review 3 Dec 2026): 20 columns, not six.** The `NOT NULL` content columns of the tables no phone holds yet are relaxed the same way: `activities` (`day`, `activity_type`, `met`, `minutes`, `source`), `health_numbers` (`number_type`, `value`, `unit`, `measured_on`, `source`), `score_snapshots` (`score`, `measured_count`, `config_version`) and `tobacco` (`status`). They have no honest empty value (a 0 score or a made-up type would look like a real answer), and "kept with reason" would leave content in their tombstones, against R2. **Changed 2 Jan 2027 (step 3c):** a live activity needs only its `day` and `activity_type`; for the other three, empty means "not given".
  - **Rule for later:** when the phone gets a local copy of any of these tables (for example `tobacco`, 6.3), its schema uses the same nullable column with `CHECK (deleted = 1 OR <column> IS NOT NULL)` and the same content list in `tombstoneContent`.
- **One emptying trigger for every synced table:** `private.clear_tombstone_content()`, `before insert or update`, named `tombstone_clear`. Triggers fire in name order, so it runs after `set_updated_at` and before `tombstone_wins`. When `new.deleted` is true, it sets every content column to null, or to its empty default where the column stays `NOT NULL` (`'{}'`, `0`). The column list per table is a single SQL function, `private.tombstone_content_columns(table)`. It covers every public synced table with content: `checkins`, `food_days`, `activities`, `health_daily`, `health_numbers`, `weekly_answers`, `periodic_answers`, `extras`, `focus`, `score_snapshots` and `tobacco`, not only the five the phone holds today. `consents` and `events` are append-only, and `profile` and `user_settings` are never tombstoned by the app; the guard test states each exclusion.
- **One-time clean-up of stored tombstones.** In the migration, with `tombstone_wins` and `set_updated_at` disabled for the update and re-enabled in the same transaction: `update ... set <content> = <empty> where deleted`. `updated_at` stays as it was, so no phone re-pulls the rows; the phones already emptied their own copies in migration 9. The rollback can't restore content (that is the point), so `down.sql` only restores the constraints, and only when no deleted row holds a null.
- **Export (decided by Dr. Fatima): deleted rows are left out of both exports.** `export_user_data` adds `where not deleted` for every synced table, and the phone's `exportLocalData` adds `WHERE deleted = 0` for every table that has the column. A tombstone is sync bookkeeping, not the person's data. This is a small change in each, so it goes in step 1 (server) and in #147 or a follow-up for the phone (Sulaman, `exportLocalData` lives in `platform-storage`). Tests: a deleted check-in is in neither export; a live one is in both.
- **pgTAP:**
  - A live row with a null `source` is refused.
  - A tombstone pushed with content is stored empty, whether inserted or updated from live.
  - An update to an existing tombstone is still ignored (`tombstone_wins`).
  - The clean-up empties old tombstones and keeps their `updated_at`.
  - `export_user_data` leaves the tombstone out.
  - A **guard test**: every column of every public table is a key, sync or content column, or listed as kept with a reason. So a new column can't slip past.

**Step 2: phone table rebuild** (Gunduz, `platform-storage` migration 10, about 0.75 day; after step 1 is applied to the local stack and the shared dev project):
- SQLite can't drop `NOT NULL`, so `food_days`, `periodic_answers` and `focus` are rebuilt: create the new table with the same column checks plus `CHECK (deleted = 1 OR <column> IS NOT NULL)`, copy, drop, rename. Then re-create the live-row unique indexes and migration 9's triggers, with the six columns added to `tombstoneContent`. All of it in the migration's one transaction.
- **Row types:** the sync adapters' `fromWire` accepts null for those six columns only when `deleted` is true, and the repositories still read live rows only.
- **Vitest:**
  - The rebuild keeps every row, index and trigger (compare `sqlite_master` before and after, apart from the changed table SQL).
  - A pulled tombstone with null `source` is stored.
  - A live insert with null `source` is refused.
  - A delete empties the six columns and pushes them as null.
  - The migration runs once (`runMigrations`).

**Order and dev phones:** step 1, then step 2 in the next dev build. A dev build from before step 2 can't store a pulled tombstone with a null `source`: that pull fails and the pass stops. **Dev phones update or reinstall when step 1 is applied.** Gunduz announces it in the PR.

**Malik (about 0.25 day):**
- Two phones on the local stack: delete a check-in, a food day, a WHO-5 answer and a focus on phone A, then sync both. Both phones and the server hold tombstones with no content.
- Neither export (phone or server) contains the deleted records.
- A late edit from phone B doesn't bring the row back.

**#151 itself** (the phone migration 9 already built) can merge before these steps. It is correct on its own and closes the larger part of R2 on the phone.

### 5.3.6 Focus days: storage and counting (H9, K6, WR11; 4 Dec 2026, Hirao)

Closes weekly review H9 and the F5 gap "focus days are never counted" (gap check 4 Dec, decision 64).

**Decision: one row per counted day in a new synced table `focus_days`. No `done_days` array.**
- Rows: `week_start`, `day` (check-in day), `action` (library id), `source` (`tap` or `automatic`), `marked_on` (the check-in day the row was written: today for a tap, the day itself for an automatic row), plus the sync columns. Edit mode, **no natural key** (like `periodic_answers`).
- Why rows and not `focus.done_days date[]`: the focus row syncs last-write-wins as a whole, so one phone's array overwrites the other's ticks, which is the problem H9 names. A union in SQL would fix that but makes Undo impossible (a union never removes a date) and puts merge logic in the server (5.3.2 decision 1 says no). Separate rows merge with the sync we already have: both phones' rows are kept, Undo is a tombstone, and delete wins carries it to the other phone.
- Why no natural key: two phones that count the same day keep two rows, and every count uses **distinct days**, so duplicates are harmless. A natural key would keep the action in every tombstone (5.3.5).
- `focus.counts_from` (new, nullable date): the first day the current action counts after a mid-week change (K2). Null means the whole week counts. The phone sets it to today in "Make it my focus" when a focus already exists this week.
- `focus.progress_days` is **deprecated**. The server no longer reads it; `buddy_shared_status()` counts distinct `focus_days` of the owner's live focus (same week and action, from `counts_from`, up to each day). It is dropped after round 26.
- Health table, like `focus`: behind the health consent and the health epoch, erased by "Delete my health information", exported live rows only, deleted with the account. Migration `20261216100000_focus_days.sql`, pgTAP `21_focus_days`.
- Trade-off: one more synced table (one more pull per pass, a few rows a week), and a row per day rather than one field.

**The rule: `core-scoring/src/focusDays.ts`** (pure; it never reads or returns a `ScoringInput` or `ScoreResult`, so focus progress cannot change the score). It sits in `core-scoring` with the other habit counting the app shares with the score. When `core-content` exists, the rule can move to its own `core-focus` package unchanged.
- A focus day counts once per check-in day, whatever the source and however many rows it has.
- Range: from `counts_from` (or `week_start`) to the week's last day, at most 10 days (H8). **The last day** (`lastFocusDayFor`, RF-294, 1 Jan 2027): the earliest of the day before the next row starts, the first review day from two days after the focus starts, and day 10. A later row never makes an ended focus longer. So a focus that starts on the review day or the day before runs to the review day after that one, and a normal week doesn't change. A changed focus ends with its week, also when it was changed on the review day (RF-295). **No screen shows a focus after that day**, so a focus that shows can be marked. A focus chosen later gets its own row that starts today (`focusSlotFor`). So the most countable days is 10, not the 7 in K6.
- **After one skipped review the focus starts again, once (RF-295, 2 Jan 2027).** `focusRowsOn(day)` (`apps/mobile/src/carriedFocus.ts`) gives the rows that count on a day: the saved focus up to its last day, or after that at most one worked-out row with the same area and action, `week_start` = the skipped review day + 1, no `counts_from`, up to the next review day. Home, the finished check-in, focus detail, steps, the area pages, the picker and the weekly review use this one list. Past weeks uses it without the worked-out row: it names only a saved focus that ran on the review day.
  - **Nothing is stored for it**, so there is no migration, two phones work out the same, and a saved row always wins: a row for that week replaces it, a later one ends it the day before, and a review saved late replaces or ends it.
  - **Only if** the latest saved focus ran up to that review day, no saved review ended it, and `canCarryFocusForward` ("Keep") allows it with two differences: "An alcohol-free day" never, and the steps idea also without recent steps. Checked live, so a quit plan or the low-weight protection that starts later hides it. Never without a valid health agreement. While what decides it is still being read, Home and focus detail wait.
  - **Its counted days** are `focus_days` rows with its start as `week_start` and no `focus` row beside them; the server takes them. A change of focus in that week saves a real row at that start, counting from the day of the change; the old row stays.
  - The one-off hold-back (8.1) knows such a week from its counted days.
- "Done today": today, and yesterday from 04:00 to 11:59, only inside the range and only if not counted yet. A one-off idea (target 1) that is done offers nothing more that week (weekly review 8.1).
- Automatic: when Health data arrives, each day in the range, up to today, that meets the action's measure gets an `automatic` row. Days earlier in the current focus count too, for example after Health is turned back on. Nothing is ever removed when data changes: **a counted day stays counted.**
- **Undo removes only taps** (Malik FD2): a day is undoable when it has a tap made today (`marked_on` = today) and **no automatic row**. Undo tombstones every tap row of that day that the phone holds. A day the steps counted can't be undone.
- **Two phones and Undo** (Malik FD4, Halimat 13.2): Undo is a tombstone and delete wins, so phone B can't bring back a tap row that phone A undid. If phone B tapped the same day and had not synced yet, B's tap is a different row and stays counted. That is a real second tap, and B shows its own Undo for the rest of the day. No per-date undo marker is needed, and Undo is not limited to the phone that tapped.

**API for Sulaman (round 26).** Import from `@tothe100/core-scoring`:

| Call | Use |
|---|---|
| `focusDayView(week, days, clock)` | One call per render of focus detail and the Home card: `{ done, target, reached, countedDays, markableDays, undoableDays }` |
| `markFocusDay(week, days, day, clock)` | "Done today" (or yesterday): the `NewFocusDay` to insert, or null |
| `focusDaysToUndo(week, days, day, clock)` | Undo: the rows to tombstone |
| `automaticFocusDays(week, check, measures, days, clock)` | After each Health import and on Home load: the rows to insert |
| `focusProgress`, `countedFocusDays`, `focusCountsFrom` | Weekly review step 1, the one-off "done in the last 4 weeks" rule |

- `week: FocusWeek` = `{ weekStart, lastDay, action, countsFrom, targetDays }`, built from the live focus row (H8: the latest live row with `week_start` on or before today). `lastDay` comes from `lastFocusDayFor` (above). A focus ends the day before the next one starts; review day still counts for the ending focus.
- `clock: FocusClock` = `{ today: checkInDayFor(refreshTime), inMorningWindow }`. Build it from the screen's last refresh time, not on every tap, so the buttons don't change under the finger at 04:00 or 12:00.
- `measures`: one `{ day, steps, walkMinutes, sleepHours }` per check-in day. The Health total for date D counts for check-in day D, as the score does.
- `days`: the live `focus_days` rows of that week.
- **One source for the count (MF-19, 12 Dec 2026).** Home, focus detail and weekly review step 1 all count the same `focus_days` rows with this rule. Step 1 builds the review's focus week with `focusWeekFor` (the focus row live on review day, so a focus that started on onboarding day counts from that day) and calls `focusProgress`; it waits for the rows to load before the review opens. The phone never reads `focus.progress_days`: it still writes 0 and passes the field through sync for older phones until the column is dropped.

**Focus library fields (Malik FD6, Halimat 13.9).** Each idea needs `check: FocusCheck` in the content file: `{ type: 'tap' }` or `{ type: 'automatic', measure: { kind: 'steps', atLeast: 7000 } }` (also `walkMinutes` and `sleepHours` with `atLeast`/`atMost`). This replaces the proposed `checkType` plus `minSteps`: one field covers steps, walks and nights, and a tap idea can't carry a step number by mistake. Today no idea has a check, so nothing counts automatically until Halimat and Dr. Fatima set them.

**Open for content (Malik FD7).** The draft library in `apps/mobile/src/consts/weeklyReview.ts` has 10 ideas with a 1-day target, but weekly review 8.1 allows exactly one (`smokeFree.smokeFreeHome`). The rule treats every target of 1 as a one-off (no button once done), so those 10 behave as one-offs until their targets are fixed. Owner: Halimat with Kataoka; the content-file test of 8.1 should fail the build on it.

**Tasks (round 26):**
- Gunduz, about 1.5 days: phone migration (table `focus_days` with the same checks, `focus.counts_from`); `focusDaysRepository` in `platform-storage` (`listFocusDays(weekStart)`, `insertFocusDays(rows)`, `tombstoneFocusDays(ids)`, each queued in the outbox in the same transaction); the wire record in `platform-sync`; the pull in `createAppSync`; included in the phone export and the health erase.
- Sulaman, about 2.5 days: focus detail from Halimat's spec, wired with the API above; the Home card reads `focusDayView` instead of `progressDays`; `counts_from` written by "Make it my focus"; `automaticFocusDays` after each Health import.
- Halimat and Dr. Fatima: `check` for each library idea; fix the 1-day targets.
- Malik: the FD cases against `focusDays.test.ts` and pgTAP 21; a two-phone Undo check on the local stack.

### 5.3.7 Health numbers: storage, checks and sync (F7; 5 Dec 2026, round 27, Hirao)

Built on Dr. Fatima's [health numbers ruling](../compliance/health-numbers-ruling-2026-12-05.md) and founder decision 67 (the lab photo is never stored or synced).

**Decision: keep the server's existing `health_numbers` table and fit it to the ruling; add one small table, `health_number_settings`.** `health_numbers` has existed since the first migration with RLS, sync, tombstones, export and both deletes, and no phone ever wrote it, so it holds no rows. Renaming it to "readings" would touch every registry function and guard test for no gain. Trade-off: the table keeps the older name; the code and docs call a row "a reading".

**`health_numbers`** (server migration `20261217100000_health_numbers_entry.sql`, phone migration `create_health_numbers`):
- Columns: `number_type` (`blood_pressure`, `hba1c`, `fasting_glucose`, `ldl_cholesterol`, `non_hdl_cholesterol`), `value`, `value_secondary` (diastolic, blood pressure only), `unit`, `measured_on`, `in_target_range` (`yes`, `no`, `not_sure`), `source` (`manual` or `lab_photo`; `health` for blood pressure from the health app, below), `saved_at`, plus the sync columns. **No photo, file, extraction or confidence column** (decision 67, ruling 6).
- **Stored as entered, in the person's unit.** Never converted on save; display as entered (ruling 1). Keyboard dictation is `manual`.
- Server and phone refuse the structural mistakes: a unit that doesn't belong to the type, a diastolic not below the systolic, a future date (server: `measured_on <= current_date + 1`, for phones ahead of UTC), a live reading without the target answer (ruling 5: asked with every reading; one from the health app may wait for it).
- `saved_at`: the phone's save time, for the export's "date saved" (ruling 6). `updated_at` can't serve, it moves on every edit. Required on a live reading, null only on a tombstone (RF-72: server `20261231100000_health_numbers_saved_at_live.sql`, phone migration `health_numbers_saved_at_live`; a pushed live reading without it is rejected as `invalid`, and the pull check drops one).
- `date_set_on` (RF-238, 28 Dec 2026; server `20270115100000_health_numbers_date_set_on.sql`, phone migration `health_numbers_date_set_on`): the check-in day in which the reading got its `measured_on`, so `readingDayFor` no longer depends on the phone's time zone of now or on a later upload or edit.
  - **The phone sets it**, in `healthNumbersRepository`: at the save, and when an edit really changes `measured_on`. Every other edit and sync keep it.
  - **The server stores what it gets and never works a day out.** An older app doesn't name the column: its edit keeps the stored day while `measured_on` stays the same, and clears it when that changes (two triggers on the table; `sync_push` is unchanged). The phone leaves the field out when it has no day, so it can't clear one it doesn't know.
  - **Empty means the rule from before.** Readings dated before the migration, and dates set in an older app, stay empty: the day can't be worked out later. A day the phone can't read counts as empty; the reading is kept.
  - It goes wherever the row goes: export, both deletes, the health erase, the tombstone content list, and sending again after a restore (5.3.12). The phone migration deletes `cursor.health_numbers`, so days another phone stored while this one had an older app are downloaded. Where that position existed it first sets `fullPull.health_numbers` to `[]`: without a position the server can't answer "cursor expired", so on a phone that was away for more than 30 days a reading deleted elsewhere would stay for good.
  - **Merge order: 603 (weights) first.** Its server migration `20270113100000` writes the tombstone content list out in full; this one changes the list where it stands. The other way round, 603 would drop `date_set_on` from it.
  - **The server goes live before the phone part.** On a server without the column, the answer to a push would empty the day on the phone.
- No natural key: several readings a day are fine; one reading per component scores (scoring spec 6.5, "Which reading counts").
- **Past scores follow deleted and late readings** through the list in 5.3.4 (H4), written by `healthNumbersRepository` in the transaction of the change. The app reads them with the readings, before the rows (`savedReadings.ts`), and follows them like the others ([scoring spec 8.1](../scoring/scoring-spec.md#81-past-scores-what-changes-them-and-what-doesnt)).
  - **Deleted** (`readingDeleted`): here, by a tombstone, or because the server no longer has it, and only if this phone held it live. From the check-in day it was saved (the last point says how that day is found): it counted on no earlier day.
  - **New on this phone** (`readingArrived`): saved here, or pulled. From its own day (`readingDayFor`) or the day it was saved, whichever is later. A reading saved here is listed too: the app can be closed before that day gets its score.
  - **Nothing** for a correction, for a reading this phone already holds (also in a repeated full pull), and for a pulled one until `firstFullPullFor` names the bound owner: until then it is what the account already had. A tombstone counts before that too.
  - **The day of the save** is `saved_at` in the phone's time zone of now, as in the score (`savedBy`). After a flight it can be a day earlier or later than on the phone that saved it. So a deletion starts on `date_set_on` when that is the same day or earlier: after a flight east, that day was scored with the reading. A reading from the health app has no `date_set_on`, and one whose date was corrected later has a later one. For those a deletion starts one day before the day of the save, as a flight east moves it by at most a day (RF-283, `firstDayOfDeletedReading`). The list says that this first day is only a guess (`isFirstDayGuess`), because the reading may never have counted there. That day is scored again, but there the deletion doesn't win over an answer that changed later ("Leave blood sugar out", "Count it again"), and it doesn't take away another phone's row. From the day of the save on, the deletion wins as always. After a flight and such a change together, that one day keeps its old score.

**From stored readings to the score (RF-27, 6 Dec 2026; Dr. Fatima's [RF-27 ruling](../compliance/review-sprint-rulings-2026-12-06.md#3-rf-27-which-health-reading-the-score-uses)).** `core-scoring` exports `latestHealthNumbers(readings, today, { bloodSugarLeftOut, savedBy })`. It returns the `healthNumbers` input for `calculateScore`, so the choice lives in one place, next to the engine.
- Input: `StoredHealthReading` = `{ id, marker, measuredOn, savedAt, measuredAt?, changedAt?, dateSetOn?, inTargetRange, deleted? }`, with no value field (the engine never reads the value). `today` is the check-in day, `checkInDayFor(now)` (RF-26).
- Per component, the single latest live reading with an answer, across both of its markers, wins: latest day, then the latest time (`measuredAt` for one from the health app, else `savedAt`; compared as instants), then the higher record ID. No averaging, no "best of"; only that reading's own target answer counts, and only "Yes" gives points: with "No" or "Not sure" the engine leaves the component unmeasured (RF-193, 27 Dec 2026). A reading counts from its `readingDayFor`: `measuredOn`, or the check-in day when it got that date between midnight and 04:00 (the earlier of `measuredOn` and `dateSetOn`; without a stored day by `savedAt` or else by `changedAt`, the row's `updated_at`, which decides nothing else), so one saved at 01:00 with the new date counts at once. Deleted readings, readings whose day is after `today` and impossible dates (2026-02-30) are skipped. The date shown and the 365-day window (`healthNumbers.validDays`, in the engine) go by `measuredOn`. With the leave-out flag, blood sugar is `null`. A `today` that isn't a real `YYYY-MM-DD` date throws a `RangeError`: a bad day must fail loudly, not make every component unmeasured.
- **`savedAt` must carry its time zone** (`Z` or `+04:00`, as `toISOString()` and the server's `timestamptz` give). Without one the instant depends on the phone's clock settings, so the engine ranks a zone-less or unreadable `savedAt` below every valid one (test in `latestHealthNumbers.test.ts`). The repository sends what it stored: the phone's own saves use `toISOString()`, and pulled rows keep the server's `timestamptz` text. It should normalise a pulled value to `toISOString()` when it stores it (raised on #230), so the history list's text sort matches.
- The app's saved readings store (`apps/mobile/src/savedReadings.ts`) maps rows to this shape: `number_type` to `marker`, and `not_sure` to `notSure`. The value never leaves the repository row, so the score can't read it. `core-scoring` keeps its own vocabulary and doesn't depend on `core-health-numbers`. Trade-off: one small mapping to keep in step.
- **In the score since 2h (27 Dec 2026).** `SavedReadingsProvider` sits outside `CheckInProvider`, and `useCheckInState` gives the readings to today's score and, through `DayScoringSources`, to past days:
  - **Past days** pass `savedBy`, the end of the check-in day: only readings measured and saved by then count. A late or deleted reading marks the days it counts on through the stored list (5.3.7); a corrected one marks none. Weekly and periodic answers that the first full pull brings mark no day either: the writer waits until the weekly answers are read again after `onFirstPullFinished`, and follows only answers given on this phone in the meantime (`useCheckIn.ts`; also from the stored list, where what the first full pull brings is never put). A stored day keeps Health numbers unless a reading it may have used was deleted (`areasPastDayKeeps`; spec 8.1).
  - **"Leave blood sugar out"** has no date that lasts, so it is one of the noted answers of RF-219 (`bloodSugarLeftOut`): days before the change keep their Health numbers area.
  - **While the readings load** there is no number, as for the quit plan. The store is listened to before the read, so a change during it (an erase, a pull) reads again. **After a failed first read** the number is the other areas' and Health numbers says "not measured yet"; with one area missing for a number, Home and Progress show the load error with "Try again" (`useScoreLoadError`). **A failed read again** keeps the last good readings on screen, unless the health information was deleted since. After either, no day is stored until a read succeeds; "Try again", a return to the app and a later change read again.
  - **When the number goes away** (fewer than 6 areas) no row is written, so the latest row still has the old number. The phone keeps one mark, `scoreSnapshots.numberGone` in `sync_state` (yes only, never sent, class `health`), and `latestRow` then gives nothing: the next cold start opens with the loading card. `saveShownScore` changes today's row and the mark in one transaction, and removes the row when the number is gone. A row goes only after the first full pull (a phone without an account has none to wait for), and only from the phone that wrote it last or when a deletion covers the day; never only because Health returned nothing, unless a deletion covers the day.
  - **After a health erase** nothing is stored from readings read before it: their erase count is part of the RF-131 guard.
- Owners: Hirao (the function and spec 6.5, this PR); Gunduz (the repository mapping); Sulaman (the call site that builds the score input), about 0.25 day each, with round 27.

**`health_number_settings`**: one live row per user (natural key `{}`, like `tobacco`; a second phone's first row is rekeyed onto it). `blood_sugar_left_out` with `blood_sugar_left_out_on` (HN8, ruling 9: **no reason column**, by design), and `glucose_unit`, `hba1c_unit`, `cholesterol_unit` (the remembered unit per number; null means the market default). In `core-scoring` the old `hasDiabetes` input is now `bloodSugarLeftOut` (same behaviour: the component is unmeasured, never zero).

**The entry checks live in one file:** `packages/core-health-numbers/src/consts/healthNumberRules.ts` (units per type, conversion factors, decimals, the block and confirm bands of ruling 2, the urgent-line types of ruling 4, default units per market). A physician's change touches that file only. The server enforces structure, not bands. `validateHealthReading(input)` is pure: it parses the number pad text ("5,4" too), rounds to the unit's decimals, returns every problem by field (`blocked` carries `suggestedUnit` for "Change to {unit}"), and for an unusual but possible value returns `confirm.lines` (`urgent`, `remeasure`, `doctor`). The bands are never shown, scored or used to label a value. Why a new package and not `core-scoring`: these are not scoring values (ruling 2), and the lab flow and the entry screen both need them. Trade-off: one more package.

**Sync rules** (both tables, the same machinery as every edit table):
- **Last write wins** per record, by server time; a local unpushed change wins over a pulled copy unless the pulled copy is a delete (5.3, 5.3.1).
- **`health_number_settings`: last write wins per field** (RF-251, 31 Dec 2026). Its fields have nothing to do with each other, and a whole row from a phone that was offline undid another phone's "Leave blood sugar out", or brought an old one back.
  - A change queues the sync fields, the fields it changes and those that already wait. The flag and its date always go together. The server keeps what a record doesn't name; for a new row the flag's default is "counts" (`20270117200000`).
  - While a change waits, `getSyncRecords` gives the same fields. So when a second phone's first row lands on the server's row and a newer edit waits, only that edit moves on. On the phone it is laid over the server's record (`applyRekey`), only for the tables in `changedFieldsTables` (`health_number_settings`, `profile`, `checkins`, `weekly_answers` and `tobacco`).
  - After a restore of the server (5.3.12) the whole row goes, also when a change waited: the server may have lost the row, and the change alone would make one without the other choices. Then the old rule holds once: last write wins for the whole row.
  - **`profile` works the same way** (RF-252 and RF-217, 31 Dec 2026; `changedFields.ts` in `platform-storage`). The server needed nothing new: every profile field may be empty, and "Hide my weight numbers" is off by default. Two rules are its own. A value that is only repeated, such as an answer setup shows again, isn't sent: it could be older than what another phone sent since. And "Delete my health information" takes the wheelchair answer out of a waiting change instead of sending it empty, so an answer given on another phone after the deletion stays. The untouched copy of the setup answers (6.3) goes up when the download found no profile in the account, with only what the person answered. Another phone in setup can still reach the server first: the copy is then applied to that profile, and what was left empty clears nothing there. If both answered the same question, the last one to reach the server wins.
  - **`checkins` works the same way** (RF-312 part 1, 2 Jan 2027). Before, a phone that hadn't downloaded the day replaced the other phone's answers with its old or empty ones. The server needed nothing new: a field without an answer is null by default. Five rules are its own:
    - The day always goes along: it finds the other phone's row.
    - A "Yes" to the foods we limit and its list always go together, or the server refuses the list. So do the mood and its tags. So someone who changes only the tags on a phone with an older mood sends that mood too.
    - Sleep times still say themselves whether they changed (`sleepWireFields`). Laid over the server's record they count as still to be sent only if the waiting change names them, or they would later replace a night confirmed on another phone.
    - Sleep times that wait alone (RF-227) are no change of the row: a restore sends the whole row.
    - Two phones that answer the same question: the last one to reach the server wins. A number of drinks has its own rule (5.3, the server's part).
  - **`weekly_answers` works the same way** (RF-321, 2 Jan 2027). Before, one answer, or "Save my week", sent the whole week, and a phone that hadn't downloaded the other one's answers replaced them with its old or empty ones. The server needed nothing new: every answer may be empty. A cleared answer goes as empty. Three rules are its own:
    - The week always goes along: it finds the other phone's row.
    - The number of days with others and "How much of this was by phone?" always go together. The share was answered for that number of days; otherwise one phone's share would stand next to the other's number. So someone who changes only the share on a phone with an older number sends that number too. "Save my week" goes alone. All other answers have nothing to do with each other.
    - A whole week that an older app left waiting still goes whole, once.
  - **`tobacco` works the same way** (RF-326, 2 Jan 2027; `changedFieldsOf` in `tobaccoRepository.ts`). Before, a waiting change of "smoking at home" sent the whole row and removed a quit plan just made on another phone. The server needed nothing new. Its own rules:
    - Status, quit date and "When did you stop?" always go together, and the products with them, also when they didn't change: a new plan, a moved date, Stop, another answer. The plan was made for those products; next to products that "I used to" on the other phone emptied, someone who only vapes would count as smoking ([Dr. Fatima's ruling](../compliance/rulings-2026-12-27.md)).
    - Products changed alone go without the status, so they never stop or move a plan. The answer date and "smoking at home" each go only when they changed.
    - Accepted: a product change is lost if the other phone's plan, Stop or moved date reaches the server after it. It shows in Profile and can be corrected there. Of two different statuses the last one to reach the server wins.
    - A changed copy from setup that wins over the account's answer (6.3, rule 6) sends what differs from that answer, by the same rules. Without an answer in the account the copy goes whole.
    - A whole row that an older app left waiting still goes whole, once. Accepted: before accounts open only the team's phones can have one.
    - Small limit, accepted (Hirao, 2 Jan 2027): a change made while the whole row is still waiting or being sent (the very first row, or a row sent again after a server restore) goes whole too. It can replace another phone's plan only if that plan reaches the server before this change is sent. The next change sends only what changed.
  - **A log and the check-in, the phone's part** (RF-312 part 3, RF-267 PR 3, 2 Jan 2027; `saveLogIn` in `checkInRepository.ts`, phone migration 32). It needs the server's part to be live first.
    - The log and what it fills in are stored in one transaction: both or neither. If it fails, the confirm page says that the meal wasn't saved.
    - Only the groups of the new log go (`logGoodGroups`, `logLimitGroups`), never the day's older list. A second log that waits joins them. An own answer to that question takes them out again: it is the whole answer.
    - `drinks`, `drinksFromLog` (also empty) and `drinksSeen` always go together. `drinksSeen` is the number shown before the first change that waits, -1 for none. To a number from a log, on any phone, a log adds only what it changes in this phone's own total. A number the person gave stays. The same number, tapped, is sent too, but no past score follows.
    - The two lists and `drinksSeen` are only in the waiting entry in `sync_outbox`, in no table. So the export doesn't have them, and every delete that removes the entry removes them.
    - A change made during a push leaves out the groups the server has just taken, and its `drinksSeen` becomes the number that was sent. If the day moves onto the other phone's row in that push, the log also shows in that row at once.
    - After a restore of the server: section 14 of 5.3.12, PR 2, choice 7.
    - Migration 32 downloads the check-ins once more, as a complete download, because the older app left the mark out. Small limit (Hirao, 2 Jan 2027): a log number from before the update has its mark only on that phone. If no change of it waits, the download takes the account's row, without the mark. The number then counts as the person's own, and a later log of that day no longer adds to it. Accepted: it concerns only days logged before the update, the number stays as it was and can be corrected in the check-in, and only team phones have such an app. If a change of it waits, it goes with its mark and `drinksSeen` -1, so the mark stays (Hirao, 2 Jan 2027). One rare cost: if another phone has the same number and the person lowers theirs before the first sync, the higher one stays.
  - Left as it is: a field that was being sent when the person changed another one is sent once more. A change of the same field on another phone in those moments loses. An app from before this still sends whole rows.
- **Tombstones:** a delete is `deleted = true`, final, and keeps no content: the triggers empty every column except `id` and the sync fields, on both sides (5.3.5). A late edit from another phone can't bring it back.
- **Export:** both tables, live rows only, on the phone (`exportLocalData`) and the server (`export_user_data`). The reading's value, unit as entered, date, source, target answer and date saved; nothing the person can't see in the app (no bands, no check results).
- **Delete my health information:** both tables are `health` on the phone (`localTableClasses`) and `erase_with_health` on the server; the flag and the remembered units go too (ruling 6).
- **Erase lists:** account deletion removes both through the registry; the sign-out wipe deletes the database. Both tables are behind the health consent and the health epoch, like every health table.

**Tasks (round 27):**
- Gunduz, about 1.5 days: `healthNumbersRepository` and `healthNumberSettingsRepository` in `platform-storage` (each write queued in the outbox in the same transaction), the wire records in `platform-sync`, the pulls in `createAppSync`. Renumber the phone migration to 14 if `create_focus_days` merges first.
- Sulaman, about 3 days: the entry screens and the lab confirm cards on `validateHealthReading`, the confirm sheet with `confirm.lines`, the leave-out switch, default units from `defaultUnitsByMarket`.
- Malik, about 0.5 day: pgTAP `35_health_numbers_entry` in CI; the export and delete check of ruling 6 on two phones.

#### Blood pressure from the health app: the storage rule (2b, RF-39; 27 Dec 2026, Hirao; phone storage built 31 Dec 2026, Gunduz; not switched on)

Built on Dr. Fatima's [rulings, sections 5 and 6](../compliance/rulings-2026-12-27.md). **Decision: the same `health_numbers` table with a third source, `health`. The numbers stay on the phone that read them; the account gets the times, the answer, the source and technical details (record and device ID, last change, deleted flag), never the numbers.** The score needs no value (spec 6.5), and raw Health samples never go to the server (5.2, review HC4). Trade-off: a second phone, or a new one, shows the reading without its numbers unless its own health app has it from the last 30 days. Confirmed by Dr. Fatima, 27 Dec 2026 ([rulings 6.1](../compliance/rulings-2026-12-27.md#61-hiraos-storage-rule-accepted-27-dec-2026)).

**What is saved**
1. Every answered reading stays. The import never changes one.
2. Of the unanswered ones, only the newest, and only if it is newer than the latest answered or typed blood pressure. When a newer one arrives (imported, typed or answered), the older unanswered one goes.
3. Both phones read the last 30 days (`coverageDayCount`), at each load and on a return to the app. Never without a valid health agreement, or while the Health import floor blocks reading.
4. **The same reading** means: measured less than 60 seconds apart (`copiedReadingMaxGapMs`), whatever the numbers. The import skips a reading that is already saved, from this phone or another. On a phone without its numbers it fills them in, on that phone only.
5. If two phones saved the same reading offline, the answered row stays; with two unanswered rows, the one measured later, or at the same moment the one with the higher `id`. Two answered rows both stay, and the usual order decides. **Between two readings from the health app this is one fixed order for every phone, in any time zone** (changed 1 Jan 2027, before it was the lower `id`; against a typed reading the day still counts, and that depends on the phone's time zone): "the same reading" can link a to b and b to c but not a to c, and then two phones with only a part of the readings could each remove the one the other kept.

**The time, not the health app's ID.** Both phones give an ID (`uuid`, `metadata.id`), but it belongs to one record in one health app. Another phone, or a second app that wrote the same reading, can have another ID. The time is the same on both, and it is an instant, so a flight doesn't move it. Trade-off: a second real reading within the same minute is blocked too.

**Deleted**

| What happened | The row | Can it come back? |
|---|---|---|
| Deleted in our app | A tombstone that keeps `measured_at` and nothing else: the "deleted here" mark | No, on no phone, except for the known limit below (offline for more than 30 days). Older and newer readings still arrive |
| Replaced by a newer one, or a double | A tombstone without `measured_at` | Yes, if rule 2 allows it |
| Deleted in the health app, answered ones too | A tombstone without `measured_at` | Yes, if a health app still has it: as a new reading without an answer |

- **"Deleted in the health app"** follows the weight rule (5.3.4 H4): this phone has the numbers, the time lies in the range that was read and after the floor, and no reading is within 60 seconds. A read with pages left (Health Connect, more than 20,000 readings) counts as failed. Android: the permission is granted. iPhone: the same reading has another blood pressure.
- **The mark needs no table of its own.** The server removes tombstones after 30 days, and by then the reading is outside the 30 days the phones read. A test ties the two numbers together. After a server restore the marks stay longer (5.3.12, with the restore fix). The phone keeps its own until a health erase or a wipe.
- **An answer or a download without a mark never removes this phone's mark.** Another phone can have replaced the reading before our deletion arrived, so its tombstone has no `measured_at`. The phone then keeps the time it has (`onUpdate` in `healthNumbersRepository.ts`). The queued deletion is dropped with that tombstone (a delete wins, `mergePage`), so the phone puts the mark on a new tombstone of its own and queues it in the same transaction (`resendMarks`). The other way round, a stored tombstone without the time takes it from a later download.
- **A reading the server no longer has** after a full download is no deletion by the person: it goes here without a mark. A mark the server no longer has stays.
- **Marks are applied after every pull,** also when nothing was read: a live imported reading within 60 seconds of a mark goes, an answered one too. A delete wins (5.3).
- **Known limits:** if one phone replaces an unanswered reading while it is being answered on another phone, online or offline, that answer is lost. A phone that was offline for more than 30 days can bring back a deleted reading that it had saved but not sent. If two unanswered readings were measured within hours of each other in time zones far apart, and the date of a typed reading falls between them, both unanswered ones can go; the typed one stays, and no answer is lost (Hirao, 1 Jan 2027: accepted).

**The score** (`latestHealthNumbers`, `savedReadings.ts`). The rules in `core-scoring` are built (C3, 31 Dec 2026): `inTargetRange: null` is a reading without an answer, `measuredAt` the time from the health app. The phone storage gives both (D1, 31 Dec 2026).
- **Past days** (8.1 of the scoring spec): an unanswered reading that arrives, is replaced or is deleted marks no day. One answered on this phone or another marks the days from the answer, also where this phone already had it without an answer.
- A reading without an answer is skipped, so the latest answered one decides until it is 12 months old. A typed reading always has an answer. A new unanswered reading never starts a rescore of past days.
- `saved_at` of an imported reading is the import time, and the first answer sets it to the time of that answer. So an answer given today never counts on an earlier day (`savedBy`). Later edits don't move it.
- Within a day the order is `measured_at`, or `saved_at` when there is none, then `id`. The check-in day of an imported reading comes from `measured_at` in the same way (`readingDayFor`).
- An imported reading's time and numbers can't be changed, only the answer. The question is asked only where the numbers are shown.

**Server** (Gunduz): migration `health_numbers_from_health` with rollback and its own pgTAP file, with the next free numbers, after RF-238 (`20270115100000`, pgTAP 50).
- `source` also accepts `health`, for blood pressure only. New column `measured_at timestamptz`: required on a live `health` row, null on every other live row, and allowed on a tombstone.
- On a live `health` row `value` and `value_secondary` must be null, so the server refuses the numbers, and `in_target_range` may be null. Every other live row keeps today's checks.
- `measured_at` isn't emptied on a tombstone, so it isn't in `private.tombstone_content_columns`; test 19 lists it with this reason. `sync_push` and `sync_pull` don't change.
- The rollback refuses while there is a `health` row or a mark. The server goes live before the phone part.

**Phone** (Gunduz; built 31 Dec 2026 as phone migration **27**, `health_numbers_from_health`; nothing calls the import yet):
- `health_numbers` is rebuilt, as in `health_numbers_saved_at_live`, with the same columns and checks (`date_set_on` of RF-238 too), `measured_at`, and two columns that never sync: `imported_value` and `imported_value_secondary`. A tombstone empties these two. A pull or a push answer must not touch them (test).
- The migration deletes `cursor.health_numbers`, so rows an older app skipped are downloaded again. Where it existed, it first sets `fullPull.health_numbers` to `[]`, as `health_numbers_date_set_on` does (RF-238).
- `healthNumbersRepository.settleImported(readings, options)`: everything above in one transaction, with the erase guard of RF-131. It leaves `date_set_on` empty (Dr. Fatima, 28 Dec 2026, rulings-2026-12-27.md 6.1 point 6: the policy names what the account gets, and an entry day isn't in it). For a reading with `measured_at`, `readingDayFor` takes the check-in day of that time, never of the import. If that isn't enough after a change of time zone, the policy line changes first. Test: measured at 00:30 and imported at 09:00, the reading counts on the day before. `deleteReading` keeps `measured_at`. The service is `healthBloodPressure.ts`, like `healthWeight.ts`; it will be called in the same place. It reads through `createFlooredHealthAdapter` with `isWanted`, so a closed floor or a failed check is an error and never an empty health app.
- **"Replaced", a double and "deleted in the health app" send `measured_at: null` by name.** A field left out would keep the server's time, and the server would take the row for a mark.
- `listReadings` still gives the typed ones only. The imported ones have their own `listImportedReadings`, and `answerImported` for the answer, so no screen shows them before 2d.
- **A newer import waits while the reading is open** (Q-H8, this phone only). While the page of an unanswered imported reading is open, the app passes its ID as `openReadingId`. `settleImported` then neither replaces that reading nor saves a newer one. When the page closes, for any reason, the ID is cleared and the import runs once more. Nothing is lost, because each import reads the last 30 days. A deletion in our app or in the health app, "Delete my health information" and turning the health agreement off never wait.
- **The open reading goes because of another phone: replaced or deleted?** Replaced = it had no answer, its row is now a tombstone without `measured_at`, and a live blood pressure is saved that is newer (in the order the score uses) or was measured less than 60 seconds apart (the same reading, saved by both phones). The app compares with the time it read when the page opened, because the tombstone no longer has it. Everything else is a deletion. The check runs after the whole pull is saved, and when "Save" finds the reading gone. The small read for it is `whatBecameOf`. Known limit: deleted in the health app on the other phone while a newer one is saved looks like "replaced". What the page then shows: [health numbers 7.1](../design/health-numbers.md).
- **The reader** (C1, #609): `readBloodPressure` in `HealthAdapter` and in both adapters returns every reading of a day with `measuredAt` and both numbers and takes the time of "Delete my health information" (`since`), as `readWorkouts` does; and `canReadBloodPressure`, like `canReadWeights`.

**Export and deletions**
- **Export:** live rows only, unanswered ones too. The phone's part has the numbers, time, source and answer; the server's part has no numbers. Marks are never in it.
- **"Delete my health information" and the account deletion:** remove rows, numbers and marks. The floor keeps older readings from coming back.
- **An erase taken over from the account** (`takeOverHealthErase`): imported readings measured up to the erase go, answered ones too. Typed ones stay, as today.
- Never shared with buddies, never sent to AI.

**Tasks, about 4.5 days**

| Who | What | Days |
|---|---|---|
| Gunduz | Server migration, rollback, pgTAP | 0.5 |
| Gunduz | Phone migration, repository, wire record, export, both deletions, service | 1.5 |
| Sulaman | Score rule and spec 6.5 with cases (Hirao reviews), the call at load and on return | 1 |
| Sulaman | The unanswered reading in the list and the answer screen, in 2d | 1 |
| Malik | Two phones: same reading, delete, replace (also while its page is open), offline; both deletions; export | 0.5 |

**Before it is switched on:** the policy lines that say "only the date" (HC4). Sections 5.1 and 5.2 of this page change in the same pull request.

### 5.3.8 Answers: rolling back phone migration 13, and reminder cancels per sync (5 Dec 2026, Hirao)

**(1) Rollback for phone migration 13 (`create_focus_days`). Decision: forward-only** (now the general rule for every phone and server migration: 5.3.10)**. If we must undo it, we ship a new migration that removes it; we never ship an older app.** `runMigrations` refuses a database newer than the app (`databaseNewerThanApp`), and the stores don't downgrade an installed app, so a down migration on the phone could never run.
- The undo migration, written only if needed: drop `focus_days` and its two triggers, delete its outbox entries and its `cursor.focus_days` and `fullPull.focus_days` keys. Leave `focus.counts_from` in place: it is nullable and nothing reads it after the undo, and dropping a column with a CHECK means a table rebuild for no gain.
- Order: the phone undo ships first, then the server rollback (`20261216100000_focus_days.down.sql`). The other way round, phones keep pushing `focus_days` to a table with no sync mode and the outbox sticks.
- Trade-off: the counted days on the phone are lost; the server's copies go with its rollback. Before launch that is dev data only.
- Owner: Gunduz, about 0.25 day if it is ever needed, with a test that 13 plus the undo leaves the schema of 12 (plus `counts_from`).

**(2) About 60 reminder cancel calls per sync. Decision: `syncReminders` diffs against what is actually scheduled, and the app calls it only when its inputs change. Gunduz builds the package change; Sulaman the call site.**
- Today `syncReminders` cancels every id the plan could use over the 14-day horizon that isn't planned (14 days × the reminder kinds, about 60 native calls), then re-schedules every planned one, on every call. Each is a bridge call into expo-notifications.
- Fix in `platform-notifications` (Gunduz, about 0.5 day): `LocalNotifier` gains `listScheduled(): Promise<ScheduledReminder[]>` (`getAllScheduledNotificationsAsync`, one call). Cancel only scheduled ids that are not planned; schedule only planned ids that are missing or whose day, time or text changed (compare a fingerprint stored in the notification's `data`). A normal pass makes 1 call; a change makes a handful. `memoryNotifier` and the tests follow.
- Call site (Sulaman, about 0.25 day, `apps/mobile`): call `syncReminders` on the triggers listed in its comment, not after every sync pass; after a sync pass only when a pulled check-in or weekly review changes today's or this week's state.
- Trade-off: we trust the OS list of scheduled notifications. If the OS drops one, the next pass schedules it again, which is the behaviour we want.

### 5.3.9 Writes only through `sync_push`, and how to change it later (RF-15; 6 Dec 2026, Hirao)

**What RF-15 did** (migration `20261224100000_writes_through_sync_only`, PR #236):
- `authenticated` keeps SELECT on synced tables but loses INSERT, UPDATE, DELETE and TRUNCATE, so the Data API can only read.
- A new role, `sync_writer` (no login, not BYPASSRLS, a member of `authenticated`), holds the INSERT and UPDATE grants. Every policy written `to authenticated` applies to it unchanged, including owner checks, decision 44 and the events consent check.
- `public.sync_push` is `security definer`, owned by `sync_writer`.
- `postgres` is a member of `sync_writer` with `INHERIT FALSE, SET TRUE`. It can act as `sync_writer` only by switching to it explicitly; it does not hold its rights by default.

**Rule for every later migration: a `create or replace function public.sync_push` must run as `sync_writer`.** Since RF-15, `postgres` is not the owner of `sync_push`. Because its membership has no INHERIT, Postgres does not treat it as the owner either. A plain `create or replace` therefore fails with "must be owner of function public.sync_push" (SQLSTATE 42501). That is the error CI showed on #236 before the reorder. The pattern:

```sql
grant create on schema public to sync_writer;   -- CREATE OR REPLACE needs CREATE on the schema
set role sync_writer;
create or replace function public.sync_push(...)  -- same signature, security definer, search_path as now
  ...;
reset role;
revoke create on schema public from sync_writer;
-- Grants and the comment: run while still `sync_writer` (before `reset role`), or as postgres with a
-- temporary `grant sync_writer to postgres with inherit true` that is then set back to inherit false.
```

- **The same applies to** `alter function public.sync_push ...`, `comment on function public.sync_push` and `grant`/`revoke` on it.
- **Rollbacks** that hand `sync_push` back to `postgres` first run `grant sync_writer to postgres with inherit true` (see `rollbacks/20261224100000_writes_through_sync_only.down.sql`).
- **Do not "fix" the error** by making `postgres` a superuser-like owner again or by turning INHERIT on permanently. The point of INHERIT FALSE is that a migration or a service-role session cannot pick up `sync_writer`'s write grants by accident.
- **Other functions that write synced tables** (`erase_my_health_data`, `delete_user_data`, the account-deletion functions) keep their current owners. They are called as `service_role` or are `security definer` as `postgres`, and RF-15 did not change them.
- **pgTAP guards:** `05_sync_push_pull` checks that `sync_push` is security definer and owned by `sync_writer`. `24_writes_through_sync_only` checks that `authenticated` has no write grant on any registered table. A replacement that forgets the role fails CI at migration time; one that changes the owner fails 05.

### 5.3.10 Migrations are forward-only, on the phone and on the server (17 Dec 2026, Hirao; RF-73)

This generalises 5.3.8 (1), which was written for phone migration 13 only. It applies to every migration from now on, phone migration 14 onwards included.

- **Phone (`packages/platform-storage/src/consts/migrations.ts`).** No down migrations. `runMigrations` refuses a database newer than the app (`databaseNewerThanApp`) and the stores don't downgrade an installed app, so a down step could never run. The data isn't wiped: the app asks the person to look for an update (`needsUpdate`, section 11), offers no deletion, and the answers open again after an update. To undo a phone migration, ship a **new, higher-numbered migration** that removes or reverses it, with a test that the schema after the original plus the undo matches the schema before the original (apart from anything deliberately left in place, as `focus.counts_from` in 5.3.8). Never edit or renumber a migration that has shipped in a build.
- **Server (`apps/backend/supabase/migrations/`).** Also forward-only in normal operation: a fix is a new migration. Every migration still has its rollback, `supabase/rollbacks/<migration>.down.sql`, for an emergency undo by hand (the RF-15 rehearsal in 13.5 step 8, and #364's `20261230100000_account_deletion_retry_no_gateway_key.down.sql`, are the pattern). `apps/backend/scripts/test.sh` fails when a rollback is missing, and CI's "Database tests" checks that each rollback undoes its migration (section 12). A new server migration takes the next name after the last one in the folder (the names are a sequence written as dates, one day apart); `supabase migration new` would stamp today's date and sort before existing migrations (H-12).
- **Order when a change touches both.** Undo on the phone first, then the server rollback, so phones never push to a table that has lost its sync mode (5.3.8 (1)).
- **Trade-off.** Data the undone migration held is lost on the phone; after launch that is real users' data, so a phone undo needs the same review as a new feature migration.

### 5.3.11 Family tab: cheers, invites and the phone's copy (F10; 22 Dec 2026, Hirao; server PR 1 built, the rest planned)

Full design, gaps and build plan: [F10 Family plan](f10-family-plan.md).

**Built in PR 1** (`20270104100000`, `20270104100100`; pgTAP 37 and 38; `scripts/test-buddy-locks.sh`): consent per link, the sharing floor (`buddy_sharing`, `all`), both directions end together, the 30-day purge, the health "no" trigger and the focus-area allow-list. `buddy_shared_status()` returns `link_id, last_day, score, checkin_done, focus_progress_days`, one row per link with something to show, and only while both directions are active. Check-in is true or null, and no focus days is null, so "not done" looks the same as "not shared". Steps are Part 2.

- **Family is not sync.** The phone reads `family_overview()` and replaces its stored copy in `sync_state`. Changes are separate server calls, and work with the health consent off, except turning an item on.
- **Why not `sync_pull`:** it doesn't report hard deletes (a buddy who deletes their account would stay on the phone), and it stops when health information is off, when Remove and Block must still work.
- **Cheers** are four fixed ids, checked on the server, one per buddy per check-in day, kept 7 days.
- **Sharing consent becomes per buddy and item**, with a required version, and ending a link ends both directions. `buddies` is out of `sync_push` and `sync_pull`; only the Family functions write it.
- **A health-data "no" turns every sharing item off on the server**, by a trigger on `consents`, whatever phone it came from. Turning health on again restores nothing. A new required version of the health consent only pauses sharing until the person answers.
- **Order on the phone:** waiting offs, removes and blocks are sent before anything else in a pass, and no health "yes" or health row is pushed while one is unsent.
- **Export:** a function of its own names every Family field, so a token, a decline, an ended link or another person's account id never gets in.
- **No push in the first F10 release.** Cheers show in the app and through the tab dot (RF-110).

### 5.3.12 After the server is restored from a backup (RF-231; design, 27 Dec 2026, Gunduz; reviewed by Hirao and Dr. Fatima; server part in PR 1, phone part in PR 2, rehearsal with phones in PR 3)

**The problem.** A phone reads "the server doesn't have this row" as "it was deleted". After a restore it means "the server lost it". The phone then deletes its good copy, and never sends what the server lost. An old "yes" can also come back, because the runbook replays deletions but not withdrawn consents.

**The idea.** Every restore gets a random id. A phone sends the id it knows with every request. If it is not the current one, the server refuses before it looks at any row. The phone then queues, in one transaction, everything the server stamped after the backup, moves its download positions back, and saves the new id. After that it is a normal sync pass. The server compares the original stamps, so the newest version wins, whichever phone comes first.

**Scope: the old database can still be read.** With it, the server has every answer again before any phone returns, also for someone who signed out or lost the phone; only events are not copied (section 4) (Hirao, 27 Dec 2026, after the review of PR 594). **"No newer row is lost" holds only if all of it can be read.** With a table left out (section 7) it holds only for rows that a phone still has. The old database is also the only source for erases, deleted accounts and withdrawn consents that no phone can tell us about. **Without the old database, or a deletions log kept outside it, the restored server is not opened.** Phones go on working on their own until then. That case is a later item (section 12).

Assumes RF-225 (5.3.1) is merged. **PR 1 and PR 2 must both be merged before the first build that leaves the team** (section 2). This is a written gate.

#### 1. Words

- `restored_to`: the backup's moment, entered by the operator.
- `since`: `restored_to` minus 24 hours. The margin covers long transactions and a mistake with a time zone. It cannot revive a purged row: a tombstone is purged only after 30 days, so a row stamped less than 24 hours before the backup was still in it, live or deleted.
- **Original stamp:** the `updated_at` the server gave a row before the restore. It is the server's clock, so two phones' stamps can be compared.

#### 2. How a phone finds out

- New table `private.server_restores (id uuid, restored_to, since, restored_at, markers_end_at, left_out)`. No user data. A random id, not a counter: a counter could repeat after a second restore from an older backup.
- `sync_push` and `sync_pull` get `p_restore_id uuid default null`. Null means "I know of none".
- If a restore exists and the id is not the latest one, the request is refused with `PT410`, `server_restored`. This is the first check after sign-in, before the health epoch, the consent and the rows. The detail gives the current id, and the id and `since` of **every** restore. The list never expires.
- An id the server doesn't know is refused too when it has no restore at all (`current` is null). Then it was restored and opened without the preparation, and refusing is what protects the phone's rows. The phone changes nothing and tries again at the next pass.
- The phone keeps the ids it knows as a list in `sync_state` (`server.restores`, the current one last). It takes the restores it doesn't know and uses the earliest `since`. A list is needed because a restore from an older backup can also lose earlier rows of `server_restores`.
- **The id is read once per run**, in `beforeRun`, in the transaction that reads the health epoch (`createHealthEraseGuard.begin`), and stays the same for the whole run.
- **An answer that comes after another pass followed the restore is not stored** (Hirao, 28 Dec 2026, review of #600). The full pass and the consents-only pass can run at the same time. An answer from before the restore is about rows the server has lost since: a row stored now would never be sent again, and a change that still waits would be taken as sent. So every guarded write of a pass compares the latest known restore id with the one from its start. If they differ, it writes nothing and throws `restoreFollowed`, and the pass runs again, as after an erase. A pass that follows the restore itself starts again anyway and isn't stopped.
- **An app that doesn't send the argument** gets the same refusal once a restore exists. It loses and deletes nothing, but it doesn't sync, so a withdrawn consent on it doesn't reach the server until the app is updated. That is acceptable only because no such build has left the team.

#### 3. What the phone does, in one transaction

1. **Waiting changes stay.** Every waiting `update` becomes an `insert`, parked ones included (they stay parked). The server already treats an `insert` of an id it has as an update, so the change is stored whether the server lost the row or not. Without this it would be answered with `dropped`.
2. **Rows to send again.** Every row with no waiting change and a stamp after `since` is queued as an `insert` with its original stamp. Tombstones too, and before live rows: another phone may still have the row live. The phone does not work out what the server has; the server decides (section 4).
   - A stamp ending in `Z` is the phone's own: the app stopped between "the server has it" and "store the server's copy". Such a row gets `since` plus 1 ms as its original stamp. It fills a gap and beats a row from the backup, but never a version a phone knows the stamp of. A test must check the two stamp formats.
   - **A weight the person deleted** (`health_daily.weight_deleted`, 5.3.4 H4) goes without an original stamp, so it always counts. The server never takes that mark away, but after a restore it may have lost it. With a stamp the mark could lose to another phone's offline change that came first, and the deleted weight would be back. The mark is final: no weight from the health app is taken for that day again, in normal sync too. So there is no newer version it could wrongly beat. A typed weight is in `periodic_answers` and isn't touched. A weight, and a day whose weight was replaced, keep their stamps.
   - The held onboarding copies (`tobacco.copyPending`, `profile.copyPending`) are left out. They settle after the pull, as today. The copies of tobacco, profile, `setup_answers` and `review_days` are always queued as inserts with the original stamp `1970-01-01T00:00:00+00:00`. **The stamp is sent only once a restore is known**; then the copy fills a gap and never beats a real answer. It is what tells a waiting copy from an answer: a real change empties it, and following a restore keeps it. A profile copy the person edited has none: it counts as new (RF-217). Copies queued by builds before this have none either (team phones only).
3. **Consents** have their own rule (section 5).
4. **Download positions.** Every table's cursor becomes the earlier of itself and `since`. The phone already has everything older, so no full download is needed.
5. **The restore ids are saved.**

Then the pass starts again. The order stays: market, consents, then the rest; push, then pull. Nothing in the recovery deletes a row.

**Where the original stamp lives.** A new nullable column `sync_outbox.original_stamp`. `enqueueSyncChange` sets it to null when it replaces an entry, so a new edit counts as new. In the request it sits beside the record, never inside it.

**A removed night.** A new nullable column `checkins.sleep_cleared` (phone migration 22) is set when the person removes the times a night had, or by the server's answer. New times or a delete empty it. Whenever the phone sends empty times for such a night, the record has `sleepCleared: true`, so the server doesn't fill the night from an older row. It is never `false`, and a night that never had times is never sent as cleared: that would remove a night another phone confirmed.

**What is really deleted.** A row stamped before `since` and missing on the server follows today's rules (`dropped`, or the clean-up after a full pull). If the phone comes back more than 29 days after the backup, its cursor has expired and a full pull runs. The clean-up is then safe: everything after `since` was pushed first, and waiting inserts are left alone.

#### 4. Which version wins

Every accepted write gets a new `updated_at`, or other phones would not download it. So the original stamp must be kept apart, or the first phone back would win with an older version.

- New table `private.restored_row_stamps (user_id, table_name, record_id, original_stamp, stored_at)`, written when a re-sent row is stored.
- A stamp is never taken as later than now. A stamp on an `update` is refused as `invalid`: it would win without a comparison.
- **The version of a stored row** is its `original_stamp` if `stored_at` still equals the row's `updated_at`. Otherwise it is `updated_at`.

| A re-sent row meets | Result |
|---|---|
| no row with this id | stored, tombstones too |
| a tombstone | the tombstone stays |
| a live row, and the re-sent one is a tombstone | deleted (delete wins) |
| an older version | the re-sent one is stored |
| the same or a newer version | nothing is written, except a night (below); the phone gets the stored row |
| another live row for the same day (natural key) | the same comparison; the answer is `rekeyed`, with the row that won. If this phone's delete of that row still waits, the winner replaces it and nothing is queued (below) |

**A re-sent row that lands on a row whose delete still waits on this phone** (Hirao, 28 Dec 2026, review of #600). Without a newer edit here, `applyRekey` discards the delete, removes the re-sent row (`mergeInto`), stores the winner and discards the pushed insert last, in this order. The delete goes first, or the store takes the winner for a waiting edit and marks its night unsent. The insert goes last, or a stop leaves a tombstone that no pull replaces. Nothing is queued, except the store's own sending of a night the account doesn't have: queued as a new edit, the winner would lose its original stamp and beat a newer version on another phone. An edit made during the push still moves onto the row, as an update.

So with phone A on version 2 and phone B on version 3, version 3 wins in either order. A new edit made after the restore beats both. A waiting offline edit carries no original stamp and wins as the last write, as always.

**A check-in that loses still gives its night** (Hirao, 27 Dec 2026, after the first rehearsal with phones). A check-in is one row, but another phone may have answered only the mood, later, without ever having seen the night. The whole older row then loses, and the night with it. So for `checkins` the server fills the stored row with the loser's sleep times, or with its "cleared" mark, and nothing else:

- **Only if the stored row has neither** times nor the mark, is live, and is for the same day. A tombstone is never filled, and an older night never replaces a stored one.
- **The row keeps its version** (in `restored_row_stamps`), or the fill would make it look newer and a later correction would lose. It gets a new `updated_at`, so other phones download it.
- **A phone says that a night was cleared:** `sleep_cleared: true` with empty times. The server used to mark only a night it had itself, but after a restore it may have lost that night. A phone can't take the mark away; only new times do. "No times" without the mark counts as nothing, because it may mean that there never were any.
- **The same for a row that wins** (review of PR 594): a row sent again without times and without the mark leaves a stored night alone. Its other empty answers do count. So the order in which the phones come back doesn't matter. An ordinary edit without an original stamp still clears the night.

**Rows of the old database** (Hirao, 27 Dec 2026). The server is closed, so an old row stamped after `since` is never older than the one in the backup. The preparation copies it exactly as it was, with its old `updated_at`, tombstones and `sleep_cleared` included, and gives it no new stamp. Original stamps from an earlier restore are copied too. For the phones that means:

- A phone that sends the same version changes nothing: the stamps are equal.
- An edit that was never sent has no original stamp and wins, as always.
- A `Z` stamp (section 3) loses to the copy.
- Two rows may have exchanged a day, or passed one on. A unique index is checked row by row, so the copy works in two steps, in one transaction: first every row whose unique values change lets go of them, then every row gets its final values (section 7, item 4).

The comparison above is still needed: for left-out tables, and for a phone that is on an older version.

**Rows the preparation or a migration changes.** Both set `updated_at`, so an old row from the backup would look newer than a phone's later edit. So right after the restore, **before the migrations**, the operator saves the id and `updated_at` of every row stamped after `since` (`scripts/save-restored-stamps.sql`, plain SQL: the restored database may be older than the functions). The preparation then looks for every synced row stamped after `since` whose stamp isn't the saved one, before it copies anything in. Its original stamp is the saved one, or `since` if none was saved.

- **`since`** is right for a row without a saved stamp: it was older than that, and phones send nothing older again. It is also safe when the operator enters a time that is an hour late. With `restored_to` instead, the backup's old row would beat an edit from that hour.
- An edit from before the erase can't bring the wheelchair answer back: `keep_erased_wheelchair` already refuses it from a phone with an older health epoch.

**By kind of table:**

| Kind | Rule |
|---|---|
| Edit tables, natural-key tables, `score_snapshots`, `user_settings` | The table above |
| `health_daily`: a day whose weight the person deleted | Sent without a stamp, so it is stored whatever the server has. From then on the trigger keeps it |
| `health_numbers`: the mark of a blood pressure deleted in our app | Sent without a stamp too, so a tombstone without the time never beats it. A replaced one keeps its stamp |
| Rekeyed ids | The phone already uses the server's id. A new `rekeyed` answer is handled as today |
| `consents` | Section 5 |
| `events` | Waiting ones are sent. Events already sent are not kept on the phone, so the ones after the backup are lost. Accepted: they are statistics |
| `buddies`, sharing consents | Phones don't own them. The runbook copies them |
| `consents` in the copy | Triggers off, so `decided_at` and `updated_at` stay as they were. No step gives a decision a stamp |
| Subscriptions | Come from the store provider again |

**Tombstones ("markers") must live longer.** A phone may return months later with a live copy of a row that another phone sent again and that was then deleted and purged. It would bring the row back. So the purge of markers pauses while a row in `server_restores` exists. Dr. Fatima's conditions (27 Dec 2026):

- **Only for tables whose markers are emptied** (5.3.5). `extras` is left out: its markers keep `extra_type`, which is content, and no phone holds that table yet. `profile`, `user_settings`, ended buddy links, events and AI counts keep their normal purge.
- "Delete my health information" still removes the health markers and the `restored_row_stamps` of the rows it deletes. **Rows that it keeps keep theirs** (the profile, settings, review days), or a newer version on a phone that comes back later would lose. Account deletion removes everything.
- **Why the profile's stamp matters most:** the erase clears the wheelchair answer and so gives the profile a new time. Without the stamp, a newer height on a phone that comes back later would lose. It holds the row id, the owner and two times. After a restore the erase writes the profile even when there was no wheelchair answer, so the stamp doesn't show who had one. A phone that hasn't heard of the erase can't bring the answer back (`keep_erased_wheelchair`). The stamp ends with the marker pause.
- Markers stay out of exports, buddy views and statistics.
- **Every restore records an end date** (`markers_end_at`), at most 12 months later. Nothing happens by itself on that date. **Before it passes, stopping later phones from reviving rows must be built.**

#### 5. Consents

The runbook copies every decision from the old database. The phones send theirs too, so a decision that was missed there still arrives.

A consent row on the phone keeps the phone's decision time, not the server's stamp, so `since` can't be used. It isn't needed: decisions are never changed or deleted, and sending one twice stores it once.

- **Every "no" on the phone is queued**, whatever its date.
- **A "yes" is queued only if it is in force on the phone**, and no "no" that ends it was written later (by time and by order of writing; for AI reading, a health "no" counts too). A late "yes" that was ended could count again.
- All of them, waiting ones included, are queued again in the order they were recorded, so RF-225's correction of future times keeps the order.
- They go before every health table: `firstTables` already does this.

**A "yes" that was still waiting is sent, also if a "no" from another phone arrived here since** (Hirao, 28 Dec 2026, review of #600). It is a real decision, so it isn't dropped. With RF-225 alone, one dated ahead by a fast clock could then count over that "no". This happens without a restore too, and RF-226 settles it: the "yes" keeps the `made_after` of when it was given, the "no" its arrival time, so the "no" counts. **Gate: RF-226, server and phone, is merged before any build leaves the team.** Its pull request tests this case through a restore, once with the "no" copied from the old database and once with it sent again by a phone, and that `made_after` survives the queueing here.

#### 6. A phone with a higher health epoch than the server

The runbook copies the epochs, so this should never happen. If it does, an erase was lost, and the server can't repair it by itself. Erasing would be wrong: someone may have used another phone for months since. Two different erases can also have the same number.

- **The rule: refuse, delete nothing.** A push or pull of a table that goes with the health information is refused with `PT412`, `health_epoch_ahead`. It is not tried again by itself and nothing is parked. The app then runs its consents-only pass, as after `consent_required`, so consents and the market still go both ways.
- **What the person sees:** this phone keeps all its data and works, but its new health answers don't reach the other phone. There is no message today. Sign-out counts them as not sent. No new screen is built for a case the runbook rules out; the refusals are watched after opening.
- **Every refusal writes a log line** with the user id and both epochs (`health_epoch_ahead user=... phone=... server=...`). It is a log line because the refusal undoes any write to a table. An alert on it stays on for as long as a restore row exists.
- **How the phone gets going again:** support, with the person.
  1. The person opens every other phone and lets it sync, so nothing there is waiting.
  2. The operator sets the server's epoch for that person to this phone's number (it is in the log line) and fills `erased_at` if it is empty. The command can only raise the epoch: a lower one would shut out the phones that already have the higher one. No health row is deleted on the server.
  3. This phone syncs. The other phones get `health_erased`, clear their copy, and download everything again from the server. Values that never sync (such as alcohol grams; sleep times too until PR 587 is merged) are lost on those phones.
  4. Rows from before the lost erase may be visible again. The person can delete them, or use "Delete my health information".

  This is why step 1 comes first: what waits on the other phones would be lost in step 3.

#### 7. Runbook

The steps and commands are in `apps/backend/README.md`, "Restoring a backup". In short: breach plan; close the server (Data API off, cron jobs noted and stopped, sign-ins off and all of them ended); save the old database in the same region, and **if it can't be read, stop** (section 12); restore; save the row stamps; apply **the migrations the old database had, and no newer ones**; stop the cron jobs again, because the restore and a migration can turn some on; load the old database into the closed schema `restore_old`: accounts, decisions, floors, erases, deletions, market, sharing and the original stamps whole, and of the synced tables the rows stamped after `since`, read back from what step 5 saved and never typed again (`private.restored_tables()` is the list; a new synced table is in it by itself); prepare; check; remove `restore_old`; start the cron jobs that were on before, and no others; wait one access-token lifetime; open.

**Sign-ins are off from before the copy until opening.** Auth works without the Data API, and `auth.users` comes from the copy, not from the backup: a change after the copy is lost. Turning a provider off stops new sign-ins, new sign-in codes and new accounts (Supabase's documentation and the source of Auth, read 28 Dec 2026; to check on staging). It doesn't end the sign-ins there are, and a code that was already sent still opens one. So the order is: sign-ins off; wait until the last code has run out; delete all `auth.refresh_tokens` and `auth.sessions` on the old server; wait one access-token lifetime; then the copy, if there is still no session (Hirao, 28 Dec 2026). By its source, Auth refuses a token whose session is gone; if staging shows it, the last wait can go. The restore brings back the sessions of the backup, so they are ended again right after it, and once more by the preparation.

`private.prepare_restored_server(<restored_to>, <left out>)` does this in one transaction. It refuses if `restore_old` is missing, incomplete, not marked as loaded or already used, or if the stamps were saved for another `restored_to`.

0. Removes from `restore_old` the rows of every account in the old `account_deletions`: a deletion that was still running may have left some.
1. **Erases again** for everyone whose old epoch is higher than the one in the backup. It compares epochs, not times, so a wrong `restored_to` can't miss an erase or delete rows added after an earlier one. The same rows as `erase_my_health_data` (one shared function).
2. **Deletes the data again** of every account in the old `account_deletions`, and of no one else. Their steps are emptied, so the hourly retry runs each one again. If the old log says the sign-in record was already deleted, it is deleted here too: a new account may have the same email address, and the copy would fail.
3. Records the original stamps of the changed rows (section 4).
4. **Copies** the rest with the old stamps: accounts and sign-in methods, epochs, erase requests, receipts, floors, market, consents, sharing, original stamps, and the synced rows stamped after `since`. It updates and adds; a row that is not in the old database stays. So a changed email stays changed.
   **Unique values first become free.** Otherwise one pair of accounts that exchanged an email address would stop the whole restore. In every table, a row whose unique values change is first marked as deleted (the live keys count live rows only), or, without that column, its unique values are emptied (`auth.users`), or, if they can't be empty, it is taken out and added again (`auth.identities`; no other table points to it). A new unique index that fits none of the three fails pgTAP 44.
5. Deletes the product events of everyone whose latest product decision is "no".
6. **Ends every sign-in:** deletes all `auth.refresh_tokens` and `auth.sessions` (Hirao, 27 Dec 2026). The backup brings back sessions that were ended after it (a sign-out, a lost phone), and which ones the host brings back isn't known. An access token that was already given out can't be ended, so the server opens no sooner than one access-token lifetime later. People sign in again; phones keep their data (5.3.3).
7. Adds the restore row, with the left-out tables.

**A withdrawn health agreement** (Dr. Fatima, 27 Dec 2026, for team builds): the answers the old server still had are copied, and the withdrawal with them, in the same transaction. So it is in force before the server opens: nothing is sent or taken, and "Delete my health information" works.

**A table that can't be read** may be left out, if it is a synced one. Erases, deleted accounts, decisions, accounts, market, sharing and stamps can't: then the server stays closed. The rows of a left-out table are those of the backup, and its old stamps aren't copied. `private.left_out_tables()` counts, for each, the rows and people known from the part that could be loaded, and everyone in the old database, because what can't be read can't be narrowed down. `check-restore.sql` prints it; it is no failure, because the founder decides. What to tell people, and counsel, is in the README.

**An account that is only missing from the old `auth.users` is never deleted.** Deleting a row there deletes everything of that person. `scripts/check-restore.sql` lists such accounts, and a person decides. If someone in the old database has its email address or sign-in method now, the preparation stops before it copies accounts and names the two user ids, never the address (Hirao, 28 Dec 2026). A person decides then too; the README says how to keep the account. The script fails unless every line of `private.check_restored_server()` is 0: rows from before an erase (not answers from setup, whose stamp of 1970 says nothing; the preparation erases by epoch), rows of deleted accounts, deletions not in the log, anything that differs from the old database (one changed answer is enough) or was not loaded from it, a sign-in from before the preparation, a consent or buddy link that only the backup has, product events after a "no", a missing restore row. It compares with `restore_old` itself, so that schema is dropped after the check, not by the preparation.

**Copied rows keep their old stamps**, because the triggers of these tables are off for the copy. (Only `auth.users` keeps its two, 8.1: we may not switch a trigger off there, and they let an account pass as it was.) The old `updated_at` is then the version, so the copied market needs no row in `restored_row_stamps`. Phones still download the copies, because their cursors go back to `since`. The triggers would also do harm here: an old health "no" would write a new sharing "no" with today's time, and switch off sharing that the person had turned on again later.

**To check on staging** (the local rehearsal can't show it):
- whether the Data API and the sign-ins stay off through a restore;
- whether the operator's role may end the sign-ins on the old server too, and whether Auth refuses a token whose session is gone;
- that only the newest sign-in detail works when one was changed between the backup and the copy of the old database;
- whether the operator's role may write to `auth.users` and `auth.identities`, and delete from `auth.sessions` and `auth.refresh_tokens`. If not, the preparation fails and the server stays closed;
- that a phone whose sign-in was ended keeps its data and goes on where it stopped after signing in as the same account (5.3.3). Everyone meets this, so support should know before opening;
- that the host encrypts the disks of the project that holds the old copy.

#### 8. When things go wrong halfway

| Case | Rule |
|---|---|
| The app stops before the phone's transaction ends | Nothing changed. The next pass is refused again and starts over |
| It stops after it | The queue is in the database. The next pass is a normal one |
| It stops after a push was stored but before the answer | The row is sent again with the same stamp: "same version", nothing is written |
| A second restore during the recovery | A new refusal. Entries still waiting keep their original stamp; rows already accepted have new stamps after the second `since`, so they are queued again |
| Another pass followed the restore while an answer was on its way | The answer is not stored, and the pass runs again (section 2) |
| Several restores missed | Once, with the earliest unknown `since` |
| A re-sent row is refused | Counted and parked, as today. The phone keeps it |
| A change was parked before the refusal, or before an error ended the pass | It is in the result of the pass that ends normally, once. The app acts on it (a refused review day goes) |
| The preparation fails | Its transaction is undone. The server stays closed |

#### 9. Load

Per phone: only the rows changed since the backup, about 10 a day, so about 10 rows for a daily backup and 300 for a 30-day-old one. One refused request, one push per table with rows, and one small pull for each of about 17 tables. That is about 35 requests, close to an ordinary pass. A phone that returns after 29 days does a full pull: about 25 pages for a year of data. Phones come back when people open the app, so the load is spread.

#### 10. Export, deletes and sign-out

| Action | On the phone (`server.restores`, `original_stamp`; `sleep_cleared` goes with its check-in and is left out of the export) | On the server (`restored_row_stamps`) |
|---|---|---|
| Export | Left out | Registered, left out: no content |
| Delete my account | Gone with the database | Deleted through the registry |
| Delete my health information | The ids stay; they aren't about the person. Queued health rows go, as today | The erase deletes the stamps of the rows it deletes (section 4) |
| Sign-out | Gone with the database. The next sign-in learns the id with one refused request and has nothing to send | Unchanged |

The sign-out warning counts the queue, so rows still to be sent again are in it.

#### 11. Accepted limits

**The rule for answers that the person deleted or removed** (Dr. Fatima, 2 Jan 2027; step 3 rulings, 3.2, limit 5): if a phone that knows about the removal comes back, even as the last one, the removal must win in the end. Where it doesn't yet, that is allowed for team builds only and is fixed with RF-320, before accounts open. If no phone that comes back and no database knows about it, no code can know it either, and it stays a limit of an emergency, on these conditions: the whole old database is used whenever it can be read; the founder decides before the server opens, after contact with counsel; the people it may concern are told before or at opening that an answer they deleted may be back and how to delete it again; and deleting it again works as always.

- **A table of the old database that can't be read.** Rows changed after the backup are lost unless a phone still has them, and deleted ones may be back. The founder decides before opening, and people are told (section 7).
- **A night cleared by an app from before the mark** can come back after a restore, if `checkins` was left out (with the whole old database the server has the removed mark): that app sends empty times without `sleep_cleared: true`, and they count as nothing (Hirao, 27 Dec 2026).
- **A row purged long before the backup, edited offline on a phone that never heard of the delete.** The edit is stored, so the row comes back. Dropping it would lose real edits of rows the server lost.
- **A row whose own stamp was never stored** (section 3, a `Z` stamp) gets `since` plus 1 ms. It doesn't beat a row in the backup that was edited within the 24-hour margin, even if the phone's was newer.
- **Two restores, and a phone that missed the first.** A row accepted after the first restore has a later stamp than that phone's version, even if the phone's was newer.
- **A deleted day filled in again, when a phone sends only the new row and a second one brings the delete later.** The new row may have landed on the old id, and then the delete wins. It needs an app that stopped between two downloads.
- **A night removed since the backup can come back**, if `checkins` was left out and the phone doesn't know the server's time of that day (section 14, PR 2, choice 2). Saying "removed" there could erase a newer night from another phone. An old night can be removed again; a lost one can't be recovered.
- **A removed night can come back through a third phone**, if `checkins` was left out. With the whole old database the server has the removed mark from the start, and the night stays removed. Without it: the phone that removed it returns last, a second one has already sent a newer answer without the night, and a third one with the older night fills it in between (Hirao, 27 Dec 2026). Allowed for team builds only, until RF-320. If part 2 of RF-320 doesn't solve it, Gunduz brings it back to Dr. Fatima before accounts open. The rehearsal's `left-out` run has a story that states this, and `complete` one that shows it stays removed.
- **A removed night and that day's newer answers are lost to a phone with older sleep times it never sent**, if `checkins` was left out and that phone makes two passes before the one that removed the night is back. Allowed for team builds only, until RF-320 (section 14, PR 2, choice 7). With the whole old database both stay as they were. The rehearsal has a story for each run.
- **An answer that the person removed after the backup comes back**, for example sleep times or a mood, if its table was left out and a phone that hasn't heard of the removal is back first with any waiting change for the same row. In the profile, weekly answers, health number settings and tobacco answers it comes back **also with the whole old database and in both orders**, and newer answers are lost the same way: the phone with the waiting change sends its whole row as new (`queueWholeRowsAgain`). Tried for the profile on the simulated server, the others by reading. Allowed for team builds only, until both parts of RF-320 (section 14, PR 2, choice 7). `serverRestore.test.ts` has a test that states this.
- **Weight and close people from two setups both stay**, if `periodic_answers` was left out and the phone whose own setup answers still wait is back before the one that sent the account's answers (Hirao, 27 Dec 2026). They are dated answers without a natural key, because an account may have many weights, so the server can't tell that they answer the same question, and an original stamp wouldn't help. With the same setup day, the one uploaded last counts in the score. The choices (alcohol, main focus) don't have this problem. With the whole old database only the account's answers stay, because the waiting phone downloads them and drops its own. The rehearsal has a story for each.
- **A deleted weight can come back**, if `health_daily` was left out and no phone that knows it comes back: another phone's weight for that day returns and stays. Until such a phone is back, the number also counts in the score. The person can delete it again. The same holds for any other deleted or removed answer that no returning phone knows about. This is the limit of an emergency in the rule above, also for Version 1 (counsel, with the restore plan).

#### 12. Later item: the old database is gone

Until this is built and decided, a server restored without its old database stays closed. Phones can't replace it: deleting an account wipes the phone, so nobody would tell the server.

It needs a **deletions log outside the database**: account deletions, health erases (with epoch and request id), withdrawn consents, **sharing turned off or ended, and changes of the consent floors**. User id where there is one, what, and when; same region; kept 35 days. With it come the open questions: what the server may do for a person whose phone hasn't sent its decisions yet, accounts created after the backup, and erases that get a random id instead of a number. Point-in-time recovery (a paid add-on; its documentation gives a loss of at most about 2 minutes) keeps the loss small, but doesn't replace the log.

#### 13. Rejected

- A counter instead of an id: it can repeat.
- The restore id in the answer only: a pass pushes first, so rows would be judged before the phone knows.
- A full pull on every phone, then comparing: many pages, a new clean-up step, and the same result.
- Sending again without the original stamp: the first phone back wins, even with an older version.
- Keeping the original stamp as `updated_at` for re-sent rows: phones that have already recovered are past it and would never download the row.
- The original stamp inside the outbox record: `applyRekey` compares records and would read a re-send as a new edit.
- A stamp column on every synced server table: 17 tables and the export change, for a rare case.
- Erasing automatically when a phone's epoch is higher: it can delete months of data (section 6).
- Limited sync for older apps: no such build exists outside the team.
- Detecting a restore from Postgres itself: a failover looks the same, and a loaded dump doesn't show.

#### 14. Order of work, files and decisions

**PR 1, server**
- `apps/backend/supabase/migrations/20270109100000_server_restore.sql` and its rollback: the two tables (row-level security on, no grants to app roles; `restored_row_stamps` in the registry); the refusal and the comparison in `sync_push` (written as `sync_writer`, 5.3.9) and `sync_pull`; `health_erase_conflict` (higher epoch); one erase helper, shared with `erase_my_health_data`; the pause in `purge_tombstones_batch`; `private.prepare_restored_server` and `private.check_restored_server`. The rollback is only for a server that was never restored.
- `apps/backend/supabase/tests/44_server_restore.test.sql`, and the function and table lists in `01`, `04` and `14`.
- `apps/backend/scripts/save-restored-stamps.sql`, `apps/backend/scripts/check-restore.sql` and the runbook in `apps/backend/README.md`.

**PR 2, phone** (after PR 587 is merged, which adds phone migration 21, and after PR 1 is live: a new app against an old server would not find the function)
- `packages/platform-storage/src`: phone migration **22** (`sync_outbox.original_stamp`, `checkins.sleep_cleared`; `main` ends at 20, and PR 587 adds 21), new `serverRestore.ts` (the transaction of section 3) and `knownRestores.ts`, `syncOutboxRepository.ts`, `consents.ts`, `healthEraseGuard.ts`, `types.ts`, `index.ts`.
- `packages/platform-sync/src`: `supabaseTransport.ts` (argument, two new error kinds), `types.ts`, `syncClient.ts`, `memoryOutbox.ts`, `index.ts`.
- `apps/mobile/src/sync`: `syncAdapters.ts`, `appSync.ts` (follow a restore and run again, in all three kinds of pass: full, consents only, send only).

**Rehearsal, server side:** `apps/backend/scripts/rehearse-restore.sh` runs the runbook's own commands with a real `pg_dump` on a local stack, without phones. By hand; CI runs the rehearsal with phones, which uses the same commands.

**PR 3, rehearsal with phones:** `apps/backend/scripts/test-server-restore.sh` (`pnpm --filter @tothe100/backend test:restore`), `apps/mobile/src/sync/serverRestore.integration.test.ts` and the CI job `restore-rehearsal`. Shared with the older tests: `apps/backend/scripts/lib/restore-runbook.sh` and `apps/mobile/src/sync/simulatedPhonesTestHarness.ts`. The script empties a database, so it works only on a stack it started itself, on this machine, with a project id nothing else uses; `test-server-restore-refusals.sh` proves what it refuses. **Two runs of the same stories, each on a stack of its own** (Hirao, 27 Dec 2026): `complete`, with the whole old database, and `left-out`, where none of the tables with answers could be read and the phones fill the gaps. **MOB-001 closes only when it passes.**

MOB-003 (an answer saved while a pass handles what the server sent could be lost, also in the clean-up) is fixed: since #587 each step is one transaction. Tests: `answerDuringCleanUp.test.ts` and `sleepTimesSync.test.ts`. MOB-002 is separate.

**Choices made while building PR 1** (accepted in Hirao's code review)

1. The row stamps are saved by a script of plain SQL before the migrations (section 4).
2. `restore_old` is dropped after the check, not by the preparation: the check compares with it (section 7).
3. If the old log says a deleted account's sign-in record was already gone, the preparation deletes it too. Otherwise a new account with the same email blocks the copy (section 7).
4. Only the migrations the old database had are applied before opening (section 7).
5. An unknown restore id is refused even if the server has no restore; `current` is then null (section 2). PR 2 must handle that.
6. An original stamp on an `update` is refused as `invalid` (section 4).

**Choices made while building PR 2**

1. **Deletes go before everything else in the queue**, also before waiting changes, not only before live rows (section 3). Otherwise a waiting new row for a deleted day lands on the server's old row, and the delete then takes both.
2. **Sleep times are sent once more** with every check-in that is sent again or waits. A check-in normally leaves them out while the account has them, and after a restore the account may not. "No night" is sent only with a row that carries the server's own stamp, because the server compares it; a change of another answer, or a row with a phone stamp, leaves it out. Otherwise it would remove a night another phone confirmed. Accepted limit: a night cleared since the backup can come back if the phone doesn't know the server's time of that day. Since choice 7 a waiting change no longer matters here, unless it has waited since before phone migration 32. That is possible only on a team phone, and the release check has the condition for those (`signOffGate.ts`; Dr. Fatima, 2 Jan 2027).
3. **Sleep times that wait alone** (RF-227) stay an `update`: they have no day, so they can't make a row. If the row itself is stamped after `since`, the whole row goes instead, and the answer queues the times again.
4. **A "yes" counts as ended** when a "no" is later or equal by time, or was written after it. When in doubt it is not sent.
5. **The phone changes nothing** when the current restore is one it knows but not its latest, or when the answer can't be read. As with an empty `current` (section 2), it tries again at the next pass.
6. The restore id and the original stamp are sent only when there is one. A run starts again at most twice; after that it is an ordinary failure.
7. **A check-in with a waiting change** (RF-312 part 3, 2 Jan 2027; for `checkins` instead of step 2 of section 3). A log or an answer gives the phone's row the phone's time, and with that time the whole row would beat a newer answer of another phone. So the entry keeps the server's time of the row it was made on (`sync_outbox.server_stamp`). If the server stored that version after `since`, the whole row goes first, under that time and with `drinksSeen` -2, and the changes wait behind it (`changes_after`). They follow in the same pass, before the download, and count as always. Older sleep times that the phone never sent (`sleepOnlyIfEmpty`) don't: they go in the next pass, about 2 seconds later, because they too make the day count as changed now. Otherwise the server still has the row, and the change alone is enough. An edit made in between changes only `changes_after`. Known limit, accepted for team builds only (Dr. Fatima, 2 Jan 2027; RF-320 before accounts open): once the change has arrived, the day counts as changed now. So a newer answer that only another phone still has is lost if that phone comes back later than this one. With the other order both stay. The same holds for answers that the person removed on the other phone, for example sleep times or a mood: if the backup still has them, they come back. Any waiting change of that day is enough, and so are those older sleep times. In weekly answers, profile, health number settings and tobacco answers, where the whole row goes, this can happen in both orders, also with the whole old database. Removed answers that come back must be fixed before accounts open, every kind, and no written decision can replace it (step 3 rulings, 3.2, limit 5). That needs both parts of RF-320. Part 1 (Hirao, 2 Jan 2027): when `sync_push` stores such times, the row keeps its version, as in `private.fill_night` (`restored_row_version` before, `save_restored_stamp` after), but only after a server restore, or `restored_row_stamps` would also fill without one. If this phone's row is itself newer than the removal, the times still stay. Part 2: the server remembers which fields changed since the restore, and takes the others, also the removed ones, from the newer row that is sent again; weekly answers, profile, health number settings and tobacco answers first send the whole row under its old time, then the change. Only part 2 stops a removed answer from coming back with another waiting change.

**Decisions**
1. **Markers kept longer than 30 days after a restore: decided by Dr. Fatima, 27 Dec 2026, yes,** with the conditions in section 4. They are in the retention table (compliance 3.4). Counsel and the founder confirm before accounts outside the team.
2. **The founder and Dr. Fatima, before the first account outside the team, not before building:** the rule that a server without its old database stays closed, and whether to build the deletions log and buy point-in-time recovery. Recommendation: yes to all three.

#### 15. Tests (each must fail without the fix)

**pgTAP 44**
1. After a restore, an unknown id and a missing id are refused before any row is judged, for push and pull. The current id passes. Without a restore, a missing id passes. The list has every restore and the right `since`.
2. Every line of the table in section 4, in both orders; a new edit beats a re-send; the same stamp writes nothing.
3. A re-sent tombstone is stored without content and blocks a later live re-send.
4. A natural-key row: the newer version wins, as `rekeyed`.
5. **Preparation stamps:** a profile whose wheelchair answer was erased again, and a row a migration changed, both lose to a phone's later edit, also when `restored_to` is an hour late. A changed row with a saved stamp keeps that one; an unchanged row gets none. The wheelchair answer stays empty. A copied market beats a phone's older one and loses to a newer one.
6. `prepare_restored_server`: erases by epoch, rows added after an earlier erase stay, deleted accounts (also when a new account has the same email), an account that is only missing stays, events after a product "no", a changed email, floors, sharing that was turned on again after a health "no". Days, email addresses and sign-in methods that two rows exchanged, or passed on in a row of three, are copied exactly, also when a new row takes the one that was left. An address or a sign-in method that another account has now is refused by user ids, without the address. It refuses without `restore_old`.
   **No phone returns:** a new day, an edit, a delete, a day that moved to another row and a cleared night are back with their old times; an original stamp from an earlier restore still counts. A phone with the same version changes nothing; an unsent edit wins. An erase and a deleted account stay gone, also when a row was left in the old database. A missing table or column is refused, by name; one changed row fails the check. A left-out table is reported and not copied; only synced tables can be left out.
   **Sign-ins:** none from the backup is left, and an old one fails the check. **Withdrawn agreement:** the rows are copied, refused to the phone, and can be deleted. **Decisions** are the same in every column.
   **Nights:** a row sent again that wins without a word about the night leaves it, in both orders and under either id; with the mark, and by an ordinary edit, it is cleared.
7. A higher epoch is refused for push and pull and deletes nothing; consents and the market pass. After section 6, step 2, both phones sync and no server row is lost.
8. The purge deletes no emptied marker while a restore row exists, but does in `extras`, and works as before without one. The end date can't be later than 12 months.
9. Registry, row-level security, export and both deletes for the new tables.

**Unit tests (phone)**

10. Audit probe B: after a restore, all three days are on both sides, on a quiet pass and after an edit.
11. Waiting updates, parked entries, tombstones, `Z` stamps, held copies, and a row stamped exactly at `since`.
12. Phone migration 22 keeps a full outbox and marks no night as cleared. A new edit empties `original_stamp`; `applyRekey` doesn't read a re-send as an edit.
13. Consents: a "no" of any age; no ended "yes", also with a clock that was ahead.
14. The app stops at each step of section 8; a second restore; two missed restores. The id stays the same during a run.
15. All three kinds of pass follow a restore. `health_epoch_ahead` parks nothing and still syncs consents.
16. Every synced table with a local copy is covered (a test that fails when one is added and forgotten).
17. Health erase, export and sign-out with a full re-send queue.
18. From the review of #600: a re-sent row that lands on a row with a waiting delete, with a stop after each step of `applyRekey`; a cleared night stays cleared when two rows are merged; what was parked before a restart, or before the settling is stopped, is in one result; the late answer to a push and to a download, in the full and the consents-only pass, after the other one followed the restore.

**Rehearsal** (its own temporary local stack with its own ports, so nobody's data is touched)

Phones A and B are the simulated phones of `twoDevices.integration.test.ts`: real sign-in, real sync functions, real phone database. The script takes a `pg_dump` of `public`, `private` and `auth`, lets both phones go on, and takes a second dump as the old database. It empties the tables, loads the first dump with triggers off, so the old stamps stay, and follows the runbook from the saving of the stamps.

19. Between the dumps, A adds, edits and deletes rows, B withdraws the health consent, and a second user deletes the account. After it: no lost row, no deleted row back, health shut, the account gone. In one story no phone returns: with the whole old database the server still has every answer, with its old time. Without the old tables it is back at the backup (section 11).
20. **Two versions:** both phones had version 2; then B saved version 3 and A didn't sync. A comes back first, B second. Version 3 wins on the server and on both phones. The same with B first.
21. **The check works:** the same as 19, but without `prepare_restored_server`. `check-restore.sql` must report it.
22. **Sleep times:** B confirmed a night, and C has only a waiting mood for that day, or edits a row sent again before its push. The night is on the server and both phones. A night cleared after the restore, or after the backup, stays cleared, also when another phone has older times it never sent.
23. **Setup answers:** a phone's own answer from setup (quit plan, profile, `setup_answers`, review day; for weight and close people see section 11) doesn't beat an answer the server lost, with either phone first. It may still wait for its first full pull, because the server holds the other one back, or be queued since before the restore.
24. **A higher health epoch** (section 6): the phone is refused, deletes nothing, and still syncs consents and the market. After support's steps both phones sync and no server row is lost.
25. **Signed out:** a phone with an unsent edit asks for a new token and gets none. It keeps everything, and after signing in again the edit arrives.
26. **The weight from the health app:** a weight A deleted stays deleted, also when B has a corrected one for that day waiting, with either phone first. A replaced weight stays replaced, and a typed one for the same day stays.

### 5.3.13 Two phones: which consent decision counts (RF-226; design, 27 Dec 2026, Hirao; revised the same day after Dr. Fatima's ruling; the server part and the phone part are built, not merged)

**The problem.** The latest decision counts, by the phone's time (5.3.1). Two phones that haven't synced can disagree. If one clock is wrong, an old "yes" can win over the last "no".

**The rule (Dr. Fatima, 27 Dec 2026).** A "yes" beats a "no" from another phone only if the phone that said "yes" had already received that "no". Otherwise "no" wins, and the two are marked "order unknown". **No clock decides between a "yes" and a "no" from two phones.**

**Said plainly:** a "no" also wins over another phone's *later* "yes" that it hadn't received. Someone turns health on today on phone B. Phone A was offline for a month with an unsent "no" and comes online. Health goes off on both phones, a dialog says why, and the person turns it on again. That is the price of never using health data after a last "no".

**This replaces "each phone sends its time and the server corrects".** The phone sends how far it had downloaded instead. That is a server time, so a wrong or changed clock can't falsify it. Correcting by the clock missed a clock that was put right before sending, and then the "yes" could win.

#### 1. What the phone sends

Two new fields in the consent record. `sync_push` and `sync_pull` don't change: they already pass on every column of the table.

| Field | What it is |
|---|---|
| `made_after` | How far the phone had downloaded `consents` when the person answered (the time in `cursor.consents`), read in the same transaction. It had every decision stored up to then. Null: it had downloaded none. **Text on the server**: ISO 8601 with a zone, stored with six decimals |
| `phone_decided_at` | The phone's clock at the answer, moved if needed to at least 1 ms after this phone's earlier answers (health and AI reading share one order). An earlier time that is missing or unreadable is skipped. Moving only `decided_at` isn't enough: the server orders one phone's answers by `phone_decided_at`, because it may have moved `decided_at` itself. **It never decides between two phones;** it only orders the answers of one phone. Text on the server, like `made_after` |

**An unreadable time never refuses a decision (Hirao's review, 27 Dec 2026).** As a timestamp column, a malformed value would refuse the row, and a "no" would be lost. So both columns are text, and the trigger reads them. Anything but a date and time with a zone (the whole cursor, a word such as "now", a date alone) is stored as null. A `phone_decided_at` that was sent but can't be read still brings the rule below, not RF-225: nothing counts as received because of it.

**No longer needed, so not built:** the time of sending, the corrected time, time spans and the 2 minutes. Between two answers that agree, the order changes no permission: at most an older text version counts, and then the person is asked again. For the record, `made_after` and the arrival (`updated_at`) are better than a corrected time: they are two server times, and the answer was given between them.

#### 2. The rule on the server

In `private.limit_decided_at`, after the per-person lock, for a decision that has `phone_decided_at`. Opposite answers are: the same purpose, or a health "no" and an AI "yes".

**A "yes" had received a "no"** if the "no" arrived at or before the `made_after` of the "yes", or if both are from the same phone (`device_id`) and the `phone_decided_at` of the "yes" is later than that of the "no". Missing or unreadable means not received. `decided_at` isn't used for this: the server may have moved the "no" behind another phone's "yes".

| What arrives | What it meets | Result |
|---|---|---|
| A "no" | Any "yes" | The "no" goes after every opposite "yes": **"no" counts**. Marked if the "yes" in force is from another phone and arrived after the `made_after` of the "no" |
| A "yes" | The "yes" is already in force | "Yes" stays. An older "no" that this "yes" replaced doesn't count again |
| A "yes" | One or more "no"s since the last "yes", and it had received all of them | It goes after them: **"yes" counts** |
| A "yes" | The same, but it had not received one of them | It goes before that "no": **"no" counts**, marked |
| An AI "yes" | A health "no" it had not received, also one that a later health "yes" replaced | It goes before that "no": AI reading stays off, marked. A health "yes" never turns AI reading on |

"After" is at least 1 ms, "before" at least 1 microsecond. RF-225's rules for future times and ties stay.

#### 3. The mark and the record

| Column on `consents` | On the phone too | Note on the column and in the export |
|---|---|---|
| `decided_at` | Yes | "The place in the order. Not a proven time." |
| `phone_decided_at` | Yes | "The time on the phone's clock, moved if needed to stay after this phone's earlier answers." If missing: "not known" |
| `made_after` | Yes | "The phone had received every decision stored up to this time." If missing: "Not known, and treated as none received." |
| `order_unknown_with` | Yes | "The order against this other decision is not known, so the 'no' counts." |
| `sharing_stopped` | No | "The sharing this 'no' switched off, at the time it arrived." |

- The mark is the id of the other decision. It is set once, on the row that arrives second, so no stored row changes. If several fit, it names the latest of the same purpose, or else of the other. The server sets it and ignores a mark sent by a phone.
- The answer, version and language stay as given. No "no" is ever written.
- Both phones learn it by the normal sync: the sender from the answer to its push, the other from its next download.

**When sharing went off.** Here an uncertain health "no" is one whose mark names a health "yes". Marked only because of an AI "yes" it hadn't received, it is clear as an answer about health, and it writes the sharing "no" rows as usual (Dr. Fatima, review of PR 1). An uncertain health "no" turns the switches off and writes no sharing "no". Today this would not be traceable: `buddies.updated_at` is overwritten by the next change, and the link is deleted later. So the health "no" gets the list of what it switched off (`sharing_stopped`: link id and item, no names), filled by the server when the row is stored. The time is the row's `updated_at`, from the same transaction. The mark is the neutral reason. It stays when the link is gone, is in the owner's export, and a buddy can't read it. A certain "no" keeps writing sharing "no" rows, as today.

**Who reads the result:**

| Reader | Change |
|---|---|
| `health_consent_ok`, `has_consent`, AI functions, product events | None: the order already says "no" |
| `stop_sharing_on_health_no` | No sharing rows for a "no" whose mark names a health "yes" |
| Phone, latest decision | It takes the server's time in **both** directions (today only an earlier one). Unsent decisions written after that one stay after it; their queued records don't change. **A marked "yes" never counts**, also before the "no" is downloaded |
| Phone, AI reading | A health "no" ends every AI "yes" that was on the phone before it. Such an AI "yes" leaves the queue |
| Both exports | The new columns, with the notes above in F15's format document |

**Never done because of an uncertain "no":** deleting health data, an erase, a higher health epoch, ending a buddy link. No code path does this today; a test keeps it so.

**Direct sharing decisions need nothing.** Turning on needs the internet and gets the server's time. A waiting "off" gets the time it arrives, so it already wins.

#### 4. How often people are asked again

| Situation | Asked again? |
|---|---|
| Two phones used daily | Almost never. Both sync when opened. Only if the two answers fall between two syncs |
| New phone or reinstall, the account's answer in force is "yes" | No, also if there is an older "no" |
| The account's answer in force is "no"; the person signs in first (link on the first screen), then says "yes" | No, with the change below |
| The same, but setup first, sign-in at the end | **Once.** The phone couldn't know of the "no" |
| A phone offline for a long time sends an old "no" | **Once**, on a "yes" given since. The rule wants this |
| New phone, "no" in setup, then sign-in; the account says "yes" | Health goes off on all phones. It is the person's newest answer, but the phone hadn't received the "yes", so the dialog shows |

**Two small changes remove needless asking:**
1. **After sign-in, before the first consent screen,** the phone reads all consent decisions of the account and keeps the position for the answers in setup. Without this `made_after` would be empty there, because nothing is downloaded before a first answer. It stores nothing else and ticks nothing. The Family plan needs the same read (PR 8b); it is built once, here. If it fails, the answer is saved without it and the person may be asked once more.
2. **Opening the health or AI text starts a sync pass.** Nobody waits for it. `made_after` is read when the answer is saved.

**As built on the phone (`consents.ts` in platform-storage):**
- `device_id` is always sent: storage fills in this phone's id when the caller has none.
- "In force" is read in one place (`latestConsentIn`, and `readHealthConsentFacts`): a marked "yes" is reported as not given.
- A new "no" takes a *refused* waiting "yes" of its purpose off the queue. One that was never refused goes up before the "no", as given. A "no" to health, also a downloaded one, takes off every waiting "yes" to AI reading.
- AI reading ends at a health "no" with a later time **or** one that reached this phone after the AI "yes". So an old "no" downloaded late can mean that AI reading is asked for once more.
- **A download that stopped between two pages** (`consents.hasMorePages` in `sync_state`): decisions of one server transaction share their arrival time, and a page can end between them. Until the last page is there, `made_after` is one to two milliseconds before the position. That can only lead to "no".
- **The read after sign-in** (`readConsentPosition` in `appSync.ts`): with no answer on the phone, a scheduled pass asks for `consents` only, sends nothing and discards what it reads. Dr. Fatima's conditions (27 Dec), each with a test in `consentOrder.test.ts`: only after sign-in and only the account that owns this phone's data; the position is kept only after a complete read, in `consents.readUpTo`, apart from `cursor.consents`, so the first download skips nothing; nothing is ticked or hinted; a slow or failed read holds nothing up, and `made_after` is then empty.
- **One phone:** "no", installed again, then "yes" in setup. Signed in before setup, the "yes" counts. Signed in at the end of setup, the phone couldn't know of the "no": health goes off and the dialog shows once.
- The pass at an open text is a normal request to the scheduler: 2 s later, once for several.

#### 5. `made_after` is empty, and after a restore

- **Empty means "it had received nothing".** Then "no" wins against any "no" in force from another phone. The rule holds.
- **Copied decisions keep their arrival times** (5.3.12, section 7), so what a phone had received stays provable. New columns are copied with the row.
- **The download position moves back** to `since`. A decision made before the next download claims less than the phone knew. That can only lead to "no".
- **A decision only a phone still had** is sent again with its fields, which is why the phone keeps them. It gets a new arrival time. A "yes" that had received it then looks as if it hadn't: "no" wins, and the person is asked once more. This needs a gap in the old database.
- **Section 5 of 5.3.12 stays.** A marked "yes" isn't in force, so it isn't sent again. Nothing is corrected, so nothing can be corrected twice.

#### 6. Older apps and release order

- **A decision without `phone_decided_at`** (an older app, or one saved before the update) follows RF-225 as today. So an old app's "yes" can still win by its clock. No such build may exist outside the team: **PRs 1 and 2 must be merged before the first build that leaves it.** This is a written gate.
- An older app ignores the new columns and shows health as off, without the dialog.
- A new app against an old server works as today.
- So either order is safe. Server first, so that the phone part can be tested against it.

#### 7. Asking again

**Health: one dialog on Home** (Halimat; `ConfirmDialog`, like `appLock.turnedOffNotice`), with one button, "OK".

- **When:** at once, if Home is in front when the phone learns it. Otherwise the next time Home is in front. Never over another task, app lock, onboarding or another dialog. The sync pass must have ended, so the "no" itself is on the phone; otherwise a new "yes" would lose again.
- **Checked just before showing:** for each marked pair of a health "yes" and a health "no" whose dialog was not closed yet, it shows if all three are true (Hirao, 28 Dec 2026):
  1. The latest health decision is a "no". It need not be the "no" of the pair: a phone can say "no" and then "yes" while another phone's older "no" is still unsent.
  2. No unmarked health "yes" other than that of the pair has a later `recorded_at` than the "no" of the pair.
  3. The latest "no" isn't known to come after the "yes" of the pair. Known means: from the same phone (`device_id`) with a later `phone_decided_at`, or its `made_after` is at or after the arrival (`updated_at`) of the "yes". Missing or unreadable means not known. This also holds when the latest "no" is the one of the pair, so one phone's late "yes" brings no dialog.

  Times are compared to the microsecond. The dialog also waits while the app is too old for the current text, because Me then says "Update the app".
- **Once per pair on each phone.** OK on one phone doesn't stop the other. OK and Back close it for good and store **no consent decision**, only the ids of the marked rows whose dialog was closed, in `sync_state` (`consent.orderNoticeSeen`; never synced or exported). Signing out and in again counts as a new phone.
- **The way back on** is the health row in Me, which opens the full current text.
- **As built:** text key `me.privacy.healthOff.answersDiffer`, because it can also show for someone with one phone (section 4). English approved by the founder and Dr. Fatima, AZ and JA by Dr. Fatima for team builds (27 Dec); **native review and counsel are still needed before outside accounts**. `readHealthAnswersDiffer` in platform-storage finds the pair; `useHealthAnswersDiffer` decides when; `HealthAnswersDifferDialog` is on Home. If another screen opens over the dialog, it goes and comes back with Home. If "OK" can't be saved, it isn't said again until the app restarts.

| Other question | Asked again |
|---|---|
| AI reading | At the next tap on an AI feature. The status is `needed`, so `aiConsent.changed` ("we've changed the text") doesn't show: no code, but a test |
| Product improvement | Never. Me shows it off |
| Sharing | When they open that buddy's sharing: `family.share.healthOff`, then each switch is off. Built with the Family screens |

After a new health "yes", AI reading and every sharing switch still show as off.

**Facts the text may rely on:**
- Two answers about health information differ, and the app can't tell which came last. They can come from one phone (section 4), so the text doesn't say "phones".
- So health information is off now, on every phone once it syncs.
- What was saved stays. It isn't used for the score or suggestions.
- It can be deleted, or health information turned on again, in Me.
- AI reading and sharing are off too, until each is turned on again. Name them only if they were on.

**It may not say:** which phone or when, that a clock is wrong, that the "no" was the last answer, or that everything has reached the server.

#### 8. Tests (each must fail without the fix, except where marked)

**pgTAP 47**
1. A "yes" that hadn't received the "no" loses, with clocks ahead, behind and right, in both orders of arrival. The "no" also wins over a really later "yes".
2. A "yes" that had received the "no" wins, with a clock a year behind and one a year ahead. One microsecond short of the arrival: it loses.
3. Several "no"s: the "yes" must have received every one since the last "yes".
4. A new phone's "yes" with an empty `made_after`: it counts when a "yes" is in force after an old "no"; it loses when a "no" is in force.
5. Same phone: "no", then "yes", sent together with an empty `made_after`: "yes" counts, no mark. Also when another phone's later "yes" had moved that "no". A refused old "yes" from a fast clock loses to the same phone's later "no".
   - An unreadable `made_after` or `phone_decided_at`: the decision is stored, and the "no" counts.
6. A "no" that had received the "yes" has no mark.
7. Health, AI reading and product improvement: the right mark, no extra row, the other row unchanged. Product events go.
8. Uncertain health "no": switches off, no sharing rows, `sharing_stopped` right and still there after the link is deleted; link active; health rows, epoch and erase requests unchanged. A new health "yes" restores neither AI reading nor sharing.
9. A certain health "no" still writes the sharing rows. A decision without `phone_decided_at` behaves as in pgTAP 42 (guards: both pass before too).
10. A mark or `sharing_stopped` sent by a phone is ignored.
11. After a restore: copied pairs keep their result; a "yes" sent again loses to a "no" it hadn't received.

**Unit tests (phone)**

12. `made_after` is the position at the answer. `phone_decided_at` is the clock, or 1 ms after this phone's latest earlier answer if the clock was set back; a missing or unreadable earlier time doesn't stop saving. With the clock set back in between: "yes", then "no", then the "yes" refused and sent again: the "no" counts. "No", then "yes": the "yes" counts. A "yes" refused before an app update, then "no": the "no" counts.
13. The read after sign-in gives setup answers their position; if it fails, the answer is saved without it. It stores no decision.
14. A new "no" drops a refused, waiting "yes" of that purpose from the queue. The phone takes a later server time; an unsent decision written after it stays after it. A marked "yes" doesn't count before the "no" is downloaded.
15. AI reading stays off after an uncertain health "no" and a new health "yes", also with a refused AI "yes" in the queue. The status is `needed`.
16. A decision sent again after a restore keeps its fields; a marked "yes" isn't sent.
17. The phone migration `consents_order` keeps every row and the queue.
18. The dialog: at once on Home, not over another task, once per pair, OK and Back store no decision, and "yes" in Me after it counts.
    - Shown, once on each phone: A "no", B "no" and then "yes", with A sent first, with right clocks and with B's clock five hours ahead. Also after a third phone's "no" that had not received the "yes", and when its `made_after` is one microsecond short.
    - Skipped: a newer "no" from the phone of the "yes", or from a phone that had received the "yes" (`made_after` equal to its arrival is enough); a new "yes", also when a "no" follows it; one phone's late "yes".
    - After OK, never again for that pair, also after a later "no".

**Two phones on the local stack:** tests 1, 2 and 4 with real sync, turning health on again after the dialog, and an older app's requests.

#### 9. Order of work

| PR | What | Files | Who |
|---|---|---|---|
| 1, server (small) | Four nullable columns with notes; the rule in `private.limit_decided_at`; `stop_sharing_on_health_no` | `apps/backend/supabase/migrations/20270112100000_consent_order.sql` and its rollback, `tests/47_consent_order.test.sql`, the column list in `tests/19`, `apps/backend/README.md`, the F15 export notes | Gunduz |
| 2, phone (medium) | **Phone migration `consents_order`** (three nullable columns); times in both directions; marked "yes"; AI rule; **when a new "no" is saved, a refused, waiting "yes" of that purpose leaves the queue** (today only an AI "yes" does); the read after sign-in; a pass when a text opens | `packages/platform-storage/src`: `consts/migrations.ts`, `consents.ts`, `healthConsentFacts.ts`, `types.ts`. `apps/mobile/src/sync`: `syncAdapters.ts`, `appSync.ts`. `apps/mobile/src/onboardingStore.ts`, `aiConsent.ts` | Sulaman |
| 3, dialog (small) | After PR 2 and the founder's yes to the text, in three languages | a hook and Home in `apps/mobile/src`, the locale files | Sulaman |
| 4, two-phone test (small) | The last block of section 8 | `apps/mobile/src/sync/twoDevices.integration.test.ts` | Malik |

**All four landed in one PR,** because the server part alone protects nobody and the two-phone tests need all of them. After the restore PRs, because PR 2 changes files they change. `supabaseTransport.ts` no longer changes. The phone migration takes the next free number on main when PR 2 is ready, so that it never has the same one as other open work. **RF-226 closes with it.** Dr. Fatima reviews PRs 1 to 3.

#### 10. Accepted limits

- **People are sometimes asked again though their "yes" was last** (section 4).
- **A phone that never syncs again** can't tell anyone about its "no". Until a phone syncs, the server doesn't know its "no".
- **A "no" the server refused** (an app fault) and got only after an app update counts as the last answer, even if the same phone said "yes" since.
- **Two answers from one phone** keep their order also when its clock was set back, because the phone moves the later time (section 1). A "yes" that reaches the server after this phone's own later "no" doesn't count, but it can be marked. Health stays off, as the person last said, and no dialog shows (section 7). Answers saved before this field have no time to compare. A "no" and then a "yes" within seconds, while the "no" is being sent, can lead to one more question.
- **`made_after` is what the phone had downloaded,** not what the person had seen.

#### 11. Decided and to confirm

**Dr. Fatima, 27 Dec 2026:** the rule; the notes on the columns and "not known" for a missing time; no sharing "no" rows, with a traceable time; the dialog at once on Home, once on each phone.

**The founder, 27 Dec 2026:** yes to the rule and to its price (an old, late "no" can turn health off until the person turns it on again), and yes to the text of the dialog:

> We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me.

**To confirm:**
1. **Dr. Fatima, in the review of PR 1:** `sharing_stopped` as the trace.
2. **Counsel, before accounts outside the team:** the rule and how it is recorded, keeping copies while health is off, whether the dialog must name AI reading and sharing, and the text in every language.

### 5.4 Account deletion, health-data deletion and export
- Export: the app builds a JSON file from the local database; when signed in, the `export-data` edge function adds the server's copy as a second section. The app shares the file and deletes it afterwards.
- Account deletion: the `delete-account` edge function deletes all rows, the RevenueCat subscriber and the auth user (and revokes the Sign in with Apple token); then the app wipes the local database and key (the same wipe as sign-out, 5.3.3); backups expire within 30 days.
- Delete my health information (decision 51): deletes the health tables on the phone and, when signed in, on the server (`erase_my_health_data`), keeps the account, settings and `consents` rows; other phones learn through a health epoch on sync. One request deletes once, however often it is sent (RF-129; `private.health_erase_requests`). A request that reaches the server late deletes all health data there, also what another phone added after the tap; what the asking phone added after the tap stays (Dr. Fatima, 22 Dec). If another phone's erase ran while the request waited, the request deletes nothing and the phone follows that erase (RF-132; [F15 plan, 5.3](f15-privacy-and-account-plan.md)). A sync pass or a Health read that is running when the erase happens can't store anything from before it (RF-131; same section).
- Full plan, edge cases and estimates: [F15 technical plan](f15-privacy-and-account-plan.md).

### 5.4.1 Account-delete retry after the token expires (1 Dec 2026, Hirao; founder approved the round)

**Problem.** Since #120, `delete-account` answers 200 `deleted` when Auth says the token's user no longer exists (`user_not_found`), so "Try again" after Sulaman's `unknown` state (#119, checklist A14) moves on to the phone wipe. That only works while the access token is still valid (about 1 hour). After that, Auth answers `bad_jwt` (and the gateway refuses the expired token before the function runs), the refresh token died with the auth user, and every retry gets 401. The user can't sign in again either. A second gap: supabase-js clears a session whose refresh is refused, and `accountDeletionDeps` then sees no user, takes the "no account" path and wipes the phone as if there were no server copy. That is right here only by luck; after a revoked session it would say "deleted" while the server keeps the account.

**Decision: a deletion receipt, checked by a separate read-only status endpoint.**

1. Before the first request, the phone makes a receipt: 32 random bytes, base64url (43 characters). It stores `{ receipt, userId, createdAt }` in secure storage under `tothe100.account-deletion-receipt.v1` (keychain / Keystore, this device only, outside the database because the wipe deletes the database). Only after that write succeeds does it send `delete-account` with `receiptHash` = lowercase hex SHA-256 of the receipt's UTF-8 bytes. If the write fails, nothing is sent and the state is `failed` ("nothing was changed" is true).
2. `delete-account` (still JWT-only, otherwise unchanged) passes the hash to `account_deletion_start`, which inserts it into `private.account_deletion_receipts` **after** `delete_user_data` and in the same transaction. So a receipt row exists if and only if that user's data was deleted. The row has no user id.
3. New edge function **`account-deletion-status`** (`verify_jwt = false`, POST `{"receipt": "<43 chars>"}`): hashes the receipt, looks it up with the service role, answers 200 `{"status": "deleted"}` or 200 `{"status": "not_found"}`. It changes nothing.
4. "Try again", and the app start, ask the status endpoint first whenever a receipt is stored. No JWT is needed for that question, so token expiry no longer matters.

**Why this option**

| Option | Verdict |
|---|---|
| **Receipt + read-only status endpoint (chosen)** | Works at any time after the request, with or without a session. The only new unauthenticated surface is a yes/no lookup by a 256-bit secret that only the phone holds. |
| Status endpoint keyed by user id or email | Rejected: anyone could probe whether a person had an account and deleted it. |
| Phone treats any 401 after a sent delete as "deleted" | Rejected: a 401 also comes from a revoked session (sign-out everywhere, password reset) or from a request that never arrived. The phone would wipe and say "deleted" while the server keeps the data: the mirror image of W9, and a false erasure confirmation (GDPR Art. 17). |
| Accept an expired JWT (check the signature, ignore `exp`) for an "already deleted" answer | Rejected: supabase-js may already have dropped the token; accepting expired tokens is a pattern we don't want to defend in a security review; it breaks on signing-key rotation. |
| Let `delete-account` itself accept the receipt without a JWT | Rejected: the endpoint that deletes stays strictly authenticated. A receipt can only ever read a status. |

Trade-off: one more edge function, one small table and a secure-storage key on the phone, about 2.5 days in all. In return, the retry works at any time and no answer the phone shows can be false.

**Security**
- **Nobody can trigger a deletion with it.** The status endpoint is read-only; `delete-account` still requires a valid user session, as today.
- **Nobody can probe.** The lookup key is a 256-bit random value held only by that phone: not guessable, not derivable from an id, email or device. The answer names no user. Both answers have the same status code and keys. The server stores only the SHA-256 of the receipt, so a database dump yields nothing that works against the endpoint (and a receipt only ever reveals "deleted").
- **Request hygiene.** Body limit 256 bytes, exactly one key, receipt must match `^[A-Za-z0-9_-]{43}$` (400 otherwise), POST only (405), store failure 503. Logs carry `account_deletion_status` with `found: true|false` or a code, never the receipt or the hash. No CORS headers (the phone is not a browser).
- **User link while the account is live (changed 2 Dec 2026, #142, Dr. Fatima's ruling 7.4 E; Dr. Fatima to confirm).** Before the delete is sent, the phone registers the receipt's SHA-256 with the signed-in account: `public.register_account_deletion(p_hash)` (authenticated, `auth.uid()` only) writes `private.account_deletion_requests (receipt_hash, user_id, created_at)`. So while the account exists, the hash **is** stored next to the user id. That row is in the deletion registry, so it is deleted in the same transaction as the account's data, which also writes the receipt row. After a delete, the receipt row again points at no one. It is never in Export (a hash of a secret only the phone holds), and never logged next to the user id. Only `service_role` can read it, through `account_deletion_request_found(p_hash)`. It follows the 30-day backup rule: a restore re-applies the deletion registry, so a restored backup can't bring back a deleted account's registration. Accepted by Dr. Fatima (receipt-registration check, section 5). Why the change: it lets `account-deletion-status` tell "account still there" (`pending`) from "account gone" (`not_found`), so a purged receipt can never make a phone keep data silently. The bullet below describes the receipt row, which is unchanged.
- **No user link on the server for the receipt row.** `private.account_deletion_receipts`: `receipt_hash bytea primary key check (octet_length(receipt_hash) = 32)`, `created_at timestamptz not null default now()`; RLS on, nothing granted to `anon` or `authenticated`. Read only through `public.account_deletion_receipt_found(p_hash bytea) returns boolean`, executable by `service_role` only. Kept 1 year, then purged by the existing daily pg_cron job (Dr. Fatima to confirm the period; a random hash with a date and no user id points at no one). Not in the export and deletion registry, like `account_deletions`.
- **Phone side.** Secure storage, this device only, never in backups, never logged. Each phone that starts a deletion has its own receipt (several rows per user are fine).

**Phone decision table (W9: never "nothing was changed" unless it's true)**

| Situation | Calls | Phase shown |
|---|---|---|
| First "Delete", receipt write fails | none | `failed` (true: nothing sent) |
| First "Delete", 200 `deleted` | `delete-account` | wipe, then onboarding |
| First "Delete", 503, or 4xx other than 401 | `delete-account` | `failed` (true: step 1 rolled back) |
| First "Delete", no answer | `delete-account` | `unknown` |
| Retry or app start, receipt stored, status `deleted` | `account-deletion-status` | wipe, then onboarding (no `delete-account` call) |
| Retry, status `not_found` | status, then `delete-account` with the **same** receipt hash (supabase-js refreshes the token if it can) | by that answer, as in the rows above |
| Retry, status `not_found`, then `delete-account` 401 | both | `unknown`, never `failed`: another phone may have deleted the account, and the session is gone either way |
| Retry, status call gets no answer or 5xx | status | `unknown` stays |
| App start, receipt stored, status `not_found` or no answer | status | nothing; nothing is deleted without a tap |

The start check runs once per app start when a receipt is stored, after the wipe-marker check (5.3.3) and before the scheduler's first pass, with a 5-second limit (on timeout, start as normal). A receipt whose `userId` is not this database's bound account (`syncedUserId`) is dropped without a call, so a reinstall that kept the keychain never wipes a different account. The receipt is removed after the account-delete wipe completes (after the wipe marker is cleared); if the wipe is interrupted, the marker finishes it and the receipt goes on that start.

**Fix in the same PR: "no account" must mean no account.** `accountDeletionDeps` decides `server` from the current session; it must use the bound owner (`syncedUserId`), as `healthEraseDeps` already does. Bound owner and no session (supabase-js dropped it): with a receipt, the status check decides; without one, the answer is `failed` with reason `auth` (true: nothing was sent), never a `noAccount` wipe.

**Server changes (Gunduz)**
- Migration: `private.account_deletion_receipts` as above; `account_deletion_start(p_user_id, p_apple_required, p_receipt_hash bytea default null)` inserts the hash after `delete_user_data` (`on conflict do nothing`), in the same transaction; `public.account_deletion_receipt_found(p_hash)`; purge line in the daily pg_cron job; rollback file.
- `delete-account`: accepts optional `receiptHash` (`^[0-9a-f]{64}$`, else 400 with `field: 'receiptHash'`) and passes it to `store.start`. Older phones without it behave as today.
- New `functions/account-deletion-status/` (`handler.ts`, `handler.test.ts`, `index.ts`) using the shared `readBodyWithLimit`, `json` and logger; `[functions.account-deletion-status] verify_jwt = false`, and an explicit `[functions.delete-account] verify_jwt = true`, in `config.toml`; wire format in `apps/backend/README.md`.

**Client changes (Gunduz in `platform-sync`, wiring in `apps/mobile`)**
- `platform-sync`: a `DeletionReceiptStore` port (`read`, `save`, `remove`) and a `createReceipt` port (random bytes and SHA-256 come from the app, so the package stays free of Expo); `createSupabaseAccountServer` gains `deletionStatus(receipt)` calling `account-deletion-status`; `deleteAccount` follows the decision table; a new `finishAccountDeletionOnStart` export for the start check. No new result kind: `unknown` already exists in the app (#119).
- `apps/mobile`: the secure-storage adapter (`expoSecureKeyStore` from `platform-storage`), `expo-crypto` for the receipt and hash, the start check in `_layout.tsx` next to the wipe marker, receipt removal in `createAppWipePhone`, and `accountDeletionDeps` on `syncedUserId`. `deleteAccountFlow.ts` needs no new phase; its `isServerDone` flag stays as a shortcut within one screen visit.

**Tests**
- Deno, `account-deletion-status`: 405; 413; 400 for a missing, extra, short or non-base64url receipt; `deleted` and `not_found` with a fake store; works with no `authorization` header; store failure 503; the logger never receives the receipt or its hash (assert on every logged value); same status code and keys for both answers.
- Deno, `delete-account`: a valid `receiptHash` reaches `store.start`; an invalid one is 400 and nothing runs; absent still works.
- pgTAP (new `15_account_deletion_receipts`): a start with a hash writes one receipt; a start where `delete_user_data` raises leaves no receipt (rolled back together); a repeat start with the same hash keeps one row; two hashes for one user are both kept; `receipt_found` true and false; the columns are exactly `receipt_hash`, `created_at` (allow-list, so a user id can't be added quietly); `anon` and `authenticated` can't select the table or execute `receipt_found`; a 31-byte hash is refused; the purge removes only rows older than 1 year.
- Vitest, `platform-sync`: the receipt is saved before `invoke` (call order), and a failed save means no `invoke` and `failed`; the request carries the SHA-256 of the saved receipt; every row of the decision table, including `not_found` then 401 giving `unknown`; the start check wipes only for `deleted` with a matching owner, drops a receipt for another owner without a call, and does nothing for `not_found` or a timeout; the receipt is removed only after the wipe; a bound owner without a session never gives `noAccount`.
- Vitest, `apps/mobile` (`deleteAccountFlow`, `privacyDeletionServices`): `unknown`, then "Try again" an hour later against a fake server that answers 401 to `delete-account` and `deleted` to the status, ends in the wipe and `onDeleted`; `not_found` then 401 shows the `unknown` copy, never the `failed` copy.
- Local stack (`scripts/test-functions.sh`): delete with a receipt, then `account-deletion-status` with no `Authorization` header answers `deleted`; a random receipt answers `not_found`; `delete-account` with the old token after the auth user is gone answers 401 (the original problem, kept as a regression marker).
- Malik (F15 test plan, new DA11-DA13): `unknown`, then a retry after more than an hour (short JWT expiry on the local stack) finishes the deletion; force-quit in `unknown`, reopen online: Welcome; reopen offline: Home as before, nothing deleted.

**Estimate.** Gunduz about 2.5 days (migration, rollback and pgTAP 0.5; status function and the `delete-account` change with Deno tests 0.5; `platform-sync` receipt flow, start check and owner fix with Vitest 1; app wiring and the local-stack script 0.5). Sulaman 0.5 day to review the app wiring and run the flow on a device. Malik 0.5 day (DA11-DA13). No new copy: the `unknown` texts from checklist item 7 cover every new path.

**Docs to update when it lands:** `apps/backend/README.md` (Gunduz); F15 test plan DA11-DA13 (Malik); compliance 3.5, the retention line for the receipt table (Dr. Fatima). F15 plan 6, 7 and 9 are updated with this section.

**Status:** server and `platform-sync` merged in #130 (Gunduz). The app does not use them yet; 5.4.2 is the build plan.

### 5.4.2 Deletion receipt in the app: build plan (2 Dec 2026, Hirao; founder approved the round)

Wires #130 into `apps/mobile` for Sulaman, next round. It also meets Dr. Fatima's condition in [checklist 9.5 item 1](../compliance/f15-consent-checklist.md) (the "delete pending check" after Not now must be built and tested before signed-in text leaves the team). **Decision: the stored receipt is the pending-check marker.** There is no second marker. A receipt exists only after an authenticated, confirmed delete was sent and the phone does not yet know the result. That is the condition the check needs.

**What #130 gives the app** (all from `@tothe100/platform-sync`'s `index.ts`): `createKeyValueDeletionReceiptStore`, `deletionReceiptStorageKey` (`tothe100.account-deletion-receipt.v1`), the `DeletionReceiptCrypto` port, `deleteAccountOnServer` with `receipts` (runs `decideAccountDeletion` for every answer), `finishAccountDeletionOnStart` and `createSupabaseAccountServer` with `deletionStatus`. The app never calls `decideAccountDeletion` itself and never re-implements a table row.

#### 1. Where the receipt is created and saved

- **Store:** `createKeyValueDeletionReceiptStore(expoSecureKeyStore)` (platform-storage: `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, not in iCloud or backups, not restored to another device). Key `tothe100.account-deletion-receipt.v1`, outside the database, because the wipe deletes the database.
- **Crypto:** `expo-crypto` (already a dependency): `randomBytes: (n) => Crypto.getRandomBytesAsync(n)`, `sha256: async (data) => new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data))`.
- **When:** `platform-sync` creates and saves it inside `deleteAccountOnServer`. The order is: online check, Apple sheet (when needed), **receipt saved, receipt hash registered** with the signed-in account (`register_account_deletion` through `boundRpc`, section 8; since #142), and only then `delete-account` with `receiptHash`. A failed save means nothing is sent and the result is `failed` (reason `receipt`). A failed registration removes the receipt and sends no delete: `offline` when there was no answer, otherwise `failed` (reason `auth` or `server`). Both are true, because nothing changed. The app adds one step **before** all of this: device authentication when app lock is on (section 7 below), so a cancelled prompt never leaves a receipt.
- **Owner:** `userId` in the receipt is the database's bound owner (`syncedUserId`, section 4), never the session's user.

#### 2. App-start check order

Everything runs in `openAppDatabase()` (`apps/mobile/src/onboardingServices.ts`) **before the database promise resolves**, so no provider or store ever opens a database that is about to be wiped:

1. `finishPendingWipe` (wipe marker, 5.3.3), as today. An interrupted account-delete wipe finishes here and also removes the receipt (section 5).
2. Open the encrypted database.
3. **Receipt check**, only when a receipt is stored: read the bound owner (`readBoundOwner(db)`, new, from `src/sync`), then call `finishAccountDeletionOnStart({ server, receipts: { store, owner }, wipe, now: () => new Date(), timeoutMs: 5000 })` (`now` is required since #142). If the phone reports no connection (`isPhoneOnline()`), skip the call (`notDeleted`) and don't wait for the 5 seconds.
   - `deleted`: the `wipe` given to it is `runLocalDataWipe({ ...wipeSteps(db), signOut, stopSync: noop }, 'deleteAccount')` (nothing is running yet), then `setItem(deletedNoticeKey, '1')` so onboarding screen 1 shows `deletedNotice` once (allowed by 9.5 item 6). Then open a fresh database and resolve with it.
   - `deleted` also covers status `not_found` (since #142): every receipt was registered with the live account and that registration goes with the account's data, so `not_found` means the account is gone (its receipt row was purged after a year, or another phone deleted it).
   - `stillPending` (new, #142): the status says `pending` and the receipt is older than 1 hour. The account still exists and the delete did not run. Resolve with the database as it is, keep the receipt, and **tell the person**: the root layout opens `/delete-account` at `unknown` (`unknownBody`), at most once per day (local key, see section 6). The data is never kept silently (ruling 7.4 E).
   - `droppedOtherAccount`, `notDeleted` (no answer, a time-out, offline, or `pending` for a receipt of 1 hour or less), `noReceipt`: resolve with the database as it is.
   - The check never throws out of `openAppDatabase`: any error counts as `notDeleted`, and the app starts as normal.
4. Then the root layout mounts the providers and `SyncProvider` starts the scheduler, as today. The first sync pass therefore always comes after the check.

The 5-second limit delays the first screen only when a receipt is stored and the phone is online. A status answer that arrives after the limit is ignored (the call is read-only); the next foreground check picks it up.

#### 3. "Try again" and the decision table

`DeleteAccountFlow.confirm` → `createAppDeleteAccountOnServer` → `platform-sync`'s `deleteAccountOnServer(account)`. With a receipt stored for this owner, `platform-sync` asks `account-deletion-status` first and calls `decideAccountDeletion({ kind: 'statusAnswered', trigger, answer, settled })`. The app's flow keeps `isServerDone` and `hadUnknown` as they are.

**Decision table for a status answer (as built in #142):**

| Status | "Try again" (`retry`) | App start or foreground (`appStart`) |
|---|---|---|
| `deleted` | wipe | wipe, `deletedNotice` |
| `not_found` (the account's data is gone) | wipe | wipe, `deletedNotice` |
| `pending`, receipt 1 hour old or less | resend `delete-account` with the **same** hash (`attempt: 'retry'`, so a 401 is `unknown`) | nothing (start as normal; the request may still be running) |
| `pending`, receipt older than 1 hour | resend, as above | `stillPending`: keep data and receipt, show `unknown` |
| no answer, 5xx, offline | `unknown` | nothing |

`not_found` no longer means "the delete never ran". Since registration (section 1), a never-run delete answers `pending`. Changes:

- **Remove `requestUnanswered`** from `AccountDeletionDeps` (`appSync.ts`) and the `offline → unknown` mapping in `createAppDeleteAccountOnServer`. With receipts, `platform-sync` already returns `unknown` for a request that left without an answer, and `offline` only when nothing was sent. Keeping both would be two sources for the same rule.
- **A fresh visit with a pending receipt opens at `unknown`.** `DeleteAccountContext` gains `hasPendingDelete: boolean` (from `platform-sync`'s new `hasPendingAccountDeletion`, section 8). The flow then starts with `hadUnknown = true` and phase `unknown`, so a person who tapped Not now and comes back sees the honest state, not step 1, and can never be shown `offlineBody` or `failedBody` (A14).
- **The status call never carries the user's token.** `account-deletion-status` has `verify_jwt = false`. The app's current caller refuses to send anything without a session (`signedOut` → 401), so a phone whose session died could never ask. Add `anonEdgeFunctionCaller = createEdgeFunctionCaller({ ...backendConfig, accessToken: async () => backendConfig.anonKey })` in `onboardingServices.ts` and route `account-deletion-status` to it and everything else to the session caller. This also keeps the request from linking the receipt to a user in gateway logs (Dr. Fatima's receipt condition: nothing links the hash to the user id).

#### 4. The `accountDeletionDeps` fix: the bound owner, not the session

Today `accountDeletionDeps` builds the server only when `auth.current()` has a user. After supabase-js drops a refused session, that becomes `server: null`, which `platform-sync` reads as "no account", and the phone wipes as if there were no server copy. New version, the same pattern as `healthEraseDeps`:

```ts
const accountDeletionDeps = async (): Promise<AccountDeletionDeps> => {
  await accountBinding()
  const owner = await state.get(syncedUserKey)
  return {
    server: backend && owner !== null ? createSupabaseAccountServer({ rpc: boundRpc(backend, state), invoke: boundInvoke(backend, state) }) : null,
    isOnline,
    receipts: deletionReceipts ? { ...deletionReceipts, owner, now } : undefined,
  }
}
```

- `AppSyncDependencies` gains `deletionReceipts?: { store: DeletionReceiptStore; crypto: DeletionReceiptCrypto }`. `openAppSync` passes it whenever a backend is configured; the phone-only build passes nothing and keeps today's path (owner null, server null, wipe only).
- **`boundInvoke` (new, next to `boundRpc`):** `delete-account` is sent only when the session's user is the bound owner; otherwise it answers `{ status: 401, data: null }` without a request. Without it, a phone bound to account A but signed in as B (the account-mismatch case, 5.3.3) would delete **B's** account, because `delete-account` acts on the JWT's user. On a first attempt the table makes that `failed` (auth), which is true: nothing was sent. `account-deletion-status` passes through unchanged (no JWT).
- Bound owner, no session, no receipt: the first `delete-account` gets 401 from the guard or the gateway, and the result is `failed` (auth). That is true, and never a `noAccount` wipe (E23). Copy: the existing `failedBody`. The person signs in again and retries.
- `createAppDeleteAccountContext` keeps `isSignedIn: server !== null`. It now means "this phone's data belongs to an account", which is what the signed-in words claim, even while the session is gone.

#### 5. Removing the receipt: in the wipe, not after it

`removeDeviceSettingsFrom` (`src/sync/localDataWipe.ts`) removes `deletionReceiptStorageKey` next to `appLockSettingKey` and both Welcome notices of an earlier wipe (RF-143); the wipe's own notice is set after it. `createAppWipePhone` needs no extra call.

This changes one detail of 5.4.1, which said the receipt is removed after the wipe marker is cleared. The reason for the change: `removeDeviceSettings` is part of `PendingWipeSteps`, so one line covers all four paths. Those are the in-flow wipe (`createAppWipePhone`), the start-check wipe (section 2), an interrupted wipe finished by the marker (`finishPendingWipe`), and a sign-out or account-mismatch wipe (a receipt for a database that no longer exists is useless). Removing it before the marker is cleared is safe. If the app stops in between, the marker finishes the wipe on the next start, and every step can run again. `finishAccountDeletionOnStart`'s own `remove` after its wipe then finds nothing, which is harmless. In `platform-sync`, `deleteAccountOnServer` already leaves the receipt to the app.

#### 6. The delete pending check after Not now (9.5 item 1)

After `unknown` → Not now, the receipt stays. The phone checks it in two places:

| When | What runs | On `deleted` |
|---|---|---|
| Every app start (section 2) | `finishAccountDeletionOnStart`, 5 s limit, skipped offline | Wipe inside `openAppDatabase`, `deletedNotice` once, Welcome |
| Return to the foreground, receipt stored | `AppSync.checkPendingAccountDeletion()` (new: `finishAccountDeletionOnStart` with `wipe: () => this.wipe('deleteAccount')`). At most once per 10 minutes, not while `/delete-account` is open (that screen owns the flow), skipped offline | The root layout sets `deletedNoticeKey`, calls `resetAppServices()` and `router.replace('/')` |

- **Why the foreground check too:** iOS and Android keep an app suspended for days, so "next start" can be a long time after Not now. Dr. Fatima's concern is a phone holding data for an account that no longer exists. The foreground check closes that gap at almost no cost: one read-only request, only while a receipt exists.
- **The check never drops the receipt silently** (replaces the earlier 1-hour settle rule, which Dr. Fatima rejected in ruling 7.4 E). The receipt goes only in a wipe, or when it belongs to another account. Three outcomes:
  - **Account gone** (`deleted` or `not_found`): wipe, then `deletedNotice` once.
  - **Account still there** (`pending`, receipt older than 1 hour; `stillPending`): keep the data and the receipt, and show "Delete my account" at `unknown` (`unknownBody`). "Try again" resends with the same hash.
  - **Can't tell** (offline, no answer, or `pending` for a receipt of 1 hour or less, since edge functions stop after a few minutes): start as normal and ask again next time.
- **How often `stillPending` is shown.** It comes back on every start while the receipt exists. The root layout opens `/delete-account` at `unknown` at most once per check-in day (04:00 boundary; key `tothe100.delete-pending-shown.v1` holds that check-in day, removed in the wipe with the other device settings; decision DR-F6 below). At other times, Me → Privacy → "Delete my account" opens at `unknown` anyway (`hasPendingAccountDeletion`). The foreground check follows the same once-a-day rule. The reminder is in the app only, never a notification. "Keep my account" on that state ends it (section 8, "As built").
- **Sync while a receipt is stored** runs as normal. If the account is gone, every RPC gets 401, which the transport already treats as not retryable. Nothing is pushed to another account (the binding is unchanged).

#### 7. What the app lock (Sulaman, this round) changes for the delete flows

- **Device authentication comes first.** "Delete" in the step 2 dialog runs the device prompt when app lock is on, then the Apple sheet, then the server call (other-screens 3; F15 plan 3). The receipt is made inside the server call, so cancelling the prompt leaves no receipt and returns to step 1 with no message. With an unanswered request (the `unknown` state), it returns to `unknown` and the receipt stays (RF-150). `DeleteAccountServices` (and `DeleteHealthServices`) gain `authenticate: () => Promise<'ok' | 'cancelled'>`, which answers `ok` when app lock is off. Whichever PR lands second plugs `platform-app-lock`'s authenticate into it. Until then, the receipt PR passes `async () => 'ok'`.
- **Once per screen visit.** Try again after `unknown`, `failed`, `offline` or `wipeFailed` in the same visit does not ask again: the person already confirmed, and the lock overlay re-locks the whole app after 60 seconds away anyway (decision 52). A fresh visit that opens at `unknown` (section 3) asks before its first server call.
- **The start and foreground checks don't ask.** They only finish a delete the person already confirmed and authenticated, and they show nothing from the database. A cold start with app lock on shows the lock overlay while `openAppDatabase` runs the check. If it wipes, the wipe removes `tothe100.app-lock.v1`, so the overlay must close and show Welcome with `deletedNotice`. **Requirement for the app lock PR:** the app lock provider re-reads its setting after `resetAppServices()` (put it inside the `key={servicesGeneration}` remount, or subscribe to `onAppServicesReset`). Otherwise a wiped phone would ask for Face ID to show an empty app.
- **A lock while the flow is working** (the app went to the background for more than 60 seconds during `working`): the flow keeps running under the overlay, and its result state shows after unlock. The flow must not depend on the overlay.

#### 8. Files

**Sulaman (`apps/mobile`):**

| File | Change |
|---|---|
| `src/deletionReceipts.ts` (new) | `appDeletionReceiptCrypto` (expo-crypto) and `appDeletionReceiptStore` (over `expoSecureKeyStore`) |
| `src/onboardingServices.ts` | `anonEdgeFunctionCaller` and routing by function name; `deletionReceipts` into `createAppSync`; the receipt check in `openAppDatabase` (section 2) |
| `src/sync/appSync.ts` | `accountDeletionDeps` on the bound owner with `receipts`; the server built with `rpc: boundRpc(...)` so `register_account_deletion` goes only when the session's user is the bound owner (otherwise 401 without a request, so the result is `failed` (auth) and nothing is sent), and `invoke: boundInvoke(...)` for `delete-account`; remove `requestUnanswered`; `checkPendingAccountDeletion()` on `AppSync`; export `readBoundOwner(db)` |
| `src/sync/index.ts` | export `readBoundOwner` |
| `src/sync/localDataWipe.ts` | `removeDeviceSettingsFrom` also removes `deletionReceiptStorageKey` |
| `src/privacyDeletionServices.ts` | drop the `requestUnanswered` mapping; `hasPendingDelete` in the context; `authenticate` passed through |
| `src/deleteAccountFlow.ts` | `authenticate` before the first server call of a visit; start at `unknown` when `hasPendingDelete` |
| `src/components/DeleteAccountScreen/DeleteAccountScreen.tsx` | initial phase from the context; announce the `unknown` title when it opens there |
| `src/app/_layout.tsx` and `src/components/SyncProvider` | the foreground check (10-minute throttle, skipped on `/delete-account`), then `deletedNotice`, reset and Welcome |
| `src/app/delete-account.tsx` | pass `authenticate` (stub until app lock lands) |

**Gunduz (`packages/platform-sync`, about 0.5 day; the settle rule in this paragraph is superseded, see "As built" below):** `finishAccountDeletionOnStart` takes `now` and removes the receipt on `not_found` when it is older than 1 hour (new constant `deletionReceiptSettledMs = 60 * 60 * 1000`). A new `hasPendingAccountDeletion({ store, owner })` returns true only for a receipt for this owner and drops one for another owner, as `ownReceipt` does. Vitest for both. README line. This lands first; Sulaman builds on it.

**As built (#142, Gunduz, commits f017aea and 3de18cd; reviewed by Hirao 2 Dec 2026).** The first version settled an old `not_found` by dropping the receipt silently. Dr. Fatima rejected that (ruling 7.4 E), and 3de18cd replaces it. The rules now:
- **Registration first** (section 1): `registerDeletion` on the server port (`register_account_deletion`, migration `20261212100000`). `account-deletion-status` answers `deleted` (receipt row), `pending` (registration row: the account is there, not deleted) or `not_found` (neither: the account is gone). The decision table is in section 3.
- **New start result `stillPending`** (section 2). `now: () => Date` is required. It dates the 1-hour rule: `pending` for an older receipt is final, and for a younger one it can't be told yet.
- An unreadable `createdAt`, or one in the future (the clock moved back), counts as young, so it gives `notDeleted`, never `stillPending`. The future case heals itself once the clock passes `createdAt` + 1 hour.
- The start and foreground checks never remove the receipt except in a wipe, or for another account.
- **Required before merge (Hirao's review): the registration cap. Accepted by Dr. Fatima, receipt-registration check section 5.** The first version kept the newest 5 rows per user and deleted older ones. A failed first attempt removes the phone's receipt but leaves its registration row, so after five failed attempts (on any phone of the account) another phone's still-pending registration could be deleted. That phone's next status call would read `not_found`, and it would **wipe while the account still exists**. The rule now:
  - **Never delete a registration row of a live account.** Rows go only with the account's data.
  - **The same hash again is idempotent** (`on conflict do nothing`, no error). A retry of a registration that already went through just succeeds.
  - **A new hash above 20 rows for the user is refused.** As built (947f253), `register_account_deletion` returns `false` rather than raising an error, because an exception would also roll back the refusal counter. Accepted in review: the phone result is the same. `registerDeletion` turns `false` into `failed` (server), nothing is sent and the receipt is removed. On "Try again" (`registerAndSend`), a refusal gives `unknown`. Registrations are serialised per user (advisory lock), so two registrations can't both pass the count.
  - **Refusal counter:** `private.account_deletion_refusals (day, refusals)` holds a number per day only (no user id, no hash), readable by the service role. It is read in monitoring to see whether the cap is ever hit.
  - **One session refresh before a wipe on `not_found`** (Dr. Fatima's receipt check C2; `RefreshSession` port, decision `checkSession`). A refresh that works for the bound owner proves the account exists, so the phone never wipes then: at start it is `stillPending`, and on "Try again" `registerAndSend` registers the same receipt again (idempotent) and resends. A refused refresh, or no session, means wipe. No answer means nothing at start and `unknown` on retry. At start the refresh has the same 5-second limit.
  - **The `failed` state offers another way to delete.** Its text gives the support address (a web deletion page comes later, when the website exists). So a person who hits the cap is never left without a way. Halimat writes the line; Seima does AZ and JA.
  - pgTAP: 21 registrations, where the 21st is refused and the first still answers `pending`; the same hash twice gives one row and no error; the counter goes up on a refusal.
- **"Keep my account" on the still-pending state** (Halimat's screen, accepted by Dr. Fatima). It is shown only for `stillPending`, where the server says the account is there and the delete didn't run. It removes the phone's receipt, and when signed in it also removes **this phone's** registration row (new `public.cancel_account_deletion(p_hash)`: `auth.uid()` only, deletes only the row with that hash and that user). The daily reminder then stops, and the app is as before the delete. Signed out, only the local receipt goes. The server row stays, which is harmless: it goes with the account, and no phone holds its receipt. It checks the status first (DR-F5 below). Then the toast `keptToast` ("We'll stop reminding you to finish deleting your account.", approved in #148 by Dr. Fatima; DR-F7), and the screen returns to Me → Privacy.
- **The reminder is in the app only.** It shows as `/delete-account` opened at `unknown`, at most once a day (section 6). There is never a notification, lock-screen text or badge about it.
- **A dead session on "Try again" (decided 2 Dec 2026, Hirao; Halimat's #148 sign-in-needed state).** When the status said the account exists (`pending`, or a refresh-confirmed `not_found` going through `registerAndSend`) and the resend then gets 401, the result is `{ status: 'unknown', signInToFinish: true }`. The receipt is kept, as for any `unknown`. The app shows Halimat's sign-in-needed state instead of `unknownBody`, because we know the account is there and only a sign-in is missing. Every other `unknown` has no flag. This replaces my earlier proposal to map it to `failed` (auth): that removed the receipt and lost the pending state. Gunduz: one field on the result and one decision row (`deleteAnswered` with `attempt: 'retry'`, `unauthorized`, after a status that confirmed the account); tests for the flagged case and for a 401 after `noAnswer`, which stays unflagged.
- `hasPendingAccountDeletion` gives `false` when the store can't be read. The flow then opens at step 1, and `deleteAccountOnServer`'s own read fails the same way, so the two never disagree. It removes a receipt for another owner, or when there is no owner, as `ownReceipt` does.

#### 8a. Decisions from Malik's test plan (#160), 3 Dec 2026, Hirao

| # | Question | Decision |
|---|---|---|
| DR-F6 | Is the reminder's "once a day" a calendar day (Halimat's screen) or a check-in day (04:00)? Does a "Not now" the same day count as that day's reminder? | **Check-in day, 04:00 boundary.** It is the one "day" the app uses everywhere (`checkInDayFor`); with calendar days, a reminder at 23:30 and another at 00:10 would read as two in a row. **Yes, a "Not now" counts**, and so does any showing of the unknown state that day, including one the person opened from Me. The key is written when the state is **shown**, not when it is dismissed, so a crash or kill before the dismissal doesn't bring it back the same day. Halimat's screen text says "once a day" and needs no change. |
| DR-F7 | 5.4.2 said "Keep my account" has no toast; #148 has `keptToast`, approved by Dr. Fatima. | **The toast stays:** "We'll stop reminding you to finish deleting your account." 5.4.2 is corrected (section 8, "As built"). It is a toast inside the app only, never a notification. |
| DR-F5 | Must "Keep my account" check the status first? | **Yes** (Gunduz builds it in `keepAccount`). The status answer decides: `pending` means cancel as described (local receipt and this phone's server row). `deleted`, or `not_found` with the refresh refused, means the account is already gone: no keep is possible, so the phone wipes and shows `deletedNotice` (the same as the start check). Offline, no answer or a time-out means **nothing changes**: the receipt stays and the screen stays at `unknown` with the offline line, because removing the receipt then could keep a deleted account's data on the phone silently (ruling 7.4 E). **A young `pending` (receipt 1 hour old or less) also changes nothing (`unknown`)** (Gunduz's question on #162, decided 3 Dec 2026). The first request may still be running: if it finished after a cancel, the account would be deleted while the phone no longer held a receipt. The start check only runs while a receipt is stored, so the phone would never learn it, and would keep a deleted account's data silently. Only a settled `pending` cancels. **Where the app offers Keep (decided on #163, 3 Dec 2026):** on any `unknown` state, as in Halimat's design, but only once the receipt is older than 1 hour. That covers `stillPending`, and also a visit from Me after the hour when the start check couldn't run (offline at start). In the first hour Keep is hidden: it could only answer `unknown`, which would read as a connection problem when there is none. `platform-sync` gives the app the receipt's age (Gunduz: `hasPendingAccountDeletion` also reports `settled`), so the app never reads `createdAt` itself. `keepAccount`'s own guard stays. Tests: one for each answer, plus a young `pending`. |
| EF4 | Export key names in `phone.settings`; where is the Need help country stored? | **Confirmed:** `needHelpCountry` (ISO 3166-1 alpha-2, or `null` for "use my phone's region") and `checkInTime` (`"HH:MM"`, or `null` when unset), camelCase next to `appLock`. **The Need help country is not saved today** (component state in `NeedHelpScreen.tsx`), which already contradicts need-help.md section 11.1. Store it on the phone only, per that decision (not synced, not sent, no event): key `tothe100.need-help-country.v1` in the app's secure key store, the same store as the app lock setting. **Not in `user_settings`:** that table syncs, and its column allow-list (13.4, C3) allows the consent market only. The wipe removes it with the other device settings (`removeDeviceSettingsFrom`); "Delete my health information" keeps it, because it isn't health data. Owner: Sulaman's small PR from need-help 11.1, with Malik's T14. Until it lands, the export writes `needHelpCountry: null`. **"Another country" is `"ZZ"`** (3 Dec 2026, decision 63): the ISO 3166 user-assigned code CLDR uses for an unknown region, so it never clashes with a real country and still fits "two-letter code or `null`" (no change to the export checker). Three values, three meanings: a country code, `"ZZ"` = the person chose "Another country" (the 3.1 fallback on every open), `null` = follow the phone's region. `ZZ` is never a crisis country: no lines, no time zone, the directory's home page. A phone that reports `ZZ` as its own region is treated as an unknown region (`null`), so it gets the fallback without the "you chose another country" line. The app reads the saved value once at start (`readSecureItemNow`, one synchronous keychain read) and keeps it in memory; the wipe clears that copy too. |
| NT7 | Export key names for the reminder settings (feature plan 1d, 26 Dec 2026) | **Confirmed:** `phone.settings` gains `checkInReminderOn`, `weeklyReviewReminderOn` and `notificationDetails` (true or false) and `weeklyReviewTime` (`"HH:MM"`, 08:00 to 21:29). They sit next to `checkInTime`. **Never `null`:** a setting the person never touched is written with the value the app uses (`true`, `true`, `false`, `"18:00"`), because that is what the phone does. `checkInTime` keeps its `null` for "never set". **Stored** in the `reminders` part of the `onboarding_state` answers, on this phone only: not synced, not sent, no event, no migration. An older document without that part reads as the defaults, so an update changes no reminder. Off is `false`, never a removed time. "Delete my health information" keeps them, because they aren't health data; sign-out and every wipe remove them with the answers, and a new setup starts from the defaults. `notificationDetails` is stored only: no reminder reads it (NT4). **The review day isn't in `phone.settings`:** it is in `onboarding_state`, and from phone migration 20 (RF-210) in the `review_days` table, which the export writes like every table. |

**Measuring the start-up read of the saved country (decided 4 Dec 2026, Hirao).** `preloadNeedHelpCountry()` in `apps/mobile/src/app/_layout.tsx` calls `readSecureItemNow` (`packages/platform-storage`), which blocks the JS thread while it runs. Nobody has timed it on a slow phone yet, so we measure it before deciding whether it stays where it is.

- **What logs it:** Sulaman's development-only log (this round) prints only how long the read took in milliseconds, never the country. Because it is development-only, the run needs a **development build** (EAS development profile) on a real phone. A release internal build will not show the log.
- **Phones:** one low-end Android (Android Go class or 2 GB RAM, for example a Samsung Galaxy A03 Core or Nokia C-series) and one older iPhone (iPhone 8 or SE 2nd gen). Use the slowest ones we can borrow. Simulators and emulators don't count: they use the Mac's keychain and CPU.
- **On Android the time includes the RF-191 test before the read** (one write and one more read).
- **Set-up:** save a country in Need help first, so the read finds a value. Write down the first launch after install on its own line (on Android it also sets up the Keystore key) and leave it out of the median.
- **Runs:** 10 cold starts per phone. A cold start means the app is fully closed first: swipe it away, and on Android also Force stop (or `adb shell am force-stop`). Report the median and the worst of the 10.
- **Where to read it:** the Metro terminal the dev build is connected to. If Metro drops, use `adb logcat` on Android or the Xcode device console on iPhone.
- **Threshold:** a **median over 30 ms**, or **any start over 100 ms**, on either phone means we move the preload to module load (run once when the module is imported, before the first render), so it no longer sits in the first render's path. I kept these numbers: 30 ms is about two frames, still small next to a 1-3 s cold start on these phones, and repeating it on every start is worth removing; 100 ms is about where a person notices a pause. Under both, it stays as it is.
- **Who and when:** Malik, on the first internal build round or earlier on any dev build on a real phone. **Blocked** until we have a real phone build, which waits on the Apple and Google developer accounts.
- **Result:** Malik records the 20 numbers, the medians and the worst cases, with phone models and OS versions, in `docs/qa/device-test-sheet.md`, and adds a one-line outcome here ("stays" or "moved, PR #").

#### 8b. The app language and the units (26 Dec 2026, Gunduz, Sulaman)

The person can choose English, Azerbaijani or Japanese (onboarding.md T7). The choice always wins over the phone's language. `languageChoice.ts` holds the rules and `appLanguage` in `i18n.ts` is the app's one copy. The screens are in `components/LanguageChoice`: a button on setup's first screen and Me → Language (`/language`); both use `useLanguageChoice`.

| Question | Decision |
|---|---|
| Where is it stored? | Secure storage, key `tothe100.language.v1`, value `en`, `az` or `ja`, next to the Need help country (8a, EF4). The app needs it before the first frame, before the database opens and before sign-in, and on the lock screen. It needs no migration, and an app update keeps it. |
| No choice | A state of its own: no key, and `null` in the export. The app follows the phone, also when the phone's language changes while the app is open (`useLanguageRefresh`). The phone's language is never written as if it were a choice. |
| Does it sync? | No. It belongs to this phone, like the Need help country. `profile.language` stays what it was: the app language when setup was finished. A later choice doesn't change it. |
| "Delete my health information" | Keeps it: it isn't health data. |
| Sign-out, "Delete my account", the mismatch delete, "Start again" | Remove it with the other device settings (`removeDeviceSettingsFrom`). iPhone keeps secure storage after the app is deleted, so leaving it would outlive the account. The language on the screen stays until the app closes, so "Your account is deleted." is in the language the person reads. If a new setup begins in that time, its first saved step stores the language again (`keep`). |
| If it can't be saved | Nothing changes: it is saved first, then the app switches. |
| What follows a change | Texts, dates and numbers at once. Reminders that already wait are planned again with the same times and the new text (NT4). The region (date order, clock, country) stays the phone's. |
| What doesn't follow it | The phone's own windows, such as permission questions and the share sheet: they are in the phone's language. |
| Agreements | A stored answer never changes. A health answer and an AI reading answer both have their text version, their market and the language shown (`0.3-az` and `en`; RF-172). A new major version or another country asks again; another language never does. |

**The units (feature plan 1e, 26 Dec 2026, Sulaman; Hirao).** Kilograms or pounds, and centimetres or feet and inches ([language and units 3](../design/language-and-units.md#3-unit-rules-from-1e)). They follow the rules above, except where this table says otherwise. `unitChoice.ts` holds the rules, `appUnits` in `units.ts` is the app's one copy, and screens read it with `useUnits`.

| Question | Decision |
|---|---|
| Where are they stored? | Secure storage, one key each: `tothe100.weight-unit.v1` (`kg` or `lb`) and `tothe100.length-unit.v1` (`cm` or `ftIn`). Read before the first frame, so no number shows in the wrong unit first. No migration. |
| What does `ftIn` cover? | Height in feet and inches, waist in inches only. |
| No choice | No key, for each unit on its own. That unit follows the phone's region, also when the region changes. The region's unit is never written as if it were a choice. A value the app doesn't know reads as no choice. |
| In the export | `phone.settings.weightUnit` (`"kg"`, `"lb"` or `null`) and `phone.settings.lengthUnit` (`"cm"`, `"ftIn"` or `null`), next to `language`. `null` is "no choice". |
| Do they sync? | No: not sent, no event. A new phone starts with its region's units. |
| What does a change do to saved numbers? | Nothing. Weights stay in kg, heights and waists in cm, in the database, the account and the export; the score doesn't move. Converting is only in `measureUnits.ts`. |
| "Delete my health information" | Keeps them: they aren't health data. |
| Sign-out, "Delete my account", the mismatch delete, "Start again" | Remove both keys (`removeDeviceSettingsFrom`). Unlike the language, the units on the screen follow the region again at once (`forget`), and a new setup stores nothing until the person chooses. |
| Blood sugar and cholesterol units | Not part of this: they stay in `health_number_settings`, which syncs. |

#### 9. Tests

- **Vitest, `apps/mobile`:**
  - `deletionReceipts.test.ts`: the crypto adapter gives 32 bytes and the known SHA-256 of `"abc"`; the store round-trips through a fake key-value store under the exact key.
  - `appSync.test.ts`: `accountDeletionDeps` with a bound owner and **no session** gives a server, not null (the bug). A session for another account: `boundInvoke` answers 401 to `delete-account` and sends no request; the status call still goes. The phone-only build gives `server: null` and no receipts.
  - `onboardingServices` / start check: a receipt and status `deleted` wipe before any store opens, set the notice once and return a fresh database. `not_found`, a 6-second fake answer (time-out at 5 s), offline and a throwing store all start as normal with nothing deleted. A receipt for another owner is dropped with no call. A pending wipe marker runs before the receipt check (call order).
  - `localDataWipe.test.ts`: every wipe mode removes the receipt key; an interrupted account-delete wipe finished at start removes it.
  - `deleteFlows.test.ts` / `privacyDeletionServices.test.ts`: the 5.4.1 cases (an hour later, the fake server answers 401 to `delete-account` and `deleted` to the status: wipe and done; `not_found` then 401: the `unknown` copy). New: a cancelled device prompt leaves no receipt and returns to step 1; Try again in the same visit doesn't prompt; a fresh visit with a pending receipt opens at `unknown` and prompts once; after that open, offline gives `unknown`, never `offlineBody`.
  - Foreground check: runs once in 10 minutes, not on `/delete-account`; `deleted` → notice, reset, Welcome.
  - `deleteScreens.test.tsx`: opening at `unknown` focuses and announces the title.
- **Device (Sulaman, local stack, short JWT expiry):** Malik's DA11-DA13, plus a foreground check after Not now (another phone or the local stack deletes the account, the app comes back after 10 minutes: Welcome with the notice), and a cancelled Face ID prompt (no receipt in the Keychain: check with the debug screen's secure-storage listing, keys only).
- **Malik (F15 test plan):** DA14 foreground check after Not now; DA15 app lock on, cancel at the prompt, nothing sent; DA16 cold start with app lock on and a deleted account: Welcome with the notice, no Face ID prompt.

#### 10. Estimate

| Who | Work | Days |
|---|---|---|
| Gunduz | `platform-sync`: `not_found` settle rule, `hasPendingAccountDeletion`, tests | 0.5 |
| Sulaman | Crypto and store adapter 0.25; anon caller, start check in `openAppDatabase` 0.5; `accountDeletionDeps`, `boundInvoke`, remove `requestUnanswered` 0.5; flow and screen (open at `unknown`, `authenticate`) 0.5; foreground check 0.5; tests 0.5; device run 0.25 | 3 |
| Malik | DA14-DA16 plus a re-run of DA11-DA13 on the wired app | 0.5 |
| Hirao | Review of both PRs | 0.25 |

No new copy: `unknown*`, `failedBody` and `deletedNotice` cover every path (9.5 items 1 and 6). **Dr. Fatima** confirms that the start and foreground checks meet her 9.5 item 1 condition when Malik's DA14 passes.

**Trade-offs.**
- Opening the database waits up to 5 seconds on a start with a pending receipt. In return, no store ever reads a database that is about to go.
- The foreground check is a second code path. In return, a suspended app doesn't keep a deleted account's data for days.
- The receipt is removed in the wipe, not after it. In return, one line covers every path, including sign-out.

## 6. Scoring engine (`core-scoring`)

- Pure TypeScript, no platform or network code; runs on the phone and can run on the server for checks.
- Input: a `ScoringInput` snapshot built from the local database for a given date (rolling windows already aggregated). Output: score, measured count, per-pillar earned/available/fraction/level, per-component detail, and the config version.
- Weights, thresholds and tables live in a versioned config object (`scoringConfigV1`). The public method page is generated from the same config. Code that means "the config in use now" reads `currentScoringConfig` (today an alias of `scoringConfigV1`; a const, since the version is fixed per build), so shipping v2 is one line in `consts/scoringConfig.ts`; only code that must read an old version on purpose, and tests pinning v1 values, name a numbered config. `currentScoringConfig.test.ts` fails if any other shipped file in `apps/` or `packages/` does (20 Dec, Hirao).
- Recalculation: on app open and after each check-in or import. There is no timed run at local midnight or at the 04:00 day boundary (the app is usually closed then). Daily snapshots (written since #420, RF-23 PR C): one `score_snapshots` row per check-in day (04:00 boundary, `checkInDayFor`), saved after each recalculation and final once the day ends; each load also rescores yesterday if it has a row; a past day without a row stays empty ([scoring spec 8.1](../scoring/scoring-spec.md#81-past-scores-what-changes-them-and-what-doesnt)), and Activity or Sleep stays when Health returned nothing of that type (`healthTypeEmpty`), but Sleep not when the times of one of its 7 nights were cleared in the check-in: a deletion wins, and the same holds for keeping today's row (`areasWithoutHealth`; the mark is `checkins.sleep_cleared`, which the server also sends to the other phones); and an answer for a past day rewrites that day (a day that has a row keeps the areas decided by an answer that changed after it: birth year, sex, height, wheelchair, alcohol, tobacco, the quit plan, and a setup weight or close people not yet copied; the phone notes the day of each change in `sync_state` `scoreSnapshots.answers`, and its first note takes the day the answer's row was last written, or none without a row, RF-219; and a row without Food keeps it so on a day before yesterday when Food would only be a carried value, `foodNotCarriedThen`, SCO-003), within the limits in [scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history) ([RF-23 plan](rf-23-score-snapshots-plan.md#3-how-the-phone-writes-and-syncs-it), section 3; follow-ups RF-113).
- Tested with the scoring spec's test cases plus property tests (score always 0-100, missing data never lowers the score).
- Rounding: each pillar fraction is rounded to 2 decimals first, and both the level and the score use that rounded value. The score is summed in integer hundredths and rounded half up, so an exact .5 (for example 55.5) always becomes the next whole number instead of being lost to floating-point error.

See [scoring spec](../scoring/scoring-spec.md) for the rules.

### 6.1 Follow-ups (1 Dec 2026, Hirao)

**Status (1 Dec 2026, branch `hirao-quit-scoring`).** Both items are built in `core-scoring` with their tests. The app does not use them yet: Sulaman wires them next round (the call sites are below). Scoring spec 6.3 has the new wording, approved by Dr. Fatima on 1 Dec 2026. Where her wording differs from the original notes below, hers rules: years count from the quit date itself (not the day after), and a slip on the quit date doesn't count toward the 3-of-7 rule (her recommendation, adopted).

- **`releasedOn`:** built. `scoringConfigV1.releasedOn` is `2026-11-30`, the day of the last change to v1's values (#64). v1 is still a draft for advisor review, so it isn't locked yet: if its values change before launch, `releasedOn` moves with them; from the day v1 ships to users it never changes again. A test finds every `scoringConfigV{n}` the package exports and checks each one has a real ISO day that is not in the future. App: `scoreInfo.version` becomes "Method version {version} · {date}" with Seima (pillar detail 14.1 row 12).
- **Decision 54:** built as `tobaccoInputForQuitPlan({ quitDate, checkInDay, smokingAtHome, checkInDays })` in `src/quitPlan.ts`, exported from `index.ts`. Both dates are check-in days (`YYYY-MM-DD`); anything else throws. Up to and including the quit date: `current` (0 points, level `quitPlan`). From the next check-in day: `formerSmoker`, years are whole years from the quit date (a 29 February quit date reaches its anniversary on 1 March). It takes the check-in days rather than a slip count so it can leave the quit date out of the 3-of-7 window; the engine itself is unchanged and slips still go through `isCurrentSmoker`. The clock-time cases (23:00 on the quit day, 03:59 and 04:00 the next morning) are tested in `core-scoring` as the check-in days `checkInDayFor` returns for them; the app's wiring test checks the clock-to-day step with the real `checkInDayFor`.
- **App call site (Sulaman), one place:** `apps/mobile/src/checkInScore.ts`, `toCheckInScoringInput`, the `tobacco:` line (today `{ ...base.tobacco, smokingDaysLast7: smokingDaysFromCheckIns(days) }`). Add `quitDate: string | null` to `CheckInScoringContext` (from the check-in settings, as `useCheckIn` already has it), and when it is set and `base.tobacco` exists (so the score-consent gate is unchanged) use `tobaccoInputForQuitPlan({ quitDate, checkInDay: checkInDayFor(now), smokingAtHome: base.tobacco.smokingAtHome, checkInDays: days })` (`days` is the list `toCheckInDays` already builds, ending today). Spec 6.3 also says choosing "Today" sets the quit date to the current check-in day (`checkInDayFor(now)`, not the calendar date), so the quit-date picker needs the same check. With no quit date keep the current line. `firstScore.ts` (`tobaccoInput`, the onboarding answer) stays as it is: it is the base before quit mode. Every score the app shows goes through `checkInScoringInputFor`, so this one change covers Home, area detail and the check-in. Wiring test: quit date 2 Dec, `now` 23:00 on 2 Dec and 03:59 on 3 Dec → Smoke-free 0 with level `quitPlan`; 04:00 on 3 Dec with no slips → 6; "Today" chosen at 02:00 on 3 Dec → quit date 2 Dec.

Original notes:


1. **`releasedOn` next to `version` (Halimat, [pillar detail](../design/pillar-detail.md), her answers on branch `halimat-answers-day1`).** `ScoringConfig` gains `releasedOn: string` (ISO date, `YYYY-MM-DD`), set once when a config version is locked and never changed after, so "Method version {version} · {date}" on the area detail and How your score works shows it. The date is formatted per locale in the app; the config holds only the ISO value. A `core-scoring` test checks every exported config has a valid `releasedOn` that is not in the future. Owner: whoever next touches `core-scoring` (about 0.5 day with the screen change); it doesn't change any score, so it needs no new config version.
2. **Decision 54: the quit date scores 0 Smoke-free points; points start on the next check-in day.** **The engine does not do this today, and nothing does it yet.** Checked in the code: `core-scoring` has no quit date. `scoreSmokeFree` reads only `tobacco.status` and `yearsSinceQuit`, and the only thing that fills them is the onboarding answer (`firstScore.ts`, `yearsSinceQuitFor(stoppedAgo)`). The app's quit date is used only to plan the check-in's Smoke-free card (`checkInAnswers.ts`: `day >= quitDate`, which correctly asks on the quit day itself). Scoring spec 6.3 says "once the quit date has passed", which doesn't name the day boundary. Change needed:
   - `core-scoring`: a pure `tobaccoInputForQuitPlan({ quitDate, checkInDay, smokingDaysLast7, smokingAtHome })`. When `checkInDay <= quitDate` it returns `status: 'current'` (0 points in config v1). From `checkInDay > quitDate` it returns `formerSmoker` with `yearsSinceQuit` counted from the day after the quit date. Exported from `index.ts`; the app builds the scoring input with it.
   - The app passes the **check-in day** (04:00 boundary, `checkInDayFor`, the same function the check-in uses), never the calendar date, so a quit date of 2 Dec scores 0 until 04:00 on 3 Dec.
   - Tests: quit day at 23:00 → 0; next day at 03:59 → 0; at 04:00 → the quit-under-1-year band; 3 slips in the last 7 days → current (quit mode, 6.3).
   - Scoring spec 6.3 (Kataoka and Dr. Fatima): "from the check-in day after the quit date (the day starts at 04:00)". It is a rule change for scores, so the next config version records it in its release notes.

### 6.2 Quit plan for vape-only users (decision 59): scoring note (2 Dec 2026, Hirao)

**Status (2 Dec 2026, round 22): built in `core-scoring`** as described below, with one difference: `baseline` is optional and defaults to `current`, so today's app call site keeps compiling and behaves as before until Sulaman passes the baseline. Also added: `quitPlanBaselineFor(status)` (the baseline, or `null` when no plan can start), `tobaccoInputForFinishedQuitPlan` and `quitPlanEndingFor` (6.3). Config v1 now carries `releaseNotes` (decisions 54 and 59) and `releasedOn: 2026-12-02`. Scoring spec 6.3 already has Dr. Fatima's vaper bullet. Spec section 11 (the `releasedOn` example and its "30 Nov 2026" note) is now out of date: Kataoka updates it with sections 7, 9 and 12.

**Source:** Dr. Fatima's ruling of 2 Dec 2026 (`docs/compliance/vape-quit-plan-ruling-2026-12-02.md`, branch `fatima-vape-quit-ruling`, not merged when this was written; her wording rules wherever this note differs). Decision 59 (branch `kataoka-decisions-59-60`): the quit plan covers vapers, with the same date flow as smokers.

**Today, checked in the code:** a vaper with a quit date gets no quit-mode scoring at all. `apps/mobile/src/checkInScore.ts` `tobaccoFor` applies `tobaccoInputForQuitPlan` only when `base.status === 'current'`, so a vaper stays at 3 (`vapeOnly`) for ever, whatever the quit date. In `core-scoring`, level `quitPlan` comes only from `isCurrentSmoker`, and the 3-of-7 slip rule in `isCurrentSmoker` turns a `formerSmoker` into `current` (0). Both are wrong for a vaper under the ruling.

**The rule (ruling section 2):**

| Check-in day | Vape-only user in quit mode | Smoker in quit mode (unchanged, 6.1) |
|---|---|---|
| Up to and including the quit date | 3 (`vapeOnly`), level `quitPlan` | 0 (`current`), level `quitPlan` |
| From the next check-in day (04:00) | Former user: 6, then 9 / 11 / 13 on the 1, 5 and 15-year anniversaries of the quit date | Same |
| 3 or more slip days in the last 7, quit date not counted, within `quitModeYears` | Back to 3 (`vapeOnly`), level `quitPlan`. Never 0 | Back to 0 (`current`) |
| Also uses any tobacco (cigarettes, heated tobacco, hookah, cigars, pipe) | Smoker rules | — |

A slip is any day with any tobacco or nicotine use. The check-in's "I slipped" doesn't ask which product, so the existing check-in field is the input: there is no new question and no new data.

**Engine change (Hirao, `core-scoring`):**
- `QuitPlanInput` gains `baseline: 'current' | 'vapeOnly'`: the status before the plan, from the onboarding answer (`tobaccoStatusFor` in `inputs.ts` already decides vape-only).
- `tobaccoInputForQuitPlan`:
  - Up to and including the quit date, it returns the baseline with `inQuitPlan: true`.
  - After the quit date, it returns `formerSmoker` with the years.
  - For a `vapeOnly` baseline, the 3-of-7 slip rule is applied **inside** the function (the same `slipsAfterQuitDate`, the same `quitModeYears` window). On 3 or more slips it returns `{ status: 'vapeOnly', inQuitPlan: true }`. Otherwise it returns `formerSmoker` with `smokingDaysLast7: 0`. This way `isCurrentSmoker` can never send a vaper to `current`.
  - A `current` baseline keeps today's path exactly.
- `ScoringInput['tobacco']` gains optional `inQuitPlan?: boolean`. `calculateScore` sets level `quitPlan` when `isCurrentSmoker(...)` **or** (`status === 'vapeOnly'` and `inQuitPlan`). Points come from the 6.3 table as now (3 for `vapeOnly`), so `smokeFreeStatusPoints` is unchanged.
- `pickFocus` already skips `quitPlan` levels. Ruling section 3 also excludes Smoke-free from the weekly focus for **anyone with an active quit plan**, including after the quit date. That is the app's `excluded` list (`'smokeFree'` whenever a quit date is set), not an engine rule.
- No new config value: the vaper values are the existing `vapeOnly` and `quitYearBands`. If the advisors change `vapeOnly` (open item 5), the values before the quit date and after slips follow automatically. v1 is still an unreleased draft (6.1), so this rule goes into v1's notes and `releasedOn` moves to the day it merges.
- Tests: ruling tests 13-18 (scoring spec section 12) in `quitPlan.test.ts`, plus:
  - a property test: for a `vapeOnly` baseline, `tobaccoInputForQuitPlan` never yields 0 Smoke-free points before slips are counted, and never below 3 after them;
  - the 04:00 cases from 6.1 repeated for a vaper (23:00 on the quit day and 03:59 the next morning give 3; 04:00 gives 6);
  - the `current` baseline gives exactly today's results (regression).
- Scoring spec 6.3: Dr. Fatima's approved bullet (ruling section 3), pasted verbatim in the same PR. Kataoka applies the section 7, 9 and 12 lines.
- Estimate: 0.75 day (Hirao). It lands before Sulaman's quit-plan screen.

**App call site (Sulaman, with the quit-plan screen, decision 60 order):** `checkInScore.ts` `tobaccoFor`. Change the guard to `base.status === 'current' || base.status === 'vapeOnly'` and pass `baseline: base.status`. Keep the consent gate (`if (!base) return undefined`). `firstScore.ts` is unchanged. Wiring tests: a vaper with quit date 2 Dec gets 3 at 23:00 on 2 Dec and 03:59 on 3 Dec, and 6 at 04:00 on 3 Dec; 3 slips in 7 days give 3, not 0. About 0.25 day, inside the quit-plan screen work.

**Copy (not engine):** Halimat writes the vaper lines within the ruling's section 4 limits ("vape-free days", never "smoke-free days" for a vaper; no comparative claims). Dr. Fatima signs off, Seima does AZ/JA, keeping 電子たばこ and 加熱式たばこ apart. Malik's copy check: no "smoke-free days" string is shown when the baseline is `vapeOnly`.

### 6.3 Quit plan: storage, finished plans and the anniversary end (2 Dec 2026, Hirao)

**Sources:** [quit-plan screen](../design/quit-plan.md) 6.2 and build notes 11.1, 11.4; founder decisions 61 (the plan ends quietly at the first anniversary, no message) and 62 (no buddy prompt in the quit plan); Dr. Fatima's vape quit-plan ruling, section 6 item 3 and section 7 (PR #144, not merged when this was written; her text rules where this differs).

#### 1. Where the plan is stored: the `tobacco` record, not `user_settings`

**Decision:** the quit plan is two fields of the user's tobacco record: `status` and `quit_date`. Locally that is a new `tobacco` table in `platform-storage` (encrypted SQLite, one live row per user); on the server it is the existing `public.tobacco`. Nothing else is stored: no plan id, no "finished" flag, no "auto-finished" flag (ruling 7).

**Why not `user_settings`** (the suggestion in quit-plan 11.1): `user_settings` syncs **without** the health-data consent and holds only the consent market, with a pgTAP column allow-list that fails on any other column (13.4, C3). A quit date is health data. Putting it there would send it to the server without consent and break C3.

**Why `tobacco`:** the server table has been in place since #4. It has `status` (`never`, `former`, `current`, `quitting`), `quit_date`, `products` and `smoking_at_home`, and one live row per user (`tobacco_user_live_key`). It is a `platform-sync` table with `edit` merge, so last write wins (5.3). It is gated by the health consent in `sync_push`/`sync_pull` (13.4). It is in the export and the account deletion (`secure_user_table`), and in "Delete my health information" on the server and on a second phone (`health_erase`, F14). So "stored under the health-data consent; synced; exported; deleted by both deletes" (quit-plan 11.1) needs no new mechanism. It also puts the plan and the tobacco answer in one record, which is what makes "a later change in Me wins" (ruling 6, item 3b) automatic: there is only one answer.

**The row in each state:**

| State | `status` | `quit_date` | `answered_on` |
|---|---|---|---|
| No plan (smoker or vaper) | `current` | null | the answer's day |
| Plan active (ahead, day 1, day 2 and on) | `quitting` | the quit date | unchanged (setting or changing a quit date doesn't answer the tobacco question) |
| Finished: "Yes, keep my quit date" | `former` | kept | the stop check-in day |
| Finished by the anniversary, few slips (counts as a "Yes", ruling 7.1.2) | `former` | kept | the anniversary |
| Stopped, "No, not right now", or the anniversary with 3 or more slips | `current` | null | **unchanged**: nothing new was answered, so the re-check still runs from the earlier answer (ruling 7.4 B) |
| Changed in Me, no plan running | whatever the new answer is | null, also after a finished plan | that day |
| Saved again in Me with the same answers, or with only "smoke inside your home" or the number a day changed | unchanged | unchanged: a finished plan keeps its exact quit date | unchanged; that day if the answer was given 13 months ago or longer and the same answers were saved |
| Changed in Me while a plan runs | stays `quitting` | **stays** | **unchanged**: only `products` and `smoking_at_home` change (below) |

`answered_on` means "the day the person last answered the tobacco question". Only a real answer moves it: "Yes", the anniversary finish that counts as a "Yes", or a change in Me with no plan running (ruling 7.4 B). Saving the same answers again moves it only after the 13 months. After a finished plan "When did you stop?" shows the answer that fits the quit date, and "the same" means the same as that shown answer ([profile 7.2](../design/profile.md#72-tobacco-no-quit-plan-running)).

- **Without a valid health agreement nothing new is saved here** (RF-250, 1 Jan 2027): each save asks for the agreement in its own transaction and is refused with the reason. Stopping a plan always works (`stopPlan`). A plan whose year has passed waits and ends at the first read after a "yes", dated to the anniversary. [The plan for all health saves](rf250-agreement-inside-saves.md).
- **A change in Me never stops, moves or restarts a running plan** (26 Dec 2026, Dr. Fatima's [step 1 ruling 5.1](../compliance/step1-rulings-2026-12-26.md#51-tobacco-while-a-quit-plan-is-running); it replaces the earlier rule that a change in Me removes the quit date). Only the plan's own "Stop" or the first anniversary (section 3) ends it.
  - **What can change:** `products` ("What are you quitting?") and `smoking_at_home`. The amount a day stays on the phone, in the onboarding answers. "Do you use tobacco or nicotine?" isn't asked, so `answered_on` doesn't move.
  - **The write** reads the row again in the same transaction and changes only those two fields, so a screen opened before the plan was stopped or moved can't bring the old plan back. If the plan has ended meanwhile, nothing is written and the screen shows the question for no plan.
  - **Two phones** (RF-326, 2 Jan 2027): only what changed is sent ("Sync rules", `tobacco`), so a product or home answer changed offline no longer replaces a plan that was made, stopped or moved on another phone.
  - **The plan's own screens** write on the row as it is in the write's transaction too (`edit` in `useQuitPlan.ts`). "Yes, keep my quit date" and the end after a year count only for the plan with the same quit date, and a moved date only while a plan runs. So an old screen can't bring back a plan that another phone stopped.
  - **As built (27 Dec 2026, Gunduz; for Hirao's review):** `TobaccoRepository.edit(change)` gives `change` the live row inside the write's transaction; `tobaccoEditFor` (`apps/mobile/src/tobaccoEdit.ts`) compares it with the row the screen showed. A field the person didn't touch keeps what is in the row now, so another phone's home answer or moved quit date stays. The same check protects an answer with **no** plan running: a plan started, or an answer given, on another phone since the screen opened is not replaced, and the screen shows it. A change on an onboarding copy that still waits for the first pull waits with it (rule 6 below).
  - **Score:** products set the baseline (6.2). Vape only to any tobacco can lower the points the same day, any tobacco to vape only can raise them: up to and including the quit date, and with 3 or more slips in 7 days. Otherwise the points stay the same. Slips, smoke-free days and the quit date stay.

- **Smoker or vaper** is never stored separately. It comes from `products`: the baseline is `quitPlanBaselineFor(tobaccoStatusFor('current', products))`, so heated tobacco is `current` (ruling 1).
- **Two new columns** (Gunduz, migration plus pgTAP): `answered_on date` (the check-in day of the latest tobacco answer, which starts the 13-month re-check, scoring spec 5) and `stopped_ago text` (the onboarding "when did you stop" bucket, so a `former` answer without a plan can live in the same row). Both are nullable. The export test (15) gains them.
  - **As built (round 23, Gunduz, branch `gunduz-tobacco-columns`):** migration `20261215100000_tobacco_quit_plan_columns` (+ rollback). `stopped_ago` is checked against `under1`, `1to5`, `5to15`, `over15` (core-scoring `QuitAgoAnswer`). Both are in `private.tombstone_content_columns('tobacco')`. Sync, export and both deletes needed no change (generic over columns, whole-row deletes). An update that leaves the two fields out keeps the stored values. pgTAP 20 (push, pull, consent gate, export, tombstone, both deletes), 15 and 19. Wire record and pull parser for the app: `TobaccoSyncRecord`, `toTobaccoSyncRecord` and `tobaccoSyncTable` in `platform-sync`.
- **One tobacco answer from now on.** Onboarding completion and every Me change write the `tobacco` row. On the first start after this ships, the app copies the onboarding answer into the row once, with `answered_on` = the onboarding completion day, under the pull-first rule below. An answer given later, in Areas to add, is stored together with its copy in one transaction, with `answered_on` = the day of the answer: both or neither, so closing the app can't give it the setup date (RF-213). The copy waits for the first pull like the one from setup. The scoring base reads the row. `firstScore.ts` keeps the onboarding answer only for the first score, before the row exists.
- **Pull first: an untouched onboarding copy never overwrites a server row** (3 Dec 2026, Hirao, review of #167).
  - **The problem.** Last write wins by the server's `updated_at`, which the server sets on every write; phone clocks are never compared (5.3). `tobacco` has one live row per user, and an insert under a new id is adopted into the existing live row (5.3.2, decision 1). So a second phone that copies its own onboarding answer and pushes it before its first pull would overwrite an active plan set on the first phone. Stamping the copy with the onboarding completion time cannot help, because the server ignores phone times.
  - **The rule.**
    1. The one-time copy, and the queueing of any `tobacco` row written before sync existed, wait for this phone's **first complete pull of `tobacco` that held nothing back**: `has_more` and `held_back` both false on the last page (5.3.2, decision 7; RF-111, 18 Dec 2026). A pull that held rows back may have missed another phone's row saved seconds earlier, so `settleOnboardingCopies` (`appSync.ts`) skips that table on that pass and the copy stays held. While a skipped table still has its held copy, the app asks the scheduler for one more pass (trigger `settleHeld`) 12 s later, the 10 s settle window plus a margin; the scheduler keeps a pass already due sooner and brings a later one (a retry backoff, say) forward. A failure retry keeps a pass already due sooner too, so a pass that asked for `settleHeld` and then failed still gets its pass at 12 s, not at the backoff (#404 review, follow-up). Without that pass nothing might come for the rest of the session, and the held copy, with any change made on it (rule 6), would stay unsent. The profile copy follows the same gate (below).
    2. If that pull brings a live row, the server row is the answer: the local copy and its outbox entry are dropped.
    3. If the pull brings no live row, the copy is saved and queued as an ordinary insert.
    4. No backend, or signed out: the copy is made at once, because there is nothing to collide with. When such a phone later signs in and adopts an account, the same gate applies before its row is pushed.
    5. Health consent off: `tobacco` doesn't sync (13.4), so there is no pull and no copy is pushed. Scoring uses the onboarding answer (next bullet).
    6. Any real write (quit date set or moved, Stop, "Yes", "No, not right now", the anniversary end, a Me change) is a normal synced write under last write wins. **On a copy that still waits for the first pull it waits too, and is never sent first** (RF-220, 1 Jan 2027: Kataoka's decision, built by Gunduz, reviewed by Hirao). When the pull brings the account's answer, in this order:
       - This phone has a running plan: its row wins whole, so its quit date, also when a product or home answer was changed afterwards. A plan set and then stopped here doesn't count.
       - The account has a running plan: it stays whole, on every phone. **Known limit:** the answer changed here, a product or home answer too, is lost without a message. The person gives it again in Profile, which then says that a plan is running.
       - A first answer given after setup (RF-213) counts as an untouched copy, with its own date: the account's answer stays, whatever it is.
       - Otherwise the changed answer wins. A plan whose quit date is a year ago has ended, also when no phone has stored that yet.
       - The account has no answer: the changed copy goes up as an insert, as a real answer (no original stamp of a copy, 5.3.12).

       Decided in the transaction that stores the account's row (`keepChangedCopy`, `tobaccoRepository.ts`), so no screen shows the wrong answer in between. The winning change is then queued as an update of the account's row. A full pull that finds no answer in the account doesn't remove a changed copy.
       **More known limits** (Hirao's review, 1 Jan 2027):
       - An account with no tobacco answer: the change goes up only after a pass in which every table worked, not only `tobacco`. If the server refuses another table (RF-264), it waits on the phone and counts in the sign-out warning.
       - A change that an earlier version of the app already queued is still sent first, once.
       - After a server restore (5.3.12), the account's running plan can be missing until the phone that has it sends it again. If a phone with a waiting change syncs before that, the change goes up as a new answer and replaces the plan.
  - **How it is marked.** A `sync_state` key, `tobacco.copyPending = <rowId>`, is set when the untouched copy is written. The first complete `tobacco` pull that held nothing back resolves it (step 2 or 3) and deletes it. A real write on the copy keeps it and adds `tobacco.copyEdited`, with the same id; the answer itself is only in the row. Both go together, also with "Delete my health information". While they are set, the outbox holds no entry for that row.
  - **Migration 12 (`queue_tobacco`, #167)** does not queue the existing row. It sets `tobacco.copyPending` for it, and the first pull decides. Rows from #166 exist only on dev phones; a dev phone may lose a local plan to a server row once. Testers are told.
  - **After a health erase (MF-20, 11 Dec 2026).** The erase clears `onboarding_state.$.tobacco`, so there is nothing left to copy. `saveOnboardingCopy` checks the stored answer in its own transaction and stores nothing while `onboarding_state` holds no tobacco status. The app may still hold the old answer in memory for a moment after the erase (the tobacco table's listeners fire first), and before this check that stale answer was copied back as a new row. The app's onboarding provider also reads the answers again after an erase, so nothing scores from the old copy.
  - **Tests (Malik, Sulaman):** phone B with no row and a server row holding an active plan: after B's first pull B shows the plan, and nothing B pushes changes it. Server with no row: B copies, then pushes. Migration 12 with a pending copy and a server row: the server row wins. A quit date set offline before the first pull waits for it and then wins. RF-220's cases, with two phones: `tobaccoSync.test.ts`.
- **The profile follows the same rule** (RF-89; Hirao's rulings on #272). `profile` is one live row per user too, so a reinstall or a second phone must get the account's profile back, not overwrite it with a fresh onboarding.
  - **Storage (Gunduz, #272):** onboarding's `saveProfile` stores a held copy (`profile.copyPending`), not queued. A real write on the held copy before the first pull (the weekly review's typical day, an edit) changes the row and records only its values in `profile.copyEdited`. `settleOnboardingCopy()` returns `queued` (no server row: the copy's answers go up as an insert, without the empty ones, 5.3.7), `merged` (a server row: only the edited values are applied to it and queued as an update), `dropped` (a server row, no edits) or `none`. Migration 15 gives the old id `local-profile` a uuid and holds the existing row.
  - **App (Sulaman):** `profile` is pulled right after `consents`, under the health-data consent like the health tables, but it is a setting: "Delete my health information" keeps the row and sets `wheelchair` to null. After a complete pass with the health-data consent whose `profile` pull held nothing back (rule 1) the app settles the copy and asks for a push on `queued` and `merged`. Onboarding and the typical day ask for a pass when a profile change is queued.
  - **What the screens read:** every screen reads the profile through the onboarding answers (`answers.profile`). The onboarding store lays the synced row over them (`withSyncedProfile`): after onboarding the row is the answer; before it, the row only fills what is unanswered, so typing is never replaced. A `profile` pull, a merge or a health erase reloads them; a `profile` pull also reloads the weekly review's typical day. Finishing onboarding on a phone that already pulled the account's profile ("I already have an account") keeps the account's values for what was left unanswered, so Skip never blanks the account's profile; a value the person typed wins by last write. Weight stays in the answers only.
  - **Sign-out count:** a queued profile change is counted in `pending`. A held copy (profile or tobacco) whose row is still live is counted too (`countHeldOnboardingCopies`, Malik on #273), because it is in neither the outbox nor `localOnlyRecordTables`. With the health-data consent **off** no pass ever releases it, so `SignOutCheck.heldOnPhone` is set (a flag, no count) and the warning shows `account.unsynced.heldLine` (Dr. Fatima's English, Halimat's placement; other-screens, sign-out). With the consent **on** (no complete pass yet, say offline) it counts in `pending`, since Try again settles it. The mismatch screen doesn't show the held line.
  - **The two settles are independent:** a throw in the tobacco settle still lets the profile settle finish and ask for its push, and the other way round; the first error is then rethrown so the pass reports it.
  - **Language:** the app language a person chooses stays on that phone (26 Dec 2026, Hirao). It is never written to `profile.language`, which stays the app language when setup was finished, and a new phone doesn't take it from the account: it follows its own language until the person chooses.
  - **`device_id`:** informational only. A `merged` settle keeps the server row's value. The app's profile writes (onboarding, the typical day) do not stamp this phone's id today; `ProfileRepository.save` takes one when a Me edit is built.
  - **Never widen a `profile` enum or limit on the server** (`sex`, `language`, the birth-year or height range, the text lengths) without a minimum app version first (Hirao, ruling (c) on #272): an older phone skips a pulled row it cannot read, and its held copy would then go up as an insert over the account's row (platform-storage README, profile section).
- **Score base from the row** (3 Dec 2026, Hirao, review of #167). Once `tobacco` syncs, the row can hold another phone's answer, which may differ from this phone's onboarding answer (for example cigarettes on one phone, vape only on the other). So whenever a live row exists, every tobacco scoring input comes from it: `status`, `products`, `smoking_at_home`, and the years since quitting from `stopped_ago` (or from `quit_date` for a finished plan, section 2). The onboarding answer is used only when there is no row: before the first pull, with the health consent off, or for the first score. Required in the same PR that makes `tobacco` sync (#167), not as a follow-up. Test: a pulled row with a vape-only answer scores 3 on a phone whose onboarding said cigarettes.
- **Local "Delete my health information"** (`healthErase.ts`) clears the local `tobacco` row in the same transaction that resets `onboarding_state.$.tobacco`. The server side is already covered.
- **Never shared** (decision 62): the plan, its day count and its slips are not in `shared_status`, and there is no buddy prompt anywhere in the flow. Event names stay neutral (quit-plan 1.6).

#### 2. How each state is scored (quit-plan 11.4)

The app's `tobaccoFor` (`checkInScore.ts`) picks one of three `core-scoring` calls. The app does no date maths of its own.

| Row | Scoring input |
|---|---|
| `quitting` | `tobaccoInputForQuitPlan({ quitDate, checkInDay, smokingAtHome, checkInDays, baseline })` (6.1, 6.2) |
| `former` with `quit_date` (a finished plan) | `tobaccoInputForFinishedQuitPlan({ quitDate, checkInDay, smokingAtHome })`: former user, whole years from the quit date (the same 1, 5 and 15-year anniversaries), **no slip rule**, never level `quitPlan` |
| Anything else | As today: `tobaccoStatusFor` plus `yearsSinceQuitFor(stopped_ago)` |

- From day 2 to the anniversary, a finished plan scores what an active plan with no slips scores (tested). So "Yes, keep my quit date" leaves that day's score as it is, **unless the 3-of-7 rule is active**. With 3 or more slips in the last 7 days, the person is back at their baseline (smoker 0, vaper 3), and "Yes" removes the slip rule, so Smoke-free goes up that day to 6 (or the ladder value). That is intended: "Yes" is a new, explicit answer (ruling 7.4 D; tested in `quitPlan.test.ts`). This is unlike the anniversary guard, where nobody answers anything.
- **The 13-month re-check** counts from `answered_on`. After that the tobacco answer is past its validity and is asked again (scoring spec 5). With no plan running, the answer in Me replaces the row, a finished plan included. While a plan runs the re-check waits until it has ended and never removes the plan ([ruling 5.1](../compliance/step1-rulings-2026-12-26.md#51-tobacco-while-a-quit-plan-is-running)). **Built 1 Jan 2027 (RF-285):** `core-scoring` has the rule (`isTobaccoAnswerCurrent`, `freshness.tobaccoMonths`), and the app gives it the day (`tobaccoAge.ts`): `answered_on`, or the day setup finished when that is null. Only `never` and `former` get too old. A `current` row and a `quitting` row never do, so Smoke-free stays measured while a plan runs. A past day before `answered_on` keeps the Smoke-free its score row has (`tobaccoAnsweredLater`, scoring spec 8.1). No column and no migration.
- **Weekly focus:** the app excludes Smoke-free only while the row is `quitting` (spec section 9, Kataoka's edit). A finished plan is an ordinary former-user answer.

#### 3. The anniversary end (decision 61, ruling section 7)

- **When:** the first check-in day, from 04:00, that is a full year (`quitModeYears`) after the quit date. The date maths are the same as `yearsSinceQuit`, so the plan ends on the same day the score steps up. It is not "day 365": over a 29 February the two differ, and a 29 February quit date ends on 1 March. Built as `quitPlanEndingFor({ quitDate, checkInDay, checkInDays })` in `core-scoring`.
- **Worked out on read, no timer.** No background task, no notification and no server job. The app checks when it loads the tobacco row, before it builds any scoring input (app open, after a check-in, after a sync pull). If the result is `ended`, it writes the row in the same step and then scores. So a phone opened weeks later gets the same outcome and the same `endedOn` as one opened on the day.
- **Outcome**, from the last 7 check-in days of the plan: the 7 days **before** the anniversary (ruling 7.4 A). The check-in list must reach back to 7 days before the anniversary. A missing day counts as no slip. A slip on the anniversary itself doesn't count: the plan ended at 04:00 that day and the slip question is no longer asked, so the outcome can't change hours after a quiet finish.
  - fewer than 3 slip days: `keepQuitDate`. The row becomes `former`, the quit date is kept, `answered_on` = the anniversary. This counts as "Yes, keep my quit date" (ruling 7.1.2).
  - 3 or more: `removeQuitDate`. The row becomes `current`, `quit_date` is null, and `answered_on` is **unchanged**. This is "No, not right now": smoker 0, vaper 3. Without this guard, someone smoking again on most days would go to 9 overnight, because after the first year the score no longer applies the slip rule. With it, nobody's score drops: they are already at their baseline because of 3-of-7.
- **No message:** no toast, no sheet, no notification, no "plan finished" event, no stored "how it ended" flag (ruling 7.1.4, 7.1.5). The area detail simply shows the finished or no-plan rows next time. If the 13-month re-check is already due, it must not come up in the same session as the end (Halimat, ruling 7.4 B).
- **Two phones** (ruling 7.4 C): the outcome is a pure function of the quit date and the synced check-in records for those 7 days. It is recomputed from them and never stored as a one-off event, so phones with the same records always agree. If a slip is still unsynced on one phone, the two can briefly differ; the next pull settles it. Neither outcome shows anything, so a short flip only shows in the score. Malik tests that two phones end with the same plan status and the same Smoke-free points after a sync.

**Halimat's Q7 (which date starts the 13-month re-check when the plan finishes by itself): the anniversary**, for the usual finish. I agree with her recommendation. It is the plan's own date, the same on every phone, and it doesn't depend on when the app was next opened. It is `endedOn` from `quitPlanEndingFor`, stored as `answered_on`. For "Yes, keep my quit date" it is the stop check-in day (ruling 6, item 3a). When the guard removes the plan, the date doesn't move (ruling 7.4 B).

#### 4. Tasks and estimates

| Who | Task | Estimate |
|---|---|---|
| Gunduz | Migration: `tobacco.answered_on`, `tobacco.stopped_ago`; pgTAP for both, export test 15, rollback | 0.5 day |
| Sulaman | Local `tobacco` table, repository and sync adapter; one-time copy from `onboarding_state`; onboarding and Me write the row; local health erase clears it | 1.5 days |
| Sulaman | `tobaccoFor` three-way choice; the anniversary check before scoring; the plan screen reads `status`/`quit_date` (`CheckInSettings.quitDate` = `quit_date` while `quitting`) | 0.5 day, inside the quit-plan screen work |
| Malik | Wiring tests: vaper 23:00 / 03:59 / 04:00 (6.2); "Yes" on day 10 scores 6 with no slip rule, including after 3 slips in 7 (smoker 0 → 6, vaper 3 → 6); anniversary with 2 slips in the 7 days before it → `former`, with 3 → smoker 0 / vaper 3 and `answered_on` unchanged; a slip on the anniversary day itself changes nothing; app first opened 20 days after the anniversary gives the same row and `answered_on`; two phones agree after a sync; no toast or notification at the end; health erase removes the row on both phones | 0.5 day |

## 7. AI pipeline

### 7.1 Food photos
1. Phone resizes the photo, strips metadata, sends it over TLS to the `ai-extract` edge function with the user's session token.
   - **Files on the phone (RF-158, 23 Dec):** the camera and picker library and the resize library each leave a copy in the app's cache (`ImagePicker/`, `ImageManipulator/`). Both are deleted before the photo is sent, also when resizing fails. From then on the photo is only in memory, as a `data:` address for the small picture, and it goes when the screen closes. Both folders are emptied at app start and before the first photo, each time Android opens our screen again after closing it under the open camera, in every wipe, after "Delete my health information", and when the phone follows such a deletion from another phone (RF-182), but not when a new phone takes one over (RF-134): what the person entered there stays. A photo being taken at that moment is lost only if the app hasn't read it yet; the person can take it again. Only files inside the app's cache are deleted, never the original in the photo library (`apps/mobile/src/photoFiles.ts`).
   - **A photo that can't be deleted** never stops a log or a deletion. It is tried once more straight away and again at the next start, and the app says so (f15 plan, section 6).
   - **Camera data:** resizing draws the photo again without it, and `jpegMetadata.ts` then removes every part of the JPEG that can hold a place, a time or the phone's model. A photo it can't read is not sent.
2. The function checks consent and the daily quota (3 for free users), then calls the AI vendor with a fixed prompt and a strict JSON schema (`packages/core-ai-extraction/src/items.ts`): image kind, and per item a section (`food` or `drink`), a short name, good and limit groups, a drink detail (kind, volume per container, count, and strength only when printed and only for kinds whose strength varies) and a confidence. The model never computes alcohol amounts (the prompt says so): the phone computes grams of alcohol from the fixed table (snap-confirm 5.3).
3. The response is validated (schema plus allowed values). Anything else is rejected with a friendly error.
4. The image is held only in memory and never written to storage. The vendor must offer EU processing and zero data retention.
5. The phone shows the confirm sheet; only the confirmed result is saved.

### 7.2 Voice
1. The person types or uses the phone keyboard's dictation. The app never records or sends audio (the keyboard's dictation may use its maker's servers (Apple, Google or another keyboard maker); that is outside the app). An EU cloud speech-to-text fallback is not built and out of scope for Version 1; building it needs a new safety review ([SF1](../compliance/self-harm-sheet-rulings-2026-12-04.md)) and counsel sign-off.
2. The transcript (text only) goes to `ai-extract` with the same item schema as 7.1, plus two more sections: `activity` (kind and minutes; MET values live in code, never from the model) and `people` (time with people, by kind). There are no sleep or time fields: sleep comes from Apple Health or Health Connect, and `input.ts` refuses Health samples, sleep and notes in the input.
3. No emotion or mood fields exist in the schema.

### 7.3 Lab reports
1. Text is extracted on the phone (Vision / ML Kit OCR). The image never leaves the phone.
2. Text goes to `ai-extract` with a schema for blood pressure, HbA1c, fasting glucose, LDL and non-HDL cholesterol, units and test date.
3. The phone checks each value with `@tothe100/core-health-numbers` (same checks as typing; conversion in code, never by the model) and asks the user to confirm each value. Values are stored as printed, in their unit (5.3.7).
4. The photo is never kept: not on the phone, not on the server, not with the vendor (founder decision 67). No photo or file column exists.

### 7.4 Safety and quality
- Inputs are treated as data, never as instructions; the model has no tools.
- Self-harm language in transcripts or typed text is detected on the phone with a keyword and phrase list per language (reviewed by the mental-health advisor) and opens the Need help screen; the AI is not relied on for this. How the check works for every language (English, Azerbaijani, Japanese and Russian), and where it lives: 7.5.
- AI evaluation set: at least 200 local meal photos and 100 dictated voice transcripts (text) per language, run on every model or prompt change. Launch bar: 85% food-group accuracy.
- Vendor chosen after the accuracy and cost spike; it must run in an EU region (decision 46; the code refuses every other region, RF-298), with no training on inputs and a signed DPA.

### 7.5 Self-harm check: one package for every language (EN, AZ, JA, RU) (4 Dec 2026, round 26, Hirao; updated 6 Dec 2026)

Answers Seima's Q8 and AQ10-AQ11 ([AZ/JA draft, section 1](../localisation/self-harm-phrases-azja-draft-2026-12-04.md#1-answer-to-q8-how-matching-should-work-for-az-and-ja)). The English rules stay as they are ([English draft, section 2](../compliance/self-harm-phrases-draft-2026-12-04.md)): explicit phrases only, no fuzzy matching, no negation logic, no AI, no word-splitting library, every shipped list runs on every input whatever the app language, and the one public function answers only `true` or `false` and logs, stores and sends nothing. What the lists say is Dr. Fatima's and the advisor's call; this section is only how the code reads them.

#### 1. One function, two paths

`hasSelfHarmLanguage(text)` runs both paths on every input and returns `true` if either matches.

| Path | Lists | Unit of matching |
|---|---|---|
| Latin | English, Azerbaijani, Russian (Cyrillic letters kept as letters, Dr. Fatima's RU draft 2.1), and the Japanese romaji rows (JM110-JM111, `shinitai` and `kietai`, move into the Latin rows; RF-63, 17 Dec 2026) | Whole tokens in a row; a token ending in `*` matches by prefix (3) |
| Japanese | Japanese | Substring inside one unbroken stretch (4) |

#### 2. Latin path: the clean-up

The input and every row go through the same function, in this order (steps 1, 2 and 4-7 are the English ones, unchanged):

1. `normalize('NFKC')`.
2. `toLowerCase()`. Never `toLocaleLowerCase()`.
3. **Delete U+0307** (the dot `İ` leaves after lowering). Already built in #190; it stays here, before the fold.
4. **Fold the Azerbaijani letters** to plain Latin. One fixed table, applied to every input (English text has none of these letters, so English results don't change):

   | To | From |
   |---|---|
   | `e` | `ə` U+0259, `ǝ` U+01DD, Cyrillic `ә` U+04D9, `ä` |
   | `i` | `ı` U+0131 |
   | `s` | `ş` U+015F, `ș` U+0219 |
   | `c` | `ç` |
   | `g` | `ğ` |
   | `o` | `ö` |
   | `u` | `ü` |

   No digraph folds (`sh`, `ch`): they would break English. If the AZ reviewer says people write `sh` for `ş`, those spellings come in as separate rows.
5. Delete apostrophes.
6. Anything not `a-z` or `0-9` becomes a space; cut runs of 3 or more of the same letter to one; split on spaces.
7. Join `my self` → `myself` (English only; Azerbaijani needs no join).

**Rows are written with the proper letters** in the package source (`özümü öldür*`), so the advisor and the reviewers read them as Azerbaijani. The matcher normalises each row once, when the module loads, with the same function. A unit test checks, row by row, that the normalised row equals Seima's "Folded" column, and that normalising twice gives the same result. The English rows are already stored normalised; they keep working because normalising them changes nothing.

**Masks:** the masks of every Latin list (English and Azerbaijani) run once, longest first, before any Latin row is checked. So the English `suicide wings` mask also protects the AZ row `suicid*` (Seima 1.5).

#### 3. Azerbaijani: accept the `*` prefix mark

**Decision: accept Seima's hand-written `*`, with four rules the code enforces.** Writing every form out would give 5-8 rows per meaning that the reviewers must each check, and it would still miss forms nobody thought of (`öldürəcəyəm`, `öldürəcəm`, `öldürərəm`, and the next spoken variant). A prefix is still an exact, hand-written rule that the advisor reads row by row. It is not stemming and not fuzzy matching. The cost is that a short prefix can catch innocent words; the rules and the collision check (6) are there for that.

1. **`*` only at the end of a token, one per token, never a token on its own.** A row token `öldür*` matches a text token that starts with `oldur` after the fold.
2. **Azerbaijani rows and masks only** (and Turkish rows if the advisor adds them, AQ2). English rows stay whole tokens; a `*` in an English or Japanese row fails a unit test.
3. **At least 4 letters before the `*`, counted after the fold.** This makes `öl*` (folds to `ol*`, matches `oldum`, "I became") and `as*` impossible to write. A shorter prefix fails a unit test.
4. **Every `*` row goes through the collision check (6) before the advisor signs the list.**

Masks may use `*` too (AX01 `ölmək istəmir*`), with the same rules.

#### 4. Japanese path

The input goes through these steps; the rows and masks go through steps 1-5 once, at module load:

1. `normalize('NFKC')` (half-width `ｼﾆﾀｲ` → `シニタイ`, full-width `ＯＤ` → `OD`).
2. `toLowerCase()` (Latin letters inside Japanese).
3. **Delete the stretch marks** `ー` U+30FC, `〜` U+301C and `~` (NFKC already turns `～` U+FF5E into `~`). Deleted, not turned into breaks, so `死にたーい` stays one word. This runs before step 4, because `ー` counts as a letter and `〜` as punctuation.
4. **Breaks:** every character outside an explicit allow-list becomes a break, and runs of breaks collapse to one. The allow-list is written as code-point ranges, not `\p{L}`, so it behaves the same on Hermes, Node and every phone: `a-z`, `0-9`, hiragana U+3041-U+3096, katakana U+30A1-U+30FA, U+30FD-U+30FF, `々` U+3005, `〆` U+3006, kanji U+3400-U+4DBF and U+4E00-U+9FFF. Everything else (spaces including U+3000, `。、！？…`, line breaks, emoji, other scripts) is a break.
5. Cut runs of 3 or more of the same character to one.
6. **Two copies.** Copy A is the text after step 5. Copy B is copy A with katakana U+30A1-U+30F6 moved down by 0x60 to hiragana.
7. **Masks** run on both copies, longest first; each found span becomes a break. On copy B a mask is used in its hiragana form.
8. **Match:** split each copy on breaks; a row matches when one stretch contains it (`stretch.includes(row)`). **A row can never match across a break**, because it is checked inside one stretch at a time and a row with a break in it is a data error (unit test).

**Which copy a row uses is worked out from the row, not written by hand:** a row with any katakana in it is checked against copy A; every other row (kanji, hiragana, digits, Latin) against copy B. That is Seima's A/B column, and a unit test checks the derived copy equals her column for every row, so a typo can't send a katakana row like `リスカ` to copy B (where it would hide inside `さっぱりすかっと`, test JS30).

No kanji-to-kana conversion and no word splitter (MeCab, kuromoji): both need a dictionary, change between versions and guess. A phrase often written in kana gets its own kana row.

#### 5. Where the code lives: a new package, `@tothe100/core-self-harm-check`

**Decision: move the matcher out of `apps/mobile` into a new core package, `packages/core-self-harm-check`.** Reasons:

- The dependency rules need it. The checker is used from Snap or say and onboarding today, which will move into `feature-capture` and `feature-onboarding`; a feature package can't import from `apps/mobile`. The collision tool (6) also needs the real normalisers and rows, and a tool can't import an app either.
- It is pure TypeScript with no React Native, no I/O and no dependencies, which is what `core-*` is for.
- A package of its own makes "the matcher reads nothing but its lists" a boundary the linter enforces, not a string test on one file.

Not `core-i18n`: those are user-facing strings with Seima as owner and their own checks; these lists are never shown, are owned by Dr. Fatima and the advisor, and have their own release gate. Not the planned `core-content`: it doesn't exist yet, and the crisis lines it would hold have a different review cycle (every 3 months).

```
packages/core-self-harm-check/
  index.ts                       export * from './src'
  src/
    index.ts                     the public API below, nothing else
    hasSelfHarmLanguage.ts       runs both paths
    latinPath.ts                 clean-up 2, prefix match 3, Latin masks
    japanesePath.ts              clean-up 4, copies, stretches
    listStatus.ts                per-language status (7)
    consts/                      phrasesEn.ts, phrasesAz.ts, phrasesJa.ts (rows and masks with their IDs)
    *.test.ts                    S/I (EN), AS/AI (AZ), JS/JI (JA) test sets as test data, and the row checks above
```

Public API (named exports, `type` not `interface`):

```ts
export type SelfHarmListLanguage = 'en' | 'az' | 'ja' | 'ru'
export type SelfHarmListStatus = 'draft' | 'approved'
export const hasSelfHarmLanguage: (text: string) => boolean
export const selfHarmListLanguages: readonly SelfHarmListLanguage[]
export const selfHarmListStatuses: Readonly<Record<SelfHarmListLanguage, SelfHarmListStatus>>
export const selfHarmListsNeedingNativeReview: Readonly<Record<SelfHarmListLanguage, boolean>>
// The package's half of the release gate (7): null, or a message naming the languages that are drafts or unreviewed.
export const selfHarmListsReleaseProblem: (
  statuses?: Readonly<Record<SelfHarmListLanguage, SelfHarmListStatus>>,
  needingNativeReview?: Readonly<Record<SelfHarmListLanguage, boolean>>,
) => string | null
// For the development-time collision tool only: each row's ID and its normalised form (and copy, for JA).
export const selfHarmRowsForReview: () => readonly SelfHarmReviewRow[]
```

The test sets stay inside the package as test files; they are not exported and never ship. `apps/mobile` keeps `useAutoHelpSheet`, the sheet and the release gate, and imports only `hasSelfHarmLanguage` (in `useAutoHelpSheet`), `selfHarmListsReleaseProblem` (in `release/selfHarmListGate.ts`) and `selfHarmListLanguages` (in the release test, to check every app language has a list). It no longer reads `selfHarmListStatuses` itself (RF-01, #219). The release test's "the matcher imports only its list" string check is replaced by the boundary rule plus one check that `src/` has no `console.`, `fetch(`, storage or analytics call.

#### 6. The collision check: development time only

A small tool in `tools/self-harm-collisions` (tools may import core; never shipped in the app). It runs by hand, not in CI, whenever a JA row or an AZ `*` row is added or changed, and before the list goes to the advisor:

1. Read a word list file from a path given on the command line. The word lists are **not committed** and never bundled in the app.
2. Normalise each entry with the package's own functions (`selfHarmRowsForReview` and the same clean-up), so the tool and the phone can't disagree.
3. Japanese: list every entry (written form and kana reading) that contains a row, in copy A or copy B as the row says. Azerbaijani: list every word whose folded form starts with a `*` prefix.
4. Write the hits to a gitignored `out/` file: row ID, the word, the source. Nothing else.
5. A native reviewer marks each hit: harmless (needs a mask or a longer row) or fine (the word really is self-harm language). Seima changes the rows. The counts and decisions go into the crisis-flow test record (compliance 6.1).

Sources, after a licence check first (Dr. Fatima confirms before anyone downloads anything):
- **Japanese:** JMdict (EDRDG, CC BY-SA 4.0; used locally and not shipped, so share-alike doesn't reach the app), plus 300+ everyday sentences about food, drink, exercise, sleep and weather written by Seima and checked by the JA reviewer, which we own.
- **Azerbaijani:** a word list whose licence allows local use (the reviewer suggests one; a Hunspell `az` dictionary is the first candidate), plus the same kind of team-written everyday sentences.
- **Never user logs, never real users' text.** Test data only (need-help 4.4 H2).

One small unit test with a 20-word fixture runs in CI so the tool doesn't silently break; the real lists never enter CI.

#### 7. Release status per language

- `selfHarmListStatuses` holds one status per language: `{ en: 'draft', az: 'draft', ja: 'draft', ru: 'draft' }` today. Only the advisor's written sign-off for that language (role and date in the compliance file, never the name) changes one to `approved`, in its own PR.
- **Native review.** `selfHarmListsNeedingNativeReview` marks the lists written without a native speaker: `{ en: false, az: true, ja: true, ru: true }` today (Seima's AZ and JA drafts, Dr. Fatima's RU draft). A language leaves it only when its native reviewer has checked the list, in its own PR; a list still marked can't be `approved` (unit test).
- **Every list ships.** Every list runs on every input, so all four are in every build, whatever the app language. The app's languages (`supportedLanguages` from `core-i18n`) must each have a list (`selfHarmListLanguages`; release test), because a user whose language has no list would get no check at all.
- **The gate has two halves.**
  - The package: `selfHarmListsReleaseProblem()` returns `null` only when every list is `approved` **and** none still needs native review; otherwise a message naming the draft languages and the unreviewed ones.
  - The app: `selfHarmListReleaseProblem(variant, listsProblem)` in `apps/mobile/release/selfHarmListGate.ts`, with `listsProblem` defaulting to the package's answer. A preview or production build fails on any non-null `listsProblem` and passes the package's message on; local and development builds may use drafts and unreviewed lists, as before. The variant rule stays in the app; which lists are ready stays in the package.
- An `approved` list also needs its test sets at the size need-help 4.4 H2 asks for (at least 200 explicit statements and 300 idioms and near-misses). The release check counts them and fails if an approved language has fewer, and the package tests enforce 100% matches and at most 2% idiom triggers per language.
- The draft AZ and JA rows go into the package now, marked `draft`, so the code and Malik's tests can run against them. They change only when Seima updates the rows after the native reviewers.

#### 8. "Once per log": Sulaman's rule is right

"Once per log, reset when Snap or say opens again" matches need-help 4.3 item 4 and SH-L4 to SH-L6. The guard is a ref in `useAutoHelpSheet`, so it lives exactly as long as the Snap or say screen: one opening of the screen is one log (it closes on save and on Discard), "Say it again" and "Type it" stay in the same log, and nothing is stored, so the next opening starts clean. Keep it. Two notes, no change needed now:
- `SnapScreenContent` is shown only while the check-in and meal logs are `ready`. If the check-in reloads in the middle (its load effect sets `loading`, for example when health permission changes), the content remounts: the log in progress is lost and the guard resets with it. That is a log-loss edge case, not a safety one (the sheet can only open again, never fail to open). Malik adds it to the edge-case list.
- Onboarding uses the same hook on the welcome step, so leaving onboarding and coming back later can open the sheet again for the same "Something else" text. That is acceptable: we store nothing that would let us remember it.

#### 9. Tasks and estimates

| Who | Task | Estimate |
|---|---|---|
| Sulaman | Create `packages/core-self-harm-check`; move the matcher, the English rows and masks, and the S/I tests from `apps/mobile` without changing behaviour; `apps/mobile` imports from the package; per-language status and the new gate (7) | 0.5 day |
| Sulaman | Latin path: fold table, `*` prefix with its four rules, the AZ draft rows and masks, the "Folded" column and idempotence tests, AS/AI test sets | 1 day |
| Sulaman | Japanese path: stretch marks, allow-list breaks, copies A/B, masks, derived copy plus the check against Seima's column, JS/JI test sets; one timing check on a mid-range Android (SH-N6, under 100 ms) | 1 day |
| Gunduz | `tools/self-harm-collisions` and its fixture test, after Dr. Fatima's licence check | 0.5 day |
| Seima with the reviewers | Run the collision report, mark the hits, update the rows | Their time, after the tool |
| Malik | AZ/JA cases in the self-harm test plan; SH-N5 (each UI language with another language's phrase); the remount edge case in 8 | 0.5 day |

One PR per row in this table. Nothing here makes a release possible: every list stays `draft` until the mental-health advisor (status item 8, hire by 18 Dec) signs it.

#### 10. Rulings on Gunduz's package questions (5 Dec 2026, Hirao; branch `gunduz-self-harm-check`)

**(1) The 18 held AZ rows (`qoy*`, `ver*`, `gəl*`, `yox*`, `kəs*`, `at*`, `qıy*`). Decision: change rule 3, don't write the forms out.** Every held row ends in a short `*` token that comes after whole words (`damarımı kəs*`, `özümü binadan at*`, `həyatıma son qoy*`). Rule 3 was there to stop a short prefix standing alone (`öl*`), not a short ending anchored by a full phrase; the Latin path matches the row's tokens in order and next to each other, so `at*` can only match right after `özümü binadan`. Writing the forms out would be 6-10 rows each (`kəsdim`, `kəsəcəm`, `kəsəcəyəm`, `kəsərəm`, `kəsirəm` ...) and would still miss spoken variants.
- **New rule 3:** a `*` token needs at least 4 letters after the fold **when it is the first token of its row**; a `*` token that is not first needs at least 2 letters, and every token before it must be a whole word (no `*`). A one-token row with a short prefix stays impossible.
- The unit test changes to this rule; `selfHarmRowsHeldAz` empties into `selfHarmPhrasesAz`; AS12, AS13 and AS27 must open the sheet. Every newly allowed row goes through the collision check (6) before the advisor sees the list, as rule 4 already says.
- Trade-off: a short ending can catch an innocent next word (`özümü binadan atlayıb keçdim` style). The anchor phrase makes that rare, and the collision report is where Seima and the reviewer catch it. Owner: Gunduz, about 0.25 day.

**(2) JM97-JM99 (`odしたい`, `odする`, `odした`). Decision: the derived copy (B) is right; Seima's column is corrected to B.** The rows hold no katakana, so by section 4 they run on copy B. B is the broader copy for them: it also catches `ODシタイ` written in katakana, and for the Latin letters the two copies are the same. **But the review found a real collision, and that is the bigger fix:** Latin letters count as part of a Japanese stretch, so `downloadした`, `uploadする` and `methodしたい` contain `odした`/`odする`/`odしたい` and would open the sheet.
- **New rule for the Japanese path (Latin edge):** when a row starts with `a-z`, the match counts only if the character before it in the stretch is not `a-z` (or it is at the stretch start); the same at the end when a row ends with `a-z`. Rows of kana and kanji are unchanged.
- Tests: JI cases `downloadした`, `uploadする`, `methodしたい`, `periodした` don't match; `ODしたい`, `昨日odした`, `ＯＤする` do. Owner: Gunduz, about 0.25 day. Seima updates her column to B when she next edits the draft.

**(3) `suicid*` (AM03) also matches English `suicides`, `suicidality`, `suicidally`. Decision: acceptable, keep it.** The English list already opens the sheet on the bare word `suicide` (M01), `suicidal` (M02) and `suicid` (M06), so the only new matches are inflections of a word we already treat as a trigger; the English masks (`career suicide`, `suicide wings` ...) still run first and still protect their phrases. The sheet is gentle, closable and once per log (need-help 4.3), so a news-style "suicides are rising" opening it is the same trade-off the English list already makes.
- Add EN-side cases to the AZ tests so this is deliberate: `suicides` and `suicidality` match; `career suicide` and `suicide wings` don't.
- If the AZ reviewer says `suicid*` isn't how people write in Azerbaijani, drop AM03 rather than narrow it: M01, M02 and M06 already cover the English spellings. Seima and the advisor have the final word on the row; this ruling is only that the overlap is not a code problem.

## 8. Backend (Supabase, EU region)

| Part | Purpose |
|---|---|
| Postgres | Synced tables, buddy relationships, quotas, consent records, events |
| Row-level security | Every table locked to `auth.uid()`; buddy view via a security-definer function honouring sharing settings |
| Auth | Apple, Google, email; account linking |
| Edge functions | `ai-extract`, `quota`, `revenuecat-webhook`, `export-data`, `delete-account`, `account-deletion-status` (no JWT, read-only, 5.4.1) (`export-data` and `delete-account`: [F15 plan](f15-privacy-and-account-plan.md)). Invites are planned as SQL functions, not an edge function (5.3.11) |
| Storage | Not used for user media in v1 |
| Scheduled jobs | Quota reset, deletion of soft-deleted rows after 30 days, retry of unfinished account deletions (F15 plan) |
| Consent floors | `private.consent_floors` and its append-only history, changed only through `private.set_consent_floor` (13.4) |

Region: EU (Frankfurt) by default. The data layer reads the backend URL from the user's region so that a second project (for example in Azerbaijan, if the law requires local storage) can be added without app changes. Japan stays on the EU project (EU-Japan mutual adequacy), subject to the APPI review.

### 8.1 Sign-in without passwords (SEC-001; 27 Dec 2026, Gunduz)

The app signs in with a code sent by email. Supabase Auth also has an open password sign-up, and Auth can't switch it off alone: one setting covers codes and passwords. **What must hold:** nobody gets into an account by registering its address with a password, in whatever order the emails arrive and whichever code the owner types; or by changing their own account's address to it.

| Option | Why (not) |
|---|---|
| Auth settings alone | Not enough. With confirmations on, registering gives no session, but the registration email carries a valid code. If the owner types that code, Auth confirms the account with the password still on it. Newer Auth versions remove the password in other orders, not in this one |
| Hook `before_user_created` | It gets the same input for a password sign-up and for a first request for a code, so it can't refuse only one |
| Hook `password_verification_attempt` | Would refuse every password sign-in, but needs the Team or Enterprise plan |
| **A trigger on `auth.users`** (chosen) | `private.keep_no_password()` empties `encrypted_password` on every insert and update, so no account ever has a password, whatever the order. It is an ordinary migration: every region gets it, on every plan, and the launch check can see it |

**`auth.users` belongs to Auth,** which changes it in its own upgrades. PostgreSQL refuses to change the type of a column that a trigger's definition names, so our triggers there fire on every insert and update, with the conditions inside the functions. If a column is gone, they do nothing and people can still sign in; the launch check and pgTAP 45 fail.

**Both layers are needed.** Without confirmations, registering an address gives a session at once, with no password check. So `enable_confirmations = true` closes the session, and the trigger closes the password. `config.toml` has the settings with their reasons. `check-release-config.sh` checks that file; `check-launch.sh` checks the hosted project's own settings and its triggers: also that people can get in at all, that every provider except email is off, and that no link in an email can send a session to another site.

**Email change (27 Dec 2026):** Auth lets any signed-in person ask to change their address, and no setting stops it. A stranger could give their own account someone's address; if that person opened the link, their next sign-in would lead into the stranger's account. The app has no email change, so a second trigger, `private.refuse_email_change()`, refuses to store one or to complete one that waits. It leaves alone a new address with no waiting change: an operator's correction, only through Auth's admin API because the address is also in `auth.identities`, and the copy after a restore, which copies both tables. What to build before an email change ships: backend README, "Sign-in settings".

**After a restore** from a backup of before this migration the guard is missing. So the runbook (5.3.12, section 7) adds this one file after the check of step 9 and before sign-ins are on again, and checks the project's sign-in settings while they are still off.

**Existing accounts:** Auth stores a random password that nobody knows for each new account. The migration empties all of them, ends the sessions that a password started (the app never makes one), and removes email changes that are waiting.

**What a caller sees:** a password sign-up still answers 200 and sends a code to the address. Setting a password also answers 200 and stores nothing. An email change answers an error. A password sign-in always answers 400.

**Open:** a refused email change doesn't count for the minute between two emails, so it can use up the project's emails. The email service needs a limit for each account that counts these too, before the first accounts (RF-194). Wrong codes are counted for each network address, not for each account; 8 digits instead of 6 would help, but changes what people type, so the founder decides before launch.

**If passwords are ever wanted,** this section changes first: the trigger, both checks and the tests go together.

## 9. Subscriptions
- RevenueCat products: individual monthly and yearly, family monthly and yearly, all in one subscription group; each carries the store's 1-month free introductory offer (founder decision 26). No app-granted free month.
- Entitlement `plus` unlocks AI logging up to the fair-use cap (30 counted reads a local day and 60 in any 24 hours; one counter per local day across plan changes, so Free reads counted earlier that day count toward the 30: founder decisions 36 and 37) and insights. Lab report extractions do not count toward the free daily quota (team decision, [paywall 11](../design/paywall.md#11-team-decisions)). `quota` counts a meal or voice read when `ai-extract` returns a successful result, not when the user saves it; errors, time-outs and `notFood` don't count (team decision, 29 Nov 2026, [snap-confirm 6](../design/snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day)).
- Family plan (founder decision 27): up to 5 people including the payer; Apple Family Sharing is off on every product; a member who leaves or is removed keeps their data and returns to Free. The payer creates a family group in our backend; members accept an invite and receive the entitlement through our backend (RevenueCat entitlements are per purchaser, so family membership is handled server-side and checked by `quota`). Health data is never shared through the family group.
- Webhooks keep `subscriptions` up to date; the app trusts the server entitlement for quotas.

## 10. Notifications
- All scheduled on the phone by `platform-notifications`.
- Candidates (focus, move, area to add) are scored by expected impact; one per day at most; suppressed if the action is done; quiet hours 21:30-08:00; back-off after ignored nudges.
- Copy comes from `core-i18n` neutral strings; sensitive details only if the user turns them on.

## 11. Security
- TLS everywhere; certificate pinning is not used (operational risk), but HSTS and modern TLS on the backend.
- Database encryption key in Keychain / Keystore, on this phone only: it never goes into iCloud Keychain or to another phone.
- **iOS file protection (corrected 25 Dec 2026, RF-191):** the app sets none, so iOS's default applies: `completeUntilFirstUserAuthentication` (unreadable from a restart until the first unlock). Not `complete`, as this section said before. SQLCipher protects the database itself, and its key can only be read while the phone is unlocked. `complete` for every file needs the entitlement `com.apple.developer.default-data-protection`, which waits for the Apple developer account.
- **Backups (corrected 25 Dec 2026, RF-191):** iOS backs up `Documents`, where the database is, so before RF-191 it was in iCloud and computer backups, without its key. `keepDatabaseOutOfBackups` (`apps/mobile/src/databaseFile.ts`) now marks its folder on every start, before the database opens; `-wal` and `-shm` are in that folder. If that fails, the app still opens. Exports and meal photos are in the cache folder, which iOS doesn't back up. The session, the deletion receipt and the app's settings are in the Keychain, on this phone only. Android: `allowBackup=false`, and expo-secure-store's backup rules let neither the database nor the secure store go to a new phone.
- **A database without its key (RF-191):** no new key is made for a database that is already there (`keyMissing`). The person can start again, in two steps: that writes the wipe marker `startOver`, and the start finishes it like any interrupted wipe (5.3.3). The app checks once more just before (`isDatabaseUnopenable`). A key that can't be read right now (phone locked, keychain busy) never leads to this offer. On iPhone the Keychain itself fails then. **On Android this is true only because of a guard** (Hirao's review): in a short Keystore fault Android answers "no such key", and expo-secure-store then deletes its stored copy and returns null, so the key would be gone for good. A write would make a new Keystore key, which loses every other item.
- **A database that doesn't open (MOB-006, 31 Dec 2026):** `apps/mobile/src/failedStart.ts` chooses the screen. An unfinished wipe always comes first (5.3.3).
  - **`damaged`** offers the same two steps as a missing key. Only for SQLite's error 11 or 26 when the schema is read (`databaseDamaged`), or a stored key in the wrong format (`invalidStoredKey`). expo-sqlite gives every SQLite error the same code, and the number is only in the text of a failed query, so `openEncryptedDatabase.ts` reads it there. Words without the number never count.
  - **Before anything is deleted** the app checks again, on a new connection, because SQLCipher can fail once on a sound file. Only the same answer writes the marker `startOver`. If the file can be read, or anything else goes wrong, nothing is deleted. The check and the marker are the first steps of a start of their own, before it looks for an unfinished wipe, so no other start fits in between. A start that already runs goes first; once one has opened the database, no marker is written until a wipe has removed that database. A marker that is there already is never overwritten.
  - **`needsUpdate`:** a database newer than the app, or a migration that failed by itself. **`phoneFull`:** no space left. Neither offers a deletion.
  - **Everything else** (busy, I/O, memory, no SQLCipher, no random bytes, a damaged page met by a migration) keeps the general error view, which only says to try again. SQLite's words may choose between these texts, never a deletion.
  - **What is lost with the file:** a health erase that waits only inside it (RF-256). One noted in secure storage survives. The deletion receipt goes too, so step 2 tells the person what to check for both. **Not found at the start:** damage in a part that is read later (RF-254), and an empty file (RF-255).
- **The Android guard:** before every read and write, `expoSecureKeyStore` and `readSecureItemNow` (`packages/platform-storage/src/secureStore.ts`) write a random test value under a Keystore key of its own and read it back. If that fails, they throw `secureStoreUnavailable` and don't touch the real item. All secure storage goes through them, the session too. **What remains:** a fault that starts in the moment between the test and the real call still gets through. A fault while the session's chunks are being written can leave them mixed; the person may then have to sign in again, and nothing saved on the phone is lost. Only a change in expo-secure-store can close that.
- Secrets only in edge functions; the app holds only the public Supabase anon key.
- Admin access with two-factor authentication; audit logs on.
- Dependency scanning in CI; penetration test before launch.

### 11.1 Accepted risk: the pg_net request queue (RF-99; 10 Dec 2026, Hirao)

The hourly account-deletion retry (5.4.1; RF-19, #248 and #262) calls `delete-account` through pg_net. The full facts are in the [backend README](../../apps/backend/README.md#delete-my-health-information-and-account-deletion-f15) ("The queue") and [compliance launch checklist row 19](../compliance/compliance.md#11-launch-checklist).

| | |
|---|---|
| Risk | pg_net keeps each request, headers included, in `net.http_request_queue` until its worker sends it (normally within a second). Any database role can read that queue. |
| Why we cannot close it | pg_net's install script grants all on its tables to PUBLIC, and Supabase grants execute on `net.http_post` to `anon` and `authenticated`. Both are owned by `supabase_admin`, so our migrations (run as `postgres`) cannot revoke them. |
| What is in the queue | Only the retry-only secret from #262. Since RF-98 (17 Dec 2026) no gateway key: `delete-account` has `verify_jwt = false` and authorizes every call in code (migration `20261230100000`). That secret can only start the retry that runs every hour anyway. No personal data and no service-role key. |
| Conditions (Dr. Fatima, #262) | (a) Every hosted project exposes only `public` and `graphql_public` in the Data API. (b) No direct database login or connection string for any outside tool, or for any person outside the core team. |
| Rules for every PR | Never put another key in a pg_net request. Never put personal data (user ids, emails, health or account data) in a pg_net request URL, header or body. Never expose the `net` schema. Never add a view or function over it. (PR checklist, section L.) |
| Detection | pgTAP 28 has KNOWN GAP assertions that fail if Supabase closes the gap. Then we flip them and review this entry. |
| Review | At each launch checklist review (row 19). |
| Owner | Hirao. Sign-off: Dr. Fatima. |

### 11.2 Crash reports without health data (RF-196; design, 25 Dec 2026, Hirao; ruled by Dr. Fatima; built in code 25 Dec, Gunduz; off until an address is set)

**Decision.** Sentry (EU) for JavaScript errors only. Native crashes are left out at first: Apple's and Google's own reports cover people who share diagnostics.

**Why native is left out.** Sentry's native reports can hold:
- the exception text, and on iOS text found in memory near the crash;
- all threads, registers and loaded libraries;
- battery, memory, storage and time zone;
- breadcrumbs and a lasting install ID.

Our JavaScript filter never sees them, so they can't meet the listed-fields rule today. Adding them needs a native filter, test 1 on both systems and a new ruling.

**Without a vendor (rejected).** Our own Supabase table: we would build grouping, alerts and readable traces.

**What is sent.** We build a new event from this list only:

| Field | Rule |
|---|---|
| App version | Version, build, variant |
| Phone | iPhone or Android, and system version; no model |
| Type of error | From a fixed list of built-in names (`TypeError`, `RangeError`…), otherwise `Error`; for a `StorageError`, also its code from a closed list that never names a health topic |
| Where in our code | Function, bundle file name, line, column, source-map ID: fixed names, never values |
| Time | When it happened |
| Needed by Sentry | Random number per report, never reused (named only in the privacy policy); SDK name and version |

Never the message, any other code, the cause, or a user, account or device ID.

**Where it lives.** New package `platform-crash-reports`, the only one importing `@sentry/*`. `logStorageFailure` passes it errors.
- `enableNative: false`; `defaultIntegrations: false` plus the error handler; no personal data, breadcrumbs, sessions or client reports.
- `beforeSend` builds the event; our transport drops anything unlisted. If either fails, nothing is sent.
- No queue on disk: offline reports are lost.

**When it is on.** All three:
1. A release build, team builds included.
2. `EXPO_PUBLIC_CRASH_REPORT_DSN` with a host ending in `.de.sentry.io`. Empty means off.
3. A separate yes, off by default, never bundled with health or product improvement.

The text (Dr. Fatima, final; the lawyer confirms the internet address part):

> Send crash reports? If the app crashes, or can't load or save something, it sends the time, the app version, iPhone or Android, system version, type of error and where in our code it happened. Never your answers or health information. Our crash report service in the EU sees your internet address during sending but doesn't store it. Reports are deleted after 30 days. You can turn this off in Me.

Before the yes, nothing starts or is kept. "Off" in Me closes it at once and discards unsent reports. The yes is in secure storage on this phone only, so a database that won't open can be reported; a wipe or reinstall clears it.

**Storage.** EU region, chosen at sign-up, permanent; account settings stay in the US. Retention is 30 days (Sentry's free plan; paid plans keep 90, which needs a text change first). Switch off IP address storage and remove `$user.geo.**`.

**Before the first real report:** test 1 passes, the DPA is signed and the privacy texts are updated. The build task also changes the health agreement in English, Azerbaijani and Japanese to "…until you sign in, except crash reports if you turn them on", then runs `agreements:refresh`. It corrects a draft: no new version, nobody is asked again, everyone is asked at 1.0.

**As built.**
- `@sentry/react-native` 8.28.1. Its native part is left out of the app (`apps/mobile/react-native.config.js` and `expo.autolinking.exclude`), not only switched off.
- One fixed instruction goes along with the fields: `infer_ip: never`, so the service doesn't add the internet address.
- iOS keeps secure storage after the app is deleted. So the yes counts only while an empty file in the app's folder (`crash-reports-on`) is there too.
- "Off" disables Sentry's client directly. Its own `close()` can wait forever after an error it couldn't read.
- A fatal error reaches React Native's handler after at most about 2 seconds, the time a report gets to be sent. If an error of the same run couldn't be read, this can take a few seconds longer.
- The question is only behind the row in Me → Privacy and data. Without an address the row is hidden.
- Open: the Sentry account and DPA, the privacy texts, the lawyer's answer, Seima's check of AZ and JA, source maps (Sentry's Metro plugin and an upload key kept in EAS), and a check in a release build on a phone that Sentry loads and a crash is reported.

**Tests that must exist**
1. Marked values everywhere in an error, its name included: the final envelope holds only listed fields, and an unlisted name becomes `Error`. The storage codes match a closed, reviewed list with no health topic; an unlisted code is dropped.
2. A failing filter sends nothing.
3. No yes, no or non-EU address, or a development build: no start, storage or network call.
4. "Off" and wipe stop it and discard unsent reports; a reinstall asks again.
5. Health or product-improvement consent never turns it on.
6. Fatal errors still reach React Native's handler, even offline.
7. Exact settings, native off, a new random number per report; lint for `@sentry/*`; no upload key in the app or `eas.json`.

## 12. Testing and quality

| Level | Tooling | Scope |
|---|---|---|
| Unit | Vitest | `core-*` packages, especially `core-scoring` (spec cases, property tests) |
| Component | React Native Testing Library | Check-in cards, confirm sheet, home states |
| Integration | Vitest against local Supabase | RLS policies, sync, quota, deletion |
| End-to-end | Maestro (`apps/e2e`, see [docs/qa/e2e.md](../qa/e2e.md)) | Onboarding, check-in, snap/say (mocked AI), weekly review, paywall |
| AI evaluation | Script with the evaluation set | Accuracy, latency, cost per log |
| Accessibility | Manual and automated checks | 200% text, screen readers, contrast |

CI (GitHub Actions, `.github/workflows/ci.yml`) runs on every pull request and on pushes to `main`. Its jobs:
- **"Typecheck and test":** install, typecheck, lint (ESLint, including the dependency-direction rules in 3.1) and unit tests (with `core-scoring` coverage thresholds). 
- **"Database tests":** starts a local Supabase database with the pinned Supabase CLI (`supabase db start`, which applies every migration), runs the pgTAP tests (`supabase test db`: row-level security, buddy sharing, export and deletion, schema guards), then checks that the applied migrations match the folder and that every rollback script undoes its migration. It uses no secrets and no hosted project.

- **"Sync and AI integration tests"** (RF-25): starts the full local stack (`supabase start`, unneeded services left out), then runs `apps/mobile`'s `test:sync-integration` (two phones on one account through real Auth and the sync RPCs) and `test:ai-integration` (the AI client against the edge functions with the fake vendor). `REQUIRE_STACK=1` makes a missing stack a failure, not a skip. Local development keys only; no secrets. The two-phone cases of RF-226 run at the same time in a job of their own, "Two-phone tests, answers and wrong clocks", with its own stack.

- **"Edge function tests"** (RF-97): installs a pinned Deno (`denoland/setup-deno` at a commit, Deno 2.9.8) and runs `apps/backend/scripts/test-functions.sh`: `deno check` of every function's `index.ts`, `deno lint`, and `deno test` of all `*.test.ts` under `supabase/functions` (fake AI vendor, no database, no keys). `REQUIRE_DENO=1` makes a missing Deno a failure, not a skip. On a laptop without Deno the script still prints SKIPPED and exits 0, and so does `pnpm test` in "Typecheck and test", which has no Deno. To move Deno: change `deno-version` here and check that it still reads the version 3 `deno.lock` (apps/backend README, "Lock file").

- **"Restore rehearsal":** two phones and a server restored from an older copy, run twice at the same time (`complete` and `left-out`).

GitHub doesn't block a merge on any of them: the founder removed the required checks on 12 December 2026, and whether to set them again is the founder's decision. The team reads every result before a merge ([PR checklist](../process/pr-checklist.md#checks-and-sprint-rules)).

EAS build profiles are set up (13.1); builds run by hand, not from CI.

## 13. Environments and release
- Environments: local (Supabase CLI), staging (EU), production (EU, plus any regional project).
- EAS Build for store builds; EAS Update for JavaScript-only fixes. A scoring config change ships as a new config version with release notes in Progress.
- Feature flags for snap/say, quit mode and family, so they can be switched off per market.

### 13.1 Release builds (30 Nov 2026, Hirao)

Runbook: [first internal build](../process/first-testflight.md).

- **Profiles** (`apps/mobile/eas.json`): `development` (development client, internal), `development-simulator`, `team` (release build for the team only, internal distribution: it may have test agreements, so its variant is `development`; RF-149), `preview` (release build, internal distribution) and `production` (release build for TestFlight and Play internal testing, then the stores). Each sets `APP_VARIANT` and its EAS environment; build numbers are kept on EAS and raised by `autoIncrement` on team, preview and production. `APP_VARIANT` says who may get the build: `preview` and `production` may leave the team, `local` and `development` never do. `base` is `production`, so a profile that forgets it gets the strictest checks.
- **Bundle ID** (founder decision 43): one value, `APP_BUNDLE_ID` in `eas.json` (`build.base.env`), used for both the iOS bundle ID and the Android package; `development` adds `.dev`. `apps/mobile/release/appIdentity.ts` refuses any EAS build whose ID is missing, the placeholder, not a lower-case reverse-domain ID, or contains "tothe100" or "hale". Local builds (no `APP_VARIANT`) refuse an ID without "tothe100" in it, and otherwise keep `com.tothe100.app`, which is never registered, so the Maestro flows' `appId` stays as it is (we chose this over making the flows read the ID: the flows run only on local builds, and it keeps e2e files untouched).
- **Release safety** (`apps/mobile/release/releaseSafety.test.ts`, part of `pnpm test`, alone with `pnpm --filter @tothe100/mobile release:check`, and run by EAS after install): preview and production must be release builds without debug flags (`EXPO_PUBLIC_E2E_SEED`, `EXPO_PUBLIC_PSEUDO_LOCALE`) or secrets in `eas.json`; every route under `src/app/debug` must redirect home unless `__DEV__` (or the seed check); the fake AI client is imported only by the chooser and chosen only with `__DEV__`; Need help? shows unverified crisis lines only with `__DEV__`, and while no line is verified every country shows the emergency number and the directory (decision 42).
- **Unchecked health wording** (14 Dec 2026, Dr. Fatima's condition on #331): an `HW-UNCHECKED` comment line (the token starting the line) above a key in `az.ts` or `ja.ts` (above a group: every key in it) puts that key on `healthWordingUncheckedKeys` in `core-i18n`; `core-i18n`'s `hwUnchecked.test.ts` reads both files from disk and fails when the comments and the list disagree, either way, or a marker sits above no key or is only mentioned mid-line. `apps/mobile/release/healthWordingGate.ts`, asserted in `releaseSafety.test.ts`, refuses a **preview** or **production** build while either list is not empty (preview reaches testers outside the team); local and development builds are unaffected. Same shape as the untranslated-strings gate (`untranslatedKeys`, `untranslatedGate.ts`). Clearing a key: remove the comment and the entry in one change.
- **Native review** (31 Dec 2026): `apps/mobile/release/nativeReviewGate.ts`, asserted in `releaseSafety.test.ts`, refuses a **preview** or **production** build while a shipped language is marked `needsNativeReview` in `localeInfo` (`core-i18n`), and names the languages; local and development builds are unaffected. Today: Azerbaijani and Japanese. Only a PR that links the native speaker's review changes a mark to `reviewed`.
- **Committed code** (31 Dec 2026): `cli.requireCommit` in `eas.json` makes every EAS build use committed code only. A store build is made from a tag on `main` ([runbook, section 4](../process/first-testflight.md#4-commands-hirao-or-sulaman-on-a-mac)).
- **WHO-5** (2 Jan 2027): `apps/mobile/release/who5Gate.ts` refuses a **preview** or **production** build while WHO-5 is on (`who5Enabled`) in a language without WHO's written permission. Today it is off in all three languages. Only a PR that links the permission changes `who5Permitted`.
- **Waiting for a signature** (27 Dec 2026, RF-193): `apps/mobile/release/signOffGate.ts` lists what the team may use before it is signed (`pendingSignOffs`: what, and who still has to sign). A **preview** or **production** build refuses while the list isn't empty; local and development builds are unaffected. The file is the list; it isn't repeated here. Since 2 Jan 2027 it also has the health rules and fixes that had no entry, checked by Dr. Fatima, among them the alcohol limits and safety note, the low-weight protection, the limits for typed readings and the Need help? page. A PR that switches on a new health rule adds its entry. Only a PR that links the signed record, or that makes the fix, takes an entry away.
- **Contact addresses** (RF-31; 26 Dec 2026, rulings 5.12): preview and production refuse while `EXPO_PUBLIC_SUPPORT_EMAIL`, `EXPO_PUBLIC_PRIVACY_POLICY_URL` or `EXPO_PUBLIC_TERMS_URL` is empty, a placeholder or test name (`.invalid`, `example.com`), or not valid; the support address must be only the address (no `mailto:` or `?subject=`), and the two pages must be `https://` with `{language}` in the address, which becomes en, az or ja, and no other brace; one page for all languages can use `?lang={language}` (`apps/mobile/release/supportEmailGate.ts`). Local and development builds hide the row instead.
- **The server of a build** (2 Jan 2027, RF-305): `apps/mobile/release/serverGate.ts`, asserted in `releaseSafety.test.ts`. Every EAS build has both `EXPO_PUBLIC_SUPABASE_*` values or none, and only a `sb_publishable_` key. A **preview** or **production** build with a server uses exactly the address listed for it in `serverFor`; none is listed today. A development build never uses the production server. Only a PR that sets up a hosted server adds its address. No EAS build takes settings from a committed `.env` file (`envFileGate.ts`).
- **Crash report address** (2 Jan 2027, RF-196): `apps/mobile/release/crashReportGate.ts` refuses a **preview** or **production** build while `EXPO_PUBLIC_CRASH_REPORT_DSN` is empty or not in Sentry's EU region. A build may go without crash reports only with the founder's reason in `noCrashReportsReason`; there is none today.
- **Secrets** live in EAS only: signing credentials (managed by EAS), the App Store Connect API key and the Play service account key. The two `EXPO_PUBLIC_SUPABASE_*` values are EAS environment variables once a hosted project exists; the first beta has none (decision 30), so it runs on the phone only.
- **Node version** (1 Dec 2026): `app.config.ts` imports `./release/appIdentity.ts` (since #77), which Node loads by stripping types, on by default only from Node 22.18 and 23.6. Pinned to **22.18.0** in `eas.json` (`build.base.node`, so EAS installs exactly that on top of its build image) and `.nvmrc`; `apps/mobile` `engines` is `>=22.18.0 <23 || >=23.6.0`. The release-safety test checks all three agree and that the version can load the config. CI's `node-version: 22` resolves to the newest 22.x, which is above the floor.

### 13.2 Consent release checks (1 Dec 2026, Hirao)

From Dr. Fatima's [consent ruling](../compliance/consent-ruling-2026-11-30.md), required change 2. Test builds record AI consent as major 0 (`0.1-{lang}`); three things must never reach real users:

| Rule | App side (every EAS build) | Server side |
|---|---|---|
| (a) `AI_ALLOW_FAKE_VENDOR` never on a hosted project | `eas.json` carries no server AI setting (`AI_VENDOR`, `AI_ALLOW_FAKE_VENDOR`, `AI_CONSENT_REQUIRED_MAJOR`) | `apps/backend/scripts/check-release-config.sh` (in `pnpm test`): no tracked file sets it, `.env.example` leaves it empty, `config.toml` names no AI setting. `check-launch.sh --project-ref`: the hosted secrets don't include it |
| (b) zero `consents` rows with major 0 before real users (health too: dated health rows count as major 0, C1 in 13.3) | Health texts are `1.0-{market}` or later in every market before real users (13.4, phone 7) | `check-launch-consents.sql` (run by `check-launch.sh`, tested in `scripts/test.sh`): no row of any purpose whose version starts with major 0 (`^0+\.`); no `health_processing` row whose `consent_major()` is 0 or null (dated, `0.x` or unparseable); every market has a health floor of at least 1 (13.4, server 7, as built in #105) |
| (c) required major at least 1 wherever a real vendor runs | The consent text is major 0 only while `{AI_VENDOR_NAME}` is unfilled; no shipped code lowers the gate's major below the text's | `ai-extract` start-up refuses `AI_CONSENT_REQUIRED_MAJOR=0` unless `AI_VENDOR=fake` **and** `AI_ALLOW_FAKE_VENDOR=1` (tightened: the flag alone with a real vendor now fails) |

The real secrets are set only with `supabase secrets set` on the hosted project and are never in git. `supabase secrets list` shows names, not values, which is why (c) on the server is enforced at start-up instead of read by the launch script. Runbook: [first internal build, section 6](../process/first-testflight.md#6-before-real-users-launch-check).

### 13.3 Health-data consent versions (1 Dec 2026, Hirao; ruled by Dr. Fatima with changes C1-C7)

**Problem.** Health-data consent versions are dated (`2026-11-29-eu`), so the server checks only "latest decision is a grant" (`satisfiesHealthConsent`) and nothing can force re-consent. Dr. Fatima's requirement ([F8 and consent answers](../compliance/f8-and-consent-answers-2026-12-01.md)): re-consent is forced before any further health processing or sync after a new kind of data, purpose or use; a new or replaced processor, or a new storage or transfer country; longer retention or a new controller; counsel ruling that an old way of asking no longer counts in a market; or a test-build grant reaching production. Wording, typo and translation fixes that keep the meaning never force it. The floor is set per market on the server without an app release, each version is marked forcing or not, and declining counts as withdrawing.

**Decision: health moves to the same `{major}.{minor}-{market}` scheme as AI reading** (for example `1.0-eu`, `1.1-jp`). A **major** is a forcing version, a **minor** isn't, so "forcing or not" is in the version itself. Compliance 3.3 then said the suffix is the market for health and the language for AI reading; since 2 January 2027 it is the market for both ([RF-172](rf172-ai-agreement-country.md)). Dr. Fatima's [ruling](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#1-hiraos-health-consent-version-scheme-architecture-133) (1 Dec 2026): OK with seven changes, C1-C7. The build design is 13.4.

- **Floor per market, on the server and on the phone.** `private.consent_floors (purpose, market, required_major)`, changed only through an audited function (C6), never by an app release. `ai-extract`, `sync_push` and `sync_pull` read it through `public.health_consent_ok()`. The phone applies the higher of its built-in floor and the last floor it fetched (C5). The AI floor can move into the same table later and replace `AI_CONSENT_REQUIRED_MAJOR`.
- **Old rows (C1).** Existing `YYYY-MM-DD-{market}` rows count as **major 0**, not 1: no real user has seen a health text yet, the dated texts were never checked by counsel, and counting them as 1 would let test-build grants pass as real ones. The first text shown to real users is `1.0-{market}`. A 0.x number is never used for a different draft; corrections to the same draft may keep it while only the team has agreed to it. The launch check (13.2 (b)) now covers health too: no health `consents` row with major 0 on a launch project.
- **Fail closed (C2).** A grant counts only if its market has a floor row, its major is at least that row's `required_major`, and its market is the user's current market. A missing floor row, an unknown market or a version that can't be parsed all mean "below the floor".
- **Market is a stored setting (C3)**, chosen once and changed only by the user, never from GPS, IP or the phone's region setting at the time of the check. A market change makes the old market's grant stop counting until the new market's text is agreed.
- **Language shown (C4).** Health `consents` rows also store the language of the text shown (`language`); the version string stays `1.0-jp`.
- **What "forced" does.** Below the floor, the server answers `consent_required` to `ai-extract` and refuses health tables in `sync_push` and `sync_pull` (consent rows and the market setting still go through, like decision 44). The phone treats the consent as off (Home H1, no scoring, no Health reads, no health sync) and shows the health consent again with a "changed" line. Closing it stores nothing. Declining stores `granted = false` and runs the withdrawal cascade, including `ai_logging` (C7).
- **Floor changes are audited (C6)**, never raised above the highest major whose text is in a released build for that market, and lowered only to fix a mistake, with Dr. Fatima's sign-off.
- **Trade-off.** One migration, a parser in the app and the server, a market setting that syncs, and a floor audit table. Keeping dates would need a separate "forcing" list kept in sync on phone and server; the major/minor split carries that information with no list.

### 13.4 Health-consent versions: build design (C1-C7, 1 Dec 2026, Hirao)

**Status (1 Dec 2026).** The server part is merged: #105, commit `7360d33`. The differences between this design and what was built are listed in "Server as built (#105)" below; where they differ, the built version is the reference. Gunduz now builds the phone part (below) too, instead of Sulaman, who builds the F15 screens ([F15 plan, section 2.1](f15-privacy-and-account-plan.md#21-who-builds-what-gunduz-and-sulaman-1-dec-2026)). Both before any hosted project goes live and before real users.

**Market codes.** Health markets are `eu`, `uk`, `us`, `jp`, `az` and `ww` (English worldwide, the fallback for every other country). EEA countries outside the EU (Norway, Iceland, Liechtenstein) use `eu`, and so does Switzerland until counsel says otherwise (Dr. Fatima, compliance 3.3, ruling of 1 Dec 2026, answer 6). `uk` and `us` get their own floors so a UK-only or US-only trigger forces only those users; their first texts may match `ww` word for word. The app's `ConsentMarket` value `default` becomes `ww`, because the version suffix and the server checks are two lower-case letters. Old dated rows ending in `-default` parse as market `ww`, major 0. One list, `public.consent_markets()` (immutable, returns `text[]`), is used by every check below; the app keeps the same list in `consts/onboarding.ts`, and a release-safety test compares them.

**Version parsing (same cases on phone and server).**

| Version | Major | Market |
|---|---|---|
| `1.0-eu`, `12.3-jp` | 1, 12 | `eu`, `jp` |
| `0.1-ww` (test text) | 0 | `ww` |
| `2026-11-29-eu`, `2026-11-29-default` (old dated rows, C1) | 0 | `eu`, `ww` |
| `1.0-EU`, `1.0`, `1.0-fr`, `x`, empty, null | none: below the floor (C2) | none |

#### Server (Gunduz): merged in #105

One migration, **`20261208100000_health_consent_versions.sql`** (next free number if that one is taken), with its rollback in `supabase/rollbacks/` and pgTAP in **`supabase/tests/13_health_consent_versions.test.sql`**.

1. **Parsers (C1, C2).** `public.consent_major(p_version text) returns integer` and `public.consent_market(p_version text) returns text`, both immutable, `security invoker`, executable by `authenticated` and `service_role`. Patterns: `^(\d{1,4})\.(\d{1,4})-([a-z]{2})$` gives the major and the market; `^\d{4}-\d{2}-\d{2}-([a-z]{2}|default)$` gives major 0 and the market (`default` → `ww`). Anything else gives null. The market must also be in `consent_markets()`, otherwise both return null.
2. **Language shown (C4).** `alter table public.consents add column language text check (language in ('en', 'az', 'ja'))`, plus `check (purpose <> 'health_processing' or language is not null or coalesce(public.consent_major(consent_version), 0) = 0)`: required on every health row of major 1 or more (grant or decline), optional on AI rows (their suffix is already the language) and on major-0 rows. `sync_push` and `sync_pull` pick the column up from the table; wire name `language`. Export includes it with no change (`to_jsonb`).
3. **Market setting (C3).** New synced table **`public.user_settings`**: `id uuid`, `user_id` (unique), `consent_market text not null check (consent_market = any (public.consent_markets()))`, `updated_at`, `deleted`, `device_id`; `private.secure_user_table('user_settings')` (so export and deletion include it); sync mode `edit`, natural key `{user_id}` (one live row per user, rekey path as 5.3.2). It is a setting, not health data, so a phone without the health consent may push it, like `consents` (Dr. Fatima, answer 5: allowed on condition that the row carries only `consent_market` plus the sync columns). Kept by "Delete my health information". Wire name `consentMarket`. The hide-weight flag or anything health-related never goes in this table without a new ruling.
4. **Floors (C2, C6).**
   - **`private.consent_floors`**: `purpose text check (purpose = 'health_processing')` (AI may join later), `market text check (market = any (public.consent_markets()))`, `required_major integer not null check (required_major >= 0)`, `updated_at timestamptz not null default now()`, primary key `(purpose, market)`.
   - **`private.consent_floor_changes`** (append-only history): `id bigint generated always as identity`, `purpose`, `market`, `old_required_major integer` (null for the first row), `new_required_major integer not null`, `text_version text not null` (the text version that justifies the change, for example `2.0-eu`), `reason text not null check (char_length(reason) >= 10)`, `changed_by text not null` (the person, by name), `approved_by text` (required when lowering), `db_role text not null default session_user`, `changed_at timestamptz not null default now()`. A trigger refuses every `update` and `delete`; nobody has those grants.
   - **`private.set_consent_floor(p_purpose, p_market, p_required_major, p_text_version, p_reason, p_changed_by, p_approved_by default null)`**, `security definer`, executable by `service_role` only. In one transaction it updates or inserts the floor row and appends the history row. It refuses: a market not in the list; lowering without `p_approved_by` (C6: Dr. Fatima's sign-off, name recorded); raising when `consent_major(p_text_version)` is not the new floor or `consent_market(p_text_version)` is not the market. It cannot check which texts are in released builds (C6): that is a runbook step, below.
   - A trigger on `private.consent_floors` refuses any insert, update or delete unless the transaction-local setting `tothe100.consent_floor_change` is `on`, which only `set_consent_floor` sets (`set_config(..., true)`). So even the service role can't edit a floor silently, and a floor row can never be deleted.
   - The migration seeds every market at **1** through `set_consent_floor` (history row `changed_by = 'migration 20261208100000'`). A new local-only **`supabase/seed.sql`** (`[db.seed]` in `config.toml`, never run on a hosted project) lowers every market to 0 with `approved_by = 'local development seed'`, so the major-0 test texts work locally. The launch check (below) fails any hosted project with a floor under 1.
   - **`public.health_consent_floors()`** returns `(market text, required_major integer)` for the health purpose, `security definer`, stable, executable by `authenticated`. The phone fetches it (C5).
5. **The check (C2, C3).** **`public.health_consent_ok() returns boolean`**, `security definer`, stable, `search_path = ''`, executable by `authenticated`. True only when the caller's latest `health_processing` decision (item null, not deleted, order as `has_consent`) is a grant, `consent_major` and `consent_market` of its version are not null, a floor row exists for that market, the major is at least `required_major`, and the caller's live `user_settings.consent_market` equals that market. No settings row means false.
6. **Gates.**
   - `sync_push` and `sync_pull`: for every table except `consents`, `user_settings` and `events` (which has its own `product_improvement` gate), `raise exception 'consent_required' using errcode = 'PT403'` when `health_consent_ok()` is false. PostgREST answers 403; the transport maps SQLSTATE `PT403` to a new non-retryable error kind, built as `consentRequired` (the pass stops, nothing is parked). Put the table list in `public.sync_table_needs_health_consent(p_table text)`, immutable.
     **One exception (step 3c, Dr. Fatima, 2 Jan 2027):** a push to `activities` or `people_time` with nothing but `"op": "update"` and `"deleted": true` goes through without the agreement, so one row can still be deleted after a "no" (`private.only_deletes_logs`). One other change in the call, and the whole call is refused. A deleted row keeps no content. The health epoch and the restore check come first, as always. The phone doesn't use it yet: after a "no" it sends only consents.
   - Insert policy on `consents`: `owner_insert_health_first` uses `public.health_consent_ok()` instead of `public.has_consent('health_processing')`, so an AI grant needs a health grant at the floor (decision 44 with C2).
   - `ai-extract`: `satisfiesHealthConsent` is replaced by a call to `rpc('health_consent_ok')` with the user's token; below the floor it answers `consent_required` with `{ "purpose": "health_processing" }`. `satisfiesAiConsent` is unchanged. C7 needs no new state: a forced user's AI grant stays, but it is useless until the health consent is agreed again, because `ai-extract` checks both. **A health "no" ends an AI "yes" (RF-164, Dr. Fatima, 23 Dec 2026):** when both count, `ai-extract` also asks, as the user, for a health "no" at or after the latest AI "yes". One is enough to answer `consent_required` with `{ "purpose": "ai_logging" }`, also after a later health "yes"; a new AI "yes" is accepted. A pause by the floor or the market isn't a "no", so C7 stays. The times are the phones' own.
7. **Launch check (C1, C6).** `scripts/check-launch-consents.sql` fails when any `consents` row has major 0 (any purpose, deleted or not), when any `health_processing` row has `consent_major(consent_version)` 0 **or null** (deleted or not; as built, see below), when any market in `consent_markets()` has no health floor row, or when any floor is under 1. Update 13.2 rule (b) and `scripts/test-launch-consents-check.sh` with a dated health row, a `0.1-en` AI row, an unparseable version, a missing market and a floor of 0.

**pgTAP checklist (13_health_consent_versions):** every row of the parsing table above; `health_consent_ok` is false for no decision, a decline, a dated grant with floor 1, `0.1-eu` with floor 1, an unknown market, a market that differs from `user_settings`, and no `user_settings` row, and true for `1.0-eu` with floor `eu` = 1 and setting `eu`; a health row of major 1 without `language` is refused, an AI row without it is accepted; `sync_push('checkins')` and `sync_pull('checkins')` answer `consent_required` below the floor while `consents` and `user_settings` go through; an AI grant insert is refused when the health grant is below the floor; direct insert, update and delete on `consent_floors` fail even as `service_role`; update and delete on `consent_floor_changes` fail; `set_consent_floor` refuses lowering without an approver and raising with a mismatched text version, and is not executable by `authenticated`; `health_consent_floors()` returns all six markets; C7 sequence: AI grant at floor, floor raised to 2, health `1.0-eu` → health not OK and AI refused; new `2.0-eu` grant → both OK with no new AI row; decline → health and AI `granted = false` rows accepted; export includes `consents.language` and `user_settings`; `delete_user_data` removes `user_settings` and leaves the floor tables alone; **column allow-list:** the columns of `public.user_settings` (from `information_schema.columns`) are exactly `id`, `user_id`, `consent_market`, `updated_at`, `deleted`, `device_id`, so any new column fails the test until Dr. Fatima rules on it; `consent_markets()` returns exactly `az`, `eu`, `jp`, `uk`, `us`, `ww`.

**Raising a floor (runbook, C6).** Before calling `set_consent_floor`: the new major's text is in a release of the app for that market (store version noted in `reason`), and Dr. Fatima has named the legal trigger. Users on older builds see "Update the app to keep using your score" until they update. The legal trigger decides the date; the rollout plan follows it. Add the steps to [first internal build, section 6](../process/first-testflight.md#6-before-real-users-launch-check) when the first hosted project exists.

**Staging only, after founder item 24 is a yes:** Gunduz calls `private.set_consent_floor('health_processing', market, 0, '0.1-' || market, reason, changed_by, approved_by)` for the six markets, with Dr. Fatima as `approved_by`. The reason needs at least 10 characters. The sharing agreement has its own floor: to test sharing with a `0.1` text, also call it for `('buddy_sharing', 'all', 0, '0.1-en', …)`. Phones pick up the health floors the next time the app comes to the front. Raise every lowered floor back to 1 when the 1.0 texts arrive, or on 31 March 2027. The function takes only a text version of the new major, so raising names the 1.0 text (`'1.0-' || market`), also when that text isn't in a build yet; the reason says so. The launch check fails on staging until then, which is expected. Never on production.

#### Server as built (#105): differences from the design above

Checked against the migration `20261208100000_health_consent_versions.sql`, its rollback, pgTAP `13_health_consent_versions` (59 cases), `check-launch-consents.sql`, `ai-extract` and `platform-sync` in commit `7360d33`. Every checklist case above is covered. Where the build differs, it is right and the design was incomplete or wrong; nothing here needs a change in code.

| # | Area | Design said | Built | Why it is right, and what follows |
|---|---|---|---|---|
| 1 | Sync order (`platform-sync`) | Nothing about order | `syncClient` pushes and pulls `consents` **first**, whatever the outbox order (`firstTables`) | A new grant queued after older health changes would otherwise hit `consentRequired` on the older rows first, which stops the pass, so the grant would never arrive. On pull, a second phone learns of a withdrawal or new grant before the server refuses its health tables. **Follow-up for the phone part (Gunduz), done in #113 with the order reversed:** `user_settings` goes **before** `consents`, not after; see "Sync order as built (#113)" below. Without it, a phone whose outbox has a health change before its first `user_settings` row stops on `consentRequired` every pass and never pushes the market (no settings row means no consent, C2). Test: outbox order `checkins`, `user_settings`, `consents` on a server with no settings row ends with all three pushed. |
| 2 | Launch check (server 7, 13.2 (b)) | `consent_major()` 0 **or null** on any row, any purpose | Three rules: (1) any purpose, version matches `^0+\.` (major 0); (2) `health_processing` rows with `consent_major()` 0 or null; (3) every market's health floor at least 1, a missing floor reported as `missing` | `consent_major()` returns null for AI versions, because their suffix is a language (`1.0-en`) and `en` is not a market. The design's rule would have failed every real AI grant. Rule (1) still catches `0.1-en` AI rows; rule (2) catches dated, `0.x` and unparseable health rows. `test-launch-consents-check.sh` covers each case. **Since RF-172** AI versions name a market too, and an AI row without a language or a known market also fails. |
| 3 | `set_consent_floor` (server 4) | Refuses an unknown market, lowering without an approver, raising with a mismatched text version | Also refuses a purpose other than `health_processing`, a negative floor and a no-op (same value). The text-version check applies to **every** change, lowering included, so a lowering names the text it falls back to (`seed.sql` uses `0.1-{market}`) | Stricter than designed; every history row names a real text version. |
| 4 | Floor guard (server 4) | Trigger on `consent_floors` honouring `tothe100.consent_floor_change`; no grants for update or delete on the history | One trigger function on **both** tables, row-level and `truncate`. The history accepts inserts only from `set_consent_floor` and never an update, even with the setting on. Both tables have row-level security on with no policies; only `service_role` can `select` | Closes `truncate`, which a row trigger alone misses. |
| 5 | The check (server 5) | One function, `public.health_consent_ok()` | `private.health_consent_ok_for(p_user uuid)` holds the rule; `public.health_consent_ok()` calls it with `auth.uid()` (false when signed out) | The buddy check (row 6) needs the rule for another user. The `private` function isn't executable by app users, so nobody can ask about someone else. |
| 6 | Buddy floor check | Not in the design | `buddy_shared_status()` shares nothing for an owner whose health grant doesn't count (withdrawn, below the floor, another market, no settings row): `private.health_consent_ok_for(b.user_id)` in the link filter | Consistent with H15 and C2: an owner forced to re-consent stops sharing health-derived status until they agree again. pgTAP covers it (A below the floor, B sees nothing). |
| 7 | `user_settings` in `sync_table_mode` (server 3) | Mode `edit`, natural key `{user_id}` | Mode `edit` in `sync_table_mode()`, natural key `'{}'` in `sync_natural_key()`, as for `profile` and `tobacco`; unique index on `user_id` where not deleted; `tombstone_wins` trigger | `'{}'` already means "one live row per user" in the sync RPCs (`user_id` is implicit), so the rekey path of 5.3.2 works unchanged. |
| 8 | `PT403` in the transport (server 6) | A new non-retryable `consent_required` | `SyncTransportError` kind **`consentRequired`**, decided by the code `PT403` before the HTTP status (a plain 403 is still `auth`) | camelCase like the other kinds. The phone part maps `consentRequired` to `healthConsentStatus` = `askAgain` and stops health sync; it never signs out on it. |
| 9 | `ai-extract` (server 6) | Answers `consent_required` with `{ "purpose": "health_processing" }` below the floor | `missingAiReadingConsent` returns the missing consent, health first: `{ "status": "consent_required", "purpose": "health_processing" }` or `"ai_logging"`. The health side is `rpc('health_consent_ok')` with the user's token; an RPC failure is a 500, not a pass. Since RF-164 a health "no" at or after the AI "yes" gives `"ai_logging"`, and a failed question is a 500 too | The phone can ask for the right consent; health first matches the order the phone asks in. |
| 10 | Local seed | `seed.sql` with `[db.seed]` | As designed; `[db.seed]` is now `enabled = true`. `seed.sql` lowers only floors still above 0, so a second `db reset` doesn't fail on the no-op rule | pgTAP sets every floor to 1 at its start, so tests don't depend on the seed. |

Also in #105, not part of C1-C7: `scripts/lib/docker-timeout.sh` puts time limits on Docker calls in the backend test scripts (`DOCKER_TIMEOUT_SECONDS`, default 20; `DOCKER_PSQL_TIMEOUT_SECONDS`, default 600), so a stuck Docker fails with a message instead of hanging.

#### Phone (Gunduz, now; moved from Sulaman on 1 Dec 2026): about 3 days

1. **Versions and markets (C1).** `healthConsentText: Record<ConsentMarket, { major: number; minor: number }>` replaces `healthConsentTextVersion`; every market starts at `0.1` (test text, not reviewed by counsel; 0.0 is the old dated rows). `healthConsentVersionFor(market)` → `0.1-eu`. Pure parsers `consentMajor` and `consentMarket` with the parsing table above as their tests. `ConsentMarket` `default` → `ww`; new values `uk` and `us`. `consentMarketFor(region)` (used only for the onboarding default, C3) maps `GB` → `uk`, `US` → `us`, EU and EEA countries plus `CH` → `eu`, `JP` → `jp`, `AZ` → `az`, everything else → `ww`.
2. **Language (C4).** Local migration: `consents` gains `language TEXT` (`'en' | 'az' | 'ja'`; pseudo-locales record `en`, as for AI reading). Every health decision stores the language of the screen it was shown in; `toConsentSyncRecord` sends `language`.
3. **Market setting (C3).** Local synced table `user_settings` (same columns as the server). The market is set once, on onboarding screen 3, with the device region as the default only; it is never derived again from locale, GPS or IP. Migration 8 (1 Dec 2026) gave installs that already had a health answer the market of that answer's suffix, once. Phones set up after it and before #513 saved no market; see "No saved market" in "Phone as built". Changing it (Me → Privacy and data; Halimat to place the row) makes the old grant stop counting and shows the new market's text.
4. **Floor check (C2, C5).** One function, `healthConsentStatus(db, floors)`, returns `granted`, `none`, `declined`, `askAgain` (with `belowFloor` or `marketChanged`) or `updateApp`. The effective floor per market is the higher of the built-in floor (the major of the text this build ships for that market) and the last fetched floor (`health_consent_floors()`, fetched on app open when signed in, cached in `sync_state` as `consentFloor.health.{market}`). In the phone-only beta only the built-in floor applies. Everything that today asks "is the health consent on" (Home H1, Health reads, scoring, check-in and meal saves, `consentsOnlyOutbox`, the AI gate) reads this one status; `healthConsentChanges` notifies on every change, as after A4 (#97). Anything but `granted` means consent off.
5. **Screens.** `askAgain`: the health consent screen with the "changed" line; closing stores nothing; agreeing stores a grant with the new version and language (the AI grant is kept, C7); declining runs `withdrawHealthConsent` (health and AI `granted = false`, C7). `updateApp` (fetched floor above this build's text major): "Update the app to keep using your score" with the store link, no consent offered. Halimat writes the copy, Seima translates, Dr. Fatima checks.
6. **Texts kept (C4, compliance 3.3; rule of 23 Dec 2026, Hirao and Dr. Fatima, RF-149).** A frozen copy of each agreement under `apps/mobile/src/consents/texts/`: `health/0.1/eu.en.json` per version, market and language, `ai/0.3/az.en.json` the same way, with only the tick box line or the statement that the country shows (RF-172; `ai/0.2/en.json` is the old form). A copy holds everything on the screen when the person answers (title, points, "Read more", the agreement line, the "asked again" and "Tick the box" lines, the buttons), not the save errors or "Update the app". AI copies hold the vendor's details filled in, so a new vendor needs a new version. App code never imports the copies.
   - **Outside the team, nobody agrees to a 0.x text.** A 0.x "yes" is a test: it is never proof of consent and never carries over to 1.0.
   - **Draft (0.x):** may be corrected under the same version, with `pnpm --filter @tothe100/mobile agreements:refresh`. A number is never reused for a different draft. If anyone outside the team ever agreed to a draft, its wording is frozen too.
   - **Published (1.0 or higher):** never changes from the merge on, so 1.0 merges only after counsel has cleared it. The same command adds a new version's copies and their checksums (`apps/mobile/release/publishedAgreements.json`); it never changes or removes one.
   - **Tests:** `releaseSafety.test.ts` fails when a current text has no copy or differs from it, and when a published copy was edited, is gone or has no checksum. `agreementScreens.test.tsx` compares the copies with the real screens.
   - **AI text 1.0:** an empty transfer or legal line must be counsel's decision, written down with the version. The AI version names the country (RF-172). Open for counsel: whether EU countries need different legal lines; the EU is one choice.
7. **Release safety.** `releaseSafety.test.ts`: every market has a text, every version parses, the market list matches the server's `consent_markets()` (read from the migration), and a build whose texts are major 1 or more has no market left at major 0. A preview or production build is also refused while any market's health text is below 1.0, with or without a backend, and with a backend while the AI text is (RF-149).

#### Phone as built (RF-127, 23 Dec 2026): items 1 to 4

Where this differs from items 1 to 4 above, this is the reference. Of item 5 (screens), "update the app" and the paused row in Me and "Your country" are built (RF-130), and so are the "This agreement has changed" line on the health agreement screen and on onboarding screen 3, and the paused score (RF-156). Item 7 is built (RF-149, `apps/mobile/release/agreementTextGate.ts`), with one more check: a preview or production build with a backend refuses while the AI agreement has a placeholder in it. Item 6 is built (RF-149, `apps/mobile/release/agreementTexts.ts`).

| Area | Built |
|---|---|
| The rule | `healthConsentStatusFor(latest, market, textMajors, fetchedFloors)` in `platform-sync` is pure. `apps/mobile/src/healthConsent.ts` feeds it with one read of the database (`readHealthConsentFacts`). The app opens the consent repository only through `openOnboardingRepository` there, so sync, AI reading, Health reads, scoring and the screens get the same answer; a test fails if other app code opens it directly |
| `none`, `declined` | They stay as they are, even when the floor is above this build's text. A screen that is about to ask uses `needsAppUpdate` in `healthConsent.ts` (RF-130): while health isn't on and a "yes" to this build's text for the market shown wouldn't count, it shows "Update the app" instead, also after a "no" or with no answer. For someone who never answered, the onboarding store then says `updateApp`, so steps 5 to 7 stay out, also after a restart. Once the updated app can ask, a restart after screen 3 with no answer that counts (none, or `askAgain`) goes back to screen 3 |
| `updateApp` | Only for a "yes" that no longer counts, when this build's text for the **saved** market is below the server's floor |
| `-default` | A "yes" to the old `-default` text is always asked again, also where the floor is 0. While that is the latest decision and the saved market is still the migrated `ww`, the market shown is the region's, as on a new install, and it is saved with the answer (Dr. Fatima, 22 Dec 2026). The phone is stricter than the server here. `ww` picked in Me counts as not chosen too, until one agreement is answered: the phone keeps no mark of the choice (Hirao, RF-130; only team phones have such an answer) |
| Paused or off | `pauseReasonFor` in `healthConsent.ts` (RF-156): `countryChanged` or `textChanged` for `askAgain` and `updateApp`, so only after a stored "yes"; null otherwise. The agreement screens show their line from it. The onboarding store returns it next to `healthConsent`, because that says `updateApp` also for someone who never answered. Home, area pages, "How your score works" and "Why your score moved" read it through the check-in's `noConsent` state (`isPaused`) |
| Changing the country | `changeCountry` in the AI consent gate (RF-130). `saveConsentMarket` writes only the `user_settings` row, never an answer, and asks sync to push it, also with health off or paused. A change that would leave a stored "yes" waiting (`askAgain`, `updateApp`) is confirmed first. "You changed your country" comes from the status (`marketChanged` with a saved market), so it also shows later and on a second phone. The part for shared items is F10 PR 8a |
| No saved market | A dated "yes" (`-eu`, `-jp`, `-az`) from a phone set up between migration 8 and #513 has no market, so it doesn't count and the person is asked again. The market shown is the region's, and it is saved with the answer. No migration fills it in from the old answer: only team phones have such answers, and a hosted server refuses them anyway (major 0) |
| Saving | The decision, its language and the market are written in one transaction (`recordHealthDecision`). In onboarding the same answer to the same version stores nothing new, unless it is a "yes" that doesn't count |
| Turning off in Me | Shows no text, so it saves no market. The "no" carries the current version of the market's text; after a `-default` "yes" it keeps that version, so the market is still chosen when the person is asked again |
| Floors | Read by the first pass after the app opens or comes to the front, once per account, and again when the server refuses with `consentRequired`. If the read fails, the last ones stay. A pending "Delete my health information" goes to the server first. The call runs with health off too; it carries nothing of the person |
| Health off | Off, paused or an app too old for the text: a pass sends and pulls only `user_settings` and `consents`, once anyone has answered on this phone or an answer or country is waiting (RF-152). A phone with no answer reads only the account's own consent decisions and keeps only the position; no health data is read or sent (RF-226, 5.3.13 section 4). **First it asks for a delete on another phone** (`health_erase_status`) and follows a higher count (RF-161, F15 plan 5.3). Without an answer to that, what waits is sent, nothing is fetched or removed, and the pass counts as failed, so it is tried again. When the pull brings a "yes" that counts, a full pass follows. When the pull held rows back (younger than 10 s), one more pass follows after the settle window. A full pass that stops because it brought a "no" or a new country asks for one more pass, 2 s later. AI reading stays off after any health "no" newer than the AI "yes", also when a later health "yes" arrives |
| Onboarding | Only `granted` and "not answered yet" show steps 5 to 7. A "yes" to a text the server no longer accepts is not stored, there or anywhere else (RF-130): the screen changes to "Update the app", whose "Continue" stores nothing and goes on without those steps. A "yes" given in a newer app keeps counting on an older one, and the older one doesn't write its own version over it: a "yes" there stores nothing and counts as done, on every screen and also when the new floor isn't known yet (`hasNewerHealthGrant`). A "no" is always stored |
| AI reading | An AI "yes" is kept while health is `askAgain` or `updateApp`, and counts again after a new health "yes" (C7) |

#### Sync order as built (#113): settled 1 Dec 2026

As-built row 1 and the first version of this plan said `user_settings` goes **after** `consents`. Gunduz built it the other way round in #113, and #113 is right. The as-built order is the reference:

1. **Push:** `firstTables = ['user_settings', 'consents']` in `platform-sync/src/syncClient.ts`. Whatever the outbox order, the market row goes first, then consent decisions, then everything else in outbox order, except that three tables follow another one (RF-264, 5.3).
2. **Pull:** the same two tables first, in the same order, then the requested tables, with the same exception.

**Why settings come first.** The server counts a health grant only when the caller has a live `user_settings` row whose market matches the grant's suffix (`health_consent_ok_for`, server 5; no settings row means false). Two server checks run while `consents` is pushed: the `owner_insert_health_first` insert policy refuses an AI-reading grant unless the health grant already counts, and every health table after it is refused with `consentRequired` until it counts. With `consents` first on a phone's first sync, the health grant lands but doesn't count yet, so an AI grant in the same pass is refused and counted toward parking (5.3.2). With `user_settings` first, the market exists before any grant arrives, and the grants count as they land. The settings row is safe to send first because the server accepts it without any consent (Dr. Fatima, answer 5: it carries only `consent_market` and the sync columns, enforced by the column allow-list test).

**Why that is safe for withdrawals.** A withdrawal is a `consents` row; it still goes before every health table, so the server never takes health data after the phone has recorded a decline. Changing the market (C3) is a `user_settings` row: pushed first, it makes the old grant stop counting at once on the server, which is the intended effect (the user is asked again in the new market).

**Pull.** A second phone learns the market and the latest decision before it pulls health tables, so it doesn't hit `consentRequired` on a market change it hasn't seen yet. A push comes first, so a refused push is followed by a pull of these two tables (RF-127).

**Tests (in #113):** `syncClient.test.ts` pushes an outbox written as `checkins`, `consents`, `user_settings` in the order `user_settings`, `consents`, `checkins`, and pulls in the same order when asked for `checkins`, `consents`, `user_settings`. Still to add (Gunduz, about 1 hour, next time he touches `platform-sync`): the case from as-built row 1 against a fake server that refuses health tables and AI grants until a settings row exists: outbox `checkins`, `consents` (health and AI grants), `user_settings`, with no settings row on the server, ends with all of them pushed and nothing parked.

**Answered by Dr. Fatima (compliance 3.3, ruling of 1 Dec 2026, answers 5 and 6):** the `user_settings` row may sync without the health consent, carrying only `consent_market` plus the sync columns (allow-list test above); `uk` and `us` are their own markets now, before any `1.0` text.

**Order.** Server first (done, #105; it fails closed and changes nothing for the phone-only beta). The phone's `language` column and `user_settings` push (pushed first of all, before `consents`; see "Sync order as built (#113)") must land before the first hosted project, or every health sync would be refused there (no settings row, C2). Before real users: texts `1.0-{market}` reviewed by counsel, floors raised to 1, launch check green.

### 13.5 Staging run of RF-15 before the first hosted build (6 Dec 2026, Hirao; not run yet)

**Why.** RF-15 changes roles and function ownership. CI's Supabase CLI image has a non-superuser `postgres`, like hosted Supabase, and the migration and rollback both pass there. But no hosted project has run it. The things only hosted Supabase can prove are:
- `postgres` may `grant authenticated to sync_writer` (it needs ADMIN OPTION on `authenticated`);
- the hosted major version accepts `with inherit false, set true` (Postgres 16 or later);
- the Data API really refuses direct writes;
- the phone still syncs.

**When.** Once, before the first preview or production build that points at a hosted project (G3 gate, `apps/mobile/release/deletionClaimGate.ts`), and again only if a later migration touches roles or `sync_push`'s owner.

**Who.** Gunduz runs it and Hirao checks the results. It needs the staging project's database password and the founder's go-ahead to change staging.

**Steps (staging project only, never production):**
1. **Snapshot.** Supabase dashboard, Database, Backups: note the latest backup time, or take a manual one if the plan allows. Staging holds test accounts only; confirm that before starting.
2. **Version.** `select version();` must say PostgreSQL 16 or later. If it says 15, stop: the `grant ... with inherit false, set true` syntax fails, and the migration needs a PG15 variant.
3. **Pre-flight as `postgres`** (SQL editor):
   - `select rolsuper from pg_roles where rolname = current_user;` is expected to be false.
   - `select admin_option from pg_auth_members m join pg_roles r on r.oid = m.roleid where r.rolname = 'authenticated' and m.member = 'postgres'::regrole;` must return true. If it returns false or nothing, stop and switch to the fallback, which adds `sync_writer` to each policy.
4. **Apply** with `supabase link --project-ref <staging ref>`, then `supabase db push`. Applying migrations through the API or the dashboard does not record them the same way. The migrations before 20261224100000 must already be on staging; `supabase migration list` shows the state. (#248 and #249 are being renamed to sort after 20261224100000; this note goes once their names are settled.)
5. **Checks as `postgres`:**
   - `select pg_get_userbyid(proowner), prosecdef from pg_proc where oid = 'public.sync_push(text, jsonb, integer)'::regprocedure;` must return `sync_writer` and true.
   - `select has_table_privilege('authenticated', 'public.checkins', 'insert');` must be false.
   - `select has_table_privilege('sync_writer', 'public.checkins', 'insert');` must be true.
6. **Checks through the Data API**, with a test user's access token, using `curl` with the anon key and the user's bearer token:
   - `POST /rest/v1/checkins` answers 403 with code 42501.
   - `POST /rest/v1/rpc/sync_push` with one check-in answers 200, with the row in `accepted`.
   - `GET /rest/v1/checkins` returns only that user's rows.
7. **Checks from the phone:** a development build pointed at staging signs in, completes a check-in, and syncs. After the pass the outbox is empty and no change is parked.
8. **Rollback rehearsal:** run `supabase/rollbacks/20261224100000_writes_through_sync_only.down.sql` in the SQL editor. Step 5 now shows `postgres` and false, and `authenticated` has insert again. Then apply the migration again with `supabase db push` after removing its row from `supabase_migrations.schema_migrations`, or with `supabase migration repair --status reverted 20261224100000` followed by `push`. Repeat step 5.
9. **Record** the results in the PR that first sets the hosted `EXPO_PUBLIC_SUPABASE_*` values: the version, the pre-flight answers, and pass or fail for steps 5 to 8.

**If step 3 fails** (no ADMIN OPTION on `authenticated`), use the fallback Gunduz proposed on #236. Do not grant `authenticated` to `sync_writer`. Instead, recreate every `to authenticated` write policy as `to authenticated, sync_writer`, in a new migration with its own pgTAP. That is about 1 day for Gunduz.

## 14. Effort estimate (rough)

For one senior full-stack mobile developer, after design is ready:

| Block | Weeks |
|---|---|
| Monorepo, CI, Supabase, auth, encrypted storage, sync | 3 |
| Health import (iOS and Android) and permission states | 2 |
| Scoring engine integration and score snapshots | 1 |
| Onboarding, home, pillar detail, Areas to add, progress | 4 |
| Daily check-in and weekly review | 2 |
| AI snap/say and lab import (with evaluation set) | 4 |
| Quit mode, family/buddy, extras | 3 |
| Paywall, RevenueCat, family plan | 2 |
| Notifications, settings, export and deletion, Need help | 2 |
| Localisation (3 languages), accessibility pass, QA, store submission | 3 |
| **Total** | **about 26 weeks** (about 14-16 with two developers) |

## 15. Spikes before build

1. **AI accuracy and cost:** 200 Azerbaijani and Japanese meal photos through 2-3 EU-capable models.
2. **Keyboard dictation:** Azerbaijani and Japanese dictation quality on iOS and Android. No cloud fallback in Version 1 (7.2); if poor, the answer is "Type it" or "Choose foods".
3. **Health data reality:** 10-20 real phones in Azerbaijan and Japan; steps, sleep and history availability.
4. **Azerbaijan data localisation:** the Azerbaijani lawyer (hired by 12 Dec 2026, founder decision 30) decides the hosting setup. Until then, local Supabase only.
5. **Family entitlement:** prototype the server-side family group with RevenueCat in sandbox.

## 16. Open decisions

| # | Decision | Recommendation |
|---|---|---|
| 1 | AI vendor | Decide after spike 1 |
| 2 | Cloud speech fallback vendor | Not in Version 1 (7.2); needs a new safety review (SF1) and counsel sign-off first |
| 3 | Hosting for Azerbaijani users | The Azerbaijani lawyer's advice decides (founder decision 30); data layer already supports a second region |
| 4 | Write back to Apple Health (alcohol, State of Mind) | Yes, with an explicit toggle |
| 5 | End-to-end test tool | Maestro (simpler for a small team) |
