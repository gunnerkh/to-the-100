# To-the-100: native review, batch 27 (Azerbaijani and Japanese)

| | |
|---|---|
| Version | 0.1 (26 Dec 2026). **Don't send yet:** see section 1 |
| Owner | Seima (localisation). Health wording goes to Dr. Fatima first; English questions to Halimat; keys to Sulaman |
| Last updated | 26 December 2026 |
| Strings | **113 rows** (1 to 112, with 17a and 17b; 111 and 112 are in 3.2) for step 1: Areas to add, reminders, language and units, Profile, saving your score, sign out |
| Status | Drafts, not in `az.ts` / `ja.ts` yet. **Nothing is native-approved.** State per batch: [batch register](batch-register.md) |
| Read with | [step1-strings.md](step1-strings.md): the same row numbers, with the reason for each choice |

## 1. Before this batch is sent

| # | What | Who | Unblocks |
|---|---|---|---|
| 1 | **Done 26 Dec** for the HW rows up to 90 and rows 88 and 89: approved, no changes ([rulings 5.6](../compliance/step1-rulings-2026-12-26.md#56-az-and-ja-meaning-check-26-dec)). Rows 91 to 110 also approved, with changes to rows 14 (JA), 105 and 107 (AZ), made here ([rulings 5.9](../compliance/step1-rulings-2026-12-26.md#59-az-and-ja-of-rows-91-to-110-meaning-check-26-dec)). JA rows 108 and 109: team builds only, until question 14 is answered and the words are changed ([step1-strings.md, section 10](step1-strings.md#10-to-change-before-anyone-outside-the-team)) | Dr. Fatima | Sending |
| 2 | **Done 26 Dec:** Halimat took over the keys marked \* unchanged | Halimat | Merging |
| 3 | The texts are merged, part by part, so each row here is the text in the app. A merged part can be sent on its own | Kataoka | Sending |
| 4 | Founder sends it, after batches 22 to 26 | Founder | Answers |

## 2. Brief for the reviewers

The brief in [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers) still applies (users aged about 40 to 80, Siz and です/ます, glossary). New here:

1. **Weight is a sensitive subject.** Some people hide their weight numbers on purpose. No text may praise, blame, or say that a number is high or low.
2. **"Is this right?" (rows 72 to 80)** appears when a number looks like a typing mistake, for example pounds instead of kilograms. It must not sound like a comment on the person's body.
3. **Tobacco (rows 83 to 87):** someone is following a plan to quit. No text may sound like "you failed".
4. **Rows marked A11Y** are only heard, through the screen reader for people who can't see the screen well.
5. `\u00A0` is an invisible space that keeps a number and its unit on one line. Ignore it. Words in { } are filled in by the app; no ending may be attached to them.

## 3. Rows

Flags: **HW** health wording (Dr. Fatima first). **A11Y** screen reader only. **LEN** check length at 200% text. **PZ** placeholder. **GL** glossary term.

### 3.1 Areas to add and the area pages

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `home.areasToAdd.title` | Areas to add · {count} left | Sahə əlavə edin · {count} qalıb | Add an area · {count} left | 追加できる項目・あと{count}つ | Areas you can add · {count} more | No | GL G43, PZ | 2 |
| 2 | `areasToAdd.title` | Areas to add | Sahə əlavə edin | Add an area | 追加できる項目 | Areas you can add | No | GL G43 | 2 |
| 3 | `areasToAdd.line.healthNumbers` | Blood pressure, blood sugar or cholesterol, if you have a recent reading. | Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi, qan şəkəri və ya xolesterin. | If you have a result measured recently: blood pressure, blood sugar or cholesterol. | 血圧、血糖値、コレステロールのうち、最近の数値があれば追加できます。 | If you have a recent number for blood pressure, blood sugar or cholesterol, you can add it. | No | HW | 1 |
| 4 | `areasToAdd.line.healthNumbersNoSugar` | Blood pressure or cholesterol, if you have a recent reading. | Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi və ya xolesterin. | If you have a result measured recently: blood pressure or cholesterol. | 血圧かコレステロールの、最近の数値があれば追加できます。 | If you have a recent number for blood pressure or cholesterol, you can add it. | No | HW | 1 |
| 5 | `areasToAdd.fillingIn` | Filling in over time | Zamanla formalaşır | Takes shape over time | 少しずつ準備が進む項目 | Areas that get ready little by little | No | HW | 1 |
| 6 | `areasToAdd.empty` | Nothing to add right now. | Hazırda əlavə etməli bir şey yoxdur. | There is nothing to add at the moment. | 今のところ、追加するものはありません。 | For now, there is nothing to add. | No | | 3 |
| 7 | `areasToAdd.needValue` | Choose a number of days first. | Əvvəlcə günlərin sayını seçin. | First choose the number of days. | 先に日数を選んでください。 | First choose the number of days. | No | | 3 |
| 8 | `common.save` | Save | Yadda saxlayın | Save | 保存 | Save | No | | 3 |
| 9 | `pillar.detail.gapExpired` | Last added {monthYear}. You can add a new one. | Son dəfə əlavə olunub: {monthYear}. Yenisini əlavə edə bilərsiniz. | Last added: {monthYear}. You can add a new one. | 最後に追加したのは{monthYear}です。新しく追加できます。 | You last added this in {monthYear}. You can add a new one. | No | HW, PZ | 2 |
| 10 | `pillar.detail.buildingWeekly` | Your weekly review asks about this every week. | Həftəlik icmalda bu, hər həftə soruşulur. | This is asked every week in the weekly review. | 週のふりかえりで、毎週おたずねします。 | We ask every week in the weekly review. | No | | 2 |
| 11 | `pillar.alcohol.addQuestion` | Answer one question about alcohol. | Spirtli içkilər barədə bir suala cavab verin. | Answer one question about alcoholic drinks. | お酒について、1つの質問に答えてください。 | Answer one question about alcohol. | No | HW | 2 |
| 12 | `pillar.alcohol.buildingLater` | The drinks question comes back at {time}. | Spirtli içkilər sualı saat {time} olanda yenidən görünəcək. | The alcoholic drinks question will appear again when it is {time}. | お酒の質問は、{time}にまた表示されます。 | The alcohol question is shown again at {time}. | No | HW, PZ | 2 |
| 13 | `pillar.food.buildingLater` | The food question comes back at {time}. | Yemək sualı saat {time} olanda yenidən görünəcək. | The food question will appear again when it is {time}. | 食事の質問は、{time}にまた表示されます。 | The meal question is shown again at {time}. | No | HW, PZ | 2 |
| 14 | `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. | Spirtli içki içdiyinizi bildirdiyiniz son gündəlik qeyddən 7 gün sonra bu sahə özü yenilənir. | This area updates by itself 7 days after the last daily check-in in which you said you drank alcohol. | お酒の記録がある最後の「今日のチェック」から7日後に、この項目は自動で更新されます。 | This area updates automatically 7 days after the last daily check-in that has alcohol recorded in it. | No | HW, LEN | 1 |
| 15 | `pillar.body.addHeight` | Add your height. | Boyunuzu əlavə edin. | Add your height. | 身長を追加してください。 | Add your height. | No | HW | 3 |

### 3.2 Reminders (`settings.notifications.*`)

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 16 | `.title` | Notifications | Bildirişlər | Notifications | 通知 | Notifications | No | | 3 |
| 17a | `.summaryCheckIn` | Check-in at {time} | Gündəlik qeyd: {time} | Daily check-in: {time} | チェック：{time} | Check: {time} | No | PZ, LEN | 2 |
| 17b | `.summaryReview` (after 17a and a dot, or alone) | Review on {day} | İcmal: {day} | Review: {day} | ふりかえり：{day} | Review: {day} | No | PZ, LEN | 2 |
| 18 | `.summaryOff` | Reminders are off | Xatırlatmalar söndürülüb | Reminders are turned off | お知らせはオフです | Reminders are off | No | GL G112 | 3 |
| 19 | `.checkIn.heading` | Daily check-in | Gündəlik qeyd | Daily check-in | 今日のチェック | Today's check | No | GL G39 | 2 |
| 20 | `.checkIn.switch` | Check-in reminder | Gündəlik qeyd xatırlatması | Daily check-in reminder | チェックのお知らせ | Reminder for the check | No | LEN | 2 |
| 21 | `.time` | Time | Vaxt | Time | 時間 | Time | No | | 3 |
| 22 | `.checkIn.timeA11y` | Check-in time, {time} | Gündəlik qeyd vaxtı, {time} | Daily check-in time, {time} | チェックの時間、{time} | Time of the check, {time} | No | A11Y, PZ | 3 |
| 23 | `.review.heading` | Weekly review | Həftəlik icmal | Weekly review | 週のふりかえり | Look back on the week | No | GL G40 | 3 |
| 24 | `.review.day` | Review day | İcmal günü | Review day | ふりかえりの曜日 | Day of the week for the review | No | | 3 |
| 25 | `.review.switch` | Weekly review reminder | Həftəlik icmal xatırlatması | Weekly review reminder | 週のふりかえりのお知らせ | Reminder for the weekly review | No | LEN | 2 |
| 26 | `.review.timeA11y` | Review time, {time} | İcmal vaxtı, {time} | Review time, {time} | ふりかえりの時間、{time} | Time of the review, {time} | No | A11Y, PZ | 3 |
| 27 | `.review.nextOn` | Your next review is on {date}. | Növbəti icmalınız: {date}. | Your next review: {date}. | 次のふりかえりは{date}です。 | The next review is {date}. | No | PZ | 3 |
| 28 | `.review.scoreOff` | The weekly review is off while your score is off. | Balınız söndürülü olanda həftəlik icmal da olmur. | When your score is turned off, there is no weekly review either. | スコアがオフの間は、週のふりかえりもオフになります。 | While the score is off, the weekly review is off too. | No | HW | 2 |
| 29 | `.review.scorePaused` | The weekly review is paused while your score is paused. | Balınız müvəqqəti dayandırılıb. Bu müddətdə həftəlik icmal da olmur. | Your score is paused. During this time there is no weekly review either. | スコアが一時停止している間は、週のふりかえりも一時停止します。 | While the score is paused, the weekly review is paused too. | No | HW | 2 |
| 30 | `.quietHours` | No reminders between {from} and {to}, unless you chose a check-in time then. | {from} ilə {to} arası xatırlatma göndərilmir. Gündəlik qeyd vaxtını bu aralıqda seçmisinizsə, onun xatırlatması gəlir. | No reminder is sent between {from} and {to}. If you chose a daily check-in time in this period, its reminder comes. | {from}から{to}までは、お知らせが届きません。ただし、チェックの時間をこの間に設定した場合は届きます。 | Reminders don't arrive from {from} to {to}. But if you set the check time in this period, that one arrives. | No | PZ, LEN | 1 |
| 31 | `.askBody` | Reminders need your OK to show on this phone. | Xatırlatmaların bu telefonda görünməsi üçün icazəniz lazımdır. | Your permission is needed for reminders to appear on this phone. | このスマートフォンにお知らせを表示するには、許可が必要です。 | Permission is needed to show reminders on this phone. | No | | 2 |
| 32 | `.turnOn` | Turn on | Açın | Turn on | オンにする | Turn on | No | | 3 |
| 33 | `.blockedTitle` | Reminders are off in your phone's settings | Telefonunuzun ayarlarında xatırlatmalar söndürülüb | Reminders are turned off in your phone's settings | スマートフォンの設定で、お知らせがオフになっています | Reminders are off in the phone's settings | No | GL G82 | 2 |
| 111 | `.summarySeparator` (between 17a and 17b) | " · " | " · " | The same dot, with spaces | 「・」 | The Japanese dot, without spaces | No | | 3 |
| 112 | `.pathArrowA11y` (said in place of each arrow in a settings path) | ", then " | ", sonra " | ", then " | 「、次に、」 | ", next, " | No | A11Y | 2 |

**Heard with row 112,** on iPhone. AZ: "Settings (Ayarlar), sonra Hale, sonra Notifications (Bildirişlər)". JA: 「設定、次に、Hale、次に、通知」.

**In other batches:** the two paths (`.iosPath`, `.androidPath`) are [batch 2](native-review-batch-2.md) rows 294 and 295, with Hale in place of To-the-100. `.review.timeHelper` is [batch 8](native-review-batch-8.md) row 4.

### 3.3 Language and units

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 34 | `settings.language.heading` | Language | Dil | Language | 言語 | Language | No | | 3 |
| 35 | `settings.language.title` | Language and units | Dil və ölçü vahidləri | Language and units of measurement | 言語と単位 | Language and units | No | | 3 |
| 36 | `settings.language.buttonA11y` | Language: {language} | Dil: {language} | Language: {language} | 言語：{language} | Language: {language} | No | A11Y, PZ | 3 |
| 37 | `settings.language.summary` | {language} · {weightUnit} · {lengthUnit} | {language} · {weightUnit} · {lengthUnit} | The same | {language}・{weightUnit}・{lengthUnit} | The same | No | PZ | 3 |
| 38 | `settings.units.weight` | Weight | Çəki | Weight | 体重 | Body weight | No | | 3 |
| 39 | `settings.units.length` | Height and waist | Boy və bel ölçüsü | Height and waist measurement | 身長と腹囲 | Height and waist | No | | 3 |
| 40 | `settings.units.ftIn` | ft and in | fut və düym | feet and inches | フィートとインチ | feet and inches | No | LEN | 2 |
| 41 | `settings.units.ft` | ft | fut | foot | フィート | feet | No | | 3 |
| 42 | `settings.units.feetInches` | {feet} ft {inches} in | {feet}\u00A0fut {inches}\u00A0düym | {feet} feet {inches} inches | {feet}フィート{inches}インチ | {feet} feet {inches} inches | No | PZ | 3 |
| 43 | `settings.units.kgA11y` | kilograms | kiloqram | kilogram | キログラム | kilogram | No | A11Y | 3 |
| 44 | `settings.units.lbA11y` | pounds | funt | pound | ポンド | pound | No | A11Y | 3 |
| 45 | `settings.units.cmA11y` | centimetres | santimetr | centimetre | センチメートル | centimetre | No | A11Y | 3 |
| 46 | `settings.units.ftInA11y` | feet and inches | fut və düym | feet and inches | フィートとインチ | feet and inches | No | A11Y | 3 |
| 47 | `settings.units.inA11y` | inches | düym | inch | インチ | inch | No | A11Y | 3 |

### 3.4 Profile

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 48 | `profile.title` | Profile | Şəxsi məlumatlar | Personal information | プロフィール | Profile | No | GL G38 | 1 |
| 49 | `profile.wheelchair.row` | Wheelchair | Təkərli kreslo | Wheelchair (word for word: wheeled armchair) | 車いす | Wheelchair | No | HW | 1 |
| 50 | `profile.needValue` | Enter a number first. | Əvvəlcə rəqəmi yazın. | First write the number. | 先に数値を入力してください。 | First enter a number. | No | | 3 |
| 51 | `profile.rowEmptyA11y` | {label}, not added yet | {label}, hələ əlavə olunmayıb | {label}, not added yet | {label}、まだ追加していません | {label}, not added yet | No | A11Y, PZ | 3 |
| 52 | `profile.hideWeightHelper`\* | Your weight and waist still count in your score. The numbers just aren't shown. | Çəkiniz və bel ölçünüz yenə də balınızda nəzərə alınır. Sadəcə rəqəmlər göstərilmir. | Your weight and waist measurement are still taken into account in your score. Only the numbers aren't shown. | 体重と腹囲は、これまでどおりスコアに使われます。数値が表示されないだけです。 | Weight and waist are used in the score as before. Only the numbers aren't shown. | No | HW | 1 |
| 53 | `profile.weights.add` | Add weight | Çəki əlavə edin | Add a weight | 体重を追加 | Add a weight | No | HW | 2 |
| 54 | `profile.waists.add` | Add waist measurement | Bel ölçüsü əlavə edin | Add a waist measurement | 腹囲を追加 | Add a waist measurement | No | HW | 3 |
| 55 | `profile.weights.fromSetup`\* | From setup | Başlanğıcda əlavə olunub | Added at the start | はじめの設定で入力 | Entered in the first settings | No | | 1 |
| 56 | `profile.weights.deleteA11y` | Delete {value}, {date} | Silin: {value}, {date} | Delete: {value}, {date} | {date}の{value}を削除 | Delete {value} of {date} | No | A11Y, PZ | 3 |
| 57 | `profile.weights.deleteHiddenA11y` | Delete weight from {date} | Silin: çəki, {date} | Delete: weight, {date} | {date}の体重を削除 | Delete the weight of {date} | No | A11Y, HW, PZ | 3 |
| 58 | `profile.weights.deleteSetupA11y` | Delete {value}, from setup | Silin: {value}, başlanğıcda əlavə olunub | Delete: {value}, added at the start | はじめの設定で入力した{value}を削除 | Delete {value} entered in the first settings | No | A11Y, PZ | 3 |
| 59 | `profile.weights.deleteSetupHiddenA11y` | Delete weight from setup | Silin: çəki, başlanğıcda əlavə olunub | Delete: weight, added at the start | はじめの設定で入力した体重を削除 | Delete the weight entered in the first settings | No | A11Y, HW | 3 |
| 60 | `profile.waists.deleteHiddenA11y` | Delete waist measurement from {date} | Silin: bel ölçüsü, {date} | Delete: waist measurement, {date} | {date}の腹囲を削除 | Delete the waist measurement of {date} | No | A11Y, HW, PZ | 3 |
| 61 | `profile.weights.deleteTitle`\* | Delete this weight? | Bu çəki silinsin? | Should this weight be deleted? | この体重を削除しますか？ | Delete this weight? | No | HW | 1 |
| 62 | `profile.waists.deleteTitle`\* | Delete this waist measurement? | Bu bel ölçüsü silinsin? | Should this waist measurement be deleted? | この腹囲を削除しますか？ | Delete this waist measurement? | No | HW | 2 |
| 63 | `profile.weights.deleteBody`\* | Your score will be worked out again without it. | Balınız onsuz yenidən hesablanacaq. | Your score will be calculated again without it. | この数値を除いて、スコアを計算しなおします。 | We calculate the score again, leaving out this number. | No | HW | 2 |
| 64 | `profile.weights.keep`\* | Keep it | Qalsın | Let it stay | 残しておく | Keep it | No | | 1 |
| 65 | `profile.weights.delete`\* | Delete | Silin | Delete | 削除する | Delete | No | | 2 |
| 66 | `profile.weights.deleted`\* | Weight deleted. | Çəki silindi. | The weight was deleted. | 体重を削除しました。 | The weight was deleted. | No | HW | 2 |
| 67 | `profile.waists.deleted`\* | Waist measurement deleted. | Bel ölçüsü silindi. | The waist measurement was deleted. | 腹囲を削除しました。 | The waist measurement was deleted. | No | HW | 3 |
| 68 | `profile.weights.deleteError`\* | Couldn't delete it. Try again. | Silmək alınmadı. Yenidən cəhd edin. | Deleting didn't work. Try again. | 削除できませんでした。もう一度お試しください。 | It couldn't be deleted. Try again. | No | | 3 |
| 69 | `profile.weights.fromHealthApp`\* | This weight comes from {healthApp}. You can delete it there. | Bu çəki {healthApp} tətbiqindən gəlib. Onu orada silə bilərsiniz. | This weight came from the {healthApp} app. You can delete it there. | この体重は{healthApp}から取り込んだものです。そちらで削除できます。 | This weight was brought in from {healthApp}. You can delete it there. | No (step 2) | HW, PZ | 3 |
| 70 | `profile.waists.fromHealthApp`\* | This waist measurement comes from {healthApp}. You can delete it there. | Bu bel ölçüsü {healthApp} tətbiqindən gəlib. Onu orada silə bilərsiniz. | This waist measurement came from the {healthApp} app. You can delete it there. | この腹囲は{healthApp}から取り込んだものです。そちらで削除できます。 | This waist measurement was brought in from {healthApp}. You can delete it there. | No (step 2) | HW, PZ | 3 |
| 71 | `me.privacy.export.hiddenNumbers`\* | The file can include your weight and waist numbers, even though they're hidden in the app. | Tətbiqdə gizlədilsə də, çəki və bel ölçüsü rəqəmləriniz faylda ola bilər. | Even though they are hidden in the app, your weight and waist numbers can be in the file. | アプリで非表示にしていても、ファイルには体重と腹囲の数値が含まれることがあります。 | Even if hidden in the app, the file may contain the weight and waist numbers. | No | HW | 1 |

### 3.5 The checks on a number

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 72 | `valueCheck.title`\* | Is this right? | Bu düzdür? | Is this right? | これで合っていますか？ | Is this correct? | No | HW | 1 |
| 73 | `valueCheck.body`\* | You entered {value}. | Yazdığınız: {value}. | What you wrote: {value}. | 入力した値は{value}です。 | The value you entered is {value}. | No | HW, PZ | 1 |
| 74 | `valueCheck.bodyHidden`\* | You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again. | Çəki rəqəmlərini gizlətməyi seçdiyiniz üçün rəqəm göstərilmir. Əmin deyilsinizsə, onu yenidən yazın. | Because you chose to hide weight numbers, the number isn't shown. If you aren't sure, write it again. | 体重の数値を表示しない設定のため、数値は表示していません。はっきりしない場合は、もう一度入力してください。 | The number isn't shown because of the setting that hides weight numbers. If you're unsure, enter it again. | No | HW | 1 |
| 75 | `valueCheck.confirm`\* | Yes, save it | Bəli, yadda saxlayın | Yes, save it | はい、保存する | Yes, save | No | LEN | 2 |
| 76 | `valueCheck.change`\* | Change it | Dəyişin | Change it | 変更する | Change | No | | 3 |
| 77 | `valueCheck.weightRefused`\* | This doesn't look like a weight in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən çəkiyə oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | This number doesn't look like a weight given in {unit}. Check the number and the unit of measurement. | {unit}で表した体重ではないようです。数値と単位を確認してください。 | This doesn't seem to be a weight given in {unit}. Check the number and the unit. | No | HW, PZ | 1 |
| 78 | `valueCheck.heightRefused`\* | This doesn't look like a height in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən boya oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | This number doesn't look like a height given in {unit}. Check the number and the unit of measurement. | {unit}で表した身長ではないようです。数値と単位を確認してください。 | This doesn't seem to be a height given in {unit}. Check the number and the unit. | No | HW, PZ | 2 |
| 79 | `valueCheck.waistRefused`\* | This doesn't look like a waist measurement in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən bel ölçüsünə oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | This number doesn't look like a waist measurement given in {unit}. Check the number and the unit of measurement. | {unit}で表した腹囲ではないようです。数値と単位を確認してください。 | This doesn't seem to be a waist measurement given in {unit}. Check the number and the unit. | No | HW, PZ | 2 |
| 80 | `valueCheck.yearRefused`\* | Check the year. | Doğum ilini yoxlayın. | Check the birth year. | 生まれた年を確認してください。 | Check the year of birth. | No | HW | 2 |
| 81 | `ageCheck.title`\* | Are you 18 or older? | 18 yaşınız tamam olub? | Have you turned 18? | 18歳以上ですか？ | Are you 18 or older? | No | HW | 1 |
| 82 | `ageCheck.adultsOnly`\* | {app} is for people aged 18 and over. | {app} tətbiqi 18 yaşı tamam olanlar üçündür. | The {app} app is for those who have turned 18. | {app}は、18歳以上の方のためのアプリです。 | {app} is an app for people aged 18 or over. | No | HW, PZ | 1 |

### 3.6 Tobacco answers

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 83 | `profile.tobacco.planRunning` | Your quit plan is running. Changes here don't stop it. | Tərk etmə planınız davam edir. Buradakı dəyişikliklər onu dayandırmır. | Your quit plan is continuing. Changes here don't stop it. | 禁煙プランは続いています。ここで変更しても、プランは止まりません。 | Your quit plan is continuing. Changing things here doesn't stop the plan. | No | HW, GL G53 | 1 |
| 84 | `profile.tobacco.quitting` | What are you quitting? | Nəyi tərk edirsiniz? | What are you quitting? | やめるものは何ですか？ | What is it that you're quitting? | No | HW | 1 |
| 85 | `profile.tobacco.newDate` | If you've started using something new since your quit date, you can choose a new date in your quit plan. | Tərk etmə tarixindən sonra yeni bir məhsuldan istifadə etməyə başlamısınızsa, tərk etmə planınızda yeni tarix seçə bilərsiniz. | If you've started using a new product after the quit date, you can choose a new date in your quit plan. | 禁煙開始日のあとに新しく使いはじめたものがある場合は、禁煙プランで新しい日付を選べます。 | If there is something you newly started using after the quit date, you can choose a new date in the quit plan. | No | HW, LEN | 1 |
| 86 | `profile.tobacco.row` | Tobacco or nicotine | Tütün və ya nikotin | Tobacco or nicotine | たばこ・ニコチン | Tobacco, nicotine | No | HW | 3 |
| 87 | `profile.tobacco.needAnswer` | Choose an answer for each question first. | Əvvəlcə hər suala cavab seçin. | First choose an answer for each question. | 先に、それぞれの質問の答えを選んでください。 | First choose the answer to each question. | No | HW | 3 |

### 3.7 Sign out, and weights hidden

Rows 88 and 89 are two versions of one text; the app shows one of them. They replace [batch 7](native-review-batch-7.md) row 16: only the list at the start is different, so a correction to that row applies here too.

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 88 | `account.signOut.settingsLine` | App lock, your language choice, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, dil seçiminiz, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma ayarlarınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | App lock, your language choice, the country you chose for "Need help?" and your reminder settings are saved only on this phone. After signing in, you'll set them up again. Until then, reminders on this phone stop. | アプリのロック、言語の選択、「困ったときは」で選んだ国、お知らせの設定は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | App lock, the language choice, the country chosen in "Need help?" and the reminder settings are saved only on this smartphone. So you'll set them again after you sign in. Until then, reminders stop on this smartphone. | An older version is | LEN | 1 |
| 89 | The same key, later version | App lock, your language and unit choices, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, dil və ölçü vahidi seçimləriniz, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma ayarlarınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | As row 88, with "your language and unit of measurement choices" | アプリのロック、言語と単位の選択、「困ったときは」で選んだ国、お知らせの設定は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | As row 88, with "the language and unit choices" | No | LEN | 2 |
| 90 | `pillar.body.bmi.statusHidden` | Added {date} | Əlavə olunub: {date} | Added: {date} | {date}に追加 | Added on {date} | No | HW, PZ | 3 |

### 3.8 Saving your score, signing out, and areas not measured

| # | Key | English | AZ | AZ back-translation | JA | JA back-translation | In the app | Flags | Pri |
|---|---|---|---|---|---|---|---|---|---|
| 91 | `onboarding.save.body` | Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone. | Balınızı və bir çox cavabınızı hesabınızda saxlamaq üçün daxil olun. Yeni telefonda hesabınıza daxil olanda onlar geri qayıdacaq. Bəzi cavablar yalnız bu telefonda qalır. | Sign in to keep your score and many of your answers in your account. When you sign in to your account on a new phone, they will come back. Some answers stay only on this phone. | スコアと多くの回答をアカウントに保存するには、ログインしてください。新しいスマートフォンでログインすると、保存したスコアと回答が戻ります。一部の回答は、このスマートフォンにだけ残ります。 | To save your score and many answers in your account, sign in. When you sign in on a new smartphone, the saved score and answers come back. Some answers stay only on this smartphone. | An older version is | HW, LEN | 1 |
| 92 | `onboarding.save.healthOff.title` | Create your account | Hesab yaradın | Create an account | アカウントを作成 | Create an account | No | HW | 2 |
| 93 | `onboarding.save.healthOff.body` | Health information is off, so your answers stay only on this phone, even after you sign in. | Sağlamlıq məlumatlarından istifadə bağlıdır, ona görə hesabınıza daxil olsanız da, cavablarınız yalnız bu telefonda qalır. | Use of health information is off, so even if you sign in to your account, your answers stay only on this phone. | 健康情報の利用がオフになっているため、ログインしたあとも、回答はこのスマートフォンにだけ残ります。 | Because the use of health information is off, your answers stay only on this smartphone, even after you sign in. | No | HW, GL G102 | 1 |
| 94 | `pillar.healthNumbers.savedNotCounted` (shows only when the person answered "No" or "Not sure" to "Is it in the target range your doctor gave you?") | Your reading is saved. It doesn't count in your score right now. | Nəticəniz yadda saxlanılıb. Hazırda balınızda nəzərə alınmır. | Your result is saved. At the moment it isn't taken into account in your score. | 数値は保存されています。現在、スコアには使われていません。 | The number is saved. At present it isn't used in the score. | No | HW | 1 |
| 95 | `pillar.fitness.countsFromReview` | Your answer counts from your review day. This area is measured once you have 2 weekly answers. | Cavabınız icmal gününüzdən etibarən nəzərə alınır. 2 ayrı həftə üzrə cavabınız olanda bu sahə ölçüləcək. | Your answer is taken into account from your review day. When you have answers for 2 separate weeks, this area will be measured. | 回答は、週のふりかえりの日から反映されます。2週分の回答がそろうと、この項目がスコアに加わります。 | The answer takes effect from your weekly review day. Once there are answers for 2 weeks, this area joins the score. | No | HW | 1 |
| 96 | `account.signOut.onlyHere.heading` | Saved only on this phone | Yalnız bu telefonda saxlanılır | Saved only on this phone | このスマートフォンにだけ保存されているもの | Things saved only on this smartphone | No | HW | 2 |
| 97 | `account.signOut.onlyHere.intro` | If you sign out now, these are deleted and won't come back: | Hesabdan indi çıxsanız, bunlar silinəcək və geri qayıtmayacaq: | If you sign out now, these will be deleted and won't come back: | 今ログアウトすると、次のものは削除され、元に戻りません： | If you log out now, the following are deleted and can't be restored: | No | HW | 1 |
| 98 | `account.signOut.onlyHere.unfinishedReview` | The answers in your unfinished weekly review | Hələ bitməmiş həftəlik icmaldakı cavablarınız | Your answers in the weekly review that isn't finished yet | 途中になっている週のふりかえりの回答 | The answers in the weekly review that is partway through | No | HW | 2 |
| 99 | `account.signOut.onlyHere.scoreAnswers` | **Removed from the app, don't check** (RF-210, 26 Dec 2026). Some answers that your score uses, such as whether you drink alcohol and your weight from setup | Balınızda nəzərə alınan bəzi cavablar, məsələn, spirtli içki içib-içmədiyiniz və başlanğıcda əlavə etdiyiniz çəki | Some answers taken into account in your score, for example whether you drink alcohol and the weight you added at the start | スコアに使う一部の回答（お酒を飲むかどうか、はじめの設定で入力した体重など） | Some answers used in the score (such as whether you drink alcohol and the weight entered in the first settings) | No | HW | 1 |
| 100 | `account.signOut.onlyHere.sleepTimes` | The sleep times you confirmed | Təsdiqlədiyiniz yuxu vaxtları | The sleep times you confirmed | 確認済みの、寝た時間と起きた時間 | The confirmed times you went to sleep and woke up | No | HW | 2 |
| 101 | `account.signOut.onlyHere.logDetails` | Some details of your food and drink logs, such as amounts of alcohol | Yemək və içki qeydlərinizin bəzi təfərrüatları, məsələn, spirtin miqdarı | Some details of your food and drink logs, for example the amount of alcohol | 食事や飲み物の記録の、一部の詳しい内容（アルコールの量など） | Some of the details in food and drink logs (such as the amount of alcohol) | No | HW | 2 |
| 102 | `account.signOut.onlyHere.setupAnswers` | Some setup answers: what you want to stay healthy for, including anything you wrote yourself, how many days a week you eat vegetables, whether you know your blood pressure, and how many cigarettes a day, if you smoke | Başlanğıcda verdiyiniz bəzi cavablar: sağlam qalmağın sizin üçün nəyə görə vacib olduğu (özünüzün yazdıqlarınız da daxil olmaqla), həftədə neçə gün tərəvəz yediyiniz, qan təzyiqinizi bilib-bilmədiyiniz və siqaret çəkirsinizsə, gündə neçə siqaret çəkdiyiniz | Some answers you gave at the start: why staying healthy matters to you (including what you wrote yourself), how many days a week you eat vegetables, whether you know your blood pressure and, if you smoke, how many cigarettes a day you smoke | はじめの設定での一部の回答：何のために健康でいたいか（ご自身で書いた内容も含みます）、野菜を食べるのは週に何日か、血圧の値を知っているかどうか、たばこを吸う場合は1日の本数 | Some answers from the first settings: what you want to be healthy for (including what you wrote yourself), how many days a week you eat vegetables, whether you know your blood pressure numbers and, if you smoke, the number a day | No | HW, LEN | 1 |
| 103 | `account.signOut.onlyHere.export` | To keep a copy, export your data first. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. | If you want to keep a copy, export your data first. | 控えを残したい場合は、先にデータを書き出してください。 | If you want to keep a copy, export the data first. | No (same words elsewhere) | HW, GL G110 | 2 |
| 104 | `onboarding.why.otherInputHelper` (proposed) | Saved only on this phone. | Yalnız bu telefonda saxlanılır. | It is saved only on this phone. | このスマートフォンにだけ保存されます。 | It is saved only on this smartphone. | No | HW | 2 |
| 105 | `home.areas.savedA11yLabel` | {area}, saved, not measured right now | {area}: yadda saxlanılıb, hazırda balınızda nəzərə alınmır | {area}: saved, at the moment not taken into account in your score | {area}、保存済みですが、現在スコアには入っていません | {area}, saved, but at present not in the score | No | A11Y, HW, PZ | 1 |
| 106 | `home.areas.notMeasuredA11yLabel` | {area}, not measured yet | {area}: hələ ölçülmür | {area}: not measured yet | {area}、まだスコアに入っていません | {area}, not in the score yet | No | A11Y, HW, PZ | 2 |
| 107 | `pillar.detail.savedNotMeasured` | Saved, not measured right now | Yadda saxlanılıb, hazırda balınızda nəzərə alınmır | Saved, at the moment not taken into account in your score | 保存済みですが、現在スコアには入っていません | Saved, but at present not in the score | No | HW, LEN | 1 |
| 108 | `home.score.buildingMeasured` | Building your score · {count} of {total} areas measured | Balınız formalaşır · Ölçülən sahələr: {count}/{total} | Your score is taking shape · Areas measured: {count}/{total} | スコアを準備中・{total}項目中{count}項目を記録済み | Score being prepared · {count} of {total} areas recorded | No | HW, PZ, LEN | 1 |
| 109 | `home.score.a11y.buildingMeasured` | Your score is not shown yet. {count} of {total} areas measured. | Balınız hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. | Your score isn't shown yet. Areas measured: {count}, {total} in all. | スコアはまだ表示されません。{total}項目中{count}項目を記録済み。 | The score isn't shown yet. {count} of {total} areas recorded. | No | A11Y, HW, PZ | 3 |
| 110 | `home.score.a11y.buildingMeasuredNone` | Your score is not shown yet. | Balınız hələ göstərilmir. | Your score isn't shown yet. | スコアはまだ表示されません。 | The score isn't shown yet. | No | A11Y, HW | 3 |

## 4. Questions for the native reviewer

1. **Rows 72 to 79, both:** does any of it sound like a comment on the person's body, and not on a typing mistake?
2. **Row 77, AZ:** is "{unit} ilə göstərilən çəki" natural, for example "kq ilə göstərilən çəki"? **JA:** 「kgで表した体重」?
3. **Row 48, AZ:** the tab is called "Profil", so this row inside it is "Şəxsi məlumatlar". Clear, or would "Haqqınızda" be warmer?
4. **Row 49, AZ:** changed on 31 Dec 2026 from "əlil arabası" to "təkərli kreslo", here and in every other text. The question about it is in [batch 37, section 4](native-review-batch-37.md#4-questions-for-the-native-reviewer); answer it once.
5. **Rows 55, 58 and 59, both:** "added when you first set up the app". Is AZ "Başlanğıcda əlavə olunub" clear? JA 「はじめの設定で入力」?
6. **Row 64, AZ:** "Qalsın" beside "Silin". Clear as "keep it"?
7. **Row 14, both:** is it clear which day the 7 days are counted from?
8. **Row 5, both:** natural as a heading above a list of areas?
9. **Row 84, both:** right for someone who stopped smoking last week, and also for someone who stops next week?
10. **Row 82, AZ:** "18 yaşı tamam olanlar": natural and polite?
11. **Rows 40 to 47, AZ:** are "fut", "düym" and "funt" the usual words?
12. **Rows 91 and 93, both:** is it clear that some answers are lost if the person loses this phone, without sounding alarming?
13. **Rows 97 to 102, both:** is it clear, on first reading, that these are gone for good after signing out?
14. **Rows 108 and 109, JA:** 「11項目中5項目を記録済み」 must mean "5 of 11 areas count in your score", and 「記録済み」 doesn't say that. Is 「11項目中5項目をスコアに反映」 natural, or is there a better wording? Your answer changes every line in the app with this count.
15. **Rows 106, 108 and 109, AZ:** do "ölçülmür" (not measured) and "Ölçülən sahələr" (areas measured) make sense for an area such as food or mood?
16. **Row 112, both:** listening only, is it clear that these are steps, one after the other?

## 5. Comment sheet

Same as [batch 1](native-review-batch-1.md#how-to-return-comments). Give an English back-translation for every row you change.

| # or Q | AZ native | AZ back-translation | JA native | JA back-translation |
|---|---|---|---|---|
| | | | | |
