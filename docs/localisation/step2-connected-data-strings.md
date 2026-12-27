# Step 2: Connected data (2e, with the 2a, 2b and 2i texts), Azerbaijani and Japanese

| | |
|---|---|
| Version | 0.1, 27 December 2026. **NEEDS NATIVE REVIEW.** Meaning approved by Dr. Fatima, 27 December 2026, **except rows 11, 29, 34 and 38:** their English changed, so AZ and JA are needed again (section 7) |
| Owner | Seima (localisation) |
| English from | [Connected data 6](../design/connected-data.md#6-english) and [Dr. Fatima's rulings of 27 Dec](../compliance/rulings-2026-12-27.md), sections 1, 3.1, 5 and 6. All signed |
| Lengths | Compared by reading with [connected-fit-check.html](../design/step2-2026-12-27/connected-fit-check.html). **Nothing was rendered.** That page still has Halimat's stand-ins: put these texts in and look again |

**For the builders**
- Keys with \* are names I propose.
- Never add an ending to a placeholder. "→" is read aloud with `pathArrowA11y`.
- **Length:** no text here has a fixed limit; all wrap. The limit is one long word: about 16 letters in body text and about 10 in a page title, at 200% on a 360 wide phone (my estimate).

## 1. The screen (pull request 2e)

| # | Key | English | AZ | Back-translation | JA | Back-translation | Where | Length |
|---|---|---|---|---|---|---|---|---|
| 1 | `settings.connectedData` | Connected data | Qoşulmuş məlumatlar | Connected data | 連携中のデータ | Data being linked | Row in Me, page title | Batch 2 row 297, unchanged. The stand-in 「連携しているデータ」 is not used. AZ "məlumatlar" just fits a title at 200% |
| 2 | `connectedData.latest` | Latest data: {date} | Son məlumat: {date} | Latest data: {date} | 最新のデータ：{date} | Latest data: {date} | Under an item | Same words as `pillar.detail.latest`. Fits |
| 3 | `connectedData.today`\* | today | bu gün | today | 今日 | today | `{date}` in row 2 | Small letters. If a date formatter gives these words, no key is needed |
| 4 | `connectedData.yesterday`\* | yesterday | dünən | yesterday | 昨日 | yesterday | `{date}` in row 2 | As row 3 |
| 5 | `connectedData.latestA11y`\* | {item}, latest data {date} | {item}, son məlumat: {date} | {item}, latest data: {date} | {item}、最新のデータ：{date} | {item}, latest data: {date} | Screen reader only | None |
| 6 | `connectedData.nothingRecent` | No data found for the last 30 days. | Son 30 gün üçün məlumat tapılmadı. | No data was found for the last 30 days. | 過去30日間のデータは見つかりませんでした。 | No data from the past 30 days was found. | Under an item | Wraps to 2 lines. About the data, not the person |
| 7 | `connectedData.nothingYet` | Nothing has arrived yet. | Hələ məlumat gəlməyib. | No data has come yet. | データはまだ届いていません。 | Data hasn't arrived yet. | Under an item | Fits |
| 8 | `connectedData.found` | Found in {healthApp}. | {healthApp} tətbiqində tapılıb. | Found in the {healthApp} app. | {healthApp}にデータが見つかりました。 | Data was found in {healthApp}. | Under an item | Fits. JA names "data", because 「見つかりました」 alone under 「性別」 sounds odd |
| 9 | `connectedData.offInHealthConnect` | Off in Health Connect | Health Connect tətbiqində bağlıdır | Is off in the Health Connect app | ヘルスコネクトでオフ | Off in Health Connect | Under an item, Android | AZ wraps at large text. Batch 2 row 253 |
| 10 | `connectedData.savedStays` | If you turn an item off, the app stops reading it. Data the app doesn't save, such as your steps, no longer shows. What's already saved, such as your past scores, stays. | Hər hansı məlumat növünü söndürsəniz, tətbiq onu daha oxumur. Tətbiqin yadda saxlamadığı məlumatlar, məsələn, addımlarınız artıq göstərilmir. Artıq yadda saxlanılanlar, məsələn, əvvəlki ballarınız qalır. | If you turn off any type of data, the app no longer reads it. Data the app doesn't save, for example your steps, is no longer shown. What is already saved, for example your earlier scores, stays. | あるデータをオフにすると、アプリはそのデータを読み込まなくなります。歩数など、アプリが保存しないデータは表示されなくなります。過去のスコアなど、すでに保存されているものは残ります。 | When you turn some data off, the app stops reading that data. Data the app doesn't save, such as steps, stops showing. Things already saved, such as past scores, stay. | Under the list, first paragraph | About as long as the stand-in. **HW, not before SCO-002** |
| 11 | **OLD, see section 7.** `connectedData.savedDelete` | To delete it, go to Me → Privacy and data → Delete my health information. That deletes all your health information, not just one item. Only your birth year, sex and height stay in your profile. You can change them there. | Yadda saxlanılanları silmək üçün Profil → Məxfilik və məlumatlar → Sağlamlıq məlumatlarınızı silin bölməsini açın. Bu, yalnız bir məlumat növünü yox, bütün sağlamlıq məlumatlarınızı silir. “Şəxsi məlumatlar” bölməsində yalnız doğum iliniz, cinsiniz və boyunuz qalır. Onları orada dəyişə bilərsiniz. | To delete what is saved, open Profile → Privacy and data → Delete your health information. This deletes all your health information, not only one type of data. In "Personal details" only your birth year, sex and height stay. You can change them there. | 保存されているものを削除するには、マイページ →「プライバシーとデータ」→「健康情報を削除する」を開いてください。1種類のデータだけでなく、健康情報がすべて削除されます。プロフィールに残るのは、生まれた年、性別、身長だけです。この3つはプロフィールで変更できます。 | To delete what is saved, open My page → "Privacy and data" → "Delete health information". Not just one type of data but all health information is deleted. Only birth year, sex and height stay in the profile. You can change these three in the profile. | Second paragraph | A little longer than the stand-in; scrolls. **HW, LEGAL. See 5.1** |
| 12 | `connectedData.help` | Choose what {app} can read | {app} tətbiqinin nələri oxuya biləcəyini seçin | Choose what the {app} app will be able to read | {app}が読み込めるデータを選ぶ | Choose the data {app} can read | Row and page title, iPhone | Wraps to 2 lines; at 200% several. Longest AZ words have 10 letters |
| 13 | `connectedData.helpStep1`\* | Open the Health app. | Health tətbiqini açın (ağ fonda qırmızı ürək nişanı). | Open the Health app (red heart icon on a white background). | 「ヘルスケア」アプリを開きます。 | Open the "Health" app. | Help page | Batch 2 row 240, unchanged. The icon helps, because the iPhone has no Azerbaijani |
| 14 | `connectedData.helpStep2`\* | Tap your picture or initials at the top. | Yuxarıdakı şəklinizə və ya adınızın baş hərflərinə toxunun. | Tap your picture or the first letters of your name at the top. | 上にある自分の写真またはイニシャルをタップします。 | Tap your photo or initials at the top. | Help page | Batch 2 row 241, unchanged. **See 5.4** |
| 15 | `connectedData.helpStep3`\* | Tap Apps, then {appIcon}. | “Apps” (Tətbiqlər) bölməsinə, sonra {appIcon} tətbiqinə toxunun. | Tap the "Apps" section, then the {appIcon} app. | 「アプリ」、「{appIcon}」の順にタップします。 | Tap "Apps", then "{appIcon}". | Help page | JA corrects batch 2 row 242 (「App」). **Check on a real iPhone** |
| 16 | `connectedData.helpStep4`\* | Turn items on or off. | Məlumat növlərini açın və ya söndürün. | Turn types of data on or off. | データの種類ごとに、オンまたはオフにします。 | Turn each type of data on or off. | Help page | Fits |

**"Item" in Japanese** is never 「項目」 here: that word is our "area" (お酒, 睡眠 …). I use 「データ」 and 「データの種類」, the words of Google's Japanese help. AZ "məlumat növü" (type of data).

**Item names**

| # | Key\* | English | AZ | JA | Notes |
|---|---|---|---|---|---|
| 17 | `connectedData.item.steps` | Steps | Addımlar | 歩数 | |
| 18 | `connectedData.item.sleep` | Sleep | Yuxu | 睡眠 | |
| 19 | `connectedData.item.workouts` | Workouts | Məşqlər | ワークアウト | iPhone |
| 20 | `connectedData.item.workoutsHealthConnect` | Workouts | Məşqlər | エクササイズ | Android. Google's Japanese help uses 「エクササイズ」, Apple uses 「ワークアウト」, and people must find the same word on their phone. Check both on real phones |
| 21 | `connectedData.item.weight` | Weight | Çəki | 体重 | |
| 22 | `connectedData.item.height` | Height | Boy | 身長 | |
| 23 | use `onboarding.profile.birthYear` | Birth year | Doğum ili | 生まれた年 | iPhone. In the app |
| 24 | use `onboarding.profile.sex` | Sex | Cins | 性別 | iPhone. In the app |
| 25 | use `profile.wheelchair.row` | Wheelchair | Əlil arabası | 車いす | iPhone. In the app |

**Used again, in the app today:** `permissions.hc.open`, `me.connectHealth.next`, `onboarding.consent.unsupported`, `me.privacy.loadError`, "Try again" and "Back".

**The screen Health Connect opens**

| # | Key | English | AZ | Back-translation | JA | Back-translation | Notes |
|---|---|---|---|---|---|---|---|
| 26 | `permissions.rationale.stopBody` | You can turn off any item here in Health Connect at any time. | İstənilən məlumat növünü istədiyiniz vaxt burada, Health Connect tətbiqində söndürə bilərsiniz. | You can turn off any type of data whenever you want here, in the Health Connect app. | どのデータも、ここヘルスコネクトでいつでもオフにできます。 | You can turn off any data at any time here in Health Connect. | Replaces batch 2 row 271. **I found no `permissions.rationale.*` key in the text files of this branch,** so there is nothing to change there yet |

## 2. With the pull request that asks for the permissions (2a)

| # | Key | English | AZ | Back-translation | JA | Back-translation | Notes |
|---|---|---|---|---|---|---|---|
| 27 | `me.connectHealth.title` | Bring in your health data | Sağlamlıq məlumatlarınızı qoşun | Connect your health data | 健康データを取り込む | Bring in health data | Title. AZ "məlumatlarınızı" (15 letters) may not fit at 200%; the title in the app today has the same word. **Look at it** |
| 28 | `me.connectHealth.body`, Android | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It never changes anything there. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım, yuxu, məşq, çəki və boy məlumatlarınızı oxuyur. Orada heç vaxt heç nə dəyişdirmir. | To work out your score and prepare suggestions for you, this app reads your step, sleep, workout, weight and height data from the {healthApp} app. It never changes anything there. | スコアと提案をつくるために、{healthApp}から歩数、睡眠、エクササイズ、体重、身長のデータを読み込みます。{healthApp}のデータを変更することはありません。 | To make your score and suggestions, it reads step, sleep, exercise, weight and height data from {healthApp}. It never changes the data in {healthApp}. | HW |
| 29 | **OLD, see section 7.** `me.connectHealth.bodyIphone`\* | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It also reads your birth year, sex and wheelchair use to fill in your profile. It never changes anything there. | Bu tətbiq balınızı hesablamaq və sizə təkliflər hazırlamaq üçün {healthApp} tətbiqindən addım, yuxu, məşq, çəki və boy məlumatlarınızı oxuyur. Şəxsi məlumatlarınızı doldurmaq üçün doğum ilinizi, cinsinizi və əlil arabasından istifadə edib-etmədiyinizi də oxuyur. {healthApp} tətbiqində heç vaxt heç nə dəyişdirmir. | (First sentence as row 28.) To fill in your personal details it also reads your birth year, your sex and whether you use a wheelchair. It never changes anything in the {healthApp} app. | スコアと提案をつくるために、{healthApp}から歩数、睡眠、ワークアウト、体重、身長のデータを読み込みます。また、プロフィールに入力するために、生まれた年、性別、車いすの使用についてのデータも読み込みます。{healthApp}のデータを変更することはありません。 | (First sentence as row 28, with "workouts".) It also reads data about birth year, sex and wheelchair use, to enter it in your profile. It never changes the data in {healthApp}. | HW. "There" could mean the profile here, so both name {healthApp} again |
| 30 | `me.privacy.connectHealthHelper` | Brings in data such as your steps, sleep and weight. | Addım, yuxu və çəki kimi məlumatlarınızı tətbiqə qoşur. | Connects your data such as steps, sleep and weight to the app. | 歩数、睡眠、体重などのデータを取り込みます。 | Brings in data such as steps, sleep and weight. | Wraps |
| 31 | `healthOff.bodyWithDelete`, `.bodyWithDeleteNoBuddies`, and the F10 version in batch 17, section 4 | …and the app will stop reading your data from {healthApp}. | Replace "{healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq" with **"{healthApp} tətbiqindən məlumatlarınız da artıq oxunmayacaq"** | your data will no longer be read from the {healthApp} app either | Replace 「{healthApp}から歩数と睡眠のデータを読み込むこともなくなります」 with **「{healthApp}からデータを読み込むこともなくなります」** | it also stops reading data from {healthApp} | Only these words change. They are the same in all three versions, in both languages. HW, LEGAL |
| 32 | `me.privacy.deleteHealth.restartLine` | Your score will start again from the beginning. The app will copy sleep, workouts and weight from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first. | Balınız əvvəldən formalaşmağa başlayacaq. {healthApp} tətbiqindən yuxu, məşq və çəki məlumatları bundan sonra, addım məlumatları isə gecə yarısından başlayan növbəti tam gündən etibarən yenidən köçürüləcək. Bunu istəmirsinizsə, əvvəlcə sağlamlıq məlumatlarından istifadəni söndürün. | Your score will start forming from the beginning. Sleep, workout and weight data will be copied again from the {healthApp} app from now on, and step data from the next full day, which starts at midnight. If you don't want this, first turn off the use of health information. | スコアはもう一度はじめから計算されます。{healthApp}から、睡眠、運動、体重のデータは今から、歩数のデータは次の午前0時からの分を、再び取り込みます。これを止めたい場合は、先に健康情報の利用をオフにしてください。 | The score is worked out again from the beginning. From {healthApp}, sleep, exercise and weight data from now, and step data from the next midnight, are brought in again. To stop this, first turn off the use of health information. | HW, LEGAL. JA 「運動」, because one text serves both phones |
| 33 | `permissions.hc.cancelledTwiceBody` | To bring in your health data, open Health Connect and allow {appIcon}. | Sağlamlıq məlumatlarınızı qoşmaq üçün Health Connect tətbiqini açın və {appIcon} tətbiqinə icazə verin. | To connect your health data, open the Health Connect app and give permission to the {appIcon} app. | 健康データを取り込むには、ヘルスコネクトを開いて、{appIcon}を許可してください。 | To bring in health data, open Health Connect and allow {appIcon}. | Wraps |
| 34 | **OLD, see section 7.** `NSHealthShareUsageDescription`, `apps/mobile/locales` | Hale reads your steps, sleep, workouts, weight and height for your habits score, and your birth year, sex and wheelchair use to fill in your profile. The app only reads this data and never changes it. | Hale tətbiqi vərdişlərinizin balını hesablamaq üçün addım, yuxu, məşq, çəki və boy məlumatlarınızı, şəxsi məlumatlarınızı doldurmaq üçün isə doğum ilinizi, cinsinizi və əlil arabasından istifadə edib-etmədiyinizi oxuyur. Tətbiq bu məlumatları yalnız oxuyur və heç vaxt dəyişmir. | The Hale app reads your step, sleep, workout, weight and height data to work out the score of your habits, and your birth year, sex and whether you use a wheelchair to fill in your personal details. The app only reads this data and never changes it. | ハレは、習慣のスコアを計算するために、歩数、睡眠、ワークアウト、体重、身長のデータを読み取ります。また、プロフィールに入力するために、生まれた年、性別、車いすの使用についてのデータを読み取ります。データの読み取りのみを行い、変更することはありません。 | Hale reads step, sleep, workout, weight and height data to work out the habits score. It also reads data about birth year, sex and wheelchair use to enter it in the profile. It only reads the data and never changes it. | Apple's own window. LEGAL |

If an item isn't in that build, it leaves all these texts too (ruling 3.1).

## 3. With the pull request that saves the weight (2i)

| # | Key | English | AZ | Back-translation | JA | Back-translation | Notes |
|---|---|---|---|---|---|---|---|
| 35 | `profile.weights.fromHealthApp` | This weight comes from {healthApp}. If you delete it there, it may stay here. You can delete it here too. | Bu çəki {healthApp} tətbiqindən gəlib. Onu orada silsəniz, burada qala bilər. Onu burada da silə bilərsiniz. | This weight came from the {healthApp} app. If you delete it there, it may stay here. You can delete it here too. | この体重は{healthApp}から取り込んだものです。そちらで削除しても、ここには残ることがあります。ここでも削除できます。 | This weight was brought in from {healthApp}. Even if you delete it there, it may stay here. You can delete it here too. | Inside the row. As long as the stand-in. Replaces step 1 row 69 |
| 36 | `profile.weights.deleteBodyHealthApp` | This deletes the weight here, not in {healthApp}. The app won't copy a weight from that day again, but you can type one. Your score will be worked out again without it. | Bu, çəkini yalnız burada silir, {healthApp} tətbiqində yox. Həmin günə aid çəki bir daha oradan köçürülməyəcək, amma onu özünüz yaza bilərsiniz. Balınız silinən çəki olmadan yenidən hesablanacaq. | This deletes the weight only here, not in the {healthApp} app. A weight from that day won't be copied from there again, but you can type it yourself. Your score will be worked out again without the deleted weight. | 削除されるのは、ここにある体重だけです。{healthApp}の体重は削除されません。この日の体重がもう一度取り込まれることはありませんが、自分で入力できます。削除した体重を除いて、スコアを計算しなおします。 | Only the weight here is deleted. The weight in {healthApp} isn't deleted. A weight from this day won't be brought in again, but you can enter it yourself. The score is worked out again without the deleted weight. | Window. As long as the stand-in; scrolls inside at 200%. HW. "It" in the last English sentence could mean the typed weight, so both say "the deleted weight" |

**Privacy lines ("Delete a weight", "Weight: … 91 days"):** these are for the policy on the web, not texts in the app. They get AZ and JA with the policy.

## 4. With blood pressure from the health app (2b)

| # | Key | English | AZ | Back-translation | JA | Back-translation | Notes |
|---|---|---|---|---|---|---|---|
| 37 | `healthNumbers.list.notAnswered`\* | Not answered yet, so it doesn't count in your score. | Bu sual hələ cavablanmayıb, ona görə nəticə balınızda nəzərə alınmır. | This question isn't answered yet, so the reading isn't taken into account in your score. | まだ回答がないため、スコアには使われていません。 | There is no answer yet, so it isn't used in the score. | Under a reading. HW. AZ avoids "you haven't answered", which sounds like a reproach |
| 38 | **OLD, see section 7.** `healthNumbers.list.helper` | For each number, the latest reading you've answered for counts in your score if it's from the last 12 months and you answered that it's in the target range your doctor gave you. All your readings are kept here. | Hər göstərici üzrə sualına cavab verdiyiniz ən yeni nəticə son 12 ayda ölçülübsə və onun həkiminizin dediyi aralıqda olduğunu bildirmisinizsə, balınızda nəzərə alınır. Bütün nəticələriniz burada saxlanılır. | For each number, the newest reading whose question you answered is taken into account in your score if it was measured in the last 12 months and you said it is in the range your doctor told you. All your readings are kept here. | それぞれの数値について、質問に回答したもののうちいちばん新しい数値が、過去12か月以内のもので、医師から言われた範囲内だと回答している場合に、スコアに使われます。数値は、すべてここに残ります。 | For each number, the newest value among those you answered the question for is used in the score if it is from the past 12 months and you answered that it is in the range your doctor told you. All values stay here. | Under the list. HW. **Not before 2b;** until then the text of 27 Dec in the inventory stays. **See 5.3** |

## 5. English texts that need another look

1. **Row 11, "Only your birth year, sex and height stay in your profile."** The delete page in the app (`deleteHealth.kept.profile`) says that the **typical day** stays too ("adi gününüz", 「ふだんの1日」). If it is part of the profile, "only" isn't true. I translated the signed text. **Dr. Fatima.**
2. **Rows 29 and 34, "to fill in your profile":** true only if the app asks before it saves each answer. A reader can't see that here. I didn't add it. **Dr. Fatima.**
3. **Row 38** has three conditions in one sentence. It is correct in both languages but hard to read. Two sentences would be better, for example: "For each number, the app looks at the latest reading you've answered for. It counts in your score if…". **Dr. Fatima, Halimat.**
4. **Row 14:** a search summary of Apple's help says that on some newer iPhones (iOS 27.3 with Apple Intelligence) the picture is reached another way, from the Browse tab. I didn't confirm it on the page itself. Check it together with the path in row 15. **Sulaman, on a real iPhone.**

## 6. For the native reviewers

Everything needs review. First:
- **AZ:** 10 and 11 ("məlumat növü" for "item"), 12, 27 ("qoşun" for "bring in"), 37, 38.
- **JA:** 8, 10 and 16 (「データ」, 「データの種類」 for "item"), 19 and 20, 36, 38.
- **Legal readers:** 11, 31, 32, 34.

## 7. Dr. Fatima's check, 27 December 2026

All other rows are approved for meaning, AZ and JA. New signed English; **Seima translates these again,** then I check them:

| Row | New English | Why |
|---|---|---|
| 11 | To delete it, go to Me → Privacy and data → Delete my health information. That deletes all your health information, not just one item. A few details stay, such as your birth year, sex and height. The app shows you what stays before you delete. | The typical day stays too, and it can't be changed in Profile |
| 29 | The app reads your steps, sleep, workouts, weight and height from {healthApp} for your score and suggestions. It also reads your birth year, sex and wheelchair use, and asks you before it saves them in your profile. It never changes anything in {healthApp}. | Says that the person is asked first |
| 34 | Hale reads your steps, sleep, workouts, weight and height for your habits score. It also reads your birth year, sex and wheelchair use, and asks you before it saves them in your profile. It never changes anything in Apple Health. | As row 29 |
| 38 | For each number, only the latest reading you've answered for can count in your score. It counts if it's from the last 12 months and you answered that it's in the target range your doctor gave you. Readings you've answered for are kept here. If you haven't answered for a reading from {healthApp}, a newer one replaces it. | Shorter sentences, and true for 2b |
| New, 2b | The numbers aren't on this phone. They're kept only on the phone that read them. | Under an imported reading without its numbers |
| New, 2b | This deletes the reading in this app, on all your phones. It isn't deleted from the health app it came from. The app won't copy it again. Your score may change. | Delete window for an imported blood pressure reading. No app name: it may have come from another kind of phone |

**For the native reviewer, row 36 JA:** could 「ここにある体重だけ」 be read as "all the weights here"? It must mean this one weight.
