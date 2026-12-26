# RF-210: the person's answers are really in the account

Gunduz, 26 Dec 2026. **Draft for Hirao and Dr. Fatima; nothing is built.** From reading the code at `ed9f33ed` and `areas-to-add`.

Setup says "So it's safe if you change or lose your phone", but some answers are only on the phone. **Part A** puts them in the account. **Part S** (sleep times) needs a privacy-policy change first. **Part B** (reasons in the person's own words) stays out until Dr. Fatima rules; A and S work without it.

## 1. Each answer

"Health delete" is "Delete my health information". Deleting the account removes every row below from the server, and the phone's database. Everything on the phone is in the export's phone part; everything in the account is in its server part too.

| Answer | Today | Plan: where in the account | Health delete |
|---|---|---|---|
| Alcohol answer; main focus; ticked reasons; vegetable days; "do you know your blood pressure" | Phone | **A:** new table `setup_answers`, fixed choices only | Deleted |
| Cigarettes a day | Phone | **A:** new column `tobacco.cigarettes_per_day` | Deleted |
| Setup weight | Phone | **A:** `periodic_answers`, type `weight`, dated the day setup finished | Deleted |
| Close people from setup | Phone | **A:** `periodic_answers`, type `close_people`, same date. "Not sure" is not copied; the review asks | Deleted |
| Strength days from setup | Already copied once to `weekly_answers`, the week before | No change. "Not sure" is not copied | Deleted |
| Review day | Phone | **A:** new table `review_days` (from which day, which weekday) | Kept: a setting |
| Sleep times the person confirmed | Phone | **S:** new columns `checkins.sleep_start`, `sleep_end` | Deleted |
| Reasons in own words (`reasonOther`) | Phone | **Not sent.** B, only after a ruling | Deleted |
| Alcohol grams and number of logs per day | Phone | Stays: worked out from logs, and "grams never leave the phone" is a ruling (RF-157). A new phone treats those days as unknown, the safe side | Deleted |
| "Not now" in Areas to add, unfinished reviews, one-time marks | Phone (`weekly_review_state`) | Stays. "Not now" is already exported and needs no change; after signing in again a suggestion may return early | Deleted |
| Suggested focus from setup | Phone; an accepted one is already a synced `focus` row | Stays | Deleted |
| App lock, reminder time, Need help country, language | Phone, by decision | Stays | Kept |

Height, groups, purpose, waist, tobacco status and the first check-in already sync.

## 2. Server

- `setup_answers`: one live row per person, a health table. `review_days`: one live row per start day, a setting, so it syncs without the health agreement, like `user_settings`.
- Both use `private.secure_user_table`: row-level security, own rows only. That also registers them for export and account deletion. `setup_answers` gets `erase_with_health = true`. New columns follow their table's existing policies. Nothing goes into the buddy view.
- **Why a new table, not `profile`:** the health delete keeps the `profile` row, so each health column there needs its own trigger, as wheelchair does. A health table is deleted whole, and an old phone can't bring it back.
- `setup_answers` accepts only short ids (letters and digits), so typed sentences are refused by the server as well. The phone's sync record has no field for them, and a test checks that.
- Rollback: drop the new tables and columns; the phone keeps its copy. The server goes live before the phone part. Nothing is tied to one region.

## 3. Phone

- **Migration 20:** the two tables and the tobacco column. Safe to take now: no worktree has a migration 20 or a newer server migration, and 1d hasn't started. `review_days` is also the history RF-201 needs, so 1d may need no migration; if it does, it takes 21.
- **Copying existing answers** happens once, after the first complete download, with the health agreement on (review day: without it). It fills only what the account doesn't have. Weight and close people are skipped if the account has one from that day or later. A health delete cancels the copy.
- **Setup repeated on a new phone:** the account's answers fill the screens. Only what the person changes is sent. The default Sunday is never sent over a saved review day.

**Two phones**

| Data | Which wins |
|---|---|
| `setup_answers` | Only changed answers are sent, so different answers both survive. For the same answer, the last change wins |
| Weight, close people | The newest date; on the same date, the last change |
| Cigarettes a day | Goes with the tobacco answer, last change wins. Counts only for someone who smokes now |
| Review day | Each week uses the latest start day before it |
| Sleep times | As the rest of the check-in. An empty time from an older phone never removes a saved one before the copy is done |

## 4. Texts (drafts for Dr. Fatima, Halimat and Seima)

- Sign-out, always: add language to the settings line. Add: "Some details of your food and drink logs, such as amounts of alcohol, are also saved only on this phone."
- Sign-out, **if the reasons stay on the phone** and the person wrote something: "What you wrote in your own words about why you want to stay healthy is saved only on this phone. If you sign out now, it's deleted. To keep a copy, export your data first."
- Under that text box in setup: "Saved only on this phone." Without it, the "safe if you lose your phone" promise is not true for this text.
- Until S ships, sign-out also names sleep times.
- Agreement off: the existing "saved only on this phone" warning also covers the new answers.

## 5. Questions

**For Dr. Fatima**

1. **Part A:** the agreement says "the answers you give in this app" and "Nothing leaves the phone until you sign in". Is that enough for these answers? The ticked reasons, vegetable days and the blood pressure question are not used in the score; I would store them only to give them back. Yes, or leave them on the phone?
2. **Part S:** compliance 3.4 says confirmed sleep times are phone only, and the Health Connect policy lists them under "On your phone" (its server line does say "when you slept"). May they go to the account, also when the suggestion came from Apple Health or Health Connect? Both texts change before S ships.
3. **Part B:** my advice is to leave the text on the phone: the app never uses it after setup. If you allow it, it gets its own table and pull request, both deletes and the export cover it, and it never goes to logs, AI or buddies.

**For Hirao:** a new table rather than `profile` columns? And `review_days` here, so 1d builds on it?

## 6. Pull requests and time

1. **Server, part A:** tables, column, rollback, database tests for access, both deletes and export.
2. **Phone, part A:** migration 20, sync, one-time copy, sign-out texts, two-phone and upgrade tests. After `areas-to-add`, which changes the same files.
3. **Part S:** server columns, phone sync, policy and compliance text. No phone migration.
4. **Part B:** only if approved.

About 2 hours of my time for 1 to 3, mostly test runs, without reviews. RF-210 closes after 3, with a test on two phones' data: answer everything, sign out, sign in, same answers and same score.
