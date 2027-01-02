# End-to-end tests (Maestro)

Owner: Malik (QA). The end-to-end level of the [test strategy](test-strategy.md#1-test-levels-and-tools). Flows live in `apps/e2e` (the place named in the [architecture doc](../architecture/architecture.md#3-repository-layout)).

## 1. What is there

```
apps/e2e/
  flows/
    smoke-launch.yaml            App launches on a fresh install
    language-en.yaml             Tab labels and screen titles in English
    language-az.yaml             ... in Azerbaijani
    language-ja.yaml             ... in Japanese
    language-switch.yaml         Japanese and back on the first screen and in Me, kept after a restart, removed by "Delete my account"
    reminder-settings.yaml       Reminders in Me: on, off, both times, the review day, Me's row, kept after a restart
    profile-weights-alcohol.yaml Profile in Me: weights and waists added, hidden and deleted; the alcohol answer
    profile-alcohol-questions.yaml  Profile in Me: the three alcohol questions after "Yes": saved, cleared, gone after "No or rarely", kept after a restart
    profile-alcohol-links.yaml      Direct links to the three alcohol questions, before and after "Yes"
    profile-weights-health-app.yaml SEED: Profile lists two weights from the health app; hide, "Keep it", delete one, still gone after a restart
    profile-and-units.yaml       Profile in Me: birth year and height; kg/lb and cm/ft in; kept after a restart, units removed by "Delete my account"
    profile-tobacco.yaml         Profile in Me: the tobacco answer without a quit plan and with one, kept after a restart
    help-and-contact.yaml        Help and contact from Me, Need help and back, the version; with addresses in the build also "Copy address"
    connected-data.yaml          Connected data from Me while not connected, the Connect step and back
    onboarding-happy-path.yaml                    Answers on every screen, consent and Health allowed, Back keeps answers
    onboarding-skip-all.yaml                      Consent given, everything else skipped: "Building your score"
    onboarding-consent-declined.yaml              "Continue without agreeing" (also ticked) gives no consent, no screens 5-7, no score
    onboarding-consent-given-health-skipped.yaml  Consent given, Health denied or not installed: score from answers only
    onboarding-resume.yaml                        Restarts on screens 3, 4, 8b and 9b open where the user left; typed numbers are kept
    onboarding-large-text.yaml                    200% text in Azerbaijani: every screen reachable, screenshots
    onboarding-alcohol-questions.yaml             The three alcohol questions after "Yes": their link before "Yes", drink sizes, Back keeps the answer, Profile shows them
    home-areas-to-add.yaml       Areas to add: Home's card and "Not now", the list, height and weight with "Is this right?", Alcohol; the count goes from 1 to 3
    home-areas-to-add-alcohol.yaml Areas to add, Alcohol, "Yes": the three questions, "Clear", the links, then "No or rarely"
    home-building.yaml           Fewer than 6 areas: "X of 11", no number anywhere; the card opens Areas to add; default-text Today layout; loading never 0
    home-check-in-done.yaml      Today after Done: done message, "Check-in, done" row, kept after a restart
    home-consent-off.yaml        Score consent off: track only, no focus card, no Your areas; Today still works; "Turn it on" opens the health consent, ✕ keeps it off
    home-large-text.yaml         200% text in Azerbaijani: no date, Today buttons stacked above the rows
    home-logo.yaml               The logo on Welcome and Home: pictures (other looks, sizes and languages with -e, see the file)
    home-score-number.yaml       The number after enough check-ins, seeded with the development-only seed link (section 2)
    health-off-promise.yaml      Health information off in Me: Home turns score, areas, focus and review off at once and after a restart; no Sleep or Steps rows (A5, fixed in #112)
    needhelp-entry-points.yaml   Opened from the check-in Mood card and from Me; "Very low" never opens it
    needhelp-azerbaijan.yaml     Region AZ: 112, then "Talk to someone you trust", then the directory; no other number
    needhelp-not-covered.yaml    Region not covered (en_DE): local emergency fallback, Call 112, directory
    needhelp-change-country.yaml "Change country": Azerbaijan, Japan (119 and 110); T14 (a)-(c): Japan and "Another country" kept on reopen (Me, Mood card) and restart, then "Use my phone's region"
    needhelp-large-text.yaml     200% text, Azerbaijani: Me row and Call 112 visible without scrolling; screenshots of the long "Another country" strings (T14 M1)
    lock-*.yaml                  SEED: app lock (F15, decision 52) through the app-lock-fake link; docs/qa/app-lock-test-plan.md
    quitplan-*.yaml              SEED (not -vaper-setup): quit plan for vapers (ruling tests 13-18, no "smoke-free days"), the first anniversary (decision 61), no buddy prompt (62); docs/qa/quit-plan-test-plan.md
    export-*.yaml                SEED (export-failure also PENDING): Export my data (PD4): share and cancel, app lock first, failure, the link on both deletes; docs/qa/export-test-plan.md
    snap-photo-gallery.yaml        Photo from the gallery (camera denied): confirm screen, Looks right, toast, check-in Food filled
    snap-voice-confirm-edits.yaml  Not sure first, remove and Undo, Change, add from the dish list, everything removed, save
    snap-discard.yaml              Close without edits: no dialog; back arrow is not an edit; after an edit "Discard this log?"
    snap-voice-drinks.yaml         Drinks card microphone, "Two beers with friends": about 2.6, closed fills nothing, 500 ml: about 4
    snap-free-limit.yaml           3 counted reads (a discard counts, "not understood" doesn't), then the limit sheet before the camera
    snap-voice-not-understood.yaml "Didn't catch that", not counted, Try again keeps the words, Type it from the dish list
    snap-offline.yaml              ANDROID ONLY: offline on the confirm screen still saves; "Needs internet" before capture
    snap-large-text.yaml           200% text, Azerbaijani: AI label first, chip controls under the text, footer stacked, screenshots
    snap-fake-scenarios.yaml       SEED: notFound, couldNotRead, connectionLost, hang (slow line, Cancel, 15 s), none counted
    snap-fair-use.yaml             SEED: Plus, 31st read: the fair-use sheet, no word about Plus
    snap-paid-ceiling-24h.yaml     SEED, BACKEND: test 6d, Plus, 30 reads then a time zone change, 30 more, the 61st: fair-use sheet
    snap-upgrade-same-day.yaml     SEED, BACKEND: test 6e, Free 3 reads, upgrade, 27 more, the 31st: fair-use sheet, no count shown
    weeklyreview-focus-picker.yaml    Home "Choose a focus": nothing ticked, single choice, Choose an area and Back, Save with nothing, then "starts today"
    weeklyreview-home-card.yaml       SEED: review card, step 1, Close, "Finish your weekly review", reopens at the first screen not reached
    weeklyreview-questions.yaml       SEED: typical day, social stepper and follow-up, 0 and Clear, strength Skip, sitting 6.5, Back keeps answers
    weeklyreview-other-days.yaml      SEED: "Fill in other days": rows newest first, one open at a time, reopens there (answer taps wait for an ID rename)
    weeklyreview-starts-tomorrow.yaml SEED: focus step, Save my week, toast, review card gone, focus card "Starts tomorrow" after a restart
    weeklyreview-trend.yaml           SEED: step 1 "2 lower than last week" (Home's trend) and See why to Why your score moved, Back to step 1
    weeklyreview-trend-area-added.yaml  SEED: step 1 with Mood added since last week, See why to How your score works at What changed, Back
    area-entry-points.yaml       SEED: every Home area row and the Today Sleep and Steps rows open their area; Back keeps the scroll
    area-building.yaml           SEED: "Building · 2 of 4 nights" (#95 progress), "Start check-in" from Food returns to Food
    area-smoke-free.yaml         smoker sees no points (K5, Dr. Fatima's #94 wording), quit plan from area detail (K6)
    area-health-off.yaml         SEED: health off: score-off card, no data; Turn it on brings the same data back (decision 51)
    area-readings.yaml           Health numbers: a reading added, All readings, change and delete
    area-focus.yaml              SEED: Make it my focus, the change sheet, normal target from today (K2)
    area-large-text-az.yaml, -ja.yaml  200% text, next step button on the first screen, screenshots
    scoreinfo-screen.yaml        SEED: How your score works (K3, K4, K5, F1, F2), Purpose Not added, pop back, deep links
    privacy-delete-health-on.yaml      SEED: F15 delete my health information with health on: two steps, restart line, Home builds again, still empty after a restart
    privacy-delete-health-off.yaml     SEED: health off (bodyWithDelete), delete, "stays off" line, Home "Turn it on" opens the health consent (decision 55), score from nothing
    privacy-delete-health-cancel.yaml  SEED: Cancel, back arrow and "Keep it" change nothing; Home keeps its number after a restart
    privacy-delete-account.yaml        SEED: F15 delete my account (phone-only beta): cancel at both steps, then Welcome, still Welcome after a restart
    privacy-delete-account-keep, -reminder, -sign-in, -cap, -start-check, -offline-start.yaml  PENDING, SEED: receipt states that need a link the app doesn't have yet (table below)
    subflows/
      launch-app.yaml            Launch in a set language; opens Metro for development builds
      connect-dev-server.yaml    Development builds only: points the Expo dev launcher at Metro (used by every launch), then keeps the dev menu's "Tools button" (gear) off Skip: Android turns the switch off and closes the menu with Back; iOS adds `__expo_disable_fab=1&__expo_disable_onboarding=1&__expo_disable_auto_launch=1` to the link and closes the menu with "Close", or a swipe down, if it still opens (RF-118)
      check-tabs.yaml            Checks the three tabs in one language, and that Family is hidden (RF-192)
      consent-give.yaml          Screen 3: tick the box, Connect, answer the system Health screen; on iOS, Connect unticked first shows the tick-box error (RF-122)
      assert-consent-checkbox.yaml  Screen 3: the consent box is ticked or not (`TICKED`); `checked:` on Android, the accessibility value on iOS (RF-122)
      health-permission.yaml     Allows or denies the system Health screen (iOS sheet, Health Connect); on iOS it waits up to 5 s for the sheet, taps each button by text, then by screen point while the button is still there, and after "Don't Allow" closes iOS 26's "OK" alert (RF-122)
      finish-onboarding.yaml     Screen 9b to Home: "Continue" without a server, "Not now" with one (RF-192)
      complete-onboarding.yaml   Setup only: Welcome to Home quickly, for the language flows
      home-keep-state.yaml       Launch keeping data; finish onboarding only on a fresh install (Home and Need help flows)
      open-need-help-from-me.yaml  Me, then the "Need help?" row (checked visible without scrolling)
      open-need-help-from-mood-card.yaml  Home, today's check-in, then "Need help?" on the Mood card (nothing answered)
      close-need-help-from-me.yaml / close-need-help-from-mood-card.yaml  Close Need help and go back to Home
      assert-need-help-japan.yaml  Japan's layout: 119, then "Call 110 (police)" (T14 (a))
      assert-emergency-number.yaml  Need help's emergency number: the Call button, or the number on a device that can't call (iOS simulator)
      assert-emergency-japan.yaml   The same for Japan: 119, then 110 (police)
      assert-need-help-another-country.yaml  "Another country" (ZZ) saved: 3.1 fallback, the otherShowing line, both links under the directory without scrolling, one "Change country" (T14 (b))
      snap-fresh-user.yaml       Fresh install to Home quickly (English only: clearing data clears the Android app language)
      snap-relaunch-camera-off.yaml  Restart keeping data, camera permission denied (also resets the fake AI count)
      snap-open.yaml             Home "Snap or say a meal" to the Snap or say screen
      snap-say.yaml              On "Say it": types TRANSCRIPT (ASCII only), Continue, waits for confirm, failed or limit
      snap-pick-gallery-photo.yaml  Take a photo, camera-off view, Choose from gallery, picks a photo in the system picker
      snap-counted-read.yaml     One counted voice read ("Lentil soup"), closed; checks no count is shown
      weeklyreview-seed.yaml     fresh install, then the review-day seed (tothe100://debug/seed-home?scenario=reviewDay)
      weeklyreview-open.yaml     Home review card to the review screen it opens on
      weeklyreview-to-other-days.yaml  Step 1, typical day, Skip on each question, to "Fill in other days"
      start-quit-plan.yaml       Home Smoke-free row → area detail → "Start a quit plan" → setup → back to area detail (K6)
      area-large-text.yaml       The 200% checks and screenshots for area detail and How your score works (AZ and JA flows)
      open-delete-health.yaml    Me → Privacy and data → "Delete my health information" → step 1 (F15)
      seed-quit-plan.yaml        The quit-plan seed link (tobacco, quit date, today, slips, yes); waits for the app (quit-plan test plan QF1)
      open-smoke-free.yaml       Home → Smoke-free area detail
      assert-no-smoker-days.yaml No "smoke-free days" or "Smoke-free today?" on screen (vapers, ruling 4)
      assert-no-anniversary-message.yaml  No toast, sheet or "one year" line after the anniversary (decision 61)
      open-export.yaml           Me → Privacy and data → "Export my data" (tap)
      export-share-and-close.yaml  Preparing goes, the share sheet shows the file (Android), Back closes it
      delete-health-confirm.yaml Step 1 Continue → step 2 (checked) → Delete → the done state (F15)
  assets/
    meal-photo.png               Generated picture of a plate for the gallery (no real photo, no person, no metadata)
  src/
    cli.ts                       Runner behind `pnpm e2e` and `pnpm e2e:check`
    testIds.ts                   The test ID convention, as code
    appTestIds.ts                Reads the test IDs the app really sets, from apps/mobile/src
    *.test.ts                    Vitest checks on the flows (run in `pnpm test`, no Maestro needed)
```

| Flow | Tags | Runs by default | Status |
|---|---|---|---|
| smoke-launch | smoke | Yes | Ready. Accepts Home or the onboarding welcome screen as the first screen. |
| language-en, -az, -ja | language | Yes | Ready. Expected text is checked against `core-i18n` in `pnpm test`. A fresh install opens on onboarding, so these finish it first with `complete-onboarding.yaml`. |
| language-switch | language | Yes | Added 26 Dec 2026 (1c). Passed on the iPhone simulator, 26 Dec 2026 (181 s). `languageFlows.test.ts` checks the IDs, the titles and that the choice is removed at the end. Azerbaijani, large text, screen readers and Android are by hand (MT-ONB-19, 21, 22, MT-ME-22). |
| reminder-settings | reminders | Yes | Added 26 Dec 2026 (1d). Fresh install, no seed. `reminderFlows.test.ts` checks the IDs and the strings. It shows what the screen says, not what waits on the phone: that is in `apps/mobile/src/reminderSettingsScreen.test.tsx` and MT-NOT-11. The flow taps "Turn on" where the phone can still ask. A refusal, the score off, large text, AZ, JA and screen readers are by hand (MT-NOT-12 to 14). Since RF-210 R3 it also changes the review day to Monday and back; on a Sunday Me's row still says Sunday, and the flow works that out. Passed on the iPhone simulator with that part, 26 Dec 2026 (241 s). |
| profile-weights-alcohol | profile | Yes | Added 27 Dec 2026 (1e-2). Fresh install, no seed, kg and cm (the phone's region). `profileFlows.test.ts` checks the IDs and the strings. "From setup", two phones, pounds and inches, the safety note, the score, large text, AZ, JA and screen readers are by hand (MT-ME-28, 29). Passes on iOS 26.4 with `EXPO_PUBLIC_E2E_SEED=1` (27 Dec, with tobacco in the same card) |
| profile-alcohol-questions | profile | Yes | Added 28 Dec 2026. Passed on the iPhone simulator, 28 Dec 2026; not run on Android yet. Fresh install, no seed. `profileFlows.test.ts` checks the IDs and the strings. The safety note, the account and the export, two phones, AZ, JA and screen readers are by hand (MT-ME-31); "not saved" is in `apps/mobile/src/alcoholQuestionsProfile.test.tsx`. |
| profile-alcohol-links | profile | Yes | Added 28 Dec 2026. Passed on the iPhone simulator, 28 Dec 2026; not run on Android yet. Fresh install, no seed. `profileFlows.test.ts` checks the IDs and the strings. Links with health information off or for another account are in the app tests. |
| profile-weights-health-app | profile, seed | Only with `--dev-server` | Added 28 Dec 2026 (2i). Passed on the iPhone simulator, 28 Dec 2026; not run on Android yet. Fresh install with Health never connected, then the `healthWeights` seed (section 2, "Seed link"). `profileFlows.test.ts` checks the IDs and the strings. A typed weight on the same day, AZ, JA, large text and screen readers are by hand (MT-ME-32). |
| profile-and-units | profile | Yes | Added 26 Dec 2026 (1e-1). Fresh install, no seed. `profileFlows.test.ts` checks the IDs, the strings and that the units are removed at the end: on iPhone they outlive a reinstall, and every flow after it would type in the wrong unit. Unusual numbers, Clear, sex, wheelchair, large text, AZ, JA and screen readers are by hand (MT-ME-23, 24). Passed on the iPhone simulator, 26 Dec 2026 (231 s). |
| profile-tobacco | profile | Yes | Added 27 Dec 2026 (1e-2). Fresh install, no seed. `profileFlows.test.ts` checks the IDs and the strings. The day after the quit date, the points, a finished plan, 13 months and another phone are in `apps/mobile/src/profileTobacco.test.tsx`; large text, AZ, JA and screen readers are by hand (MT-ME-26, 27). **Not run on a phone or simulator yet.** |
| help-and-contact | help-contact | Yes | Added 26 Dec 2026 (1f). Fresh install, no seed. `helpContactFlows.test.ts` checks the IDs, the strings and that what needs an address stands under a condition: a team build has none, so the flow skips those steps there. For the whole screen, start Metro with test addresses (below, "Help and contact in full"). The mail app, the web pages, no internet, large text, AZ, JA and screen readers are by hand (MT-ME-25). Passed on the iPhone simulator with test addresses, 26 Dec 2026 (150 s). |
| connected-data | connected-data | Yes | Added 27 Dec 2026 (2e). Fresh install, no seed. Health information is turned on in Me with "Not now", because "Don't Allow" in setup counts as connected on an iPhone. On iOS it then refuses in Apple's window and checks the rows and the help page. `connectedDataFlows.test.ts` checks the IDs and the strings. Real data in the rows, "Off in Health Connect", the path in the Health app, large text, AZ, JA and screen readers are by hand. Not run on a simulator yet. |
| onboarding-happy-path, -skip-all, -consent-given-health-skipped, -resume | onboarding | Yes | Use the real test IDs from the onboarding screens ([section 4](#4-onboarding-test-ids)). Syntax-checked; first device run still to do. |
| onboarding-large-text | onboarding, largeText | Yes | The runner sets 200% text around it (section 2, "Large text"). |
| onboarding-alcohol-questions | onboarding | Yes | Added 28 Dec 2026. Passed on the iPhone simulator, 28 Dec 2026; not run on Android yet. Fresh install, no seed. `profileFlows.test.ts` checks the IDs and the strings. Skip on all three and setup closed on page 2 or 3 are in `apps/mobile/src/alcoholQuestionsSetup.test.tsx`; AZ, JA and screen readers are by hand (MT-ONB-23). |
| home-building, -check-in-done, -consent-off | home | Yes | Real IDs from Sulaman's Home (PR #51). Syntax-checked; first device run still to do. All three need a build that shows Snap (below, RF-192). |
| home-areas-to-add | home | Yes | Added 26 Dec 2026. The main path of Areas to add: 1 of 11 to 3 of 11. No seed: `setup-check-in-user.yaml` with `DRINKER: "skip"`. The rest of Areas to add is by hand (MT-HOME-08, MT-AREA-07 to 12). Not run on a device yet. |
| home-areas-to-add-alcohol | home | Yes | Added 28 Dec 2026. Passed on the iPhone simulator, 28 Dec 2026; not run on Android yet. No seed: `setup-check-in-user.yaml` with `DRINKER: "skip"`. `homeAndHelpFlows.test.ts` checks the IDs and the strings. |
| home-large-text | home, largeText | Yes | Keeps state, so the score card may be in any state; checks the Today layout and saves screenshots. Needs a build that shows Snap (below, RF-192). |
| home-logo | home | Yes | Added 26 Dec 2026. Pictures of the はれ logo on Welcome and Home, for a person to check; no device run yet. The file says how to take the dark, 200%, Azerbaijani and Japanese ones. |
| home-score-number | home, seed | Only with `--dev-server` | A fresh install reaches at most 4 areas on day 1, so it opens the seed link (section 2, "Seed link"). Without `--dev-server` the runner prints SKIP for it. |
| home-trend-up, -down, -waiting, -old-config | home, seed | Only with `--dev-server` | RF-23 reader 1, score display rules rows 4b and 7: "3 higher than last week" (no See why), "2 lower than last week" with See why, the waiting line, and an old-config row recalculated in memory ("Same as last week"). Fresh install, then the trend seeds (section 2, "Home trend scenarios"). English only; for large text and AZ/JA see "Trend states at large text and in AZ/JA" there. Not run on a device yet. |
| home-why-moved-areas | home, seed | Only with `--dev-server` | RF-23, Why your score moved part 4: the `trendDownAreas` seed, Home "6 lower than last week", See why, then exactly two area lines read from their labels, "Family and friends, 4 points lower." then "Food, 3 points lower.", no Sleep line and no "Small changes added up". Fresh install; English only. The wrap split ("Family and friends · " and "4 lower" as two texts) is checked on the 200% screenshots (section 2, "Trend states at large text and in AZ/JA") and in `apps/mobile/src/debugSeedTrend.test.tsx`. Not run on a device yet. |
| health-off-promise | home, seed, ai | Only with `--dev-server` | The `reviewDay` seed, AI reading on, then Me → Health information → Turn off. A4 is fixed (#97). It also checks that Today hides the Sleep and Steps rows (F6): **A5**, fixed in #112 ([f8-test-plan.md Q4](f8-test-plan.md#1-findings-before-the-build-please-read-first)); expected to pass completely, device confirmation in the next quiet window. `home-consent-off` has the same check (its "Turn it on" block was updated for decision 55 in #121: [F15 plan F9](f15-test-plan.md#1-findings-please-read-first)). Jest twin: `apps/mobile/src/healthOffPromise.test.tsx` (the A5 case is a plain `it` and passes). |
| needhelp-entry-points, -azerbaijan, -not-covered, -change-country | needHelp | Yes | The runner sets the app locale on Android (region decides the list). Calls are never placed (below). |
| needhelp-large-text | needHelp, largeText | Yes | Test T7 of [need-help.md](../design/need-help.md#8-test-cases-for-malik-and-the-advisor-compliance-61-asks-for-documented-crisis-flow-tests). |
| snap-photo-gallery, -voice-confirm-edits, -discard, -voice-drinks, -free-limit, -voice-not-understood, snap-ai-consent | snap, ai | With `--dev-server`, or `--ai-backend` for a release build made with a backend | A release build without a backend (the take-home APK, decision 80) has no AI reading, so the runner prints SKIP with that reason instead of failing them (the 2c4e0e3 run failed 9 here). Real IDs from Sulaman's Snap or say (PR #58), the development build's fake AI client. Syntax-checked; first device run still to do. Details: [Snap or say flows](#snap-or-say-flows-malik-30-nov-2026). |
| snap-offline | snap, offline, ai | Android only, with `--dev-server` or `--ai-backend` | Maestro switches airplane mode only on Android; on iOS the runner prints SKIP. Airplane mode is switched off again by the flow's `onFlowComplete` and once more by the runner. |
| snap-large-text | snap, largeText, ai | With `--dev-server` or `--ai-backend` | 200% text in Azerbaijani; a person checks the screenshots for cut-off words. |
| snap-fake-scenarios, snap-fair-use | snap, seed, ai | Only with `--dev-server` | Use the development-only snap-fake link (section 2, "Snap or say scenario link"). |
| snap-paid-ceiling-24h, snap-upgrade-same-day | snap, seed, backend, ai | Only with `--dev-server` | Tests 6d and 6e of snap-confirm 11, against the fake client's copy of the limits through the snap-fake link (`plan=plus`, `countedYesterday=N`). The limits are enforced by the server (`ai_log_reserve`), so the release check is still owed: local Supabase, real client, Plus test account (Gunduz). Details: [Weekly review flows](#weekly-review-flows-malik-30-nov-2026). |
| weeklyreview-focus-picker | weeklyReview, seed | Only with `--dev-server` | Runs now: fresh install, then the `sixAreas` seed. |
| weeklyreview-home-card, -questions, -other-days, -starts-tomorrow | weeklyReview, seed | Only with `--dev-server` | Use the `reviewDay` seed scenario, which moves the development build's clock to the next Sunday (section 2, "Seed link"). |
| weeklyreview-trend, -trend-area-added | weeklyReview, seed | Only with `--dev-server` | RF-23, #447: weekly review step 1 shows Home's trend line and "See why". The `reviewDayTrendDown` and `reviewDayAreaAdded` seeds (section 2, "Seed link"): the `reviewDay` clock plus a score row for the review day a week back. Step 1's row label "Your score: N out of 100. 2 lower than last week."; See why opens Why your score moved (row 7) or How your score works at What changed this week (row 8, Mood added); Back returns to step 1. The status line sits inside the labelled score row, so `weeklyReview.week.status` is asserted on Android only (iOS hides it). Fresh install; English only. Jest twin: `apps/mobile/src/debugSeedTrend.test.tsx`. Not run on a device yet. |
| journey-main | journey, seed, ai | Only with `--dev-server` | RF-42: one person from onboarding (with consent) through check-in, Say it, the weekly review (the `reviewDay` seed) to Delete my health information, with no reset in between. `journeyFlows.test.ts` checks the order and that nothing clears the app. Not run on a device yet. |
| focus-detail | focus, seed | Only with `--dev-server` | RF-42: the `sixAreas` seed, Make it my focus, then Done today, Undo, Done today again and a restart. "Done yesterday" is left to app tests (it depends on the time of the run). Not run on a device yet. |
| checkin-happy-path, -unanswered-vs-no, -edit-after-done, -quit-mode | checkIn | Yes | The check-in is on main; not `pending` since RF-41 (T-RS4). `checkInFlows.test.ts` checks every ID they select against `apps/mobile/src`. First device run still to do. `-happy-path` and `-quit-mode` need a build that shows Snap (below, RF-192). |
| area-entry-points, area-building, area-smoke-free, area-health-off, area-focus, scoreinfo-screen | area (+ seed, except area-smoke-free) | Yes (`--dev-server` for seed) | F8 is on main; not `pending` since RF-41 (T-RS4). IDs in `apps/e2e/src/areaTestIds.ts`; `areaFlows.test.ts` keeps them in step with [pillar detail 19](../design/pillar-detail.md#19-test-ids) and the app, and keeps the ruling copy (K4, K5 as worded in #94, F1, F2). Three section 19 IDs are not in the app (`scoreInfo.section.whatChanged`, `area.detail.latest`, `scoreInfo.screen.methodLink`, listed in `areaIdsAwaitingApp`); the flows only assert them as not visible, and the test holds that. First device run still to do. |
| area-readings | area | Yes | Added 27 Dec 2026 (2c). Fresh install, no seed. IDs in `healthNumbersTestIds.ts`; `healthNumbersFlows.test.ts` checks the IDs and the strings. **Not run on a device yet.** Older dates, two phones, "Show older", the score, large text, AZ, JA and screen readers are by hand (MT-AREA-13) |
| area-large-text-az, -ja | area, largeText | Yes | 200% text on 390 x 844 and 360 x 800; a person checks the screenshots. |
| onboarding-consent-declined | onboarding | Yes | Sulaman's change is on main (declined consent leaves out screens 5-7, "Continue without agreeing" never gives consent; `apps/mobile/src/onboarding.test.tsx`). Not `pending` since RF-41. First device run still to do. |
| privacy-delete-health-on, -off, -cancel, privacy-health-off-dialog, privacy-delete-account, -account-done, -account-unknown | privacy, seed | Only with `--dev-server` | F15. Everything they need is on main (wiring, the account-delete unknown and done states, the `account-delete-fake` link, `me.deleteHealth.exportLine`); not `pending` since RF-41 (T-RS4). The gate device run ([device-run-2026-12-gate.md](device-run-2026-12-gate.md)) is their first. `privacyFlows.test.ts` checks the IDs against the app and the design, the copy and the two-step rule. |
| privacy-delete-account-keep, -reminder, -sign-in, -cap, -start-check, -offline-start | privacy, seed, pending (+ offline) | No (`--include-pending --dev-server`) | **Still pending:** the screens and the receipt wiring are on main, but they need the development-only `account-server-fake` link (DR-F4, [delete receipt test plan](delete-account-receipt-test-plan.md)), which is not in the app. `privacyFlows.test.ts` fails once `app/debug/account-server-fake.tsx` exists, until they lose `pending` and leave `stillPendingFlows` (`apps/e2e/src/flows.ts`). |
| lock-turn-on-off, -cold-start, -background, -need-help, -turned-off-notice, -deletes-ask-auth, -large-text-az, -large-text-ja | lock, seed (+ largeText) | Only with `--dev-server` | App lock (F15, decision 52) and the `app-lock-fake` link are on main; not `pending` since RF-41 (T-RS4). They drive the phone's authentication through `app-lock-fake` ([app lock test plan L1](app-lock-test-plan.md#1-findings-and-asks-please-read-first)). Each ends with the lock off (`subflows/lock-turn-off.yaml`); if one fails half-way, turn app lock off before the next flow (reinstalling may not do it, [section 5](#time-of-day-app-lock-and-the-keychain-malik-26-dec-2026)). `appLockFlows.test.ts` checks the IDs against the design and the app, the waits around 60 s and the rule that both deletes ask for authentication. |
| quitplan-vaper-setup, quitplan-vaper-scores, quitplan-vaper-wording, quitplan-anniversary | quitPlan (+ seed, except -vaper-setup) | Yes (`--dev-server` for seed) | Decisions 59, 61, 62. The quit-plan screen and the `seed-quit-plan` link are on main; not `pending` since RF-41 (T-RS4). `quitPlanFlows.test.ts` checks the IDs against quit-plan.md 10 and the app, Dr. Fatima's ruling tests 13-18, the anniversary dates (`firstAnniversary`) and scans EN, AZ and JA so no vaper string says "smoke-free days". Plan: [quit-plan-test-plan.md](quit-plan-test-plan.md) |
| export-share, export-lock-auth, export-links-on-deletes | export, seed | Only with `--dev-server` | Story PD4. The Export row and the delete links are on main; not `pending` since RF-41 (T-RS4). `exportFlows.test.ts` checks the IDs, app lock first, that the links never delete, and the copy. `pnpm --filter @tothe100/e2e export:check <file>` checks a pulled export file against F15 plan 4, including `phone.settings` (EF4: exactly `appLock`, `needHelpCountry`, `checkInTime`, `language`). Plan: [export-test-plan.md](export-test-plan.md) |
| export-failure | export, seed, pending | No (`--include-pending --dev-server`) | **Still pending:** needs the development-only `export-fake` link (EF6) to make the file build fail; not in the app. `exportFlows.test.ts` fails once `app/debug/export-fake.tsx` exists, until it loses `pending`. |

**Builds that hide Snap (RF-192).** "Snap or say a meal" shows only where a meal can be read: in a development build (fake AI) or in a build with a server. A release build without a server, such as the take-home APK, hides it on Home, on the Food card and on the Drinks card. These flows need a build that shows it:

| Flows | In a release build without a server |
|---|---|
| All `snap-*` flows, `journey-main`, `health-off-promise` (tag `ai`) | The runner skips them and says why |
| `home-building`, `home-check-in-done`, `home-consent-off`, `home-large-text`, `checkin-happy-path`, `checkin-quit-mode` (no `ai` tag) | **The runner starts them and they fail** at the step that looks for `snapOrSay`. That failure is not a fault in the app. Run them with `--dev-server`, or on a release build made with a server |

No other flow taps or expects a Snap button. The save screen also depends on the build: `finish-onboarding.yaml` takes whichever button shows.

**What `pnpm test` checks without a device** (`apps/e2e/src/flows.test.ts`): every flow targets `com.tothe100.app`, has a name and known tags, uses only test IDs that follow [section 3](#3-test-id-convention), refers only to subflows that exist, every onboarding flow ends with `finish-onboarding.yaml` (so flows that keep state find Home), there is a 200% text flow in a language other than English, the language flows expect exactly the tab titles in `packages/core-i18n`, and only the flows on `stillPendingFlows` (`apps/e2e/src/flows.ts`, each with its reason) are tagged `pending` (team decision T-RS4, RF-41). A copy change in `core-i18n` without the flow change fails here, not on a simulator.

`apps/e2e/src/homeAndHelpFlows.test.ts` adds, for the Home and Need help flows: every ID they select (subflows included) exists in `apps/mobile/src` (literal, `testID` template such as `needHelp.line.${index}`, or `testIDPrefix`), so a renamed ID fails in `pnpm test`; every `text:` they assert matches the real English or Azerbaijani string from `core-i18n`; the Need help flows get the app locale on Android; and **no flow ever taps** `needHelp.emergency.call`, `.emergency.second`, `.line.N.call`, `.text`, `.chat`, `needHelp.trust.message` or `needHelp.directory` (no real call, text, share sheet or browser).

`apps/e2e/src/snapFlows.test.ts` adds, for the Snap or say flows: every ID they select exists in the app; every `text:` they assert is the real string from `core-i18n` (English and Azerbaijani, chip labels built the way `snapText.ts` builds them); nothing waits for an ID that sits inside a labelled button (`snap.confirm.item.N.notSure`, `snap.screen.takePhoto.offline`, `.sayIt.offline`); no flow taps `snap.cameraOff.openSettings` (it leaves the app); only flows tagged `offline` switch airplane mode, and each switches it off in `onFlowComplete`; the scenario link exists in the app and its scenarios are exactly the fake client's; what the flows type is ASCII and is recognised by the fake client's word lists (or, for "Hello there", deliberately not); and the default beer sizes (330 ml EN, 500 ml AZ), beer strength (5%) and Free limit (3) the expected drink counts rest on. A change to the fake client, the drink table or a string fails here first.

The ID reader (`appTestIds.ts`) also counts IDs set through props named after `testID`, such as `backTestID="snap.edit.back"` (it missed them before 30 Nov 2026).

**Order and state.** The runner runs flows in file-name order. The onboarding flows clear the app's data first; the language flows keep it (Android needs that for the app language) and finish onboarding if they find the welcome screen. A device left in the middle of onboarding by a failed run makes the language flows fail; reinstall the app or run an onboarding flow first.

## 2. Run the flows locally

### Install once

1. **Maestro CLI** (macOS): `curl -fsSL "https://get.maestro.mobile.dev" | bash`, then open a new terminal. Check with `maestro --version` (tested with 2.6.0).
2. **Java 17 or newer**, needed by Maestro. Either `brew install openjdk@17`, or use the one inside Android Studio:
   `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
3. **iOS:** Xcode with an iOS 17 or newer simulator. **Android:** Android Studio with an emulator on **Android 13 (API 33) or newer** (the language flows set the app's own language, which Android supports from 13).
4. `pnpm install` at the repo root.

If Maestro is not installed, `pnpm e2e` prints "SKIPPED (not passed)" and exits 0, so it never breaks other scripts. Set `E2E_REQUIRE_MAESTRO=1` to make a missing Maestro an error (for a release run). `pnpm test` and `pnpm lint` never call Maestro.

### Build the app

Expo Go cannot run the app (SQLCipher needs a development build; see `apps/mobile/README.md`). Two ways:

| Build | Command (in `apps/mobile`) | Use for |
|---|---|---|
| **Release build on the simulator (recommended)** | iOS: `pnpm ios --configuration Release` <br> Android: `pnpm android --variant release` | Flow runs before a release and on main-flow PRs. JavaScript is bundled; no Metro, no dev menu, so results are stable. |
| Development build | `pnpm ios` or `pnpm android` (starts Metro) | Writing and debugging a flow. Pass `--dev-server` to the runner (below) so the flow opens Metro from the Expo dev launcher. |

Both install the app on the booted simulator or emulator. The Android release variant is signed with the debug key that `expo prebuild` generates; it is only for local testing.

### Run

From the repo root, with one simulator or emulator running:

```sh
pnpm e2e --platform ios                         # every flow not tagged pending
pnpm e2e --platform android
pnpm e2e --platform ios --flow language-az      # one flow (part of the file name)
pnpm e2e --platform ios --include-pending       # also the 7 pending flows (they need links the app lacks)
pnpm e2e --platform ios --dev-server http://localhost:8081   # development build with Metro
pnpm e2e --platform android --ai-backend        # release build made with a backend: also the `ai` flows
pnpm e2e --platform android --device emulator-5554           # pick a device when several are running
pnpm e2e:check                                  # syntax check of every flow file, no device needed
```

Without `--dev-server` the runner skips, and lists as SKIP with the reason (never as passed), flows tagged `seed` (the seed links work only in a development build) and flows tagged `ai` (AI reading: a release build without a backend, such as the take-home APK of decision 80, hides it and shows Snap or say as "unavailable"). Add `--ai-backend` when the release build was made with a backend; `flows.test.ts` checks that every flow that agrees to AI reading carries `ai`.

Screenshots and logs go to `apps/e2e/output/<flow>/` (git-ignored) when the flow ends. While it runs they are in a temporary folder outside the repo (`hale-e2e-…`), because Metro takes a file written inside the repo as a change and the app then loses the next tap (25 Dec 2026, iPhone simulator, development build only). If you stop a run halfway, look for its files there. For Android development builds, `pnpm android` already runs `adb reverse` for port 8081, so `http://localhost:8081` works there too.

`pnpm e2e:check` needs Java as well (Maestro is a Java program): set `JAVA_HOME` as in "Install once".

Plain Maestro also works for one flow: `maestro test apps/e2e/flows/smoke-launch.yaml`. With Metro running, start it from a folder outside the repo, with the full path to the flow, for the same reason. To find elements and their IDs on the screen, use `maestro studio` or `maestro hierarchy`.

### Seed link (development builds only)

Never seed while signed in to an account whose server data matters. Seeded check-ins, consents and score rows go to the sync outbox like real ones and are pushed on the next sync.

Some Home states need several days of check-ins, which a fresh install cannot have. A development build can write
them with a deep link:

```
tothe100://debug/seed-home?scenario=sixAreas
```

**Finish onboarding first** on a manual run (the flows do it with `complete-onboarding.yaml`). Before that the screen
says "Finish onboarding first" (`debug.seed.state.notOnboarded`) and writes nothing; a scenario name that doesn't exist
says "Unknown scenario" (`debug.seed.state.unknownScenario`). Both are plain English development-only text, not in
core-i18n. Any other failure shows the general error (`debug.seed.state.error`) and, in a development build, logs the
cause to the Metro console as `[debug seed] <scenario> failed: ...`.

Every scenario also writes its profile (birth year, sex, height, wheelchair, hide weight) to the synced profile row, a
real write like an edit in Me: each load lays that row over the onboarding answers (RF-89), so on a fresh install the
empty row would blank the seeded height and Body would drop out (5 of 11 instead of 6). A stored tobacco row that
disagrees with the scenario's answer (all scenarios are non-smokers; for example a vape row from a quit-plan seed) is
reset to it, since the live row is the scoring base.

| Scenario | What it writes (on top of the stored onboarding) | Home shows |
|---|---|---|
| `sixAreas` | Onboarding with 4 areas, score consent given, sleep confirmed on the last 4 mornings, food on the last 3 days | The number, "6 of 11 areas measured" |
| `fiveAreas` | The same without food | "Building your score · add 1 more area" |
| `checkInDone` | Onboarding with 4 areas, score consent given, today's mood answered and Done | The done state |
| `reviewDay` | Review day Sunday and **the app's clock moved forward to the next Sunday** (0 to 6 days); onboarding moved to 6 days before that Sunday; 4 areas, non-smoker, drinker, score consent given; sleep 2 days ago, sleep and food yesterday (2 check-in days) | "Your weekly review is ready · about 1 minute" (the first review; "Fill in other days" lists 6 days) |
| `monthlyReviewDue` | Like `reviewDay` (clock moved to the next Sunday), but onboarding moved to **35 days** before that Sunday: past the first review, the onboarding weight (75 kg) over 28 days old, the 13-week quarterly block not due. 4 areas, non-smoker, non-drinker, score consent given; sleep and food on the 5 days before Sunday | "Your weekly review is ready · about 1 minute"; the review has the monthly block with "Your weight" only (WHO-5 is off until the licence, WR5) and no "Fill in other days". For MT-WR-08 (Persona A). Run on a fresh install: a weight typed in an earlier review makes it not due |
| `monthlyReviewDueHideWeight` | The same with "Hide my weight" on | The same; after entering a weight only "Saved" shows (MT-WR-08, Persona C) |
| `trendUp` | Onboarding with 4 areas **moved 10 days back**, score consent given, a review day from today's weekday (below), sleep and food on each of the last 37 days, and **the last review day's score row 3 points under today's score** | "3 higher than last week", no "See why" |
| `trendDown` | The same, with the row 2 points over today's score | "2 lower than last week" and "See why" |
| `trendDownAreas` | The same as `trendUp`, but the row is today's areas with Food 0.89 (today 0.78), Family and friends 1 (today 0.75) and Sleep 0.97 (today 1), its score worked out by core-scoring (`combinePillars`) from those fractions, 97 against 91 on the steady data | "6 lower than last week" and "See why"; Why your score moved shows "Family and friends · 4 lower" then "Food · 3 lower" (Sleep moved under half a point: no line) |
| `trendWaiting` | The same onboarding and review day, with the `sixAreas` check-ins only (the review day has no number, so no row). **Fresh install only, phone-only (not signed in) and with no Health data:** after another trend scenario the review day keeps that one's row and check-ins, so the seed stops with `debug.seed.state.error`; a server pull arriving after the seed could still bring a row for the review day (a trend line, not the waiting line). Health data can't: the app never writes a row for a past day that has none | "First comparison after your review on Saturday/Sunday/Monday" |
| `trendOldConfig` | The same as `trendUp`, with the row stored under config `seed-old-config`, 30 points away from today | "Same as last week" (the day is recalculated in memory; the old number never shows) |
| `reviewDayTrendDown` | `trendDown` on the review day: review day Sunday and **the app's clock moved forward to the next Sunday** (as `reviewDay`); onboarding with 4 areas moved to **10 days before that Sunday** (the first review was the Sunday a week back, so this one is not the first); sleep and food on each of the last 37 days; **the score row for the Sunday a week back** 2 points over today's score | Home: "2 lower than last week", "See why" and the review card. Weekly review step 1: "2 lower than last week" and "See why" (to Why your score moved); no "Fill in other days" first (every day of the week has a check-in) |
| `reviewDayAreaAdded` | The same, with a mood tap (4 of 5) on each of the 37 days too (Mood is a 7th area), and the row a week back is today's other 6 areas without Mood, its score worked out by core-scoring (91; today 89) | Home: "2 lower than last week", 7 of 11 areas. Step 1: "2 lower than last week" and "See why", which opens How your score works at What changed this week (row 8: an area added) |
| `historyEightWeeks` | The onboarding, review day and check-ins of `trendUp`, with onboarding moved to the first day of the oldest of **8 past weeks** and a score row for each review day: 78, 81, 80, none, 85, 84, 88 (made up; they stay, because the app scores no day again that is more than 7 days back) and the last one from its own answers (91). Three of the weeks have a focus and weekly answers: the one with 81 (Activity, 5 of 5 days), the one with 80 (Fitness and strength, 1 of 2 days; Smoke-free is "Quit plan") and the one without a score (Food, 3 of 5 days). **Fresh install only:** rows of an earlier link stay | Progress: the Score history chart with one gap, and the 8 weeks in the list. The week with 81 opens as frame 5 of progress.html (with its focus reached), the one without a score as frame 7, here with answers too |
| `historyOneWeek` | The same with only the last week | Progress: "Your score history starts when two weeks have a score." and one week in the list |
| `healthWeights` | Onboarding with 4 areas, the score agreement, height 175 cm and no weight; alcohol "Yes" with none of its three questions answered; no check-ins. Two weights from the health app: 74.6 kg from yesterday and 75.2 kg from 4 days ago. **Fresh install only, with Health never connected:** on iPhone "Don't Allow" also counts as connected, and the app's own reading then removes the older weight | "Building your score". Profile shows 74.6 kg, and its list has both weights (`profile-weights-health-app.yaml`) |
| `bloodPressureImported` | Onboarding with 4 areas, the score agreement, and check-ins as in `sixAreas`. Blood pressures for the pictures of 2b, written through the app's own repository, **never read from a health app**: 128/82 typed 24 days ago with "Yes"; from the health app 127/81 from 8 days ago at 07:55 with "Yes", and 131/84 from today at 08:40 without an answer. Opening another `bloodPressure…` link takes away only what an earlier one wrote | All readings has the three rows and the 2b line under the list; the newest opens its own page (pictures 19, 21, 22) |
| `bloodPressureAfterTyped` | The same without the one from 8 days ago | Health numbers: 128/82 counts, 131/84 waits under it with the question as a link (picture 20) |
| `bloodPressureElsewhere` | The same as `bloodPressureImported`, but the two from the health app come from another phone, so without their numbers | "The numbers aren't on this phone…" in the list, on the page and on Health numbers; no question (pictures 23, 24) |
| `bloodPressureFirst` | Only the one from today, without an answer | Health numbers: it stands alone, without "Not added yet"; no points for blood pressure |
| `bloodPressureHighToday` | The same with 190/120 | Everything looks and reads the same as with `bloodPressureFirst`, only the number differs: no window, colour, toast or extra line |

**The `reviewDay` clock** (also `monthlyReviewDue`, `monthlyReviewDueHideWeight`, `reviewDayTrendDown` and `reviewDayAreaAdded`). The weekly review runs only on the review day, and the iOS simulator follows the Mac's
clock, so this scenario moves the app's "now" (`services.now()`) forward by whole days, keeping the time of day
(`apps/mobile/src/devClock.ts`). The offset is kept in a small key-value file (`tothe100-dev-clock.db`, the number
only) so a restart keeps it; a fresh install (clearing the app's data) or any other seed scenario sets it back to the
real time. Store timestamps (`updated_at`) and the fake AI client keep the real time. The scenario also rewrites
`onboarding_state.completed_at`, which the app otherwise never moves. A release build never reads the file:
`withAppDevClock` returns the services untouched unless the seed is enabled, which
`apps/mobile/release/releaseSafety.test.ts` checks.

**Home trend scenarios** (`trendUp`, `trendDown`, `trendDownAreas`, `trendWaiting`, `trendOldConfig`). The trend compares today's
score with the daily score row of the last review day (RF-23). The clock is **not** moved (the check-in reads its
day once, when it loads); the scenario picks the review day from today's real weekday so the last one is 2 to 6 days
back, never today (Home would offer the review) or yesterday (the app rescores yesterday on every load, which would
replace the seeded row): Monday gives Saturday, Tuesday to Friday give Sunday, Saturday and Sunday give Monday. It
works out today's score the way the app scores a past day (`scoreForDay`, from the stored check-ins and the seeded
answers), with the live sources Home scores from (the check-in's `scoringSources()`: the quit plan, the tobacco row,
the weekly answers and the Health report), then writes the review day's row through the app's snapshot store (not
SQL). So Health data or weekly answers already on the device count on both sides, and the exact "3 higher" holds; a
fresh simulator is still the usual start. The scenario
rewrites `onboarding_state.completed_at` and leaves it moved, so a later flow that keeps state sees an onboarding 10
days old. Jest twin: `apps/mobile/src/debugSeedTrend.test.tsx` (real SQLite snapshot repository).

**Weekly review trend scenarios** (`reviewDayTrendDown`, `reviewDayAreaAdded`). Step 1 shows Home's trend only on a
review past the first one, and the review exists only on the review day, so these are both: the `reviewDay` clock
(today is the review day, Sunday) and a trend row. The row is written for the review day **a week back**
(`lastReviewDayBefore` on the review day itself), the day Home and step 1 compare with; it is never yesterday, so the
app's rescoring of yesterday leaves it alone. Onboarding is 10 days before today, so the first review was that Sunday a
week back and the 7 baseline days are over. To check by hand: `xcrun simctl openurl booted
'tothe100://debug/seed-home?scenario=reviewDayTrendDown'`, then Home's review card (or
`tothe100://weekly-review`).

**Trend states at large text and in AZ/JA.** The trend flows and `home-why-moved-areas` assert English text and start from a fresh install,
which on Android also clears the per-app language, so they run in English only. For the other checks, seed by hand
and compare the screenshots (status line whole, not cut to one line; "See why" reachable):

```sh
# iOS simulator. Large text on (about 194%, the closest step to 200%):
xcrun simctl ui booted content_size accessibility-large
# Language: launch in Azerbaijani (or "(ja)" and ja_JP), finish onboarding by hand, then open a trend seed:
xcrun simctl launch booted com.tothe100.app -AppleLanguages "(az)" -AppleLocale az_AZ
xcrun simctl openurl booted 'tothe100://debug/seed-home?scenario=trendDown'
# Afterwards: normal text size again.
xcrun simctl ui booted content_size large

# Android emulator (Android 13 or newer):
adb shell settings put system font_scale 2.0
adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ    # or ja-JP
adb shell am start -a android.intent.action.VIEW -d 'tothe100://debug/seed-home?scenario=trendDown'
adb shell settings put system font_scale 1.0
```

The same development build with `EXPO_PUBLIC_E2E_SEED=1` is needed (below). Try each of `trendUp`, `trendDown`,
`trendDownAreas` (then "See why": each area line wraps as the name with its "·" on line 1 and the whole change, "4
lower", on line 2, never split; AZ "Ailə və dostlar · " then "4 bal az") and `trendWaiting` (first, or after deleting
the app and finishing onboarding again: the seed never removes data, so after another trend seed the review day still
has a row and `trendWaiting` stops with its error rather than show "6 lower than last week"; and on a phone-only install
with no Health data; a server pull arriving later could still bring a row for the review day): the waiting line is the longest status line (AZ on a Saturday or Sunday run: "İlk müqayisə bazar
ertəsi, icmaldan sonra") and the down state adds "See why" ("Səbəbinə baxın") under the card. Record the result in the PR (PR checklist, "Large text").

The code is `apps/mobile/src/debugSeed.ts` and `src/app/debug/seed-home.tsx`. Onboarding must be finished first
(`subflows/home-keep-state.yaml` does that); the screen (`debug.seed`) writes the records, reloads the check-in and
goes to Home, or shows `debug.seed.state.error`.

**It does nothing in a release build.** It runs only when both are true: `__DEV__` (false in every release build)
and the build-time flag `EXPO_PUBLIC_E2E_SEED=1`, which Metro inlines when it bundles the JavaScript. Otherwise the
link only opens Home. `apps/mobile/src/debugSeed.test.tsx` proves this (the store is never opened).

### Snap or say scenario link (development builds only)

```
tothe100://debug/snap-fake?scenario=notFound|couldNotRead|connectionLost|hang|auto&plan=plus&counted=N&countedYesterday=N
```

Every value is optional, but at least one is needed; anything unknown shows `debug.snapFake.state.error` and changes
nothing. `plan=plus` makes the app's one fake AI client Plus and keeps today's count (test 6e); `counted=N` adds N
counted reads now (test 6b); `countedYesterday=N` adds N counted reads 1 ms before today's local midnight, within the
last 24 hours but on the previous local day, which is what a time zone change leaves (test 6d); `scenario` sets how
the next reads end. Then it goes to Home. The fake client lives in the app's memory, so open the link after any
restart. It needs a development build **without** a backend configured (with `EXPO_PUBLIC_SUPABASE_URL` set the app
uses the real client and the link shows the error). Gated like the seed link; the code is
`apps/mobile/src/snapFakeLink.ts` and `src/app/debug/snap-fake.tsx`, tested in `src/snapFakeLink.test.tsx`.

To run the `seed` flows, start Metro with the flag and pass `--dev-server`:

```sh
cd apps/mobile && EXPO_PUBLIC_E2E_SEED=1 pnpm start      # Metro for the development build
pnpm e2e --platform ios --dev-server http://localhost:8081   # from the repo root, in a second terminal
```

Flows that open the link carry the tag `seed`; without `--dev-server` the runner skips them and prints SKIP.

### Help and contact in full

A team build has no real addresses, so the screen shows only "Need help?" and the version. For the flow's other steps and for pictures, start Metro for the development build with addresses that can never be ours:

```sh
cd apps/mobile && EXPO_PUBLIC_SUPPORT_EMAIL=help@example.com \
  EXPO_PUBLIC_PRIVACY_POLICY_URL='https://example.com/{language}/privacy' \
  EXPO_PUBLIC_TERMS_URL='https://example.com/{language}/terms' pnpm start --clear
```

Preview and production builds refuse these (`apps/mobile/release/supportEmailGate.ts`). A `.invalid` address counts as none: the app hides the row.

### How the language is set

The app follows the device language (`apps/mobile/src/i18n.ts`) until a language is chosen on the first screen or in Me. After that it keeps the choice, and the settings below do nothing.

- **iOS:** `subflows/launch-app.yaml` launches the app with `-AppleLanguages (az) -AppleLocale az_AZ`. This changes the language for the app only; the simulator stays as it is.
- **Android:** launch arguments do not change the language, so the runner calls `adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ` before each flow tagged `language`, `largeText` or `needHelp` and resets it afterwards. Needs Android 13 or newer. On an older emulator, start one in that locale instead: `maestro start-device --platform android --device-locale az_AZ`.

**A chosen language stays in secure storage, and on iPhone it outlives `clearState` and a reinstall.** So a flow that chooses one must remove the choice at the end, with "Delete my account" (`language-switch.yaml`); choosing English again isn't enough, because the Azerbaijani and Japanese flows would then run in English. If such a flow stops half-way, delete the account in Me by hand before the next run.

**Region (Need help).** The crisis list follows the phone's region, not the app language (`apps/mobile/src/app/need-help.tsx`, `getLocales()[0].regionCode`). The flows pick it with `LOCALE`: `az_AZ` for Azerbaijan, `en_DE` for a country with no list (English text, region Germany). On iOS `-AppleLocale` sets it; on Android the per-app locale does. Clearing the app data also clears the Android per-app locale, so the region flows keep state (`subflows/home-keep-state.yaml`) and `needhelp-entry-points.yaml`, which starts from a fresh install, accepts any covered or uncovered layout.

### Large text (200%)

Maestro 2.6 has no command for the system text size. For flows tagged `largeText`, `pnpm e2e` sets it before the flow and puts the device's own size back afterwards (also when the flow fails):

| Platform | Set | Why this value |
|---|---|---|
| iOS simulator | `xcrun simctl ui <device or booted> content_size accessibility-large` | Body text 33 pt of 17, about 194%: the closest step to 200% without going over (the next step is about 235%) |
| Android emulator | `adb shell settings put system font_scale 2.0` | Exactly 200% |

On Android the runner also sets the flow's app language (as for language flows).

**Manual step** when running `onboarding-large-text.yaml` with plain `maestro test`: run the "Set" command above first, then put the size back with `xcrun simctl ui booted content_size large` or `adb shell settings put system font_scale 1.0`.

The flow checks that every screen opens and that its buttons can be reached by scrolling (from 150% text the footer scrolls with the content). **It cannot see a cut-off word.** After the run, a person checks the screenshots in `apps/e2e/output/onboarding-large-text/` for truncated or overlapping text and records the result in the PR (PR checklist, "Large text"). On Android, if the screenshots come out in English, clearing the app data also cleared the app language on that emulator; start the emulator in Azerbaijani instead (`maestro start-device --platform android --device-locale az_AZ`).

### Offline (Android only)

Maestro 2.6 switches airplane mode (`setAirplaneMode`) on Android only. Flows tagged `offline` (today `snap-offline.yaml`):

- **iOS:** the runner skips them and prints SKIP. Offline on iOS stays on the [device test sheet](device-test-sheet.md) (turn on airplane mode by hand, then run the same steps).
- **Android:** the flow switches airplane mode on and off itself and off again in `onFlowComplete` (also when it fails); the runner then runs `adb shell cmd connectivity airplane-mode disable` as a second guard, so the next flow is never offline. With plain `maestro test`, check the emulator is back online afterwards.

### Later: pseudo-locale runs

Planned for the release screenshot run in the [test strategy](test-strategy.md#1-test-levels-and-tools): a development build started with `EXPO_PUBLIC_PSEUDO_LOCALE=1`.

## 3. Test ID convention

Maestro finds elements by `testID` (iOS accessibility identifier, Android resource ID). Text changes with language and copy edits; test IDs do not. **Flows select by test ID. Text is only asserted, never used to find an element.** Three exceptions, all screens that are not ours and have no test IDs: the Expo dev menu's English text in `connect-dev-server.yaml`, the system Health permission screens in `subflows/health-permission.yaml` (English and Japanese on iOS; Android denies with the system Back button, so it works in every language), and the system photo picker in `subflows/snap-pick-gallery-photo.yaml` (photos are labelled "Photo, ..." on iOS and "Photo taken on ..." on Android 13+). All only tap with `optional: true` (on iOS the Health sheet's retries are point taps run only while the system text is still visible, RF-122); the photo picker step is followed by a wait for our own `snap.reading` or `snap.confirm`, so a missed photo still fails the flow.

**Format:** `<feature>.<screen>.<element>`, with more segments when needed.

| Part | Rule | Examples |
|---|---|---|
| `<feature>.<screen>` | The screen's root view (two segments) | `onboarding.welcome`, `tabs.home` |
| `<feature>.<screen>.<element>` | Anything on that screen | `onboarding.welcome.continue`, `tabs.home.title` |
| More segments | Options, groups, states | `onboarding.focus.option.sleep`, `onboarding.checkIn.mood.4`, `onboarding.consent.state.denied` |
| `<feature>.<element>` | Elements shared by every screen of a feature | `onboarding.progress`, `onboarding.back` |

Rules:
- Segments are camelCase ASCII: start with a lowercase letter or a digit, then letters and digits. No hyphens, underscores, spaces or non-ASCII. 2 to 5 segments.
- **Never translated and never built from translated text.** IDs name the meaning (`sex.preferNotToSay`), not the label.
- **Literal in flows.** No variables inside an ID in a flow file, so a search for the ID finds every flow that uses it.
- The first segment is one of: `tabs`, `onboarding`, `home`, `area`, `scoreInfo`, `checkIn`, `snap`, `progress`, `weeklyReview`, `focus`, `healthNumbers`, `family`, `me`, `language`, `valueCheck`, `ageCheck`, `notSaved`, `profile`, `paywall`, `quit`, `needHelp`, `lock`, `permission`, `debug`, `common`, `connectedData`. Add a new one here and in `apps/e2e/src/testIds.ts` together. `area` (area detail, Why this matters and their sheets) and `scoreInfo` (How your score works) were added on 30 Nov 2026; their IDs are listed in [pillar detail 19](../design/pillar-detail.md#19-test-ids). `lock` (the app lock screen and its one-time dialog, F15, decision 52) was added on 1 Dec 2026 at Halimat's request; its IDs are in [other-screens, App lock](../design/other-screens.md#me-tab) (section below). `focus` (the focus detail screen, `focus.detail.*`, [focus detail](../design/focus-detail.md)) was added on 6 Dec 2026 (RF-42): the app already used it. `healthNumbers` (the F7 screens, [health numbers 12](../design/health-numbers.md#12-test-ids)) was added on 13 Dec 2026 with F7 part 1 (Hirao, F7Q2 on PR #299).
- Common element names, used the same way everywhere: `continue` (primary button), `skip`, `back`, `close`, `title`, `option.<value>` (one of several answers), `state.<name>` (an empty, error or permission state view), `answer.<value>` (one answer of a single question).
- Option values in IDs are camelCase meanings, with number ranges written like `0to2`, `6to7`, `6plus`.
- Selection state is checked with `selected: true`, so selectable chips and options must set `accessibilityState={{ selected }}`.
- **Checkbox state on iOS (RF-122).** Maestro's iOS driver reports `checked` only for a native switch or toggle (value "1"). React Native's `accessibilityRole="checkbox"` has no iOS trait: the role and state are only in the accessibility value, "checkbox, checked" or "checkbox, unchecked". So on iOS `checked: true` on such an element always fails and `checked: false` always passes, whatever it shows. Keep `checked:` for Android only (`when: platform: Android`); on iOS assert `text: "checkbox, checked"` or `text: "checkbox, unchecked"` on the same ID: Maestro's iOS `text` is the title, or the accessibility value when there is no title, and must match in full. The words stay English in every app language (React Native 0.88.1 ships no translations for them). The consent box does this in `subflows/assert-consent-checkbox.yaml`; a new checkbox should use the same pattern. Native `Switch` rows (`ToggleRow`) are real toggles, so `checked:` works on both platforms.
- Renaming a test ID is a breaking change for the flows: change the flows in the same PR.

Already in the app (`apps/mobile`):

| Test ID | Where |
|---|---|
| `tabs.bar.home`, `tabs.bar.progress`, `tabs.bar.family`, `tabs.bar.me` | Tab bar buttons (`src/consts/tabs.ts`, `buttonTestID`). `tabs.bar.family` is hidden until buddies are built (RF-192) |
| `tabs.home`, `tabs.progress`, `tabs.family`, `tabs.me` | Tab screen roots (`PlaceholderScreen` `testID`; Home's and Progress's own `ScrollView`) |
| `tabs.progress.title` ... `tabs.me.title` | Tab screen titles. Home has no title: its header is the greeting, `home.header.greeting` |
| `tabs.me.needHelp` | "Need help?" row on Me (opens `needHelp.screen`) |

### Home and Need help test IDs (Sulaman, 30 Nov 2026)

| Screen | Root | Elements |
|---|---|---|
| Home header | `home.header` | `.greeting`, `.date` (default text only), `.offline` (offline note) |
| Score card | `home.score` | One of `.state.loading`, `.state.off`, `.state.building`, `.state.number` (the card's button, with the screen reader label), `.state.error`; `.ring`, `.number` (number states only; hidden from screen readers, so Maestro may need `includeHiddenElements`-style matching), `.status` (the one status line), `.areas` (third line); links `.seeWhy`, `.seeWhatChanged`, `.howItWorks` (building and consent off) |
| Review card | `home.review` | Review day only |
| Today | `home.today` | `.checkInRow` (the row button), wrapped by `.checkInCount` (not done) or `.checkInDone` (done): a plain view around the button, so iOS finds it, `.sleepRow`, `.stepsRow`, `.checkSettings` (connected phone, no steps yet), `.startCheckIn` / `.finishCheckIn` / `.doneMessage`, `.snapOrSay` (only in a build that shows Snap, RF-192), `.snapPlaceholder` (Snap or say stub), `.state.loading`, `.state.error`, `.tryAgain` |
| Focus card | `home.focus` | `.title`, `.progress` (focus chosen); `.choose` (no focus) |
| Your areas | `home.areas` | Group cards `home.areas.physical`, `.dailyHabits`, `.mindPeople`, `.healthNumbers`; rows `home.area.<pillarId>` (`activity`, `fitness`, `sleep`, `body`, `food`, `smokeFree`, `alcohol`, `mood`, `familyFriends`, `purpose`, `healthNumbers`) |
| Areas to add card | `home.areasToAdd` | `.item.<id>` (an empty 1 x 1 view that names the area shown: `activity`, `tobacco`, `strength`, `healthNumbers`, `closePeople`, `alcohol`, `body`, `purpose`), `.add` (the button, whatever its label), `.notNow` |
| Areas to add list | `area.add` | `.back`, `.measured` (the count), `.row.<id>` with `.row.<id>.button` (the button of the first one, the whole row of the others), `.fillingIn` with `.fillingIn.<pillarId>`, `.empty`, `.error`, `.tryAgain`, `.list.loading` |
| Areas to add questions | `area.add.<question>`: `strength`, `closePeople`, `groups`, `purpose`, `weight`, `height`, `waist`, `tobacco`, `alcohol` | The same on every question, **not** under its name: `area.add.back`, `area.add.save`, `area.add.message`, `area.add.field`, `area.add.answer.<value>`, `area.add.whyWeAsk`, `area.add.loading`. Alcohol: `area.add.alcohol.title`, `area.add.alcoholCaution`; after "Yes" the rows `area.add.alcoholDays`, `area.add.alcoholUsual`, `area.add.alcoholMost`, each with its page: `.screen`, `.back`, `.intro`, `.caution`, `.sizes` (not `alcoholDays`), `.answer.<value>`, `.clear`, `.message` |
| "Is this right?" | `valueCheck.window` | `.confirm`, `.change` |
| A save refused because of the health agreement (RF-250, [design README 7.1](../design/README.md#71-a-save-refused-because-of-the-health-agreement-rf-250-1-jan-2027-halimat)) | | `notSaved.toast` (the page has closed; above every screen, 10 seconds), `notSaved.line` (the page stays: quit date and the stop window). Never both. `notSavedTestIds` in `apps/e2e/src/testIds.ts` |
| Area page, Why your score moved | | `area.detail.nextStep.saved` (saved, not measured right now), `progress.why.building` (the building line) |
| Toasts | | `home.toast.changesSaved`, `home.toast.snapSaved` ("Saved to today.") |
| Not built stub | `home.notBuilt` | `.title`, `.back`, and `home.notBuilt.target.<link>` (an empty view, not an accessibility element): `.target.areasToAdd`, `.howScoreWorks`, `.scoreConsent`, `.whatChanged`, `.weeklyReview`, `.connectedData`, `.focusDetail`, `.focusPicker`, `.target.area.<pillarId>`. Every Home link except the check-in opens it |
| Seed link | `debug.seed` | `.state.seeding`, `.state.notOnboarded`, `.state.unknownScenario`, `.state.error` (development builds with the seed flag only, section 2) |
| Snap or say scenario link | `debug.snapFake` | `.state.applying`, `.state.error` (development builds with the seed flag only, section 2) |
| Need help | `needHelp.screen` | `needHelp.close`, `.title`, `.debugBanner` (development builds), `.footer`; layouts `needHelp.state.lines`, `.state.noVerifiedLine` (Azerbaijan, 5.1), `.state.notCovered` (3.1); `needHelp.emergency.text`, `needHelp.emergency.call`, `.emergency.second` (Japan 110), `.emergency.number` and `.emergency.secondNumber` with `needHelp.noCalls` (device can't call, or a tel:/sms: link failed); `needHelp.lines`, cards `needHelp.line.0` ... `.line.2` with `.number`, `.call`, `.text`, `.chat`; `needHelp.trust`, `.trust.message`; `needHelp.directory`; `needHelp.country.change`, `.country.list`, `.country.option.phoneRegion`, `.country.option.az` (`jp`, `us`, `gb`, `ie`, `ca`, `au`, `in`, `other`); while "Another country" (ZZ) is saved: `needHelp.country.otherShowing` (the line), `.country.otherShowing.links` (the block under the directory) holding `needHelp.country.change` and `.country.otherShowing.useRegion` |

### Snap or say test IDs (Sulaman, 30 Nov 2026)

Opened by `home.today.snapOrSay`, `checkIn.food.snapOrSay` and `checkIn.drinks.voice` (straight to `snap.voice`). Every view has `.title`; views with a close button have `.close`. The development build uses the fake `ai-extract` client (no network, Free plan, 3 reads a day; see `apps/mobile/src/fakeAiExtractClient.ts`), so flows can reach every state without a server.

| View | Root | Elements |
|---|---|---|
| Snap or say screen | `snap.screen` | `.takePhoto`, `.sayIt` (each with `.offline`, the "Needs internet" words, when offline), `.chooseFoods`, `.offlineLine`; while loading the check-in: `.state.error`, `.tryAgain` |
| Checking the limit | `snap.checking` | |
| Free limit sheet | `snap.limit` | `.body`, `.chooseFoods`, `.close`; `.seePlus` is hidden until the paywall is built (RF-192) |
| Plus fair-use sheet | `snap.fairUse` | `.body`, `.chooseFoods` (no See Plus) |
| Camera off | `snap.cameraOff` | `.chooseFoods`, `.gallery`, `.openSettings` |
| Say it | `snap.voice` | `.field` (type or dictate), `.continue`, `.empty`, `.back` |
| Reading | `snap.reading` | `.line`, then `.slow` after 5 s; `.cancel` |
| Couldn't read | `snap.failed` | `.aiLabel`; one of `.state.couldNotRead`, `.state.voiceNotUnderstood`, `.state.notFound`, `.state.dropped`; `.notCounted` (Free only), `.tryAgain`, `.chooseFoods` or `.typeIt` |
| Confirm | `snap.confirm` | `.aiLabel`, `.checkLine`, `.transcript`, `.thumbnail`, `.section.food` (`.drink`, `.activity`, `.people`), chips `snap.confirm.item.N` (N counts across sections, top to bottom) with `.text` (opens the editor; its label is the screen-reader line), `.notSure`, `.change`, `.remove`, and after a remove `.removed` with `.undo`; `.empty`, `.add`, `.looksRight`, `.retake` (photo) or `.sayAgain` (voice), `.saveError` |
| Discard dialog | `snap.discard` | `.title`, `.keep`, `.discard` |
| Item editor | `snap.edit` | `.back`, `.name`, `.group.<chip id>` (`vegetables` … `healthyOils`, `noGroup`, `processedMeat` … `verySalty`), `.activity.<kind>`, `.minutes` (stepper), `.people.<kind>`, `.done`, `.remove` |
| Drink editor | `snap.editDrink` | `.back`, `.kind.<drink kind>` (`beer`, `wine`, `spirits`, `sake`, `shochu`, `chuhaiOrHighball`, `otherAlcohol`, `notAlcohol`, `water`, `tea`, `coffee`, `fruitJuice`, `sugaryDrink`), `.size.<ml>`, `.size.other`, `.otherSize`, `.strength.5` (`.7`, `.9`, `.notSure`), `.count` (stepper), `.total`, `.done`, `.remove` |
| Add an item | `snap.add` | `.back`, `.section.food` (`.drink`, `.activity`, `.people`), `.field`, `.needsName`, `.suggestions`, `.suggestion.N`, `.group.<chip id>`, `.add`, `.cancel` |
| Check-in cards | | `checkIn.food.fromLogs` ("From the meals you logged"), `checkIn.drinks.fromLogs` ("From your logs: about … drinks") |
| Check-in toast | `checkIn.toast.snapSaved` | "Saved to today." on the check-in sheet after a log started from its Food card or Drinks microphone |
| AI reading consent | `snap.aiConsent` | `.title`, `.close`, `.changed` (after a major version change only), `.intro`, `.paragraph.who` (`.what`, `.kept`, `.lab`, `.choice`), `.readMore`, `.statement`, `.agree`, `.decline` ("Choose foods instead", or "Not now" from the Drinks microphone and from Me), `.saveError`. Shown before anything is captured, on the first tap of "Take a photo", "Say it", the gallery or the Drinks microphone (snap-confirm 15). The same screen opens from Me |
| Read more | `snap.aiConsent.more` | `.title`, `.back`, `.why` (`.sent`, `.whoWhere`, `.howLong`, `.rights`, `.legal`) |
| Me → Privacy and data | `me.privacy` | `.title`, `.aiReading` (the row: a switch for screen readers, opens the turn-off dialog when on and the consent screen when off; a button while paused, which opens the health agreement), `.aiReading.on` / `.aiReading.off` / `.aiReading.paused` (the state word), `.aiReading.pausedLine` (RF-170), `.state.loading`, `.state.error`, `.tryAgain` |
| Turn off AI reading? | `me.aiOff` | `.title`, `.confirm` ("Turn off"), `.cancel` ("Keep on"), `.saveError` |

`subflows/snap-open.yaml` first turns AI reading on through Me (`subflows/ai-consent-agree.yaml`, only if it is off), so the Snap or say flows go straight to the camera or voice; `snap-ai-consent.yaml` passes `AI_CONSENT: ask` to see the consent screen itself.

#### Snap or say flows (Malik, 30 Nov 2026)

Ten flows (tag `snap`), written against Sulaman's screens from PR #58 and the fake `ai-extract` client in the development build. Not yet run on a simulator (the founder must enable developer mode first, section 7); syntax-checked and checked by `snapFlows.test.ts`.

**What the fake client gives** (`apps/mobile/src/fakeAiExtractClient.ts`), which the flows rely on:

| Input | Result on the confirm screen (English) |
|---|---|
| Any photo | Your meal: Food `item.0` Bread (Not sure, not in a food group), `item.1` Lentil soup (Beans or soy · Vegetables), `item.2` Salad with olive oil (Vegetables · Olive, rapeseed (canola) or sesame oil); Drinks `item.3` Cola (Sugary drinks). Sauce (0.2) is below the drop threshold and never shown |
| "Lentil soup, bread and a salad" | What you told us: the same three foods, Bread first |
| "Two beers with friends" | `item.0` Beer × 2, Not sure (size not said), "330 ml each · about 2.6 drinks"; With friends is dropped without a line, because AI reading gives no people before AI agreement 1.0 |
| "Walked for 40 minutes" | No list: `snap.failed.state.leftOut` (counted). Until step 3c |
| "Salat dostlarla" (AZ) | Çörək (Not sure), Mərci şorbası, Zeytun yağlı salat; Dostlarla is left out |
| Words with nothing it knows ("Hello there") | Not found, shown as "Didn't catch that" (not counted) |

"Two beers" is **about 2.6 drinks in English**, not "about 2": the English default is a 330 ml can (snap-confirm 5.2 and test case 8). In Azerbaijani the default is 0,5 l, so "iki pivə" would be "hər biri 500 ml · təxminən 4 içki". Changing the English size to 500 ml gives "about 4" (39.5 g), which `snap-voice-drinks.yaml` checks in the editor, on the chip, and as "From your logs: about 4 drinks" with "3 or more" on the check-in.

**How the flows get there, and what they cannot do:**
- **No camera on a simulator.** `snap-relaunch-camera-off.yaml` restarts the app with the camera permission denied; "Take a photo" then opens the camera-off view and "Choose from gallery" the system picker, where `snap-pick-gallery-photo.yaml` picks the photo it added with `addMedia` (`apps/e2e/assets/meal-photo.png`). The real camera, the iOS camera permission prompt and "Open settings" stay on the device test sheet.
- **No dictation.** "Say it" types into `snap.voice.field`; the app only ever sends the text (architecture 7.2), so it is the same input. Maestro types ASCII only on Android, so the Azerbaijani flow says "Salat dostlarla" and adds "Pivə" by typing "Piv" in the dish list.
- **The Free count is in the app's memory** (the fake client is created once per app process). Every flow starts with `launchApp` and `stopApp: true`, so each starts at 0; `snap-free-limit.yaml` reaches the limit with three counted voice reads, no seed link needed.
- **Failure states.** "Didn't catch that" is reachable now. "We didn't find food or drinks", "Couldn't read this photo", "The connection dropped", "Still reading" after 5 s, Cancel, and the 15-second give-up need the fake client's other scenarios, and the **Plus fair-use sheet** needs a paid plan: both are set with the snap-fake link (ask 1 below, done 30 Nov 2026), in `snap-fake-scenarios.yaml` and `snap-fair-use.yaml` (tag `seed`).
- **Offline** is Android only (section 2, "Offline").

**Test cases in [snap-confirm 11](../design/snap-confirm.md#11-test-cases-for-malik)** covered: 1 and 2 (`snap-discard`), 3, 4, 4a (in part) and 4b (`snap-free-limit`), 6b (`snap-fair-use`), 6d (`snap-paid-ceiling-24h`) and 6e (`snap-upgrade-same-day`) against the fake client, 6c and 8 (`snap-voice-drinks`), 7 (`snap-offline`, Android), 10 and 11 (`snap-voice-confirm-edits`), 12 (`snap-large-text`, screenshots for a person). Not by these flows: 5 (lab report photos are not built), 6 and 6a (time of day and time zones: the fake client's clock and time zone can't be set from a flow; covered by Gunduz's quota tests and the fake client's unit tests), 9 (chuhai is Japanese only; no Japanese snap flow yet), 13 (screen reader: device test sheet), 14 (colour check on screenshots: a person, until an automated check exists).

**Asks for Sulaman** (found while writing the flows; none blocks the runnable flows):
1. **Done (Malik, 30 Nov 2026, with the founder's approval):** `tothe100://debug/snap-fake` (section 2, "Snap or say scenario link"). The ask was: **a development-only scenario link** for the fake client, gated like the seed link (`__DEV__` and `EXPO_PUBLIC_E2E_SEED=1`, a no-op redirect to Home otherwise, a unit test for the release path): `tothe100://debug/snap-fake?scenario=notFound|couldNotRead|connectionLost|hang|auto`, `&plan=plus` and `&counted=N` (N counted reads today). It must act on the one client that `createAppSnapServices` uses (`appClient` in `snapServices.ts`), so the fake also needs a plan setter and a way to add counted reads. Then `snap-fake-scenarios.yaml` and `snap-fair-use.yaml` lose `pending`.
2. **"Saved to today." on the check-in path.** Done (Sulaman, 30 Nov 2026): from the Food card or the Drinks microphone the toast is drawn on the check-in sheet, above its footer (`checkIn.toast.snapSaved`), and not on Home under it. `snap-voice-drinks.yaml` asserts it.
3. **"Say it": Continue could sit under the keyboard.** Fixed in RF-167: the button stays above the keyboard. The flows use `hideKeyboard` on Android only (section 7).
4. **"Type it" after "Didn't catch that"** opens "Add an item" empty, not with the words that were said, and Back from there shows an empty confirm list under the label "AI read this. Check it looks right." although the AI read nothing. Halimat to confirm the wording for a typed-only list (a question, not a test failure).
5. **A drink added by hand from the dish list** ("Pivə", "Beer") has no size, uses the local default, and is not marked "Not sure" (snap-confirm 4.3 and 5.2 say a drink whose size wasn't seen or said is marked; that rule is written for the AI, so this may be intended). Halimat or Dr. Fatima to confirm.

`checkIn.mood.needHelp` (check-in Mood card) and `tabs.me.needHelp` open `needHelp.screen`. The old stub's `needHelp.screen.back` is gone (the screen is a modal with `needHelp.close`).

**How the Home and Need help flows use these IDs** (Malik, 30 Nov 2026):
- **Children of a button are not visible to Maestro on iOS.** A `Pressable` with an `accessibilityLabel` is one element there. Two fixes (Malik, 30 Nov 2026):
  - `home.today.checkInCount` / `.checkInDone` now sit on a plain view **around** `home.today.checkInRow`, so both platforms find them. The view is not an accessibility element, so a screen reader still stops once, on the row button, and hears its label.
  - `home.score.number`, `.status` and `.areas` stay inside the score card button (moving them would split the card for screen readers). The flows assert the button's label instead (`home.score.state.number` with "Your score: N out of 100. ... 6 of 11 areas measured."), which carries the same information and is what a screen reader hears. `pnpm test` fails if a flow waits for or asserts these three IDs; `assertNotVisible` on them is allowed as a second check on Android.
- **Side by side or stacked** is checked with Maestro's relative selectors: at default text `home.today.snapOrSay` is `rightOf` `home.today.startCheckIn` and the button sits `below` `home.today.stepsRow`; at 200% `snapOrSay` is `below` the first button, not `rightOf` it, and `home.today.checkInRow` is `below` both.
- **Order on Need help** (Azerbaijan: 112, then someone you trust, then the directory) is checked pairwise with `below`, after scrolling the lower element into view; each pair fits on one screen at default text.
- **Call buttons are never tapped.** The flows check that `needHelp.emergency.call` exists and that its label is the number read digit by digit ("Call 1 1 2", "Zəng edin: 1 1 2"); the `tel:` address itself is covered by the mobile unit tests (`apps/mobile/src/needHelp.ts`, `telUrl`).

**Team decision (Kataoka, 30 Nov 2026): Malik's three test asks below are accepted.** Malik builds the seed link this week (with Sulaman reviewing), and Sulaman takes the other two with his next Home PR:
1. **Seed link:** `tothe100://debug/seed-home?scenario=sixAreas`, development builds only. **It must never exist in a production build**: the handler is registered only when `__DEV__` is true (not just hidden or ignored), a release build that opens the link does nothing and shows nothing, and a unit test proves the release path has no handler. `home-score-number.yaml` stays tagged `pending` for release-build runs.
2. **`home.notBuilt` shows its target** (a hidden `home.notBuilt.target` text or the target in the title's label), so the flows can check every Home link.
3. **iOS test-ID fix:** `subflows/check-in-done.yaml` asserts the `home.today.checkInRow` label instead of `home.today.checkInDone`, as the Home flows already do.

Need help: "Change country" is now saved until the user changes it, and unverified lines never show in production ([need-help.md 11](../design/need-help.md#11-team-decisions), tests T14 and T15); `needhelp-change-country.yaml` gets a reopen-and-restart step.

### Need help T14: the saved country (Malik, 3 Dec 2026, PR #171)

Against [need-help.md section 8 T14](../design/need-help.md#8-test-cases-for-malik-and-the-advisor-compliance-61-asks-for-documented-crisis-flow-tests) (a)-(e) and 3.1, founder decision 63 ("Another country" saved as `ZZ`). `homeAndHelpFlows.test.ts` ("T14: the saved Need help country") fails in `pnpm test` if a step below leaves the flow, and if one of the named unit tests is renamed or removed.

| T14 | Where | How | Status |
|---|---|---|---|
| (a) Japan kept: reopen from Me, from the Mood card, restart | `needhelp-change-country.yaml`, `subflows/assert-need-help-japan.yaml` | Maestro (en, region DE) | Automated |
| (b) "Another country": 3.1 fallback with "You chose another country, so this page shows general help." on every manual open (Me, Mood card) and after restart; `needHelp.country.otherShowing.links` under the directory button without scrolling at default text, holding `needHelp.country.change` and `.otherShowing.useRegion`; only one "Change country" | `needhelp-change-country.yaml`, `subflows/assert-need-help-another-country.yaml` | Maestro | Automated, except the **automatic sheet** open: the sheet is built (`AutoHelpSheet.tsx`) but opens only on self-harm words typed or spoken in Snap or onboarding, so this case is SH-W6 in [self-harm-sheet-test-plan.md](self-harm-sheet-test-plan.md) |
| (c) "Use my phone's region" clears it: region's layout at once and on the next open, line and links gone | `needhelp-change-country.yaml` (region DE: 3.1 fallback without the line); `needhelp-large-text.yaml` (region AZ: back to 5.1) | Maestro | Automated |
| (d) Saved value unreadable (failed read, unknown code), region covered, then region unknown | `apps/mobile/src/needHelp.test.tsx`: "a store that cannot be read falls back to the phone region", "a failed read with an unknown region shows the 3.1 fallback, never a blank screen", "memory: a failed synchronous read stays unknown ...; an invalid value is null" | Unit tests (Maestro can't corrupt the store) | Covered by unit tests |
| (e) Cold start, open at once, late read; Call pressed while opening | same file: "first frame: a saved country in memory shows at once ...", "a late saved value does not change this open; the next open shows it" (also presses Call: dials the number shown), "a pick made before the saved country arrives is not overwritten by it" | Unit tests (Maestro can't delay the storage read) | Covered by unit tests. Screen-reader focus held up to 300 ms (`useHeldFocus`, #177): unit tests in `apps/mobile/src/needHelpFocus.test.tsx`, device check in [need-help-screen-reader-checklist.md](need-help-screen-reader-checklist.md) part B |
| M1 200% text, Azerbaijani, 360 x 800: the long strings `help.country.otherShowing` ("Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir.") and `help.country.useRegion` ("Telefonun region ayarından istifadə edin (Azərbaycan)") | `needhelp-large-text.yaml` saves screenshots `needhelp-large-text-04-other-line-az` and `-05-other-links-az` | **Manual.** On a 360 x 800 Android emulator (or a phone that size) at 200% text, app in Azerbaijani, region Azerbaijan: Me, "Kömək lazımdır?", "Ölkəni dəyişin", "Başqa ölkə". Check both strings wrap in whole words, nothing is clipped, cut off with "..." or overlaps, both links are full-size tap targets, the Call 112 button stays one line. Then tap "Telefonun region ayarından istifadə edin (Azərbaycan)" and check the 5.1 layout returns. Repeat in Japanese (`ja`, region JP) for 「その他の国」 and スマートフォンの地域設定を使う（日本） | Manual, each release candidate |

The saved country outlives a flow (the region flows keep app data), so `needhelp-change-country.yaml` starts with "Use my phone's region" in case an earlier run stopped half-way, and both it and `needhelp-large-text.yaml` end with nothing saved. If either fails in the middle, open Need help once and pick "Use my phone's region" (or reinstall) before running `needhelp-azerbaijan.yaml` or `needhelp-not-covered.yaml`.

**Open for Sulaman** (Home and Need help):
- Done (Malik, 30 Nov 2026): the seed link (section 2), `home.notBuilt.target.*`, and `home.today.checkInDone` outside the row button; `subflows/check-in-done.yaml` asserts both the ID and the row label.

### F15 test IDs (Malik, 1 Dec 2026; on main since #112)

Proposed before the screens (#111); Sulaman's screens (#112) set them. The pending `privacy-*` flows use only the IDs in `apps/e2e/src/privacyTestIds.ts`; `privacyFlows.test.ts` keeps the two in step and checks that every ID the flows select exists in `apps/mobile/src`, except the ones in `privacyIdsAwaitingApp` (empty since #147 added `me.deleteHealth.exportLine`). When an awaited ID appears in the app, that test fails until the entry is removed. Plan: [f15-test-plan.md](f15-test-plan.md).

**Sign out** (RF-210): the card "Saved only on this phone" is `me.signOut.phoneOnly`, with `.review`, `.sleep`, `.logs`, `.setup` (each only when true), `.exportLine` (the link: tap this one) and `.exportLink` (the words drawn as the link).

| Area | Root | Elements | Source |
|---|---|---|---|
| Delete my health information, row | `me.privacy.deleteHealth` | — | [other-screens](../design/other-screens.md) test ID table (Halimat); in the app |
| Step 1 (pushed screen) | `me.deleteHealth` | `.back`, `.title`, `.intro`, `.otherPhones` (signed in only, RF-162), `.deletedList`, `.keptList`, `.restartLine`, `.exportLine` (since #147, with `.preparing` and `.tryAgain`), `.undoLine`, `.continue`, `.cancel`; states `.state.working`, `.state.done`, `.state.failed`; `.done.title`, `.done.serverPending` (signed in only), `.done.body`, `.done.offLine`, `.done.close`; `.failed.title`, `.failed.body`, `.failed.retry`, `.failed.notNow` | Same |
| Step 2 (dialog) | `me.deleteHealthConfirm` | `.title`, `.body`, `.confirm`, `.keep` | Same |
| Delete my account, row | `me.privacy.deleteAccount` | — | Proposed by Malik (#111), used by Sulaman (#112); Halimat to add to the design table |
| Step 1 (pushed screen) | `me.deleteAccount` | `.back`, `.title`, `.intro`, `.storeNotice`, `.storeLink`, `.healthAppLine`, `.undoLine`, `.continue`, `.cancel`; states `.state.working`, `.state.offline`, `.state.failed`, each with `.<state>.title`, `.<state>.body`, `.<state>.retry` and `.<state>.notNow`. A failed wipe has its own screen for every flow, `me.wipeFailed` (RF-145) | Same (`.intro`, `.healthAppLine`, `.undoLine` and the states are Sulaman's additions) |
| Step 2 (dialog) | `me.deleteAccountConfirm` | `.title`, `.body`, `.confirm`, `.keep` | Same |
| App lock (decision 52) | `lock.screen` | `lock.title`, `lock.unlock`, `lock.stillLocked`, `lock.needHelp`; dialog `lock.turnedOff` with `lock.turnedOff.ok` | Halimat, other-screens "App lock" (on main) |
| App lock row in Me | `me.privacy.appLock` | `.on`, `.off`, `.needsScreenLock` | Same |
| Crash reports, row and question (hidden without an address) | `me.privacy.crashReports`; `me.crashReports` | `.saveError`; `.back`, `.title`, `.body`, `.yes`, `.no`, `.saveError` | RF-196, [architecture 11.2](../architecture/architecture.md) |
| Language and units (1c, 1e), row and screen | `tabs.me.language`; `me.language` | `.back`, `.title`, `.saveError`; answers `language.answer.en`, `.az`, `.ja`; units `.weight.kg`, `.weight.lb`, `.length.cm`, `.length.ftIn`, each group with `.saveError` | [Language and units 9](../design/language-and-units.md#9-test-ids) |
| Profile (1e), row, screen and entry pages | `tabs.me.profile`; `me.profile`; `profile.edit.<field>` | Screen: `.back`, `.loading`, rows `.birthYear`, `.sex`, `.height`, `.wheelchair` (the text of a row is its label and value, "Birth year, 1965"). Entry page: `.back`, `.error`; birth year and height also `.field`, `.save`, `.clear`, and `profile.edit.height.field.inches`; `profile.edit.sex.answer.female`, `.male`, `.preferNotToSay`; `profile.edit.wheelchair.answer.yes`, `.no`. Units under a number: `area.add.unit.<unit>`. 1e-2: rows `.weight`, `.waist`, `.tobacco`, `.alcohol`, the switch `.hideWeight` and its line `.hideWeight.error`; lists `me.weights` and `me.waists`, each with `.back`, `.empty`, `.add`, `.row<n>`, `.row<n>.delete`, in `me.weights` also `.row<n>.fromHealthApp` (number, date and the text about the health app, one element), window `.delete` with `.delete.detail`, `.delete.error`, and `.keep`, `.confirm`; `me.alcohol` with `.title`, `.back`, `.whyWeAsk`, `.answer.yes`, `.answer.noOrRarely`, `.caution`, `.message`; after "Yes" the rows `me.alcohol.days`, `.usual`, `.most`, each with its page: `.screen`, `.back`, `.intro`, `.caution`, `.sizes` (not `.days`), `.answer.<value>`, `.clear`, `.message` | [Profile 8](../design/profile.md#8-test-ids); `apps/e2e/src/profileTestIds.ts` |
| Tobacco in Profile (1e-2) | `me.tobacco` | `.back`, `.save`, `.error`, `.whyWeAsk`, and the answers of "5 Tobacco" (section 4) under `me.tobacco`; with a quit plan running `.openPlan`, and from the day after the quit date `.newDate` | [Profile 7 and 8](../design/profile.md#8-test-ids); `profileTobaccoTestIds` in `apps/e2e/src/profileTestIds.ts` |
| Reminders (1d), row and screen | `tabs.me.notifications`; `me.notifications` | `.back`, `.title`, `.saveError`, `.quietHours`, `.details`; one of `.state.allowed` (an empty marker), `.state.blocked`, `.state.canAsk`; `.blockedTitle`, `.openSettings`, `.turnOn`; `.checkIn.switch`, `.checkIn.time` with `.window`, `.done`, `.saveError` and the two buttons `.morning`, `.evening`; `.review.switch`, `.review.time` with the first three, `.checkIn.picker` and `.review.picker`, each with `.decrease`, `.increase` and `.value`, `.review.timeHelper`, `.review.scoreOff`, `.review.scorePaused`, `.review.day` with `.review.day.options`, `.review.day.saturday`, `.sunday`, `.monday`, `.review.day.saveError`, `.review.nextOn`, `.review.day.loading`, `.review.day.error` with `.review.day.errorText` and `.review.day.tryAgain`. | [Notifications NT7 7](../design/notifications.md#7-test-ids); `apps/e2e/src/reminderTestIds.ts` |
| Language, window on onboarding screen 1 | `language.window` | `.close`, `.saveError`; the same answers | Same. A flow that chooses a language must remove the choice at the end ([How the language is set](#how-the-language-is-set)) |
| Smoke-free points line (decision 54) | `area.detail.pointsFromQuit` | One ID on whichever S2 points line shows (`pointsFromQuit` or `pointsStartTomorrow`) | Halimat, pillar detail 11 and 19 (branch `halimat-answers-day1`). Added to `areaTestIds.ts` and `area-smoke-free.yaml` once that branch is on main: `areaFlows.test.ts` checks every area ID against section 19 on main |

The `lock` IDs are used by the pending `lock-*` flows (2 Dec 2026), listed in `apps/e2e/src/appLockTestIds.ts` and checked against the design line by `appLockFlows.test.ts`. Until Sulaman's app lock PR adds them, they sit in `appLockIdsAwaitingApp`; each entry goes in the change that adds the ID. Maestro can't answer a Face ID or fingerprint prompt, so the flows use a development-only `app-lock-fake` link (ask L1); the real prompts are manual cases ([app-lock-test-plan.md](app-lock-test-plan.md)).

### Weekly review flows (Malik, 30 Nov 2026)

Five flows (tag `weeklyReview`) against Sulaman's screens from PR #64, plus tests 6d and 6e of [snap-confirm 11](../design/snap-confirm.md#11-test-cases-for-malik). `apps/e2e/src/weeklyReviewFlows.test.ts` checks in `pnpm test` that every ID they select exists in the app, every text they assert is the real English string, and that the flows needing a review day use the `reviewDay` seed. Device results: the run of 30 November 2026 (its record was removed on 1 January 2027).

**How four of them reach the review.** The review exists only on the user's review day (Saturday, Sunday or Monday) from onboarding day 3 ([weekly review 2](../design/weekly-review.md#2-weeks-days-and-when-the-review-runs)). A fresh install is always on day 1, and the iOS simulator follows the Mac's clock, so these four flows use the `reviewDay` seed scenario (section 2, "Seed link"), which moves the development build's clock to the next Sunday and onboarding 6 days back. Until 30 Nov 2026 they were `pending`; they have not run on a device with the seed yet (Android waits for bug A1).

[Weekly review test cases](../design/weekly-review.md#18-test-cases-for-malik) covered: 2 (in part: first review, typical day first, no teaser), 6 and 7 as the user sees them (follow-up only from 1 day; set back to 0 it goes; back to 1 nothing ticked), 10 (6.5 typed, English), 11, 14 (rows, newest first, at most 6; answering waits for ask 2), 21 (nothing pre-selected), 22 (in part: Choose an area and Back), 23 and 31. What is stored (null vs 0, `call_share`, `checkins` columns) stays with Sulaman's unit tests (`apps/mobile/src/weeklyReviewFlow.test.tsx`).

**Asks** (none blocks the runnable flows):
1. **Done (Malik, 30 Nov 2026, with the founder's approval).** The ask was: **a `reviewDay` seed scenario** for `tothe100://debug/seed-home`, gated like the others. It must give, on any real weekday: onboarding finished 6 days before the app's today; today is the review day (review days are Sat, Sun or Mon only, so this needs a development-only clock offset through `services.now()` or equivalent); first review, nothing answered, no focus row; 4 onboarding areas as `sixAreas` (Family and friends from close people), non-smoker, **drinker**; fewer than 4 check-in days in the review week. Then the four flows lose `pending` and `proposedSeedScenarios` in `homeAndHelpFlows.test.ts` becomes empty.
2. **Done (Sulaman, 30 Nov 2026): past-day chip IDs renamed to 5 segments** (`weeklyReview.otherDays.food`, `.food.option.<group>`, `.limit.answer.yes|no`, `.limit.option.<group>`, `.drinks`, `.drinks.answer.<value>`), and `weeklyreview-other-days.yaml` taps the answers. The original ask: **past-day chip IDs have 6 segments.** FoodCard and DrinksCard in "Fill in other days" use `weeklyReview.otherDays.open.food.option.<group>`, `.open.food.limit.answer.yes|no`, `.open.food.limit.option.<group>`, `.open.drinks.answer.<value>`; section 3 allows 2 to 5 segments, so no flow can select them (`pnpm test` rejects them). Weekly review build notes also spec them this way. Proposed: `weeklyReview.otherDays.food.option.<group>`, `.otherDays.limit.answer.yes|no`, `.otherDays.limit.option.<group>`, `.otherDays.drinks.answer.<value>`. Then `weeklyreview-other-days.yaml` adds the answer taps described in its comments.
3. **The snap-fake link with `plan=plus` (keeps today's count, test 6e) and `countedYesterday=N` (test 6d): done (Malik, 30 Nov 2026).** Still open, Gunduz: tests 6d and 6e against a local Supabase with a Plus test account, as the release check.

The ID reader (`appTestIds.ts`) now also reads `` `weeklyReview.focus.idea${index}` `` (a placeholder inside the last segment) and `` `${testID}.${direction === 1 ? 'increase' : 'decrease'}` `` (both words), so stepper buttons such as `weeklyReview.social.days.increase` count as existing IDs.

## 4. Onboarding test IDs

The IDs as they are in the onboarding screens (`apps/mobile/src/components/OnboardingSteps`, `OnboardingParts`), checked on 29 November 2026. The flows use exactly these. If a screen needs a different ID, change it here and in the flows in the same PR; the Vitest checks keep the format honest.

| Screen | Root | Elements |
|---|---|---|
| All screens | | `onboarding.progress` (progress bar), `onboarding.back` (not on Welcome); `onboarding.<screen>.skip` on focus, profile, tobacco, alcohol, baseline, checkIn and rhythm only |
| Steppers (any screen) | | `<stepper>.increase`, `<stepper>.decrease`, `<stepper>.value`, for example `onboarding.tobacco.perDay.increase`. An empty stepper's first tap sets its start value |
| 1 Welcome | `onboarding.welcome` | `.continue`, `.haveAccount`; `.why.grandchildren`, `.why.independent`, `.why.travel`, `.why.energy`, `.why.family`, `.why.other`, `.why.otherText` (text field after "Other") with `.why.otherNote` under it; `.language` (the language button, which opens `language.window`). **No `.skip`** (Continue works with nothing chosen) |
| 2 Main focus | `onboarding.focus` | `.continue`, `.skip`; `.option.energy`, `.option.sleep`, `.option.stress`, `.option.fitness`, `.option.eatingWell`, `.option.quitSmoking`, `.option.drinkLess`, `.option.notSure` |
| 3 Your data | `onboarding.consent` | `.healthDataCheckbox` (checked state, not selected; asserted with `subflows/assert-consent-checkbox.yaml`, RF-122), `.tickBoxError`, `.readMore`, `.connectHealth`, `.notNow`; states `.state.noConsent`, `.state.denied`, `.state.unsupported` (each with `.continue`), `.state.notInstalled` (with `.openPlayStore`, `.skipInstall`). **No `.skip`** (consent is never skipped) |
| 4 Profile | `onboarding.profile` | `.continue` ("Looks right"), `.skip`; each number with its line and units `.birthYear.group`, `.height.group`, `.weight.group`; number fields `.birthYear.field`, `.height.field` (with feet and inches also `.height.field.inches`), `.weight.field`; the line under a field `.birthYear.error`, `.height.error`, `.weight.error`; with weights hidden `.weight.saved`; units `area.add.unit.kg`, `.lb`, `.cm`, `.ftIn`; windows `ageCheck.window` (`.yes`, `.no`) and `valueCheck.window` (`.confirm`, `.change`); `.sex.female`, `.sex.male`, `.sex.preferNotToSay`; `.hideWeight.switch`; `.wheelchair.yes`, `.wheelchair.no` |
| 5 Tobacco | `onboarding.tobacco` | `.continue`, `.skip`, `.whyWeAsk`; `.answer.never`, `.answer.usedTo`, `.answer.yes`; after "I used to": `.stopped.under1y`, `.stopped.1to5y`, `.stopped.5to15y`, `.stopped.over15y`; after "Yes": `.type.cigarettes`, `.type.vape`, `.type.hookah`, `.type.heatedTobacco`, `.type.cigarsOrPipe`, stepper `.perDay`, `.quitPlan.yesLater`, `.quitPlan.no`; for everyone `.smokeAtHome.yes`, `.smokeAtHome.no` |
| 6 Alcohol | `onboarding.alcohol` | `.continue`, `.skip`, `.whyWeAsk`; `.answer.noOrRarely`, `.answer.yes`. After "Yes", our three questions: `.days`, `.usual`, `.most`, each with `.continue`, `.skip`, `.caution`, `.intro`, `.sizes` (not `.days`) and `.answer.<value>` |
| 7 Baseline | `onboarding.baseline` | `.continue`, `.skip`; `.crisisContacts.0`, `.crisisContacts.1to2`, `.crisisContacts.3to5`, `.crisisContacts.6plus`; `.strength.0`, `.strength.1`, `.strength.2plus`; each question also `.notSure` |
| 8a First check-in | `onboarding.checkIn` | `.continue`, `.skip`. The answers on this screen still carry the `firstScore` prefix: `onboarding.checkIn.mood.1` to `.mood.5`; for drinkers only `onboarding.checkIn.drinks` (block), `.drinks.none`, `.drinks.1`, `.drinks.2`, `.drinks.3plus`, stepper `.drinks.count` |
| 8b First score | `onboarding.firstScore` | `.score` (ring with a number) or `.building` ("Building your score"), `.state.noConsent` (no consent: no score at all), `.firstStep`; buttons `.makeFocus` and `.chooseLater` when there is a first step, otherwise `.continue`. **No `.skip`** |
| 9a Rhythm | `onboarding.rhythm` | `.continue`, `.skip`; `.checkInTime.morning`, `.checkInTime.evening`, `.checkInTime.custom`, stepper `.checkInTime.picker`; `.reviewDay.sat`, `.reviewDay.sun`, `.reviewDay.mon`; `.appLock`; signed in already, where setup finishes here: `.busy` |
| Signed in, but finishing setup failed (in place of 9a or 9b) | `onboarding.finishFailed` | `.message`, `.tryAgain`, `.busy` |
| 9b Save your score | `onboarding.save` | RF-192. **Without a server:** only `.continue`. **With a server:** `.notNow`, `.storage`, and `.signIn.apple`, `.signIn.google`, `.signIn.email` for the ways to sign in that the build has; a sign-in that isn't ready stays here and shows `.unavailable`. Both: `.busy`, `.finishError`. Email opens `.email` with `.email.address`, `.email.sendCode`, `.email.code`, `.email.verify`, `.email.resend`, `.email.error`; when already signed in only `.continue` shows. **No `.skip`** |
| Sign-in ("I already have an account") | `onboarding.signIn` | Its link on Welcome, `onboarding.welcome.haveAccount`, shows only in a build with a server (RF-192). `.apple`, `.google`, `.email`, `.storage` (in a build with a server), `.state.unavailable`; with a backend, email opens `.emailForm` (same children as the save screen's `.email`) and a sign-in continues to `onboarding.focus` |

Elements in the table are written relative to the root: `.why.travel` on Welcome is `onboarding.welcome.why.travel`.

**Open for Sulaman** (not blocking; rename in one PR together with the flows): the answers on 8a should be `onboarding.checkIn.mood.*` and `onboarding.checkIn.drinks.*`, and the buttons on 9b `onboarding.save.signIn.*`, so every element starts with its screen's root. The loading and "couldn't open your answers" views have no test ID yet; proposed `onboarding.loading` and `onboarding.storageError` (with `.tryAgain`).

**Sign-in.** No flow signs in. `finish-onboarding.yaml` taps the one button that finishes on the phone: "Continue" in a build without a server, "Not now" in a build with one (RF-192). When sign-in is built (Gunduz), Apple and Google cannot be automated on a simulator, and email sign-in needs a test account on the local Supabase.

**Health permission.** `consent-give.yaml` answers the system screen through `health-permission.yaml`. In practice the sheet appeared on every run on the iPhone 17 simulator (21 Dec), because every flow that reaches it starts with `launchApp clearState: true` (`launch-app.yaml`, `CLEAR_STATE: "true"`), which on the iOS simulator reinstalls the app and so drops its Health answer. If it ever stops appearing, the flows still pass (iOS never tells the app whether read access was allowed); erase the simulator (`xcrun simctl erase <device>`) to see it again. On iOS 26 the Health sheet and its follow-up "OK" alert are drawn by a separate system process: Maestro finds their buttons by text, but a text tap lands in the wrong place and does nothing (RF-122). So `health-permission.yaml` taps each button by text once, then retries with a point tap only while the button's text is still visible. The points are for an iPhone 17 at the default text size: all four are verified: "Don't Allow" 50%,93% and "OK" 50%,57% (`home-building`, `onboarding-consent-declined`), and "Turn On All" 50%,51% and "Allow" 50%,86% (`onboarding-happy-path`, 21 Dec). At accessibility text sizes or on another device the buttons can move: if a flow stops on the sheet, measure the button on the failure screenshot and adjust the point. It is one of the system-screen exceptions to "select by test ID" (section 3), and the only place the flows tap by screen coordinates. When the sheet does not appear, each wait costs 5 s and nothing is tapped.

## 5. Writing a flow

- One user goal per top-level flow; shared steps go in `flows/subflows/`.
- Start with `subflows/launch-app.yaml` and set `LANGUAGE`, `LOCALE` and `CLEAR_STATE`.
- Wait with `extendedWaitUntil` on the next screen's root ID; do not use fixed sleeps.
- Use `optional: true` only for system or dev-tool pop-ups, never for our own screens (it would hide a missing element).
- Take a screenshot at the end of each screen that is part of the localisation check.
- Tag new flows (`smoke`, `language`, `onboarding`, `checkIn`, `home`, `needHelp`, or a new tag added to `knownTags` in `apps/e2e/src/flows.ts`). Use `pending` for a flow written before its screen, add it to `stillPendingFlows` with the reason, and remove both in the PR that lands the screen (T-RS4).
- Check-in, paywall, quit mode and buddy invite flows are added with those features, as listed in the [test strategy](test-strategy.md#1-test-levels-and-tools). Home, "Need help?", Snap or say (with the fake AI client) and the weekly review have theirs (tags `home`, `needHelp`, `snap`, `weeklyReview`). Tag `backend` marks a flow that checks a rule the server enforces: against a development build it checks the fake client's copy, and the same steps are still owed against a local backend as the release check.
- Text with a number and its short unit ("39 points", "500 ml", "7 h 10 min", "3 gün") has a no-break space (U+00A0) between them in the app ([glossary](../process/glossary.md#no-break-space-after-a-number-az-en-ja-cmkg-200-text)). In `text:` write `.` there (`'Physical · 39.points'`, `'.*\d+.h \d+.min.*'`): a plain space or `\s` does not match U+00A0, and an `assertNotVisible` written that way can never fail. `src/noBreakFlows.test.ts` (Malik, 20 Dec, Hirao's #448 review) checks every `text:` in every flow and subflow against the EN, AZ and JA strings: it fails a plain space (or `\s`) between a number and a unit that the strings write with a no-break space, and lets it through where a string really has a plain space there (screen reader `*A11y` keys such as "Up to 8 points", and keys left with a plain space such as `pillar.detail.points`, "11 of 13 points"). The unit list comes from the strings; a plain space with no word around the number and unit (`'6\.5 hours'`) fails whenever any string has the no-break form.
- Run `pnpm e2e:check` and `pnpm test` before pushing. In the PR, note which flows you ran, on which simulator or emulator, and the result (PR checklist, "Main flow").

### Time of day, app lock and the keychain (Malik, 26 Dec 2026)

- **04:00 to 12:00 the check-in asks about yesterday.** Food, alcohol and smoke-free show only if yesterday has no answer; otherwise the card is left out until 12:00 ([daily check-in 4.3](../design/daily-check-in.md#43-which-day-each-card-records)). Sleep and mood always ask about today, and the day onboarding finished has no morning window. A seed may or may not answer yesterday (`reviewDay` answers food, not alcohol), so check that before a flow expects one of these cards, and make the flow hold at any hour (example: `area-building.yaml`).
- **00:00 to 04:00 belongs to the previous check-in day.** "Today" in the check-in is then the calendar day before.
- **A lock flow that stops midway can leave app lock on, even after reinstalling the app.** Turn it off before the next flow: unlock, then Me by hand or `subflows/lock-turn-off.yaml` (it starts on a tab with the app unlocked).
- **Resetting the simulator's keychain loses the data key.** The app can't read its old data afterwards, so start from a fresh state (a clean install) before the next flow.

## 6. Known limits

- The flows have been **syntax-checked** with Maestro 2.6.0 but have **not yet run on a simulator or emulator**: the first attempt (section 7) stopped at the device setup. Expect small fixes on the first run, especially the Android tab-label check (`childOf` the tab button) and the per-app language reset.
- On iOS, React Navigation reads each tab as "Home, tab, 1 of 3", with "tab, 1 of 3" always in English, also in Azerbaijani and Japanese. The flow accepts any suffix so it keeps passing when this is fixed (Sulaman and Seima; tracked in the PR).
- The onboarding flows answer the system Health screen, but only on simulators without health data. Real health data, the profile pre-fill from Health, and turning access off afterwards stay on the [device test sheet](device-test-sheet.md).
- No default age (an empty birth year field) is not asserted by the flows: Maestro reads an empty field differently on iOS and Android. It is in the mobile unit tests (`setupNumbers.test.tsx`), in MT-ONB-08 step 1 and on the device test sheet.
- 200% text: the flow proves every button is reachable; truncation is judged by a person from the screenshots (section 2, "Large text").
- Snap or say: no real camera, dictation or airplane mode on iOS; the photo comes from the gallery, speech is typed, offline runs on Android only, and the failure states other than "Didn't catch that" wait for the scenario link ([Snap or say flows](#snap-or-say-flows-malik-30-nov-2026)). The stepper value (`checkIn.drinks.count.value`) is an accessibility value; whether Maestro reads it as the element's text on iOS is still to be confirmed on the first run.

## 7. Device run results

### 26 December 2026 (Malik): flows for Areas to add, not run

Areas to add is built, so the score card in the building state and "Add now" open something. The flows below follow the code and pass the static checks in `pnpm test`. **None has run on a simulator or phone in its present form.** They replace what the table of 25 December says about "Add now" and the building card.

| Flow | Changed |
|---|---|
| `home-areas-to-add` | New: the main path |
| `subflows/setup-check-in-user.yaml` | `DRINKER: "skip"` skips the alcohol question. "true" and "false" do what they did |
| `home-building` | A tap on the building card opens the list, "2 of 11 areas measured."; Home's card says 6 left |
| `area-entry-points`, `scoreinfo-screen` | "Add now" shows on Fitness and strength and on Purpose. The first also opens the question and goes back |
| `subflows/area-large-text.yaml` | Fitness and strength, not added: "Add now" must be on the first screen at 200% ([pillar detail 15](../design/pillar-detail.md#15-large-text-150-and-up-checked-at-200)) |
| `home-large-text` | Also accepts the label "add N more areas"; one more screenshot, the end of Home |
| `home-consent-off`, `health-off-promise` | No Areas to add card while the score is off |

### 25 December 2026 (Malik): flows corrected for RF-192, not run

RF-192 changed the save screen, hid the Family tab and hid links to screens that are not built. The flows below are corrected from the code and pass the static checks in `pnpm test`. **None has run on a simulator or phone in its present form.**

| Flow | Corrected |
|---|---|
| `subflows/finish-onboarding.yaml` (nearly every flow uses it) | "Continue" or "Not now", never a sign-in button |
| `onboarding-happy-path` | The save screen's texts, with and without a server |
| `subflows/check-tabs.yaml`, `language-en`, `-az`, `-ja` | Three tabs, Family hidden |
| `home-building`, `home-large-text` | The new screen-reader text; a tap on the building card opens nothing |
| `area-entry-points`, `scoreinfo-screen`, `subflows/area-large-text.yaml` | No "Add now", no "Check settings" |
| `snap-free-limit` | No "See Plus"; the second sheet is closed with its close button |
| `weeklyreview-home-card`, `snap-fair-use` | One check in each proves nothing until the paywall is built; a comment says so |

Run first: `onboarding-skip-all` (it proves `finish-onboarding.yaml`), then `onboarding-happy-path`, `language-az` and `home-building`.

### 25 December 2026 (Malik): flows corrected after run 4, not run again as they are now

The four faults from run 4 are corrected, and the same faults in other flows. **No flow in this table has run in its present form.** "Trial" means that the same change passed in the tester's copy in run 4 (iPhone SE, 100%, English).

| Flow | Corrected | On the simulator |
|---|---|---|
| `snap-voice-confirm-edits.yaml` | Keyboard, "Add an item", the oils chip, saved message | Trial passed |
| `snap-voice-not-understood.yaml` | Keyboard, saved message | Trial passed |
| `snap-large-text.yaml` | Through `subflows/snap-say.yaml` only: the keyboard now stays open on iPhone | Passed in run 4 with the old step. **To run again at 200%** |
| `snap-fake-scenarios.yaml` | Keyboard, directly and through `snap-say.yaml` | Not run |
| `snap-voice-drinks.yaml`, `snap-discard.yaml`, `snap-free-limit.yaml`, `snap-paid-ceiling-24h.yaml`, `snap-upgrade-same-day.yaml` | Keyboard, through `snap-say.yaml` | Not run |
| `journey-main.yaml` | Keyboard through `snap-say.yaml`; saved messages of the meal and of the week | Not run |
| `snap-photo-gallery.yaml`, `area-focus.yaml`, `weeklyreview-starts-tomorrow.yaml` | Saved message | Not run |
| `weeklyreview-questions.yaml` | Keyboard: on iPhone only Enter ends the typing | Not run. Unsure whether Enter is enough with the number keyboard |
| `snap-offline.yaml` (Android only) | Keyboard step unchanged on Android; saved message | Not run |

Two tests in `apps/e2e/src/flows.test.ts` keep the faults out: `hideKeyboard` only in a step for Android, and never a toast's test ID and words in one check. In `onboarding-consent-declined.yaml` and `home-consent-off.yaml` only comments changed ("Continue without agreeing").

**Next simulator run (list only; the founder says yes to each run separately).** iPhone SE, a plain build without test switches, after RF-175 and RF-176 are in. Most important first:

1. `snap-voice-confirm-edits`, `snap-voice-not-understood`, then `snap-large-text` (Azerbaijani, 200%).
2. RF-175 (weekly review, 200%, Azerbaijani and Japanese) and RF-176 (the field is in view while typing, 100% and 200%), as in the [register](../process/review-findings-2026-12-05.md).
3. `area-health-off` and `onboarding-consent-declined`. Both tap on the health agreement without scrolling and may stop there on a small phone. If the first does, `health-off-promise`, `privacy-delete-health-off` and `privacy-health-off-dialog` probably do too.
4. `weeklyreview-questions` (is Enter enough with the number keyboard? If not, tap the question text on iPhone instead: that should end the typing and save the number, not tried yet), `snap-fake-scenarios`, `snap-photo-gallery`.
5. `area-focus`, `weeklyreview-starts-tomorrow`, `journey-main`.
6. If time is left: `snap-voice-drinks`, `snap-discard`, `snap-free-limit`, `snap-paid-ceiling-24h`, `snap-upgrade-same-day`.

Not in this run: `snap-offline` and RF-176 on a small Android phone (emulator), and RF-186, which needs VoiceOver on a real iPhone.

### 24 December 2026, run 4 (Malik): iPhone SE simulator, the changed steps

Maestro 2.6.0, iOS 26.4, 790c4832 (not merged). Record: [run 4](manual-run-2026-12-24-run-4.md).

| Flow | As it is in the repo | With trial changes in the tester's copy |
|---|---|---|
| `snap-large-text.yaml` (AZ, 200%) | **Pass**, first try, with AI reading off before. Both changed shared steps ran | Not needed |
| `snap-voice-confirm-edits.yaml` (EN) | **Fail** in `subflows/snap-say.yaml`: "Hide Keyboard" | Pass |
| `snap-voice-not-understood.yaml` (EN) | **Fail** at the same step | Pass |

**Four faults in the flows, none in the app.** Corrected on 25 December (above):

- **`subflows/snap-say.yaml`:** "Say it" doesn't close its keyboard on a swipe, so `hideKeyboard` fails on iPhone. "Continue" stays in view above the keyboard: use `hideKeyboard` on Android only.
- **`snap-voice-confirm-edits.yaml`, "Add an item":** the button counts as visible while it lies behind the fixed buttons, so the tap lands on "Looks right". Add `centerElement: true` to the scroll.
- **The same flow, last check:** The oils chip is below the screen on a small iPhone. Scroll to it first.
- **Both flows, "Saved to today.":** on iPhone the test ID and the text aren't on the same element. Check the text alone.

### 24 December 2026, run 3 (Malik): iPhone SE simulator, `snap-large-text`

Maestro 2.6.0, iOS 26.4, 703ba912 (not merged). Record: [runs 2 and 3](manual-run-2026-12-24-runs-2-and-3.md).

**`snap-large-text.yaml` (AZ, 200%): Pass on the second try**, with AI reading turned on by hand first. The earlier failure was a fault in the flow: on iPhone Maestro's "Hide Keyboard" swipes over the middle of the screen, and on a small one at 200% that is on the "Add" button.

| Changed afterwards | Has it run? |
|---|---|
| `subflows/add-hide-keyboard.yaml`: on iPhone two short swipes higher up, on Android still `hideKeyboard`. Used in `snap-large-text.yaml`, `snap-voice-confirm-edits.yaml` and `snap-voice-not-understood.yaml` | The same steps ran in `snap-large-text`, written directly in the flow. The subflow itself ran in run 4 |
| `subflows/ai-consent-agree.yaml`: taps near the end of the AI reading box, not on its middle. At 200% in Azerbaijani the box is taller than the screen, and the middle is out of view | Not in run 3; passed in run 4 |

### 24 December 2026 (Malik): iPhone SE simulator, two Snap or say flows

Maestro 2.6.0, iOS 26.4, `main` at bd0ebf7a plus RF-138 (5553096f, not merged). Full record: [manual-run-2026-12-24.md](manual-run-2026-12-24.md). The other flows were not run.

| Flow | Result |
|---|---|
| `snap-ai-consent.yaml` (EN, 100%) | **Pass**, after a fix in the flow. It still expected "Not now"; the app says "Continue without agreeing", as Dr. Fatima decided on 23 Dec. On iOS the message's text is one level below its ID, so the flow now checks the ID and the text separately |
| `snap-large-text.yaml` (AZ, 200%) | **Fail** at `Tap on id: snap.add.suggestion.0` |

**Fixed in `subflows/ai-consent-agree.yaml`:** at 200% on this small phone the tick box and the button of the health agreement are below the edge, so the flow now scrolls to them, and it scrolls more slowly and for longer.

**`snap-large-text.yaml` (explained and corrected in run 3, above).** The flow finds `snap.add.suggestion.0` and runs "Hide Keyboard". When it then tries to tap the suggestion, the drink editor is open ("İçkini dəyişin", with "Başqa içki" chosen) instead of the list, so the suggestion isn't there.

### 1 December 2026 (Malik): Android, 14 of 37 pass

Full record: [e2e-run-2026-12-01.md](e2e-run-2026-12-01.md). A1 is fixed. New app bugs: A2 (plural strings unformatted on
Android) and A3 (AI consent without the health-data consent). Flow fixes F3-F5 are in `connect-dev-server.yaml`,
`needhelp-change-country.yaml` and `open-check-in.yaml`. The emulator was shut down during the run, so the fixes and the
`reviewDay` flows still need a device run.

Added afterwards from the code (no device run): **A4**, turning health information off in Me does not turn Home's score,
areas, focus and review card off until a restart. Reproduced in Jest (`apps/mobile/src/healthOffPromise.test.tsx`);
fixed in #97, and that Jest case now passes. The device check is `health-off-promise.yaml`, to run in the next quiet window.

Also from the code: **A5**, Today kept the Sleep and Steps rows with health off. Fixed in #112 (Jest case passes);
`health-off-promise` and `home-consent-off` check it on the device in the next quiet window. Neither flow is expected
to fail on A5 any more. `home-consent-off` had a stale last block since #112 (decision 55: "Turn it on" opens the
health-data consent, not the stub); fixed in #121, and `homeAndHelpFlows.test.ts` now catches a flow that waits for
the stub behind a link Home routes itself ([F15 test plan F9](f15-test-plan.md#1-findings-please-read-first)).

**Next run:** the plan for the next quiet window (A2, A3, A4, A5, Dr. Fatima's health-off checks, then the rest of the
suite) is [device-run-plan-quiet-window.md](device-run-plan-quiet-window.md), with what the founder does first.

### Before a device run: quiet-machine checklist

The 30 Nov and 1 Dec runs failed mostly on the machine, not the app: two native builds at once, an emulator shut down
mid-run, memory pressure, and a disk at 99 to 100%. On 1 December the disk filled completely and every shell command
failed. Run only when this list holds, and agree the window with the founder first, because other agents share the Mac.

**Targets**

- More than 20 GB free disk: `df -h /System/Volumes/Data` (the "Avail" column).
- More than 8 GB of memory free or reclaimable: `memory_pressure | tail -1` shows "System-wide memory free
  percentage" of 30% or more; `vm_stat` for the detail.
- No other emulator, simulator run or native build: `adb devices` lists nothing before you start yours;
  `pgrep -fl "gradle|xcodebuild|expo run"` prints nothing.

**Close first**

- Other Claude Code sessions and agents that build, test or run Metro (ask the founder; never stop someone else's
  process yourself).
- Android Studio windows (the emulator runs without them), and Xcode when this is an Android run.
- Docker and the local backend (`supabase stop`).
- Any other Metro server (ports 8081 and 8082).
- Browsers with many tabs, Slack, Zoom.

**Free disk, if under 20 GB** (only these; anything else is the founder's call)

- Old Android build output of this repo: `apps/mobile/android/app/build` (rebuilt by the next build).
- Simulators that no longer have a runtime: `xcrun simctl delete unavailable`.
- Old Maestro output of this repo: `apps/e2e/output/` (git-ignored; keep the folders a run record links to).

**Run order** (one platform at a time; from `apps/mobile` unless said otherwise)

1. Android build, arm64 only (faster, smaller):
   `npx expo prebuild --platform android && (cd android && ./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a)`
2. Emulator, fresh: `~/Library/Android/sdk/emulator/emulator -avd Pixel_7 -no-snapshot-load -no-audio &`, then
   `adb devices` until it shows `emulator-5554 device`.
3. Clean install: `adb uninstall com.tothe100.app; adb install android/app/build/outputs/apk/debug/app-debug.apk`.
4. Metro with the seed flag, in its own window: `EXPO_PUBLIC_E2E_SEED=1 npx expo start --dev-client --port 8081`,
   then `adb reverse tcp:8081 tcp:8081`.
5. The flows, from the repo root:
   `MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform android --device emulator-5554 --dev-server http://localhost:8081`,
   then the same with `--include-pending`.
6. Shut the emulator down (`adb emu kill`) and stop Metro before starting iOS.
7. iOS from a normal Terminal window, per [ios-maestro-from-terminal.md](ios-maestro-from-terminal.md), with Metro on
   port 8082.
8. Check `df -h` again during long runs; stop if free disk drops under 10 GB. After the run, restore
   `apps/mobile/tsconfig.json` and `apps/mobile/expo-env.d.ts` if Metro changed them, and write the dated record.

### 30 November 2026, second attempt (Malik): no flow completed

The full record was removed on 1 January 2027. iOS: the Maestro driver still does not start from an agent session (`DTServiceHubClient failed to bless service hub`, developer mode now on). Android: the emulator, driver and Metro work, but every fresh install stops on "Your answers can't be opened right now" (the encrypted database does not open), so every flow fails at its first wait.

### 30 November 2026 (Malik): first device attempt, no flow completed

Setup on the founder's Mac: Xcode 26.4.1, iPhone 17 simulator (iOS 26.4.1), Android emulator `Pixel_7` (API 37,
Google Play image, arm64), Maestro 2.6, Java from Android Studio. Both apps were **development builds** of branch
`e2e-helpers-device-run` with Metro started with `EXPO_PUBLIC_E2E_SEED=1`, so that `home-score-number` could run too.

| Step | iOS | Android |
|---|---|---|
| Native build | Passed (`expo run:ios`, Debug; `pod install` needs `LANG=en_US.UTF-8`) | Passed (`./gradlew app:assembleDebug`, 13 min) |
| Install on simulator or emulator | Passed | Passed (`adb install`) |
| Maestro driver starts | **Failed**: "The test runner hung before establishing connection", `DTServiceHubClient failed to bless service hub`. `DevToolsSecurity -status` says developer mode is disabled | Started on attempt 1; **timed out** on attempt 2 (after a cold restart of the emulator) |

| Flow | iOS | Android |
|---|---|---|
| smoke-launch | Not run (driver did not start) | **FAIL, environment**: the emulator showed "Process system isn't responding" (Android's own system process, after the Mac was overloaded by two native builds at once); the app never reached the screen. Screenshot: `apps/e2e/output/smoke-launch/2026-11-30_020539/` (git-ignored, on that Mac only) |
| All other flows (language, onboarding, home including home-score-number, needhelp) | Not run | Not run |

No flow result says anything about the app yet: every failure above is in the device setup, before our first
command. Unit and flow checks (`pnpm test`, `pnpm e2e:check`: 36 of 36 files valid) passed.

**Step-by-step for iOS from a normal Terminal window: [ios-maestro-from-terminal.md](ios-maestro-from-terminal.md)** (30 Nov 2026; the agent session cannot start the iOS driver, finding E1).

**What the founder can run** (one time, then the run itself), in a normal Terminal window:

```sh
# iOS: let Xcode's test tools run without asking for a password (asks for yours once)
sudo DevToolsSecurity -enable
open -a Simulator                                   # the Simulator window must be open
# Android: start the emulator fresh, and nothing else heavy at the same time
~/Library/Android/sdk/emulator/emulator -avd Pixel_7 -no-snapshot &

# Builds (once per native change), from apps/mobile
export LANG=en_US.UTF-8 JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
pnpm ios            # or: pnpm ios --configuration Release (then skip Metro and --dev-server; home-score-number is skipped)
pnpm android

# Metro with the seed flag (keep it open), from apps/mobile
EXPO_PUBLIC_E2E_SEED=1 pnpm start

# The flows, from the repo root, one platform at a time
MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform ios --dev-server http://localhost:8081
MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 pnpm e2e --platform android --device emulator-5554 --dev-server http://localhost:8081
```

The runner prints PASS or FAIL per flow and keeps screenshots in `apps/e2e/output/<flow>/`. Add a dated table
here with the result.

## 8. CI proposal (for the founder)

Not set up yet, on purpose: iOS needs macOS runners and every run needs a full native build. The flows run locally until there are real screens worth guarding. Options, cheapest first. Prices are GitHub's list prices for hosted runners at the time of writing (macOS about $0.06 per minute, Linux about $0.006 to $0.008 per minute) and must be checked before deciding; timings are estimates for this app.

| Option | What runs | Time per run | Rough cost |
|---|---|---|---|
| **A. Manual (today)** | Developer runs `pnpm e2e` locally on main-flow PRs and before each release; result noted in the PR | 10-15 min of a developer's time | $0 |
| **B. Android in CI** | Linux runner with an Android emulator: release build plus all flows, on PRs that touch a main flow (path filter or an `e2e` label) and nightly on `main` | 20-25 min (build about 12, emulator boot 3, flows 5) | About $0.15-0.20 per run; about $10 a month at 2 runs a day |
| **C. B plus iOS nightly** | B, plus a macOS runner each night: iOS simulator release build plus all flows | iOS 25-35 min (pods and build 15-25 with caching, flows 5) | iOS about $1.50-2 per run; about $50-60 a month nightly. On the free plan macOS minutes count 10 times against the included minutes |
| **D. Hosted device service** | EAS Workflows (Expo's CI, has a Maestro job type) or Maestro Cloud, using builds from EAS | Similar, without runner upkeep | Monthly plan; needs the EAS organisation first. Ask for current prices |

**Recommendation:** stay on A until onboarding lands, then add B (cheap, catches most breakages, no macOS cost), and add the iOS nightly (C) before the first TestFlight build. Decision needed: a CI budget of about $10 a month for B now, and about $60 a month for C later.
