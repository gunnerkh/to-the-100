# Step 2: calendar, blood sugar left out (2d) and imported blood pressure (2b), Azerbaijani and Japanese texts

| | |
|---|---|
| Version | 0.1, 27 December 2026. **NEEDS NATIVE REVIEW.** Meaning approved by Dr. Fatima, 27 December 2026: all rows, with her corrections in rows 7 and 10 in Azerbaijani (section 5) |
| Owner | Seima (localisation) |
| English from | Dr. Fatima's rulings of 27 December 2026, section 8 (rows 1 to 7), and [her rulings of 5 and 12 December, section 9](../compliance/health-numbers-ruling-2026-12-05.md) (rows 8 to 11). All signed |
| Where they show | [Health numbers](../design/health-numbers.md) 4.6, 5.2, 6.1, 7.1 |
| Lengths from | [readings-2-fit-check.html](../design/step2-2026-12-27/readings-2-fit-check.html), a 360 pt wide phone |

HW = health wording.

## 1. Texts

| # | Key | English | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|---|---|
| 1 | `healthNumbers.list.fromHealthApp` | From another health app | Başqa bir sağlamlıq tətbiqindən | From another health app | 別の健康管理アプリから | From another health app |
| 2 | `healthNumbers.when.year` | Year | İl | Year | 年 | Year |
| 3 | `healthNumbers.when.month` | Month | Ay | Month | 月 | Month |
| 4 | `healthNumbers.when.previousMonthA11y` | Previous month | Əvvəlki ay | Previous month | 前の月 | Previous month |
| 5 | `healthNumbers.when.nextMonthA11y` | Next month | Növbəti ay | Next month | 次の月 | Next month |
| 6 | `healthNumbers.when.chooseMonthA11y` | {month}. Choose month and year | {month}. Ay və il seçin | {month}. Choose month and year | {month}。年と月を選ぶ | {month}. Choose year and month |
| 7 | `healthNumbers.imported.notChecked` (new, HW) | The app doesn't check these numbers or warn you about them. | Tətbiq bu rəqəmləri yoxlamır və onlarla bağlı sizə xəbərdarlıq etmir. | The app doesn't check these numbers and doesn't warn you about them. | このアプリがこの数値をチェックしたり、数値について警告したりすることはありません。 | This app never checks these numbers or warns about them. |
| 8 | `healthNumbers.sugar.leaveOut` (HW) | Leave blood sugar out of my score | Qan şəkəri balımda nəzərə alınmasın | Blood sugar should not be taken into account in my score | 血糖値をスコアに使わない | Don't use blood sugar in the score |
| 9 | `healthNumbers.sugar.leaveOutHelper` (HW) | Your score is then worked out without it. | Onda balınız qan şəkəri olmadan hesablanır. | Your score is then worked out without blood sugar. | スコアは、血糖値を除いて計算されます。 | The score is worked out leaving out blood sugar. |
| 10 | `healthNumbers.sugar.leftOut` (HW) | Left out of your score | Seçiminizə görə balınızda nəzərə alınmır | By your choice, not taken into account in your score | スコアに使わない設定です | It is set not to be used in the score |
| 11 | `healthNumbers.sugar.addBack` (HW) | Count it again | Yenidən nəzərə alınsın | It should be taken into account again | またスコアに使う | Use it in the score again |

## 2. Where each shows, and its room

The widths are read from the fit check's page code. "200%" is the largest text size; the text itself is then 34 pt (30 pt for small text). All visible texts may wrap, so the limit is the longest word, not the whole line.

