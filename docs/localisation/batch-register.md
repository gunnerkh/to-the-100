# Native review batches: register

| | |
|---|---|
| Owner | Seima (localisation). Kataoka reads it for the founder list; the founder sends batches |
| Started | 6 December 2026 (review sprint RF-48, Seima S-07) |
| Rule | **Update this table in the same PR as any change to a batch or to the AZ/JA text a batch covers.** A batch is sent only when its Dr. Fatima column says "passed" or "not needed" |
| Related | [Glossary](../process/glossary.md), [string inventory](string-inventory.md), [review findings](../process/review-findings-2026-12-05.md) RF-46 to RF-48, [status, founder list](../process/status.md) |

## How to read it

- **Dr. Fatima:** Dr. Fatima's written check of the **AZ/JA** health-wording rows (not the English sign-off, which comes before translation). "Not needed" only when the batch has no HW rows. "No written check found" means I looked in `docs/compliance` on 6 Dec and found nothing for that batch; it doesn't mean Dr. Fatima objected.
- **Sent / answered:** to and from the two paid native reviewers (decision 33). **"Ready to send"** means it may go but hasn't gone. **"Sent" with a date** goes in only after the founder has sent it. The reviewers were contracted on 16 Dec ([status](../process/status.md), founder item 7).
- **Applied:** whether the batch's "Proposed" AZ/JA is in `az.ts` / `ja.ts` (or `snap.ts` for dishes).
- **Current text:** whether the AZ/JA a reviewer would see in the batch still matches the files. If not, re-check the rows against the files before sending, or reviewers will comment on old text.

## Register

