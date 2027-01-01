# To-the-100: native review, batch 41 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (2 Jan 2027). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 2 January 2027 |
| Strings | **12 rows:** the card in Profile for details found in the health app (rows 1 to 7), the privacy lines for workouts and strength days (rows 8 to 11), one line on the delete screen (row 12) |
| Status | Drafts by an AI language reviewer. None is in the app. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Number | 41, because other branches already have a batch 40 (weight and waist on the Body page) |
| Replaces | Row 8 of the [Health Connect page list](step2-health-connect-page-strings.md) (row 8 here), and the delete line `me.privacy.deleteHealth.deleted.history` once the app saves strength days (row 12) |
| Read with | [Profile, section 10](../design/profile.md#10-details-found-in-the-health-app-2a), [pictures](../design/wireframes/profile-from-health.html), [ruling of 2 January 2027](../compliance/rulings-2027-01-02-workouts-in-the-score.md) |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | The meaning of the AZ and JA, from the back-translations: **rows 2 to 5 and 7 to 12. Done 2 Jan.** The English of all rows was signed on 2 Jan 2027 | Dr. Fatima | Building and sending |
| 1b | **Row 11, last sentence:** the English now ends with "in {app}". New AZ and JA are in row 11 and 3.1 (Seima, 2 Jan). **Done 2 Jan:** their meaning check | Dr. Fatima | Building and sending row 11 |
| 2 | Rows 8 to 12 are legal texts: the lawyers see them too. This doesn't hold up sending | Founder | People outside the team |
| 3 | Row 8: which word Health Connect shows for "Exercise" on a real phone, in AZ and JA | Malik | People outside the team |
| 4 | The texts are merged, so the rows here are the texts in the app | Sulaman, then Kataoka | Sending |
| 5 | Founder sends it. It can go together with batch 42 (workouts) | Founder | Answers |

**Meaning check, 2 January 2027 (clinical and compliance advisor).** From the back-translations, for team builds only. Not native approval, and not legal or medical advice.

| Row | AZ | JA |
|---|---|---|
| 2, 3 | Approved | Approved |
| 4 | Approved. It names the saving and can't be read as "No" to the wheelchair | Approved, for the same reason |
| 5 | Approved. "You chose not to save" is clearer than the English and has no blame | Approved. It says it wasn't saved, not that it couldn't be saved. Question 3 in section 4 must be answered before anyone outside the team gets the card |
| 7 | Approved | Approved |
| 8 | Approved | Approved. The note "called "Exercise" in Health Connect" isn't needed, because the label already is that word |
| 9 | Approved | Approved, with 「ワークアウトの記録」 for Apple Health (3.1) |
| 10 | Approved | Approved |
| 11 | Approved, with the new last sentence ("in {app}") in every form | Approved, the same |
| 12 | Approved | Approved |

The other forms in 3.1 are approved too.

**Row 11, the English changes:** "To remove them, delete your health information **in {app}**." The sentence before is about Health Connect, so without it someone could delete their data there, and the scores would still stay. With "in {app}" it also matches row 45 of the page list. The same ending is used in the Apple Health form and in the build without strength days.

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Rows 1 to 7: a card at the top of Profile.** The phone's health app knows, for example, the person's height. The card shows "Height, 168 cm" and two equal buttons: "Save" (AZ “Yadda saxlayın”, JA 「保存」) and row 4. Nobody has to answer, and neither button is suggested.
2. **"Don't save" is never an answer about the person.** One detail is "Wheelchair: Yes". A "No" on the button could be read as "I don't use a wheelchair". So row 4 always names the saving, and never starts with “Xeyr”, “Yox” or 「いいえ」.
3. **Row 5 is the person's own choice, not an error.** Our error text is AZ “Yadda saxlanılmadı. Yenidən cəhd edin.” and JA 「保存できませんでした。もう一度お試しください。」. Row 5 must sound different from it.
4. **Rows 8 to 11: privacy text.** Exact and calm. Never promise more or less than the English.
5. **Japanese, the word for "workout":** 「エクササイズ」 with Health Connect, 「ワークアウト」 with Apple Health, because each phone uses its own word.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **LEGAL** lawyers too. **LEN** check length at 200% text. **GL** glossary term. **PH** placeholder: never add an ending to it. `\u00A0` is a space that doesn't break. `**` is bold.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | Where | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `profile.fromHealth.title` | Save in your profile? | Şəxsi məlumatlarda yadda saxlanılsın? | Should it be saved in Personal details? | プロフィールに保存しますか？ | Do you want to save it in your profile? | Title of the card | LEN, GL | 2 |
| 2 | `profile.fromHealth.optional` | You don't have to answer. | Cavab vermək məcburi deyil. | Answering isn't compulsory. | 答えなくてもかまいません。 | It's fine not to answer. | Under the title, after "Found in {healthApp}." | | 2 |
| 3 | `profile.fromHealth.replaces` | In your profile now: {value}. Saving replaces it. | Hazırda şəxsi məlumatlarda: {value}. Yadda saxlasanız, onun yerinə yenisi yazılacaq. | In personal details at the moment: {value}. If you save, the new one will be written in its place. | 現在のプロフィール：{value}。保存すると、新しい内容に置き換わります。 | Current profile: {value}. If you save, it is replaced by the new content. | Under the found value, if it differs | PH, LEN | 2 |
| 4 | `profile.fromHealth.dontSave` | Don't save | Yadda saxlamayın | Don't save | 保存しない | Don't save | Second button, beside or under "Save" | LEN | 1 |
| 5 | `profile.fromHealth.notSaved` | Not saved | Yadda saxlamamağı seçdiniz | You chose not to save | 保存しませんでした | It wasn't saved (by choice, not because it failed) | In place of the buttons, after row 4 | LEN | 1 |
| 6 | `profile.fromHealth.buttonA11y` | {action}: {item}, {value} | {action}: {item}, {value} | The same | {action}：{item}、{value} | The same, with Japanese punctuation | Screen reader only | PH | 3 |
| 7 | `profile.fromHealth.wheelchairNo` | Activity isn't counted until this is saved in your profile. | Bu, şəxsi məlumatlarda yadda saxlanılana qədər Hərəkət sahəsi nəzərə alınmır. | Until this is saved in personal details, the Activity area isn't taken into account. | これをプロフィールに保存するまで、活動量はスコアに入りません。 | Until you save this in your profile, Activity doesn't go into the score. | Above the buttons, only with "Wheelchair: No" | HW, LEN | 1 |
| 8 | `permissions.rationale.readWorkouts` | **Workouts** (called "Exercise" in Health Connect): the start, the end, any pauses, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. | **Məşqlər** (Health Connect tətbiqində “Məşq” adlanır): başlanğıc və bitmə vaxtı, fasilələr (olubsa), məşqin növü və hansı tətbiqdən gəldiyi. Aktiv dəqiqələrinizi və güc məşqi etdiyiniz günləri hesablayırıq. “Hərəkət” və “Dözümlülük və güc” sahələriniz üçün. Başlıqlardan, qeydlərdən, marşrutlardan, məsafədən və kalorilərdən istifadə etmirik. | **Workouts** (called "Məşq" in the Health Connect app): the start and end time, pauses (if there were any), the kind of workout and which app it came from. We work out your active minutes and the days you did strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance and calories. | **エクササイズ**：開始と終了の時刻、途中の一時停止（ある場合）、種類、記録元のアプリ。活発に動いた時間と、筋トレをした日を計算します。「活動量」と「体力と筋力」の項目に使います。タイトル、メモ、ルート、距離、カロリーは使いません。 | **Exercise**: start and end times, pauses along the way (if any), the kind, and the app that recorded it. We work out the time spent moving actively and the days with strength training. Used for the "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. | Health Connect page and privacy policy. Only the pauses are new | HW, LEGAL | 1 |
| 9 | `permissions.rationale.keptStrengthDays` | **Strength days:** for each day, we save whether your workouts show strength exercise: yes or no. We keep this on this phone for 7 weeks. We delete it when you next open the app after that. | **Güc məşqi günləri:** hər gün üçün məşqlərinizdə güc məşqinin olub-olmadığını yadda saxlayırıq: bəli və ya xeyr. Bunu bu telefonda 7\u00A0həftə saxlayırıq. Həmin müddət bitəndən sonra tətbiqimizi növbəti dəfə açanda onu silirik. | **Strength exercise days:** for each day, we save whether or not there was strength exercise in your workouts: yes or no. We keep this on this phone for 7 weeks. After that time ends, we delete it the next time you open our app. | **筋トレをした日**：エクササイズの記録に筋トレがあったかどうかを、1日ごとに「はい」か「いいえ」で保存します。この記録は、このスマートフォンに7週間保存します。その期間が過ぎたあと、次にこのアプリを開いたときに削除します。 | **Days with strength training**: for each day, we save with "yes" or "no" whether the exercise records had strength training. We keep this record on this smartphone for 7 weeks. After that period has passed, we delete it when you next open this app. | After row 19 of the page list | HW, LEGAL | 1 |
| 10 | `permissions.rationale.keptStrengthDaysAccount` | This list of days doesn't go to your account. | Bu günlərin siyahısı hesabınıza göndərilmir. | The list of these days isn't sent to your account. | この日ごとの記録は、アカウントには送られません。 | This day-by-day record isn't sent to the account. | Directly after row 9 | LEGAL | 1 |
| 11 | `permissions.rationale.deleteWorkout` | **Delete a workout:** if you delete a workout in Health Connect, we can't read it anymore. Scores and strength days that we've already worked out can stay. To remove them, delete your health information in {app}. | **Məşqi silmək:** Health Connect tətbiqində bir məşqi silsəniz, onu daha oxuya bilmirik. Artıq hesabladığımız ballar və güc məşqi günləri qala bilər. Onları da silmək üçün sağlamlıq məlumatlarınızı {app} tətbiqində silin. | **Delete a workout:** if you delete a workout in the Health Connect app, we can no longer read it. Scores and strength exercise days that we have already worked out may stay. To delete them too, delete your health information in the {app} app. | **エクササイズを削除する**：ヘルスコネクトでエクササイズを削除した場合、そのデータは読み込めなくなります。すでに計算したスコアと、筋トレをした日の記録は、残ることがあります。それらも削除するには、{app}で健康情報を削除してください。 | **Delete an exercise**: if you delete an exercise in Health Connect, that data can no longer be read. Scores already worked out, and the record of days with strength training, may stay. To delete them too, delete your health information in {app}. | Before row 43 of the page list | HW, LEGAL, PH | 1 |
| 12 | `me.privacy.deleteHealth.deleted.history` | Your score history, strength days and focus history | Bal tarixçəniz, güc məşqi günləriniz və həftəlik hədəflərinizin tarixçəsi | Your score history, your strength exercise days and the history of your weekly focuses | これまでのスコア、筋トレをした日、週ごとの目標の履歴 | The history of scores so far, days with strength training, and weekly focuses | Delete my health information, "What's deleted". Only once the days are saved | LEGAL, LEN | 2 |

### 3.1 Other forms of rows 9 and 11

| Row | When | AZ | JA |
|---|---|---|---|
| 11, second sentence | The build doesn't save strength days: "Scores that we've already worked out can stay." | Artıq hesabladığımız ballar qala bilər. | すでに計算したスコアは、残ることがあります。 |
| 9, first sentence | Apple Health part of the policy | No change | 「エクササイズの記録」 becomes 「ワークアウトの記録」 |
| 11, label and first sentence | Apple Health part of the policy | **Məşqi silmək:** Apple Health tətbiqində bir məşqi silsəniz, onu daha oxuya bilmirik. | **ワークアウトを削除する**：ヘルスケアでワークアウトを削除した場合、そのデータは読み込めなくなります。 |
| 11, last sentence | Every form: Health Connect, Apple Health, and the build without strength days | Onları da silmək üçün sağlamlıq məlumatlarınızı {app} tətbiqində silin. (To delete them too, delete your health information in the {app} app.) | それらも削除するには、{app}で健康情報を削除してください。 (To delete them too, delete your health information in {app}.) |

Row 10 is the same for both. Without strength days in the build, rows 9 and 10 stay out and row 12 keeps its old text. If only the scores stay, "onları" and 「それらも」 in row 11 still fit.

### 3.2 Japanese: phrases that must not break across lines

A line may end before or after each phrase, never inside it.

| Row | Keep together |
|---|---|
| 1 | プロフィールに / 保存しますか？ |
| 2 | 答えなくても / かまいません。 |
| 3 | 現在の / プロフィール： / the value with its unit, for example 164\u00A0cm / 保存すると、 / 新しい内容に / 置き換わります。 |
| 4 | 保存しない (the whole button: 「保存」 alone on the first line would read as the other button) |
| 5 | 保存しませんでした (the same reason) |
| 7 | プロフィールに / 保存するまで、 / 活動量は / スコアに / 入りません。 |
| 12 | これまでの / スコア、 / 筋トレをした日、 / 週ごとの / 目標の履歴 |
| 9 | 1日ごとに / 7週間 |

Rows 8 to 11 are running text: normal line breaks are fine apart from the two phrases in row 9.

### 3.3 Length

- **Row 4, AZ** has 16 characters, English 10. Two buttons beside each other may not fit at 100% on a 360 screen. If one wraps, put both under each other. Never shorten it to "Saxlamayın" on one button only.
- **Row 5, AZ** is 26 characters, English 9. It may take two lines at 200%, so the space must grow.
- **Row 1, AZ:** the longest word has 12 letters ("məlumatlarda"). Check it at 200% on 360.

## 4. Questions for the native reviewer

1. **Row 4, both, the most important one:** under "Wheelchair: Yes", is it clear that this button only means "don't save this", and not "I don't use a wheelchair"?
2. **Row 4, AZ:** “Yadda saxlayın” and “Yadda saxlamayın” look alike. Could an older person mix them up? If so, what would you write? It must not begin with “Xeyr” or “Yox”.
3. **Row 5, both:** does it sound like the person's own choice, without blame, and not like an error?
4. **Row 1, AZ:** is the question natural? "Şəxsi məlumatlar" is the name of the page.
5. **Row 7, both:** is it clear what "bu" / 「これ」 is, directly under "Wheelchair: No"?
6. **Row 9, AZ:** "yadda saxlayırıq" (we save) and then "saxlayırıq" (we keep): natural?
7. **Row 11, both:** is it clear that the health information is deleted in our app, and not in Health Connect?
8. **Row 8, JA:** is 「途中の一時停止」 the natural word for a pause in a workout?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
