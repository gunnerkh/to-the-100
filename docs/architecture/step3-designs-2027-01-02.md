# Four short designs for step 3

Hirao, 2 January 2027. **Designs only, nothing here is built.** Written from the specs and the code on main (903a259f); no test was run. Times are plan days, as in the [feature plan](../process/feature-plan-2026-12-26.md), without reviews and Malik's testing.

| Part | Recommended | Builds | Time |
|---|---|---|---|
| [1. 3c](#1-3c-saving-activities-and-time-with-people) | One row per confirmed item, in the account, and a way to delete it. Only strength may count in the score | Gunduz, Sulaman | 1.5 + 3.5 |
| [2. 3d](#2-3d-coming-back-on-a-new-phone) | Sign in, agreement, download, Home. No new server table | Gunduz, Sulaman | 0.5 + 2 |
| [3. RF-212](#3-rf-212-correcting-yesterdays-drinks-in-the-morning) | A mark "filled in from a log", on the phone only | Hirao | 1.25 |
| [4. RF-214](#4-rf-214-drinks-logged-before-the-alcohol-answer) | Fill in the last 7 days in the same save as the alcohol answer | Hirao | 1 |

**Phone database:** only one open pull request may change it at a time. Waiting for a number: the saved strength days (step 2), RF-212, RF-267 part 3, RF-246 and 3c. Each takes the next free number when it opens. RF-212 and RF-267 part 3 both change how `checkInRepository` saves drinks, so they go one after the other. RF-214 and 3d need no migration.

## 1. 3c: saving activities and time with people

**Problem.** The AI reader already finds activities and time with people, but the app can't store them and says "we left that out". The account has an `activities` table that no phone uses, and nothing for time with people.

**What main has**
- Kinds (`core-ai-extraction/src/taxonomy.ts`): walk, cycling, housework, gardening, swimming, strength, other; and family, friends, call.
- Server table `activities`, with row-level security, export, both deletes, date and row limits. Every live row there needs a MET value and minutes.
- In `core-scoring`, a place for logged strength days (`strengthLoggedDays`), always empty today.
- `savedSections` in `snapItems.ts`, with a note on what 3c must change.

**Recommended.** One row per confirmed item, in two tables with the same shape.

| | `activities` | `people_time` (new) |
|---|---|---|
| Saved | Day, kind, minutes if given, source (`tap` or `voice`) | Day, kind, source |
| Never saved | The item's name, the sentence, a time of day, MET | The item's name, the sentence, who it was, how long |
| Phone | New table, class `health` | New table, class `health` |
| Account | Yes | Yes, only the person's own rows |
| Export | Phone part and account part | The same |
| Never for | Buddies, AI, events, notifications | The same |

- **The name must go.** The reader returns a text for each item, which can be "dinner with Anna". Only the kind may leave the confirm screen.
- **One save.** Food, drinks, activities and people of one log are stored in one transaction. Otherwise a second try could save the meal twice.
- **Agreement.** Both need a valid health agreement inside the save (RF-250). Without one, the two sections aren't offered, so a meal is never refused because of a walk.
- **Two phones.** Each row has its own id, so both phones' rows stay. Nothing is joined.
- **Deleting one.** A confirmed log can't be removed today. These rows need it: a list of the last 4 weeks with "Delete", on the Activity page and on the Family and friends page. "Delete my health information", "Delete my account" and every wipe remove all rows.
- **Score.** Activity minutes give no points, because recorded workouts already do and the same walk could count twice. Time with people gives no points and never fills in the weekly question; the review may show "You logged this on 3 days". **Only strength counts:** a day with at least 10 logged minutes is a strength day, if the person didn't answer that week (architecture 5.3.4, H3). A day that is also recorded counts once. This starts together with recorded workouts (2a), not before.

**Trade-off.** Someone who logs a walk sees no change in the score. In return nothing counts twice and no physician has to sign a new points rule. Two tables are more work than one, but a mixed table would need empty columns and weaker checks.

**Files.** Server: a new migration with rollback and pgTAP test. It adds `people_time`; lets a live activity have no MET and no minutes; and adds the new table to the conflict rule, the emptied columns, the health delete and the restore (`private.restored_tables`). Phone: `migrations.ts`, `tombstoneContent.ts`, two repositories, `healthErase.ts`, `appSync.ts`, `snapItems.ts`, `useMealLogs.ts`, `ConfirmView.tsx`, `AddItemView.tsx`, the two area pages.

| Order | Pull request | Who | Time |
|---|---|---|---|
| 1 | Server tables. Live before 2 | Gunduz | 1.5 |
| 2 | Phone tables, sync, export, deletes. Nothing visible | Sulaman | 1.5 |
| 3 | Confirm screen, adding by hand, the two lists with "Delete", the line in the review. Removes `snap.leftOut` | Sulaman, after Halimat's pictures | 1.5 |
| 4 | Logged strength counts, with the switch-on of 2a | Sulaman | 0.5 |

**Tests.** The item's name is nowhere in the phone's database, the queue or the export. A failed save stores nothing, and a second try stores each item once. Two phones log the same walk: two rows, one strength day at most. Each of the deletes, also from the other phone. A "no" between the tap and the save. A kind this app doesn't know is skipped and kept in the account. Deleting a strength log takes the day away, also for past days (spec 8.1). Minutes missing: saved, never a strength day.

**Dr. Fatima**
1. **AI agreement.** "What it reads" names foods, drinks, activities and lab numbers, **not time with people**, although the reader already looks for it. My proposal: add "time with people" to the text before version 1.0, together with 4e. So far there are only test texts and no real AI company, so nobody outside the team is asked twice. Until the text is signed, the real reader must not ask for people.
2. Does the health agreement cover time with people, and is "family, friends or a call" acceptable without naming anyone?
3. The rows for the data list (compliance 3.4), the privacy policy and the store forms.
4. Is 10 minutes right for a **logged** strength day too? (physician, with 2a)

**Founder.** Is it all right that activities and time with people are saved and shown, but give no points, apart from strength? I recommend yes.

## 2. 3d: coming back on a new phone

**Problem.** "I already have an account" signs the person in and then asks all of setup again. The [onboarding spec](../design/onboarding.md) promises Home right after sign-in.

**What main has**
- Everything setup needs comes back from the account: profile, tobacco, alcohol, main focus, weight, close people, review day, check-ins and scores.
- Answers from the account fill the setup screens, and finishing setup never clears one (`complete` in `useOnboarding.ts`).
- After sign-in the app already reads the account's agreement decisions (`readConsentPosition`), and it knows when the first full download has finished (`hasFinishedFirstPull`).
- **Nothing is downloaded before a "yes" on this phone.** So the agreement can't be skipped.

**Recommended.** A short way: **sign in, health agreement, connect the health app, "Getting your information", Home.**

- **How the app knows that setup was done:** after the first full download the account has a live `profile` row. Finishing setup always creates it. No new server column.
- **No such row:** setup goes on as today, with the account's answers filled in.
- **"Continue without agreeing":** nothing can be downloaded, so setup goes on as today. This "no" also counts for the person's other phones, as today.
- **Slow or offline:** the download page has "Try again" and "Answer the questions instead". After a restart the app opens this page again. It never goes to an empty Home.
- **The setup day** becomes the account's first check-in day, or today if there is none. With today's date instead, the app would treat the person as new: no morning questions on the first day, and the first review days later.
- **Not in the account, so not back:** reasons in the person's own words, cigarettes a day from setup, language, reminders, app lock, the country for Need help, units, and the grams of logged drinks. The phone's own permission for notifications has to be given again too.

**Trade-off.** One agreement screen stays, so it isn't "straight to Home" as the spec says. Skipping it would need a download of health data before a "yes" on this phone.

**Files.** `onboardingFlow.ts` (a new step `restore`, not counted in the progress bar), `SignInStep.tsx`, a new `RestoreStep.tsx` with its route, `useOnboarding.ts` and `onboardingStore.ts` (finish with the account's setup day), `appSync.ts` (one answer: waiting, failed, setup done, setup not done). `current_step` is free text, so there is no migration.

| Order | Pull request | Who | Time |
|---|---|---|---|
| 1 | The answer from sync, with tests against the local server. No server change | Gunduz | 0.5 |
| 2 | The step, the page and finishing setup | Sulaman, after Halimat's picture and Seima's texts | 2 |

**Tests.** A full account: four screens, then Home with the same score as before, apart from Health data the new phone can't read. An account that never finished setup. An account that deleted its health information: wheelchair use is asked again on the Activity page, never in setup. Offline at each step, and a restart on the download page. A "no". No held copy of an empty profile or tobacco answer is sent. The review day stays. Two phones: nothing changes on the first one.

**Dr. Fatima.** May the same agreement text be used for someone who already said yes on another phone? And must the page say that "Continue without agreeing" turns health information off on the other phones too?

**Founder.** None. Kataoka corrects the promise in the onboarding spec (T6).

## 3. RF-212: correcting yesterday's drinks in the morning

**Problem.** When a log filled in yesterday's number of drinks, the morning check-in leaves the card out, because it counts as answered. So a wrong number from the evening can only be corrected until 04:00.

**What main has.** `planCheckIn` leaves out every answered card for yesterday. `checkInPatchFor` takes an answer as the app's own when it **equals** the logged total, so the person's own "None" after a small drink can be replaced. The drinks card ignores a tap on the number that is already chosen.

**Recommended.** One new column on the phone, `checkins.drinks_from_log`: 1 when the app filled in the number, empty when the person did.

- **Set** only by a save that comes from a log. **Cleared** by every tap on the card, also on the same number, and when another phone's number replaces it.
- **A log may change the number** only if there is no answer or the mark is set. The comparison with the logged total goes.
- **In the morning** "Alcohol yesterday" also shows when the mark is set, with the number chosen. After "Yes" and after "No or rarely". Leaving it changes nothing.
- **A tap on the same number** only clears the mark. Nothing is sent and no score is worked out again.
- **Phone only,** like the grams of the log: it isn't sent and not in the export, as for `sleep_cleared`. It goes with the check-in in every delete. When a check-in gets the account's id, the mark moves with it, as the sleep times do.

**Trade-off.** Another phone doesn't know that the number came from a log, so the morning card shows only on the phone with the log. Sending the mark would tell the account how each number was entered, for a small gain.
Answers from before the update count as the person's own. That affects team phones for one day.

**Files.** `migrations.ts`, `tombstoneContent.ts`, `checkInRepository.ts`, `types.ts`, `exportLocalData.ts`, `snapItems.ts`, `useMealLogs.ts`, `checkInAnswers.ts` (`planCheckIn`), `useCheckIn.ts`, `DrinksCard.tsx`. Texts: none. Docs: scoring spec 6.8, daily-check-in 4.3.

**Order.** One pull request, before RF-214. Hirao, 1.25 days; Gunduz reviews the storage.

**Tests.** Wine in the evening: the card shows at 08:00 with the number, and not at 12:00. Corrected to 0: stays 0 after another log that day. The same number tapped: the card is gone at the next opening, and a later log changes nothing. A drink under 5 g, then the person's own "None", then wine: "None" stays. Another phone's number clears the mark. "Clear", then a log: filled in again. Two phones create the same day offline: the mark is kept. Each delete.

**Dr. Fatima.** May the mark stay out of the export, as the one for removed sleep times? Is the limit with two phones acceptable?

## 4. RF-214: drinks logged before the alcohol answer

**Problem.** Someone skips the alcohol question, logs wine, and answers "No or rarely" the next day. The logged day has no drinks answer, so Alcohol gets all 6 points at once.

**What main has.** The grams of each day are in `food_days` on the phone. A log fills in the drinks answer only if the alcohol question was already answered (`fillsDrinksAnswer`). Scoring already handles the rest: with a drink in the last 7 days and fewer than 4 answered days, Alcohol is not measured.

**Recommended.** When the alcohol answer is given or changed, the same transaction also fills in the drinks answers (`applySetupChoicesIn`, which every save of that answer uses).

- **Which days:** today and the 6 before it, with logged alcohol above 0 g on this phone and no drinks answer. Each gets the day's total, rounded as for a log, and the mark of RF-212. All other days stay unanswered.
- **No wrong score in between:** both are stored together, and the check-in is read again before the score is worked out.
- **Saved scores of past days stay** (Dr. Fatima's condition 4). So this save adds nothing to the list of past days to score again, unlike an ordinary check-in answer.
- **Only with a valid health agreement,** checked in the same transaction. Without one neither is stored.
- **Not** when the answer is removed, and not when it arrives from another phone.

**Trade-off.** If the person answers on phone B and logged the wine on phone A, nothing is filled in. Dr. Fatima accepted this limit on 26 December. Filling it in when the answer arrives would depend on the order of the download and could add to a day answered on phone B.

**Files.** `setupAnswersRepository.ts`, `onboardingRepository.ts` (passes the rounding function, because storage may not import app code), `checkInRepository.ts` (one shared internal write), `onboardingStore.ts`, `useCheckIn.ts` (reads again). No migration, no texts. Docs: scoring spec 6.8, home-and-pillars.

**Order.** After RF-212, because it needs the mark. Hirao, 1 day. It doesn't start before RF-212 is merged.

**Tests.** Wine yesterday, then "No or rarely": not measured, never 6 points, also not for a moment. The same with "Yes": yesterday is filled in and shows in the morning. A "None" the person tapped stays. 7 days ago: not filled in; 6 days ago: filled in. A stop in the middle: both or neither. Yesterday's saved score is unchanged, also after the next start. A "no" to the agreement between tap and save: nothing is stored.

**Dr. Fatima.** Nothing new. The physician signs it together with RF-211.

## 5. Health rules missing in the release check

`apps/mobile/release/signOffGate.ts` lists eight items. These are missing. The list only; the change is a pull request of its own. Self-harm lists, translations, agreement texts and the support address have their own checks and aren't repeated here.

| # | Missing | Who must sign |
|---|---|---|
| 1 | RF-211 and RF-214: logged drinks fill in the answer after "No or rarely"; a day's total under 5 g counts as "None" | Physician |
| 2 | RF-212 and RF-214, not built | The fix |
| 3 | RF-267 part 3, not built: a lower number of drinks from another phone | The fix, before accounts |
| 4 | RF-146, RF-147: when "An alcohol-free day" is offered, and the safety note with its wording and its 6 to 7 days; which other ideas show when we don't know how much someone drinks | Physician |
| 5 | Alcohol limits and heavy days (scoring spec 13, item 4) and the sizes of a standard drink | Physician; the founder if a value changes |
| 6 | Low-weight protection: limits 18.5 and 22, the last known weight, a deleted low weight, no extra line at a very low weight, and weights with a wrong date (RF-277, RF-279, RF-286) | Physician |
| 7 | BMI bands, also from age 65 (item 3) | Physician |
| 8 | The "Is this right?" limits for height, weight and waist | Physician |
| 9 | Limits and safety lines for typed blood pressure, blood sugar and cholesterol | Physician |
| 10 | Which reading counts (item 11), and that a reading from the health app without an answer is skipped (item 13) | Physician |
| 11 | RF-285: how long the tobacco answer counts, "Yes" without a limit, and the points for vaping (item 5) | Physician |
| 12 | Food groups and salt (item 6), sleep regularity without a watch (item 9) and every other value marked provisional | Physician |
| 13 | Questions about close people, conversations and purpose (item 7) | Mental-health advisor |
| 14 | Meal photos while weight numbers are hidden | Mental-health advisor |
| 15 | The Need help? page, its crisis lines and its test cases | Mental-health advisor |
| 16 | RF-250: check-ins made after a "no" are used and sent after a later "yes" | Counsel |
| 17 | How we make sure that users are adults | Counsel, with Kataoka |

**Added by the pull request that switches them on:** blood pressure from the health app without a warning at a very high number (physician, counsel); past days that keep points from workouts, and saved strength days (physician); logged strength days of 3c (physician).
