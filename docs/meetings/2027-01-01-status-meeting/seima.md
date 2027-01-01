# Seima: English, Azerbaijani and Japanese text, 1 January 2027

**How I checked:** [code] = read in the text files on `main` (71587726). [doc] = taken from a document. I ran nothing. I am an AI reviewer: a native speaker must check everything before users see it. "Row" is a row in a batch file; some texts are in two batches.

## 1. Done since 27 December
- Azerbaijani (AZ) and Japanese (JA) are in the app for: readings list (#596), alcohol questions (#607), Connected data (#597), saved weights (#603), calendar (#612), blood sugar left out (#616), blood pressure screens, switched off (#634), setup without the agreement (#618), wheelchair (#620), food in a break (#615), phone data that can't be read (#619), true texts (#613), "not saved" (#627). [code for the texts, git list for the PRs]
- **No text in the app is still an English placeholder:** both lists in `untranslated.ts` are empty. [code]

## 2. Not finished
**Native review: 0 rows approved, no batch recorded as sent.** [doc: batch register]

| Group | Batches | Rows | Dr. Fatima's meaning check |
|---|---|---|---|
| Package of 28 Dec (14 files) | 5-7, 10, 12-21 | 330, of which 317 to review | Passed (15 has no health wording). Batch 13 rows 23-30 also wait for the physician |
| Its own small package | 22 | 5 | Passed |
| **In no package** | 23-34, 36-38 (there is no 35) | 275 | Passed, except batch 26 rows 2-3. Batches 23 and 24: the register says both "waiting" and "approved 25 Dec" |
| Older, not ready to send | 1-4, 8, 9 | 890 | 1, 3, 4: no record. 2: partly. 8: health rows wait. 9: English not signed |
| On hold for the lawyers | 11, without its 2 rows in batch 20 | 9 | Passed, but needs new text after the lawyers |

- **The pile is about 1,500 rows per language.** Some old rows are replaced, so the real number is lower.
- **Written after the packages were made:** 33, 34, 36, 37, 38 (34 rows). Batches 23-32 are from 25-27 December but were left out too.
- **About 75 more texts are in no numbered batch:** alcohol questions (about 26), Connected data and weights (about 31), "Why your score moved" (14), and about 5 single lines. Dr. Fatima approved the meaning of the first three groups.
- **Translated, not in the app:** the Health Connect page (batch 31, 69 rows).
- **English only, in the design documents:** about 24 Family texts that wait for the lawyers. The subscription texts need new AZ and JA (the old drafts are out of date). The Progress chart and Extras badges have no final English yet. Lab photos: AZ and JA drafts exist (batch 13, section 6), to check against the newest English.

**Open findings** [doc]: RF-14 (native reviewer, physician). RF-47 (batch 9: focus ideas, dish names). RF-58 (AZ quote marks) and RF-59 (AZ numbers, "7.000"): both wait for the AZ reviewer; RF-59 also needs a small code change. RF-239 (three deletion texts promise too much: new English first). RF-57 is fixed and was not a language finding. New text may also come from RF-170 and RF-221.

**Time left**
- **Mine:** well under one working day in total, for batches 1-4, the missing batch files and the texts for Progress, Extras, subscriptions, Family and lab photos. Waiting decides the dates: signed English, Dr. Fatima, the lawyers.
- **Each native reviewer:** about 2-3 working days for the 28 December package, about 10-13 for the whole pile. My estimate, from the 23-32 hours for 469 rows in `reviewer-hiring.md`.

## 3. Risks, and documents that are wrong
1. **Native review blocks every build outside the team.** The release check refuses preview and production builds until each language is marked reviewed. [code]
2. **The pile grows faster than it is sent,** and about 75 texts could be forgotten because no batch lists them.
3. **Reviewers could comment on old text** if batches 1-3 go out unchecked.

**Wrong today:** the batch register says batches 26, 27, 28 and 30 aren't in the app, and 29, 32-34 and 36-38 wait for a merge. I found texts from all of them in the app (not compared row by row). It also says batch 28 waits for Dr. Fatima; the batch file says she passed it on 26 December.

## 4. Next
1. Correct the register; give the 75 texts batch numbers.
2. Make a second package: 23-30, 32-34, 36-38 and the new batches, after a row-by-row check against the app.
3. Re-check batches 1-4, then Dr. Fatima.

**From the founder:** were the 28 December package and batch 22 sent, and on what date? If not, send the package now, then batch 22.
**From Dr. Fatima:** batch 26 rows 2-3, batch 8, a clear yes or no for 23 and 24, and the English for RF-239.
**Native check matters most for:** batch 21 row 18 (signing out), batch 12 (alcohol safety), batch 13 rows 23-30 once signed, batch 23 row 6 with batch 38 row 2 (lost data), batch 24 row 3 (crash reports), and batch 8 rows 6-9 (Need help).
