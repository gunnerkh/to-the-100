# To-the-100: native review, batch 51 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (2 Jan 2027). **Don't send yet:** the texts have to be merged first |
| Owner | Seima (localisation). Health and legal wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 2 January 2027 |
| Strings | **2 rows:** AI reading after a change of country (RF-172) |
| Status | The rows are in `az.ts` / `ja.ts` as drafts, signed by Dr. Fatima for team builds. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [The rules](../architecture/rf172-ai-agreement-country.md). [Batch 18](native-review-batch-18.md), the other texts of "Your country" |

## 1. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies. New here: each country has its own agreement about AI reading (AI reads a photo of a meal, or a text). After a change of country the app turns AI reading off and asks again. Neither row may sound like a warning or a fault of the person.

## 2. Rows

Flags: **LEGAL** waits for counsel too. **LEN** check length at 200% text.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `aiConsent.countryChanged` | You changed your country, so we're asking you again. Until you agree, AI reading is off. | Ölkənizi dəyişdiniz, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər süni intellektlə oxuma söndürülmüş qalır. | You changed your country, so we ask again whether you agree. Until you agree, reading with AI stays turned off. | お住まいの国を変更したため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、AIによる読み取りはオフのままです。 | Because you changed the country you live in, we are asking again whether you agree. Until you agree, reading by AI stays off. | On the AI agreement, above its text, after a change of country | LEGAL, LEN | 2 |
| 2 | `me.privacy.country.confirmAiReading` | AI reading will turn off too. We'll ask you again the next time you use it. | Süni intellektlə oxuma da söndürüləcək. Ondan növbəti dəfə istifadə etmək istəyəndə razı olub-olmadığınızı yenidən soruşacağıq. | Reading with AI will be turned off too. When you next want to use it, we'll ask again whether you agree. | AIによる読み取りもオフになります。次に使うときに、同意するかどうかをあらためておたずねします。 | Reading by AI will be off too. When you next use it, we'll ask again whether you agree. | Window "Change your country?", second paragraph, only while AI reading is on | LEGAL, LEN | 2 |

## 3. Questions for the native reviewer

1. **AZ, row 1:** does "söndürülmüş qalır" sound natural for something that stays off?
2. **AZ and JA, row 2:** the paragraph above it is about the health agreement and also says that we ask again. Is it clear that this is a second, separate question?

## 4. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
