# Step 2: recorded workouts in the weekly review and on the Activity page, Azerbaijani and Japanese texts

| | |
|---|---|
| Version | 0.1, 27 December 2026. **NEEDS NATIVE REVIEW.** Meaning checked by Dr. Fatima, 27 December 2026: all approved. Her new last sentence of row 4 in Japanese is in the table, word for word (section 6) |
| Owner | Seima (localisation) |
| English from | [Dr. Fatima's ruling on active minutes](../compliance/rulings-2026-12-27-active-minutes.md), sections 2, 3, 6.1 and 6.3. Signed 27 December 2026, for team builds only |
| Where they show | [Weekly review](../design/weekly-review.md) 5.3 and 12.1, [area detail](../design/pillar-detail.md) 9.1. Drawing: [active-minutes.html](../design/step2-2026-12-27/active-minutes.html), in English only |
| In the app | Not yet. They go into `az.ts` and `ja.ts` with the pull request that shows them |
| Native review | Batch **32** is the next free number (29 to 31 are on other branches). It is made when the texts are in the app |

All rows are health wording. Row 3 replaces the text in the app today; the others are new.

## 1. Azerbaijani

| # | Key | English | AZ | Back-translation |
|---|---|---|---|---|
| 1 | `weeklyReview.q.strengthRecorded` | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} this week. Include any days you didn't record. | Qeyd olunmuş məşqlərinizə görə, bu həftə {days, plural, other {#\u00A0gün}} güc məşqi etmisiniz. Qeyd olunmamış güc məşqi günləriniz varsa, onları da sayın. | According to your recorded workouts, you did strength exercise on # days this week. If you have strength exercise days that weren't recorded, count them too. |
| 2 | `weeklyReview.catchUp.strengthRecorded` | The same with "last week" | Qeyd olunmuş məşqlərinizə görə, keçən həftə {days, plural, other {#\u00A0gün}} güc məşqi etmisiniz. Qeyd olunmamış güc məşqi günləriniz varsa, onları da sayın. | As row 1, with "last week" |
| 3 | `pillar.activity.activeMinutes.help` | From your recorded workouts. Running and interval training count double. | Qeyd olunmuş məşqlərinizdən. Qaçış və intervallı məşq iki qat sayılır. | From your recorded workouts. Running and interval training count double. |
| 4 | `pillar.activity.activeMinutes.canAdd` | Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you. | Son 7\u00A0gündə qeyd olunmuş məşqlər Hərəkət sahəsi üzrə sizə əlavə xal gətirə bilər. Bundan sonra isə onlar daha xal gətirmir. Qeyd olunmuş məşqləriniz az olsa və ya heç olmasa, bu, əleyhinizə sayılmır. | Workouts recorded in the last 7 days can bring you extra points for the Activity area. After that, they no longer bring points. If you have few recorded workouts or none at all, this isn't counted against you. |
| 5 | `pillar.activity.activeMinutes.fromTomorrow` | Today's workouts count from tomorrow. | Bugünkü məşqlər sabahdan sayılır. | Today's workouts count from tomorrow. |
| 6 | `pillar.activity.activeMinutes.tooLong` | Workouts longer than 8 hours aren't counted. | 8\u00A0saatdan uzun məşqlər sayılmır. | Workouts longer than 8 hours aren't counted. |

`\u00A0` is the no-break space between a number and its word, as in the rest of the app.

## 2. Japanese

**The word for "workout" depends on the phone,** as in Connected data: 「ワークアウト」 on iPhone, 「エクササイズ」 on Android. Only this word changes. The table has the iPhone text; on Android put 「エクササイズ」 in its place.

| # | Key | JA (iPhone) | Back-translation |
|---|---|---|---|
| 1 | `weeklyReview.q.strengthRecorded` | 記録されたワークアウトによると、今週、筋トレをした日は{days, plural, other {#日}}です。記録されていない筋トレの日があれば、それも含めてお答えください。 | According to the recorded workouts, you did strength training on # days this week. If there are strength training days that weren't recorded, include them in your answer too. |
| 2 | `weeklyReview.catchUp.strengthRecorded` | 記録されたワークアウトによると、先週、筋トレをした日は{days, plural, other {#日}}です。記録されていない筋トレの日があれば、それも含めてお答えください。 | As row 1, with "last week" |
| 3 | `pillar.activity.activeMinutes.help` | 記録されたワークアウトから計算します。ランニングとインターバルトレーニングは2倍で数えます。 | Worked out from the recorded workouts. Running and interval training are counted double. |
| 4 | `pillar.activity.activeMinutes.canAdd` | 直近7日に記録されたワークアウトは、「活動量」の点数に加算されることがあります。7日を過ぎると、加算されなくなります。記録されたワークアウトが少なくても、まったくなくても、それを理由に点数が引かれることはありません。 | Workouts recorded in the last 7 days may be added to the "Activity" points. After 7 days they are no longer added. Even if there are few recorded workouts, or none at all, no points are taken away because of it. |
| 5 | `pillar.activity.activeMinutes.fromTomorrow` | 今日のワークアウトは、明日から計算に入ります。 | Today's workouts go into the calculation from tomorrow. |
| 6 | `pillar.activity.activeMinutes.tooLong` | 8時間を超えるワークアウトは数えません。 | Workouts of more than 8 hours aren't counted. |

**Row 4 on Android, in full** (the word stands there twice): 直近7日に記録されたエクササイズは、「活動量」の点数に加算されることがあります。7日を過ぎると、加算されなくなります。記録されたエクササイズが少なくても、まったくなくても、それを理由に点数が引かれることはありません。

**For Sulaman:** six texts need one of two words in Japanese only. English and Azerbaijani have one word for both phones. How this is built is your choice, but the checks want the same placeholders in every language.

## 3. Length

Everything wraps and nothing has a fixed limit. The longest single words are AZ "məşqlərinizdən" (14 letters) and JA 「インターバルトレーニング」 (12 characters, which may break inside the word at large text). **Nothing was drawn in AZ or JA.** Row 4 is the longest: look at it at 200%.

## 4. Notes for Dr. Fatima

1. **Row 4, "Activity score":** AZ and JA say "points for the Activity area" ("xallar", 「点数」), as the app does for a single area. "Bal" and 「スコア」 are only the big score.
2. **Row 4, last sentence:** it is about **recorded** workouts, in both languages. Without that word it could sound as if doing little exercise were no problem. It doesn't say that the score never goes down.
3. **Rows 1 and 2:** "days you didn't record" became "strength exercise days that weren't recorded". The watch or phone usually records, not the person, and it is clear which days are meant.
4. **"Recorded":** AZ "qeyd olunmuş" and JA 「記録された」 are passive, so they don't sound like something the person typed into our app.

## 5. For the native readers

Most in need of a check:
1. **Row 4, both:** is "əleyhinizə sayılmır" / 「それを理由に点数が引かれることはありません」 natural and calm?
2. **Rows 1 and 2, both:** is it clear that the person still has to answer, and that the number isn't filled in?
3. **Row 3, AZ:** is "intervallı məşq" the usual word for interval training?
4. **Row 5, JA:** is 「計算に入ります」 easy to understand?

## 6. Dr. Fatima's meaning check, 27 December 2026

For team builds. The native review is still needed. Not legal or medical advice.

| Row | AZ | JA |
|---|---|---|
| 1 | Approved | Approved |
| 2 | Approved | Approved |
| 3 | Approved | Approved |
| 4 | Approved | **Last sentence changes** (below); the rest is approved |
| 5 | Approved | Approved |
| 6 | Approved | Approved |

The Android versions with 「エクササイズ」 are approved too: only that word differs.

**Row 4, JA, last sentence. New, approved for meaning:** 「記録されたワークアウトが少なくても、まったくなくても、それを理由に点数が引かれることはありません。」 (Even if there are few recorded workouts, or none at all, no points are taken away because of it.)
Why: 「不利にはなりません」 (no disadvantage) promises too much. Someone with many recorded workouts can get more points. What is true is that nothing is taken away. Seima checks the language and puts it in the table; I look again only if the meaning changes.

**Answers to section 4**
1. "Points for the Activity area": yes. It is clearer than the English, because "score" can't be mistaken for the big score.
2. "Few **recorded** workouts": yes, better than my English. **The English follows:** "Having few recorded workouts, or none, doesn't count against you." AZ and JA already say it.
3. "Strength exercise days that weren't recorded": yes. The English stays; it means the same.
4. The passive "recorded": yes.
