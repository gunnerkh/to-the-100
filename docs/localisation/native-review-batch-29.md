# To-the-100: native review, batch 29 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (27 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 27 December 2026 |
| Strings | **15 rows**, one part of the app: the list of all your readings, changing one and deleting one (step 2, 2c) |
| Status | Drafts, in `az.ts` / `ja.ts` with 2c. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [Health numbers 6 and 7](../design/health-numbers.md). Replaces old rows 22 to 35 in [batch 13, section 6](native-review-batch-13.md) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 27 Dec:** the AZ and JA of rows 3, 10 and 13 have the same meaning as the signed English; approved, no changes | Dr. Fatima | Sending |
| 2 | 2c is merged, so each row here is the text in the app | Kataoka | Sending |
| 3 | Founder sends it, with batches 27 and 28 or after them | Founder | Answers |

**Row 3 will change again** when blood pressure comes from the health app (2b). The new text is row 13 of [batch 30](native-review-batch-30.md). This row is still worth checking: it is what people see until then.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What a "reading" is:** a blood pressure, blood sugar or cholesterol result that the person typed in. AZ "nəticə", JA 「数値」.
2. **How people get there:** Health numbers page, "See all readings" (row 1), the list (rows 2 to 6), a tap on one reading, the change page (rows 7 to 10), the delete window (rows 11 to 15).
3. **The app never judges a number.** No text may say or suggest that a reading is good, bad, high or low.
4. **"The range your doctor gave you":** AZ "həkiminizin dediyi aralıq", JA 「医師から言われた範囲」. Never AZ "norma" or JA 「目標」.
5. Words in { } are filled in by the app; no ending may be attached to them.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEGAL** counsel may change it. **A11Y** screen reader only. **LEN** check length at 200% text. **PZ** placeholder.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Where it shows | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pillar.healthNumbers.seeAll` | See all readings | Bütün nəticələrə baxın | Look at all the results | すべての数値を見る | See all the numbers | Health numbers page: link under the readings, once one is saved | | 3 |
| 2 | `healthNumbers.list.fromLab` | From a lab report | Analiz cavabından | From a lab report | 検査結果の用紙から | From the test result sheet | List: last line of a reading that came from a photo of a report | | 3 |
| 3 | `healthNumbers.list.helper` | The latest reading of each number counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here. | Hər göstərici üzrə ən yeni nəticəniz son 12 ayda ölçülübsə və onun həkiminizin dediyi aralıqda olduğunu özünüz bildirmisinizsə, balınızda nəzərə alınır. Bütün nəticələriniz burada saxlanılır. | For each number, your newest result is taken into account in your score if it was measured in the last 12 months and you yourself said that it is in the range your doctor told you. All your results are kept here. | それぞれのいちばん新しい数値は、過去12か月以内のもので、医師から言われた範囲内だとご自身で回答している場合に、スコアに使われます。保存した数値は、すべてここに残ります。 | The newest number of each is used in the score if it is from the past 12 months and you yourself answered that it is in the range your doctor told you. All the numbers you saved stay here. | List: small text at the end, also when the list is empty | HW, LEN | 1 |
| 4 | `healthNumbers.list.showOlder` | Show older | Köhnələri göstərin | Show the old ones | 以前の数値を表示 | Show earlier numbers | List: link after the newest 20 of one kind | | 3 |
| 5 | `healthNumbers.list.loadError` | Couldn't load your readings. Try again. | Nəticələrinizi yükləmək mümkün olmadı. Yenidən cəhd edin. | It wasn't possible to load your results. Try again. | 数値を読み込めませんでした。もう一度お試しください。 | The numbers couldn't be loaded. Please try once more. | List and change page, when the readings can't be opened; "Try again" is under it | | 3 |
| 6 | `healthNumbers.a11y.bp` | {top} over {bottom} | üst {top}, alt {bottom} | top {top}, bottom {bottom} | 上が{top}、下が{bottom} | the upper is {top}, the lower is {bottom} | List: read aloud for blood pressure, with the unit after it ("üst 128, alt 82 millimetr civə sütunu", 「上が128、下が82 水銀柱ミリメートル」) | A11Y, PZ | 2 |
| 7 | `healthNumbers.edit.title` | Change reading | Nəticəni dəyişin | Change the result | 数値を変更 | Change the number | Change page: title, with "Blood pressure" or another name under it | | 3 |
| 8 | `healthNumbers.edit.delete` | Delete this reading | Bu nəticəni silin | Delete this result | この数値を削除する | Delete this number | Change page: last button | LEN | 3 |
| 9 | `healthNumbers.edit.gone` | This reading was deleted. | Bu nəticə silinib. | This result has been deleted. | この数値は削除されました。 | This number was deleted. | Short message: the reading was deleted on another phone while this page was open | | 3 |
| 10 | `healthNumbers.edit.discardTitle` | Discard your changes? | Dəyişikliklər yadda saxlanılmasın? | Shall the changes not be saved? | 変更を保存せずに閉じますか？ | Close without saving the changes? | Window, when leaving the change page after a change. Buttons: batch 13 rows 47 and 48 (AZ "Dəyişməyə davam edin" / "Saxlamayın", JA 「編集を続ける」 / 「保存しない」) | LEN | 1 |
| 11 | `healthNumbers.deletedToast` | Reading deleted. | Nəticə silindi. | The result was deleted. | 数値を削除しました。 | The number was deleted. | Short message, after deleting | | 3 |
| 12 | `healthNumbers.delete.title` | Delete this reading? | Bu nəticə silinsin? | Shall this result be deleted? | この数値を削除しますか？ | Delete this number? | Delete window: title | | 2 |
| 13 | `healthNumbers.delete.body` | It will be deleted from all your phones. Your score may change. | Bu nəticə bütün telefonlarınızdan silinəcək. Balınız dəyişə bilər. | This result will be deleted from all your phones. Your score may change. | お使いのすべてのスマートフォンから削除されます。スコアが変わることがあります。 | It is deleted from all the smartphones you use. Your score may change. | Delete window: text | HW, LEGAL | 1 |
| 14 | `healthNumbers.delete.keep` | Keep it | Saxlayın | Keep it | 残す | Keep it | Delete window: first button | | 2 |
| 15 | `healthNumbers.delete.confirm` | Delete | Silin | Delete | 削除する | Delete | Delete window: second button | | 3 |

**Also on these screens, already in the app and in other batches:** the list's title, "Add a reading", "Not added yet", "In the target range your doctor gave you: {answer}", the boxes and questions of the change page (batch 13), and "Couldn't delete it. Try again." in the delete window (`profile.weights.deleteError`, batch 27).

## 4. Questions for the native reviewer

1. **Row 10, AZ:** the question is negative ("Shall the changes not be saved?"), and the buttons are "Dəyişməyə davam edin" and "Saxlamayın". Is it clear which button does what?
2. **Row 14, AZ:** "Saxlayın" can mean "keep" and "save". The window for deleting a weight says "Qalsın" (let it stay) for the same button. Which is better here? **JA:** 「残す」 here, 「残しておく」 there. Should both be the same?
3. **Row 3, both:** is it easy to follow for someone of 75? If not, how would you split it?
4. **Row 3, JA:** is it clear that 「それぞれ」 means blood pressure, blood sugar and cholesterol, each one by itself?
5. **Row 6, both:** is this how a nurse says a blood pressure aloud?
6. **Row 13, both:** does "your score may change" sound neutral, and not like a warning or a promise?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
