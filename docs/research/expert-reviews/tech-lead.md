# Tech lead review: To-the-100

## Verdict

To-the-100 is buildable with Expo and Supabase, but the target user (Android, no wearable, outside the US) gets steps at best, sometimes nothing, so far less is automatic than the report assumes. The scoring rules have gaps a developer cannot code around, and the scope is about three times what 1-2 people can ship in three months. Ship an offline-first core (health import, a deterministic score, the 3-tap check-in, on-phone reminders) and add AI logging and circles one at a time once each proves itself.

## Findings (ranked)

### 1. Android without a wearable gives far less data than planned (critical)
- **Problem:** Health Connect only holds data another app writes; a phone with no watch or syncing app may have no steps.
  - Huawei phones without Google services have no Health Connect; Android 9-13 needs a separate install.
  - No mood, alcohol, UV, daylight or walking-speed types; VO2 max and mindfulness records are rare.
  - Phone sleep rarely reaches Health Connect; the report's bedtime-mode claim is unconfirmed.
- **Reasoning:** Five pillars and the Extras depend on these reads. On the main platform, "automatic" becomes manual.
- **Recommendation:**
  - Design for Android without a watch first; iPhone plus watch is the upgrade.
  - Add a native step-sensor fallback (`TYPE_STEP_COUNTER`), read on app open and in background tasks; `expo-sensors` can't fetch past Android steps.
  - Make the morning sleep tap the Android default.

### 2. Phase 1 is about 3x too big (critical)
- **Problem:** 11 pillars, two scores, 7 Extras, AI logging for five pillars, lab PDFs, calendar, circles, quit mode, guided tests, five question cadences and a crisis protocol.
- **Reasoning:** Each input path needs its own screens, edge cases, consent, tests and review notes.
- **Recommendation:** The MVP is the score with completeness, HealthKit and Health Connect import, onboarding, a tap-only daily check-in, the weekly review, quit mode (cheap, high-value), on-phone reminders, the methodology page, sign-in, sync and account deletion.

  This takes 14-18 weeks for one senior full-time developer, or 10-12 weeks for two. Later additions:

  | Feature | Extra time |
  |---|---|
  | AI meal logging, including a test set | 4 weeks |
  | Circles | 5 weeks |
  | Lab PDF reading | 3 weeks |
  | Calendar | 2 weeks |

  The full spec as written is about 8-11 months of work for two people.

### 3. The scoring rules have gaps a developer can't code around (critical)
- **Problem:**
  - The daily score has no formula.
  - "Missing data lowers completeness, not the score" doesn't say whether the score stays in absolute points or scales up from the pillars that have data.
  - HealthKit hides whether the user denied read access, so "access denied" and "no data" look the same.
  - The spec doesn't define day boundaries across time zones, how a 7-day rolling window starts, or how to avoid counting the same steps twice when they come from both phone and watch.
- **Reasoning:** Left open, these get decided by accident in code, and the methodology page becomes wrong.
- **Recommendation:** Write a one-page scoring spec that settles these points. Read data only through the platforms' totals APIs (`HKStatisticsCollectionQuery` on iOS, `aggregate` on Health Connect). They remove duplicates across sources.

### 4. Background reads and context-based reminders are unreliable (high)
- **Problem:** "Nudge when steps are behind pace" means reading data in the background in the afternoon.
  - iOS limits background updates, and HealthKit data can't be read while the phone is locked.
  - Health Connect needs a separate background-read permission and has rate limits.
  - Battery savers on cheap Android phones kill background work.
- **Reasoning:** A server can't know today's steps without constant syncing, and push text can carry health data.
- **Recommendation:** Run the reminder logic on the phone:
  - schedule tomorrow's single nudge each time the app is opened
  - re-check, and cancel it if needed, whenever a background task gets to run
  - accept that some nudges will be late or skipped
  - never send reminders from the server.

### 5. Keep data on the phone by default, with EU-only processors (high)
- **Problem:** The spec doesn't say what leaves the phone. iOS backs app data up to iCloud by default. Supabase, Expo's push service, Sentry, RevenueCat and the AI provider are all US companies.
- **Reasoning:** The less that leaves the phone, the smaller the GDPR, breach and Apple-review exposure.
- **Recommendation:**
  - Raw health samples and any free text stay on the phone.
  - Sync only daily pillar totals, check-in answers and the scoring version.
  - Encrypt the local database (SQLite with SQLCipher, key in Keychain/Keystore) and exclude it from phone backups; restore comes from your server.
  - Use Supabase Frankfurt with a signed DPA and EU-pinned functions.
  - One deletion function covers rows, files, the login account and RevenueCat; state backup retention in the privacy policy.
  - Count shared calendar events on the phone and sync only the weekly count. For UV, use approximate location once a day, only when Skin Care is on.

### 6. The AI pipeline must be narrow and run in the EU (high)
- **Problem:** Photo and voice logs bring per-log cost, errors on regional dishes, hidden instructions in uploaded files, and stored media.
- **Reasoning:** Each one is a cost, trust or GDPR risk unless the pipeline is narrow by design.
- **Recommendation:**
  - **Model:** a small vision model with a contractual EU region and zero retention (e.g. Gemini Flash on Vertex EU, Claude Haiku on Bedrock Frankfurt). Transcribe voice on the phone and send text only.
  - **Cost and speed:** roughly $0.001-0.005 per log ($0.1-0.5 per active user a month; verify current prices), 2-5 seconds.
  - **Safety:**
    - The model may return only a fixed list of food groups or tags, with no tools and no free text.
    - Code, not the AI, converts lab units and range-checks values, since a PDF can carry injected instructions. The user confirms every value.
    - Media goes straight to the model and is never stored.
  - **Launch gate:** Release only once the model scores well on 200 or more labelled local meals. Move lab PDFs to Phase 2.

