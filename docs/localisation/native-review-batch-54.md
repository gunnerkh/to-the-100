# To-the-100: native review, batch 54 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (2 Jan 2027). **Don't send yet:** the texts have to be merged first |
| Owner | Seima (localisation). Health and legal wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 2 January 2027 |
| Strings | **2 rows:** AI reading paused with health information (RF-170) |
| Status | The rows are in `az.ts` / `ja.ts` as drafts, signed by Dr. Fatima for team builds. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [The rule](../design/other-screens.md#your-country-22-dec-2026-halimat), part 6. [Batch 18](native-review-batch-18.md) row 11 and [batch 21](native-review-batch-21.md) row 7, the lines directly above these |

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here: in Me, two rows stand under each other: health information, and AI reading of photos and text. When the health agreement waits for a new answer, both are paused. "Too" in these lines refers to the health row above. Neither line may sound like a warning.

## 2. Rows

Flags: **HW** health wording. **LEGAL** waits for counsel too. **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.aiReadingPaused` | AI reading is paused too. If you agree to the health agreement, it turns on again. | Süni intellektlə oxuma da müvəqqəti dayandırılıb. Sağlamlıq məlumatları üzrə razılıq mətnini qəbul etsəniz, süni intellektlə oxuma yenidən açılacaq. | AI reading is temporarily stopped too. If you accept the consent text about health information, AI reading will be turned on again. | AIによる読み取りも一時停止しています。健康情報の同意文に同意すると、またオンになります。 | AI reading is paused too. When you agree to the consent text about health information, it turns on again. | Me, under "AI reading of photos and text", while it says "Paused" | HW, LEGAL, LEN | 2 |
| 2 | `me.privacy.aiReadingPausedUpdate` | AI reading is paused too. | Süni intellektlə oxuma da müvəqqəti dayandırılıb. | AI reading is temporarily stopped too. | AIによる読み取りも一時停止しています。 | AI reading is paused too. | The same place, when the app must be updated first | LEGAL | 2 |

## 3. Questions for the native reviewer

1. **AZ, row 1:** "süni intellektlə oxuma" comes twice, so that nobody thinks the consent text opens again. Does it still read naturally?
2. **JA, row 1:** is 「同意文に同意すると」 natural, or does the repeated 「同意」 sound heavy?

## 4. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
