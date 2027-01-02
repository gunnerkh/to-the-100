# Full run on the iPhone simulator, January 2027: plan

| | |
|---|---|
| Owner | Malik (QA), 2 Jan 2027. Updated the same day, after #656 and #659 |
| Starts | **Can start:** #652, #653, #654 and #655 are merged (2 Jan). From the newest `main` |
| Last full run | 26 December 2026 |
| Simulator | **"Hale run 5" only**: `6AB2C9DF-80C6-429F-96AB-11493F53B4DF`, iPhone 17 size, iOS 26.4. Never the founder's "iPhone 17" (`197D3B4D-CAA7-490D-9E34-F18AEBB1584A`). Give the ID in every command, never `booted` |
| Cases | [Manual test cases](manual-test-cases.md) (MT-…); how the walk-throughs work: [e2e.md](e2e.md) |
| Backend | Parts 0 to 10 need none. **Part 11 needs Docker, and that needs the founder's yes** |

**Length:** about 30 minutes to set up, about 6 hours of walk-throughs that run by themselves, about 6 hours of checks that need eyes, and about 1 hour for part 11. The walk-through time is an estimate from two timed ones (3 and 4 minutes) and the number of steps; some run twice, because names overlap. The time for eyes is a rough guess. Each row below can run alone, so the run can stop and go on at any row.

## 1. What changed since 26 December, and what checks it

