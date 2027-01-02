# RF-210: the person's answers are really in the account

Gunduz, 26 Dec 2026. **Version 3, after Hirao's review and [Dr. Fatima's ruling](../compliance/rf210-answers-ruling-2026-12-26.md). Built: all of it. Part S (sleep times, section 5) on 27 Dec 2026, with Dr. Fatima's merge conditions.**

Some answers are only on the phone, so a new phone or a sign-out loses them. **Part A** puts the alcohol answer, main focus, setup weight, close people and review day in the account. **Part S** does the same for confirmed sleep times, after its text changes. The person's own words stay on the phone.

## 1. Each answer

Deleting the account removes everything below from the server and the phone. Everything on the phone is in the export's phone part; everything in the account is in its server part too. "Health delete" is "Delete my health information".

| Answer | Today | Where it goes | Health delete |
|---|---|---|---|
| Alcohol answer, main focus | Phone | **A:** new table `setup_answers` | Deleted |
| Setup weight | Phone | **A:** `periodic_answers`, type `weight`, dated the day setup finished | Deleted |
| Close people from setup | Phone | **A:** `periodic_answers`, type `close_people`, same date. "Not sure" isn't copied | Deleted |
| Review day | Phone | **A:** new table `review_days` | Kept: a setting |
| Confirmed sleep times | Phone, until part S | **S:** new columns `checkins.sleep_start`, `sleep_end` | Deleted |
| Strength days from setup | Copied once to `weekly_answers`, the week before | No change | Deleted |
| Cigarettes a day from setup, ticked reasons and own words (vegetable days and the blood pressure question: removed from setup on 2 Jan 2027, decision 106) | Phone | Stays (ruling 1 and 3) | Deleted |
| Alcohol grams and number of logs per day | Phone | Stays (RF-157). A new phone treats those days as unknown, the safe side | Deleted |
| "Not now" in Areas to add, unfinished reviews, one-time marks | Phone, `weekly_review_state` | Stays. "Not now" is already in the export | Deleted |
| App lock, reminder settings, Need help country, language | Phone | Stays | Kept |

## 2. Server

- **`setup_answers`:** one row per answer: `question`, `answer`, with `question` as the key. Phones send whole rows, so one row per answer lets two phones change different answers without losing one. A check accepts only these pairs:
  - `alcohol`: `noOrRarely`, `yes`
  - `main_focus`: `energy`, `sleep`, `stress`, `fitness`, `eating`, `quitSmoking`, `drinkLess`, `notSure`
- **`review_days`:** one row per change: `from_day` (the key) and `day`. A new review day counts from the first one at least 4 days after the last review day (weekly-review.md 2). `from_day` is at most 14 days ahead, so a phone with a wrong clock can't save one that would win for years.
- **Access:** both use `private.secure_user_table`: row-level security, own rows only, registered for export and account deletion. Nothing goes to buddies.
- **Agreement:** both sync only while the health agreement is valid. That is already the rule for every table that isn't listed as an exception, so neither joins that list.
- **Health delete:** `setup_answers` gets `erase_with_health = true`; `review_days` doesn't. A phone that hasn't seen the delete can't send old answers back.
- **Built:** migration `20270106100000_setup_answers_and_review_days`, pgTAP 40, wire records in `platform-sync`. `day` is `sat`, `sun` or `mon`, the days the app offers.
- **Rollback:** drop the tables. Phones keep their rows. The server goes live before the phone part. Nothing is tied to one region.

## 3. Phone

