# Tester notice: internal test from 14 Dec 2026

Owner: Dr. Fatima (clinical and compliance). Kataoka sends it on 11 Dec. **Every tester reads it and replies "read" to Kataoka before they get the app** ([sprint planning minutes, section 4](../meetings/2026-12-10-sprint-planning.md#4-the-14-dec-internal-test), go condition 3; team decision T-SP6 as amended (home testers get a local release-variant build); founder decision 74). RF-85. It covers both builds used in this test.

**Language:** this notice is in English only. A tester who reads only Azerbaijani or Japanese gets it from Seima, translated after Dr. Fatima's English sign-off below, and replies "read" to that version. Do not hand out your own translation.

---

**Please read all of this, then reply "read" to Kataoka.**

1. **This is a team-only test build.** It goes only on team and founder phones. Do not forward the app file, and do not install it on anyone else's phone. Android comes first: Sulaman installs a home-test build on your phone. Malik or Sulaman may also run a short session in the room on a second test build connected to a laptop. iPhone comes later, after the Apple account is active and EAS builds work.

2. **The crisis support is not checked yet.**
   - The lists of self-harm phrases that open the "Need help" sheet are **drafts** in every language (English, Azerbaijani, Japanese, Russian), in both builds. The mental-health advisor has not reviewed or signed them. The app may miss real words of distress, or open the sheet when it should not.
   - No crisis line in the app is **verified** yet. The home-test build hides them all: "Need help" shows your country's emergency number, "Talk to someone you trust" and a link to find a helpline. Only the in-room build shows draft crisis lines, under the banner "Helpline list not verified. Development build only." A number or opening time there may be wrong.
   - The Call and Text buttons are real. They open your phone app with the number filled in. **Do not call or text an emergency number or a crisis line to test the app.**

3. **In a crisis, call your local emergency number, not the app.** In Azerbaijan, 112. In Japan, 119. Elsewhere, your country's emergency number. Do not rely on this app for help, for you or for anyone else.

4. **Use test data, not your real health data.** Make up your answers, numbers and notes. Do not enter real health readings, real worries or real names. If the test script asks you to allow Health Connect, the app reads your phone's steps and sleep; otherwise choose "not now". Meal photo reading is off in the home-test build (it says it is unavailable). Nothing in the app is medical advice: do not change any medicine or treatment because of it.

5. **Your test data may be lost.** When we move to the EAS build, you must uninstall this one first, and everything stored in it is deleted (decision 74). Do not keep anything in it you want to keep.

6. **Azerbaijani and Japanese text is a draft.** No native reviewer has checked it yet. Please note text that reads badly, but do not show it to anyone outside the team.

7. **Do not share screenshots, screen recordings or app text outside the team.** Put screenshots only in the notes form. Make sure they show test data only.

8. **How to report a problem.** Write every problem in the notes form ([`docs/qa/internal-test-notes-form.md`](internal-test-notes-form.md), from Halimat), not in chat. If something on the "Need help" screen or the self-harm sheet looks wrong (wrong number, sheet does not open, wrong country), also tell Malik and Dr. Fatima the same day.

9. **Who to contact.**
   - Kataoka: this notice, your "read" reply, the test plan and dates.
   - Sulaman: installing or removing the app.
   - Malik: test-day problems and the device checklist.
   - Halimat: the test script and the notes form.
   - Dr. Fatima: anything about crisis support, health wording or privacy.
   - Seima: the Azerbaijani or Japanese version of this notice.

You can stop testing at any time. If any part of the app upsets you, stop and talk to someone you trust.

---

## Facts checked against the code (10 Dec 2026)

"Home-test build" = local Android release-variant APK (`__DEV__` false). "In-room build" = local debug build with Metro (`__DEV__` true).

| Claim in the notice | Where it is true |
|---|---|
| Unverified lines and the banner appear only when `__DEV__` is true | `showUnverified={__DEV__}` in `apps/mobile/src/app/need-help.tsx:10`, `AutoHelpSheet.tsx:35`, `AppLockProvider.tsx:79`; filter in `apps/mobile/src/needHelp.ts:170`; banner `NeedHelpScreen.tsx:388`; text `help.debug.notVerified`, `packages/core-i18n/src/consts/en.ts:1160` |
| Home-test build: emergency number, "Talk to someone you trust", directory link | Every line is a draft (`apps/mobile/src/consts/crisisLines.ts:57`), so covered countries get `noVerifiedLine` (`needHelp.ts:172`, `NeedHelpScreen.tsx:207-215`); other countries get the 112 fallback (`needHelp.ts:168`) |
| Emergency numbers 112 (AZ), 119 and 110 (JP); Azerbaijan has no lines | `crisisLines.ts:62-66` |
| All four self-harm lists are drafts and ship in both builds | `packages/core-self-harm-check/src/listStatus.ts:13-16`; the release gate covers EAS preview and production only (`apps/mobile/release/selfHarmListGate.ts:12`) |
| Call buttons open `tel:` links | `NeedHelpScreen.tsx:112, 344` |
| Meal photo reading unavailable without a backend in a release build | `apps/mobile/src/supabaseAiExtractClient.ts:94` |
| Health Connect reads steps and sleep | `apps/mobile/app.config.ts:18` |
| A local build has its own ID, so the EAS build is a different app | `apps/mobile/release/appIdentity.ts:15`; `apps/mobile/eas.json:11` (placeholder) |

The notes form `docs/qa/internal-test-notes-form.md` must exist before Kataoka sends this notice.

## Sign-off

**Signed: Dr. Fatima, 10 Dec 2026, English version, for both builds (home-test release-variant APK and in-room debug build).** This replaces my earlier sign-off for development builds only. This is the notice for go condition 3. Any change to sections 1 to 9, or a change of build type, needs my sign-off again. The AZ and JA versions are Seima's translations of this text; I check them before they are sent. This is team guidance, not legal or medical advice.
