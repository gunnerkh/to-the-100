# Device run plan: the next quiet window (A2, A3, A4, A5, health off)

| | |
|---|---|
| Owner | Malik (QA), 1 Dec 2026; updated after #112 and #113 (A5 fixed, F15 screens and server parts on main) |
| Covers | **A2** plurals on Hermes (fixed in #96), **A3** AI consent without the health-data consent (likely fixed in #89), **A4** health off reaches Home at once (fixed in #97), **A5** no Sleep or Steps rows with health off (fixed in #112), Dr. Fatima's health-off checks ([version-scheme-and-lawyer-pack, section 4](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-mehprivacyhealthoffbody)), then the rest of the suite and the leftovers of the 1 Dec run ([e2e-run-2026-12-01.md, "Still to run"](e2e-run-2026-12-01.md#still-to-run)) |
| Based on | [e2e.md section 7, quiet-machine checklist](e2e.md#before-a-device-run-quiet-machine-checklist) |
| Not in this run | F8 flows (`area-*`, `scoreinfo-screen`; still `pending`, the screens aren't built). The F15 delete flows unless Sulaman's wiring PR is merged before the window: then add [F15 test plan section 8](f15-test-plan.md#8-from-pending-to-running-when-sulamans-wiring-pr-lands) after section 4 |
| Decision 51 | Turning health off **keeps** the saved data. "Delete my health information" is on main since #112, but until the wiring lands its delete is a stub that always ends in "wasn't deleted" (nothing changes). So in this run "data kept" is the expected result. Don't tap Delete during the health-off checks (3.4): it would add nothing and could confuse check 6 |

**Estimated length:** founder preparation about 30 minutes, then about **1 h 45 min for the required part** (build and setup, A2, A3, A4, health-off checks) and about **1 h 15 min more** for the rest of the Android suite: about **3 hours** for Android. The optional iOS part adds about 45-60 minutes. Ordered so the required results are in even if the window ends early.

## 1. What the founder does first (about 30 minutes)

1. **Pick the window** and tell the team: no other agent builds, tests or runs Metro during it. Close other Claude Code sessions that do (please don't let me stop someone else's process).
2. **Restart Docker Desktop**, then reclaim its disk, then quit it for the run:
   - Docker Desktop → Quit, then open it again and wait until it says it is running. This lets its virtual machine give back memory, and lets its disk image shrink after the clean-up below. Its data folder (`~/Library/Containers/com.docker.docker`) uses about 61 GB today.
   - In Terminal: `docker system df` shows what is reclaimable. Safe: `docker builder prune -f` (build cache) and `docker image prune -f` (untagged images). Your call, with Gunduz: `docker image prune -a` also removes the Supabase images (about 2-3 GB, downloaded again on the next `supabase start`). **Don't** prune volumes: they hold the local database.
   - Then `supabase stop` (if it runs) and quit Docker Desktop. This run needs no backend: the development build uses the fake AI client and no server.
3. **Free disk to more than 20 GB** (about 16 GB free now, 97% full; check with `df -h /System/Volumes/Data`, the "Avail" column). The build and the run use about 4-6 GB, and the run stops if free space drops under 10 GB. In this order, stop when over 20 GB (25 GB if you want the optional iOS part):
   1. Docker (step 2): likely the biggest gain.
   2. Unavailable simulators: `xcrun simctl delete unavailable` (simulator devices use 9.5 GB today).
   3. Old Maestro output of this repo: `apps/e2e/output/` folders not linked from a run record.
   4. Your call: Xcode's build cache `~/Library/Developer/Xcode/DerivedData` (10 GB; the next iOS build takes longer), and the Pixel 7 emulator's saved snapshots `~/.android/avd/Pixel_7.avd/snapshots` (part of its 6.5 GB; the run starts it with `-no-snapshot-load` anyway).
4. **Close** Android Studio windows, Xcode (for the Android part), Slack, Zoom and browsers with many tabs. Check memory: `memory_pressure | tail -1` should show 30% or more free.
5. **Devices:**
   - **Android (required): the `Pixel_7` emulator** (Android 17, API 37, Google Play image, arm64, 16 KB pages), the one used on 1 Dec. Nothing else runs: `adb devices` lists nothing before it starts.
   - **iOS (optional, end of the window): the iPhone 17 simulator, iOS 26.4.1**, from your own Terminal window (the agent session can't start the iOS driver, finding E1; [ios-maestro-from-terminal.md](ios-maestro-from-terminal.md)). Only if there are more than 20 GB free after the Android part.
6. Tell me "go". I check the targets again (`df -h`, `memory_pressure`, `adb devices`, `pgrep -fl "gradle|xcodebuild|expo run"`) and start.

## 2. Build and setup (about 20 minutes)

From a fresh worktree of `main` (it has the A5 fix and its checks, #112, and the K6 subflow fix), in `apps/mobile`:

| Step | Command | Expected |
|---|---|---|
| 1 | `export LANG=en_US.UTF-8 JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`; `pnpm install` | Node 22.18 or later |
| 2 | `npx expo prebuild --platform android && (cd android && ./gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a)` | Debug APK; 4-15 min (the build folder was cleaned) |
| 3 | `~/Library/Android/sdk/emulator/emulator -avd Pixel_7 -no-snapshot-load -no-audio &`, then `adb devices` until `emulator-5554 device` | One emulator |
| 4 | `adb uninstall com.tothe100.app; adb install android/app/build/outputs/apk/debug/app-debug.apk` | Clean install |
| 5 | In its own window: `EXPO_PUBLIC_E2E_SEED=1 npx expo start --dev-client --port 8081`; then `adb reverse tcp:8081 tcp:8081` | Metro with the seed flag, **no** `EXPO_PUBLIC_SUPABASE_URL` (fake AI client and the snap-fake link stay on) |
| 6 | From the repo root: `export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000`; `r() { pnpm e2e --platform android --device emulator-5554 --dev-server http://localhost:8081 "$@"; }` | Shortcut for the runs below: `r --flow <name>` (a function, because zsh doesn't split a variable into words) |
| 7 | `r --flow smoke-launch` | PASS: a fresh install opens onboarding (A1 stays fixed) |

## 3. Required part

### 3.1 A2, plurals on Hermes (about 20 minutes)

Fixed in #96 (`@formatjs` plural polyfills loaded before `createI18n`). On 1 Dec every plural showed its raw ICU text on Android.

| Flow (`r --flow …`) | Expected |
|---|---|
| `home-building` | PASS. Card label "To-the-100 score not shown yet. 2 of 11 areas measured. Add 4 more areas to see your score."; status "Building your score · add 4 more areas" |
| `home-check-in-done` | PASS. "Check-in · 3 questions" (any count) before Done |
| `language-az`, `language-ja` | PASS (tab titles) |
| `home-large-text` | PASS; in the AZ screenshots the building line is formatted ("… 4 … sahə …"), no `{` |
| `weeklyreview-questions`, `weeklyreview-other-days` | Step lines and day counts formatted (these are also two of the four `reviewDay` flows the 1 Dec run never finished) |
| `snap-voice-drinks` | "about 2.6" and "about 4" drinks, formatted |

Manual (2 minutes): with the app in Japanese (`adb shell cmd locale set-app-locales com.tothe100.app --locales ja-JP`, restart the app), Home's building line and the check-in count show Japanese counters, no `{…, plural, …}`. Then reset: `adb shell cmd locale set-app-locales com.tothe100.app --locales ""`.

**Fails if:** any screen or screenshot shows `{`, `plural,` or `#` from a message. Record the screen and the language.

### 3.2 A3, AI consent without the health-data consent (about 30 minutes)

Since #89 the AI reading row opens the health-data consent first when health is off.

| Flow | Expected |
|---|---|
| `snap-ai-consent` | PASS. Health-data screen before the AI screen; unticked "Agree" says "Tick the box to continue."; ✕ stores nothing; Me shows AI reading Off and the row turns it On after both consents; turning health off turns AI off; health back on leaves AI Off |
| `snap-photo-gallery`, `snap-voice-confirm-edits`, `snap-voice-not-understood`, `snap-discard`, `snap-free-limit`, `snap-large-text` | PASS. Their setup (`ai-consent-agree.yaml`) gives the health-data consent, then AI reading |
| `snap-offline` | PASS (Android only; airplane mode off again afterwards: check the emulator's status bar) |
| `snap-fake-scenarios`, `snap-fair-use`, `snap-paid-ceiling-24h`, `snap-upgrade-same-day` | PASS. First device run of the snap-fake link |

Manual repro of the 1 Dec steps (3 minutes): fresh install (`adb shell pm clear com.tothe100.app`); onboarding with "Not now" on Your data and every question skipped; Me → Privacy and data → AI reading. **Expected:** the health-data consent screen first; tick, "Agree" → the AI consent screen → "Agree and continue" → both rows On. **Never** "Your choice wasn't saved. Please try again."

### 3.3 A4 and A5, health off reaches Home at once, without Sleep or Steps (about 5 minutes)

| Flow | Expected |
|---|---|
| `health-off-promise` | **PASS, completely.** After "Turn off", Home shows "To-the-100 score is off. Turn it on" at once, no review card, no focus card, no Your areas (A4, #97), and Today keeps the check-in row without the Sleep and Steps rows (A5, #112). A failure before the Today checks means A4 is back; at the Today checks, A5 is back: record the step and the screenshot |
| `home-consent-off` | **PASS up to its last block**, including the Sleep and Steps checks (A5). The last block still expects the old "not built yet" stub behind "Turn it on"; since #112 (decision 55) the card opens the health-data consent, so the flow fails there at `home.notBuilt` (**Flow**, not App: [F15 test plan F9](f15-test-plan.md#1-findings-please-read-first)). If the flow fix lands before the window, expect a full PASS |
| `home-building`, `home-check-in-done` (also in 3.1) | Unchanged by the A5 fix: with health **on**, the Sleep and Steps rows are still there |

**A5** (found from the code on 1 Dec, [f8-test-plan.md Q4](f8-test-plan.md#1-findings-before-the-build-please-read-first)) is fixed in #112: `useHomeView` gives Today no Sleep or Steps row without the health consent, and the Jest case in `apps/mobile/src/healthOffPromise.test.tsx` is a plain `it` that passes. This run is its device confirmation.

### 3.4 Dr. Fatima's health-off checks (about 25 minutes)

Her list from [section 4 of her ruling](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#4-the-health-off-dialog-mehprivacyhealthoffbody). Setup for 1, 5 and 6: `r --flow onboarding-happy-path` (consent given and Health Connect **allowed**), which ends on Home with this user. Then by hand on the emulator, noting the clock time at each step.

| # | Check | Steps | Expected | Also covered by |
|---|---|---|---|---|
| 1 | No new Health reads | a) Positive control: open the check-in and close it, go to Home, wait 1 minute. Settings → Security and privacy → Privacy → Health Connect (or search Settings for "Health Connect") → **Recent access**: To-the-100 listed at this time (if it is not, Recent access can't prove anything: note it and use step 1d). b) Me → Privacy and data → Health information for your score → read the dialog → Turn off; note time T. c) Wait 2 minutes; open Home, open and close the check-in, send the app to the background and back, then force-stop and reopen it. Check Recent access again. d) If Recent access showed nothing in (a): `adb logcat -d \| grep -i "healthconnect" \| grep -i tothe100` after T | No To-the-100 access after T | Jest (`useCheckIn` reads Health only with consent, #97) |
| 2 | Steps and Sleep rows hidden | After (b), Home → Today | Check-in row and Snap or say only; **no Sleep or Steps row** (A5 fixed in #112; a row here reopens A5) | `health-off-promise`, `home-consent-off` |
| 3 | Score hidden for buddies | — | **Not testable**: buddies (F10) aren't built. Record "N/A, no buddy feature"; recheck when F10 lands | — |
| 4 | No sync of health tables | — | **Not testable in this build**: no backend is configured (no hosted project, decision 30). Record "N/A". Ask Gunduz to cover it in the local sync integration test (`pnpm --filter @tothe100/mobile test:sync-integration`): after a health withdrawal, a push sends no health-table rows | — |
| 5 | AI reading set to off | Before (b): Me → AI reading → agree (On). After (b): the AI row | The dialog showed the extra line "AI reading of photos and voice will turn off too."; the row shows Off | `health-off-promise`, Jest (consents rows) |
| 6 | Saved data still on the phone, unchanged (decision 51) | Before (b): screenshot Home (score card line, check-in row) and the check-in's answers for today. After (b): open the check-in from Today: today's answers are still there. Then (step 7) turn health back on and compare Home with the first screenshot | Answers unchanged; after turning back on, the same score card line as before. The dialog's body says what you saved stays and offers no deletion (decision 51; deletion comes with F15) | Jest (decision 51 case), `health-off-promise` screenshots 01 and 05 |
| 7 | Turning back on shows the consent text, AI stays off | Me → Health information → the consent screen opens (with its text and checkbox) → tick → Agree | Health row On, AI row **Off**; Home has the score card again without a restart; the next "Take a photo" asks for AI reading only | `health-off-promise` |

**The dialog text:** record exactly what it says. On main today (`me.privacy.healthOff.body`): "Your score, area levels and weekly review will turn off. What you've already saved stays. You can turn this back on in Me." Both delete rows are on main since #112, so the next copy is `bodyWithDelete` (other-screens, gate G1): "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from Health Connect. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me." If it has landed before the window, expect it (`health-off-promise` must be updated in the same PR); if not, note "old text, `bodyWithDelete` pending" (not a run failure here, but a release gate: [F15 test plan F6](f15-test-plan.md#1-findings-please-read-first)).

Screenshots: `apps/e2e/output/manual-health-off/` (dialog, Home after Turn off, Recent access, Home after turning back on).

## 4. The rest of the Android suite (about 1 h 15 min)

1. Every default flow not run above, one call: `r` (it reruns the ones above too; skip that by running the remaining names one by one if the window is short: `onboarding-*`, `home-score-number`, `needhelp-*`, `weeklyreview-focus-picker`, `-home-card`, `-starts-tomorrow`). Expected: F3-F5 flow fixes confirmed; classify `needhelp-azerbaijan` (run `maestro hierarchy` on the Need help screen in Azerbaijani if it fails again), `snap-free-limit` and `snap-large-text`.
2. Pending check-in and consent flows, by name (not `--include-pending`, which would also start the F8 flows): `r --include-pending --flow checkin-` and `r --include-pending --flow onboarding-consent-declined`. Expected: they show how far the check-in matches its proposed IDs; failures there are flow work for me, not app bugs, unless the screen is wrong.
3. During the run: `df -h` every 20 minutes; stop if under 10 GB.

## 5. Optional: iOS (about 45-60 minutes, founder's Terminal)

Only with more than 20 GB free after the Android part. Shut the emulator down (`adb emu kill`) and stop Metro first. Follow [ios-maestro-from-terminal.md](ios-maestro-from-terminal.md) with Metro on port 8082, on the iPhone 17 simulator (iOS 26.4.1). Flows: `smoke-launch`, `home-building`, `home-check-in-done` (A2 on iOS Hermes), `snap-ai-consent` (A3), `health-off-promise` (A4, A5: expected to pass completely). Same expected results as above.

## 6. After the run

- Shut the emulator down, stop Metro, check that Docker can be started again if Gunduz needs it.
- Restore `apps/mobile/tsconfig.json` and `apps/mobile/expo-env.d.ts` if Metro changed them (it did on 30 Nov and 1 Dec).
- Write the dated record `docs/qa/e2e-run-<date>.md` with the per-flow table (PASS, FAIL with App, Flow or Env), the health-off table above with times, and the A2/A3/A4/A5 verdicts; add the summary to e2e.md section 7 and `docs/process/status.md`.

| Bug | Expected verdict in this run | If not |
|---|---|---|
| A2 | Closed on Android (and iOS if run) | Reopen for Sulaman with the screen and language |
| A3 | Closed | Reopen with the step that fails |
| A4 | Closed | Reopen; `health-off-promise` step and screenshot |
| A5 | Closed (fixed in #112; Jest passes). `health-off-promise` passes, `home-consent-off` passes its Sleep and Steps checks, check 2 passes. Re-run list: [F15 test plan 7](f15-test-plan.md#7-a5-fixed-in-112-the-device-re-run) | Reopen for Sulaman with the flow step, screenshot and whether health was on or off |
