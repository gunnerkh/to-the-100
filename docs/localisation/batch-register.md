# Native review batches: register

| | |
|---|---|
| Owner | Seima (localisation). Kataoka reads it for the founder list; the founder sends batches |
| Started | 6 December 2026 (review sprint RF-48, Seima S-07) |
| Rule | **Update this table in the same PR as any change to a batch or to the AZ/JA text a batch covers.** A batch is sent only when its Dr. Fatima column says "passed" or "not needed" |
| Related | [Glossary](../process/glossary.md), [string inventory](string-inventory.md), [review findings](../process/review-findings-2026-12-05.md) RF-46 to RF-48, [status, founder list](../process/status.md) |

## How to read it

- **Dr. Fatima:** her written check of the **AZ/JA** health-wording rows (not the English sign-off, which comes before translation). "Not needed" only when the batch has no HW rows. "No written check found" means I looked in `docs/compliance` on 6 Dec and found nothing for that batch; it doesn't mean she objected.
- **Sent / answered:** to and from the two paid native reviewers (decision 33). Nothing has been sent yet: the reviewers are not contracted.
- **Applied:** whether the batch's "Proposed" AZ/JA is in `az.ts` / `ja.ts` (or `snap.ts` for dishes).
- **Current text:** whether the AZ/JA a reviewer would see in the batch still matches the files. If not, re-check the rows against the files before sending, or reviewers will comment on old text.

## Register

