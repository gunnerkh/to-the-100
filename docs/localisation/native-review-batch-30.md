# To-the-100: native review, batch 30 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (27 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 27 December 2026 |
| Strings | **11 rows**: the calendar and leaving blood sugar out of the score (step 2, 2d), and blood pressure from another health app (2b) |
| Status | Drafts, **not in the app yet**. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Health numbers 4.6, 5.2, 6.1 and 7.1](../design/health-numbers.md). Same rows as [step2-2d-strings.md](step2-2d-strings.md) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 27 Dec:** the AZ and JA of all 11 rows have the same meaning as the signed English. Rows 7 and 10 AZ were changed first | Dr. Fatima | Sending |
| 2 | 2d is built and merged (rows 2 to 6 and 8 to 11), and 2b (rows 1 and 7), so each row here is the text in the app | Sulaman, then Kataoka | Sending |
| 3 | Founder sends it, with batch 29 or after it | Founder | Answers |

**Still open, but doesn't hold up sending:** a physician and counsel still have to answer questions about blood pressure from another app (row 7), and the advisors haven't signed off leaving blood sugar out (rows 8 to 11). If the English changes, these rows change too.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **The calendar (rows 2 to 6):** people choose the day a reading was measured. A tap on the month name opens a page with the years and the months.
2. **Blood pressure from another health app (rows 1 and 7):** the app copies the reading and never reacts to the number. Row 7 stands on the page of every such reading, whatever the number is. It must be clear that nobody is checking, and it must not sound like a warning about this reading.
3. **Leaving blood sugar out (rows 8 to 11):** anyone can choose this, for any reason, and the app doesn't ask why. The score can then go up, go down or stay the same, so no text may promise anything.
4. **The app never judges a number.** No text may say or suggest that a reading is good, bad, high or low.
5. Words in { } are filled in by the app; no ending may be attached to them.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEGAL** counsel may change it. **A11Y** screen reader only. **LEN** check length at 200% text. **PZ** placeholder.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Where it shows | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `healthNumbers.list.fromHealthApp` | From another health app | Başqa bir sağlamlıq tətbiqindən | From another health app | 別の健康管理アプリから | From another health app | Under a blood pressure reading that came from another app: where it came from | | 3 |
| 2 | `healthNumbers.when.year` | Year | İl | Year | 年 | Year | Calendar: heading over the years | | 3 |
| 3 | `healthNumbers.when.month` | Month | Ay | Month | 月 | Month | Calendar: heading over the months | | 3 |
| 4 | `healthNumbers.when.previousMonthA11y` | Previous month | Əvvəlki ay | Previous month | 前の月 | Previous month | Calendar: read aloud for the left arrow | A11Y | 3 |
| 5 | `healthNumbers.when.nextMonthA11y` | Next month | Növbəti ay | Next month | 次の月 | Next month | Calendar: read aloud for the right arrow | A11Y | 3 |
| 6 | `healthNumbers.when.chooseMonthA11y` | {month}. Choose month and year | {month}. Ay və il seçin | {month}. Choose month and year | {month}。年と月を選ぶ | {month}. Choose year and month | Calendar: read aloud for the month name, for example "September 2025. Choose month and year" | A11Y, PZ | 3 |
| 7 | `healthNumbers.imported.notChecked` | The app doesn't check these numbers or warn you about them. | Tətbiq bu rəqəmləri yoxlamır və onlarla bağlı sizə xəbərdarlıq etmir. | The app doesn't check these numbers and doesn't warn you about them. | このアプリがこの数値をチェックしたり、数値について警告したりすることはありません。 | This app never checks these numbers or warns about them. | Page of a blood pressure reading from another app. Above it, only if measured today: "If you feel unwell now, call {emergencyNumber}." Below it: "If you have questions about this reading, talk to your doctor." (batch 13) | HW, LEGAL, LEN | 1 |
| 8 | `healthNumbers.sugar.leaveOut` | Leave blood sugar out of my score | Qan şəkəri balımda nəzərə alınmasın | Blood sugar should not be taken into account in my score | 血糖値をスコアに使わない | Don't use blood sugar in the score | Health numbers page: link. Page for adding blood sugar: name of a switch | HW, LEN | 1 |
| 9 | `healthNumbers.sugar.leaveOutHelper` | Your score is then worked out without it. | Onda balınız qan şəkəri olmadan hesablanır. | Your score is then worked out without blood sugar. | スコアは、血糖値を除いて計算されます。 | The score is worked out leaving out blood sugar. | Under row 8, small text | HW | 2 |
| 10 | `healthNumbers.sugar.leftOut` | Left out of your score | Seçiminizə görə balınızda nəzərə alınmır | By your choice, not taken into account in your score | スコアに使わない設定です | It is set not to be used in the score | Health numbers page, after row 8 was chosen, also read aloud; list of all readings, under "Blood sugar" | HW, LEN | 1 |
| 11 | `healthNumbers.sugar.addBack` | Count it again | Yenidən nəzərə alınsın | It should be taken into account again | またスコアに使う | Use it in the score again | Health numbers page: link under row 10, undoes row 8 | HW | 2 |

## 4. Questions for the native reviewer

1. **Row 7, both:** is it clear at once that nobody is checking these numbers? Does it sound calm, and not like a warning about this reading?
2. **Row 7, JA:** is 「警告」 too strong here? If so, which word is softer and just as clear?
3. **Rows 8 and 11, AZ:** do "alınmasın" and "alınsın" sound natural on a link and as the name of a switch? Another choice for row 8 is "Qan şəkərini balda nəzərə almamaq", like "Çəki rəqəmlərini gizlətmək" in the settings.
4. **Row 10, AZ:** does "Seçiminizə görə" sound natural, and is it clear that this was the person's own choice? Would "Öz seçiminizlə" be better?
5. **Row 10, both:** is it clear that nothing is wrong?
6. **Rows 2 and 3, JA:** is one character enough as a heading, also when it is read aloud?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
