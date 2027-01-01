# To-the-100: native review, batch 39 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (1 Jan 2027). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 1 January 2027 |
| Strings | **12 rows:** workouts and strength from the phone's health app (decision 104). The question for people who are already connected (rows 1 to 4), active minutes on the Activity page (rows 5 to 10), the strength line in the weekly review (rows 11 and 12) |
| Status | Drafts by an AI language reviewer. Rows 5 and 7 are in the app; the others aren't. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Replaces | Batch 20 rows for `me.connectHealth.title` and `me.connectHealth.body`, once step 2a is merged (rows 2 and 3 here) |
| Read with | [Permissions 7.2](../design/permissions.md#72-people-who-are-already-connected-one-question), [area page 4.6](../design/pillar-detail.md#46-activity-with-recorded-workouts-every-state), [weekly review 15.1](../design/weekly-review.md#151-the-strength-question-with-recorded-workouts-every-state). Rows 2 to 4 are rows 27 to 29 of [step2-connected-data-strings.md](step2-connected-data-strings.md). Rows 6 and 8 to 12 are in `step2-active-minutes-strings.md`, which comes with pull request 598 |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | Row 1: the meaning of the AZ and JA, from the back-translations. **Done 1 Jan;** her change to the JA is in the row. English signed 1 Jan 2027 | Dr. Fatima | Sending |
| 2 | Rows 2 to 12: **done,** approved for meaning, for team builds (rows 5 and 7 on 1 Jan 2027, the others on 27 Dec 2026) | Dr. Fatima | Sending |
| 3 | Row 1 is true only if the phone's window asks for the new items alone, on iPhone and in Health Connect. If not, its English changes | Sulaman | Building row 1 |
| 4 | The texts are merged, so the rows here are the texts in the app | Sulaman, then Kataoka | Sending |
| 5 | Founder sends it. It can go together with other batches | Founder | Answers |

**Meaning check, 1 January 2027 (clinical and compliance advisor).** From the back-translations, for team builds only. Not native approval, and not legal or medical advice.

| Row | AZ | JA |
|---|---|---|
| 1 | Approved | **Approved with one change.** 「スマートフォンが確認するのは」 can also mean that the phone checks the data. Please write 「スマートフォンが許可を求めるのは、新しい種類のデータだけです。」 (Your smartphone asks for permission only for the new types of data.) The rest is approved |
| 5 | Approved | Approved |
| 7 | Approved | Approved. 「分」 without "active" is clear only directly under rows 5 and 6, so it must stay there |

**Row 1, the button 「あとで」:** fine for team builds, label and line unchanged. The line doesn't say that the app will ask again, and the person can do it later from Connected data. This page isn't the health agreement, where 「あとで」 stays out. Question 3 in section 4 must be answered before anyone outside the team gets this page. If the reviewer says that it sounds as if the app will ask again, this page gets its own button, for example 「今はしない」 (not now), and row 1 then names that button.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Rows 1 to 4: one page, shown once.** The person already shares steps and sleep with the app. Now the app can also read workouts, weight and height. Title (row 2), text (row 3 on Android, row 4 on iPhone), then row 1, then the buttons "Continue" (AZ “Davam edin”, JA 「次へ」) and "Not now" (AZ “İndi yox”, JA 「あとで」). Row 1 must use exactly that button name.
2. **Row 1 is calm and leaves the choice open.** No pressure to say yes, and no hint that something is lost after "Not now".
3. **Rows 5 to 10: the Activity page.** Recorded workouts can add points. Having few or none takes no points away, and it must not sound like a reproach.
4. **Rows 11 and 12: under the question "On how many days did you do strength exercise?"** The line only informs. The person still gives the answer.
5. **Japanese, the word for "workout":** 「ワークアウト」 on iPhone, 「エクササイズ」 on Android, because each phone uses its own word. Rows 6, 8, 9, 10, 11 and 12 show the iPhone text; on Android only this word changes.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder: never add an ending to it. `\u00A0` is a space that doesn't break.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Where | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `me.connectHealth.nextNewItems` | Some of this is new. Your phone asks only about the new items, and you choose which ones to allow. If you choose "Not now", nothing changes. | Bunların bir hissəsi yenidir. Telefonunuz yalnız yeni məlumat növləri barədə soruşur, hansılarına icazə verəcəyinizi isə özünüz seçirsiniz. “İndi yox” düyməsini seçsəniz, heç nə dəyişmir. | Some of these are new. Your phone asks only about the new types of data, and you yourself choose which of them to allow. If you choose the "Not now" button, nothing changes. | この中には、新しい種類のデータがあります。スマートフォンが許可を求めるのは、新しい種類のデータだけです。どれを許可するかは、ご自身で選べます。「あとで」を選んだ場合は、何も変わりません。 | Among these there are new types of data. Your smartphone asks for permission only for the new types of data. You can choose yourself which ones to allow. If you choose "Later" (our "Not now" button), nothing changes. | Under row 3 or 4, above the buttons | HW, LEN | 1 |
| 2 | `me.connectHealth.title` | Bring in your health data | Sağlamlıq məlumatlarınızı qoşun | Connect your health data | 健康データを取り込む | Bring in health data | Page title; also a button on Connected data, iPhone | LEN | 2 |
| 3 | `me.connectHealth.body`, Android | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It never changes anything there. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım, yuxu, məşq, çəki və boy məlumatlarınızı oxuyur. Orada heç vaxt heç nə dəyişdirmir. | To work out your score and prepare suggestions for you, this app reads your step, sleep, workout, weight and height data from the {healthApp} app. It never changes anything there. | スコアと提案をつくるために、{healthApp}から歩数、睡眠、エクササイズ、体重、身長のデータを読み込みます。{healthApp}のデータを変更することはありません。 | To make your score and suggestions, it reads step, sleep, exercise, weight and height data from {healthApp}. It never changes the data in {healthApp}. | Under the title | HW, PH, LEN | 1 |
| 4 | `me.connectHealth.bodyIphone` (proposed) | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It also reads your birth year, sex and wheelchair use, and asks you before it saves them in your profile. It never changes anything in {healthApp}. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım, yuxu, məşq, çəki və boy məlumatlarınızı oxuyur. Doğum ilinizi, cinsinizi və təkərli kreslodan istifadə edib-etmədiyinizi də oxuyur, amma bunları şəxsi məlumatlarınızda yadda saxlamazdan əvvəl sizdən soruşur. {healthApp} tətbiqində heç vaxt heç nə dəyişdirmir. | First sentence as row 3. It also reads your birth year, your sex and whether you use a wheelchair, but asks you before it saves these in your personal details. It never changes anything in the {healthApp} app. | スコアと提案をつくるために、{healthApp}から歩数、睡眠、ワークアウト、体重、身長のデータを読み込みます。生まれた年、性別、車いすの使用についてのデータも読み込みますが、プロフィールに保存する前に、保存してよいかをおたずねします。{healthApp}のデータを変更することはありません。 | First sentence as row 3, with "workouts". It also reads data about birth year, sex and wheelchair use, but before saving it in your profile it asks you whether it may be saved. It never changes the data in {healthApp}. | Under the title | HW, PH, LEN | 1 |
| 5 | `pillar.activity.activeMinutes.name` | Active minutes | Aktiv dəqiqələr | Active minutes | 活発に動いた時間 | Time spent moving actively | Activity page, What counts and Points | | 2 |
| 6 | `pillar.activity.activeMinutes.help` | From your recorded workouts. Running and interval training count double. | Qeyd olunmuş məşqlərinizdən. Qaçış və intervallı məşq iki qat sayılır. | From your recorded workouts. Running and interval training count double. | 記録されたワークアウトから計算します。ランニングとインターバルトレーニングは2倍で数えます。 | Worked out from the recorded workouts. Running and interval training are counted double. | Under row 5 | HW, LEN | 2 |
| 7 | `pillar.activity.activeMinutes.status` | {minutes, plural, one {# active minute} other {# active minutes}} in the last 7 days | Son 7 gündə {minutes, plural, other {#\u00A0aktiv dəqiqə}} | # active minutes in the last 7 days | 直近7日で{minutes, plural, other {#分}} | # minutes in the last 7 days | Under row 6, only from 1 minute | PH | 2 |
| 8 | `pillar.activity.activeMinutes.canAdd` | Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you. | Son 7\u00A0gündə qeyd olunmuş məşqlər Hərəkət sahəsi üzrə sizə əlavə xal gətirə bilər. Bundan sonra isə onlar daha xal gətirmir. Qeyd olunmuş məşqləriniz az olsa və ya heç olmasa, bu, əleyhinizə sayılmır. | Workouts recorded in the last 7 days can bring you extra points for the Activity area. After that, they no longer bring points. If you have few recorded workouts or none at all, this isn't counted against you. | 直近7日に記録されたワークアウトは、「活動量」の点数に加算されることがあります。7日を過ぎると、加算されなくなります。記録されたワークアウトが少なくても、まったくなくても、それを理由に点数が引かれることはありません。 | Workouts recorded in the last 7 days may be added to the "Activity" points. After 7 days they are no longer added. Even if there are few recorded workouts, or none at all, no points are taken away because of it. | Under row 7 | HW, LEN | 1 |
| 9 | `pillar.activity.activeMinutes.fromTomorrow` | Today's workouts count from tomorrow. | Bugünkü məşqlər sabahdan sayılır. | Today's workouts count from tomorrow. | 今日のワークアウトは、明日から計算に入ります。 | Today's workouts go into the calculation from tomorrow. | Under row 8 | HW | 2 |
| 10 | `pillar.activity.activeMinutes.tooLong` | Workouts longer than 8 hours aren't counted. | 8\u00A0saatdan uzun məşqlər sayılmır. | Workouts longer than 8 hours aren't counted. | 8時間を超えるワークアウトは数えません。 | Workouts of more than 8 hours aren't counted. | Under row 9 | HW | 3 |
| 11 | `weeklyReview.q.strengthRecorded` | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} this week. Include any days you didn't record. | Qeyd olunmuş məşqlərinizə görə, bu həftə {days, plural, other {#\u00A0gün}} güc məşqi etmisiniz. Qeyd olunmamış güc məşqi günləriniz varsa, onları da sayın. | According to your recorded workouts, you did strength exercise on # days this week. If you have strength exercise days that weren't recorded, count them too. | 記録されたワークアウトによると、今週、筋トレをした日は{days, plural, other {#日}}です。記録されていない筋トレの日があれば、それも含めてお答えください。 | According to the recorded workouts, you did strength training on # days this week. If there are strength training days that weren't recorded, include them in your answer too. | Weekly review, under the strength question | HW, PH, LEN | 1 |
| 12 | `weeklyReview.catchUp.strengthRecorded` | The same with "last week" | Qeyd olunmuş məşqlərinizə görə, keçən həftə {days, plural, other {#\u00A0gün}} güc məşqi etmisiniz. Qeyd olunmamış güc məşqi günləriniz varsa, onları da sayın. | As row 11, with "last week" | 記録されたワークアウトによると、先週、筋トレをした日は{days, plural, other {#日}}です。記録されていない筋トレの日があれば、それも含めてお答えください。 | As row 11, with "last week" | The same question for last week | HW, PH, LEN | 2 |

## 4. Questions for the native reviewer

1. **Row 1, both:** is it clear that the phone asks, not our app, and that saying no is fine?
2. **Row 1, AZ:** is "məlumat növləri" (types of data) natural for workouts, weight and height?
3. **Row 1, JA:** the button 「あとで」 means "later", but the page doesn't come back by itself. Does the sentence sound as if the app would ask again? If so, what would you write, with the button name unchanged?
4. **Row 8, both:** is "əleyhinizə sayılmır" / 「それを理由に点数が引かれることはありません」 natural and calm?
5. **Rows 11 and 12, both:** is it clear that the person still has to answer, and that the number isn't filled in?
6. **Row 6, AZ:** is "intervallı məşq" the usual word for interval training?
7. **Row 9, JA:** is 「計算に入ります」 easy to understand?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