| Batch | Date | Rows | Covers | Dr. Fatima (AZ/JA) | Sent | Answered | Applied | Current text | PR |
|---|---|---|---|---|---|---|---|---|---|
| [1](native-review-batch-1.md) | 29 Nov | 158 | App name, tabs, health data check, and proposals for the screens then being built; reviewer brief | No written check found | No | No | 56 rows were already in the files; the 102 proposals went in as screens were built, not re-checked row by row | Not checked since 29 Nov: re-check before sending | Merged in #24-#29 |
| [2](native-review-batch-2.md) | 29 Nov | 311 | Onboarding, paywall, permissions, Need help | Partly: rows 90, 110 (Why we ask, [crisis-and-paywall-review 6.3](../compliance/crisis-and-paywall-review.md)) and row 261; the RF-03 lines re-checked 6 Dec (#218) | No | No | 149 rows were in the files; proposals went in with the screens, not re-checked row by row | Not checked since 29 Nov: re-check before sending | #34 |
| [3](native-review-batch-3.md) | 30 Nov | 226 | Snap or say, AI messages, sign-in, 4 Need help lines, Home | No written check found | No | No | Mostly. **Re-checked 14 Dec:** not applied are AZ rows 74, 122, 125, 131, 150 and JA rows 34, 64, 65, 85, 86, 93, 100, 114, 131, 150 (two team decisions in 13.4 and Dr. Fatima's points in 13.3 still open) | **No (re-checked 14 Dec, batch 3 section 0):** row 36 key removed (RF-05); rows 211-213 English and AZ/JA changed to ICU plurals (1 Dec); proposed glossary IDs G91-G93 clash with the glossary's G91-G96; `snap.unavailable.line` and `home.review.finish` are in no batch. The other 222 rows' English is unchanged | #62; re-check in Seima's PR 3 |
| [4](native-review-batch-4.md) | 2 Dec | 98 | Health-off, both deletes, app lock, Day 1 and Smoke-free lines (all deletion rows also LEGAL) | No written check found for the batch; the delete-account rows were later re-checked through batch 7 (4 Dec) | No | No | Yes: every "AZ now" / "JA now" matches the files. The only proposed fixes (rows 72, 74, 85, AZ «…») wait for Q7 (G109) by design | **Ready (re-checked 14 Dec, batch 4 section 0):** English unchanged for all 98 rows; no glossary clash. Rows 93, 94, 98 stay superseded by batch 5. Not covered: the RF-08 signed-in health-delete lines (`deleteHealth.introSignedIn`, `confirmBodySignedIn`, `doneServerPending`) | #136; re-check in Seima's PR 3 |
| [5](native-review-batch-5.md) | 2 Dec | 73 | Quit plan, vaper lines, 4 weekly review lines | **Passed** for the quit-plan keys ([quit-plan AZ/JA check](../compliance/quit-plan-azja-check-2026-12-02.md), 2 Dec) | No | No | No, by design: fixes go in after the reviewers answer | Not re-checked since 2 Dec | #145 |
| [6](native-review-batch-6.md) | 3 Dec | 8 (+9 drafts in section 9) | Export my data, the health delete's export line | No written check found for rows 1-8; section 9 became batch 7 rows 6-14 | No | No | Rows 1-8 were in the files; section 9 went in through batch 7 | Not re-checked since 3 Dec | #156 |
| [7](native-review-batch-7.md) | 3-4 Dec | 19 | Need help country picker, delete-account receipt states, five sign-out lines | **Passed** for rows 6-19 ([delete-account AZ/JA check](../compliance/delete-account-azja-check-2026-12-04.md), 4 Dec); rows 1-5 no written check found | No | No | Yes | Yes as of 4 Dec | #175 (and earlier for rows 1-5) |
| [8](native-review-batch-8.md) | 4 Dec, applied 6 Dec | 36 (+4 context) | Reminders, Need help sheet over an onboarding answer, focus detail, two focus ideas | **Waiting:** rows 1-2, 6-9, 21, 35, 36 (rulings 5.1 condition 3; review sprint rulings 1) | **No: send only after her check** | No | Rows 1-3, 6-7 and 10-36 (6 Dec, RF-46, RF-07). Rows 4-5 wait for the EN keys; rows 8-9 unchanged (row 8 AZ change waits for her). Row 6-7 AZ built from the current log lines, see batch 8 section 4 | Yes, apart from the row 6-7 AZ note | #201; applied in the RF-46 PR |
| [9](native-review-batch-9.md) | 6 Dec (being prepared) | 62 (row 1 moved to batch 12 on 14 Dec) | ~~Alcohol safety note~~ (now batch 12), 29 focus ideas, AZ/JA dish lists, iOS tab label | Not yet: focus idea English still a draft | No | No | No (review notes only) | Yes (row 1 English updated to the signed text, 14 Dec) | RF-47 PR |
| [10](native-review-batch-10.md) | 12 Dec | 7 | RF-29: sign in from Me (row, body, not-ready line) and the sign-out "health delete not sent" state (`erasePending`, deletion rows also LEGAL); rows 6-7 from #296: `notificationsPrimer` (RF-10) and `storageNoteAz` (RF-09) | **Passed:** rows 1-5 on 13 Dec ([written check](https://github.com/gunnerkh/to-the-100/pull/311#issuecomment-7655523675)): approved, JA row 2 changed (her text applied); rows 6-7 on 12 Dec ([check](https://github.com/gunnerkh/to-the-100/pull/296#issuecomment-7651393402)). English signed (#271, #261, RF-10, ruling 2.2) | No | No | Yes (12 Dec; JA row 2 changed 13 Dec). Row 2 follows the changed English, which `en.ts` now has | Yes as of 14 Dec | #290, #296; JA row 2 in #311 |
| [11](native-review-batch-11.md) | 12 Dec | 11 | RF-05: the AI reading consent, text version 0.2 (`aiConsent.intro`, `what.body`, `kept.body`, `statement`, `statementCheckbox`, `more.sent.body`, `more.howLong.body`), `me.privacy.aiOff.body` (row 8) and `me.privacy.aiReading`, `aiReadingHelper`, `healthOff.aiLine` (rows 9-11, "photos and text"). No voice recordings, no kept lab file. All rows LEGAL | **Checked on #302:** two AZ changes applied (rows 2, 4-5). **Checked:** rows 8-11 approved by Dr. Fatima, 12 Dec, on #302 (AZ form "dediklərinizin və ya yazdıqlarınızın mətni" in rows 1, 8, 10). English signed (#224, rulings 2.1) | **No: send only after her check** | No | Yes, as drafts (12 Dec), replacing the snap-confirm 15.6 SUPERSEDED rows | Yes as of 12 Dec | Seima's RF-05 PR (PR 2) |
| [12](native-review-batch-12.md) | 14 Dec | 1 | RF-14: the alcohol safety note `focusDetail.alcoholCaution` (focus detail, Alcohol area detail), from Dr. Fatima's English signed with changes 12 Dec (rulings 5.5) | **Passed:** row 1 checked 14 Dec ([#325](https://github.com/gunnerkh/to-the-100/pull/325#issuecomment-7675949285)), approved as drafted, JA 「相談してください」 | **Yes** | No | Yes, as drafts marked "HW checked by Dr. Fatima 14 Dec; NEEDS NATIVE REVIEW" (14 Dec). `en.ts` still has the old English until Sulaman's change (#329) | Yes as of 14 Dec | Seima's PR 3 |

## What the founder can send now

- **Batches 1-7**, as status founder item 4 says, but batches 1-3 need a re-check against the files first (columns "Applied" and "Current text"), or the reviewers will comment on old text. **Batch 4 was re-checked on 14 Dec and its text is current** (its HW rows still have no written check by Dr. Fatima). **Batch 3 was re-checked on 14 Dec and is not ready:** five items in its section 0.
- **Batch 12** (the alcohol safety note) after Dr. Fatima's AZ/JA check. It's one line and can go with batch 10 or 11.
- **Batch 8** after Dr. Fatima's AZ/JA check of its HW rows.
- **Batch 10** now: Dr. Fatima passed all seven rows (rows 1-5 on 13 Dec, JA row 2 changed and applied; rows 6-7 on 12 Dec on #296).
- **Batch 11** after Dr. Fatima's AZ/JA check of rows 8-11 (rows 1-7 done on #302) (consent text: a native legal reader too).
- **Batch 9** after the English sign-offs listed in its section 1. The dish names and the tab label (no health wording) could go earlier as a small part.

## Open items that touch several batches

| Item | Batches | Where |
|---|---|---|
| AZ quote marks for button names, «…» or “…” (G109) | 4 (Q7), 5 (Q10), 8 | Glossary G109; one PR changes every line once the AZ reviewer answers |
| AZ thousands separator ("7.000", "7 000" or "7000") | 8 (F4), 9 | RF-59. Glossary rule since 14 Dec: "7.000" and "5,6" as `Intl` writes them, **provisional** until the AZ reviewer answers F4 ([glossary, number format rule](../process/glossary.md#number-format-rule-rf-59-provisional)) |
| AZ Need help opening and "your" (A1, A2) | 8 | Changes `help.auto.line`, `back`, `lineAnswer`, `backAnswer` together |
