# To-the-100: native review, batch 30 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (27 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 31 December 2026 (row 15) |
| Strings | **15 rows**: the calendar and leaving blood sugar out of the score (step 2, 2d), and blood pressure from another health app (2b) |
| Status | Drafts, **not in the app yet**. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Health numbers 4.6, 5.2, 6.1 and 7.1](../design/health-numbers.md). Rows 1 to 11 are the same as in [step2-2d-strings.md](step2-2d-strings.md); rows 12 to 15 are rows 37 to 40 of `step2-connected-data-strings.md`. **Row 13 replaces row 3 of [batch 29](native-review-batch-29.md)** |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 27 Dec:** the AZ and JA of all 15 rows have the same meaning as the signed English. Rows 7 and 10 AZ were changed first. Row 15, AZ and JA, new on 31 Dec because its English changed later on 27 Dec, was approved on 31 Dec. Nothing is open | Dr. Fatima | Sending |
| 2 | 2d is built and merged (rows 2 to 6 and 8 to 11), and 2b (rows 1, 7 and 12 to 15), so each row here is the text in the app | Sulaman, then Kataoka | Sending |
| 3 | Founder sends it, with batch 29 or after it | Founder | Answers |

**Still open, but doesn't hold up sending:** a physician and counsel still have to answer questions about blood pressure from another app (row 7), and the advisors haven't signed off leaving blood sugar out (rows 8 to 11). If the English changes, these rows change too.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **The calendar (rows 2 to 6):** people choose the day a reading was measured. A tap on the month name opens a page with the years and the months.
2. **Blood pressure from another health app (rows 1, 7 and 12 to 15):** the app copies the reading and never reacts to the number. It asks one question: is the reading in the target range your doctor gave you? The numbers stay on the phone that copied them (row 14). Row 7 stands on the page of every such reading, whatever the number is. It must be clear that nobody is checking, and it must not sound like a warning about this reading.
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
| 12 | `healthNumbers.list.notAnswered` | Not answered yet, so it doesn't count in your score. | Bu sual hələ cavablanmayıb, ona görə nəticə balınızda nəzərə alınmır. | This question isn't answered yet, so the reading isn't taken into account in your score. | まだ回答がないため、スコアには使われていません。 | There is no answer yet, so it isn't used in the score. | Under a blood pressure reading from another app, until the person answers "Is it in the target range your doctor gave you?" | HW, LEN | 1 |
| 13 | `healthNumbers.list.helper` (**replaces batch 29 row 3**) | For each number, only the latest reading you've answered for can count in your score. It counts if it's from the last 12 months and you answered that it's in the target range your doctor gave you. Readings you've answered for are kept here. If you haven't answered for a reading from another health app, a newer one replaces it. | Hər göstərici üzrə yalnız sualına cavab verdiyiniz ən yeni nəticə balınızda nəzərə alına bilər. O, son 12 ayda ölçülübsə və həkiminizin dediyi aralıqda olduğunu bildirmisinizsə, nəzərə alınır. Cavab verdiyiniz nəticələr burada saxlanılır. Başqa bir sağlamlıq tətbiqindən gələn nəticə üzrə suala cavab verməmisinizsə, daha yeni nəticə onu əvəz edir. | For each number, only the newest reading whose question you answered can be taken into account in your score. It is taken into account if it was measured in the last 12 months and you said that it is in the range your doctor told you. Readings you answered for are kept here. If you haven't answered the question for a reading that came from another health app, a newer reading replaces it. | それぞれの数値について、スコアに使われることがあるのは、質問に回答した記録のうち、いちばん新しいものだけです。過去12か月以内の記録で、医師から言われた範囲内だと回答している場合に使われます。回答した記録は、ここに残ります。別の健康管理アプリから取り込んだ記録に回答していない場合は、より新しい記録に置き換わります。 | For each number, only the newest of the records you answered the question for may be used in the score. It is used if it is a record from the past 12 months and you answered that it is in the range your doctor told you. Records you answered for stay here. If you haven't answered for a record brought in from another health app, it is replaced by a newer record. | List of all readings: small text at the end, also when the list is empty | HW, LEN | 1 |
| 14 | `healthNumbers.list.numbersElsewhere` | The numbers aren't on this phone. They're kept only on the phone that read them. | Rəqəmlər bu telefonda yoxdur. Onlar yalnız məlumatı oxuyan telefonda saxlanılır. | The numbers aren't on this phone. They are kept only on the phone that read the data. | 数値はこのスマートフォンにはありません。データを読み込んだスマートフォンにだけ保存されています。 | The numbers aren't on this smartphone. They are saved only on the smartphone that read the data. | List and the reading's own page, on the person's other phone: in place of the numbers | HW, LEN | 2 |
| 15 | `healthNumbers.delete.bodyHealthApp` | This deletes the reading in this app, on all your phones. It isn't deleted from the health app it came from. It normally won't come back to this app. If it does, you can delete it again. Your score may change. | Bu nəticə bütün telefonlarınızda bu tətbiqdən silinəcək. Gəldiyi sağlamlıq tətbiqindən isə silinmir. Adətən o, bu tətbiqə bir daha qayıtmır. Qayıtsa, onu yenidən silə bilərsiniz. Balınız dəyişə bilər. | This reading will be deleted from this app on all your phones. It isn't deleted from the health app it came from. Normally it doesn't come back to this app again. If it comes back, you can delete it again. Your score may change. | お使いのすべてのスマートフォンで、このアプリから削除されます。取り込み元の健康管理アプリからは削除されません。通常、削除した数値がこのアプリに戻ることはありません。戻った場合は、もう一度削除できます。スコアが変わることがあります。 | It is deleted from this app on all the smartphones you use. It isn't deleted from the health app it was brought in from. Normally, a deleted reading doesn't come back to this app. If it comes back, you can delete it again. Your score may change. | Delete window for a blood pressure reading from another app: text. Title and buttons: batch 29 rows 12, 14 and 15 | HW, LEGAL, LEN | 1 |

## 4. Questions for the native reviewer

1. **Row 7, both:** is it clear at once that nobody is checking these numbers? Does it sound calm, and not like a warning about this reading?
2. **Row 7, JA:** is 「警告」 too strong here? If so, which word is softer and just as clear?
3. **Rows 8 and 11, AZ:** do "alınmasın" and "alınsın" sound natural on a link and as the name of a switch? Another choice for row 8 is "Qan şəkərini balda nəzərə almamaq", like "Çəki rəqəmlərini gizlətmək" in the settings.
4. **Row 10, AZ:** does "Seçiminizə görə" sound natural, and is it clear that this was the person's own choice? Would "Öz seçiminizlə" be better?
5. **Row 10, both:** is it clear that nothing is wrong?
6. **Rows 2 and 3, JA:** is one character enough as a heading, also when it is read aloud?
7. **Row 13, both:** is it easy to follow for someone of 75? **JA:** it says 「記録」 for one reading, because 「数値」 already means blood pressure, blood sugar or cholesterol here. Is that clear?
8. **Row 12, both:** does it sound neutral, and not like a reproach for not answering?
9. **Row 15, both:** is it clear that the reading goes from our app only, and stays in the other app?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
