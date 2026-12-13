# Verification record: safety and deletion batch, 14 Dec 2026

| | |
|---|---|
| Who | Malik (QA) |
| Plan | Wed 16 plan, [status check 12 Dec](../meetings/2026-12-12-status-check.md) section 6: "Verify RF-19, 26, 34, 90, 99 in one PR" |
| Code | `main` at 4a28424, on macOS, Node 23, Deno for the edge functions. No Docker, no Android phone, no hosted project |
| Method | Run each row's tests. Then take the fix back out by hand (one or two lines), run the tests again, and check that they fail. Then put the file back from `HEAD`. After each step, `git status` showed no change outside this record and the register |

## Results

| Row | Test command (from the repo root) | Result | Fails without the fix? | Verdict |
|---|---|---|---|---|
| RF-19 | `cd apps/backend/supabase/functions && deno test --config deno.json --frozen --no-prompt delete-account/` | 22 passed | Yes. If `isRetrySecretRequest` accepts any header value, 2 tests fail (a wrong or missing retry secret is 401, a rejected retry is logged neutrally) | **Stays fixed.** The phone-side and handler half is covered. The hourly schedule and the 24-hour overdue alert are only tested by pgTAP `apps/backend/supabase/tests/28_account_deletion_retry_schedule.test.sql`. That needs Docker (not available today), and the row's own "not yet run on a hosted project" is still true. To verify: pgTAP 28 passes, plus one hosted run that shows the cron job and an overdue alert |
| RF-26 | `cd packages/core-scoring && npx vitest run src/checkInDay.test.ts`; `cd packages/platform-notifications && npx vitest run` | 14 passed; 67 passed | Yes. Fixing `checkInDayFor` at 04:00 instead of reading the config: 1 fails ("a config change moves both times"). Giving the reminders their own copy of the day start (`defaultDayStartsAt = "03:00"`): 3 fail in `edgeCases.test.ts` (the 04:00 boundary) | **Verified.** I also searched `apps/mobile/src` and `platform-notifications`: every 04:00 and 12:00 check reads `scoringConfigV1.checkIn`. The greeting hours in `homeState.ts` are a separate rule, not a copy The reminders still have their own day function (`checkInDayOf`, `planReminders.ts:28`). It reads its default from the config; removing it is RF-95 (open). |
| RF-34 | `cd apps/mobile && npx jest src/onboarding.test.tsx src/onboardingFlow.test.ts` | 100 passed | Yes. Without the T8 footer on screen 8 (`FirstScoreStep.tsx:145`), 4 fail. If screen 8 without consent asks the mood question again (`onboardingFlow.ts:39`), 5 fail | **Verified.** Screen tests check the T8 title, body, "Turn on health information", "Not now" to screen 9, the late-consent path to tobacco, and a decline back to screen 8. They also check that no ring and no score show. Maestro `onboarding-consent-declined.yaml` covers the same path on a device |
| RF-90 | `cd apps/mobile && npx jest src/signOutFlow.test.ts src/signOutScreen.test.tsx src/sync/appSync.test.ts src/sync/carriedHealthErase.test.ts src/deleteScreens.test.tsx` | 153 passed | Yes, for each of three changes. If a carried erase is never restored at the next sign-in (`appSync.ts:604`), 1 fails. If sign-out always reports "no pending erase" (`appSync.ts:868`), 1 fails. If the offline "done" screen drops the server-copy line (`DeleteHealthScreen.tsx:65`, `doneServerPending`), 1 fails | **Verified.** The offline copy says what happens to the server copies (`doneServerPending`, and `account.erasePending` at sign-out, Dr. Fatima's wording on #261). The case where the phone never comes back online is lawyer item L12 in the [F15 checklist 7](../compliance/f15-consent-checklist.md#7-for-the-lawyer-pack-add-to-the-lists-the-founder-sends). Still open but not blocking: `TODO(Halimat)` for the sign-out screen state on `account.erasePending` in `en.ts` |
| RF-99 | Document check: `docs/architecture/architecture.md` 11.1 (accepted risk); `docs/process/pr-checklist.md` line 156 ("Never expose the `net` schema"); `apps/backend/supabase/config.toml:20` exposes only `public` and `graphql_public` | All present on `main` | Not applicable (documents) | **Verified.** Dr. Fatima approved #263 at bbffa9d. Two suggestions, not blocking: (1) have `scripts/check-release-config.sh` fail if `config.toml` `schemas` ever lists `net`, because today only the review checklist enforces this; (2) Dr. Fatima's optional follow-up on #263: the wording in backend README line 445 |

## Device steps

None of the five rows needs a device check. Fails-without-fix was confirmed in unit and screen tests.

### RF-74 rerun: focus-detail cases 8, 8a and 8b (not a verification, for Kamil to run)

RF-74 is fixed (#297, #301). The unit tests pass (`cd packages/core-scoring && npx vitest run src/focusDays.test.ts`: 40 passed), and they include the 11:59 and 12:00 cases. The screen check is [focus-detail.md section 12](../design/focus-detail.md#12-test-cases-for-malik) cases 8, 8a and 8b.

Setup:
- iPhone 16e simulator, a release build of `main` at 4a28424 or later (it must include #297).
- The simulator follows the Mac's clock. In System Settings → General → Date & Time, turn off "Set time and date automatically". Below, **D** is any date you pick.
- After each clock change, close focus detail and open it again, unless the step says otherwise.

| # | Clock | Steps | Expected |
|---|---|---|---|
| 0 | D-1 20:00 | Fresh install. Complete onboarding with health consent. Choose a tap-habit focus (it has a "Done today" button). Go Home | Focus card on Home |
| 8.1 | D-1 22:00 | Home → focus card → focus detail → "Done today" | "Counted for today" + Undo |
| 8.2 | D 03:30 | Reopen focus detail | Still "Counted for today" with Undo (the check-in day is still D-1) |
| 8.3 | D 04:01 | Reopen focus detail | No Undo anywhere. No "Done yesterday" row (G) and no Undo for yesterday. "Days counted" (K) lists D-1. The progress count (E) is unchanged |
| 8a.1 | D+1 10:00 | Reopen focus detail. Tap "Done yesterday" | "Counted for yesterday" + Undo; progress +1 |
| 8a.2 | D+1 11:59 | Reopen. Tap Undo, then "Done yesterday" again | Undo shows and works (progress −1, then +1) |
| 8a.3 | D+1 12:00 | Reopen | No G row and no Undo for yesterday. K lists D |
| 8b.1 | D+2 11:57 | Reopen. Tap "Done yesterday" | "Counted for yesterday" + Undo |
| 8b.2 | D+2 11:58 → 12:01 | Leave focus detail open. Set the Mac clock to 12:01, then tap Undo without leaving the screen | Yesterday (D+1) is removed and progress goes down by 1 (stale screen, focus-detail 5.3) |
| 8b.3 | D+2 12:02 | Leave and reopen | No G row. K does not list D+1 |

Record pass or fail and a screenshot for each step. Turn automatic time back on afterwards. Words check on every screen: no "missed", "streak", "goal", "left", praise or "!".

## Register

Rows RF-19, 26, 34, 90 and 99 are updated in [review-findings-2026-12-05.md](../process/review-findings-2026-12-05.md). After this record: **7 verified** (RF-01, 02, 03, 26, 34, 90, 99) and **40 fixed**.
