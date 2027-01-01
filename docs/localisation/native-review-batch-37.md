# To-the-100: native review, batch 37 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.2 (1 Jan 2027). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 1 January 2027 (row 6 has a second place; row 14 added) |
| Strings | **14 rows:** 10 new ones about Activity and the wheelchair question, 1 for the same link on the Smoke-free page, and 3 older ones where the Azerbaijani word for "wheelchair" changed |
| Status | The rows are in `az.ts` / `ja.ts` as drafts. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | The AZ of [batch 2](native-review-batch-2.md) row 87, [batch 4](native-review-batch-4.md) row 12 and [batch 27](native-review-batch-27.md) row 49 |
| Read with | [Area detail](../design/pillar-detail.md) 4.5, 12 and 14.4. [String inventory](string-inventory.md) rows 453a to 453h, 575b, 575c, 395a and 395b |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 31 Dec:** the English and the meaning of the AZ and JA, from the back-translations, rows 1 to 13. Row 14 has no health wording. "Yet" (hələ, まだ) stays; never "soon". "təkərli kreslo" replaces "əlil arabası" everywhere | Dr. Fatima | |
| 2 | The texts are merged, so the rows here are the texts in the app | Kataoka | Sending |
| 3 | Founder sends it. It can go together with other batches | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **What it is about.** Activity is measured from steps. That says nothing about someone who uses a wheelchair, so the app leaves the area out and says so. The limit is the app's, never the person's.
2. **The tone.** Plain and respectful. Nothing that sounds like pity, blame or a promise, and nothing that says someone can't be active. Row 2 must not press for an answer.
3. **Row 1 is also read by people who don't use a wheelchair,** in the text about how the score works.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEGAL** counsel reads it too. **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder. **A11Y** only for the screen reader.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `pillar.activity.wheelchair.notMeasured` | The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score. | Tətbiq təkərli kreslodan istifadə edənlər üçün Hərəkət sahəsini hələ ölçə bilmir. Bu sahə 0 kimi hesablanmır. Bal üçün istənilən başqa 6 sahə kifayətdir. | The app can't yet measure the Activity area for those who use a wheelchair. This area isn't counted as 0. Any 6 other areas are enough for a score. | このアプリではまだ、車いすを使う方の活動量を測ることができません。0点として計算することはありません。ほかの項目のうち、どれか6⁠項目があれば、スコアが表示されます。 | This app can't yet measure the activity of people who use a wheelchair. It is never calculated as 0 points. With any 6 of the other areas, a score is shown. | Activity page after "Yes"; How your score works, for everyone | HW, LEN, GL G09 | 1 |
| 2 | `pillar.activity.wheelchair.line` | Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you. | Bu suala cavab verilənə qədər Hərəkət sahəsi nəzərə alınmır. Tətbiq bu sahəni sizin üçün ölçə bilib-bilməyəcəyini cavabınızdan öyrənir. | Until this question is answered, the Activity area isn't taken into account. The app learns from your answer whether or not it can measure this area for you. | この質問への回答があるまで、活動量はスコアに入りません。回答をもとに、アプリで活動量を測れるかどうかがわかります。 | Until there is an answer to this question, Activity isn't in the score. From the answer, it becomes clear whether the app can measure Activity. | Activity page, under the question | HW, LEN, GL G09 | 1 |
| 3 | `pillar.detail.notMeasured` | Not measured | Ölçülmür | Not measured | スコアに入っていません | Not in the score | Activity page, the level under the name | HW, LEN | 1 |
| 4 | `pillar.activity.whyGeneral` | Moving more during the day is linked to a longer, healthier life. | Gün ərzində daha çox hərəkət etmək uzun və sağlam həyatla əlaqəlidir. | Moving more during the day is linked to a long and healthy life. | 日中によく体を動かすことは、健康で長生きすることと関連しています。 | Moving your body well during the day is associated with living long in good health. | Why Activity matters, after "Yes" and without an answer | HW | 2 |
| 5 | `pillar.activity.addQuestion` | Answer one question about using a wheelchair. | Təkərli kreslodan istifadə barədə bir suala cavab verin. | Answer one question about using a wheelchair. | 車いすの使用について、1つの質問に答えてください。 | Please answer one question about wheelchair use. | Areas to add | HW | 2 |
| 6 | `pillar.activity.wheelchair.change`, `pillar.detail.changeAnswer` | Change answer | Cavabı dəyişin | Change the answer | 回答を変更 | Change answer | Link on the Activity page and on the Smoke-free page, under the tobacco line |  | 2 |
| 7 | `pillar.activity.wheelchair.changeA11y` | Change answer: Do you use a wheelchair? | Cavabı dəyişin: Təkərli kreslodan istifadə edirsiniz? | Change the answer: Do you use a wheelchair? | 回答を変更：車いすを使っていますか？ | Change answer: Do you use a wheelchair? | The link on the Activity page, screen reader | A11Y | 2 |
| 8 | `home.areas.notMeasuredNowA11yLabel` | {area}, not measured | {area}: ölçülmür | {area}: not measured | {area}、スコアに入っていません | {area}, not in the score | Home, Your areas, screen reader | A11Y, PH | 2 |
| 9 | `scoreInfo.change.pausedActivityQuestion` | Not counted in your score right now: Activity. There's one question about it. | Hərəkət sahəsi hazırda balınıza hesablanmır. Bununla bağlı bir sual var. | The Activity area isn't counted in your score right now. There is one question about it. | 活動量は、今はスコアに入っていません。これについて、質問が1つあります。 | Activity isn't in the score now. There is one question about this. | What changed this week | HW, GL G09 | 1 |
| 10 | `scoreInfo.change.answerQuestion` | Answer the question | Suala cavab verin | Answer the question | 質問に答える | Answer the question | Link under row 9 |  | 2 |
| 11 | `onboarding.profile.wheelchair` | Do you use a wheelchair? | Təkərli kreslodan istifadə edirsiniz? | Do you use a wheelchair? | 車いすを使っていますか？ | Do you use a wheelchair? | Setup, Profile and the Activity page. **AZ word changed 31 Dec** | HW | 1 |
| 12 | `profile.wheelchair.row` | Wheelchair | Təkərli kreslo | Wheelchair (wheeled armchair) | 車いす | Wheelchair | Profile, a row on its own. **AZ word changed 31 Dec** | HW | 1 |
| 13 | `me.privacy.deleteHealth.deleted.wheelchair` | Your answer about using a wheelchair | Təkərli kreslodan istifadə barədə cavabınız | Your answer about using a wheelchair | 車いすの使用についての回答 | Answer about wheelchair use | Delete my health information, list. **AZ word changed 31 Dec** | LEGAL, HW | 2 |
| 14 | `pillar.detail.changeAnswerA11y` | Change answer: {part} | Cavabı dəyişin: {part} | Change the answer: {part} | 回答を変更：{part} | Change answer: {part} | The link on the Smoke-free page, screen reader. `{part}` is the name of the line, "Tobacco and nicotine" | A11Y, PH | 2 |

## 4. Questions for the native reviewer

1. **AZ, all rows with the word:** does "təkərli kreslo" clearly mean a wheelchair to people aged 40 to 80, and not an office chair on wheels? This matters most in row 12, which stands alone. We no longer use "əlil arabası", because it labels the person. If you can, ask someone who uses a wheelchair.
2. **JA, row 3:** 「スコアに入っていません」 stands where other areas show a level. Is it clear and not too long there?
3. **JA, row 1:** is 「車いすを使う方」 respectful, and is it clear that the limit is the app's?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
