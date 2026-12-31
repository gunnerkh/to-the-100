# To-the-100: native review, batch 36 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (31 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 31 December 2026 |
| Strings | **2 rows,** both on an area page: food answers in a break, and parts that the daily check-in asks about |
| Status | The rows are in `az.ts` / `ja.ts` as drafts. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Nothing. The rows are in no earlier batch |
| Read with | [Area detail](../design/pillar-detail.md) 5.3 and 6.2. [String inventory](string-inventory.md) rows 423a and 393a (here rows 1 and 2) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 31 Dec:** the English and the meaning of the AZ and JA, both rows, from the back-translations. No changes | Dr. Fatima | |
| 2 | The texts are merged, so the rows here are the texts in the app | Kataoka | Sending |
| 3 | Founder sends it. It can go together with other batches | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Row 1: someone stopped answering the food question for some days.** Their last answers still count in the score for up to 14 days. The line says until when, and what makes the Food area change. It must not sound like a reproach or a warning. `{date}` is a day and month, for example "12 December" (AZ “12 dekabr”, JA 「12月12日」), and the answers still count on that day.
2. **Row 2: a short line under a part of an area,** for example "Good food groups". The area has some answers, but not enough yet. The line says where the app asks about this part. It has the same pattern as "Asked in your weekly review" (AZ “Həftəlik icmalda soruşulur”, JA 「週のふりかえりでおたずねします」).

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pillar.food.stillCounts` | Your last food answers still count, up to and including {date}. Food updates after 3 days of answers within a week. | Yeməklə bağlı son cavablarınız hələ də nəzərə alınır: {date} tarixinədək, o gün də daxil olmaqla. Bir həftə ərzində 3 gün cavab verəndən sonra “Yemək” sahəsi yenilənəcək. | Your latest answers about food are still taken into account: until the date {date}, that day included. After you answer on 3 days within one week, the Food area will update. | 直近の食事の回答は、{date}まで（当日を含む）、引き続きスコアに使われます。1週間のうち3日分の回答がそろうと、食事の項目が更新されます。 | Your most recent food answers continue to be used for the score until {date} (that day included). Once 3 days' worth of answers within one week are in, the Food area is updated. | Food page, under the name and level | HW, PH, LEN | 1 |
| 2 | `pillar.detail.gapCheckIn` | Asked in your daily check-in | Gündəlik qeyddə soruşulur | Asked in the daily check-in | 今日のチェックでおたずねします | We ask in Today's Check | Food, Alcohol and Mood pages, under a part, while the area has too few answers | GL G39 | 2 |

## 4. Questions for the native reviewer

1. **JA, row 2:** 「今日のチェック」 is the name of the daily check-in. The line also shows after today's check-in is done. Can it then be read as "today only", as if the question were still to come today? If so, what would you write?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
