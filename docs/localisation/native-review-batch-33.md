# To-the-100: native review, batch 33 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (31 Dec 2026). **Don't send yet:** the texts have to be merged first (section 1) |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 31 December 2026 |
| Strings | **8 rows:** five in Snap or say (what the app can't save yet, nothing to save, the voice screen), two about points in an area, one about adding a number from a test |
| Status | The rows are in `az.ts` / `ja.ts` as drafts. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | [Batch 3](native-review-batch-3.md) rows 20, 21 and 22 (here rows 3, 5 and 4). The other rows are in no earlier batch |
| Read with | [Snap or say](../design/snap-confirm.md). [String inventory](string-inventory.md) rows 386, 403 and 513 (here rows 7, 6 and 8) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 31 Dec:** Dr. Fatima set the English of rows 2, 5, 6, 7 and 8; the English of row 1 stays as it was | Dr. Fatima | |
| 2 | **Done 31 Dec:** the meaning of the AZ and JA, all 8 rows, from the back-translations. Row 8 AZ was changed: "your latest test" was too narrow | Dr. Fatima | |
| 3 | The texts are merged, so the rows here are the texts in the app | Kataoka | Sending |
| 4 | Founder sends it. It can go together with other batches | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Rows 1 to 5: logging a meal by photo or voice.** The app saves food groups and alcoholic drinks. It can't save a walk or time with other people yet, so it leaves them out and says so (row 1).
2. **Row 2 shows after the person taps "Looks right"** when nothing in the list has a food group, for example only water. The person did nothing wrong. The app may have read it wrongly, so the second sentence says what they can do. The buttons on that screen say "Change" (AZ “Dəyişin”, JA 「変更」) and "Add an item" (AZ “Nəsə əlavə edin”, JA 「項目を追加」).
3. **Row 5 has local everyday foods,** so the three languages differ. No alcohol, no activity and no other people in the examples.
4. **Rows 6 and 7: points in one area, for example Activity.** An area has several parts. Some may not be measured yet, and those don't lower the points. Row 7 must not say that the whole area is complete.
5. **Row 8:** `{number}` becomes "blood sugar" or "cholesterol" (AZ “qan şəkəri”, “xolesterin”; JA 「血糖値」「コレステロール」). Nothing can be attached to it in AZ.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `snap.leftOut` | We can't save activity or time with people yet, so we left that out. | Hərəkəti və başqaları ilə keçirdiyiniz vaxtı hələ yadda saxlaya bilmirik, ona görə onları əlavə etmədik. | We can't yet save activity and the time you spend with others, so we didn't add them. | 活動や、人と過ごした時間はまだ保存できないため、含めていません。 | Activity, and time spent with people, can't be saved yet, so they aren't included. | Above the list of what was read; alone after a voice log with nothing else in it | LEN | 1 |
| 2 | `snap.nothingToSave` | We didn't find a food group here, so there was nothing to save. If that's not right, change or add an item. | Burada heç bir qida qrupu tapmadıq, ona görə yadda saxlamağa bir şey olmadı. Belə deyilsə, siyahıda dəyişiklik edin və ya nəsə əlavə edin. | We found no food group here, so there wasn't anything to save. If it isn't so, make a change in the list or add something. | 食品グループに当てはまるものが見つからなかったため、保存するものがありませんでした。違っている場合は、項目を変更するか、追加してください。 | Nothing that fits a food group was found, so there was nothing to save. If that's different, change an item or add one. | After "Looks right", also read aloud | HW, LEN | 1 |
| 3 | `snap.voice.prompt` | Tell us what you ate or drank | Nə yediyinizi və ya içdiyinizi deyin | Say what you ate or drank | 食べたもの、飲んだものを教えてください | Please tell us the things you ate and drank | Voice screen, above the text field | | 2 |
| 4 | `snap.voice.fieldLabel` | What you ate or drank | Yedikləriniz və ya içdikləriniz | The things you ate or drank | 食べたもの、飲んだもの | Things eaten, things drunk | Label of the text field | | 2 |
| 5 | `snap.voice.examples` | For example: “Lentil soup, bread and a salad” · “A banana, nuts and a glass of milk” | Məsələn: «Mərci şorbası, çörək və salat» · «Alma, qoz-fındıq və bir stəkan ayran» | For example: "Lentil soup, bread and salad" · "An apple, nuts and a glass of ayran" | 例：「味噌汁とご飯」・「バナナとナッツ、牛乳1杯」 | Example: "Miso soup and rice" · "A banana and nuts, one glass of milk" | Voice screen, under the prompt | HW, LEN | 2 |
| 6 | `pillar.detail.pointsCounted` | Counted from the parts measured now. Parts not measured don't lower this area. | Hazırda ölçülən hissələrə əsasən hesablanıb. Ölçülməyən hissələr bu sahənin xalını aşağı salmır. | Calculated based on the parts measured at present. Parts that aren't measured don't bring down this area's points. | 現在スコアに入っている要素だけで計算しています。入っていない要素があっても、この項目の点数は下がりません。 | Calculated only from the parts that are in the score now. Even if some parts aren't in it, this area's points don't go down. | Area page, under the points | HW, LEN, GL G99 | 1 |
| 7 | `pillar.detail.allPoints` | You have all {points} points from the parts measured now. | Hazırda ölçülən hissələr üzrə {points} xalın hamısını toplamısınız. | For the parts measured at present, you have collected all of the {points} points. | 現在スコアに入っている要素では、{points}点すべてを取れています。 | In the parts that are in the score now, you have got all {points} points. | Area page, first card, when every measured part has its full points | HW, PH, GL G03 | 1 |
| 8 | `pillar.healthNumbers.addFromTest` | Add your {number} from a recent test. | Bu yaxınlarda verdiyiniz analizdəki {number} göstəricisini əlavə edin. | Add the {number} figure from a test you had recently. | 最近の検査の{number}を追加してください。 | Please add the {number} from a recent test. | Health numbers page, first card | HW, PH, LEN, GL G92 | 2 |

## 4. Questions for the native reviewer

1. **AZ, row 1:** is "Hərəkəti … yadda saxlaya bilmirik" clear as "we can't save your activity", or would people say it another way?
2. **AZ, row 2:** do "yadda saxlamağa bir şey olmadı" and "Belə deyilsə" sound natural, and free of blame?
3. **JA, row 2:** is 「違っている場合は」 clear as "if we got this wrong"?
4. **AZ, row 4:** is "Yedikləriniz və ya içdikləriniz" a natural label above an empty field?
5. **Row 5:** would people your parents' age say these examples out loud like this? If not, which everyday foods fit better? Keep them without alcohol.
6. **AZ, rows 6 and 7:** is "ölçülən hissələr" clear for the parts of an area the app has information about? If not, what would you say?
7. **JA, rows 6 and 7:** we say "in the score" (スコアに入っている) and not "measured" (測定). Is that clear? Does 「取れています」 in row 7 sound warm, and not like an exam?
8. **AZ, row 8:** does "Bu yaxınlarda verdiyiniz analizdəki" sound natural for "from a test you had recently"?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
