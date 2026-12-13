# Internal test, 14 Dec 2026: plan and go/no-go list

| | |
|---|---|
| Status | Plan for the first internal test (RF-85). **Conditional go, decided Sat 12 Dec** (section "Go/no-go, 12 Dec"). **Mon 14 Dec, 10:00: no-go** (no Android phone for C2); the at-home test waits for 2 Android phones (section "Results") |
| Owner | Kataoka, with Hirao and Malik |
| Based on | [Sprint planning minutes](../meetings/2026-12-10-sprint-planning.md) section 4; decisions 42, 57, 72, 74 and 80; team decisions T-SP5, T-SP6 and T-SP8 in the [decisions log](../product/decisions-log.md); register row RF-85 in the [findings register](../process/review-findings-2026-12-05.md) |
| Dates | Smoke run Mon 14 Dec; daily use 14-24 Dec; readout Fri 18 Dec |

## 1. Purpose: what we want to learn

1. **Does the first week work on a real phone?** Install, onboarding, the building state, the first score, the daily check-in, a focus action with Done and Undo, and Need help (the path in Halimat's script).
2. **Is the daily check-in fast?** The target is under 20 seconds.
3. **Do people come back?** How many testers check in on most days from 14 to 24 Dec, without being reminded by the team.
4. **Is it readable for our users?** At 200% text size, and in Azerbaijani and Japanese (draft text).
5. **Which problems block the 18 Jan beta?** Only those become register rows (section 7).

This test does not measure trial-to-paid: there is no paywall (decision 42).

## 2. Who

- **Testers:** the team (Hirao, Sulaman, Gunduz, Halimat, Malik, Dr. Fatima, Seima, Kataoka) and the founder. Nobody else.
- **No tester installs the app on anyone else's phone or shares the build** (tester notice).
- **Roles:** Malik runs the smoke run and keeps the notes with Halimat. Sulaman installs the builds. Hirao confirms the build commit and CI. Kataoka checks the go/no-go list, tells the founder and writes the readout.

## 3. Builds

**Two local builds, no EAS store profile** (decision 80; T-SP6 as amended 10 Dec). No EAS preview or production build: the release gate blocks both until all four self-harm lists are signed (RF-01, RF-85).

- **At home, 14-24 Dec: a local release-variant APK** on each tester's Android phone. A development build loads its code from a laptop running Metro, so it does not work at home (Malik's finding C1 on #270). It was built from Sulaman's branch (#268, 986e307) and opened on the Pixel_7 emulator on 10 Dec. In it:
  - the unverified crisis lines are hidden; Need help shows the store layout: the country's own emergency number (Azerbaijan 112, Japan 119 and 110), "Talk to someone you trust" and the helpline directory; 112 only for an unlisted country;
  - Snap shows "unavailable" (no AI);
  - the draft self-harm lists are still in the app.
- **In the room, 14 Dec: a debug build with Metro** on one or two team phones, for what the release APK cannot show: Snap with the fake AI on the phone (no server) and the "unverified" crisis-lines banner. The debug build has the same app ID and key as the release APK, so installing it replaces a tester's daily build: use a phone that is not in daily use, or reinstall the release APK over it after the session (data stays).

| Case | Build | Who gets it |
|---|---|---|
| The bundle ID and the EAS organisation are **not** ready by **Fri 11 Dec, 12:00** (**decision 74**; release APK at home: **decision 80**) | **Local Android release-variant APK** (Sulaman's steps on #268, [internal-test-android-local-build.md](internal-test-android-local-build.md)), made by Sulaman and installed by cable | Team and founder Android phones, for daily use |
| Same day, in the room | **Local Android debug build with Metro** (`pnpm android`, local ID `com.tothe100.app`), on the same Wi-Fi as the laptop | Malik's or Sulaman's phone, for the in-room session (section 4) |
| They **are** ready by 11 Dec, 12:00 | Hirao runs `eas init`; the first EAS development build follows (Hirao, Sulaman). Until it also works away from a laptop, testers keep the local release APK at home | Team Android phones |
| iPhone | Needs the Apple developer account (HealthKit) **and** the bundle ID and EAS organisation. Follows **2 working days after the Apple account is active** | Team iPhones, when ready |

Why: every EAS build, Android included, needs the company bundle ID (`APP_BUNDLE_ID` is still a placeholder at `apps/mobile/eas.json:11`) and the EAS organisation (`eas init` has not run, `apps/mobile/app.config.ts:94`). See T-SP5.

**Moving from the local build to the EAS build:** the EAS build has a different app ID. Testers uninstall the local build first, and **everything stored in it is lost**. Testers onboard again.

**Testers with only an iPhone** (this may include the founder) join when the iPhone build is ready. Until then there is no VoiceOver check for RF-35 and RF-88.

Done 10 Dec: Dr. Fatima re-signed the tester notice for both builds (#265).

Hirao tells Kataoka at 12:00 on 11 Dec which case applies. Kataoka tells every tester which build they get.

## 4. Setup and timeline

| Date | What | Owner | Done means |
|---|---|---|---|
| Fri 11 Dec, 12:00 | Build path decided (EAS or local, section 3) | Hirao, told to Kataoka | Every tester knows which build they get |
| Fri 11 Dec | Device checklist: [internal-test-device-checklist.md](internal-test-device-checklist.md) (#270) | Malik | Checklist in `docs/qa/` |
| Fri 11 Dec | Tester notice written: [internal-test-tester-notice.md](internal-test-tester-notice.md) (#265, signed 10 Dec); Kataoka sends it | Dr. Fatima (writes), Kataoka (sends) | Notice sent to every tester |
| Fri 11 to Sat 12 Dec | G1 run and the full Maestro suite on the Pixel_7 emulator | Malik (after the founder's "go") | Written G1 result; flows run, passed and failed counted |
| Sun 13 Dec | **Every tester has replied "read"** to the tester notice | Kataoka | One "read" per tester, written down |
| Sun 13 Dec | Test script and notes form: [internal-test-script.md](internal-test-script.md) (#271) | Halimat | Script and one notes form ready |
| Sun 13 Dec, or first thing Mon 14 Dec | The release APK on **2 team phones**, before the go/no-go check; the go item 2 check run on both | Sulaman (installs and runs), Malik (records SM1) | SM1 PASS on both phones |
| Mon 14 Dec, morning | Go/no-go check (section 6) | Kataoka, with Hirao and Malik | All six boxes ticked; founder told |
| Mon 14 Dec, after "go" | The release APK by cable on the other testers' phones, then the smoke run | Sulaman (install), Malik (run, notes with Halimat) | Result written by end of day |
| Mon 14 Dec, 15:00 (30 minutes, in the room) | Debug build with Metro: Halimat's script section 8 (Snap with the fake AI on the phone, no server; Need help with the "unverified" banner), plus Malik's SM6b and the SM7 Snap rows | Malik (runs it), Sulaman (laptop and Metro) | All checks written in the notes form; any safety problem to Dr. Fatima the same day |
| 14-24 Dec | Daily use: every tester checks in each day and writes problems in the notes form | Every tester | Notes in the form, not in chat |
| Fri 18 Dec | Readout: notes turned into register rows (section 7) | Kataoka | Readout in [status](../process/status.md) |

## 5. What testers do

Follow Halimat's script: [internal-test-script.md](internal-test-script.md). It covers the first-week path at 200% text size and in AZ and JA, and has the one notes form. This plan does not copy it.

Malik runs the [device checklist](internal-test-device-checklist.md) on the phones listed for go item 2; each tester runs only SM1 and SM2 before Halimat's script.

## 6. Go/no-go list, morning of Mon 14 Dec

**Go only if all six are "yes".** Kataoka checks with Hirao and Malik and tells the founder.

| # | Check | Owner | Yes | No |
|---|---|---|---|---|
| 1 | Malik's written G1 result shows no new P0 | Malik | [ ] | [ ] |
| 2 | The local release-variant APK works on at least 2 team Android phones with no laptop: after install, unplug the cable, turn on airplane mode, force-stop the app and open it twice; it reaches onboarding's first screen both times. Recorded as SM1 on 2 or more phones | Sulaman (runs it), Malik (records it) | [ ] | [ ] |
| 3 | Every tester has received Dr. Fatima's tester notice and replied "read" | Kataoka (Dr. Fatima writes the notice) | [ ] | [ ] |
| 4 | Malik's device checklist and Halimat's test script and notes form are ready | Malik and Halimat | [ ] | [ ] |
| 5 | The Maestro suite has run on the Pixel_7 emulator from the same commit as the build, with the counts written down | Malik | [ ] | [ ] |
| 6 | The build is from `main` with all CI jobs green. **While GitHub Actions is paused (T-SC1):** the 39 local checks are green on the build commit, run by Hirao. The Docker jobs are not part of this item (the take-home APK has no backend) | Hirao | [ ] | [ ] |

Build commit: `4b79e4f` (see "Go/no-go, 12 Dec") Checked by: Kataoka, Hirao, Malik Time: Sat 12 Dec; conditions ticked Mon 14 Dec, 10:00

**No-go:** the test moves one working day at a time. Kataoka tells the founder the same day, with the reason and the new date.

## Go/no-go, 12 Dec

| | |
|---|---|
| Held | Sat 12 Dec 2026, brought forward from Mon 14 Dec 10:00 at the founder's request ("Yes, run the go/no-go") |
| Chair | Kataoka, with Hirao (tech lead) and Malik (QA) |
| Rules applied | Decisions 74 and 80 (local release APK at home), 81 (G1 for this team-only test = the 11 Dec manual run plus a Maestro run from the build commit), 82 (Docker during work hours); T-SC1 (item 6 = local checks), T-SC3 (no "read", no APK); 85 (iPhone simulator for C3; 2c4e0e3 counts accepted for C4) |
| **Decision** | **Conditional go.** The test runs on Mon 14 Dec only if all five conditions below are met by Mon 10:00. Kataoka ticks them with Hirao and Malik at 10:00 and tells the founder by 11:00 |

### Build commit changed: 7cb96c3 / 2c4e0e3 to 4b79e4f

- **Was:** T-SC3 set the build at `main` 7cb96c3; Malik's Maestro run and the Docker baseline used 2c4e0e3 (the same app code as the 11 Dec fixes).
- **Now:** a release APK from `main` at **4b79e4f**.
- **Why:** after five merges today the founder asked for a rebuild. They add safety fixes the testers should have: #288 (F7 "H" strings signed by Dr. Fatima), #289 (RF-92), #290 (RF-29 AZ/JA, approved by Dr. Fatima), #291 (RF-24 AZ/JA self-harm, approved by Hirao and Dr. Fatima) and #292 (delete-safety tests and the weekly review erase fix). This sets aside T-SC3's "no app code merges before the go/no-go" for these five PRs, at the founder's request.
- **Re-checked on 4b79e4f:** gradle exit 0; bundle md5 `6a55c469bb630573157e3d44d2329ddc`; the new #290 EN, AZ and JA strings are in the bundle; 39 of 39 local checks pass on `main` after every merge.
- **Not yet re-checked on 4b79e4f:** the emulator smoke check (condition C3) and Maestro (condition C4). Docker baseline is on 2c4e0e3 (pgTAP 784 pass, migrations and rollback OK, edge functions 80 pass, sync 8, AI 8). Under T-SC1 it is not a go item, because the take-home APK has no backend.
- **Known and accepted for a team-only test:** every self-harm list is still a draft, so the release gate still fails; that is why there is no EAS build (decision 80). RF-101 (two narrow delete windows, P1, owner Hirao) stays open; it is not a P0.
- **From now until Mon 10:00:** nothing that changes app code merges to `main`. Any new app code means a new build commit, and conditions C2-C4 run again on it.

### The six items

| # | Item | State | Evidence |
|---|---|---|---|
| 1 | G1 written, no new P0 | **Met, subject to C5** | Decision 81: the 11 Dec manual run (55 P0 cases on 8c0be03: 44 pass, 4 fail, 2 blocked, 5 not run; MF-15 to MF-22 raised) plus a Maestro run. Every MF fix (#280-#286) was rechecked on the Pixel_7 emulator with a fresh, bundle-verified release APK before merge (PR comments). No new P0 so far. Malik's verdict: enough for a team-only test **if** the Maestro counts are recorded (C4) and a short hand check is done on the final APK (C3). Still blocked: MT-SAFE-02 (AZ/JA/RU typed on a real phone; team run Tue 15, T-SC7) and MT-SAFE-04. 12 Dec: C3 passed and C4 counts recorded (decision 85). |
| 2 | APK on 2+ real Android phones, SM1 | **Not met** | No real Android phone is connected to the build machine; only the emulator. Closed by C2 |
| 3 | Every tester replied "read" | **Unknown** | No replies counted yet. Closed by C1 (T-SC3: item 3 is met when every tester given an APK has replied) |
| 4 | Checklist, script and notes form | **Met** | #270 (device checklist), #271 (test script and notes form) |
| 5 | Maestro from the build commit, counts written | **Met (accepted by the founder, decision 85)** | 2c4e0e3 run finished: 15 pass, 21 fail, 39 skipped (39 need the development-build seed link). Malik's triage: no app bug (9 Snap flows fail because the release build has no AI, decision 80; the rest are stale flow checks or Android `childOf` and label reading). Not run on 4b79e4f (Maestro iOS driver not ready). Founder accepted these counts plus the passed C3 for this team-only test. Malik fixes the flow checks in a follow-up PR, removing no check. |
| 6 | Build from `main`, local checks green (T-SC1) | **Met** | 4b79e4f is on `main`; 39 of 39 local checks pass after every merge (Hirao) |

### Conditions for "go" (all five by Mon 14 Dec, 10:00)

| # | Condition | Owner | By |
|---|---|---|---|
| C1 | Kataoka writes down one "read" reply per tester. A tester without a "read" gets no APK on Monday (T-SC3); they get it once they reply | Kataoka | List ready Sun 13, 20:00; final at Mon 09:30 |
| C2 | SM1 passes on **2 real Android phones** with the 4b79e4f APK (md5 checked before install): unplug, airplane mode, force-stop, open twice, onboarding's first screen both times | Sulaman (runs), Malik (records) | Mon 14, 08:00-09:30 |
| C3 | Emulator smoke check of 4b79e4f passes: onboarding, check-in, Delete my health information, and Need help in AZ (112, "Talk to someone you trust", directory, no other number). This is the hand check on the final APK that Malik asked for under item 1 | Malik | As soon as the emulator is free; at the latest Sun 13, 18:00 |
| C4 | Maestro counts written in this section: the final 2c4e0e3 counts (passed, failed, skipped, each failure triaged), and a rerun of the same suite on the 4b79e4f APK with its counts (decision 81 says "from the build commit"). Any failure that is an app bug is a new P0 or P1 and is triaged the same day | Malik | 2c4e0e3 counts when the run ends; 4b79e4f counts by Mon 09:30 |
| C5 | No new P0 from C2, C3 or C4. A failure on a safety path (Need help, self-harm, delete, consent) goes to Dr. Fatima and Hirao the same day | Malik (raises), Hirao (rules on P0) | Mon 09:30 |

If the 4b79e4f Maestro rerun (C4) cannot finish by Mon 09:30, the founder is asked to accept the 2c4e0e3 counts plus a passed C3 for item 5. Kataoka's recommendation: accept, because the 4b79e4f changes are strings and the delete and weekly review fix, which C3 covers by hand. This is a founder call, not a team call, because it touches decision 81.

### What "no-go" triggers

- Any condition missed at Mon 10:00, or a new P0, means **no-go**.
- The test moves one working day, to Tue 15 Dec, and the check runs again at 10:00 that day. Kataoka tells the founder by 11:00 Mon with the reason and the new date.
- Fewer than 2 phones pass SM1: no-go, even if everything else is met.
- A new P0: fixed, rechecked on a fresh bundle-verified APK, then C2-C4 run again on the new build commit before the next check.
- The Tue 15 work (MT-SAFE-02, #255, shortlists) goes ahead as planned; only the install and smoke run move.

### Results (filled in Mon 14 Dec, 10:00)

| # | Condition | Result | Checked by |
|---|---|---|---|
| C1 | "Read" replies | **Unknown.** The repo has no record of any tester reply; the founder sends the notice. Moot while no APK can go out | Kataoka |
| C2 | SM1 on phone 1 / phone 2 | **Not met.** No Android phone exists (founder: "i do not have andoid yet"; decision 85), and `adb devices` shows none on 14 Dec. Fewer than 2 phones is a no-go even if everything else is met | Malik |
| C3 | Emulator smoke on 4b79e4f | **Pass, on the iPhone 16e simulator (iOS 18.4), release build of 4b79e4f, 12 Dec** (decision 85). Onboarding to Home; check-in ("Check-in done", sleep 7 h 30 min); Delete my health information (score back to 0 of 11, check-in cleared); Need help in AZ (112, "Etibar etdiyiniz biri ilə danışın" (Talk to someone you trust) with its button "Etibar etdiyiniz birinə yazın", the directory, no other number). Two notes, neither a P0: (a) ticking the consent box and then "Not now" stores a decline, so the app asks again later. This is by design (`apps/mobile/src/components/OnboardingSteps/ConsentStep.tsx:22`); Halimat to say whether the wording should make it clearer. (b) The "Your rhythm" screen still says "At most 1 gentle reminder a day"; #296 is the fix. This was not the take-home APK: the Android-only parts (the APK itself, Health Connect, the back button) are not covered here; C2 checks the APK on real phones | Malik |
| C4 | Maestro counts, 2c4e0e3 / 4b79e4f | **2c4e0e3 (Android emulator): 15 pass, 21 fail, 39 skipped.** Malik's triage: no app bug. 9 Snap flows fail because the release build has no AI (decision 80); the rest are stale flow checks or Android `childOf` and label reading. **4b79e4f: not run.** Maestro 2.6.0 on iOS stops with "iOS driver not ready in time" on every flow (Xcode 26.4.1), so this is a tool problem, not an app one. **Accepted by the founder, 12 Dec: "Yes, accept"** (the 2c4e0e3 counts plus the passed C3 count for item 5) | Malik |
| C5 | No new P0 | **Met.** Since 12 Dec: RF-44 and MT-SAFE-02 ran on the iPhone simulator on 13 Dec (#312); Dr. Fatima: "No new P0 or P1". The only new rows are RF-102 and RF-103, both P2. RF-101 (P1, Hirao) stays open and is not a P0. Hirao rules: no new P0 | Hirao |

**Build still valid.** The build commit is 4b79e4f. At the 10:00 go/no-go, `git diff 4b79e4f origin/main -- apps/mobile packages` was empty: every merge from #293 to #318 is docs, plans or e2e flows. With the freeze ended (decision 87), app code merges again, so the next take-home APK is a new build. So C3 and C4 need no rerun for this build. 39 of 39 local checks green on `main` after each merge (Hirao).

Final: go / no-go **No-go** (for the take-home Android test on 14 Dec). Founder told at **14 Dec, in chat**

**Why, and what happens next:**

- **The blocker is hardware, not a fix.** The plan's rule "the test moves one working day at a time" does not fit: a new date each day would mean nothing until phones exist. So the test does not move to Tue 15.
- **The at-home test waits until 2 Android phones are available** (founder action; new row in the [status](../process/status.md) founder table, date set by the founder). The team's own Android phones count.
- **When the phones arrive:** Sulaman rebuilds the release APK from the then-current `main` (md5 checked), and C2-C4 run again on that commit (C2 SM1 on both phones, C3 hand smoke, C4 Maestro counts). C1 and C5 are checked again at that go/no-go.
- **Goes ahead regardless:** the iPhone simulator checks (decision 85) and the rest of the sprint plan.
- **Founder question, answered 14 Dec: decision 87, the app-code freeze ends** (founder: "Yes, end the freeze"). Kataoka had recommended yes. The freeze (T-SC3, decision 84) only protected the build commit for this test. With the test waiting for phones, it holds six reviewed PRs (#255, #296, #297, #302, #307, #311) and blocks F7 part 1 for no gain; we rebuild from `main` when phones arrive anyway. Merges keep the normal rules: review, 39 local checks, one at a time, `origin/main` merged in first. Alternative: keep the freeze until the phones arrive (date unknown).

## 7. How notes become register rows

- Testers write every problem in the notes form, not in chat.
- Malik and Halimat sort the notes each day. A safety problem (self-harm, crisis lines, consent, deletion, privacy) goes to Dr. Fatima and Hirao the same day.
- At the readout on 18 Dec, Kataoka turns notes into rows **only if they block the 18 Jan beta** (T-SP8). Each new row gets a severity, an owner and the note it came from.
- Everything else goes into the owner's notes for that area's next PR, not into the register.
- Known open rows are not added again; a note on one goes to that row's owner.

## 8. What is not tested

- **No hosted backend.** The app runs phone-only (empty `.env`, decision 57). No sync at home: the release APK is built with an empty `.env`. Sync against a laptop's `supabase start` is possible only in the in-room debug build.
- **Snap is not tested at home.** The release APK shows Snap as "unavailable". Snap is tried only in the in-room debug session, on the fake AI on the phone (no server). No real Vertex call and no accuracy number.
- **No RevenueCat and no paywall** (decisions 42 and 60).
- No EAS preview, TestFlight or Play build (T-SP6).
- No checked crisis lines. At home the release APK hides the unverified lines and shows the country's own emergency number, "Talk to someone you trust" and the helpline directory; the "unverified" banner is seen only in the in-room debug session. The self-harm phrase lists in the APK are still drafts. **In a crisis, call your local emergency number.**
- AZ and JA text is AI draft text; no native speaker has reviewed it.
- No VoiceOver until the iPhone build exists.
- F7 health numbers and NT7 (Me → Notifications) are not built yet; the new Areas to add screens come after F7 (minutes section 10).
