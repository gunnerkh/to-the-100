# RF-250: the health agreement is checked inside every save

Gunduz, 1 January 2027. **Plan, approved by Hirao on 1 January 2027 with the changes in this text. All five PRs are built (1 January).** Rules: [Dr. Fatima's ruling](../compliance/rulings-2026-12-31-setup-profile.md#health-answers-after-setup-saving-needs-a-valid-agreement-rf-250-1-january-2027). Where the message shows: [design README 7.1](../design/README.md#71-a-save-refused-because-of-the-health-agreement-rf-250-1-jan-2027-halimat).

The app checks the agreement before most saves. This plan moves the check into the save's own transaction, as setup does since RF-248.

## 1. Each save

Repositories are in `packages/platform-storage/src`.

| What | Function | Without a valid agreement | PR |
|---|---|---|---|
| Quit plan, tobacco answer | `tobaccoRepository`: `save`, `edit`, `saveOnboardingCopy` | Refused | 1 |
| Stop the plan | new `tobaccoRepository.stopPlan` | Works | 1 |
| Scores, and the notes they are worked out with | `scoreSnapshotRepository`: `saveScoreSnapshot`, `saveShownScore`, `removeScoreSnapshot`; `noteScoringAnswers` | Waits, silent | 2 |
| Weight from the health app (`health_daily`) | `healthWeightRepository.settleReading` | Nothing changes, silent | 2 |
| Copies of setup's answers, setup's strength answer | `setupAnswersRepository.settleSetupAnswers`; `useWeeklyReview.ts` | Waits, silent | 2 |
| Setup's mood and drinks | `onboardingCheckIn.ts`, with a new option of `checkInRepository.saveAnswers` | Waits, silent, only while it is still that day, as today. Setup's own rule applies, not the check-in's exception, so this caller asks for the check itself (`needsHealthConsent`). Refused: the setup copy is **not** cleared | 2 |
| Setup's focus, automatic focus days | `useWeeklyReview.ts`, `useFocusDays.ts` | Waits, silent | 2 |
| Readings | `healthNumbersRepository`: `insertReading`, `updateReading` | Refused | 3 |
| Leave blood sugar out, count it again | `healthNumberSettingsRepository.saveSettings` | Refused | 3 |
| Remembered unit of a reading | the same | Refused, silent | 3 |
| Weight, waist and other periodic answers | `periodicAnswersRepository.saveAnswer` | Refused | 3 |
| Weekly answers, also the weekly question in the check-in | `weeklyAnswersRepository`: `saveAnswers`, `markCompleted`; `weeklyReviewStateRepository.set` | Refused. Silent for what isn't an answer (`isBookkeeping`: the page reached, "Not now") | 4 |
| Weekly focus, focus days, typical day | `saveFocus`, `insertFocusDays`, `setTypicalDay` | Refused | 4 |
| Check-in: mood, food, sleep, Extras, "Done" | `checkInRepository`: `saveAnswers`, `setDoneAt` | **Saved on this phone only**, no message | 5 |
| Check-in: alcohol, smoke-free | `checkInRepository.saveAnswers` | Refused | 5 |
| Meal log without alcohol | `foodDayRepository.addLog` | **Saved on this phone only**, no message | 5 |
| Meal or drink log with alcohol | the same | Refused as a whole | 5 |

- **Already safe:** `onboardingRepository.saveState` with `needsHealthConsent` (setup, and the alcohol and first tobacco answers after it) and `profileRepository.save` for wheelchair use. They give the reason for the message since PR 4.
- **Main focus:** no page changes it after setup, so nothing to do. A page that comes later needs the check.
- **No check, not health answers:** the review day, and birth year, sex, height and "Hide my weight" in Profile (setup may save them without an agreement too).
- **No check:** deletes, removing a focus without choosing a new one (`deleteFocus`, no page uses it yet), undoing a focus day, and clearing an answer without a new one. Clearing uses the save functions, so a change with only empty values passes when the row exists, and writes nothing when it doesn't. This holds for `saveAnswers` of the check-in and of the weekly answers, and for clearing one of the three alcohol questions or the wheelchair answer. "Count it again" (`false`) is a new choice, not a cleared one.
- **The check-in's exception is a list of the fields that are allowed,** not of the refused ones. A new field is then refused until someone decides.
- **Not in this plan:** what sync downloads. Sync has its own check.

## 2. One shared way

- **One helper in platform-storage** for every save above: open the transaction, check for a health erase, check the agreement, write. The app gives the check, based on `isHealthConsentOnIn`. All repositories but the weekly review state are made in one place, `createRecordRepositories` in `appSync.ts`.
- **Strict by default,** as in RF-248: without the app's check, the latest answer must be a "yes". About 75 test files make these repositories, so each package gets one test helper that stores a "yes", and each PR changes only the tests of its own repositories. No switch that turns the check off for tests. The debug seed pages and the walk-throughs need a stored "yes" too.
- **The default doesn't know text versions or countries.** So the app gives its own check to all of them through one shared object in `createRecordRepositories`, and to the weekly review state in `onboardingServices.ts`.
- **Functions that both the app and the person's taps use** (`saveFocus`, `insertFocusDays`, the weekly `saveAnswers`, the review state, `checkInRepository.saveAnswers`): PR 2 asks only for the app's own saves, with `needsHealthConsent`. Since PR 4 it is the rule for the first four, and the option is gone there. Setup's mood and drinks keep it.
- **The error** stays `healthConsentRequired` and gets `refusedAs`, read in the same transaction:

| `refusedAs` | State | Text |
|---|---|---|
| `healthOff` | "No" | `common.notSaved.healthOff` |
| `agreementNeeded` | Must be asked again, or never answered | `common.notSaved.agreementNeeded` |
| `updateFirst` | This app's text is too old, also for someone who never answered | `common.notSaved.updateFirst` |

- **The order:** a "no" gives `healthOff` first, also when the text is too old. Then `needsAppUpdate` gives `updateFirst`. Everything else is `agreementNeeded`.
- **The phone's region** is needed for `needsAppUpdate` when no country is saved, and it isn't in the database. `openAppSync` passes it to the check, as `onboardingStore.ts` does now.

- **In the app,** `useStoredAnswers` goes back to what is stored and passes the reason to the screen. That covers the weekly review, measurements and check-ins. A refused save never sets the "Try again" notice. Saves the app makes by itself catch only this error and stay silent; any other error is handled as today.
- **One tap is one transaction** (PR 4): "Save my week" stores next week's focus and "done" together (`markCompleted`), and the last purpose statement its answer and the state without its draft (`periodicAnswers.saveAnswer`). Otherwise the agreement could stop between the two, and the page would say that nothing was saved.
- **A value dropped after a health erase,** and a focus day that is counted already, ask for the agreement too (`requireAgreement`), so the page gives the reason.
- **Setup's strength and focus** (`useWeeklyReview.ts`): when the save is refused, the mark "written" isn't set either, and the review still loads. Today an error there shows the page as failed.
- **Scores get a result of their own for "refused".** The note of deletions that past scores must follow (`scoreSnapshots.changes`: day and kind, no value) is emptied only after a real save, so it is still there after a later "yes". Today `useCheckIn.ts` empties it after any result that isn't null, and `writePastScoreSnapshots` counts any result but `noRow` as done. With "refused" the whole pass counts as not finished: the note, the days that wait to be scored again and the mark that older weights may go all stay as they were.

## 3. The quit plan

`stop` in `useQuitPlan.ts` first runs `read`, which can end the plan by itself.

| Step | Without a valid agreement |
|---|---|
| `read` | Its own saves (the setup copy, the yearly end) are refused and wait. It goes on with the plan as it is |
| "Stop", "No, not right now" | `stopPlan` removes the quit date from the row as it is stored then, also after the plan's last day. Only from a running plan (`quitting`); it does what `withoutPlan` does and changes nothing else. A plan that has ended since stays as it is |
| "Yes, keep my quit date", a new or changed date | Refused |
| After a valid "yes" | The plan is read again and ends, dated to the anniversary |

With a valid agreement nothing changes.

## 4. The check-in

| | Ruling | Before this plan, and now |
|---|---|---|
| Mood, food, sleep, Extras | On this phone only: not scored, not sent | The same. They are stored and wait in the queue; sync sends nothing about health until a valid "yes" |
| After a later "yes" | Used and, when signed in, sent. A past day without a score gets none | The same. A past day that has a score can be worked out again with them |
| Alcohol, smoke-free | Refused | Before: the cards were hidden when the check-in opened without an agreement, but the save had no check. Now the save refuses a new answer; clearing one works |
| Weekly question in the check-in | Refused | Before: the same. Now refused (PR 4) |
| Log with alcohol | Refused as a whole | Before: no check. Now refused |
| Alcoholic drinks while adding to a log | Not offered | Before: always offered. Photo and voice logs ask for the agreement first, so this matters only when it stops while a log is open. Now not offered then |
| "Done" | Not an answer, so allowed: on this phone only | The same |
| A score | Never worked out or stored | Before: the check came before the save. Now it is inside it (PR 2) |

- **Alcohol in a log** means more than 0 g. A 0% beer counts as without alcohol, as in RF-211 (Hirao, 1 January).
- **A meal log also fills in the check-in.** If the agreement stops between the two saves, the food answer is still saved and the drinks answer is left out, without a message. For that `useMealLogs.ts` saves them as two changes, food first.
- **A refused log** shows the ruling's text, not "wasn't saved, try again" (`useLogNotSaved`).
- **An allowed and a refused answer in one save** happens nowhere else today. If it ever does, the save is refused as a whole, because one save is one tap. Two taps are two saves, each with its own result.
- **The fields that are allowed** are the list `savedWithoutAgreement` in `checkInRepository.ts`.

## 5. Pull requests

| PR | Content | Sulaman | My working time, estimated | When |
|---|---|---|---|---|
| 1 | Shared helper, error, quit plan, tobacco; register row RF-272 (section 7) | The three texts, toast and line in place; quit plan and tobacco pages | 45 min | After this review |
| 2 | What the app saves by itself | Nothing | 45 min | After PR 1 |
| 3 | Readings, blood sugar, periodic answers | Reading entry, both blood sugar places, weight and waist, Areas to add | 40 min | After PR 1 and the blood pressure storage part |
| 4 | Weekly review, focus, typical day | Review, weekly question in the check-in, focus and area pages; the message for the alcohol question and wheelchair use | 40 min | After PR 1 and drinks on two phones, step 1 |
| 5 | Check-ins, meal and drink logs | Line in the check-in, meal confirmation, no alcoholic drinks offered | 40 min | After PR 4 |

The times leave out Sulaman's work, reviews, GitHub's checks and waiting for the Mac. **Why five:** PRs 4 and 5 wait for the same work and could be one, but the check-in has the only exception to the rule, so it gets its own review. The cost is one more full check. Each PR brings its own screens, so no page says "Try again" where that can't work.

**Other work**

| Work | Where they meet |
|---|---|
| MOB-007 (tables the server refuses) | `appSync.ts` only, in other places. Deletes made without an agreement wait in the queue; MOB-007 must keep them |
| MOB-004 (check-ins and weekly answers send only changed fields) | The same save functions as PRs 4 and 5. RF-250 goes first |
| Drinks on two phones, step 1 | `appSync.ts`, `onboardingServices.ts`, `mealLogStore.ts`, `weeklyReview.ts`, `focusDays.ts`, `foodDayRepository.ts`, and the review and focus pages. It goes before PRs 4 and 5 |
| Blood pressure, storage part | Rewrites much of `healthNumbersRepository.ts` and adds `settleImported` and `answerImported`, which need the check too. It goes before PR 3, which adds the check to all of them |

## 6. Tests

- One table test **in the app, with the app's own repositories**: every save function in all four states (no, never answered, asked again, update first), with the result from section 1. In platform-storage the default knows only "yes" and "not yes". A new save function must be added to it.
- **No save without a decision:** `healthSaves.test.ts` lists every function of the app's repositories as checked, or as one that needs no check and why. The test fails when a function is in no list. Until PR 5 there was a third list, `notYetChecked`; it became empty and is gone.
- For each kind of save in the app: the agreement ends between the tap and the save. Nothing is stored, the right text shows once, the control goes back.
- Each delete, clear and stop works in all four states, removing a focus too.
- A plan whose year has passed can be stopped; another ends by itself after a later "yes".
- Mood, food, sleep and a log without alcohol: saved, not sent, not scored; after a "yes" used and sent.
- After a refused score, today's or a past day's, a deletion is still followed after a "yes".
- Setup's strength, focus, mood and drinks: refused, then saved once after a "yes" (mood and drinks on the same day only). The review loads meanwhile.
- A "no" with a text that is too old shows the "no" text; no country saved and a text that is too old shows "update first".

## 7. Before anyone outside the team

- **RF-272, the note after a delete ends after 7 days.** The note for past scores (section 2) may stay on this phone only and ends 7 days after the delete, also without a "yes" (ruling). It has no date of the delete today, so it needs one. The app removes it at the first start after the 7 days; a note without a date counts from when the app first sees it. It isn't part of these five PRs; PR 1 adds the row to the [register](../process/review-findings-2026-12-05.md).
- **RF-272 is built with PR 2** (`expireScoreChanges`): the date is in the note itself, so no phone migration was needed. It is the check-in day, as past scores go by, so a note is there for all days it can still change. It ends at the first start on the eighth check-in day or later.
- **Counsel's answer,** and the sentence in the agreement that earlier check-ins are used and sent after a "yes" (ruling).
