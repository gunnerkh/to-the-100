# Four short designs for step 3

Hirao, 2 January 2027. **Designs.** Written from the specs and the code on main (903a259f), before anything here was built; no test was run. Since then: the server part of 3b is on main (#665), and RF-212 and RF-214 are built in their own pull requests. Times are plan days, as in the [feature plan](../process/feature-plan-2026-12-26.md), without reviews and Malik's testing.

**Checked by Dr. Fatima on 2 January 2027:** [ruling](../compliance/rulings-2027-01-02-step3.md). Her changes are in this text; the signed texts, the data list and the store forms are in the ruling.

| Part | Recommended | Builds | Time |
|---|---|---|---|
| [1. 3c](#1-3c-saving-activities-and-time-with-people) | One row per confirmed item, in the account, and a way to delete it. Only strength may count in the score | Gunduz, Sulaman | 3 + 2 |
| [2. 3d](#2-3d-coming-back-on-a-new-phone) | Sign in, agreement, download, Home. No new server table | Gunduz, Sulaman | 0.5 + 2 |
| [3. RF-212](#3-rf-212-correcting-yesterdays-drinks-in-the-morning) | A mark "filled in from a log", first on the phone only | Hirao | 1.25 |
| [4. RF-214](#4-rf-214-drinks-logged-before-the-alcohol-answer) | Fill in the last 7 days in the same save as the alcohol answer | Hirao | 1 |
| [3b. RF-267 part 3](#3b-rf-267-part-3-the-mark-goes-to-the-account) | The mark goes to the account with its number, and each logged drink counts once. After RF-214, before accounts for outsiders | Gunduz | 1.25 + 2 |

**Phone database:** only one open pull request may change it at a time. The saved strength days have theirs (#660). Waiting for a number: RF-212, RF-267 part 3, RF-246 and 3c. Each takes the next free number when it opens. RF-212 and RF-267 part 3 both change how `checkInRepository` saves drinks, so they go one after the other: RF-212, RF-214, then RF-267 part 3. RF-214 and 3d need no migration on the phone.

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
| Saved | Day, kind, minutes if given | Day, kind |
| Never saved | The item's name, the sentence, a time of day, MET, tap or voice | The item's name, the sentence, who it was, how long, tap or voice |
| Phone | New table, class `health` | New table, class `health` |
| Account | Yes | Yes, only the person's own rows |
| Export | Phone part and account part | The same |
| Never for | Buddies, AI, events, notifications | The same |

- **The name must go.** The reader returns a text for each item, which can be "dinner with Anna". For people the reader returns only the kind: the prompt says so, and the app drops any text that still comes back. For activities only the kind and the minutes leave the confirm screen.
- **Tap or voice isn't saved,** because nothing uses it. The server's `activities` table requires a source today, so the migration makes it optional and the phone never sends one.
- **One save.** Food, drinks, activities and people of one log are stored in one transaction. Otherwise a second try could save the meal twice.
- **Agreement.** Both need a valid health agreement inside the save (RF-250). Without one, the two sections aren't offered, so a meal is never refused because of a walk.
- **Two phones.** Each row has its own id, so both phones' rows stay. Nothing is joined.
- **Deleting one.** A confirmed log can't be removed today. These rows need it: a list with "Delete" on the Activity page and on the Family and friends page. It opens with the last 4 weeks, and "Show older" goes back to the first row, so **every saved row can be seen and deleted**. "Delete my health information", "Delete my account" and every wipe remove all rows.
- **Deletes after a "no"** (pull request 2; [ruling 1.3](../compliance/rulings-2027-01-02-step3.md#13-conditions-for-saving)). Today the sync pass without a valid health agreement sends only the country and the consent answers (`consentsOnlyOutbox` in `appSync.ts`). It must also send the waiting deletes of `activities` and `people_time`. The main case: someone deletes a row offline, then says "no", and then comes online.
  - **Only deletes.** They go in calls with nothing else in them, because the server refuses a whole call with one save in it. Waiting saves of these tables stay on the phone, and no health table is downloaded. Other health tables: RF-334.
  - **Always as `"op": "update"`,** also when the row still waits as an `insert`. Its save may have reached the server while the reply was lost. Then the row is in the account, and the server refuses a deleted `insert` after a "no". If the row isn't there, the server answers `dropped`, and the phone keeps its empty deleted row and clears the queue entry.
  - **A delete of all health information on another phone** can be the answer to such a call (`health_erased`). The phone then handles it as in a normal pass.
- **Score.** Activity minutes give no points, because recorded workouts already do and the same walk could count twice. Time with people gives no points and never fills in the weekly question; the review may show "You logged time with people on 3 days.", from 1 day on, never "only" or "0 days". No message or idea reacts to little time with people. **Only strength counts:** a day with at least 10 logged minutes is a strength day, if the person didn't answer that week (architecture 5.3.4, H3). Logged minutes of one day are added together. **Logged and recorded minutes are never added to each other,** because they can be the same exercise: the day counts if one of the two alone reaches 10, and it counts once. Without minutes it is never a strength day. This starts together with recorded workouts (2a), not before.

**Trade-off.** Someone who logs a walk sees no change in the score. In return nothing counts twice and no physician has to sign a new points rule. Two tables are more work than one, but a mixed table would need empty columns and weaker checks.

**Files.** Server: a new migration with rollback and pgTAP test. It adds `people_time`; lets a live activity have no MET, no minutes and no source; and adds the new table to the conflict rule, the emptied columns, the health delete and the restore (`private.restored_tables`). Phone: `migrations.ts`, `tombstoneContent.ts`, two repositories, `healthErase.ts`, `appSync.ts`, `snapItems.ts`, `useMealLogs.ts`, `ConfirmView.tsx`, `AddItemView.tsx`, the two area pages.

| Order | Pull request | Who | Time |
|---|---|---|---|
| 1 | Server tables. Live before 2 | Gunduz | 1.5 |
| 2 | Phone tables, sync, export, deletes, also after a "no". Nothing visible | Gunduz | 1.5 |
| 3 | Confirm screen, adding by hand, the two lists with "Delete", the line in the review. Removes `snap.leftOut` | Sulaman, after Halimat's pictures | 1.5 |
| 4 | Logged strength counts, with the switch-on of 2a | Sulaman | 0.5 |

**Tests.** The item's name is nowhere in the phone's database, the queue or the export. A failed save stores nothing, and a second try stores each item once. Two phones log the same walk: two rows, one strength day at most. Each of the deletes, also from the other phone. A "no" between the tap and the save. After a "no": a row deleted offline before it is emptied in the account at the next sync; a waiting save stays on the phone and isn't sent, also when a delete of the same table waits; a row whose save arrived but whose reply was lost is deleted in the account; a deleted row the server never had leaves the queue; no health table is downloaded; a delete on another phone is noticed. A kind this app doesn't know is skipped and kept in the account. Deleting a strength log takes the day away, also for past days (spec 8.1). Minutes missing: saved, never a strength day. 6 logged and 6 recorded minutes: no strength day; 6 and 6 logged: one. A row from a year ago can be found and deleted. No row, queue entry or export says tap or voice. A text that the reader returns for a person is dropped.

**Dr. Fatima: answered** ([ruling 1](../compliance/rulings-2027-01-02-step3.md#1-3c-activities-and-time-with-people))
1. The AI agreement names time with people before version 1.0. Until that text is signed and in the app, the real reader doesn't ask for people. It goes in with 4e.
2. The health agreement needs the purpose "to show me what I log" before version 1.0 (counsel). "Family", "friends" or "a call" is all right.
3. The data list, the privacy policy and "Meals, activities, time with people and extras you logged" on the delete screen change in the pull request that saves the rows.
4. 10 minutes is right for a logged strength day too (physician, with 2a).

**Founder: yes** (2 January 2027, decision 110). Activities and time with people are saved and shown, but give no points, apart from strength.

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
- **No health data before the delete time is known.** The app asks for access to the health app before the download. But it reads, uses and saves nothing from it until it knows when the account last deleted its health information; otherwise deleted days could come back. Main already has this check for its reads (`healthImportFloor.ts`, F15 plan E19 and E20). Every read in this way must go through it.
- **Leaving is never a "no".** Going back, closing the app or losing the connection stores no answer, and the agreement page opens again at the next start.
- **The agreement text** is the one for the country in the account, not for the new phone's region. Nothing is ticked beforehand.
- **Need help** works on every page of this way, also offline.
- **Slow or offline:** the download page has "Try again" and "Answer the questions instead". After a restart the app opens this page again. It never goes to an empty Home.
- **The setup day** becomes the account's first check-in day, or today if there is none. With today's date instead, the app would treat the person as new: no morning questions on the first day, and the first review days later.
- **Not in the account, so not back:** reasons in the person's own words, cigarettes a day from setup, language, reminders, app lock, the country for Need help, units, and the grams of logged drinks. The phone's own permission for notifications has to be given again too.

**Trade-off.** One agreement screen stays, so it isn't "straight to Home" as the spec says. Skipping it would need a download of health data before a "yes" on this phone.

**Files.** `onboardingFlow.ts` (a new step `restore`, not counted in the progress bar), `SignInStep.tsx`, a new `RestoreStep.tsx` with its route, `useOnboarding.ts` and `onboardingStore.ts` (finish with the account's setup day), `appSync.ts` (one answer: waiting, failed, setup done, setup not done). `current_step` is free text, so there is no migration.

| Order | Pull request | Who | Time |
|---|---|---|---|
| 1 | The answer from sync, with tests against the local server. No server change | Gunduz | 0.5 |
| 2 | The step, the page and finishing setup | Sulaman, after Halimat's picture and Seima's texts | 2 |

**Tests.** Health information deleted yesterday, a new phone and 30 days in the health app: nothing from before the delete is read into the app, also when the phone is offline at first. The app is closed on the agreement page: no answer is stored, and the page opens again. A full account: four screens, then Home with the same score as before, apart from Health data the new phone can't read. An account that never finished setup. An account that deleted its health information: wheelchair use is asked again on the Activity page, never in setup. Offline at each step, and a restart on the download page. A "no". No held copy of an empty profile or tobacco answer is sent. The review day stays. Two phones: nothing changes on the first one.

**Dr. Fatima: answered** ([ruling 2](../compliance/rulings-2027-01-02-step3.md#2-3d-coming-back-on-a-new-phone)). The same agreement text may be used. The page must say what "Continue without agreeing" does on the other phones; two signed texts are in the ruling (counsel, with the agreement).

**Founder.** None. Kataoka corrects the promise in the onboarding spec (T6).

## 3. RF-212: correcting yesterday's drinks in the morning

**Problem.** When a log filled in yesterday's number of drinks, the morning check-in leaves the card out, because it counts as answered. So a wrong number from the evening can only be corrected until 04:00.

**What main has.** `planCheckIn` leaves out every answered card for yesterday. `checkInPatchFor` takes an answer as the app's own when it **equals** the logged total, so the person's own "None" after a small drink can be replaced. The drinks card ignores a tap on the number that is already chosen.

**Recommended.** One new column on the phone, `checkins.drinks_from_log`: 1 when the app filled in the number, empty when the person did.

- **Set** only by a save that comes from a log. **Cleared** by every tap on the card, also on the same number, and when another phone's number replaces it.
- **A log may change the number** only if there is no answer or the mark is set. The comparison with the logged total goes.
- **In the morning** "Alcohol yesterday" also shows when the mark is set, with the number chosen. After "Yes" and after "No or rarely". Leaving it changes nothing.
- **A tap on the same number** only clears the mark. No score is worked out again. Nothing is sent until [3b](#3b-rf-267-part-3-the-mark-goes-to-the-account); from then on this tap is sent too.
- **Phone only until 3b:** it isn't sent and not in the export, as for `sleep_cleared`. It goes with the check-in in every delete. When a check-in gets the account's id, the mark moves with it, as the sleep times do.

**Trade-off.** Until 3b another phone doesn't know that the number came from a log. The morning card shows only on the phone with the log, and a drink logged on the other phone doesn't raise the number. Dr. Fatima accepts both for team builds only.
Answers from before the update count as the person's own. That affects team phones for one day.

**Files.** `migrations.ts`, `tombstoneContent.ts`, `checkInRepository.ts`, `types.ts`, `exportLocalData.ts`, `snapItems.ts`, `useMealLogs.ts`, `checkInAnswers.ts` (`planCheckIn`), `useCheckIn.ts`, `DrinksCard.tsx`. Texts: none. Docs: scoring spec 6.8, daily-check-in 4.3.

**Order.** One pull request, before RF-214. Hirao, 1.25 days; Gunduz reviews the storage.

**Tests.** Wine in the evening: the card shows at 08:00 with the number, and not at 12:00. Corrected to 0: stays 0 after another log that day. The same number tapped: the card is gone at the next opening, and a later log changes nothing. A drink under 5 g, then the person's own "None", then wine: "None" stays. Another phone's number clears the mark. "Clear", then a log: filled in again. Two phones create the same day offline: the mark is kept. Each delete.

**Dr. Fatima: answered** ([ruling 3.1](../compliance/rulings-2027-01-02-step3.md#31-rf-212-on-the-phone-only)). Until 3b the mark may stay out of the export (counsel, L9).

## 3b. RF-267 part 3: the mark goes to the account

**Problem.** Read from the code, not run: phone A logs 2 drinks and phone B downloads the 2. B treats them as the person's own answer, so a drink logged on B changes nothing. The day has too few drinks, and Alcohol can get too many points. The old plan for part 3 only decided which of two numbers stays.

**Dr. Fatima ruled** ([3.2](../compliance/rulings-2027-01-02-step3.md#32-rf-267-part-3-send-the-mark-too)): send the mark, before anyone outside the team can have an account. It travels with its number, the person's own answer wins on every phone, and each logged drink counts once.

**How each drink counts once.** A log adds only what it changes in this phone's own total:

`new number = number + round(own grams after) - round(own grams before)`, at most 50

- **Number with the mark,** from any phone: add the difference. **No number:** fill in this phone's own total, as today. **Number without the mark:** change nothing.
- On one phone the result is the same as today. A download replaces the number and never adds, so more syncs can't count a log twice.
- **The log and the number are saved in one transaction.** Today `useMealLogs` writes the number after the log. With a total, the next log repairs a missed write; with a difference it doesn't.
- **Deleting a log** (not possible today) takes off the same difference, never below 0, and only while the mark is set. If the day then has no log left, the filled-in number goes too.
- **The server doesn't add.** A push that is repeated after a lost answer would count twice. It keeps one of two numbers, which is safe to repeat.
- **Small error:** each phone rounds its own grams, so small drinks on two phones can be off by up to about one drink.

**What the server needs.** One migration, live before the phone part: column `checkins.drinks_from_log` (yes or empty), a new version of the trigger `keep_higher_drinks`, the tombstone list, the export, the rollback and pgTAP. The rollback refuses to drop marks without an explicit yes, as the one for the sleep times does. `sync_push` and `sync_pull` don't change. Number, mark and `drinks_by` are always kept or replaced together:

Checked from top to bottom; the first row that fits decides.

| What arrives for a live row | What stays |
|---|---|
| 1. Sent again after a restore (`-2`), and it is the newer row | The arriving number with its own mark. If nothing changed, `drinks_by` stays too |
| 2. Only sleep times (`sleep_only_if_empty`) | Number, mark and `drinks_by` as stored |
| 3. No `drinks_seen` (older app) | The number as decided today. If it is the arriving number, also the same one, it has no mark |
| 4. Same number, without the mark (a tap) | The number, without the mark |
| 5. Same number with the mark, stored without it | The person's own answer. Only the phone that gave the number can set the mark again |
| 6. Another number that this phone didn't change (`drinks_seen` is that number), and this phone didn't give the stored one | The stored one, with or without a mark. So an edited mood on B can't bring back a 2 that the person corrected to 1 on A |
| 7. A lower number with the mark, stored without it, from another phone than the one that gave the stored number | The person's own answer |
| 8. Another number, and the phone had seen the stored one, or gave it itself | The new one, with its own mark or none |
| 9. Another number, not seen | The higher one, with its own mark or none |

- **Row 6 and "a phone never argues with itself" (part 2):** A corrects 3 to 1, the answer to that push gets lost, and A goes back to 3. A still sends "showing 3". The stored 1 is from A itself, so row 8 takes the 3.
- **Small limit of row 6:** B taps the number it was already showing, while A has changed it. The server can't tell this from an edited mood, so A's number stays. B shows it after the sync, and the next tap there wins.
- **Row 9** gives the same result whichever phone syncs first.
- **`fill_night`** (a restored night is filled in) needs no change: it names no number of drinks. The copy from the old database runs with the triggers off and needs no change.
- **Corrected while building (2 Jan, Gunduz): the new app sends `drinks_seen` only when it sends the number of drinks,** always together with the number and the mark. Since RF-312 part 1 a changed mood goes alone, and the trigger leaves the drinks as they are when no number is named. Sleep times alone also go without it (row 2).
- **The food groups of a log** go as `log_good_groups` and `log_limit_groups` (RF-312): only those of the new log. The server adds them to that day's food answers and doesn't store them apart.

**What the phone needs.** `drinks_seen`, the number shown before the first change that isn't sent yet; it is kept until the server has accepted that change. It waits in the outbox with the change, as the food groups of the log do, so `checkins` gets no column for it. A migration adds two columns to the outbox: `server_stamp`, when the server last saved the row before the change, and `changes_after`, the changes that follow once a restored row has been sent again. If the person changes the row while it is being sent, it becomes the number that was sent, because that is what the person saw. After a restore, a row that is sent again goes with `-2`; the waiting change follows with its own `drinks_seen`. Send and receive the mark. A tap on the same number puts the row in the queue. The morning card then shows on every phone that has the mark.

**Download once more.** An older app version drops the marks it downloads and would never get them again. So the phone migration clears the download position of the check-ins, as migration 21 does. What waits to be sent stays. Marks that RF-212 made on a phone before this can get lost, because the account doesn't have them: team phones only.

**Texts.** The mark in both parts of the export. `drinks_seen` stays out of it (Dr. Fatima, ruling 3.2; counsel, L9). Two rows in compliance 3.4, for the mark and for `drinks_seen`, and the signed sentence in the privacy policy. Without a valid health agreement nothing is sent, as for the whole check-in.

**Files.** Server: new migration, rollback, pgTAP, `apps/backend/README.md`. Phone: `migrations.ts`, `checkInRepository.ts`, `foodDayRepository.ts`, `serverRestore.ts`, the check-in part of `platform-sync`, `exportLocalData.ts`, `tombstoneContent.ts`, `useMealLogs.ts`, `snapItems.ts`. Docs: architecture 5.3, scoring spec 6.8.

**Order.** RF-212, RF-214, then the server part, then the phone part. RF-214 builds the shared write that the log uses here. No app without this part may sync once outsiders can have accounts.

**Time.** Gunduz, 3.25 days (his estimate): server 1.25, phone 2. The old part 3 was 1 day. The trigger gets new rules, the restore needs its own, and the number moves into the transaction of the log. RF-212 and RF-214 keep their times.

**Tests**
- 2 logged on A, downloaded on B, 1 logged on B: 3 on both. Still 3 after more syncs and after a repeated push. Then 1 more on A: 4 on both.
- "2" tapped on A over a logged 2, downloaded on B, 1 logged on B: stays 2. The same with the tap on B.
- A corrects 3 to 1, then B changes only the mood before it downloads: stays 1. The same when the number was the person's own.
- A corrects 3 to 1, the answer to that push gets lost, and A goes back to 3: 3.
- An edit while a push is on its way: the edit wins, and a number from the other phone that came in between isn't lowered unseen.
- After a restore: the newer row wins with its own mark, and a filled-in night keeps the mark. Sleep times sent alone keep it too.
- A phone that downloaded the check-ins with the older app has the marks after the update. What waited to be sent is still sent.
- The rollback stops while there are marks, and runs with the explicit yes.
- A number from an app without the mark: a log doesn't change it, and no old mark stays next to it.
- Both log before they sync: the higher number, in both orders.
- "None" tapped on A, and 1 logged on B before B has downloaded it: 1 with the mark on both, whichever phone syncs first. The same with a logged 3 that the person lowers to 1 on A while B, still showing 3, logs 1 more: 4 with the mark. Then "None" tapped on either phone: "None" on both, without the mark.
- A stop between log and number: both or neither. A new install, then a log: added once.
- Random order of logs, taps and syncs on two phones: both end with the same number and mark.
- Health information off: nothing is sent. Each delete, and both parts of the export.

**Limits that stay.** Both phones log before they sync: the higher number, not the sum. That includes this case: both show 2, each adds a drink, both send 3, and it stays 3 instead of 4 (physician). Drinks logged on B before the alcohol question was answered on A aren't filled in (RF-214). The person taps the number that B already shows, after A has changed it and before B has downloaded that: A's number stays until the next tap on B, and it can be the lower one, so Alcohol can get too many points (Dr. Fatima, ruling 3.2, condition 2; physician). On B the person clears A's number and logs a drink before B has synced: A's higher number stays (ruling 3.2, limit 4; physician). On A the person taps the number that came from B's log, or changes it and back, before B has downloaded that: B still has the mark, so a later log on B can raise the number. Until part 3 is built, a download doesn't change that either, because the mark isn't sent.

**Dr. Fatima: answered** (ruling 3.2, condition 2; physician, with the limit above). The person taps "None" or a lower number on A, and logs a drink on B before B has downloaded that answer: the higher number stays, with its mark. The card comes back the next morning, and the next answer the person taps wins again.

## 4. RF-214: drinks logged before the alcohol answer

**Problem.** Someone skips the alcohol question, logs wine, and answers "No or rarely" the next day. The logged day has no drinks answer, so Alcohol gets all 6 points at once.

**What main has.** The grams of each day are in `food_days` on the phone. A log fills in the drinks answer only if the alcohol question was already answered (`fillsDrinksAnswer`). Scoring already handles the rest: with a drink in the last 7 days and fewer than 4 answered days, Alcohol is not measured.

**Recommended.** When the alcohol answer is given or changed, the same transaction also fills in the drinks answers (`applySetupChoicesIn`, which every save of that answer uses).

- **Which days:** today and the 6 before it, with logged alcohol above 0 g on this phone and no drinks answer. Each gets the day's total, rounded as for a log, and the mark of RF-212. All other days stay unanswered.
- **No wrong score in between:** both are stored together, and the check-in is read again before the score is worked out.
- **Saved scores of past days stay** (Dr. Fatima's condition 4). So this save adds nothing to the list of past days to score again, unlike an ordinary check-in answer.
- **Only with a valid health agreement,** checked in the same transaction. Without one neither is stored.
- **Not** when the answer is removed, and not when it arrives from another phone.
- **A log never overwrites an answer it didn't see.** The shared write (`saveAnswers` with `isFromLog`, and this fill-in) writes only if the stored number is empty or has the mark, checked in the same transaction. Otherwise a log could overwrite a number that a download has just stored (Gunduz, review of RF-212).

**Trade-off.** If the person answers on phone B and logged the wine on phone A, nothing is filled in. Dr. Fatima accepted this limit on 26 December. Filling it in when the answer arrives would depend on the order of the download and could add to a day answered on phone B.

**Files.** `setupAnswersRepository.ts`, `onboardingRepository.ts` (passes the rounding function, because storage may not import app code), `checkInRepository.ts` (one shared internal write), `onboardingStore.ts`, `useCheckIn.ts` (reads again). No migration, no texts. Docs: scoring spec 6.8, home-and-pillars.

**Order.** After RF-212, because it needs the mark. Hirao, 1 day. It doesn't start before RF-212 is merged. RF-267 part 3 comes after it and uses its shared write.

**Tests.** A download stores the person's own number between the log and its save: that number stays. Wine yesterday, then "No or rarely": not measured, never 6 points, also not for a moment. The same with "Yes": yesterday is filled in and shows in the morning. A "None" the person tapped stays. 7 days ago: not filled in; 6 days ago: filled in. A stop in the middle: both or neither. Yesterday's saved score is unchanged, also after the next start. A "no" to the agreement between tap and save: nothing is stored.

**Dr. Fatima.** Nothing new. The physician signs it together with RF-211.

## 5. Health rules missing in the release check

Dr. Fatima checked my list of 17 items and added to it: [ruling 4](../compliance/rulings-2027-01-02-step3.md#4-the-release-check-the-17-missing-items). The list now lives only in `apps/mobile/release/signOffGate.ts`, each entry with who must sign. What the pull requests of 3c, 3d and the switch-ons must add is named in the comment there. WHO-5 gets a check of its own, `who5Gate.ts`.
