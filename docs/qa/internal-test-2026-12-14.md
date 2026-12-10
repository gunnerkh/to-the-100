# Internal test, 14 Dec 2026: plan and go/no-go list

| | |
|---|---|
| Status | Plan for the first internal test (RF-85). Go or no-go is decided on the morning of Mon 14 Dec |
| Owner | Kataoka, with Hirao and Malik |
| Based on | [Sprint planning minutes](../meetings/2026-12-10-sprint-planning.md) section 4; decisions 42, 57, 72 and 74; team decisions T-SP5, T-SP6 and T-SP8 in the [decisions log](../product/decisions-log.md); register row RF-85 in the [findings register](../process/review-findings-2026-12-05.md) |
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

**Development builds only** (T-SP6). No preview build and no production build: the release gate blocks both until all four self-harm lists are signed (RF-01, RF-85).

| Case | Build | Who gets it |
|---|---|---|
| The bundle ID and the EAS organisation are ready by **Fri 11 Dec, 12:00** | EAS development build (Hirao runs `eas init`; Sulaman makes the build) | Team Android phones; team iPhones once the Apple account is active |
| They are **not** ready by then (**decision 74**) | **Local Android development build**: Sulaman runs `pnpm android` (`expo run:android`), local ID `com.tothe100.app`, and installs it by cable | Team Android phones only |
| iPhone | Needs the Apple developer account (HealthKit) **and** the bundle ID and EAS organisation. Follows **2 working days after the Apple account is active** | Team iPhones, when ready |

Why: every EAS build, Android included, needs the company bundle ID (`APP_BUNDLE_ID` is still a placeholder at `apps/mobile/eas.json:11`) and the EAS organisation (`eas init` has not run, `apps/mobile/app.config.ts:94`). See T-SP5.

**Moving from the local build to the EAS build:** the EAS build has a different app ID. Testers uninstall the local build first, and **everything stored in it is lost**. Testers onboard again.

**Testers with only an iPhone** (this may include the founder) join when the iPhone build is ready. Until then there is no VoiceOver check for RF-35 and RF-88.

Hirao tells Kataoka at 12:00 on 11 Dec which case applies. Kataoka tells every tester which build they get.

## 4. Setup and timeline

| Date | What | Owner | Done means |
|---|---|---|---|
| Fri 11 Dec, 12:00 | Build path decided (EAS or local, section 3) | Hirao, told to Kataoka | Every tester knows which build they get |
| Fri 11 Dec | Device checklist: [internal-test-device-checklist.md](internal-test-device-checklist.md) (being written) | Malik | Checklist in `docs/qa/` |
| Fri 11 Dec | Tester notice written: [internal-test-tester-notice.md](internal-test-tester-notice.md) (being written); Kataoka sends it | Dr. Fatima (writes), Kataoka (sends) | Notice sent to every tester |
| Fri 11 to Sat 12 Dec | G1 run and the full Maestro suite on the Pixel_7 emulator | Malik (after the founder's "go") | Written G1 result; flows run, passed and failed counted |
| Sun 13 Dec | **Every tester has replied "read"** to the tester notice | Kataoka | One "read" per tester, written down |
| Sun 13 Dec | Test script and notes form: [internal-test-script.md](internal-test-script.md) (being written) | Halimat | Script and one notes form ready |
| Mon 14 Dec, morning | Go/no-go check (section 6) | Kataoka, with Hirao and Malik | All six boxes ticked; founder told |
| Mon 14 Dec | Install, then the smoke run on team phones | Sulaman (install), Malik (run, notes with Halimat) | Result written by end of day |
| 14-24 Dec | Daily use: every tester checks in each day and writes problems in the notes form | Every tester | Notes in the form, not in chat |
| Fri 18 Dec | Readout: notes turned into register rows (section 7) | Kataoka | Readout in [status](../process/status.md) |

## 5. What testers do

Follow Halimat's script: [internal-test-script.md](internal-test-script.md). It covers the first-week path at 200% text size and in AZ and JA, and has the one notes form. This plan does not copy it.

Before starting, each tester runs Malik's [device checklist](internal-test-device-checklist.md).

## 6. Go/no-go list, morning of Mon 14 Dec

**Go only if all six are "yes".** Kataoka checks with Hirao and Malik and tells the founder.

| # | Check | Owner | Yes | No |
|---|---|---|---|---|
| 1 | Malik's written G1 result shows no new P0 | Malik | [ ] | [ ] |
| 2 | A development build installs and opens on at least 2 team Android phones | Sulaman | [ ] | [ ] |
| 3 | Every tester has received Dr. Fatima's tester notice and replied "read" | Kataoka (Dr. Fatima writes the notice) | [ ] | [ ] |
| 4 | Malik's device checklist and Halimat's test script and notes form are ready | Malik and Halimat | [ ] | [ ] |
| 5 | The Maestro suite has run on the Pixel_7 emulator from the same commit as the build, with the counts written down | Malik | [ ] | [ ] |
| 6 | The build is from `main` with all CI jobs green | Hirao | [ ] | [ ] |

Build commit: ________ Checked by: ________ Time: ________

**No-go:** the test moves one working day at a time. Kataoka tells the founder the same day, with the reason and the new date.

## 7. How notes become register rows

- Testers write every problem in the notes form, not in chat.
- Malik and Halimat sort the notes each day. A safety problem (self-harm, crisis lines, consent, deletion, privacy) goes to Dr. Fatima and Hirao the same day.
- At the readout on 18 Dec, Kataoka turns notes into rows **only if they block the 18 Jan beta** (T-SP8). Each new row gets a severity, an owner and the note it came from.
- Everything else goes into the owner's notes for that area's next PR, not into the register.
- Known open rows are not added again; a note on one goes to that row's owner.

## 8. What is not tested

- **No hosted backend.** The app runs phone-only (empty `.env`, decision 57). Sync is tried only if a tester's phone points at a laptop running `supabase start` on the same Wi-Fi.
- **AI runs on the fake vendor only**, and only with the laptop stack. No real Vertex call and no accuracy number.
- **No RevenueCat and no paywall** (decisions 42 and 60).
- No preview, TestFlight or Play build (T-SP6).
- No checked crisis lines: the self-harm lists are drafts and the lines show under the "unverified" banner. **In a crisis, call your local emergency number.**
- AZ and JA text is AI draft text; no native speaker has reviewed it.
- No VoiceOver until the iPhone build exists.
- F7 health numbers and NT7 (Me → Notifications) are not built yet; the new Areas to add screens come after F7 (minutes section 10).