- **Migration 20:** both tables. `setup_answers` joins the health-delete list (`localTableClasses`) and, with the server, both lists of content emptied on delete. `review_days` is a setting there. 1d builds on `review_days`.
- **One-time copy,** after the first complete download, with a valid agreement. In **one transaction** it writes the rows, clears the old setup weight and close people, and sets the mark.
  - It writes only what the account doesn't have. Close people is skipped when the account has an answer from that day or later. **The weight is skipped only when the account has one on the setup day itself** (Hirao, 27 Dec 2026): a newer weight used to drop it, and a number the person can see disappeared from the list and the export. The latest weight still counts, so the score and the low-weight protection don't change. The old value is cleared all the same.
  - An answer the table refuses is left out, so it can't stop the copy of the others on every pass.
  - **Deletions (corrected after Hirao's review):** a deleted row no longer says that it was a weight, so the copy can't tell it from another deleted answer. Two things prevent a deleted weight from coming back: the mark, so the copy runs only once, and clearing the setup value in the same transaction when the person deletes that weight. **Built with the list of weights (1e-2, 27 Dec 2026):** only the weight from setup itself clears it: the same value on the setup day, or "From setup" in the list. Another weight deleted before the copy leaves it, and it is still copied. A screen that still shows "From setup" after the copy deletes the copied row in the same transaction as the setup value. A health delete clears the setup value already.
- **Sign-out check (Dr. Fatima, ruling 4.2).** The main focus is asked before the health agreement, so someone can choose one and then decline. `heldLine` must show when the only thing still held on the phone is a main focus, an alcohol answer, or a review day other than Sunday. Once the line about score answers is gone, a setup weight or close people too. One test for each. A review day changed in Me with the agreement off counts as held too: it is never sent. **No build for anyone outside the team before Part A contains the main focus and the review day.**
- **Review day, rules for the phone (Hirao, 26 Dec 2026):**
  - It ignores rows whose `from_day` is more than 14 days ahead, and deletes them when the person picks a day again.
  - A new choice never gets a `from_day` before the latest valid row, or the older row would win. Built: `change` saves the entry and deletes every row that starts later, in one transaction.
  - **The first row is the day from setup**, dated the day setup finished; earlier weeks use it too. A one-time copy writes it after the first complete download, with a valid agreement. A change made before that writes it in the same transaction. The date is the setup day and not a fixed one, so the default Sunday of a second phone never lands on the first phone's row.
  - An account that has a review day keeps it, also one only a newer app knows.
- **A choice this app doesn't know** (a newer app's; `toSetupAnswerSyncRecord` drops the row):
  - The older app must not send its own older answer over the newer one. A choice the person makes on this phone after that download does win, also before the copy (Hirao's review of part 1). The same goes for the review day.
  - After an app update it must download `setup_answers` again. Built: `unparkAfterUpdate` clears the download position of both tables once when the app version or the recorded commit changes.
- **A refused row** (`invalid`): the phone must handle it, for example a `from_day` too far ahead. It must not stay as the chosen review day while the account never gets it. Built: after the third refusal the row leaves the phone, and `review_days` is downloaded from the start.
- **After the copy** the screens and the score read the rows. The setup state never holds these four answers again, so an old screen can't bring one back. Agreement off: the answers stay where they are and work as today.
- **No date for the weight or close people** (no setup date and no check-in): the copy waits.
- **Setup repeated on a new phone:** the account's answers fill the screens, and only what the person changes is sent. The default Sunday never replaces a saved review day, and Skip isn't a choice; a day the person picks is a change from the coming weeks on. No weight shows until "Hide my weight numbers" has been downloaded.

| Two phones change | Which wins |
|---|---|
| The same setup answer | The last change |
| Weight, close people | The newest date; on the same date, the last change |
| Review day | Each week uses the latest `from_day` before it. For the same `from_day`, the last change |
| Sleep times (S) | The last change, both times together. Clearing them is a change too. An older phone never removes a saved one. For times from before the update, the account's win |

### The three alcohol questions (2f)

Built 27 Dec 2026 with Hirao's six rules. [Design](../design/alcohol-questions.md#3-changing-and-removing). Server: `20270117100000_alcohol_questions`, first. Phone: migration 26.

- **Rows:** `alcohol_days`, `alcohol_usual` and `alcohol_most` in `setup_answers`, with fixed answers. They follow the rules above, except where this list says otherwise.
- **Migration 26** rebuilds `setup_answers` with the longer list. Rows and waiting changes stay. It clears the download position of the setup answers, because an older app left out these rows. It also sets `fullPull.setup_answers`: only a full download removes rows the server no longer has (as in RF-238).
- **No row means not answered.** Once the one-time copy is made, only the rows count, never an answer still in memory. This goes for all setup answers.
- **What deletes a row:** "Clear" deletes one, "No or rarely" all three in the transaction that saves it, also when the alcohol row already says so. After setup, changing "No or rarely" to "Yes" deletes the unanswered ones too: another phone's late answers may be saved here before the clean-up below could run, and would count again. In setup it doesn't. Skip in setup and declining the health agreement never do, also after a "No or rarely" that failed to save.
- **Quick taps and failed saves:** the app remembers a delete until it is stored. "No or rarely" and then "Yes" straight after it still deletes the three. Skip and declining cancel a delete that wasn't saved, also when "Yes" follows. In Profile a failed "No or rarely" is not remembered: the page says it wasn't saved, and the old answers stay.
- **The copy** sends the three only when the alcohol answer is "Yes". The account's alcohol answer counts before the one on the phone.
- **Clean-up.** A phone that was offline can send its three answers after another phone saved "No or rarely". So after a complete pull that held nothing back, with a valid agreement, the app deletes any of the three that are left without "Yes", also in the account. Not while the account's alcohol answer is one this app doesn't know, or while a "Yes" still waits in `onboarding_state`. It runs after the copy had its turn, because the copy may bring this phone's "Yes". If the copy had to wait, for example while setup isn't finished, the clean-up still runs under the same conditions; only a copy that failed stops it. If the pull held rows back and some are left, it asks for one more pass.
- **Setup on a second phone** shows the account's answers and saves them with its own. Before the copy, an answer that is the same as the account's row is not kept in `onboarding_state`: otherwise the copy would send it again after another phone cleared it. A different answer is the person's own and stays.
- **Known limit of the clean-up (RF-246, for team builds only).** It looks only at the alcohol answer as it is now. If one phone says "No or rarely" and then "Yes" while another is offline with new answers, those count again once they arrive, also when they are older than the "No or rarely". This is the rule for every answer: the last one to reach the account counts, and phone clocks are never compared (architecture 5.3). The answers are shown in Profile, where the person can change or clear them, and they never change the score. An answer to a row that "No or rarely" deleted stays deleted.
- **An answer only a newer app knows** to one of the three is never stored by this app. If this phone has a row of it with an earlier answer, that answer stays here, and "Clear", "No or rarely" and the clean-up delete the row, also in the account. Without such a row this app can't delete it; an app that knows the answer does.

## 4. Score: setup weight and close people get a date

**Built, in its own pull request.** Before it, these two counted forever: the score used the setup value whenever no newer answer was valid.

- **Both become dated answers** from the day setup finished, also before the copy. Weight counts for 90 days and close people for 6 months, as for review answers. After that the area is **not measured**, never 0.
- **Setup date not known:** the first check-in day, never today. With no check-in either, they don't count (`setupDayFor`).
- **"Why your score moved"** gives the month of the answer as the reason. Scores saved for past days don't change.
- **Low-weight protection, same pull request:** it uses the last known weight, however old. The three places that check it (`useFocusOffer`, `areaDetail`, `useFirstScore`) share one function (`hasLowWeight`), and the last weight is read without a time limit. This also closes the same gap for weights typed in the review. A deleted weight isn't used.
- The scoring spec, its tests, the config's release notes and compliance 6.3 say this. No points or limits change.
- **Areas to add** (branch `areas-to-add`) must use the same expiry for the setup weight and close people: `useAreaAnswers` counts any setup weight as "has weight", and has no expiry date for setup answers. The second of the two to merge fixes it.

## 5. Part S

**Built 27 Dec 2026.** Only times the person confirmed, never a suggestion or a record from Apple Health or Health Connect, and only with a valid health agreement.

**Server** (migration `20270108200000_checkin_sleep_times`, pgTAP 43): `checkins.sleep_start` and `sleep_end`, the marker `sleep_only_if_empty` and `sleep_cleared` (both below). Both or neither, end not before start, at most 25 hours (the day the clocks go back), and the night ends on the check-in's day in some time zone. Access, agreement, both deletes, the export and emptying on delete are those of `checkins`. No buddy view or function reads them. It goes live before the phone part.

**Empty or unknown.** `sync_push` changes only the fields a record names:

| The phone sends | Meaning | The account |
|---|---|---|
| Both times | Confirmed or changed here | Takes them |
| Both `null` | Cleared here on purpose | Clears them, and the other phones follow |
| Neither field | An older app, or this phone didn't change them | Keeps what it has |
| Both times and `sleep_only_if_empty: true` | Confirmed before the update; the last download showed none (RF-227) | Takes them only if it still has none and the person didn't clear that night |

So a new mood on a phone that hasn't heard of a new time doesn't put the old time back.

**The marker (RF-227).** A trigger on `checkins` reads it once the row is locked, so times that another phone saved a moment ago count. It then empties the marker: it is never stored and isn't in the export. `sync_push` is unchanged. An older app never sends it.

**A cleared night (RF-227).** The same trigger sets `sleep_cleared` when a night that had times loses them, and empties it when times are saved again. A phone can set it too (`true`, with empty times), because after a restore the server may have lost the night (RF-231, architecture 5.3.12); it can't take it away. Times with the marker leave such a night empty. The phone reads it: its own older times for that night go, and it doesn't send them again. Without that it would send them after every answer. The column isn't in the export.

**Phone** (migration 21): `checkins.sleep_sync` says what the account knows of a row's times.

| Value | Meaning |
|---|---|
| 0 | The account has the same, or there never were any |
| 1 | Changed here and not sent yet |
| 2 | Confirmed before the update, or the server lost the columns (a rollback). Compared when the account's copy arrives: the account's times win, a night cleared there stays empty, and if it never had any, these are sent |

- The migration marks times from before with 2 and clears the download position of the check-ins, so they are downloaded again once. When that shows times the account doesn't have, the app queues only those times with the marker, never the mood or other answers, and asks for one more pass. The night stays at 2 until the server answers. A new time given meanwhile goes as an ordinary change. Another answer given meanwhile goes first, and the times follow. Signing out runs it too, within the same time limit as the first pass.
- **An answer saved while the times are being sent** leaves them out of its own record once the phone has the server's answer and that answer shows the times (`markSent`). So after an answered push the same times don't go again and can't replace a newer change from another phone. **If the answer is lost** (no connection, or the app stops), the phone sends the same change again, times and other answers. A change that another phone saved in between is then replaced. Every synced answer works this way (last write wins, architecture 5.3).
- **An answer saved while the phone handles what the server sent:** the reads and writes around one server answer are one transaction on the phone (`inTransaction`), so the answer comes before or after all of it. Before, it could be lost between two steps, on the phone and in the account. This was so for every answer, not only sleep times.
- **Server rollback:** the first live check-in that arrives without the two fields marks every night on the phone with 2, not only its own. **The rollback file refuses while there are confirmed sleep times**, so it is only for a server without real ones; otherwise write a new migration. Whoever accepts the loss sets `tothe100.accept_sleep_time_loss` in the same session. Check-ins with times then get a new `updated_at`, so a phone that syncs gets them again, is marked, and warns at sign-out. Not covered in that case: a sign-out before that download (new rows are held back for 10 seconds), a phone with health information off or offline, and a night cleared just before, which can come back from a phone that hadn't heard of it (`sleep_cleared` goes with the other columns). Bringing the columns back needs the steps in the rollback file.
- **Sign-out line:** "The sleep times you confirmed" shows only while a time on this phone isn't in the account yet (1 or 2). With health information off that is every time not sent before, so this line names them and `heldLine` doesn't.
- **Times the server would refuse** (a clock change can give an end before the start) are sent as empty, or the whole check-in would be refused. They stay on the phone until the account's copy arrives. The score doesn't count them.
- **Health delete on another phone:** waiting times are refused, then erased with the rest.
- **Carried times** (`carry.checkins.<day>`, RF-114): when they land on the account's check-in and it has none, they are sent from there. The carry entry itself is never sent.
- **Time zones:** both are moments in time, so the hours slept stay right after travel or a clock change. The clock times shown follow the phone's time zone, as before.
- **Saved scores:** a downloaded time doesn't change the saved score of a past day (RF-219). Yesterday still takes late sleep and check-ins, as before.
- **Known limit, only while a second phone still has the old app:** its times for a night were never sent. If both phones have a time, the account's wins, even when the one on the old app was confirmed later. A night the first phone cleared stays empty, even when the second phone's time was confirmed later, but only if the first phone's times had reached the account: when they were saved and cleared before a sync, the account never had any and the second phone's time goes up.

## 6. Texts

- Sign-out lines: ruling 4, word for word. The line on setup answers shows only when one of them was answered. The line "until Part A" goes away with that part. The sleep line stays, only while a time isn't in the account yet (section 5).
- "Saved only on this phone." stands under the text box in setup.
- The save screen (ruling 5) changes already in the language pull request.
- The lawyer lists, compliance 3.4 and L13 change with each part (ruling 6). The new agreement text is needed before anyone outside the team gets a build.
- **For Halimat (1e):** the setup weight now has a real date, so the list of weights can show it instead of "From setup". Settled 27 Dec 2026: the copied weight shows its date; "From setup" shows only until the copy ([Profile 6](../design/profile.md#6-weights-and-waists)). No source column.

## 7. Pull requests and time

1. **Score** (section 4). No migration, so it can go first.
2. **Server, part A:** tables, rollback, database tests for access, agreement, exact choices, both deletes and export.
3. **Phone, part A:** migration 20, sync, copy, sign-out texts, lawyer lists; tests for upgrade, two phones and a stopped copy. After `areas-to-add`.
4. **Part S.** Migration, phone migration 21, tests for two phones and the closing test below.

About 2 to 3 hours of my time, mostly test runs, without reviews. RF-210 closes after 4, with this test: answer everything, sign out, sign in, same synced answers and same score.