### 7. Analytics can leak health data even without health values (high)
- **Problem:** Event names alone (`quit_mode_opened` reveals smoking), session replays, crash logs and push text all leak health status.
- **Reasoning:** FTC cases against GoodRx and BetterHelp were about exactly this SDK leakage.
- **Recommendation:**
  - Calculate retention and check-in rates from your own database.
  - If you add a tool, use PostHog EU with autocapture and replay off and an allowlist of neutral events; Sentry EU with screenshots off and scrubbing.
  - Write all reminder text on the phone.

### 8. Circles bring moderation and data-sharing duties (high)
- **Problem:** Apple requires filtering, reporting and blocking for any user content. Every score shared in a circle shares health data with another person.
- **Reasoning:** Free-text chat needs a moderation operation a solo founder can't run.
- **Recommendation:** Launch circles in Phase 2 with fixed interactions only: preset cheers, challenge progress and an optional overall score. Allow no free text. Keep every pillar private unless the user shares it.

### 9. The crisis protocol needs ongoing work (medium)
- **Problem:** Someone has to keep crisis line numbers current for every country. Self-harm detection on voice notes will miss some cases.
- **Reasoning:** A missed crisis is the worst possible outcome for the app and the founder.
- **Recommendation:** Don't ship AI chat in the MVP. Show crisis support on a very low WHO-5 wellbeing result or on self-harm words in a voice note, using a fixed local resource screen. Document the protocol in the data protection impact assessment.

### 10. App store review takes time (medium)
- **Problem:** Google Play reviews each Health Connect data type the app requests, and you must re-apply whenever that list changes. Health Connect also needs a screen explaining why you ask, or the permission prompt never appears.
- **Reasoning:** A rejection late in the plan blocks the launch.
- **Recommendation:** Fix the list of data types early, and get a test build through review by about week 6.

### 11. The question scheduler is a hidden piece of work (medium)
- **Problem:** Questions run daily, weekly, monthly, quarterly and yearly, depend on the user's answers, and roll over when skipped.
- **Reasoning:** Mixed into the screens, it becomes the main source of bugs.
- **Recommendation:** Build the scheduler as a separate rules module with its own tests, kept apart from the screens.

## Recommended architecture

- **Monorepo (Turborepo):** `apps/mobile` (Expo), `apps/web` (Next.js, Vercel Frankfurt, website and methodology page), `packages/scoring`, `packages/questions` (the scheduler), `packages/schemas`, `supabase/`.
- **Health libraries:** `@kingstinct/react-native-healthkit` and `react-native-health-connect`, plus one small custom native module for the step fallback.
- **Local storage:** The encrypted local database is the main copy, and changes sync to Supabase in a queue. A simple custom sync is enough; skip PowerSync and similar tools.
- **Scoring engine:** runs on the phone, so it works offline. It returns the total, each pillar's points, what drove them and completeness. Weights live in a versioned file that the methodology page also reads, and each saved score records its version.
- **Backend:** Supabase EU with per-user access rules on every table. Accounts are created only after the first score. RevenueCat for billing, with no health data.
- **Notifications:** Generated on the phone, with the one-a-day limit enforced in code.
- **Tests:** fixed scoring test cases, recorded health data from real phones, a real-device matrix, end-to-end flows, an AI accuracy test on every build, and a deletion check.

## Technical spikes to run first

1. **Android devices (1 week):** On 5 or more popular local phones without a watch, check which steps, sleep and workouts actually reach Health Connect. Test the step fallback against battery savers.
2. **Background reliability (1 week):** Measure how often iOS and Android background reads actually run by 15:00. This decides whether context-based reminders are viable.
3. **AI meal logging (1 week):** Run 200 local meal photos and 100 spoken meals through two EU-hosted models. Measure accuracy, cost and speed.
4. **Scoring spec and prototype (1 week):** Cover missing data, time zones and the floor effect, with tests.
5. **Store review (in parallel):** Put a test build through the Health Connect and HealthKit reviews.

## Decisions the founder must make

1. **How missing data affects the score.** I recommend absolute points with completeness shown beside them.
2. **The daily score formula.** I recommend today's passive data and check-in, scaled to 100, plus up to +3 from Extras. It never feeds the main score.
3. **Where health data lives.** I recommend on the phone by default, syncing only totals.
4. **Launch market.** I recommend one EU country where Samsung and Pixel phones dominate. Leave markets with many Huawei phones for later.
5. **AI meal logging in the MVP.** I recommend taps only at launch, with AI as the first premium add-on once it passes the accuracy test.
6. **Circles in the MVP.** I recommend no; add them in Phase 2 with fixed interactions only.
7. **AI vendor.** I recommend whichever wins spike 3, with a guaranteed EU region and no data retention.
8. **Analytics.** I recommend metrics from your own database, with no third-party analytics at launch.
9. **Prayer and religion data.** I recommend leaving them out at launch, because they add a second sensitive category under GDPR.
