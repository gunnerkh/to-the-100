# To-the-100: native review, batch 32 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (27 Dec 2026). **Don't send yet:** the text has to be merged first (section 1) |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 27 December 2026 |
| Strings | **1 row:** the person's answers about the use of their health information differ, so Hale has turned it off (RF-226) |
| Status | The row is in `az.ts` / `ja.ts` as a draft, for team builds. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Batch 4](native-review-batch-4.md), the health-off dialog: this text uses the same words. [String inventory](string-inventory.md) row 584a |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 27 Dec:** the English is approved by the founder and Dr. Fatima | Founder, Dr. Fatima | |
| 2 | **Done 27 Dec:** the third sentence in Japanese says 「オフの間は」 ("while it is off"), at Dr. Fatima's request: Seima's draft could read as a lasting promise, but the records are used again once this is turned back on | Dr. Fatima | |
| 3 | The text is merged, so the row here is the text in the app | Kataoka | Sending |
| 4 | Founder sends it. It can go together with other batches | Founder | Answers |

Counsel also checks this text in every language before anyone outside the team has an account ([architecture 5.3.13, section 11](../architecture/architecture.md)). The native review doesn't wait for that.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What happens.** The person has answered more than once whether the app may use their health information, and the answers differ. For example, they said yes on one phone and no on another, or installed the app again and answered differently. The app can't tell which answer came last, so it turns the use off. This message then shows once on Home, with one button, "OK" (AZ “Oldu”, JA 「OK」), and no title.
2. **It must be true for one phone and for several,** so it doesn't mention phones.
3. **Nobody did anything wrong.** It mustn't sound like blame, an error or a warning. Nothing was deleted.
4. **No pressure.** Turning it on again and deleting are both free choices.
5. **What is off** is the use of health information, not the app or the phone.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEN** check length at 200% text. **GL** glossary term. **LEGAL** counsel may change it.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.privacy.healthOff.answersDiffer` | We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me. | Sağlamlıq məlumatlarınızdan istifadə barədə bir-birindən fərqli cavablarınız var. Hər ehtimala qarşı bu istifadəni söndürdük. Artıq saxladıqlarınız qalır, amma balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunmur. Profil bölməsində onları silə və ya bu istifadəni yenidən aça bilərsiniz. | About use of your health information, you have answers that differ from one another. Just in case, we turned this use off. What you've already saved stays, but isn't used to calculate your score and prepare suggestions for you. In the Profile section you can delete them or turn this use on again. | 健康情報の利用について、いただいた回答の中に、内容の異なるものがありました。念のため、健康情報の利用をオフにしました。すでに保存した記録はそのまま残りますが、オフの間は、スコアや提案に使われません。マイページから、保存した記録を削除することも、健康情報の利用をまたオンにすることもできます。 | About use of health information, among the answers we received from you, there were some whose content differed. To be safe, we turned off use of health information. Records already saved stay as they are, but while it is off, they aren't used for the score or suggestions. From My Page you can delete the saved records, or turn use of health information on again. | Yes | HW, LEGAL, LEN, GL G38 | 1 |

## 4. Questions for the native reviewer

1. **AZ, first sentence:** does "bir-birindən fərqli cavablarınız var" sound natural, and free of blame? We avoided "sizdən fərqli cavablar", because it can mean "answers different from yours".
2. **JA, first sentence:** does 「内容の異なるものがありました」 sound natural, and free of blame?
3. **AZ, second sentence:** is "Hər ehtimala qarşı" calm, and not alarming?
4. **AZ:** "istifadə" comes four times. Is that too heavy? If so, how would you say it, keeping it clear that the use of health information is what is off?
5. **JA, second sentence:** is it clear that the app turned it off, and not the person?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
