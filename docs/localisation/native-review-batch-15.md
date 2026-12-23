# To-the-100: native review, batch 15 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (17 Dec 2026, RF-60). **Row 1 applied as a draft; waiting for native review** |
| Owner | Seima (localisation). English questions to Halimat; keys to Sulaman |
| Last updated | 17 December 2026 |
| Strings | **1 row:** `common.saveError`, a general "that setting didn't save" line (RF-60) |
| English | From the RF-60 fix text (Halimat H-12), checked against `en.ts` on 17 Dec: same wording |
| Status | In `az.ts` / `ja.ts` as a draft marked "NEEDS NATIVE REVIEW (batch 15)". **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Why a new batch | Batch 14 was already checked and ready to go with batch 13, so new rows go here |
| Related | [review findings](../process/review-findings-2026-12-05.md) RF-60 |

App lock and turning off health data used to show the AI consent line "Your choice wasn't saved." when the change didn't save. That line doesn't fit there, so they now show a general line. No health wording, so Dr. Fatima's check is not needed.

---

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | AZ/JA check | Dr. Fatima | **Not needed:** no HW rows |
| 2 | Founder sends the batch (can go with any batch) | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). The line appears under a setting (app lock on or off, or the "turn off health data" dialog) when the change didn't save. It should sound calm, not like an alarm.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima checks); **LEN** check length at 200% text; **LEGAL** consent wording.

| # | Key | English | AZ (draft, applied) | AZ back-translation | JA (draft, applied) | JA back-translation | Flags | Pri |
|---|---|---|---|---|---|---|---|---|
| 1 | `common.saveError` | That wasn't saved. Try again. | Yadda saxlanılmadı. Yenidən cəhd edin. | It wasn't saved. Try again. | 保存できませんでした。もう一度お試しください。 | It couldn't be saved. Please try once more. | | 2 |

Notes:
- **AZ:** the same shape as `aiConsent.saveError` ("Seçiminiz yadda saxlanılmadı…") without "Seçiminiz" (your choice), and the same "Yenidən cəhd edin" as `common.tryAgain`.
- **JA:** word for word the same as `weekly.saveError` and `healthNumbers.saveError`. 「お試しください」 is the normal polite form in Japanese system messages; it is not the English "please" the copy rules remove.
- **Context, no AZ/JA change:** `aiConsent.saveError` English lost "Please" ("Your choice wasn't saved. Try again."). AZ and JA never had a "please" word, so they stay.

**Length (at 200% text on 360 pt):** EN 29 characters, AZ 38 (+31%), JA 22. An inline status line that wraps; fine.

## 4. Strings that most need the native reviewer

1. **Row 1, AZ:** does "Yadda saxlanılmadı." alone read naturally with no subject, or is "Dəyişiklik yadda saxlanılmadı." (the change wasn't saved) better?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments).

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