| # | Where | Room | Length EN / AZ / JA (characters) |
|---|---|---|---|
| 1 | Source line of an imported reading: list row, area page, the reading's own page | List row 260 pt (small text), area page 296 pt, own page 328 pt (small text) | 23 / 31 / 11 |
| 2 | Heading over the years | 328 pt | 4 / 2 / 1 |
| 3 | Heading over the months | 328 pt | 5 / 2 / 1 |
| 4, 5 | Read aloud only: left and right arrow | No limit | — |
| 6 | Read aloud only: the month name | No limit | — |
| 7 | Own page of every imported reading whose numbers are on this phone, always, between `healthNumbers.safety.urgent` and `healthNumbers.safety.doctor` | 328 pt. **Not in the fit check yet** | 59 / 69 / 41 |
| 8 | Text link on the area page; label of the switch on the blood sugar entry screen | Link 296 pt, switch label 261 pt | 33 / 35 / 12 |
| 9 | Under row 8, both places | 296 pt and 328 pt (small text) | 41 / 43 / 19 |
| 10 | Area page, blood sugar row, also announced; All readings, under the blood sugar heading | 296 pt, and 328 pt (small text) | 22 / 40 / 12 |
| 11 | Text link on the area page, in the place of row 8 | 296 pt | 14 / 22 / 8 |

- In Azerbaijani, rows 1, 2, 3, 8 and 9 are word for word the same as the stand-ins in the fit check. Row 11 is three letters longer, and row 10 is 16 characters longer, so row 10 needs a new look at 200%. In Japanese, no row is more than one character longer than its stand-in.
- Row 7 needs a new drawing at 200% in both languages, together with the two lines around it.

## 3. Notes

- **The word for the score** is the one the app already uses: AZ "bal" ("balınız", "balınızda nəzərə alınır"), JA 「スコア」 (「スコアに使われます」). Row 8 says "balımda" (my score), as the English does; the consent text already uses "Balımı" the same way.
- **Row 1** uses the same words as the footer of the list and the delete window. AZ follows "Analiz cavabından" (from a lab report).
- **Row 6:** Japanese says the year first, as in 「2025年9月」. Azerbaijani adds no ending to {month}.
- **Row 7:** says nothing about the number itself. "High", "low" and "normal" are not used in any language.
- **Rows 8 and 11** are used for a link, and row 8 also for a switch. Both are written as the person's own wish, so row 8 stays true when the switch reads "on".
- **Row 10 in Azerbaijani** doesn't say "çıxarılıb" (taken out): with a score it sounds like points taken away. "Seçiminizə görə" shows that this was the person's choice, as 「設定」 does in Japanese.
- **Rows 9 and 10** don't say which way the score moves.

## 4. For the native readers

Most in need of a check:

1. **Row 7, both languages.** Is it clear at once that nobody is checking these numbers, without sounding like a warning about this reading? Is 「警告」 too strong in Japanese?
2. **Rows 8 and 11 in Azerbaijani.** Do "alınmasın" and "alınsın" sound natural on a link and a switch? Another choice for row 8: "Qan şəkərini balda nəzərə almamaq", in the style of "Çəki rəqəmlərini gizlətmək".
3. **Row 10, both languages.** Is it clear that the person chose this, and that nothing is wrong?
4. **Rows 2 and 3 in Japanese.** One character alone as a heading: does a screen reader say it clearly?

## 5. Dr. Fatima's check, 27 December 2026

| Row | AZ | JA |
|---|---|---|
| 1 to 6, 8, 9, 11 | Approved | Approved |
| 7 | **Corrected:** "sizə" (you) added. Without it, the line could be read as "there is no warning about these numbers", so as good news | Approved: 「このアプリが」 makes clear that it is about what the app does |
| 10 | **Corrected:** "Seçiminizə görə" (by your choice) added. The app says "balınızda nəzərə alınmır" also about readings that don't count for other reasons, and in "All readings" no link shows that this was the person's choice | Approved: 「設定」 shows the choice |

- Both corrections are my wording: the native reader checks whether they sound natural.
- **Seima, 27 December 2026:** both read naturally to me, no change. The lengths in section 2 and the note on row 10 in section 3 now follow the corrected texts. All rows are in [native review batch 30](native-review-batch-30.md).