| Change | Walk-throughs | Manual cases |
|---|---|---|
| Typed numbers (RF-175), the field stays in view (RF-176) | None for these rules | MT-WR-10, MT-GEN-04 |
| Save refused without the health agreement (RF-250) | None | MT-QP-07, 08, MT-ME-02 step 5, MT-ME-03 step 4; the rest MT-BE-21 |
| No reading after "Turn off" (RF-241, #654) | None | **New: MT-ME-33** |
| Turn off and delete health information, new texts (#648) | `health-off-promise`, `privacy-delete-health-off`, `privacy-health-off-dialog`: changed, not run since | MT-PRIV-03 to 06 |
| "Fill in other days" (RF-260, RF-203) | `weeklyreview-other-days` | MT-WR-04, **new: MT-WR-14** |
| Next week's focus on the area page (RF-262) | `weeklyreview-starts-tomorrow` (Home only) | **New: MT-WR-15** |
| Last day of a focus (RF-294), and the focus starts again once after a skipped review (RF-295, #656) | None | **New: MT-FOC-06**; MT-WR-07 step 4 |
| Yesterday's logged drinks in the morning (RF-212, #669, **not merged yet**) | None | MT-CHK-09 steps 4 to 8, in-room build |
| Drinks logged before the alcohol answer (RF-214, **not merged yet**) | None | MT-AREA-11 steps 3 to 6, in-room build |
| Days without an Alcohol answer in "Fill in other days" (RF-310, **not merged yet**) | None | MT-WR-14 steps 8 to 10 |
| "Done" with only the weekly card or an Extra answered (RF-332, **not merged yet**) | None | No case yet. By hand: tick one Extra, nothing else, then "Done": the check-in closes, Home says "Changes saved." and keeps "Start check-in". The same with only the weekly card (MT-WR-07 step 2) |
| No word breaks in three Azerbaijani setup titles at 200% and on the Japanese Home buttons (RF-333, **not merged yet**) | `onboarding-large-text` and `language-ja`: look at the screenshots | None: part 10 |
| Weight and waist on Body (RF-296) | None | **New: MT-AREA-20** |
| "Change answer" and the 13 months (RF-285) | `area-smoke-free` opens the page only | **New: MT-AREA-21** |
| Past day corrected after the app closes (RF-243) | None | **New: MT-SCORE-03**; the proof is the unit test |
| Export note (RF-224) | `export-share` opens the sheet only | **New: MT-PRIV-12** |
| Readings, blood sugar out, calendar | `area-readings` | MT-AREA-13, 14 |
| Blood pressure from the health app (switched off) | None | MT-AREA-17 to 19, by seed link |
| Food 14 days, wheelchair question | None | MT-AREA-15, 16 |
| Alcohol questions | `profile-alcohol-questions`, `profile-alcohol-links`, `onboarding-alcohol-questions` | MT-ME-31, MT-ONB-23 |
| Profile, units, tobacco, weights, help and contact | `profile-…` (6), `help-and-contact` | MT-ME-23 to 29, 32 |
| Connected data | `connected-data` | MT-ME-30 |
| Saved data doesn't open (RF-253) | None | MT-GEN-05: Sulaman or Hirao must prepare the app |
| Sync between phones (RF-230, RF-220, RF-274) | None | MT-BE cases and the two-phone plans; two phones needed |

Without a manual case, by unit test only: a wrong phone clock (RF-280), a page left open at 04:00 (RF-292), the read error inside an area (RF-216).

## 2. To do before the run

1. **Done: `weeklyreview-other-days.yaml` follows RF-203,** on `main` since #659. It passed on "Hale run 5" on 2 Jan, on a joined test copy with later changes, not on `main` itself.
2. **Update the two forced-state patches** ([forced-states.md](forced-states.md)). Done, on `main` since #659. Both apply to `main` at a65081ea and at 7845f5ff (2 Jan). Check again with `git apply --check` on the commit of the run; if one fails, MT-PRIV-10, MT-PRIV-11 and the other forced failures are **Blocked**.
3. The Mac is free: no other build, test run or dev server, port 8081 free, more than 20 GB of disk free.
4. A worktree of `main` that **nobody edits** during the run. A changed file makes a bar appear in the app, and it swallows taps.

## 3. Build and setup (about 30 minutes, no Docker)

| Step | Where | Command | Expected |
|---|---|---|---|
| 1 | Anywhere | `xcrun simctl list devices \| grep 6AB2C9DF` | One line: "Hale run 5" |
| 2 | Repo root | `export LANG=en_US.UTF-8`, `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`, `pnpm install` | No errors. No `apps/mobile/.env` |
| 3 | Anywhere | `xcrun simctl boot 6AB2C9DF-80C6-429F-96AB-11493F53B4DF` | Booted |
| 4 | `apps/mobile` | `pnpm ios --device 6AB2C9DF-80C6-429F-96AB-11493F53B4DF` | Development build installed, 10 minutes or more. Then stop its dev server |
| 5 | `apps/mobile`, own window | `EXPO_PUBLIC_E2E_SEED=1 pnpm start` | Dev server on 8081 with the seed links |
| 6 | Repo root | `export E2E_REQUIRE_MAESTRO=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000`, then `r() { pnpm e2e --platform ios --device 6AB2C9DF-80C6-429F-96AB-11493F53B4DF --dev-server http://localhost:8081 "$@"; }` | Short command for the rows below |
| 7 | Repo root | `r --flow smoke-launch` | Pass. If not, stop here |

`--flow` takes a part of a name and runs everything that matches.

**Moving the date:** `xcrun simctl openurl 6AB2C9DF-80C6-429F-96AB-11493F53B4DF 'tothe100://debug/seed-quit-plan?today=YYYY-MM-DD'` moves only the app's date and keeps the data and the time of day. So cases about later days don't need the Mac's clock. It can't show what happens at 04:00 itself. A fresh install sets the date back.

**Time of day:** between 04:00 and 12:00 the check-in asks about yesterday. Run part 4 after 12:00, and `area-building` once more between 04:00 and 12:00.

## 4. The run, in this order

"By itself": the row runs without anyone looking; only failures and screenshots are checked afterwards. "Eyes": someone taps and reads. Minutes are estimates.

| Part | By itself (`r --flow …`) | Min | Eyes | Min |
|---|---|---|---|---|
| **1. Saving and deleting** | `onboarding-resume` (6), `checkin-edit-after-done` (5), `privacy-` (20, seven walk-throughs), `lock-deletes-ask-auth` (4) | 35 | MT-CHK-11 steps 1 to 3, MT-SCORE-03, MT-PRIV-03 to 08 (what the walk-throughs leave out), MT-INS-03 | 50 |
| **2. RF-175 and RF-176** | None | 0 | MT-WR-10 steps 1 and 9 to 14; MT-GEN-04 steps 1 to 6, 9 to 12 and 14 to 16. On-screen keyboard on | 45 |
| **3. Health information on, off, deleted** | `health-off-promise` (5), `area-health-off` (3), `home-consent-off` (2), `onboarding-consent-` (5, two walk-throughs) | 15 | MT-ME-33, MT-ME-02, MT-ME-03, MT-QP-07, MT-QP-08 | 40 |
| **4. Check-in and weekly review** | `checkin-` (23; `checkin-edit-after-done` runs again), `journey-main` (6), `weeklyreview-` (17), `focus-detail` (3), `area-focus` (2) | 51 | MT-WR-14, MT-WR-15, MT-FOC-06, MT-WR-07, MT-WR-13; once merged, MT-CHK-09 steps 4 to 8 and the RF-332 check in section 1 | 50 |
| **5. Readings and areas** | `area-readings` (4), `area-entry-points` (3), `area-building` (2), `area-smoke-free` (4), `scoreinfo` (3), `home-areas-to-add` (9), `profile-and-units` (7), `profile-tobacco` (6), `profile-weights` (11) | 49 | MT-AREA-20, MT-AREA-21, MT-AREA-13 with the calendar (step 8), MT-AREA-14 to 18; once RF-214 is merged, MT-AREA-11 | 60 |
| **6. Alcohol questions** | `alcohol-questions` (10), `profile-alcohol-links` (4) | 14 | MT-ME-31, only what the walk-throughs leave out | 10 |
| **7. Connected data** | `connected-data` (3) | 3 | MT-ME-30 steps 1 to 3, 6, 7, 9 and 11. Steps typed by hand in the Health app | 15 |
| **8. Export** | `export-` (6, three walk-throughs) | 6 | MT-PRIV-01, MT-PRIV-12 with `export:check` | 15 |
| **9. Everything else** | `snap-` (47), `quitplan-` (22), `needhelp-` (21), `lock-` (22), `reminder-settings` (7), `help-and-contact` (4; the whole page needs test addresses), `language-` (8), `home-` (34), `onboarding-` (26) | 191 | Only failures | 0 |
| **10. Languages, 200% and dark** | `area-large-text` (6, AZ and JA). The other six large-text ones already ran in part 9 | 6 | Look at every screenshot. By hand in AZ and JA, normal and 200%: MT-AREA-20, MT-AREA-21, MT-WR-14, MT-WR-15, the export line and the delete windows. Dark: MT-ME-09 and the same pages | 60 |
| **11. Sign-out, needs Docker** | None | 0 | Section 5 | 60 |

Two things to know:
- If a `lock-` walk-through stops halfway, app lock stays on, also after a new install. Turn it off in Me first.
- Units stay on an iPhone after a new install. Start each manual part with kg and cm.

Settings for part 10, with `D=6AB2C9DF-80C6-429F-96AB-11493F53B4DF`:

| For | Command | Back with |
|---|---|---|
| 200% | `xcrun simctl ui $D content_size accessibility-large` | `xcrun simctl ui $D content_size large` |
| Dark | `xcrun simctl ui $D appearance dark` | `xcrun simctl ui $D appearance light` |
| Azerbaijani | `xcrun simctl launch --terminate-running-process $D com.tothe100.app -AppleLanguages "(az)" -AppleLocale az_AZ` | The same with `"(en)"` and `en_GB` |
| Japanese | The same with `"(ja)"` and `ja_JP` | As above |

**Record** each row as Pass, Fail, Blocked or Not run, with the commit and a screenshot of each Fail. A failure is run once more before it is reported. No test is changed to make it pass.

**Afterwards:** stop the dev server I started, put text size and appearance back, and check `git status`. The dev server can change `apps/mobile/tsconfig.json` and remove `expo-env.d.ts`.

## 5. Part 11: with the local backend (only after the founder's yes)

Run it last: with a backend, the test links for "Snap or say" don't work.

**Follow [sign-out-local-backend.md](sign-out-local-backend.md), steps 1 to 6.** It makes a backend of its own, in a separate copy with its own name and ports, and it says how to connect the app and clean up. **Never start or stop the backend in `apps/backend` for this run:** our old stopped containers belong to it and must stay untouched.

| Case | With one simulator |
|---|---|
| MT-BE-01 steps 2 to 4 and 6, by email | Yes. Google and Apple sign-in: no |
| **MT-BE-04, sign-out** | Yes. It can't be checked at all without the backend |
| MT-BE-05, 07, 15, 18 | Yes; offline steps only by stopping a part of the separate backend (step 5 of that file) |
| MT-BE-06, 17 | Only the steps for one phone; both cases name two phones |
| MT-GEN-04 step 7 | Yes |
| MT-BE-02, 03, 09, 16, 19, 20, 21 | **No: two phones.** A second simulator is needed |

Then clean up as in step 6 of that file.

## 6. What this run can't show

- **The small iPhone.** RF-175 and RF-176 ask for an iPhone SE. "Hale run 5" is larger, so a pass here is only part of the proof.
- Real health data from a watch or another app. Steps typed by hand in the Health app are the only data.
- VoiceOver speech, order and timing. Only the labels can be read, with Accessibility Inspector.
- Android: Health Connect, the Back button, TalkBack, and `snap-offline`.
- Camera, dictation, real calls, AirDrop, Mail and Messages, real Face ID, airplane mode, a backup to a new iPhone, and speed.
- Reminders at the right time on a real phone.
- Seven walk-throughs marked `pending` don't run: `export-failure` and six `privacy-delete-account-…` ones (`cap`, `keep`, `offline-start`, `reminder`, `sign-in`, `start-check`).