| Batch | Date | Rows | Covers | Dr. Fatima (AZ/JA) | Sent | Answered | Applied | Current text | PR |
|---|---|---|---|---|---|---|---|---|---|
| [1](native-review-batch-1.md) | 29 Nov | 158 | App name, tabs, health data check, and proposals for the screens then being built; reviewer brief | No written check found | No | No | 56 rows were already in the files; the 102 proposals went in as screens were built, not re-checked row by row | Not checked since 29 Nov: re-check before sending. **Out of date (Seima, 23 Dec):** rows 134 and 141 (paywall); row 136 is replaced by batch 2 row 154 | Merged in #24-#29 |
| [2](native-review-batch-2.md) | 29 Nov | 311 | Onboarding, paywall, permissions, Need help | Partly: rows 90, 110 (Why we ask, [crisis-and-paywall-review 6.3](../compliance/crisis-and-paywall-review.md)) and row 261; the RF-03 lines re-checked 6 Dec (#218) | No | No | 149 rows were in the files; proposals went in with the screens, not re-checked row by row | Not checked since 29 Nov: re-check before sending. Rows 249-251 replaced by batch 20 (23 Dec). **Rows 255-272 replaced by batch 31 (27 Dec): don't review them.** **Out of date (Seima, 23 Dec):** rows 159, 170-177, 188 and 189 (paywall). Missing: "You can cancel any time in Me → Plan and family." | #34 |
| [3](native-review-batch-3.md) | 30 Nov | 225 | Snap or say, AI messages, sign-in, 4 Need help lines, Home | No written check found | No | No | Mostly. **Re-checked 14 Dec:** not applied are AZ rows 74, 122, 125, 131, 150 and JA rows 34, 64, 65, 85, 86, 93, 100, 114, 131, 150 (two team decisions in 13.4 and Dr. Fatima's points in 13.3 still open) | **No (re-checked 14 Dec, batch 3 section 0):** row 36 key removed (RF-05); rows 211-213 English and AZ/JA changed to ICU plurals (1 Dec); proposed glossary IDs G91-G93 clash with the glossary's G91-G96; `snap.unavailable.line` and `home.review.finish` are in no batch. The other 222 rows' English is unchanged | #62; re-check in Seima's PR 3 |
| [4](native-review-batch-4.md) | 2 Dec | 98 | Health-off, both deletes, app lock, Day 1 and Smoke-free lines (all deletion rows also LEGAL) | No written check found for the batch; the delete-account rows were later re-checked through batch 7 (4 Dec) | No | No | Yes: every "AZ now" / "JA now" matches the files. The only proposed fixes (rows 72, 74, 85, AZ «…») wait for Q7 (G109) by design | **Don't send row 74:** replaced by batch 21 row 17 (23 Dec, RF-145). The rest: **ready (re-checked 14 Dec, batch 4 section 0):** English unchanged for all 98 rows; no glossary clash. Rows 93, 94, 98 stay superseded by batch 5. Not covered: the RF-08 signed-in health-delete lines (`deleteHealth.introSignedIn`, `confirmBodySignedIn`, now batch 17 rows 114-115; `doneServerPending` is in batch 16 since 22 Dec) | #136; re-check in Seima's PR 3 |
| [5](native-review-batch-5.md) | 2 Dec | 73 | Quit plan, vaper lines, 4 weekly review lines | **Passed** for the quit-plan keys ([quit-plan AZ/JA check](../compliance/quit-plan-azja-check-2026-12-02.md), 2 Dec), and for the proposed HW fixes in rows 3, 15, 34, 50 and 72 ([ruling 7.4](../compliance/vape-quit-plan-ruling-2026-12-02.md#74-answers-to-the-team-round-22), F). **Passed 23 Dec:** row 2 (`quitBody`, AZ and JA) and row 72 (`quitOfferZero`, JA); row 2 AZ depends on the reviewer's answer to Q11 (a) | **Ready to send** | No | No, by design: fixes go in after the reviewers answer | Yes (all 73 rows re-checked 23 Dec; AZ and JA again 25 Dec) | #145 |
| [6](native-review-batch-6.md) | 3 Dec | 8 | Export my data, the health delete's export line. Section 9 is not sent: it became batch 7 rows 6-14 | **Passed** 23 Dec, rows 1-8, no changes | **Ready to send** | No | Yes | Yes as of 23 Dec | #156 |
| [7](native-review-batch-7.md) | 3-4 Dec | 19 | Need help country picker, delete-account receipt states, five sign-out lines | **Passed** for rows 6-19 ([delete-account AZ/JA check](../compliance/delete-account-azja-check-2026-12-04.md), 4 Dec) and for rows 1-5 (23 Dec, no changes) | **Ready to send,** apart from row 18 and question S3 (replaced by batch 21 row 18) | No | Yes | Yes as of 23 Dec, apart from row 18 (RF-145) | #175 (and earlier for rows 1-5) |
| [8](native-review-batch-8.md) | 4 Dec, applied 6 Dec | 36 (+4 context) | Reminders, Need help sheet over an onboarding answer, focus detail, two focus ideas | **Waiting:** rows 1-2, 6-9, 21, 35, 36 (rulings 5.1 condition 3; review sprint rulings 1) | **No: send only after Dr. Fatima's check** | No | Rows 1-3, 6-7 and 10-36 (6 Dec, RF-46, RF-07). Rows 4-5 wait for the EN keys; rows 8-9 unchanged (row 8 AZ change waits for Dr. Fatima). Row 6-7 AZ built from the current log lines, see batch 8 section 4 | Yes, apart from the row 6-7 AZ note | #201; applied in the RF-46 PR |
| [9](native-review-batch-9.md) | 6 Dec (being prepared) | 62 (row 1 moved to batch 12 on 14 Dec) | ~~Alcohol safety note~~ (now batch 12), 29 focus ideas, AZ/JA dish lists, iOS tab label | Not yet: focus idea English still a draft | No | No | No (review notes only) | Yes (row 1 English updated to the signed text, 14 Dec) | RF-47 PR |
| [10](native-review-batch-10.md) | 12 Dec | 7 | RF-29: sign in from Me (row, body, not-ready line) and the sign-out "health delete not sent" state (`erasePending`, deletion rows also LEGAL); rows 6-7 from #296: `notificationsPrimer` (RF-10) and `storageNoteAz` (RF-09) | **Passed:** rows 1-5 on 13 Dec ([written check](https://github.com/gunnerkh/to-the-100/pull/311#issuecomment-7655523675)): approved, JA row 2 changed (Dr. Fatima's text applied); rows 6-7 on 12 Dec ([check](https://github.com/gunnerkh/to-the-100/pull/296#issuecomment-7651393402)). English signed (#271, #261, RF-10, ruling 2.2) | **Ready to send** | No | Yes (12 Dec; JA row 2 changed 13 Dec). Row 2 follows the changed English, which `en.ts` now has | Yes as of 25 Dec (AZ and JA) | #290, #296; JA row 2 in #311 |
| [11](native-review-batch-11.md) | 12 Dec | 11 | RF-05: the AI reading consent, text version 0.2 (`aiConsent.intro`, `what.body`, `kept.body`, `statement`, `statementCheckbox`, `more.sent.body`, `more.howLong.body`), `me.privacy.aiOff.body` (row 8) and `me.privacy.aiReading`, `aiReadingHelper`, `healthOff.aiLine` (rows 9-11, "photos and text"). No voice recordings, no kept lab file. All rows LEGAL | **Rows 1-7 checked on #302:** two AZ changes applied (rows 2, 4-5). **Rows 8-11 passed** 23 Dec, no changes. English signed (#224, rulings 2.1) | **Rows 9 and 11: ready to send, in batch 20** (its rows 9 and 10). **Rows 1-8 and 10: no,** on hold until counsel has cleared the 1.0 text; then new AZ and JA, Dr. Fatima's check, and a native legal reader | No | Yes, as drafts (12 Dec), replacing the snap-confirm 15.6 SUPERSEDED rows | Yes as of 12 Dec | Seima's RF-05 PR (PR 2) |
| [12](native-review-batch-12.md) | 14 Dec | 1 | RF-14: the alcohol safety note `focusDetail.alcoholCaution` (focus detail, Alcohol area detail), from Dr. Fatima's English signed with changes 12 Dec (rulings 5.5) | **Passed:** row 1 checked 14 Dec ([#325](https://github.com/gunnerkh/to-the-100/pull/325#issuecomment-7675949285)), approved as drafted, JA 「相談してください」 | **Ready to send** (said "Yes" until 23 Dec; nothing in the files shows it went out) | No | Yes, as drafts marked "HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW" (14 Dec) | Yes as of 23 Dec, English too | Seima's PR 3 |
| [13](native-review-batch-13.md) | 14 Dec | 49 (+1 in section 5, +35 held in section 6) | F7 part 1: every `healthNumbers.*` key in `en.ts` apart from the HbA1c label (entry, checks, confirm sheet, safety lines, `needField.*`, units read aloud, discard) and `settings.notifications.detailsHelper`. Section 5: RF-84 `pillar.smokeFree.why` (new English signed 14 Dec, #323). Section 6: the 12 Dec drafts for F7 parts 2-3, held until their keys reach `en.ts` | **Passed (14 Dec, #331)** for rows 3, 4, 7, 8, 11-13, 18, 19, 21, 31, 32, 37, 49 and R1, as written (R1: 電子たばこ right, heated tobacco counts as smoking, scoring 6.3). **Rows 23-30:** meaning approved, still wait for the **physician's** English sign-off (health-numbers ruling 10, item 1) and keep `HW-UNCHECKED (F7)` | **Ready to send:** rows 1-22, 31-49 and R1. Rows 23-30 after the physician; section 6 not yet | No | Rows 1-49: yes, as drafts (14 Dec); checked rows marked "HW checked by Dr. Fatima 14 Dec", rows 23-30 `HW-UNCHECKED (F7)`; `untranslatedKeys` emptied. No AZ/JA preview build goes outside the team until the HW-UNCHECKED release gate exists (Dr. Fatima, 14 Dec; Hirao adding it). R1: **yes, as a draft since 18 Dec** (RF-84 PR #399), word for word as Dr. Fatima approved, marked "HW checked by Dr. Fatima 14 Dec (#331); NEEDS NATIVE REVIEW"; still waits for the native reviewers. Section 6: no | Yes as of 25 Dec (AZ and JA, rows 1-22, 31-49 and R1). English last checked 14 Dec, key by key against `en.ts` after #320 | Seima's F7 AZ/JA PR |
| [14](native-review-batch-14.md) | 17 Dec | 2 | RF-102: onboarding screen 3 decline button `onboarding.consent.notNow` and the message after it `onboarding.consent.noConsent` (both HW, LEGAL). Own batch so batch 13 isn't held back | **Checked** 17 Dec (#362), row 1 JA changed. English signed 13 Dec | **Ready to send** (said "Yes, with batch 13" until 23 Dec; nothing in the files shows it went out) | No | Yes, as drafts (17 Dec), marked "NEEDS NATIVE REVIEW"; `untranslatedKeys` emptied | Yes as of 17 Dec | Seima's RF-102 AZ/JA PR |
| [15](native-review-batch-15.md) | 17 Dec | 1 | RF-60: `common.saveError`, the general "That wasn't saved. Try again." line for app lock and health-data off | Not needed (no HW rows) | **Ready to send** | No | Yes, as a draft (17 Dec), marked "NEEDS NATIVE REVIEW (batch 15)" | Yes as of 17 Dec | Seima's RF-60 PR |
| [16](native-review-batch-16.md) | 22 Dec | 6 | RF-126: the mismatch screen with nobody signed in (`account.mismatch.titleSignedOut`, `bodySignedOut`, `deleteBodySignedOut`) and the "can't open right now" screen (`account.unreadable.title`, `body`). RF-129: `me.privacy.deleteHealth.doneServerPending`, whole text, with its new last sentence. Rows 3 and 6 LEGAL | **Meaning checked 22 Dec:** rows 3, 5 and 6 (row 6 changed first). English signed 22 Dec | **Ready to send,** apart from row 6 (replaced by batch 21 row 16) | No | Yes, as drafts (22 Dec), marked "NEEDS NATIVE REVIEW" | Yes as of 22 Dec, apart from row 6 (RF-162) | Seima's RF-126/RF-129 AZ/JA PR |
| [17](native-review-batch-17.md) | 22 Dec | 120 | F10: the Family tab (`family.*`, `home.family.*`, `healthConsent.updateApp`, new lines in Me and sign-out), "not open in your country" (rows 116-120), the Family tab dot (RF-110), and the RF-08 lines `deleteHealth.introSignedIn`, `confirmBodySignedIn` (rows 114-115). Lines for counsel are left out (section 5) | **Passed** 22 Dec, all HW and DF rows; row 114 JA changed (Dr. Fatima's text applied). English signed 22 Dec (family.md 13) | **Ready to send,** apart from row 110 and row 115 (replaced by batch 21 row 15) | No | Yes, as drafts (22 Dec), apart from row 110 (`healthOff.bodyWithDelete`, held until F10's flag is on) | Yes as of 25 Dec (AZ and JA), apart from row 115 (RF-162) and row 110 (held) | Seima's F10 AZ/JA PR |
| [18](native-review-batch-18.md) | 22 Dec | 13 | RF-130: "Your country" in Me (`me.privacy.country.*`, `me.privacy.paused`, `healthPaused`). Ships before F10; batch 17 rows 111-113 go with it. Lines for counsel are left out (section 4) | **Passed** 22 Dec, no changes. English signed 22 Dec | **Ready to send** | No | Yes, as drafts (22 Dec) | Yes as of 22 Dec | Seima's F10 AZ/JA PR |
| [19](native-review-batch-19.md) | 22 Dec | 1 | Need help: the line shown when the iPhone's Messages app can't open (`help.trust.messagesNotOpened`) | **Checked** 22 Dec, no change. English signed 22 Dec | **Ready to send** | No | Yes, as a draft (22 Dec), marked as needing native review | Yes as of 23 Dec | |
| [20](native-review-batch-20.md) | 23 Dec | 10 | Rows 1-8, RF-154: connecting Apple Health or Health Connect after setup (`me.connectHealth.*`, `me.privacy.connectHealthHelper`, `permissions.hc.cancelledTwiceTitle`, `cancelledTwiceBody`, `open`). Replaces batch 2 rows 249-251. Rows 9-10, from batch 11 rows 9 and 11: `me.privacy.aiReading`, `me.privacy.healthOff.aiLine` (LEGAL) | **Passed** 23 Dec, all rows; row 3 AZ changed (Dr. Fatima's text applied). English signed: rows 1-8 on 23 Dec, rows 9-10 on 12 Dec (#302) | **Ready to send** | No | Yes, all 10 rows, as drafts (rows 1-8 with RF-154, #527; rows 9-10 since 12 Dec) | Yes as of 25 Dec, all 10 rows, compared with `az.ts` and `ja.ts` (Kataoka) | |
| [21](native-review-batch-21.md) | 23 Dec | 19 | RF-130 part 2: changing your country and the health agreement after it (rows 1-6). RF-156: "your score is paused" (rows 7-12). RF-158: a photo that couldn't be deleted (row 13). RF-162: deleting health information when signed in (rows 14-16). RF-145: some information is still on the phone (rows 17-19). **Replaces** batch 4 row 74, batch 7 row 18 (with question S3), batch 16 row 6 and batch 17 row 115. Rows 2-6 and 13-19 LEGAL | **Passed:** row 5 on 17 Dec (#362), all other rows on 23 Dec. English signed or approved 13-23 Dec. Rows 1-4, 6 and 13-19 also wait for counsel (row 13: L6); this doesn't hold up sending | **Ready to send,** apart from row 13 and question 3 (replaced by batch 22 row 3) | No | Yes, all 19 rows, as drafts (23 Dec). RF-183 added short versions of rows 17-19: the same texts without the last sentence (question 19) | Yes as of 25 Dec, apart from row 13 (RF-183) | |
| [22](native-review-batch-22.md) | 25 Dec | 5 | RF-183: an export file (`me.privacy.deleteHealth.doneExportLeft`, `doneExportLeftServerPending`) or a photo (`donePhotoLeft`, `donePhotoLeftServerPending`) that couldn't be deleted from the phone, and the line about our servers that goes with them (`doneServerPendingFileLeft`). **Replaces** batch 21 row 13. All rows HW and LEGAL | **Passed** 25 Dec, all rows. English signed 25 Dec. All rows also wait for counsel (L6, row 5: L12); this doesn't hold up sending | **Not yet: can be sent once RF-183 is merged,** on its own, after the 14 files of Mon 28 Dec | No | Yes, all 5 rows, as drafts with RF-183 (25 Dec) | Yes as of 25 Dec, all 5 rows, letter for letter | RF-183 PR |
| [23](native-review-batch-23.md) | 25 Dec | 8 | RF-191: what is saved on the phone is locked and its key is gone, for example after moving to a new iPhone (`account.keyMissing.*`). Rows 5, 6 and 8 LEGAL | **Waiting:** all rows, row 6 above all. English signed 25 Dec. Rows 5 and 6 also wait for counsel; this doesn't hold up sending | **Ready to send,** together with batch 22: merged in #553 (Dr. Fatima approved the meaning of all 8 rows on 25 Dec) | No | Yes, all 8 rows, as drafts with RF-191 (25 Dec) | Yes as of 25 Dec | #553 |
| [24](native-review-batch-24.md) | 25 Dec | 4 | RF-196: the question about crash reports (`me.privacy.crashReports.*`) and the health agreement line that mentions them (`onboarding.consent.details.where`). Row 4 **replaces** that key's text in batches 2 and 3. All rows LEGAL | **Waiting:** all rows. English by Dr. Fatima, 25 Dec. Rows 3 and 4 also wait for counsel; this doesn't hold up sending | **Ready to send,** together with batches 22 and 23: merged in #556 (Dr. Fatima approved the meaning of all 4 rows on 25 Dec) | No | Yes, all 4 rows, as drafts with RF-196 (25 Dec) | Yes as of 25 Dec | #556 |
| [25](native-review-batch-25.md) | 25 Dec | 1 | A Snap or say log that couldn't be saved after its screen was closed (`snap.notSaved`) | **Passed** 25 Dec: English signed, AZ and JA meaning confirmed as Seima described it (Dr. Fatima, who also set the conditions for showing it) | **Ready to send,** together with batches 22 to 24: merged in #560 | No | Yes, as a draft (25 Dec) | Yes as of 25 Dec | #560 |
| [26](native-review-batch-26.md) | 25 Dec | 3 | Progress, the list of past weeks (`progress.past.*`): what the screen reader says for a week without a score (`noScore`), the heading (`title`) and the loading error (`loadError`) | **Row 1 passed** 25 Dec, no changes. **Rows 2 and 3 waiting:** AZ and JA meaning. English of all 3 rows signed 25 Dec | **Not yet:** after Dr. Fatima's check and once the text is merged. Then it can go together with batches 22 to 25 | No | No (25 Dec) | Not in the app yet | |
| [27](native-review-batch-27.md) | 26 Dec | 113 | Step 1: Areas to add, reminder settings, language and units, Profile with the checks on a number, tobacco answers during a quit plan, "Save your score" (`onboarding.save.*`), what signing out deletes (`account.signOut.*`), areas saved but not measured. Same rows as [step1-strings.md](step1-strings.md) | **Passed** 26 Dec, with changes to rows 14 (JA), 105 and 107 (AZ), made. JA rows 108 and 109 for team builds only. English signed 26 Dec | **Not yet:** once the texts are merged, part by part | No | No (26 Dec) | Not in the app yet | |
| [28](native-review-batch-28.md) | 26 Dec | 11 | Step 1, the screen "Help and contact" (`settings.help.*`), with "Email us" and "Needs internet" used again. Same rows as [step1-strings.md, section 11](step1-strings.md#11-help-and-contact-1f-batch-28) | **Waiting:** AZ and JA meaning of rows 1 to 5. English signed 26 Dec | **Not yet:** after Dr. Fatima's check and once the texts are merged | No | No (26 Dec) | Rows 9 and 10 only | |
| [31](native-review-batch-31.md) | 27 Dec | 70 | Step 2, 2j: the page "How Hale uses your health data", which Health Connect opens (`permissions.rationale.*`, 69 rows; the texts are in [step2-health-connect-page-strings.md](step2-health-connect-page-strings.md), section 6). **Replaces** batch 2 rows 255-272. Row 66: `scoreInfo.change.pausedHealthNumbers`. The page is LEGAL. Batches 29 and 30 are on another branch | **Passed** 27 Dec, the whole page; rows 25 (AZ) and 50 changed first; row 2 AZ, changed after the check, approved the same day. Rows 9, 14, 47b, 47c and 49, new on 28 Dec because the English changed (signed for team builds), passed 28 Dec. Row 66 is the first sentence of `scoreInfo.change.paused`, checked 19 Dec. English signed 27 Dec, the page for team builds only | **Not yet:** once the page is merged and row 8 is checked on a real phone | No | The page: no. Row 66: yes, on another branch (27 Dec) | The page isn't in the app yet | |

## What the founder can send now

As of 25 Dec 2026. Nothing in the files shows that any batch has gone out yet.

### Send now (by Mon 28 Dec)

**What to do:** send the same files and the same message to both native reviewers (one for Azerbaijani, one for Japanese), in one go.

1. **Attach the 14 batch files in the table below.** Each number links to its file.
2. **Attach the [glossary](../process/glossary.md).**
3. **Attach the reviewer brief:** copy only [section 1 of batch 1](native-review-batch-1.md#1-brief-for-the-reviewers) into its own document, from "1. Brief for the reviewers" to just before "2. How to read the tables". Don't send the rest of batch 1.
4. **Paste the message below.** It tells the reviewers what to skip, so you don't have to change the files.
5. **Tell Kataoka or Seima the date you sent it,** so the "Sent" column can say "Sent" with that date.

**Message to paste:**

> Hello,
>
> Here are 14 files with texts from our app, To-the-100. Please check the texts in your language: Azerbaijani or Japanese. Read the reviewer brief first. The glossary lists the words we use.
>
> Please start with batch 18, together with rows 111-113 of batch 17. After that, any order is fine. The most important row of all is batch 21 row 18, about signing out: is it clear that the information goes from the phone only, and stays in the account?
>
> Please skip these parts. They are being replaced or aren't ready:
> - Batch 6: section 9
> - Batch 7: row 18 and question S3
> - Batch 13: rows 23-30, question 2 in section 4, and section 6
> - Batch 16: row 6 and question 1 in section 4
> - Batch 17: rows 110 and 115, and section 4
> - Batch 21: row 13 and question 3 in section 4
>
> Write your comments in the comment sheet in each file (batch 7 has it in section 7), or in a separate document with the batch and row number. The brief explains how. Some notes are for our team or mention batches you don't have; you can ignore those.
>
> Please send your comments back to me, with your name and the date. When do you expect to finish?
>
> Thank you.

**Checked against the app on 25 Dec:** the AZ and JA of every row on this list are the same as in the app. Kataoka compared batches 6, 7, 14, 15, 16, 18, 20 and 21; Seima compared batches 5, 10, 12, 13, 17 and 19.

| Batch | What it covers | Leave out |
|---|---|---|
| [18](native-review-batch-18.md), with [17](native-review-batch-17.md) rows 111-113. **Review first** | "Your country" in Me | |
| [5](native-review-batch-5.md) | Quit plan | |
| [6](native-review-batch-6.md) | Export my data | **Section 9** (the same rows are in batch 7) |
| [7](native-review-batch-7.md) | Need help country, delete account, sign out | **Row 18 and question S3** (replaced by batch 21 row 18) |
| [10](native-review-batch-10.md) | Sign in from Me, two short notes | |
| [12](native-review-batch-12.md) | Alcohol safety note | |
| [13](native-review-batch-13.md) | Health numbers | **Rows 23-30, question 2 in its section 4** (about rows 27-28)**, and section 6** |
| [14](native-review-batch-14.md) | Saying no to health consent in setup | |
| [15](native-review-batch-15.md) | "That wasn't saved" | |
| [16](native-review-batch-16.md) | Another account's information, the app can't open right now | **Row 6 and question 1 in its section 4** (replaced by batch 21 row 16) |
| [17](native-review-batch-17.md), the rest | Family tab | **Row 110 and section 4** (its text, held), and **row 115** (replaced by batch 21 row 15) |
| [19](native-review-batch-19.md) | Need help, the Messages line | |
| [20](native-review-batch-20.md) | Connecting health data after setup, and the AI reading setting (batch 11 rows 9 and 11) | |
| [21](native-review-batch-21.md) | Changing your country, "your score is paused", and the deletion and sign-out texts. **Row 18 matters most** | **Row 13 and question 3 in its section 4** (the photo line is being replaced; the new text comes in batch 22) |

### Not yet

| Batch | Why | Who has the next step |
|---|---|---|
| 1 | Not compared with the app since 29 Nov, so reviewers could comment on old text. No written check by Dr. Fatima | Seima, then Dr. Fatima |
| 2 | Same as batch 1; Dr. Fatima has checked only some rows | Seima, then Dr. Fatima |
| 3 | Five open items in its section 0. No written check by Dr. Fatima | Seima, then Dr. Fatima |
| 4 (don't send any of it) | The text is current, but its health rows have no written check by Dr. Fatima. When it goes, leave out **row 74** (replaced by batch 21 row 17) | Dr. Fatima |
| 8 | Health rows 1-2, 6-9, 21, 35 and 36 wait for Dr. Fatima's check | Dr. Fatima |
| 9 | The English isn't signed yet (its section 1) | Dr. Fatima, Halimat |
| 11, rows 1-8 and 10 | On hold until counsel has cleared the 1.0 text. Then new AZ and JA, Dr. Fatima's check, and a native legal reader | Counsel |
| 13, rows 23-30 | The physician hasn't signed the English | Physician |
| 13, section 6 | Drafts for later screens that aren't in the app yet | Sulaman |
| [22](native-review-batch-22.md) (replaces batch 21 row 13 and question 3) | **Can be sent once RF-183 is merged and the 14 files above have gone out.** Send it on its own; the reviewers already have the brief and the glossary. Nothing to leave out. It doesn't wait for counsel | Kataoka tells the founder when RF-183 is merged |
| [23](native-review-batch-23.md) | Merged in #553. Send it with batch 22; the message needs one more line about it | Kataoka |
| [24](native-review-batch-24.md) | Merged in #556. Send it with batches 22 and 23 | Dr. Fatima, then Kataoka |
| [25](native-review-batch-25.md) | Merged in #560. Send it with batches 22 to 24 | Kataoka |
| [26](native-review-batch-26.md) | Dr. Fatima hasn't checked the AZ and JA of rows 2 and 3, and the text isn't merged. After that it can go with batches 22 to 25 | Dr. Fatima, Sulaman, then Kataoka |
| [27](native-review-batch-27.md) | The texts aren't in the app yet. Each part can go once it is merged | The builders, then Kataoka |
| [28](native-review-batch-28.md) | Dr. Fatima hasn't checked the AZ and JA of rows 1 to 5, and the texts aren't merged. After that it can go with batch 27 | Dr. Fatima, Sulaman, then Kataoka |
| [31](native-review-batch-31.md) | The page isn't built yet, and row 8 needs a look on a real phone. Send it together with the page's text file | Sulaman, Malik, then Kataoka |
| 17, row 110 | Held until the Family feature (F10) is switched on | Kataoka |

## Open items that touch several batches

| Item | Batches | Where |
|---|---|---|
| AZ quote marks for button names, «…» or “…” (G109) | 4 (Q7), 5 (Q10), 8 | Glossary G109; one PR changes every line once the AZ reviewer answers |
| AZ thousands separator ("7.000", "7 000" or "7000") | 8 (F4), 9 | RF-59. Glossary rule since 14 Dec: "7.000" and "5,6" as `Intl` writes them, **provisional** until the AZ reviewer answers F4 ([glossary, number format rule](../process/glossary.md#number-format-rule-rf-59-provisional)) |
| AZ Need help opening and "your" (A1, A2) | 8 | Changes `help.auto.line`, `back`, `lineAnswer`, `backAnswer` together |
