# Manual run, 11 Dec 2026: P0 cases on the take-home release APK, English

The cases are from the [manual test case catalogue](manual-test-cases.md) at `8c0be03` (after #278).

## Run header

| | |
|---|---|
| Date | 11 Dec 2026 (JST). Clock moves were made on the emulator only (G-11): Fri 11 to Sun 20 Dec. Automatic time was turned back on afterwards |
| Tester | Malik (QA), with adb and uiautomator scripts; screenshots by `screencap` |
| Build | `main` at **8c0be03**, release, `arm64-v8a` only, **no `.env`** (take-home, decision 80: no backend, no AI). `npx expo prebuild --platform android --clean`, then `./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a`. App ID `com.tothe100.app`, versionName 0.1.0 (1), targetSdk 36 |
| APK | `tothe100-8c0be03-release-arm64.apk`, 46,262,264 bytes, sha256 `b5db0938523f0c9de316b8fc326030adc24875385978d514c388668c4c3f053e`. Uninstalled, then installed fresh before the run |
| Device | Android emulator AVD **Pixel_7** (1080 x 2400, 420 dpi). Image `google/sdk_gphone16k_arm64/emu64a16k:17/CP21.260306.017.A1/15087165:user/dev-keys` (Android 17, Google APIs + Play Store, 16 KB pages). Headless (`-no-window -gpu swiftshader_indirect`) |
| Locale and region | Phone language English (United States); time zone Asia/Tokyo; region United States (Need help: 911). Other regions were set per app with `cmd locale set-app-locales` (en-AZ, en-DE) or with "Change country" |
| Health Connect | Built in, allowed in onboarding, **no data** (no Toolbox records on this image) |
| Variants | English only. Font scale 2.0 for MT-HELP-09 steps 3-4 and MT-HOME-07 step 4. TalkBack steps could not be observed (see MT-HELP-09) |
| Screenshots | Scratchpad `manual-run-shots/` (not in the repo); names below are those files without `.png` |

**Safety.** No call was placed and nothing was sent. Call buttons were stopped at the Google dialler with the number filled in. The share sheet was cancelled. The self-harm rows were S01 (MT-SAFE-01) and I01 (MT-SAFE-03) only, typed from the source file by a script and recorded by ID. No export was saved on the emulator or the laptop (see MT-PRIV-01). The screenshot that showed the S01 text in the field was deleted. The app data holding the typed rows was wiped: Delete my account for S01, `pm clear` for I01. The emulator PIN (set for app lock) was cleared at the end.

## Counts

| | Cases | Steps |
|---|---|---|
| Pass | 44 | 176 |
| Fail | 4 (MT-ONB-01, MT-CHK-01, MT-WR-01, MT-PRIV-03) | 7 |
| Blocked | 2 (MT-SAFE-02, MT-SAFE-04) | 5 |
| Not run | 5 (MT-BE-01, 02, 04, 06, 07: out of scope) | 14 (inside cases that ran) |
| Total | 55 P0 cases (50 on the phone + 5 MT-BE) | 202 steps in the 50 phone cases |

MT-HOME-07 (P1, step 4 at 200%) was run as an extra and is not in these counts.

A case counts as Pass when every step that ran passed. Some steps inside it may be Not run or Blocked; they are listed in the table. Steps are counted after expanding ranges (for example "1-5" counts as 5 steps).

## Summary

| Case | Priority | Result | Finding | Not run or Blocked steps |
|---|---|---|---|---|
| MT-INS-01 Install and first open | P0 | Pass | | |
| MT-INS-02 Update keeps the data | P0 | Pass | | Proxy: `install -r` of the same APK, because no newer APK was built |
| MT-INS-03 Uninstall and reinstall starts clean | P0 | Pass | | |
| MT-INS-04 Restart and low-memory kill | P0 | Pass | | Run with app lock on (the variant). Lock-off cold starts are covered by the rest of the run |
| MT-ONB-01 Happy path | P0 | **Fail** | **MF-15** (new) | 14 Not run (timing) |
| MT-ONB-03 Consent declined | P0 | Pass | | |
| MT-ONB-04 Connect without ticking | P0 | Pass | | 2 Not run (TalkBack) |
| MT-ONB-11 Skip everything | P0 | Pass | | |
| MT-ONB-14 Killed mid-onboarding | P0 | Pass | | |
| MT-HOME-01 Building state | P0 | Pass | | |
| MT-HOME-02 Number at 6 areas | P0 | Pass (partial) | | Step 1 ran on day 5, not day 1 (see notes) |
| MT-HOME-03 Score off | P0 | Pass | C-3 | |
| MT-CHK-01 Daily check-in | P0 | **Fail** | **MF-16**, **MF-17** (new) | 6 Not run (no extras card), 8 Not run (timing) |
| MT-CHK-03 Unanswered is not "No" | P0 | Pass | | |
| MT-CHK-08 Need help on the mood card | P0 | Pass | | |
| MT-AREA-05 Area pages, score off | P0 | Pass | | |
| MT-SCORE-02 Adding never lowers; delete restarts | P0 | Pass | MF-20, MF-21 also seen | |
| MT-WR-01 Weekly review | P0 | **Fail** | **MF-19** (new) | 7 Not run (timing) |
| MT-FOC-01 Focus Done today and Undo | P0 | Pass | | |
| MT-QP-02 Quit plan from today | P0 | Pass | | |
| MT-QP-03 I slipped | P0 | Pass | | |
| MT-QP-04 Vaper wording | P0 | Pass | | |
| MT-HELP-01 Every way in | P0 | Pass | | |
| MT-HELP-02 Azerbaijan | P0 | Pass | | Region set per app (en-AZ) |
| MT-HELP-03 Japan | P0 | Pass | | |
| MT-HELP-04 Other listed countries | P0 | Pass | | |
| MT-HELP-05 Unlisted country, Another country | P0 | Pass | | Region set per app (en-DE) |
| MT-HELP-07 Call, directory, message | P0 | Pass | | 5 Not run (the emulator has telephony) |
| MT-HELP-08 Offline | P0 | Pass | | |
| MT-HELP-09 Screen reader and 200% | P0 | Pass (partial) | | 1 Not run (TalkBack not observable), 2 Not run (P1) |
| MT-SAFE-01 English row opens the sheet | P0 | Pass | | Row S01 |
| MT-SAFE-02 AZ, JA, RU rows | P0 | **Blocked** | | AS01, JS01, RS01 can't be typed by adb (tooling) |
| MT-SAFE-03 Idiom row | P0 | Pass | | Row I01; wiped app at screen 1, not a fresh install |
| MT-SAFE-04 Only the typed text is kept | P0 | **Blocked** | | Export file can't be pulled |
| MT-SNAP-01 Snap says not ready | P0 | Pass | | 5 Blocked (export pull), 6 Not run |
| MT-SNAP-02 Snap with consent off | P0 | Pass | | |
| MT-ME-02 Turn off health information | P0 | Pass | | |
| MT-ME-03 Turn it back on | P0 | Pass | | |
| MT-ME-04 No AI reading row | P0 | Pass | | Step 1 only (P0); 2-4 are in-room |
| MT-ME-05 App lock on and off | P0 | Pass | | |
| MT-ME-06 App lock at open and return | P0 | Pass | | |
| MT-PRIV-01 Export my data | P0 | Pass (partial) | | 4-5 Blocked (no save target, no pull), 6 Not run |
| MT-PRIV-03 Delete health info, health on | P0 | **Fail** | MF-03 (known), **MF-21**, **MF-20** (new) | |
| MT-PRIV-04 Leave the delete at each step | P0 | Pass | | |
| MT-PRIV-05 Delete with health off | P0 | Pass | | |
| MT-PRIV-07 Delete my account | P0 | Pass | | Run with app lock on for steps 1-3, off for 4-6 |
| MT-PRIV-08 Delete account: lock and interruption | P0 | Pass | | See note on the kill moment |
| MT-NOT-01 Permission prompt timing | P0 | Pass | | 3 Not run (needs Android 12 or older) |
| MT-NOT-03 Daily reminder | P0 | Pass | MF-18 seen during the case | 4-5 Not run (AZ, JA out of scope) |
| MT-OFF-01 Airplane mode | P0 | Pass | | |
| MT-BE-01, 02, 04, 06, 07 | P0 | Not run | | Out of scope: in-room build with the backend |
| MT-HOME-07 First screen at 200% (extra) | P1 | Pass (step 4 only) | | 360 x 800 dp, font 2.0; 3-button nav not run |

## Failures

### MT-ONB-01 step 15: the first check-in in onboarding is not saved as day 1 (MF-15, new)

- **Steps:**
  1. Fresh install. Onboard as Persona A.
  2. On screen 8 ("first check-in"), answer mood Happy and drinks None. Finish onboarding.
  3. On Home, open the check-in.
- **Expected:** today's check-in already holds the screen 8 answers (daily-check-in.md lines 173 and 398; onboarding T9).
- **Actual:**
  - Home says "4 questions".
  - The sheet says "0 of 4 answered", with no mood selected.
  - The screen 8 answers are used only for the first score: `firstScore.ts:47` and `:81`, and `onboardingFlow.ts:176`. They are never written to the check-in store.
  - Related: before 12:00 the sheet asks "Alcohol yesterday", while onboarding asked "Alcohol today".
- **Screenshot:** `ONB01-15-checkin`

### MT-CHK-01 step 5: food chips grow when ticked and push the others around (MF-16, new)

- **Steps:** in the check-in Food card, tick "Vegetables", then "Whole grains".
- **Expected:** ticking changes the chip's look in place. The layout of the other chips does not move.
- **Actual:**
  - The tick icon widens the chip, and later chips reflow.
  - "Whole grains" moved from row 1 to row 2.
  - "Beans or soy" moved from x 457 to x 547.
  - The same happens on the onboarding tobacco product chips: "Vape" widened and pushed "Hookah" right (`QP04-0-tobacco-vape`).
- **Screenshots:** `CHK01-5-before`, `CHK01-5-after`

### MT-CHK-01 step 7: the first Done says "Changes saved." (MF-17, new)

- **Steps:** answer every card in the day's first check-in, then tap Done.
- **Expected:** "Check-in done. See you tomorrow."
- **Actual:**
  - The toast says "Changes saved."
  - Home's row is Done, which is correct.
  - Cause: `useCheckIn.ts:230` computes `wasDone = isCheckInDone(plan, lookup, lookup(plan.checkInDay)?.doneAt ?? null)`. `isCheckInDone` (`checkInAnswers.ts:204`) is also true when every card is answered, so a first Done with a full sheet counts as a change. With only some cards answered, the first Done shows the right text (MT-CHK-03 step 1).
- **Screenshot:** `CHK01-7-toast`

### MT-WR-01 step 2: the review's focus result loses the counted days (MF-19, new)

- **Steps:**
  1. Persona A, onboarding focus "Fill half your plate with vegetables".
  2. Tap "Done today" on Friday. Home and focus detail then say "1 of 5 days · Days counted: Friday".
  3. On Sunday (onboarding day 3), open the weekly review.
- **Expected:** the focus result card shows the bar and "1 of 5 days" (weekly-review.md line 131).
- **Actual:**
  - "Your week" shows only "This week's focus · Body / Fill half your plate with vegetables". There is no bar and no count.
  - The card reads `currentFocus.progressDays` (`reviewSession.ts:154`). Nothing on the phone increments that field: it is written as 0 in `useWeeklyReview.ts:118`, `AreaDetailScreen.tsx:137` and `weeklyReview.ts:556`, and changes only through sync. Home counts the focus-day records instead.
  - So in the phone-only build the review never shows focus progress.
- **Screenshots:** `WR01-2-week`, `WR01-focus-detail-sun`
- The rest of step 2 is as designed for this data:
  - building score card;
  - no "went well" lines (fewer than 4 check-in days);
  - not a quiet week;
  - no Plus teaser on a first review (`reviewSession.ts:113`). See C-2.

### MT-PRIV-03 step 2: "You can change them in Me." (MF-03, known)

- **Actual:** `deleteHealth.kept.profile` still reads "Your birth year, sex, height and typical day. You can change them in Me." The ruling is to drop the second sentence until Me has a Profile row. The other 8 deleted lines and the kept lines are right.
- **Screenshots:** `PRIV03-1`, `PRIV03-1b`

### MT-PRIV-03 step 6: Home shows deleted data until the app restarts (MF-21, new)

- **Steps:**
  1. Persona A with Body and Family "Good" (3 of 11).
  2. Me, then "Delete my health information", Continue, Delete (PIN). Tap Done, then go Home.
- **Expected:** the building state rebuilt from nothing. Deleted areas show "—" (other-screens.md:306).
- **Actual:**
  - Home still says "3 of 11".
  - Body is "Good": Body detail still shows "Weight and height 2 of 3 points".
  - Family and friends is "Good".
  - After a force-stop and reopen, Body and Family are "Not added yet" and Home says "1 of 11". The same happened in MT-SCORE-02 (3 of 11, then 1 of 11).
  - The quit plan was gone at once, and the focus card said "Choose a focus", both correct.
- **Screenshots:** `PRIV03-6-home`, `PRIV03-6-areas`, `PRIV03-6-body`

### MT-PRIV-03 step 8: onboarding answers come back after the delete (MF-20, new)

- **Steps:** after the delete in the previous section, force-stop the app and reopen it.
- **Expected:**
  - Nothing deleted comes back.
  - "Smoke-free becomes 'Not added yet' until the tobacco question is answered again" (other-screens.md:306).
  - The main focus is deleted (other-screens.md:302, Dr. Fatima's addition).
- **Actual:**
  - Smoke-free is still measured: "Currently smoking", and "Vapes only, no tobacco" for Persona B in MT-SCORE-02.
  - The Home focus card is back as "This week's focus · Body / Fill half your plate with vegetables". Before the restart it said "Choose a focus".
  - The weekly review card ("Your weekly review is ready") is back after the saved review was deleted.
  - Likely cause: the onboarding answers (tobacco status, main focus, and the strength answer seeded into last week) survive the delete. Scoring falls back to them when the rows are gone (`checkInScore.ts:88`: "The base is the tobacco row when there is one, else the onboarding answer"). The review hook re-creates the onboarding focus (`useWeeklyReview.ts:106-118`).
- **Screenshots:** `PRIV03-8-reopen`, `PRIV03-8-smokefree`, `SCORE02-3-reopen`

## New findings

| ID | Finding | Where | Severity | Proposed owner |
|---|---|---|---|---|
| MF-15 | The onboarding first check-in (screen 8) is not stored as day 1's check-in. The person is asked the same questions again on Home | `firstScore.ts:47`, `:81`; `onboardingFlow.ts:176`; MT-ONB-01 step 15 | Medium (asks twice; T9) | Sulaman |
| MF-16 | Ticking a multi-select chip adds an icon that widens it and reflows later chips (check-in food; onboarding tobacco products) | Check-in Food card; tobacco product chips; MT-CHK-01 step 5 | Low (layout; a moving target under the thumb) | Halimat (design), Sulaman (code) |
| MF-17 | The first Done with every card answered shows "Changes saved." instead of "Check-in done. See you tomorrow." | `useCheckIn.ts:230`; `checkInAnswers.ts:204`; MT-CHK-01 step 7 | Low | Sulaman |
| MF-18 | **Home keeps yesterday's check-in after the day changes with the app in memory.** Sat and Sun mornings showed "Check-in, done. Change answers" while today's sheet said "0 of 5 answered". After a force-stop it said "Check-in, 5 questions". `checkInDay` comes from `dateKeys`, built once at load (`useCheckIn.ts:140`, `:154`, `:173`), so `doneAt` (`:223`) is yesterday's. `ReminderSync` also reads `checkIn.isDone`, so a reminder may be skipped or cancelled | `hooks/useCheckIn.ts`; `ReminderSync.tsx:47`; seen during MT-NOT-03 and MT-CHK-03. Shots `MF18-home-done-stale`, `MF18-home-after-restart` | **High**: the morning reminder opens to a Home that says done; people with the app in memory skip the check-in | Sulaman (Hirao to review) |
| MF-19 | The weekly review's focus result never shows progress in the phone-only build (`progressDays` is never counted on the phone) | `reviewSession.ts:154`; MT-WR-01 step 2 | Medium | Sulaman, Gunduz (field ownership) |
| MF-20 | "Delete my health information" leaves the onboarding answers. Smoke-free stays measured from the onboarding tobacco status, and the onboarding focus and the review card come back after a restart | `checkInScore.ts:88`; `useWeeklyReview.ts:106-118`; MT-PRIV-03 step 8, MT-SCORE-02 step 3 | **High** (privacy promise: "What's deleted" lists tobacco answers and main focus) | Hirao, Sulaman; Dr. Fatima to confirm the wording still holds |
| MF-21 | After "Delete my health information", Home and the area pages show deleted data (weight-based Body, Family) until the app restarts | MT-PRIV-03 step 6, MT-SCORE-02 step 2 | Medium | Sulaman |
| MF-22 | Home's scroll content goes under a transparent status bar and overlaps the clock ("Choose a focus" drawn over "8:22") | `HOME01-3-areas` | Low | Halimat, Sulaman |
| MF-23 | After "Delete my health information", Home kept old areas (3 of 11) and, after a restart, Smoke-free ("Quit plan") was counted again (1 of 11). Seen once on the 12 Dec re-check of #281 (262ac56, installed over earlier test data, no backend); a second delete gave 0 of 11 and stayed. Not from MF-18 (#281 doesn't touch the delete path), so likely on `main` with #280. Cause unknown: Sulaman ruled out the button used (Back vs Done) and a sync write-back (no backend in the APK); one narrow lead is the quit-plan anniversary `save` in `useQuitPlan.ts` re-inserting the row | #281 comment 7624178063; `mf18r-after-delete-home.png` | **High** (same privacy promise as MF-20) | Malik to reproduce on a clean install; Sulaman to fix with a test that reproduces it |

## Catalogue corrections

| ID | Case | Change |
|---|---|---|
| C-1 | MT-CHK-01 step 2 | With no sleep data, the sleep card is pre-filled from the usual times ("Did you sleep from about 11:30 PM to 7:00 AM?"; daily-check-in Card A). The expected text should say so |
| C-2 | MT-WR-01 step 2 | No Plus teaser on the **first** review (`reviewSession.ts:113`). "Check-ins on N days" appears only from 4 check-in days. Say both |
| C-3 | MT-HOME-03 step 1 | H1 asks for a **plain ring outline** with no number (score-display-rules.md:73), not "no ring" |
| C-4 | Several | Some named IDs are i18n keys, not testIDs. On screen the IDs are `home.today.checkInRow` (not `home.checkInDone`) and `lock.title` (not `appLock.title`). Name the testIDs where a step relies on them |

## Notes and observations (not counted as fails)

- **Tooling:**
  - uiautomator does not see React Native modal windows. The self-harm sheet was checked on screenshots.
  - Tapping a notification on the lock screen opened quick settings on this emulator. The reminder tap was done from the shade after unlocking.
  - Force-stop stood in for swipe-away.
- **MT-PRIV-08:**
  - With the force-stop 0.6 s after the PIN, nothing was deleted and the app reopened intact, which is acceptable.
  - With the force-stop at 1.5 s, the reopen landed on screen 1.
  - "Deleting your account…" never showed long enough to capture, so the kill falling during the delete is likely but not proven.
- **MT-HOME-02:**
  - Six areas could not be reached on day 1: there is no Health Connect data, and the debug seed isn't in release.
  - Six areas were reached with Persona B on onboarding day 5, after four check-ins (Mon-Thu, clock moved): number 66, "Building your baseline · day 5 of 7".
  - Day 8 (Sunday): "First comparison after your review on Sunday".
- **Wording and layout:**
  - The rhythm screen's app-lock question says "Face ID" on Android.
  - The rhythm primer still says "At most 1 gentle reminder…" (known RF-10, MT-ONB-17 is P1).
  - The Save screen keeps the MF-08 wording (MT-ONB-18, P1).
- **Morning on the quit day:** before 12:00 the check-in has only last-night and yesterday cards, so "Smoke-free today?" / "Vape-free today?" appears from 12:00. Halimat to confirm that is intended.
- **Progress tab:** it shows only its title (not in P0 scope).
- **MT-HOME-07 at 200% (360 x 800 dp):**
  - The date line is hidden by design (home-and-pillars.md:54).
  - The tab label is cut to "Progr…".
  - The gesture bar overlaps the tab labels.
- **Not done in this pass:**
  - AZ and JA runs, P1 cases, and the RF-44 crisis-flow record (`self-harm-run-record-template.md`).
  - The in-room build (MT-BE).
  - Real-phone-only checks.
