# Step 1: Azerbaijani and Japanese texts

| | |
|---|---|
| Version | 0.1, 26 December 2026. **Drafts,** not checked by a native speaker. Dr. Fatima approved the meaning of the HW rows up to 90 and rows 88 and 89 (26 Dec, [rulings 5.6](../compliance/step1-rulings-2026-12-26.md#56-az-and-ja-meaning-check-26-dec)), and rows 91 to 110 ([rulings 5.9](../compliance/step1-rulings-2026-12-26.md#59-az-and-ja-of-rows-91-to-110-meaning-check-26-dec)), with her changes to rows 14, 105 and 107 made. **JA rows 108 and 109: team builds only** (section 10) |
| Owner | Seima (localisation) |
| English from | [texts.md](../design/step1-2026-12-26/texts.md), [Dr. Fatima's rulings](../compliance/step1-rulings-2026-12-26.md) sections 1 to 3 and 5, [Home A6](../design/home-and-pillars.md#a6-strings), [notifications, NT7](../design/notifications.md#me--notifications-nt7-build-spec). All signed |
| Native review | [Batch 27](native-review-batch-27.md), same row numbers, with back-translations. Section 11 (Help and contact): [batch 28](native-review-batch-28.md), with its own numbers |

**For the builders**
- Add each part with its own pull request, marked `NEEDS NATIVE REVIEW (batch 27)`.
- `\u00A0` is a no-break space: write it as that escape, as in the files today.
- **Keys with \*** are names I proposed. Halimat took them over unchanged on 26 Dec ([texts.md, section 3](../design/step1-2026-12-26/texts.md#3-keys-for-signed-texts-that-had-none)), so they are final.
- Never add an ending to a placeholder.

## 1. Areas to add and the area pages

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 1 | `home.areasToAdd.title` | Areas to add · {count} left | Sahə əlavə edin · {count} qalıb | 追加できる項目・あと{count}つ | Home card, heading | Glossary G43. No plural needed in AZ or JA. 「つ」 works up to 9; there are at most 8 items |
| 2 | `areasToAdd.title` | Areas to add | Sahə əlavə edin | 追加できる項目 | List, screen title | G43 |
| 3 | `areasToAdd.line.healthNumbers` | Blood pressure, blood sugar or cholesterol, if you have a recent reading. | Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi, qan şəkəri və ya xolesterin. | 血圧、血糖値、コレステロールのうち、最近の数値があれば追加できます。 | Home card and list | The condition comes first in AZ, so it doesn't sound like a request to get a test |
| 4 | `areasToAdd.line.healthNumbersNoSugar` | Blood pressure or cholesterol, if you have a recent reading. | Son vaxtlarda ölçülmüş nəticəniz varsa: qan təzyiqi və ya xolesterin. | 血圧かコレステロールの、最近の数値があれば追加できます。 | Same, blood sugar left out | As row 3 |
| 5 | `areasToAdd.fillingIn` | Filling in over time | Zamanla formalaşır | 少しずつ準備が進む項目 | List, second heading | Same words as "Building" (AZ "Formalaşır", JA 「準備中」) |
| 6 | `areasToAdd.empty` | Nothing to add right now. | Hazırda əlavə etməli bir şey yoxdur. | 今のところ、追加するものはありません。 | List, empty | As `pillar.detail.nothingToChange` |
| 7 | `areasToAdd.needValue` | Choose a number of days first. | Əvvəlcə günlərin sayını seçin. | 先に日数を選んでください。 | `/add/strength`, Save with "—" | |
| 8 | `common.save` | Save | Yadda saxlayın | 保存 | Shared button | Same as `weeklyReview.focus.saveFocus` |
| 9 | `pillar.detail.gapExpired` | Last added {monthYear}. You can add a new one. | Son dəfə əlavə olunub: {monthYear}. Yenisini əlavə edə bilərsiniz. | 最後に追加したのは{monthYear}です。新しく追加できます。 | Area page and list, old answer | Replaces the draft in inventory row 395 |
| 10 | `pillar.detail.buildingWeekly` | Your weekly review asks about this every week. | Həftəlik icmalda bu, hər həftə soruşulur. | 週のふりかえりで、毎週おたずねします。 | Fitness and strength, Family and friends | As `gapWeeklyReview` |
| 11 | `pillar.alcohol.addQuestion` | Answer one question about alcohol. | Spirtli içkilər barədə bir suala cavab verin. | お酒について、1つの質問に答えてください。 | Alcohol page, list | |
| 12 | `pillar.alcohol.buildingLater` | The drinks question comes back at {time}. | Spirtli içkilər sualı saat {time} olanda yenidən görünəcək. | お酒の質問は、{time}にまた表示されます。 | Alcohol page, morning | "saat {time} olanda" as in the quit plan lines |
| 13 | `pillar.food.buildingLater` | The food question comes back at {time}. | Yemək sualı saat {time} olanda yenidən görünəcək. | 食事の質問は、{time}にまた表示されます。 | Food page, morning | |
| 14 | `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. | Spirtli içki içdiyinizi bildirdiyiniz son gündəlik qeyddən 7 gün sonra bu sahə özü yenilənir. | お酒の記録がある最後の「今日のチェック」から7日後に、この項目は自動で更新されます。 | Alcohol page and list, not measured | Says it in full: the last daily check-in with alcohol in it. JA not 「答えた」 (answered): a logged drink can fill in the check-in (rulings 5.9) |
| 15 | `pillar.body.addHeight` | Add your height. | Boyunuzu əlavə edin. | 身長を追加してください。 | Body page, list | |

`areasToAdd.line.labTest` and `.bloodPressure` are signed but **not used** (Home A6), so they are not translated.

## 2. Reminders (`settings.notifications.*`)

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 16 | `.title` | Notifications | Bildirişlər | 通知 | Me row, screen title | The phone's own word; "reminders" is another word (G112) |
| 17a | `.summaryCheckIn` | Check-in at {time} | Gündəlik qeyd: {time} | チェック：{time} | Me row, second line, check-in reminder on | Replaces `.summary` with 17b. Both on: 17a, then " · " (JA 「・」), then 17b |
| 17b | `.summaryReview` | Review on {day} | İcmal: {day} | ふりかえり：{day} | The same, review reminder on | `{day}` is the full name |
| 18 | `.summaryOff` | Reminders are off | Xatırlatmalar söndürülüb | お知らせはオフです | Me row, second line | |
| 19 | `.checkIn.heading` | Daily check-in | Gündəlik qeyd | 今日のチェック | Section heading | G39 |
| 20 | `.checkIn.switch` | Check-in reminder | Gündəlik qeyd xatırlatması | チェックのお知らせ | Switch | |
| 21 | `.time` | Time | Vaxt | 時間 | Row, both sections | |
| 22 | `.checkIn.timeA11y` | Check-in time, {time} | Gündəlik qeyd vaxtı, {time} | チェックの時間、{time} | Screen reader | |
| 23 | `.review.heading` | Weekly review | Həftəlik icmal | 週のふりかえり | Section heading | G40 |
| 24 | `.review.day` | Review day | İcmal günü | ふりかえりの曜日 | Above the day buttons | |
| 25 | `.review.switch` | Weekly review reminder | Həftəlik icmal xatırlatması | 週のふりかえりのお知らせ | Switch | |
| 26 | `.review.timeA11y` | Review time, {time} | İcmal vaxtı, {time} | ふりかえりの時間、{time} | Screen reader | |
| 27 | `.review.nextOn` | Your next review is on {date}. | Növbəti icmalınız: {date}. | 次のふりかえりは{date}です。 | Under the day buttons | |
| 28 | `.review.scoreOff` | The weekly review is off while your score is off. | Balınız söndürülü olanda həftəlik icmal da olmur. | スコアがオフの間は、週のふりかえりもオフになります。 | Score off | |
| 29 | `.review.scorePaused` | The weekly review is paused while your score is paused. | Balınız müvəqqəti dayandırılıb. Bu müddətdə həftəlik icmal da olmur. | スコアが一時停止している間は、週のふりかえりも一時停止します。 | Score paused | AZ in two sentences, so "müvəqqəti dayandırılıb" isn't said twice |
| 30 | `.quietHours` | No reminders between {from} and {to}, unless you chose a check-in time then. | {from} ilə {to} arası xatırlatma göndərilmir. Gündəlik qeyd vaxtını bu aralıqda seçmisinizsə, onun xatırlatması gəlir. | {from}から{to}までは、お知らせが届きません。ただし、チェックの時間をこの間に設定した場合は届きます。 | Note | Two sentences in both |
| 31 | `.askBody` | Reminders need your OK to show on this phone. | Xatırlatmaların bu telefonda görünməsi üçün icazəniz lazımdır. | このスマートフォンにお知らせを表示するには、許可が必要です。 | Card | |
| 32 | `.turnOn` | Turn on | Açın | オンにする | Button in that card | As `scoreOffTurnOn` |
| 33 | `.blockedTitle` | Reminders are off in your phone's settings | Telefonunuzun ayarlarında xatırlatmalar söndürülüb | スマートフォンの設定で、お知らせがオフになっています | Card title | |
| 111 | `.summarySeparator` | `' · '` | `' · '` | `'・'` | Me row, between 17a and 17b | JA without spaces |
| 112 | `.pathArrowA11y` | `', then '` | `', sonra '` | `'、次に、'` | Screen reader, in place of each " → " in `.iosPath` and `.androidPath` | The second 「、」 is on purpose: it keeps 「次に」 apart from the menu name |

`.iosPath` and `.androidPath` are [batch 2](native-review-batch-2.md) rows 294 and 295, with `{appIcon}` for the name.

**Already translated, not yet in the app:** `.review.timeHelper` and `.review.timeOutside`. Use [batch 8](native-review-batch-8.md) rows 4 and 5:

| Key | AZ | JA |
|---|---|---|
| `.review.timeHelper` | {from} ilə {to} arası istənilən vaxt | {from}から{to}までのお好きな時間 |
| `.review.timeOutside` | {from} ilə {to} arası bir vaxt seçin. | {from}から{to}までの時間を選んでください。 |

## 3. Language and units (`settings.language.*`, `settings.units.*`)

English, Azərbaycanca and 日本語 are never translated.

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 34 | `settings.language.heading` | Language | Dil | 言語 | First screen; Me row and title in 1c | |
| 35 | `settings.language.title` | Language and units | Dil və ölçü vahidləri | 言語と単位 | Me row and title, 1e | |
| 36 | `settings.language.buttonA11y` | Language: {language} | Dil: {language} | 言語：{language} | Screen reader | |
| 37 | `settings.language.summary` | {language} · {weightUnit} · {lengthUnit} | {language} · {weightUnit} · {lengthUnit} | {language}・{weightUnit}・{lengthUnit} | Me, second line, 1e | |
| 38 | `settings.units.weight` | Weight | Çəki | 体重 | Heading | |
| 39 | `settings.units.length` | Height and waist | Boy və bel ölçüsü | 身長と腹囲 | Heading | |
| 40 | `settings.units.ftIn` | ft and in | fut və düym | フィートとインチ | Unit choice | |
| 41 | `settings.units.ft` | ft | fut | フィート | Beside the field; Me | |
| 42 | `settings.units.feetInches` | {feet} ft {inches} in | {feet}\u00A0fut {inches}\u00A0düym | {feet}フィート{inches}インチ | A height | English: `{feet}\u00A0ft {inches}\u00A0in` |
| 43 | `settings.units.kgA11y` | kilograms | kiloqram | キログラム | Screen reader | |
| 44 | `settings.units.lbA11y` | pounds | funt | ポンド | Screen reader | |
| 45 | `settings.units.cmA11y` | centimetres | santimetr | センチメートル | Screen reader | |
| 46 | `settings.units.ftInA11y` | feet and inches | fut və düym | フィートとインチ | Screen reader | |
| 47 | `settings.units.inA11y` | inches | düym | インチ | Screen reader | |
| 28.11 | `settings.units.ftA11y` | feet | fut | フィート | Screen reader, the feet box: "Boy, fut", 「身長、フィート」 | Batch 28 row 11. Same word as row 41: neither language has a plural here. Pairs with row 47 for the inches box |

kg, lb, cm and in on screen: reuse `weeklyReview.weight.unitKg`, `.unitLb`, `weeklyReview.waist.unitCm`, `.unitIn` (AZ kq, funt, sm, düym; JA kg, ポンド, cm, インチ).

## 4. Profile

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 48 | `profile.title` | Profile | Şəxsi məlumatlar | プロフィール | Me row, screen title | **Not "Profil" in AZ:** that is the name of the Me tab (G38), and texts already say "Profil bölməsində" for Me |
| 49 | `profile.wheelchair.row` | Wheelchair | Təkərli kreslo | 車いす | Row | Same words as the question it opens. AZ changed 31 Dec 2026 ([batch 37](native-review-batch-37.md)) |
| 50 | `profile.needValue` | Enter a number first. | Əvvəlcə rəqəmi yazın. | 先に数値を入力してください。 | Number fields, Save when empty | |
| 51 | `profile.rowEmptyA11y` | {label}, not added yet | {label}, hələ əlavə olunmayıb | {label}、まだ追加していません | Screen reader, "—" | |
| 52 | `profile.hideWeightHelper`\* | Your weight and waist still count in your score. The numbers just aren't shown. | Çəkiniz və bel ölçünüz yenə də balınızda nəzərə alınır. Sadəcə rəqəmlər göstərilmir. | 体重と腹囲は、これまでどおりスコアに使われます。数値が表示されないだけです。 | Under "Hide my weight numbers" | |
| 53 | `profile.weights.add` | Add weight | Çəki əlavə edin | 体重を追加 | Main button | |
| 54 | `profile.waists.add` | Add waist measurement | Bel ölçüsü əlavə edin | 腹囲を追加 | Main button | |
| 55 | `profile.weights.fromSetup`\* | From setup | Başlanğıcda əlavə olunub | はじめの設定で入力 | Under the number, instead of a date | |
| 56 | `profile.weights.deleteA11y` | Delete {value}, {date} | Silin: {value}, {date} | {date}の{value}を削除 | Screen reader, weights and waists | AZ pattern as "Əlavə edin: {part}" |
| 57 | `profile.weights.deleteHiddenA11y` | Delete weight from {date} | Silin: çəki, {date} | {date}の体重を削除 | Screen reader, hidden | |
| 58 | `profile.weights.deleteSetupA11y` | Delete {value}, from setup | Silin: {value}, başlanğıcda əlavə olunub | はじめの設定で入力した{value}を削除 | Screen reader | |
| 59 | `profile.weights.deleteSetupHiddenA11y` | Delete weight from setup | Silin: çəki, başlanğıcda əlavə olunub | はじめの設定で入力した体重を削除 | Screen reader, hidden | |
| 60 | `profile.waists.deleteHiddenA11y` | Delete waist measurement from {date} | Silin: bel ölçüsü, {date} | {date}の腹囲を削除 | Screen reader, hidden | |
| 61 | `profile.weights.deleteTitle`\* | Delete this weight? | Bu çəki silinsin? | この体重を削除しますか？ | Window, title | |
| 62 | `profile.waists.deleteTitle`\* | Delete this waist measurement? | Bu bel ölçüsü silinsin? | この腹囲を削除しますか？ | Window, title | |
| 63 | `profile.weights.deleteBody`\* | Your score will be worked out again without it. | Balınız onsuz yenidən hesablanacaq. | この数値を除いて、スコアを計算しなおします。 | Window, weights and waists | |
| 64 | `profile.weights.keep`\* | Keep it | Qalsın | 残しておく | Window, main button | **AZ not "Silməyin":** right above "Silin" the two look almost the same. "Qalsın" as in "Plan qalsın" |
| 65 | `profile.weights.delete`\* | Delete | Silin | 削除する | Window, second button, and the link in the row | |
| 66 | `profile.weights.deleted`\* | Weight deleted. | Çəki silindi. | 体重を削除しました。 | After | |
| 67 | `profile.waists.deleted`\* | Waist measurement deleted. | Bel ölçüsü silindi. | 腹囲を削除しました。 | After | |
| 68 | `profile.weights.deleteError`\* | Couldn't delete it. Try again. | Silmək alınmadı. Yenidən cəhd edin. | 削除できませんでした。もう一度お試しください。 | In the window | |
| 69 | `profile.weights.fromHealthApp`\* | This weight comes from {healthApp}. You can delete it there. | Bu çəki {healthApp} tətbiqindən gəlib. Onu orada silə bilərsiniz. | この体重は{healthApp}から取り込んだものです。そちらで削除できます。 | **Step 2** | |
| 70 | `profile.waists.fromHealthApp`\* | This waist measurement comes from {healthApp}. You can delete it there. | Bu bel ölçüsü {healthApp} tətbiqindən gəlib. Onu orada silə bilərsiniz. | この腹囲は{healthApp}から取り込んだものです。そちらで削除できます。 | **Step 2** | |
| 71 | `me.privacy.export.hiddenNumbers`\* | The file can include your weight and waist numbers, even though they're hidden in the app. | Tətbiqdə gizlədilsə də, çəki və bel ölçüsü rəqəmləriniz faylda ola bilər. | アプリで非表示にしていても、ファイルには体重と腹囲の数値が含まれることがあります。 | Export screen, before the file is made | |

## 5. The checks on a number (`valueCheck.*`, `ageCheck.*`)

`{value}` includes its unit. With feet and inches, `{unit}` is row 40.

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 72 | `valueCheck.title`\* | Is this right? | Bu düzdür? | これで合っていますか？ | Window, title | Neutral: gives no reason |
| 73 | `valueCheck.body`\* | You entered {value}. | Yazdığınız: {value}. | 入力した値は{value}です。 | Window, text | |
| 74 | `valueCheck.bodyHidden`\* | You chose to hide weight numbers, so the number isn't shown. If you're not sure, enter it again. | Çəki rəqəmlərini gizlətməyi seçdiyiniz üçün rəqəm göstərilmir. Əmin deyilsinizsə, onu yenidən yazın. | 体重の数値を表示しない設定のため、数値は表示していません。はっきりしない場合は、もう一度入力してください。 | Window, text | |
| 75 | `valueCheck.confirm`\* | Yes, save it | Bəli, yadda saxlayın | はい、保存する | Main button | Same as `healthNumbers.check.confirmYes` |
| 76 | `valueCheck.change`\* | Change it | Dəyişin | 変更する | Second button | Same as `healthNumbers.check.confirmChange` |
| 77 | `valueCheck.weightRefused`\* | This doesn't look like a weight in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən çəkiyə oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | {unit}で表した体重ではないようです。数値と単位を確認してください。 | Under the field | Pattern of `healthNumbers.check.blocked` |
| 78 | `valueCheck.heightRefused`\* | This doesn't look like a height in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən boya oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | {unit}で表した身長ではないようです。数値と単位を確認してください。 | Under the field | |
| 79 | `valueCheck.waistRefused`\* | This doesn't look like a waist measurement in {unit}. Check the number and the unit. | Bu rəqəm {unit} ilə göstərilən bel ölçüsünə oxşamır. Rəqəmi və ölçü vahidini yoxlayın. | {unit}で表した腹囲ではないようです。数値と単位を確認してください。 | Under the field | |
| 80 | `valueCheck.yearRefused`\* | Check the year. | Doğum ilini yoxlayın. | 生まれた年を確認してください。 | Under the birth year | Both name the field: "the year" alone is unclear in setup |
| 81 | `ageCheck.title`\* | Are you 18 or older? | 18 yaşınız tamam olub? | 18歳以上ですか？ | Window. Buttons: `common.yes`, `common.no` | |
| 82 | `ageCheck.adultsOnly`\* | {app} is for people aged 18 and over. | {app} tətbiqi 18 yaşı tamam olanlar üçündür. | {app}は、18歳以上の方のためのアプリです。 | Under the birth year | |

## 6. Tobacco and alcohol answers

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 83 | `profile.tobacco.planRunning` | Your quit plan is running. Changes here don't stop it. | Tərk etmə planınız davam edir. Buradakı dəyişikliklər onu dayandırmır. | 禁煙プランは続いています。ここで変更しても、プランは止まりません。 | Tobacco, plan running | |
| 84 | `profile.tobacco.quitting` | What are you quitting? | Nəyi tərk edirsiniz? | やめるものは何ですか？ | Above the products | True before and after the quit date |
| 85 | `profile.tobacco.newDate` | If you've started using something new since your quit date, you can choose a new date in your quit plan. | Tərk etmə tarixindən sonra yeni bir məhsuldan istifadə etməyə başlamısınızsa, tərk etmə planınızda yeni tarix seçə bilərsiniz. | 禁煙開始日のあとに新しく使いはじめたものがある場合は、禁煙プランで新しい日付を選べます。 | Under the products | No blame, no word for "relapse" |
| 86 | `profile.tobacco.row` | Tobacco or nicotine | Tütün və ya nikotin | たばこ・ニコチン | Row | |
| 87 | `profile.tobacco.needAnswer` | Choose an answer for each question first. | Əvvəlcə hər suala cavab seçin. | 先に、それぞれの質問の答えを選んでください。 | Save with an open question | |

### Sign out, and weights hidden

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 88 | `account.signOut.settingsLine`, **from 1c** | App lock, your language choice, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, dil seçiminiz, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma ayarlarınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | アプリのロック、言語の選択、「困ったときは」で選んだ国、お知らせの設定は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | "Sign out on this phone?" | Replaces the text in the app. Only the list changes; the rest is word for word as today |
| 89 | `account.signOut.settingsLine`, **from 1e**, if units are saved only on the phone | App lock, your language and unit choices, your Need help country and your reminder settings are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, dil və ölçü vahidi seçimləriniz, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma ayarlarınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | アプリのロック、言語と単位の選択、「困ったときは」で選んだ国、お知らせの設定は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | The same | Same key: replaces row 88 |
| 90 | `pillar.body.bmi.statusHidden` | Added {date} | Əlavə olunub: {date} | {date}に追加 | Profile rows and Body page, weights hidden | From inventory row 487; the English is now signed |

### Added later on 26 Dec: rows 91 to 110

**Rows 91 to 93 come first:** they go in with the language pull request (1c). English: [texts.md, sections 2 and 4](../design/step1-2026-12-26/texts.md) and the [RF-210 ruling](../compliance/rf210-answers-ruling-2026-12-26.md), sections 3, 4.1 and 5.

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 91 | `onboarding.save.body` | Sign in to keep your score and many of your answers in your account. They come back when you sign in on a new phone. Some answers stay only on this phone. | Balınızı və bir çox cavabınızı hesabınızda saxlamaq üçün daxil olun. Yeni telefonda hesabınıza daxil olanda onlar geri qayıdacaq. Bəzi cavablar yalnız bu telefonda qalır. | スコアと多くの回答をアカウントに保存するには、ログインしてください。新しいスマートフォンでログインすると、保存したスコアと回答が戻ります。一部の回答は、このスマートフォンにだけ残ります。 | "Save your score", health agreement on | **Replaces** the text in the app, which isn't true. AZ "bir çox cavabınızı" = many; never "cavablarınızın çoxunu" (most) |
| 92 | `onboarding.save.healthOff.title` | Create your account | Hesab yaradın | アカウントを作成 | The same screen, agreement off or not given | |
| 93 | `onboarding.save.healthOff.body` | Health information is off, so your answers stay only on this phone, even after you sign in. | Sağlamlıq məlumatlarından istifadə bağlıdır, ona görə hesabınıza daxil olsanız da, cavablarınız yalnız bu telefonda qalır. | 健康情報の利用がオフになっているため、ログインしたあとも、回答はこのスマートフォンにだけ残ります。 | The same | AZ "bağlıdır" (is off, G95), not "söndürülüb" (was turned off): also true for someone who never agreed |
| 94 | `pillar.healthNumbers.savedNotCounted` | Your reading is saved. It doesn't count in your score right now. | Nəticəniz yadda saxlanılıb. Hazırda balınızda nəzərə alınmır. | 数値は保存されています。現在、スコアには使われていません。 | Health numbers page, "Filling in over time". Since 27 Dec (2h) only for a reading from the last 12 months answered "No" or "Not sure"; with "Yes" it counts. Never for blood sugar that is left out of the score | No "yet": AZ not "hələ", JA not 「まだ」 |
| 95 | `pillar.fitness.countsFromReview` | Your answer counts from your review day. This area is measured once you have 2 weekly answers. | Cavabınız icmal gününüzdən etibarən nəzərə alınır. 2 ayrı həftə üzrə cavabınız olanda bu sahə ölçüləcək. | 回答は、週のふりかえりの日から反映されます。2週分の回答がそろうと、この項目がスコアに加わります。 | Fitness and strength page, "Filling in over time" | AZ not "2 həftəlik cavab" (an answer about two weeks). JA as `buildingLine` |
| 96 | `account.signOut.onlyHere.heading` | Saved only on this phone | Yalnız bu telefonda saxlanılır | このスマートフォンにだけ保存されているもの | Sign-out card | |
| 97 | `account.signOut.onlyHere.intro` | If you sign out now, these are deleted and won't come back: | Hesabdan indi çıxsanız, bunlar silinəcək və geri qayıtmayacaq: | 今ログアウトすると、次のものは削除され、元に戻りません： | Sign-out card | "Deleted" (AZ "silinəcək", JA 「削除」), not "removed", which comes back |
| 98 | `account.signOut.onlyHere.unfinishedReview` | The answers in your unfinished weekly review | Hələ bitməmiş həftəlik icmaldakı cavablarınız | 途中になっている週のふりかえりの回答 | List line | Not "that you didn't finish" |
| 99 | `account.signOut.onlyHere.scoreAnswers` | **Removed from the app, don't check** (RF-210, 26 Dec 2026). Some answers that your score uses, such as whether you drink alcohol and your weight from setup | Balınızda nəzərə alınan bəzi cavablar, məsələn, spirtli içki içib-içmədiyiniz və başlanğıcda əlavə etdiyiniz çəki | スコアに使う一部の回答（お酒を飲むかどうか、はじめの設定で入力した体重など） | List line | "Setup" as row 55 |
| 100 | `account.signOut.onlyHere.sleepTimes` | The sleep times you confirmed | Təsdiqlədiyiniz yuxu vaxtları | 確認済みの、寝た時間と起きた時間 | List line | JA uses the words on the sleep card |
| 101 | `account.signOut.onlyHere.logDetails` | Some details of your food and drink logs, such as amounts of alcohol | Yemək və içki qeydlərinizin bəzi təfərrüatları, məsələn, spirtin miqdarı | 食事や飲み物の記録の、一部の詳しい内容（アルコールの量など） | List line | |
| 102 | `account.signOut.onlyHere.setupAnswers` | Some setup answers: what you want to stay healthy for, including anything you wrote yourself, how many days a week you eat vegetables, whether you know your blood pressure, and how many cigarettes a day, if you smoke | Başlanğıcda verdiyiniz bəzi cavablar: sağlam qalmağın sizin üçün nəyə görə vacib olduğu (özünüzün yazdıqlarınız da daxil olmaqla), həftədə neçə gün tərəvəz yediyiniz, qan təzyiqinizi bilib-bilmədiyiniz və siqaret çəkirsinizsə, gündə neçə siqaret çəkdiyiniz | はじめの設定での一部の回答：何のために健康でいたいか（ご自身で書いた内容も含みます）、野菜を食べるのは週に何日か、血圧の値を知っているかどうか、たばこを吸う場合は1日の本数 | List line | Follows the setup questions |
| 103 | `account.signOut.onlyHere.export` | To keep a copy, export your data first. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. | 控えを残したい場合は、先にデータを書き出してください。 | Last in the card | Same as `me.privacy.deleteHealth.exportLine`. Has the exact link words once: "məlumatlarınızı ixrac edin", 「データを書き出して」 |
| 104 | `onboarding.why.otherInputHelper`\*\* | Saved only on this phone. | Yalnız bu telefonda saxlanılır. | このスマートフォンにだけ保存されます。 | Setup, under the text box "Your reason" | |
| 105 | `home.areas.savedA11yLabel` | {area}, saved, not measured right now | {area}: yadda saxlanılıb, hazırda balınızda nəzərə alınmır | {area}、保存済みですが、現在スコアには入っていません | Screen reader, Home | See section 9 on JA "measured" |
| 106 | `home.areas.notMeasuredA11yLabel` | {area}, not measured yet | {area}: hələ ölçülmür | {area}、まだスコアに入っていません | Screen reader, Home | |
| 107 | `pillar.detail.savedNotMeasured` | Saved, not measured right now | Yadda saxlanılıb, hazırda balınızda nəzərə alınmır | 保存済みですが、現在スコアには入っていません | Area page, under the name | Same words as row 105 |
| 108 | `home.score.buildingMeasured` | Building your score · {count} of {total} areas measured | Balınız formalaşır · Ölçülən sahələr: {count}/{total} | スコアを準備中・{total}項目中{count}項目を記録済み | Home, weekly review, Why my score moved | Words of `home.score.building` and `areasLine` |
| 109 | `home.score.a11y.buildingMeasured` | Your score is not shown yet. {count} of {total} areas measured. | Balınız hələ göstərilmir. Ölçülən sahələr: {count}, cəmi {total}. | スコアはまだ表示されません。{total}項目中{count}項目を記録済み。 | Screen reader | As the start of `a11y.building` |
| 110 | `home.score.a11y.buildingMeasuredNone` | Your score is not shown yet. | Balınız hələ göstərilmir. | スコアはまだ表示されません。 | Screen reader, 0 areas | |

\*\* My proposal: this text has no key in the specs yet. Halimat or Gunduz confirms it.

## 7. Already in the app: reuse

| Use | Key |
|---|---|
| `profile.alcohol.row` (Alcohol) | `term.pillar.alcohol` (Spirtli içkilər / お酒). No new key |
| Rows Birth year, Sex, Height, Weight | `onboarding.profile.birthYear`, `.sex`, `.height`, `.weight` |
| Row Waist | `pillar.body.waistToHeight.name` |
| Hide my weight numbers | `onboarding.profile.hideWeight` |
| Line under the title | `onboarding.profile.note` |
| Wheelchair question | `onboarding.profile.wheelchair` |
| Titles "Your weight", "Your waist" | `weeklyReview.weight.title`, `weeklyReview.waist.title` |
| Show details in notifications, and its helper | `settings.notifications.showDetails`, `.detailsHelper` |
| Open your quit plan; Quit plan | `pillar.smokeFree.openQuit`; `home.areas.quitPlan` |
| Alcohol safety note | `focusDetail.alcoholCaution` |
| Add now; Not now; Close; Clear; Saved; Not added yet | `pillar.detail.addNow`; `common.notNow`, `.close`, `.clear`, `.saved`; `pillar.detail.notAddedYet` |
| Not saved | `common.saveError` |
| The two reminder texts on the locked screen | `notifications.checkIn.body`, `notifications.weeklyReview.body`. Unchanged |

## 8. Lengths

Judged by counting characters against the drawings (390 pt wide). Nothing was rendered, so Malik checks these at 100% and 195%.

| Where | Problem | What to do |
|---|---|---|
| **Review day buttons,** AZ | "Bazar ertəsi" (Monday) with the tick doesn't fit a third of the row, and the drawing forbids a line break | Stack the three buttons when one doesn't fit. Never shorten to "B.e." |
| **Row 40,** JA | 「フィートとインチ」 doesn't fit half the row on one line beside the circle | Let it take 2 lines, or stack |
| **Alcohol row,** AZ | "Spirtli içkilər" and "Xeyr və ya nadirən" fill the row at 100% | Let the value go under the label when it doesn't fit, not only from 150% |
| Row 75, AZ | "Bəli, yadda saxlayın", 20 characters against 12 | Fits at 100%; 2 lines at 195% |
| Rows 20 and 25, AZ | 26 and 27 characters beside a switch | Fits at 100%; wraps at 195% |
| Rows 14, 30 and 85, AZ | 90 to 130 characters | Free text, wraps. No fixed height |
| Row 102, AZ | About 240 characters, the longest line in the sign-out card | Wraps. Check on a small phone at 195% that both buttons can be reached by scrolling |
| Row 108, AZ | About 50 characters | Wraps to 2 lines, which the score card allows |
| Locked screen texts | AZ 51 and 47 characters (limit 65), JA 20 and 17 (limit 30) | Fit. Unchanged |

## 9. English that is hard to translate

- **Row 14, "check-in with drinks":** can be heard as checking in while drinking. AZ and JA say it in full.
- **Rows 55, 58, 59, "setup":** neither language has a short everyday word for it. AZ says "added at the start", JA "entered in the first settings".
- **"Measured", JA (rows 105 to 109):** the app's word for a measured area is 「記録済み」, "recorded". "Saved, not measured" would then read "saved, not recorded", so rows 105 to 107 say "not in your score" instead. The count in rows 108 and 109 keeps 「記録済み」 for now, to match the app: see section 10.
- **"Measured", AZ (rows 105 and 107):** beside a saved blood pressure reading, "ölçülmür" can be heard as "your blood pressure isn't being measured". Both use the words of row 94 instead (rulings 5.9).
- **Row 48, "Profile":** the Me tab is already "Profil" in AZ.
- **Row 2, "Areas to add":** AZ has no natural noun phrase, so the title is an invitation, "Add an area" (G43).

## 10. To change before anyone outside the team

**JA count lines: "recorded" becomes "counted in your score"** ([rulings 5.9](../compliance/step1-rulings-2026-12-26.md#59-az-and-ja-of-rows-91-to-110-meaning-check-26-dec)). 「記録済み」 counts one too few for someone with a saved reading that isn't in the score. Change all ten keys together, in one pull request, after the native reviewer has confirmed the words (batch 27, question 14).

- **Now:** 「…{count}項目を記録済み」
- **Proposed:** 「…{count}項目をスコアに反映」. The rest of each text stays.

| Key | State |
|---|---|
| `home.score.a11y.areas` | In the app |
| `home.score.a11y.building` | In the app |
| `home.score.a11y.buildingHome` | In the app |
| `scoreInfo.measuredCount` | In the app |
| `scoreInfo.measuredBuilding` | In the app |
| `onboarding.firstScore.areasLine` | In the app |
| `onboarding.firstScore.a11yLabel` | In the app |
| `onboarding.firstScore.buildingA11yLabel` | In the app |
| `home.score.buildingMeasured` | Row 108 |
| `home.score.a11y.buildingMeasured` | Row 109 |

Before that pull request, search `ja.ts` for 「記録済み」 again, in case a new count line was added.

## 11. Help and contact (1f, batch 28)

The numbers are those of [batch 28](native-review-batch-28.md), not of batch 27. Mark the texts `NEEDS NATIVE REVIEW (batch 28)`. English: [texts.md, "Help and contact"](../design/step1-2026-12-26/texts.md#help-and-contact-1f), signed in [rulings 5.12](../compliance/step1-rulings-2026-12-26.md#512-help-and-contact-terms-version-1f-26-dec). Dr. Fatima hasn't checked the AZ and JA of rows 1 to 5 yet.

| # | Key | English | AZ | JA | Where | Notes |
|---|---|---|---|---|---|---|
| 1 | `settings.help.title` | Help and contact | Kömək və əlaqə | ヘルプとお問い合わせ | Me row, screen title | JA 「ヘルプ」, not 「困ったときは」: that is the Need help screen |
| 2 | `settings.help.beforeEmail` | If you email us, please leave out health details if you can. We can't give medical advice, and we may not read your email the same day. If you need help now, open Need help? | Bizə e-poçt göndərsəniz, mümkünsə, sağlamlığınızla bağlı təfərrüatları yazmayın. Tibbi məsləhət verə bilmirik, məktubunuz isə elə həmin gün oxunmaya bilər. Sizə indi kömək lazımdırsa, “Kömək lazımdır?” bölməsini açın. | メールでご連絡いただく場合は、健康に関する詳しい内容は、できるだけ書かないようお願いします。医療に関するアドバイスはできません。また、その日のうちにメールを読めないことがあります。今すぐ助けが必要な場合は、「困ったときは」を開いてください。 | Top of the screen | “Kömək lazımdır?” and 「困ったときは」 are `help.link`, letter for letter: change them together. AZ "bölməsini", so no ending touches the name |
| 3 | `settings.help.copyAddress` | Copy address | Ünvanı kopyalayın | アドレスをコピー | Under the address | As `help.noCalls.copy` |
| 4 | `settings.help.addressCopied` | Address copied | Ünvan kopyalandı | アドレスをコピーしました | After a copy | No full stop, as `help.noCalls.copied` |
| 5 | `settings.help.noEmailApp` | No email app opened. You can copy the address. | E-poçt tətbiqi açılmadı. Ünvanı kopyalaya bilərsiniz. | メールアプリを開けませんでした。アドレスはコピーできます。 | Under the address | As `help.trust.messagesNotOpened` |
| 6 | `settings.help.privacyPolicy` | Privacy policy | Məxfilik siyasəti | プライバシーポリシー | Row | Batch 2 row 181. (counsel) |
| 7 | `settings.help.terms` | Terms of use | İstifadə şərtləri | 利用規約 | Row | Batch 2 row 180. (counsel) |
| 8 | `settings.help.appVersion` | App version: {version} | Tətbiq versiyası: {version} | アプリのバージョン：{version} | Last line | Words of `debugHealth.details.appVersion` |
| 9 | `me.privacy.deleteAccount.emailUs` | Email us | Bizə e-poçtla yazın | メールで連絡する | Row | In the app, reuse. Fits here |
| 10 | `help.chat.offline` | Needs internet | İnternet lazımdır | インターネット接続が必要です | Under rows 6 and 7, offline | In the app, reuse. Fits here |

**Japanese line breaks at large text.** Japanese has no spaces, so the phone may break a word anywhere. Counted for 200% on a 360 pt wide screen, where about 7 characters fit beside the chevron; not rendered.

| Text | Without a fixed break | Break here |
|---|---|---|
| Row 6 | プライバシーポ / リシー | プライバシー / ポリシー |
| Row 1, in Me | ヘルプとお問い / 合わせ | ヘルプと / お問い合わせ |
| Row 9 | メールで連絡す / る | メールで / 連絡する |

- An invisible "may break here" character isn't enough: the phone still fills the first line and breaks where it is full. It needs a real line break, only when the text doesn't fit on one line.
- The screen reader gets the text without the break, so it doesn't pause inside the name.

**Later, from the pictures of weights, waists and alcohol** (iPhone simulator, 27 Dec 2026, Halimat; nothing here held up the merge). First the delete window, then the rest.

| Where | Splits now | Keep together |
|---|---|---|
| Delete window, Japanese, 200% | 日曜 / 日; ス / コア; title 削除し / ますか | 日曜日; スコア; 削除しますか |
| Delete window, Japanese, 100% too | しなおしま / す。 | しなおします。 |
| "Hide my weight numbers" note, Japanese, 200% | これまでど / おり; だけで / す。 | これまでどおり; だけです。 |
| "Added {date}" rows, English and Azerbaijani, 200% | 27 / December; 27 / dekabr | Day and month, with a no-break space in the drawn text only |
| Delete window, English, 100% | "it." alone on the last line | "without it." |

Also later: 16 pt between the delete window's text and "Keep it" (one change for all windows, if they share the component). Not yet seen in a picture: "Weight deleted." at 200% and in dark, the waist list and its window, the alcohol note in Azerbaijani and Japanese and at 200%, several weights with one "From setup", a phone 360 wide.
