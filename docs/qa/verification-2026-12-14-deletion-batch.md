# Verification record: deletion and free-text batch, 14 Dec 2026

| | |
|---|---|
| Who | Malik (QA) |
| Plan | Thu 17 plan, run early on 14 Dec: verify RF-06, RF-07, RF-08 and RF-11 (all "fixed" since 6 Dec, step 2 of the review sprint) |
| Code | `main` at 2a2867b, on macOS, Node 20. No Docker (so no pgTAP and no local Supabase), no Android phone, no hosted project |
| Method | As on [14 Dec](verification-2026-12-14-safety-batch.md): run each row's tests. Then take the fix back out by hand (one or two lines), run the tests again, and check that they fail. Then put the file back with `git show HEAD:<file> > <file>`. After each step, `git status` showed no change outside this record, the register and MT-FOC-03 |

## Baseline (all green before any change)

From `apps/mobile`: `snap.test.tsx` 78, `onboarding.test.tsx` 75, `needHelp.test.tsx` 78, `deleteScreens.test.tsx` 51, `privacyDeletionServices.test.ts` 36, `release/releaseSafety.test.ts` 119. From `packages/core-i18n`: `npx vitest run` 277 (6 files). All passed.

## Results

| Row | Test command (from the repo root) | Result | Fails without the fix? | Verdict |
|---|---|---|---|---|
| RF-06 | `cd apps/mobile && npx jest src/snap.test.tsx` | 78 passed | Yes. Putting `<AppText variant="secondary">{t('snap.audioDeleted')}</AppText>` back inside the transcript block (`ConfirmView.tsx:229`, and the key back in `en.ts`): 1 fails ("Two beers": the transcript block must not mention audio, a recording or deletion). **But** the same line placed one row lower, just outside `snap.confirm.transcript`, passes all 78 | **Stays fixed.** The false line is gone in EN, AZ and JA, and #232 removed it from the Maestro flow too. Two things are missing before "verified": (1) the row's own check that dictation still sets `transcript` on a device has no record in `docs/qa`. It can't run on today's builds, because Snap shows "unavailable" without the AI backend, so it moves to the in-room Snap run (device checklist SM7). (2) The guard is narrow (see above). Suggestion for Sulaman: assert on the whole confirm screen (`snap.confirm`), not only the transcript block, and add a `core-i18n` test that no `snap.*` key in any language matches "audio" / "recording" / 録音 / "səs yazı". RF-91 (specs) is a separate row and stays fixed |
| RF-07 | `cd apps/mobile && npx jest src/onboarding.test.tsx src/needHelp.test.tsx src/needHelpAutoScope.test.tsx src/needHelpSheetFocus.test.tsx` | 161 passed | Yes, for both changes. WelcomeStep without `kind="answer"` (`WelcomeStep.tsx:107`): 3 fail (EN answer wording, AZ, JA). `NeedHelpScreen.tsx:39` mapping `answer` to the log keys: the same 3 fail | **Verified.** English signed ([rulings 2026-12-06](../compliance/review-sprint-rulings-2026-12-06.md), lines 18 and 23). AZ/JA are their own lines in `az.ts:1074-1075` and `ja.ts:1075-1076`, and the tests check them word for word. The simulator run of 13 Dec ([record](self-harm-run-2026-12-13.md), MT-SAFE-01, SH-O1, SH-L1) saw "Back to my answer" on screen in EN. AZ/JA on a device are still for Seima's and Dr. Fatima's native check, not this row |
| RF-08 | `cd apps/mobile && npx jest src/deleteScreens.test.tsx src/privacyDeletionServices.test.ts release/releaseSafety.test.ts` | 206 passed | Yes, for both changes. `DeleteHealthScreen.tsx:132, 146` always using the phone-only keys: 3 fail (signed-in intro and dialog; the signed-in words before the server read answers; a failed read still shows the server words). The release gate always returning "no problem" (`deletionClaimGate.ts`, `deletionClaimReleaseProblem`): 3 fail (hosted preview and production builds before G3 are refused; the refusal message) | **Verified** for what the row asks: the signed-in wording, AZ/JA (`az.ts:1569, 1602`, `ja.ts:1566, 1598`), the offline state (RF-90, verified 14 Dec) and the release gate. `release:check` (`jest --ci release/`) is the EAS post-install hook, so a hosted preview or production build fails while `g3Passed` is false. "Your other phones" is in the signed-in intro; F15 checklist G3 covers that phrase too, so the same gate holds it. **Not verified, and not part of this row:** G3 itself (server erase, health epoch, `delete-account`, backup rule, restore runbook). Its pgTAP tests need Docker, which was off today, and the restore runbook needs a hosted project. Until G3 passes, `g3Passed` stays false |
| RF-11 | `cd apps/mobile && npx jest src/snap.test.tsx src/snapNeedHelpFocus.test.tsx` | 80 passed | Yes. Without `if (next.name !== item.name) onTypedText?.(next.name)` (`ConfirmView.tsx:148`): 5 fail (EN, AZ and JA phrases as a new name open the sheet; T13 no second sheet; SF1 no marker after "Back to my log"). Checking every "Done" even with no rename: 1 fails ("Done" without a change doesn't run the check) | **Verified.** The PR checklist has the rule: section 3 (line 47) and the T-RS12 rule (line 104) name renames and edits. The add-item path (`ConfirmView.tsx:132`) is checked too. Follow-up for me: the row says "Malik writes the case"; the RNTL tests cover it, but the [self-harm sheet test plan](self-harm-sheet-test-plan.md) has only the general SH-M8. I'll add a named rename row (SH-M9) when that plan is next touched |

## Device steps

None of the four verdicts needs a device check today. RF-06's dictation check waits for a build where Snap is available (SM7).

## Also in this change

- [manual-test-cases.md](manual-test-cases.md) MT-FOC-03 step 2 now expects the signed D4 English: "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." Note: `en.ts:670` on `main` still has the old line (RF-14, Sulaman's `en.ts` change is open), so this step fails until that lands. `focusDetail.test.tsx` and `areaDetailScreen.test.tsx` still expect the old text and change in the same PR as `en.ts`.

## Register

Rows RF-06, 07, 08 and 11 are updated in [review-findings-2026-12-05.md](../process/review-findings-2026-12-05.md). Recount of all 104 rows after this record: **10 verified** (RF-01, 02, 03, 07, 08, 11, 26, 34, 90, 99), **37 fixed**, 13 partly fixed, 3 done, 1 in progress (RF-04), 1 in PR (RF-85), 38 open (with RF-05 "in review" and RF-23 "plan agreed"), 1 closed.
