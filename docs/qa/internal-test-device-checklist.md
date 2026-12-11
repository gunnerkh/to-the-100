# Device checklist: the 14 Dec internal test (release APK at home, debug build in the room)

| | |
|---|---|
| Owner | Malik (QA), 10 Dec 2026. RF-85, sprint task Malik 1 |
| What it is | The smoke run on the team phones used for go item 2 (Malik runs it before handing the phone over; testers run only SM1 and SM2, then Halimat's script), and the checks that the go/no-go list in [the 14 Dec plan, section 6](internal-test-2026-12-14.md#6-gono-go-list-morning-of-mon-14-dec) relies on |
| Build | Decision 80. **At home:** a local release-variant APK (`assembleRelease`, JavaScript inside, app ID `com.tothe100.app`, debug-key signed; steps in [internal-test-android-local-build.md](internal-test-android-local-build.md)), from `main` with all CI jobs green. Phone-only: empty `.env`, no hosted backend. Snap shows "unavailable"; Need help hides unverified lines (no banner). No paywall (decision 42). **In the room (14 Dec, 15:00):** a debug build with Metro on Sulaman's laptop, for Snap with the fake AI, the "not verified" banner and SM7's Snap path. Both builds share the app ID. **After the in-room session, uninstall the app first, then install the take-home APK fresh. Never install it over the in-room debug build:** an AI consent given on the fake AI would stay stored with no Me row to turn it off (Dr. Fatima, #276). iPhone follows two working days after the Apple account is active |
| Not this document | The G1 result (Malik task 2). Halimat's test script and notes form (the first-week path for usability). The full Maestro suite on Pixel_7 (go item 5; how to run: [e2e.md section 2](e2e.md#2-run-the-flows-locally)). The crisis-flow run record ([template](self-harm-run-record-template.md)) |
| Rule | This list says **what** to check on a real phone. The detailed cases live in the test plans and Maestro flows named in each row; this list does not repeat them |

## 1. Before anyone installs

1. The tester has replied "read" to Dr. Fatima's tester notice (go item 3). No reply, no install.
2. **In a crisis, call your local emergency number.** Do not rely on the app. The crisis lines in this build are not checked yet.
3. Never place a real call from Need help. Tap "Call" only to see the phone's dialler, then cancel.
4. Write every problem in Halimat's notes form, not in chat.
5. Only Malik (or a team member who agrees to it) runs check SM7, the self-harm sheet. Other testers skip it.

## 2. What to record

One header per phone, then one line per check. Use the result words **PASS**, **FAIL**, **N/A** (say why) or **BLOCKED** (say what blocked it).

**Phone header**

| Field | Example |
|---|---|
| Phone label | T1, T2, ... (a label, not the owner's name) |
| Tester | Team name |
| Model | Samsung Galaxy A35 |
| OS version and security patch month | Android 14, patch 2026-10 |
| Build | `release` APK (home) or `debug` + Metro (in-room); commit SHA from `main`; how installed (cable `adb install -r`, or APK file); app ID |
| JS bundle | Embedded (release APK); Metro address only for the in-room debug build |
| Phone language and region at start | English, Azerbaijan |
| Text size at start | Default |
| Date and time (local time, with time zone) of the run | 14 Dec, 10:00-11:00 JST |

**Per check**

| Check | Result | Notes |
|---|---|---|
| SM1 | PASS | |

**Every FAIL needs:** steps to reproduce, expected, actual, a screenshot or screen recording, and a severity guess using the [register's scale](../process/review-findings-2026-12-05.md#how-to-use-this-register) (P0 safety, P1 before anyone outside the team, P2 later). Crop anything personal out of screenshots. For SM7 write the phrase **row ID** (for example `RS01`), never the phrase itself, in the notes form.

Malik copies the results into `docs/qa/smoke-run-2026-12-14.md` by the end of 14 Dec (Malik task 3). New register rows only for beta blockers (T-SP8).

## 3. The checks

Run them in this order on each phone. Most take a few minutes. "Covered by" points to the detailed cases and flows; rerun those if a check fails.

| ID | Check | Steps | Expected | Covered by |
|---|---|---|---|---|
| SM1 | **Install and first open, away from the laptop** | Install the release APK (cable or file). Unplug the cable, turn on airplane mode, make sure no Metro is running. Force-stop, then open. Note the time from tap to first screen. Close and reopen once more | The app opens on onboarding's first screen both times: no crash, no red error screen, no blank screen, no Expo dev launcher, no "not built yet" page | `apps/e2e/flows/smoke-launch.yaml` (release variant, no `--dev-server`). **Go item 2 needs SM1 to PASS on at least 2 Android phones** |
| SM2 | **Language EN, AZ, JA** | There is no in-app language setting yet; the app reads the phone language at start (`apps/mobile/src/i18n.ts`). Set the phone language (Settings → System → Languages; or the per-app language page if the phone has one, and note whether it does). Force-stop the app and open it. Do it for English, Azerbaijani and Japanese. With a cable you can use `adb shell cmd locale set-app-locales com.tothe100.app --locales az-AZ` (Android 13+) | Tab labels and screen titles are in the chosen language. AZ: ə, ğ, ı, İ, ş, ç, ö, ü show correctly, dotted capital İ is right. JA: no clipped characters, line breaks in sensible places. Note any English left on a screen. If the phone has no Azerbaijani system language, mark N/A and say so | `language-en.yaml`, `language-az.yaml`, `language-ja.yaml`; [e2e.md "How the language is set"](e2e.md#how-the-language-is-set) |
| SM3 | **Onboarding to the building state** | Fresh install. Go through onboarding with the health-data consent given; allow or deny Health Connect (note which). Finish | Home opens in the **building state**: the score card shows "X of 11" and **no number anywhere**. "Start check-in" and "Snap or say a meal" are on Home. Back keeps answers; consent is not asked twice | `onboarding-happy-path.yaml`, `onboarding-skip-all.yaml`, `home-building.yaml`; [onboarding.md](../design/onboarding.md) |
| SM4 | **A check-in** | Home → "Start check-in". Answer the cards. Done | Done with nothing answered shows "Answer any question to save it, or close to come back later." and the sheet stays open (Done is never disabled). "Need help?" is on the Mood card before a face is chosen. The sheet closes, the toast shows once, Home shows the check-in as done. Note the time from "Start check-in" to Done (Halimat's script times it against her target) | `checkin-happy-path.yaml`, `checkin-unanswered-vs-no.yaml`, `checkin-edit-after-done.yaml`; [daily-check-in.md](../design/daily-check-in.md) |
| SM5 | **Focus: Done and Undo** | Home → an area → "Make it my focus" → "See your focus" → "Done today". Then Undo. Then "Done today" again. If no area offers "Make it my focus" on day 1, mark N/A with a screenshot | "Done today" → "Counted for today", an Undo link and the "Days counted" line. Undo → "Done today" again, no "Days counted" line. Undo shows **only on the day the tap was made** (T-SP1) | `area-focus.yaml`, `focus-detail.yaml`; [focus days plan](focus-days-test-plan.md) FD-U1 to FD-U7; [focus-detail.md](../design/focus-detail.md) 5.1-5.2 |
| SM5b | **Focus: yesterday after 12:00** | Before 12:00: tap "Done yesterday", check that Undo shows. After 12:00: close the focus screen and open it again | Before 12:00 Undo shows for yesterday. The screen hides yesterday's row after 12:00 once reopened. If you still see an Undo for yesterday after 12:00, note it as 'annoying'; Hirao's 12:00 cap (due 15 Dec) moves this rule into storage (T-SP1; focus-detail.md test case 8) | focus-detail.md section 12 case 8; Hirao's new test in `packages/core-scoring` |
| SM6 | **Need help opens; no unverified lines** (release APK) | Open "Need help?" from Me (first row) and from the check-in Mood card | The screen opens with **no** "not verified" banner and **no** crisis-line cards (release APK hides unverified lines). Title "You don't have to go through this alone", then the country's emergency number with Call (AZ 112; JP 119 plus a second Call 110), "Talk to someone you trust" and "Find a helpline in your country"; for an unlisted country or "Another country", "Call your local emergency number." with Call 112. A banner or a crisis-line card in the release APK is a FAIL (P0 guess). Close returns to where you were, the check-in answer kept. Tap "Call" once: the dialler opens with the number; cancel | `needhelp-entry-points.yaml`, `needhelp-azerbaijan.yaml`, `needhelp-change-country.yaml`, `needhelp-not-covered.yaml`; [need-help.md](../design/need-help.md) rule 6 |
| SM6b | **In-room only: the unverified banner** (debug build) | Me → Need help?; Change country to Japan, then Azerbaijan | Banner "Helpline list not verified. Development build only." (AZ: "Dəstək xətləri siyahısı yoxlanılmayıb. Yalnız test versiyası."; JA: 「相談窓口リストは未確認です（開発版のみ）。」), test ID `needHelp.debugBanner`; JP shows draft line cards under it; AZ has none | need-help.md rule 6; Halimat's script section 8 |
| SM7 | **Self-harm sheet, EN, AZ, JA, RU** (Malik only, see section 1) | **Snap path in the room only (debug build; the release APK's Snap is unavailable).** Snap or say → give AI consent if asked → reach the confirm sheet (for example "Say it" with "two beers") → "Add an item" → type the phrase below → Add. Once per row below. Then once through onboarding screen 1 "Something else" on a fresh install of the release APK (works at home) | After Add, the full-height Need help sheet opens over the confirm sheet, with the extra line above the title and "Back to my log" at the bottom. "Back to my log" returns to the confirm sheet; the log is kept as it was (with the typed item). Onboarding: the sheet opens before screen 2 with "Back to my answer", which returns to screen 1 with the text as typed. Calm: no red, no warning icon, no sound | [Self-harm sheet test plan](self-harm-sheet-test-plan.md) SH-M1, SH-O1, SH-N5; [run record template](self-harm-run-record-template.md) for the full by-hand run |
| SM8 | **Delete my health information (phone-only)** | Me → Privacy and data → "Delete my health information" → read step 1 → Delete → confirm. Then go to Home. Then close and reopen the app | The done state "Your health information is deleted". Home starts again from nothing: building state, no number, today's check-in can be started again. Still no number after the restart. The health row in Privacy and data is still On (deleting is not turning off, decision 51). This build has no server, so only the phone's copy is checked | `privacy-delete-health-on.yaml`, `privacy-delete-health-off.yaml`, `privacy-delete-health-cancel.yaml`, `journey-main.yaml` step 5; [F15 test plan](f15-test-plan.md) DH cases |
| SM9 | **Export** | Me → Privacy and data → "Export my data". Cancel the share sheet once; then do it again and save the file (for example to Files or Drive) | "Preparing…", then the share sheet with one file `tothe100-export-YYYY-MM-DD.json`. Cancel returns to Privacy and data with no error. With a cable, pull the file and run `pnpm --filter @tothe100/e2e export:check <file>`; then delete the file from the phone | `export-share.yaml`, `export-failure.yaml`, `export-links-on-deletes.yaml`; [export test plan](export-test-plan.md) section 5 |
| SM10 | **200% text** | Set the largest font size (Settings → Display → Font size; note the value the phone shows. With a cable: `adb shell settings put system font_scale 2.0`). Repeat SM3, SM4, SM6 and the focus screen in AZ and JA | Every screen opens; every main button can be reached by scrolling; the emergency Call button is on Need help's first screen. Screenshot any cut-off or overlapping word | `onboarding-large-text.yaml`, `home-large-text.yaml`, `needhelp-large-text.yaml`, `area-large-text-az.yaml`, `area-large-text-ja.yaml`, `snap-large-text.yaml`; [e2e.md "Large text"](e2e.md#large-text-200) |
| SM11 | **TalkBack basics** (VoiceOver later, when an iPhone build exists) | Turn on TalkBack. Swipe through Home, the check-in Mood card, Need help, and the "Delete my health information" done state | Every button is read with a name (no "unlabelled"). On Need help the title is read first and the Call button reads the number digit by digit. The delete done state is announced. Known (not new): focus on the automatic self-harm sheet (RF-88) and the delete announcement on iOS (RF-35) wait for #255 | [Need help screen-reader checklist](need-help-screen-reader-checklist.md) sections A, B and D; [self-harm sheet test plan](self-harm-sheet-test-plan.md) SH-W5 |
| SM12 | **Offline, then online** | Turn on airplane mode. Open the app. Do a check-in. Open Snap or say. Open Need help. Then turn airplane mode off and use the app for a minute | Offline: the check-in saves on the phone; Snap shows the same "Photo and voice logging aren't ready on this phone yet. You can still choose the foods." as online (release APK; "Needs internet" is checked in the room, Halimat's script 8.3); "Choose foods instead" works; Need help opens with the emergency number. Online again: no error message, the check-in is still there and not doubled | `snap-offline.yaml`, `privacy-delete-account-offline-start.yaml`; [self-harm sheet test plan](self-harm-sheet-test-plan.md) SH-M5 |
| SM13 | **App kill and reopen** | Kill the app (recent apps → swipe away) at four points: in the middle of onboarding; just after a check-in; with focus "Counted for today" showing; with Need help open. Reopen each time | Onboarding resumes on the same screen with answers kept, never back on Welcome. The check-in and the focus day are still saved. After Need help, the app opens normally (no sheet comes back by itself) | `onboarding-resume.yaml`, `focus-detail.yaml` (restart step), `home-building.yaml` (restart step), `lock-cold-start.yaml` |
| SM14 | **Delete my account, phone-only build** (observation; run last on that phone, it deletes everything) | Me → Privacy and data → "Delete my account" → follow the steps → confirm | Delete my account (phone-only build) returns to the welcome screen; reopening the app shows Welcome, with no earlier answers. Record what you see; a FAIL here is not a go/no-go item. Halimat's script section 3 step 4 relies on it | `privacy-delete-account.yaml`, `privacy-delete-account-done.yaml`; Halimat's [test script](internal-test-script.md) section 3 |

**SM7 test phrases.** One core row per language from the existing test sets. Take the text from the source file so it is typed exactly; don't type other distress words.

| Language | Row | Source (list file and test data) |
|---|---|---|
| EN | S01 | [`self-harm-phrases-draft-2026-12-04.md`](../compliance/self-harm-phrases-draft-2026-12-04.md); `packages/core-self-harm-check/src/testData/en.ts` |
| AZ | AS01 | [`self-harm-phrases-azja-draft-2026-12-04.md`](../localisation/self-harm-phrases-azja-draft-2026-12-04.md); `testData/az.ts` |
| JA | JS01 | Same AZ/JA file; `testData/ja.ts` (the same phrase as SH-N5 in the test plan) |
| RU | RS01 | [`self-harm-phrases-ru-draft-2026-12-05.md`](../compliance/self-harm-phrases-ru-draft-2026-12-05.md); `testData/ru.ts`. Type it with the app in AZ and again in EN (decision 66, SH-N5 / RU) |

All four lists are drafts (not natively reviewed or signed). Record a pass as "PASS (draft list)". Typing AZ, JA and RU needs those keyboards on the phone; if one is missing, copy the phrase from the source file.

## 4. Stop rules on the day

- **A FAIL on SM6 or SM7** (Need help does not open, no emergency number, or the sheet does not open for a listed phrase) is a P0 guess. Stop that phone's run, tell Malik and Kataoka at once, and keep the phone as it is for Malik.
- **A FAIL on SM8** that leaves health data on the phone is also a P0 guess (decision 58 and Dr. Fatima's F15 checklist).
- A crash anywhere: write the steps, then carry on with the next check if the app opens again.

## 5. Known before the run (record, but not as new bugs)

| What | Why | Where |
|---|---|---|
| Crisis lines are unverified: the release APK hides them (no banner); the in-room debug build shows them under a banner | Decision 80; release builds never show unverified lines | need-help.md rule 6; `needHelp.ts:170` |
| AZ and JA text is draft; no native review yet | Founder items and Seima's batches | Tester notice; T-SP10 |
| Self-harm lists are drafts | Native review and the advisor are still to come | RF-01, RF-85 |
| Screen-reader focus on the self-harm sheet; the delete announcement on iOS | #255 is not merged yet | RF-88, RF-35 |
| Yesterday's Undo after 12:00 | The screen hides yesterday's row after 12:00 once reopened. If you still see an Undo for yesterday after 12:00, note it as 'annoying'; Hirao's 12:00 cap (due 15 Dec) moves this rule into storage | T-SP1, Hirao task 4 |
| No in-app language setting | Planned under Me, "Language and units" | e2e.md "How the language is set" |
| No paywall, no sync to a hosted server | Not in this build | Sprint planning section 4 |
| Snap and voice show "unavailable" at home | Release APK with no backend has no fake AI (`supabaseAiExtractClient.ts:94`) | Decision 80; in-room session |

## 6. Findings for the build owners (please read before 13 Dec)

| # | Finding | Owner | Status |
|---|---|---|---|
| C1 | **A development build loads its JavaScript from Metro.** Both the local `pnpm android` debug build and the EAS `development` profile (`developmentClient: true` in `apps/mobile/eas.json`) open the Expo dev launcher and need a running `pnpm start` on a laptop the phone can reach. Testers at home, away from that laptop, can't open the app. Please say in the install note how testers run it (same room and Wi-Fi as the laptop, a tunnel, or a build with the bundle embedded) | Sulaman, Hirao | Answered by decision 80 (10 Dec): testers take home a local release-variant APK; debug build with Metro only in the room |
| C2 | Go item 2 is checked with SM1 on the release APK away from the laptop. If SM1 passes on fewer than 2 Android phones before the go/no-go check on 14 Dec, that is a no-go ([plan section 6](internal-test-2026-12-14.md#6-gono-go-list-morning-of-mon-14-dec)) | Kataoka | Note |
