# Tester notice: internal test from 14 Dec 2026

Owner: Dr. Fatima (clinical and compliance). Kataoka sends it on 11 Dec. **Every tester reads it and replies "read" to Kataoka before they get the app** ([sprint planning minutes, section 4](../meetings/2026-12-10-sprint-planning.md#4-the-14-dec-internal-test), go condition 3; team decision T-SP6; founder decision 74). RF-85.

**Language:** this notice is in English only. A tester who reads only Azerbaijani or Japanese gets it from Seima, translated after Dr. Fatima's English sign-off below, and replies "read" to that version. Do not hand out your own translation.

---

**Please read all of this, then reply "read" to Kataoka.**

1. **This is a team-only development build.** It goes only on team and founder phones. Do not share the app or install it on anyone else's phone. Android comes first, installed by cable. iPhone comes later, after the Apple account is active and EAS builds work.

2. **The crisis support in this build is not checked yet.**
   - The lists of self-harm phrases that open the "Need help" sheet are **drafts** in every language (English, Azerbaijani, Japanese, Russian). The mental-health advisor has not reviewed or signed them. The app may miss real words of distress, or open the sheet when it should not.
   - The crisis lines on the "Need help" screen are **not verified**. This build shows them under the banner "Helpline list not verified. Development build only." A number or opening time may be wrong. Azerbaijan shows no crisis line yet, only the emergency number.
   - The Call and Text buttons are real. They open your phone app with the number filled in. **Do not call or text an emergency number or a crisis line to test the app.**

3. **In a crisis, call your local emergency number, not the app.** In Azerbaijan, 112. In Japan, 119. Elsewhere, your country's emergency number. Do not rely on this app for help, for you or for anyone else.

4. **Use test data, not your real health data.** Make up your answers, numbers and notes. Do not enter real health readings, real worries or real names. If the test script asks you to try Health Connect, the app reads your phone's steps and sleep; otherwise choose "not now". Nothing in the app is medical advice: do not change any medicine or treatment because of it.

5. **Your test data may be lost.** When we move from this local build to the EAS build, you must uninstall this one first, and everything stored in it is deleted (decision 74). Do not keep anything in it you want to keep.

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

| Claim in the notice | Where it is true |
|---|---|
| Development builds show unverified crisis lines under a banner | `showUnverified={__DEV__}` in `apps/mobile/src/app/need-help.tsx:10`, `AutoHelpSheet.tsx:35`, `AppLockProvider.tsx:79`; banner in `NeedHelpScreen.tsx:388`; text `help.debug.notVerified` in `packages/core-i18n/src/consts/en.ts:1160` |
| Every crisis line is a draft; Azerbaijan has none; emergency numbers 112 (AZ), 119 and 110 (JP) | `apps/mobile/src/consts/crisisLines.ts:4-10, 57, 62-66` |
| All four self-harm lists are drafts; development and local builds may use them | `packages/core-self-harm-check/src/listStatus.ts:13-16`; `apps/mobile/release/selfHarmListGate.ts:12` |
| Call buttons open `tel:` links | `NeedHelpScreen.tsx:112, 344` |
| Health Connect reads steps and sleep | `apps/mobile/app.config.ts:18` |
| Local build has its own ID, so the EAS build is a different app | `apps/mobile/release/appIdentity.ts:15`; `apps/mobile/eas.json:11` (placeholder) |

The notes form `docs/qa/internal-test-notes-form.md` is being written by Halimat; it must exist before Kataoka sends this notice.

## Sign-off

**Signed: Dr. Fatima, 10 Dec 2026, English version.** This is the notice for go condition 3. Any change to sections 1 to 9 needs my sign-off again. The AZ and JA versions are Seima's translations of this text; I check them before they are sent. This is team guidance, not legal or medical advice.
