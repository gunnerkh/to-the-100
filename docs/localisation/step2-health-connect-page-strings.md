# Step 2: the page "How Hale uses your health data" (2j), English

| | |
|---|---|
| Version | 0.1, 27 December 2026. **English signed by Dr. Fatima for team builds.** Not for anyone outside the team before section 5 is done. Not legal or medical advice |
| Translations | Seima: AZ and JA in section 6 (27 December 2026, drafts), then Dr. Fatima checks the meaning, then the native review. The old rows 255 to 272 of [native review batch 2](native-review-batch-2.md) (section 7.4) are replaced by this page |
| The same text | [Privacy policy, Health Connect section](../compliance/privacy-policy-health-connect.md#3-the-policy-text-english-source), draft 0.8. It is this page put together, with "Hale" for `{app}`. **Change both in the same pull request** |
| Screen | [Permissions 3.3](../design/permissions.md#33-health-connect-rationale-screen-how-hale-uses-your-health-data) |

## 1. How the page is built

- It is put together from the lines below, in this order. A line shows only if its condition is true **for that build**. It never depends on the person: the page can open before sign-in and contains no personal data.
- All keys start with `permissions.rationale.`. Bold words at the start of a line are its label.
- **A new kind of data brings its lines in the same pull request as its permission.** The lines and the permissions in the manifest must match exactly, in both directions. Please make this a test.

| Condition | True when |
|---|---|
| Always | Every build |
| Phone only | The build has no backend |
| Account | The build has a backend, so people can sign in |
| Workouts, Weight, Height, Blood pressure | The build asks for that permission |
| Sharing | F10 (buddies) is in the build |
| Known | The placeholder has its real value. Until then the whole line is left out |

**The build today:** steps and sleep, no sharing. So: all "Always" lines, plus "Phone only" or "Account".

## 2. The text

### 2.1 Top, and what we read

| # | Key | English | Condition |
|---|---|---|---|
| 1 | `back` | Back to Health Connect | Always. Visible text next to the back arrow, and its label for screen readers (27 Dec, evening; English unchanged). It must really go back to Health Connect |
| 2 | `title` | How {app} uses your health data | Always |
| 3 | `version` | Version {version}, {date} | Always. The same as in the policy file |
| 4 | `intro` | If you agree to our health agreement and allow it in Health Connect, {app} reads the data below. You choose each kind of data. | Always |
| 5 | `readHeading` | What we read and why | Always. Heading |
| 6 | `readSteps` | **Steps:** how many steps you take each day. For your "Activity" area. | Always |
| 7 | `readSleep` | **Sleep:** when you slept, with the sleep stages if they were recorded. We use this to work out how long you slept. For your "Sleep" area. | Always |
| 8 | `readWorkouts` | **Workouts** (called "Exercise" in Health Connect): the start, the end, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. | Workouts |
| 9 | `readWeight` | **Weight:** your last weight of each day. For your "Body" area, to choose suggestions that suit you, and to check a weight you type for typing mistakes. | Weight. **English changed 28 Dec:** the check for typing mistakes is new |
| 10 | `readHeight` | **Height:** your latest height, to fill in your profile. We save it only if you accept it. For your "Body" area. | Height |
| 11 | `readBloodPressure` | **Blood pressure:** your readings and when they were taken. For your "Health numbers" area. We ask you if a reading is in the target range your doctor gave you. Your score uses your answer, not the numbers. We don't check the numbers or warn you about them. | Blood pressure |
| 12 | `readNothingElse` | We don't read anything else from Health Connect. | Always |
| 13 | `readLimits` | We read at most the last 31 days, and only while you're using {app}. We only read. We never add or change anything in Health Connect. | Always |
| 14 | `purpose` | We use this data only for the reasons above, to show it to you in {app}, and for your habits score, your weekly focus and your suggestions. | Always. **English changed 28 Dec:** "for the reasons above" is new, because row 9 names one more use. It means rows 6 to 11, so it always stands after them. New AZ and JA are in 6.1, approved for meaning 28 Dec |
| 14b | `purposeNotMedical` | The score is about habits. It's not a medical test. It doesn't diagnose anything or predict your health. If you have questions about your health, talk to your doctor. | Always. **English changed 27 Dec, evening:** was the second part of 14 |

### 2.2 Where it's kept, and how long

| # | Key | English | Condition |
|---|---|---|---|
| 15 | `keptHeading` | Where it's kept and how long | Always. Heading |
| 16 | `keptNotSaved` | We don't save your steps or your sleep from Health Connect. They stay in Health Connect, and {app} reads them there when you use it. | Always |
| 17 | `keptWorkouts` | We don't save your workouts from Health Connect either. | Workouts |
| 18 | `keptPhone` | **On this phone:** we save what we work out: your daily score, the result for each area, and the days that count for your weekly focus. If Health Connect has no sleep for a night, {app} can ask you for the times. We save the times you confirm. | Always |
| 19 | `keptAccount` | **In your account:** if you sign in and have agreed to the health agreement, we save the same things to your account on our servers. This lets you use {app} on another phone. | Account |
| 20 | `keptWeight` | **Weight:** we save your latest weight and its date. When you delete a weight, or a newer one replaces it, we remove the number. Its date stays until you delete your health information or your account. An older weight can stay for a short time next to a newer one, usually until you open {app} on a later day. If the date on your phone was wrong, a weight saved with a later date can stay next to your other weight until that date, or until you delete it. | Weight |
| 21 | `keptWeightAccount` | If you're signed in, your weight and its date are saved in your account too. | Weight and Account |
| 22 | `keptHeight` | **Height:** a height you accept becomes part of your profile. It stays there when you delete your health information. | Height |
| 23 | `keptBloodPressure` | **Blood pressure:** the numbers stay on the phone that read them. We keep the readings you've answered for. Of the others, we keep only the newest. If you lose that phone, delete the app or sign out, we can't bring the numbers back. | Blood pressure. **English changed 31 Dec:** "or sign out" is new |
| 24 | `keptBloodPressureAccount` | The numbers never go to your account. It gets when the reading was taken, when we saved it or you first answered, your answer about your target range, that it came from a health app, and technical details, such as which phone sent it and when it was last changed. | Blood pressure and Account. **English changed 31 Dec and 1 Jan 2027:** "only" is out; the first sentence and the technical details are new |
| 25 | `keptHosting` | {HOSTING_COMPANY} runs our servers for us. It may not use your data for anything else. | Account and Known |
| 26 | `keptRegion` | Our servers are in {STORAGE_REGION}. | Account and Known |
| 27 | `keptHowLong` | What we save stays until you delete it. You can read how below. | Always |

### 2.3 Who can see it, and what we never do

| # | Key | English | Condition |
|---|---|---|---|
| 28 | `whoHeading` | Who can see it | Always. Heading |
| 29 | `whoNoSharing` | You can't share your score or health data with other people inside {app}. If you export your data, you decide who gets the file. | Always, until Sharing |
| 30 | `whoBuddies` | Your buddies see only what you turn on under Family → What I share. Everything there is off until you turn it on. Your score and your focus progress are partly worked out from your Health Connect data. Buddies never see your steps, sleep, weight or blood pressure. | Sharing. Replaces 29 |
| 31 | `whoServers` | Only the people who run our servers can get into them. | Account |
| 32 | `whoNobodyElse` | We don't send your Health Connect data to AI services, advertisers, data brokers or analytics companies. Crash reports never contain it. | Always |
| 33 | `neverHeading` | What we never do | Always. Heading |
| 34 | `neverSell` | We never sell your health data. | Always |
| 35 | `neverAds` | We never use it for advertising or marketing. | Always |
| 36 | `neverDecide` | We never use it for decisions about loans, insurance or jobs, and we never give it to anyone for that. | Always |
| 37 | `neverShare` | We never give it to anyone else without your clear permission, unless the law requires it. | Always |

### 2.4 How to stop and delete

| # | Key | English | Condition |
|---|---|---|---|
| 38 | `stopHeading` | How to stop and delete | Always. Heading |
| 39 | `stopBody` | You can turn off any item in Health Connect at any time. | Always. **English changed 27 Dec, evening:** "here" is out. It replaces [Connected data, row 26](step2-connected-data-strings.md); its AZ and JA lose their word for "here" too |
| 40 | `stopEffect` | {app} then stops reading it. Data we don't save, such as your steps, no longer shows. What's already saved stays, but your recent scores may change. | Always |
| 41 | `stopAll` | **Stop everything:** in {app}, go to Me → Privacy and data and turn off "Health information for your score". {app} then stops reading from Health Connect and stops using your health information. What's already saved stays, but isn't used. If you want to turn it on again, we show you the agreement first. | Always |
| 42 | `stopAllAccount` | What's already in your account stays there, until you delete it. | Account |
| 43 | `deleteWeight` | **Delete a weight:** if you delete a weight in Health Connect, we delete our copy the next time we read your weights, if we can still read that day. You can also delete it in {app}, under Me → Profile. | Weight |
| 44 | `deleteBloodPressure` | **Delete a blood pressure reading:** if you delete it in Health Connect, we delete our copy and your answer the next time we read your blood pressure, if we can still read that day. You can also delete it in {app}. | Blood pressure |
| 56 | `exportFirst` | **Keep a copy first:** before you delete your data in {app}, you can save a copy. Go to Me → Privacy and data → Export my data. | Always. **English changed 27 Dec, evening:** new words, and it now stands here, before 45. The number stays |
| 45 | `deleteHealth` | **Delete your health information:** in {app}, go to Me → Privacy and data → Delete my health information. The app first shows you what is deleted and what stays. | Always |
| 46 | `deleteHealthPhone` | It is deleted from this phone straight away. | Phone only |
| 47 | `deleteHealthAccount` | It is deleted from this phone and our servers straight away, and from backup copies within 30 days. | Account. **English changed 27 Dec, evening:** split into 47, 47b and 47c, same words |
| 47b | `deleteHealthOffline` | If our servers can't delete it straight away, for example because this phone is offline, {app} tries again each time you open it here, signed in and with an internet connection, until it's deleted. | Account. **English changed 28 Dec:** new words. Until 27 Dec it was in 47 |
| 47c | `deleteHealthOtherPhones` | Once it's deleted from our servers, your other phones delete it too, the next time you open {app} there, signed in, and it can reach our servers. | Account. **English changed 28 Dec:** new words. Until 27 Dec it was in 47 |
| 48 | `deleteRecord` | We keep a record of what you agreed to and turned off, to show that we followed your choices. Your health data isn't in it. | Always |
| 49 | `deleteAfter` | After you delete your health information, {app} doesn't bring back the days you deleted. If health information is still on, it uses only data from after you deleted. When {app} reads from Health Connect, it can also get older data, but it doesn't show, use or save it. Steps start again with the next full day, at midnight. To stop that, turn off health information first. | Always. **English changed 28 Dec:** says what happens to older data |
| 50 | `deleteAfterHeight` | Your latest height is the one exception: it can be from before you deleted your health information. We save it only if you accept it. | Height. **English changed 27 Dec, night:** says older than what |
| 51 | `deleteAccountPhone` | **Delete everything:** in {app}, go to Me → Privacy and data → Delete my account. Everything {app} has saved on this phone is deleted. | Phone only |
| 52 | `deleteAccount` | **Delete your account:** in {app}, go to Me → Privacy and data → Delete my account. Everything is deleted from this phone and our servers straight away, and from backup copies within 30 days. | Account. **English changed 27 Dec, evening:** split, the note is now 52b |
| 52b | `deleteAccountNote` | For 30 days, we keep a note about the deletion, so that we can finish it and answer questions. It has your account's ID and technical details, such as dates and error codes. Your health data isn't in it. | Account. **English changed 27 Dec, evening:** shorter |
| 53 | `deleteApp` | If you delete the app from your phone, everything it saved on the phone is deleted too. | Always |
| 54 | `deleteAppAccount` | Your account stays. To delete it, do that in {app} first. | Account |
| 55 | `deleteHealthConnect` | None of this deletes anything in Health Connect. You can delete that data in Health Connect itself. | Always |

### 2.5 Protection and contact

| # | Key | English | Condition |
|---|---|---|---|
| 57 | `protectHeading` | How we protect it | Always. Heading |
| 58 | `protectPhone` | What we save on your phone is encrypted. | Always |
| 59 | `protectAccount` | What we save in your account is encrypted on the way to our servers and on our servers. | Account |
| 60 | `protectTwoStep` | The people who run our servers sign in with an extra security step. | Account, and only when it is switched on for everyone |
| 61 | `contactHeading` | Contact | Known. Heading |
| 62 | `contactEmail` | Questions or requests: {PRIVACY_EMAIL} | Known |
| 63 | `contactCompany` | Responsible for your data: {CONTROLLER_NAME}, {CONTROLLER_ADDRESS} | Known |
| 64 | `contactRepresentative` | Our representative in the EU and the UK: {EU_UK_REPRESENTATIVE} | Known, and only if counsel says we need one |
| 65 | `contactComplaint` | You can also complain to your data protection authority. | Together with 62 |

**For the build**
- **Rows 25, 26 and 61 to 65 are left out while a value isn't known.** Never show a brace, "TBD" or an invented name. Preview and production builds must refuse while 62 or 63 is missing (with a backend also 25 and 26).
- Row 29 is false as soon as buddies are in the build. The F10 pull request swaps it for row 30. If steps can be shared later (F10, part 2), row 30 changes first.
- Quoted names must be the words in the app: "Health information for your score" (`me.privacy.healthData`), "Delete my health information", "Delete my account", "Export my data", "Privacy and data", and the area names.

**For Seima**
- `{app}` never gets an ending.
- Row 8: the word in quotes must be the one Health Connect shows on the phone in that language. **(verify on a real phone)**
- Rows 39 and 40: use the words of `connectedData.savedStays`, already approved.
- Rows 30, 40 and 41: "partly worked out from", "recent scores" and "isn't used" must stay as careful as in English. Never "your past scores stay".

## 3. What each pull request must be true about

| Lines | Condition |
|---|---|
| Rows 9, 20, 21, 43 (weight) | They describe a **saved** weight (2i). If the weight permission comes before saving, rows 20, 21 and 43 wait, and row 17 becomes "We don't save your workouts or your weight from Health Connect either." (or, without workouts, "We don't save your weight from Health Connect either.") |
| Row 21 | Only if the weight is really sent to the account |
| Rows 10, 22, 50 (height) | The app asks before it saves the height |
| Row 17 | Workouts are read each time and not saved |
| Rows 11, 23, 24, 44 (blood pressure) | The storage rule of [the rulings, section 6](../compliance/rulings-2026-12-27.md), and the server refuses the numbers |
| Row 32 | Gunduz confirms that no value from Health Connect is in any AI request or crash report |
| Rows 47, 47b, 47c, 52 and 52b | The words are for team builds only until the deletion has been tested on the real server (G3) |

**Birth year, sex and wheelchair use: confirmed.** Health Connect has no data type for them ([Google's list](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types), checked 27 December 2026), and our reader never returns them on Android. They aren't on this page. Two neighbours exist: "wheelchair pushes", which we don't ask for, and "wheelchair" as a kind of exercise. The workouts pull request must not use that kind to fill in or guess the wheelchair answer.

## 4. What Google asks for

Checked 27 December 2026: [Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started), [Health permissions FAQ](https://support.google.com/googleplay/android-developer/answer/12991134), [Health content and services](https://support.google.com/googleplay/android-developer/answer/16679511), [Permissions policy](https://support.google.com/googleplay/android-developer/answer/9888170).

| Google asks for | State |
|---|---|
| What is read, how it is used, stored and shared, how long it is kept, how to delete it, security | On this page |
| What happens when an account is deleted | Rows 51 to 55 |
| The page shows **the same privacy policy** as in the Play Console | **Not met by this page alone.** Enough for team builds that don't go through the store. The full policy must follow under it before any store release (second part of 2j) |
| The page opens on Android 13 and lower, and on 14 and later | Two entries in the manifest (permissions 3.3). Malik tests both |
| The policy is on a public web page: no PDF, open in every country, and linked in the Play Console and in the app | Open. Needs the final policy |
| The Data safety form and the Health apps declaration name the same data and purposes | Before each release, and again for each new permission |
| Only permissions that a feature needs | Steps and sleep today. Each new one comes with its feature |
| People may look at someone's data only with their consent, for security, or if the law requires it | Row 31 says who can get in. **Hirao and the founder: we need this as a rule for the team before outsiders** |
| The store description says that the app isn't a medical device and doesn't diagnose, treat, cure or prevent any medical condition, and reminds people to ask a health professional | Open: store text. Counsel confirms the "not a medical device" sentence first. Row 14b has the reminder |

## 5. What the lawyers must confirm before anyone outside the team

Each lawyer for their own market (EU and UK, US, Japan, Azerbaijan).

| Rows | Question |
|---|---|
| 14b | Do "not a medical test" and "doesn't diagnose or predict" fit the intended purpose and the local rules? |
| 19, 25, 26 | Name of the hosting company, the contract with it, the country, and sending data abroad |
| 20, 24 | May the date of a deleted weight, and the time and answer of a blood pressure reading, be kept like this? |
| 11 | Is "We don't check the numbers or warn you about them" right, together with the fixed safety lines? The physician answers too |
| 32, 34 to 37 | The "never" promises, above all "unless the law requires it" and "clear permission" |
| 40 to 42 | May saved data stay after someone turns health information off (EU question 28, Japan 23, Azerbaijan 17)? If not, 41 and 42 change |
| 47 to 49, 52, 52b | Deleting, the 30 days for backup copies, the record of choices and the note about the deletion (L6, L8). Is "technical details, such as dates and error codes" enough in 52b? The note also has the number of tries and whether an Apple sign-in had to be cancelled. Must rows 47 to 47c mention the two exceptions for entries made on another phone? |
| 61 to 65 | Company, address, representative, and the name of the authority if one is needed |
| All | The Azerbaijani and Japanese versions |

**Signed:** Dr. Fatima, 27 December 2026, all 69 rows (1 to 65, 14b, 47b, 47c and 52b; evening changes and the new row 50 included), for team builds, each under its condition. This is not legal or medical advice. The new English of rows 9, 14, 47b, 47c and 49 (28 December 2026) and of rows 23 (31 December 2026) and 24 (1 January 2027) is signed by her for team builds too.

## 6. Azerbaijani and Japanese

Seima, 27 December 2026, from the English with the evening changes. **NEEDS NATIVE REVIEW** ([batch 31](native-review-batch-31.md)). Meaning checked by Dr. Fatima, 27 December 2026: all rows approved; her new words for rows 25 (AZ) and 50 ([6.7](#67-dr-fatimas-meaning-check-27-december-2026)) are in the tables. Rows 9, 14, 47b, 47c and 49 have new AZ and JA (28 December 2026, after new English): approved for meaning by Dr. Fatima the same day. Rows 23 and 24 have new AZ and JA (31 December 2026, after new English): approved for meaning by Dr. Fatima the same day. Row 24 has new AZ and JA again (1 January 2027, after new English): approved for meaning by Dr. Fatima the same day. Same row numbers, order, keys and conditions as in section 2. All rows are LEGAL.

- `{app}` is "Hale" in AZ and 「ハレ」 in JA. In AZ the ending is always on "tətbiq", never on a name or a placeholder.
- "→" is read aloud with `pathArrowA11y`. Names of settings are the words in the app.
- In Japanese the colon stands outside the bold label (`**歩数**：`), because Markdown doesn't close the bold otherwise.

### 6.1 Top, and what we read

| # | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|
| 1 | Health Connect tətbiqinə qayıdın | Go back to the Health Connect app | ヘルスコネクトに戻る | Back to Health Connect |
| 2 | Sağlamlıq məlumatlarınız {app} tətbiqində necə istifadə olunur | How your health data is used in the {app} app | {app}による健康データの使い方 | How {app} uses health data |
| 3 | Versiya {version}, {date} | Version {version}, {date} | バージョン{version}、{date} | Version {version}, {date} |
| 4 | Sağlamlıq məlumatları üzrə razılıq mətnini qəbul etsəniz və Health Connect tətbiqində icazə versəniz, {app} tətbiqi aşağıdakı məlumatları oxuyur. Hər məlumat növünü özünüz seçirsiniz. | If you accept the consent text about health information and give permission in the Health Connect app, the {app} app reads the data below. You choose each type of data yourself. | 健康情報の同意文に同意し、ヘルスコネクトで許可した場合に、{app}は下のデータを読み込みます。どのデータを許可するかは、種類ごとにご自身で選べます。 | If you agree to the health information consent text and allow it in Health Connect, {app} reads the data below. You can choose for each type which data to allow. |
| 5 | Nəyi və nə üçün oxuyuruq | What we read and why | 読み込むデータとその理由 | The data we read and the reasons |
| 6 | **Addımlar:** hər gün neçə addım atdığınız. “Hərəkət” sahəniz üçün. | **Steps:** how many steps you take each day. For your "Activity" area. | **歩数**：1日ごとの歩数。「活動量」の項目に使います。 | **Steps**: the steps of each day. Used for the "Activity" area. |
| 7 | **Yuxu:** nə vaxt yatdığınız və qeyd olunubsa, yuxu mərhələləri. Nə qədər yatdığınızı bunlara əsasən hesablayırıq. “Yuxu” sahəniz üçün. | **Sleep:** when you slept and, if they were recorded, the sleep stages. We work out how long you slept from these. For your "Sleep" area. | **睡眠**：眠っていた時間帯と、記録がある場合は睡眠ステージ。これをもとに睡眠時間を計算します。「睡眠」の項目に使います。 | **Sleep**: the times when you were asleep and, if recorded, the sleep stages. We work out the length of sleep from these. Used for the "Sleep" area. |
| 8 | **Məşqlər** (Health Connect tətbiqində “Məşq” adlanır): başlanğıc və bitmə vaxtı, məşqin növü və hansı tətbiqdən gəldiyi. Aktiv dəqiqələrinizi və güc məşqi etdiyiniz günləri hesablayırıq. “Hərəkət” və “Dözümlülük və güc” sahələriniz üçün. Başlıqlardan, qeydlərdən, marşrutlardan, məsafədən və kalorilərdən istifadə etmirik. | **Workouts** (called "Məşq" in the Health Connect app): the start and end time, the kind of workout and which app it came from. We work out your active minutes and the days when you did strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. | **エクササイズ**：開始と終了の時刻、種類、記録元のアプリ。活発に動いた時間と、筋トレをした日を計算します。「活動量」と「体力と筋力」の項目に使います。タイトル、メモ、ルート、距離、カロリーは使いません。 | **Exercise**: the start and end times, the kind, and the app that recorded it. We work out the time you were active and the days with strength training. Used for the "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. |
| 9 | **Çəki:** hər günün son çəkisi. “Bədən” sahəniz üçün, sizə uyğun təkliflər seçmək və özünüz yazdığınız çəkidə yazı səhvi olub-olmadığını yoxlamaq üçün. | **Weight:** the last weight of each day. For your "Body" area, to choose suggestions that suit you, and to check whether a weight you typed yourself has a typing mistake. | **体重**：1日ごとの最後の体重。「体格」の項目と、あなたに合った提案を選ぶため、また、ご自身で入力した体重に入力ミスがないかを確認するために使います。 | **Weight**: the last weight of each day. Used for the "Body" area, to choose suggestions that suit you, and to check whether a weight you typed yourself has a typing mistake. |
| 10 | **Boy:** şəxsi məlumatlarınızı doldurmaq üçün ən son boy ölçünüz. Onu yalnız siz qəbul etsəniz, yadda saxlayırıq. “Bədən” sahəniz üçün. | **Height:** your latest height, to fill in your personal details. We save it only if you accept it. For your "Body" area. | **身長**：プロフィールに入力するための最新の身長。保存するのは、ご自身が承認した場合だけです。「体格」の項目に使います。 | **Height**: the latest height, to enter in your profile. We save it only if you approve it. Used for the "Body" area. |
| 11 | **Qan təzyiqi:** nəticələriniz və onların ölçülmə vaxtı. “Sağlamlıq göstəriciləri” sahəniz üçün. Nəticənin həkiminizin dediyi aralıqda olub-olmadığını sizdən soruşuruq. Balınızda rəqəmlərdən yox, cavabınızdan istifadə olunur. Rəqəmləri yoxlamırıq və onlarla bağlı sizə xəbərdarlıq etmirik. | **Blood pressure:** your readings and the time they were taken. For your "Health numbers" area. We ask you whether the reading is in the range your doctor told you. Your answer is used in your score, not the numbers. We don't check the numbers and don't warn you about them. | **血圧**：測定値と測定した日時。「健康の数値」の項目に使います。測定値が医師から言われた範囲内かどうかを、おたずねします。スコアに使うのは回答で、数値ではありません。数値をチェックしたり、数値について警告したりすることはありません。 | **Blood pressure**: the readings and the date and time they were taken. Used for the "Health numbers" area. We ask you whether the reading is in the range your doctor told you. The score uses the answer, not the numbers. We never check the numbers or warn about them. |
| 12 | Health Connect tətbiqindəki digər məlumatların heç birini oxumuruq. | We don't read any of the other data in the Health Connect app. | ヘルスコネクトから、これ以外のデータを読み込むことはありません。 | We don't read any data other than this from Health Connect. |
| 13 | Ən çoxu son 31 günün məlumatlarını və yalnız siz {app} tətbiqindən istifadə etdiyiniz zaman oxuyuruq. Biz yalnız oxuyuruq. Health Connect tətbiqində heç vaxt heç nə əlavə etmirik və dəyişdirmirik. | We read the data of at most the last 31 days, and only while you are using the {app} app. We only read. We never add or change anything in the Health Connect app. | 読み込むのは最大で過去31日分で、{app}をお使いの間だけです。行うのは読み込みだけです。ヘルスコネクトにデータを追加したり、データを変更したりすることは、決してありません。 | We read at most the past 31 days, and only while you are using {app}. All we do is read. We never add data to Health Connect or change data in it. |
| 14 | Bu məlumatlardan yalnız bunlar üçün istifadə edirik: yuxarıda göstərilən məqsədlər, məlumatları {app} tətbiqində sizə göstərmək, vərdişlər balınız, həftənin hədəfi və təkliflər. | We use this data only for these: the purposes given above, showing the data to you in the {app} app, your habits score, the week's focus and suggestions. | このデータを使うのは、上に書いた目的と、{app}での表示、生活習慣のスコア、今週の目標、提案のためだけです。 | We use this data only for the purposes written above, and for showing it in {app}, the habits score, the week's focus and suggestions. |
| 14b | Bal vərdişlər haqqındadır. Bu, tibbi müayinə deyil. Heç bir diaqnoz qoymur və sağlamlığınızı proqnozlaşdırmır. Sağlamlığınızla bağlı sualınız olsa, həkiminizlə danışın. | The score is about habits. It is not a medical examination. It makes no diagnosis and doesn't predict your health. If you have a question about your health, talk to your doctor. | スコアは習慣についてのものです。医療検査ではありません。何かを診断するものではなく、健康状態を予測するものでもありません。健康について気になることがあれば、医師に相談してみてください。 | The score is about habits. It is not a medical test. It doesn't diagnose anything and doesn't predict your state of health. If something about your health concerns you, talk to a doctor. |

### 6.2 Where it's kept, and how long

| # | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|
| 15 | Harada və nə qədər saxlanılır | Where and how long it is kept | 保存場所と保存期間 | Where and how long it is kept |
| 16 | Health Connect tətbiqindəki addım və yuxu məlumatlarınızı yadda saxlamırıq. Onlar Health Connect tətbiqində qalır və {app} tətbiqi onları siz tətbiqdən istifadə etdiyiniz zaman oradan oxuyur. | We don't save your step and sleep data in the Health Connect app. They stay in the Health Connect app, and the {app} app reads them from there while you are using it. | ヘルスコネクトの歩数と睡眠のデータは保存しません。データはヘルスコネクトに残り、{app}をお使いのときに、そこから読み込みます。 | We don't save the step and sleep data of Health Connect. The data stays in Health Connect, and we read it from there when you use {app}. |
| 17 | Health Connect tətbiqindəki məşq məlumatlarınızı da yadda saxlamırıq. | We don't save your workout data in the Health Connect app either. | ヘルスコネクトのエクササイズのデータも保存しません。 | We don't save the exercise data of Health Connect either. |
| 18 | **Bu telefonda:** hesabladıqlarımızı yadda saxlayırıq: günlük balınızı, hər sahənin nəticəsini və həftənin hədəfi üçün sayılan günləri. Health Connect tətbiqində hansısa gecənin yuxu məlumatı yoxdursa, {app} tətbiqi vaxtları sizdən soruşa bilər. Təsdiqlədiyiniz vaxtları yadda saxlayırıq. | **On this phone:** we save what we work out: your daily score, the result of each area and the days that count for the week's focus. If the Health Connect app has no sleep data for a night, the {app} app can ask you for the times. We save the times you confirm. | **このスマートフォン**：計算した結果を保存します。毎日のスコア、項目ごとの結果、今週の目標に数えられる日です。ヘルスコネクトに睡眠のデータがない夜は、{app}が時刻をおたずねすることがあります。ご自身で確認した時刻を保存します。 | **This smartphone**: we save the results we work out. These are the daily score, the result of each area and the days that count for the week's focus. For a night with no sleep data in Health Connect, {app} may ask you for the times. We save the times you confirmed. |
| 19 | **Hesabınızda:** hesabınıza daxil olsanız və sağlamlıq məlumatları üzrə razılıq mətnini qəbul etmisinizsə, eyni məlumatları serverlərimizdə, hesabınızda da saxlayırıq. Bunun sayəsində {app} tətbiqindən başqa telefonda da istifadə edə bilərsiniz. | **In your account:** if you sign in and have accepted the consent text about health information, we also save the same information in your account on our servers. Thanks to this you can use the {app} app on another phone too. | **アカウント**：ログインしていて、健康情報の同意文に同意している場合は、同じ内容を、当社のサーバーにあるアカウントにも保存します。これにより、別のスマートフォンでも{app}を使えます。 | **Account**: if you are signed in and have agreed to the health information consent text, we save the same content to your account on our servers too. This lets you use {app} on another smartphone. |
| 20 | **Çəki:** ən son çəkinizi və onun tarixini yadda saxlayırıq. Çəkini siləndə və ya onu daha yeni çəki əvəz edəndə rəqəmi silirik. Tarixi isə siz sağlamlıq məlumatlarınızı və ya hesabınızı silənə qədər qalır. Daha köhnə çəki qısa müddət yenisinin yanında qala bilər: adətən, siz {app} tətbiqini sonrakı günlərdən birində açana qədər. Telefonunuzda tarix düzgün olmayıbsa, gələcək tarixlə yadda saxlanılmış çəki digər çəkinizin yanında qala bilər. O, həmin tarixə qədər və ya siz onu silənə qədər qalır. | **Weight:** we save your latest weight and its date. When you delete a weight, or a newer weight replaces it, we delete the number. Its date stays until you delete your health information or your account. An older weight can stay next to the newer one for a short time: usually, until you open the {app} app on one of the later days. If the date on your phone wasn't correct, a weight saved with a future date can stay next to your other weight. It stays until that date, or until you delete it. | **体重**：最新の体重とその日付を保存します。体重を削除したときや、新しい体重に置き換わったときは、数値を削除します。日付は、ご自身で健康情報またはアカウントを削除するまで残ります。古い体重が、新しい体重とともに短い間残ることがあります。残るのは通常、新しい体重の日付の翌日以降に{app}を開くまでです。スマートフォンの日付が正しくなかった場合、先の日付で保存された体重が、ほかの体重とともに残ることがあります。残るのは、その日付になるまで、またはご自身で削除するまでです。 | **Weight**: we save the latest weight and its date. When you delete a weight, or it is replaced by a new one, we delete the number. The date stays until you delete your health information or account. An old weight may stay together with the new one for a short time. It usually stays until you open {app} on the day after the new weight's date or any day after that. If the date on the smartphone wasn't correct, a weight saved with a date further ahead can stay together with the other weight. It stays until that date comes, or until you delete it yourself. |
| 21 | Hesabınıza daxil olmusunuzsa, çəkiniz və onun tarixi hesabınızda da saxlanılır. | If you are signed in to your account, your weight and its date are saved in your account too. | ログインしている場合は、体重とその日付をアカウントにも保存します。 | If you are signed in, we save the weight and its date to your account too. |
| 22 | **Boy:** qəbul etdiyiniz boy ölçüsü şəxsi məlumatlarınızın bir hissəsi olur. Sağlamlıq məlumatlarınızı siləndə o, orada qalır. | **Height:** the height you accept becomes part of your personal details. When you delete your health information, it stays there. | **身長**：承認した身長は、プロフィールの一部になります。健康情報を削除しても、プロフィールに残ります。 | **Height**: a height you approve becomes part of your profile. Even if you delete your health information, it stays in the profile. |
| 23 | **Qan təzyiqi:** rəqəmlər onları oxuyan telefonda qalır. Cavab verdiyiniz nəticələri saxlayırıq. Qalanlarından yalnız ən yenisini saxlayırıq. Həmin telefonu itirsəniz, tətbiqi silsəniz və ya hesabdan çıxsanız, rəqəmləri geri qaytara bilmərik. | **Blood pressure:** the numbers stay on the phone that read them. We keep the readings you answered for. Of the others, we keep only the newest. If you lose that phone, delete the app or sign out of the account, we can't bring the numbers back. | **血圧**：数値は、それを読み込んだスマートフォンに残ります。質問に回答した測定値は保存します。それ以外は、いちばん新しいものだけを保存します。そのスマートフォンをなくしたり、アプリを削除したり、ログアウトしたりした場合、数値を元に戻すことはできません。 | **Blood pressure**: the numbers stay on the smartphone that read them. We keep the readings you answered the question for. Of the others, we keep only the newest. If you lose that smartphone, delete the app or sign out, we can't bring the numbers back. |
| 24 | Rəqəmlər hesabınıza heç vaxt göndərilmir. Hesabınıza nəticənin ölçülmə vaxtı, onu yadda saxladığımız və ya sizin ilk dəfə cavab verdiyiniz vaxt, həkiminizin dediyi aralıqla bağlı cavabınız və nəticənin sağlamlıq tətbiqindən gəldiyi barədə məlumat göndərilir. Texniki məlumatlar da göndərilir, məsələn, nəticənin son dəfə nə vaxt dəyişdirildiyi və onu hansı telefonun göndərdiyi. | The numbers are never sent to your account. The time the reading was taken, the time when we saved it or you first answered, your answer about the range your doctor told you, and the information that the reading came from a health app are sent to your account. Technical information is sent too, for example when the reading was last changed and which phone sent it. | 数値がアカウントに送られることは、決してありません。アカウントには、測定した日時、当社が保存した日時またはご自身が最初に回答した日時、医師から言われた範囲についての回答、健康管理アプリから取り込んだものだという情報が送られます。どのスマートフォンから送られたか、最後にいつ変更されたかなどの技術的な情報も送られます。 | The numbers are never sent to your account. The date and time the reading was taken, the date and time we saved it or you first answered, your answer about the range your doctor told you, and the information that it was brought in from a health app are sent to your account. Technical information, such as which smartphone it was sent from and when it was last changed, is sent too. |
| 25 | {HOSTING_COMPANY} şirkəti serverlərimizi bizim üçün idarə edir. Bu şirkət məlumatlarınızdan yalnız bunun üçün istifadə edə bilər. | The company {HOSTING_COMPANY} runs our servers for us. This company may use your data only for this. | {HOSTING_COMPANY}が、当社に代わって当社のサーバーを運用しています。あなたのデータをほかの目的に使うことは認められていません。 | {HOSTING_COMPANY} runs our servers on our behalf. Using your data for any other purpose is not permitted. |
| 26 | Serverlərimizin yerləşdiyi yer: {STORAGE_REGION}. | Where our servers are: {STORAGE_REGION}. | 当社のサーバーの所在地：{STORAGE_REGION} | Location of our servers: {STORAGE_REGION} |
| 27 | Yadda saxladıqlarımız siz onları silənə qədər qalır. Bunu necə edəcəyinizi aşağıda oxuya bilərsiniz. | What we save stays until you delete it. You can read below how to do this. | 保存した内容は、ご自身で削除するまで残ります。削除の方法は、下でご確認いただけます。 | What we saved stays until you delete it yourself. You can check below how to delete it. |

### 6.3 Who can see it, and what we never do

| # | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|
| 28 | Kim görə bilər | Who can see it | 見ることができる人 | People who can see it |
| 29 | {app} tətbiqində balınızı və ya sağlamlıq məlumatlarınızı başqaları ilə paylaşmaq mümkün deyil. Məlumatlarınızı ixrac etsəniz, faylı kimə verəcəyinizə özünüz qərar verirsiniz. | In the {app} app it isn't possible to share your score or health data with others. If you export your data, you decide yourself who you give the file to. | {app}の中で、スコアや健康データをほかの人と共有することはできません。データを書き出した場合、ファイルを誰に渡すかは、ご自身で決められます。 | You can't share your score or health data with other people inside {app}. If you export the data, you can decide yourself who to give the file to. |
| 30 | Sağlamlıq yoldaşlarınız yalnız Yaxınlar → Paylaşdıqlarım bölməsində açdıqlarınızı görür. Siz açana qədər orada hər şey söndürülmüş olur. Balınız və həftənin hədəfi üzrə irəliləyişiniz qismən Health Connect məlumatlarınız əsasında hesablanır. Sağlamlıq yoldaşlarınız addımlarınızı, yuxunuzu, çəkinizi və ya qan təzyiqinizi heç vaxt görmür. | Your buddies see only what you turned on in Family → What I share. Everything there is off until you turn it on. Your score and your progress on the week's focus are partly worked out from your Health Connect data. Your buddies never see your steps, sleep, weight or blood pressure. | 仲間に見えるのは、「家族」→「共有する内容」でオンにしたものだけです。ご自分でオンにするまで、すべてオフになっています。スコアと今週の目標の進み具合は、一部、ヘルスコネクトのデータをもとに計算されています。歩数、睡眠、体重、血圧が仲間に見えることは、決してありません。 | Buddies see only what you turned on under "Family" → "What I share". Everything is off until you turn it on yourself. The score and the progress of the week's focus are partly worked out from Health Connect data. Buddies can never see your steps, sleep, weight or blood pressure. |
| 31 | Serverlərimizə yalnız onları idarə edən şəxslər daxil ola bilər. | Only the people who run our servers can get into them. | 当社のサーバーにアクセスできるのは、サーバーを運用する担当者だけです。 | Only the staff who run the servers can access our servers. |
| 32 | Health Connect məlumatlarınızı süni intellekt xidmətlərinə, reklam verənlərə, şəxsi məlumatları alıb-satan şirkətlərə və ya analitika şirkətlərinə göndərmirik. Bu məlumatlar nasazlıq hesabatlarında heç vaxt olmur. | We don't send your Health Connect data to AI services, advertisers, companies that buy and sell personal data, or analytics companies. This data is never in crash reports. | ヘルスコネクトのデータを、AIサービス、広告主、個人データを売買する業者、分析会社に送ることはありません。不具合レポートにこのデータが含まれることは、決してありません。 | We don't send Health Connect data to AI services, advertisers, businesses that buy and sell personal data, or analytics companies. Crash reports never contain this data. |
| 33 | Heç vaxt etmədiklərimiz | What we never do | 決して行わないこと | What we never do |
| 34 | Sağlamlıq məlumatlarınızı heç vaxt satmırıq. | We never sell your health data. | 健康データを販売することは、決してありません。 | We never sell health data. |
| 35 | Sağlamlıq məlumatlarınızdan reklam və ya marketinq üçün heç vaxt istifadə etmirik. | We never use your health data for advertising or marketing. | 健康データを広告やマーケティングに使うことは、決してありません。 | We never use health data for advertising or marketing. |
| 36 | Sağlamlıq məlumatlarınızdan kredit, sığorta və ya iş barədə qərarlar üçün heç vaxt istifadə etmirik və onları bu məqsədlə heç vaxt heç kimə vermirik. | We never use your health data for decisions about loans, insurance or jobs, and we never give it to anyone for this purpose. | 健康データを、ローン、保険、仕事に関する判断に使うことは、決してありません。そのために誰かに渡すことも、決してありません。 | We never use health data for decisions about loans, insurance or work. We also never give it to anyone for that. |
| 37 | Qanun tələb etmədikcə, sağlamlıq məlumatlarınızı aydın razılığınız olmadan heç vaxt başqasına vermirik. | Unless the law requires it, we never give your health data to anyone else without your clear consent. | 法律で求められる場合を除き、はっきりとした許可をいただかずに、健康データをほかの誰かに渡すことは、決してありません。 | Except where the law requires it, we never give health data to anyone else without your clear permission. |

### 6.4 How to stop and delete

| # | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|
| 38 | Necə dayandırmaq və silmək olar | How to stop and delete | 停止と削除の方法 | How to stop and delete |
| 39 | İstənilən məlumat növünü istədiyiniz vaxt Health Connect tətbiqində söndürə bilərsiniz. | You can turn off any type of data whenever you want in the Health Connect app. | どのデータも、ヘルスコネクトでいつでもオフにできます。 | You can turn off any data at any time in Health Connect. |
| 40 | Onda {app} tətbiqi həmin məlumatları daha oxumur. Yadda saxlamadığımız məlumatlar, məsələn, addımlarınız artıq göstərilmir. Artıq yadda saxlanılanlar qalır, amma son günlərdəki ballarınız dəyişə bilər. | Then the {app} app no longer reads that data. Data we don't save, for example your steps, is no longer shown. What is already saved stays, but your scores from recent days may change. | オフにすると、{app}はそのデータを読み込まなくなります。歩数など、保存しないデータは表示されなくなります。すでに保存されているものは残りますが、最近のスコアは変わることがあります。 | When you turn it off, {app} stops reading that data. Data we don't save, such as steps, stops showing. Things already saved stay, but recent scores may change. |
| 41 | **Hər şeyi dayandırmaq:** {app} tətbiqində Profil → Məxfilik və məlumatlar bölməsini açın və “Balınız üçün sağlamlıq məlumatları” ayarını söndürün. Onda {app} tətbiqi Health Connect tətbiqindən oxumağı və sağlamlıq məlumatlarınızdan istifadəni dayandırır. Artıq yadda saxlanılanlar qalır, amma istifadə olunmur. Onu yenidən açmaq istəsəniz, əvvəlcə razılıq mətnini sizə göstəririk. | **Stop everything:** in the {app} app, open Profile → Privacy and data and turn off the setting "Health information for your score". Then the {app} app stops reading from the Health Connect app and stops using your health information. What is already saved stays, but isn't used. If you want to turn it on again, we show you the consent text first. | **すべて停止する**：{app}で、マイページ →「プライバシーとデータ」を開き、「スコアに使う健康情報」をオフにしてください。{app}は、ヘルスコネクトからの読み込みと、健康情報の利用を停止します。すでに保存されているものは残りますが、使われることはありません。もう一度オンにする場合は、先に同意文を表示します。 | **Stop everything**: in {app}, open My page → "Privacy and data" and turn off "Health information used for the score". {app} stops reading from Health Connect and stops using health information. Things already saved stay, but are not used. If you turn it on again, we show the consent text first. |
| 42 | Artıq hesabınızda olanlar siz onları silənə qədər orada qalır. | What is already in your account stays there until you delete it. | すでにアカウントにあるものは、ご自身で削除するまで、アカウントに残ります。 | What is already in the account stays in the account until you delete it yourself. |
| 43 | **Çəkini silmək:** Health Connect tətbiqində bir çəkini silsəniz və həmin günü hələ oxuya biliriksə, çəki məlumatlarınızı növbəti dəfə oxuyanda öz nüsxəmizi silirik. Çəkini {app} tətbiqində, Profil → Şəxsi məlumatlar bölməsində də silə bilərsiniz. | **Delete a weight:** if you delete a weight in the Health Connect app, and we can still read that day, we delete our copy the next time we read your weight data. You can also delete a weight in the {app} app, in Profile → Personal details. | **体重を削除する**：ヘルスコネクトで体重を削除した場合、その日のデータをまだ読み込めるときは、次に体重を読み込む際に、当社側のコピーも削除します。{app}のマイページ →「プロフィール」でも削除できます。 | **Delete a weight**: if you delete a weight in Health Connect, and that day's data can still be read, we also delete the copy on our side the next time we read weights. You can also delete it in {app}, under My page → "Profile". |
| 44 | **Qan təzyiqi nəticəsini silmək:** onu Health Connect tətbiqində silsəniz və həmin günü hələ oxuya biliriksə, qan təzyiqinizi növbəti dəfə oxuyanda öz nüsxəmizi və cavabınızı silirik. Onu {app} tətbiqində də silə bilərsiniz. | **Delete a blood pressure reading:** if you delete it in the Health Connect app, and we can still read that day, we delete our copy and your answer the next time we read your blood pressure. You can also delete it in the {app} app. | **血圧の測定値を削除する**：ヘルスコネクトで削除した場合、その日のデータをまだ読み込めるときは、次に血圧を読み込む際に、当社側のコピーと回答も削除します。{app}でも削除できます。 | **Delete a blood pressure reading**: if you delete it in Health Connect, and that day's data can still be read, we also delete the copy on our side and your answer the next time we read blood pressure. You can also delete it in {app}. |
| 56 | **Əvvəlcə nüsxəsini saxlayın:** {app} tətbiqində məlumatlarınızı silməzdən əvvəl onların nüsxəsini saxlaya bilərsiniz. Bunun üçün Profil → Məxfilik və məlumatlar → Məlumatlarınızı ixrac edin bölməsini açın. | **First keep a copy:** before you delete your data in the {app} app, you can save a copy of it. To do this, open Profile → Privacy and data → Export your data. | **先に控えを残す**：{app}でデータを削除する前に、控えを保存できます。マイページ →「プライバシーとデータ」→「データを書き出す」を開いてください。 | **Keep a copy first**: before you delete data in {app}, you can save a copy. Open My page → "Privacy and data" → "Export data". |
| 45 | **Sağlamlıq məlumatlarınızı silmək:** {app} tətbiqində Profil → Məxfilik və məlumatlar → Sağlamlıq məlumatlarınızı silin bölməsini açın. Tətbiq əvvəlcə nələrin silinəcəyini və nələrin qalacağını sizə göstərir. | **Delete your health information:** in the {app} app, open Profile → Privacy and data → Delete your health information. The app first shows you what will be deleted and what will stay. | **健康情報を削除する**：{app}で、マイページ →「プライバシーとデータ」→「健康情報を削除する」を開いてください。何が削除され、何が残るかが、先に表示されます。 | **Delete health information**: in {app}, open My page → "Privacy and data" → "Delete health information". What is deleted and what stays is shown first. |
| 46 | Sağlamlıq məlumatlarınız bu telefondan dərhal silinir. | Your health information is deleted from this phone straight away. | 健康情報は、このスマートフォンからすぐに削除されます。 | Health information is deleted from this smartphone straight away. |
| 47 | Sağlamlıq məlumatlarınız bu telefondan və serverlərimizdən dərhal, ehtiyat nüsxələrdən isə 30 gün ərzində silinir. | Your health information is deleted from this phone and our servers straight away, and from backup copies within 30 days. | 健康情報は、このスマートフォンと当社のサーバーからすぐに削除され、バックアップからも30日以内に削除されます。 | Health information is deleted from this smartphone and our servers straight away, and from backups within 30 days. |
| 47b | Sağlamlıq məlumatlarınızı serverlərimizdən dərhal silmək mümkün olmasa, məsələn, bu telefon internetə qoşulu deyilsə, siz {app} tətbiqini bu telefonda hər dəfə açanda tətbiq onları silməyə yenidən cəhd edir. Bu, məlumatlar silinənə qədər davam edir. Bunun üçün hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. | If it isn't possible to delete your health information from our servers straight away, for example if this phone isn't connected to the internet, the app tries again to delete it each time you open the {app} app on this phone. This continues until the information is deleted. For this, you must be signed in to your account and the phone must be connected to the internet. | このスマートフォンがインターネットにつながっていないなどの理由で、健康情報を当社のサーバーからすぐに削除できない場合は、削除されるまで、このスマートフォンで{app}を開くたびに、もう一度削除を試みます。そのためには、ログインしていて、インターネットにつながっている必要があります。 | If health information can't be deleted from our servers straight away, for example because this smartphone isn't connected to the internet, we try to delete it again each time you open {app} on this smartphone, until it is deleted. For this, you need to be signed in and connected to the internet. |
| 47c | Sağlamlıq məlumatlarınız serverlərimizdən silinəndən sonra digər telefonlarınızdan da silinir. Bu, {app} tətbiqini həmin telefonda növbəti dəfə açanda baş verir. Bunun üçün həmin telefonda hesabınıza daxil olmuş olmalısınız və tətbiq serverlərimizə qoşula bilməlidir. | After your health information is deleted from our servers, it is deleted from your other phones too. This happens the next time you open the {app} app on that phone. For this, you must be signed in to your account on that phone and the app must be able to connect to our servers. | 健康情報が当社のサーバーから削除されたあと、お使いのほかのスマートフォンで次に{app}を開くと、そのスマートフォンからも削除されます。そのためには、そのスマートフォンでログインしていて、{app}が当社のサーバーに接続できる必要があります。 | After health information is deleted from our servers, it is also deleted from your other smartphone when you next open {app} there. For this, you need to be signed in on that smartphone and {app} needs to be able to connect to our servers. |
| 48 | Nəyə razılıq verdiyinizin və nəyi söndürdüyünüzün qeydini saxlayırıq ki, seçimlərinizə əməl etdiyimizi göstərə bilək. Bu qeyddə sağlamlıq məlumatlarınız yoxdur. | We keep a record of what you consented to and what you turned off, so that we can show that we followed your choices. Your health data isn't in this record. | 同意したことと、オフにしたことの記録は、ご希望どおりに対応したことを示すために保管します。この記録に健康データは含まれません。 | We keep the record of what you agreed to and turned off, to show that we acted as you wished. This record contains no health data. |
| 49 | Sağlamlıq məlumatlarınızı siləndən sonra {app} tətbiqi sildiyiniz günləri geri qaytarmır. Sağlamlıq məlumatlarından istifadə hələ də açıqdırsa, tətbiq yalnız silmədən sonrakı vaxta aid məlumatlardan istifadə edir. {app} tətbiqi Health Connect tətbiqindən oxuyanda daha köhnə məlumatları da ala bilər, amma onları göstərmir, onlardan istifadə etmir və onları yadda saxlamır. Addım məlumatlarından gecə yarısından başlayan növbəti tam gündən etibarən yenidən istifadə olunur. Bunu istəmirsinizsə, əvvəlcə sağlamlıq məlumatlarından istifadəni söndürün. | After you delete your health information, the {app} app doesn't bring back the days you deleted. If the use of health information is still on, the app uses only data from the time after the deletion. When the {app} app reads from the Health Connect app, it can also get older data, but it doesn't show it, doesn't use it and doesn't save it. Step data is used again from the next full day, which starts at midnight. If you don't want this, first turn off the use of health information. | 健康情報を削除したあと、{app}が、削除した日のデータを元に戻すことはありません。健康情報の利用がオンのままの場合、使うのは、削除した時点よりあとのデータだけです。{app}がヘルスコネクトから読み込むときに、それより前のデータも受け取ることがありますが、表示も、利用も、保存もしません。歩数は、次の午前0時からの分を、再び使います。これを止めたい場合は、先に健康情報の利用をオフにしてください。 | After you delete health information, {app} doesn't bring back the data of the deleted days. If the use of health information is still on, only data from after the moment of deletion is used. When {app} reads from Health Connect, it may also receive data from before that, but it doesn't show, use or save it. Steps are used again from the next midnight. If you want to stop this, first turn off the use of health information. |
| 50 | Yalnız ən son boy ölçünüz istisnadır: o, sağlamlıq məlumatlarınızı silməzdən əvvəlki vaxta aid ola bilər. Onu yalnız siz qəbul etsəniz, yadda saxlayırıq. | Only your latest height is an exception: it can be from the time before you deleted your health information. We save it only if you accept it. | 例外は最新の身長だけで、健康情報を削除する前のデータの場合があります。保存するのは、ご自身が承認した場合だけです。 | The only exception is the latest height, which may be data from before you deleted your health information. We save it only if you approve it. |
| 51 | **Hər şeyi silmək:** {app} tətbiqində Profil → Məxfilik və məlumatlar → Hesabınızı silin bölməsini açın. {app} tətbiqinin bu telefonda saxladığı hər şey silinir. | **Delete everything:** in the {app} app, open Profile → Privacy and data → Delete your account. Everything the {app} app has saved on this phone is deleted. | **すべてを削除する**：{app}で、マイページ →「プライバシーとデータ」→「アカウントを削除する」を開いてください。{app}がこのスマートフォンに保存したデータは、すべて削除されます。 | **Delete everything**: in {app}, open My page → "Privacy and data" → "Delete account". All data {app} saved on this smartphone is deleted. |
| 52 | **Hesabınızı silmək:** {app} tətbiqində Profil → Məxfilik və məlumatlar → Hesabınızı silin bölməsini açın. Hər şey bu telefondan və serverlərimizdən dərhal, ehtiyat nüsxələrdən isə 30 gün ərzində silinir. | **Delete your account:** in the {app} app, open Profile → Privacy and data → Delete your account. Everything is deleted from this phone and our servers straight away, and from backup copies within 30 days. | **アカウントを削除する**：{app}で、マイページ →「プライバシーとデータ」→「アカウントを削除する」を開いてください。すべてのデータが、このスマートフォンと当社のサーバーからすぐに削除され、バックアップからも30日以内に削除されます。 | **Delete your account**: in {app}, open My page → "Privacy and data" → "Delete account". All data is deleted from this smartphone and our servers straight away, and from backups within 30 days. |
| 52b | Hesabın silinməsini başa çatdırmaq və sualları cavablandırmaq üçün silinmə barədə qeydi 30 gün saxlayırıq. Bu qeyddə hesabınızın identifikatoru (ID) və tarixlər, xəta kodları kimi texniki məlumatlar var. Sağlamlıq məlumatlarınız orada yoxdur. | To finish deleting the account and answer questions, we keep a note about the deletion for 30 days. This note has your account's identifier (ID) and technical information such as dates and error codes. Your health data isn't there. | アカウントの削除を完了し、お問い合わせにお答えするため、削除についての記録を30日間保管します。この記録に含まれるのは、アカウントのIDと、日付やエラーコードなどの技術的な情報です。健康データは含まれません。 | To finish deleting the account and answer questions, we keep a record about the deletion for 30 days. This record contains the account's ID and technical information such as dates and error codes. It contains no health data. |
| 53 | Tətbiqi telefonunuzdan silsəniz, onun telefonda saxladığı hər şey də silinir. | If you delete the app from your phone, everything it saved on the phone is deleted too. | スマートフォンからアプリを削除すると、アプリがスマートフォンに保存したデータも、すべて削除されます。 | If you delete the app from your smartphone, all data the app saved on the smartphone is deleted too. |
| 54 | Hesabınız isə qalır. Onu da silmək istəyirsinizsə, əvvəlcə bunu {app} tətbiqində edin. | But your account stays. If you want to delete it too, do this in the {app} app first. | アカウントは残ります。アカウントも削除する場合は、先に{app}の中で削除してください。 | The account stays. To delete the account too, delete it inside {app} first. |
| 55 | Bunların heç biri Health Connect tətbiqindəki məlumatları silmir. Həmin məlumatları Health Connect tətbiqinin özündə silə bilərsiniz. | None of these deletes the data in the Health Connect app. You can delete that data in the Health Connect app itself. | これらの操作で、ヘルスコネクトのデータが削除されることはありません。ヘルスコネクトのデータは、ヘルスコネクトで削除できます。 | These actions never delete the data in Health Connect. You can delete the data of Health Connect in Health Connect. |

### 6.5 Protection and contact

| # | AZ | Back-translation | JA | Back-translation |
|---|---|---|---|---|
| 57 | Məlumatlarınızı necə qoruyuruq | How we protect your data | データを守る方法 | How we protect the data |
| 58 | Telefonunuzda saxladıqlarımız şifrələnir. | What we save on your phone is encrypted. | スマートフォンに保存する内容は、暗号化されます。 | What we save on the smartphone is encrypted. |
| 59 | Hesabınızda saxladıqlarımız həm serverlərimizə göndərilərkən, həm də serverlərimizdə şifrələnir. | What we save in your account is encrypted both while it is sent to our servers and on our servers. | アカウントに保存する内容は、当社のサーバーに送る途中でも、サーバーの中でも、暗号化されます。 | What we save in the account is encrypted both on the way to our servers and inside the servers. |
| 60 | Serverlərimizi idarə edən şəxslər daxil olanda əlavə təhlükəsizlik yoxlamasından keçir. | The people who run our servers go through an extra security check when they sign in. | 当社のサーバーを運用する担当者は、ログインの際に、追加の安全確認を行います。 | The staff who run our servers do an extra security check when they sign in. |
| 61 | Əlaqə | Contact | お問い合わせ | Contact |
| 62 | Suallar və ya müraciətlər üçün: {PRIVACY_EMAIL} | For questions or requests: {PRIVACY_EMAIL} | ご質問・ご請求：{PRIVACY_EMAIL} | Questions and requests: {PRIVACY_EMAIL} |
| 63 | Məlumatlarınız üçün məsuliyyət daşıyır: {CONTROLLER_NAME}, {CONTROLLER_ADDRESS} | Responsible for your data: {CONTROLLER_NAME}, {CONTROLLER_ADDRESS} | データの取り扱いの責任者：{CONTROLLER_NAME}、{CONTROLLER_ADDRESS} | Responsible for handling the data: {CONTROLLER_NAME}, {CONTROLLER_ADDRESS} |
| 64 | Avropa İttifaqında və Böyük Britaniyada nümayəndəmiz: {EU_UK_REPRESENTATIVE} | Our representative in the European Union and the United Kingdom: {EU_UK_REPRESENTATIVE} | EUとイギリスにおける当社の代理人：{EU_UK_REPRESENTATIVE} | Our representative in the EU and the UK: {EU_UK_REPRESENTATIVE} |
| 65 | Məlumatların qorunması üzrə səlahiyyətli quruma da şikayət edə bilərsiniz. | You can also complain to the authority responsible for data protection. | データ保護を担当する公的機関に、苦情を申し立てることもできます。 | You can also make a complaint to the public authority in charge of data protection. |

### 6.6 Notes for Dr. Fatima and the builders

1. **Row 8, JA:** the part "called 'Exercise' in Health Connect" is left out. The Japanese label is already 「エクササイズ」, Health Connect's own word, as in Connected data. **AZ:** I don't know which word Health Connect shows in Azerbaijani; “Məşq” is my guess. **Verify both on a real phone.** If Health Connect isn't in Azerbaijani there, use the word it shows.
2. **Row 12, AZ:** a word-for-word translation could mean "we read from nothing but Health Connect". The text says "any of the other data in the Health Connect app".
3. **Rows 35, 36, 37, 47b and 47c** say "your health data" or "your health information" instead of "it", so that each line is clear by itself.
4. **Row 50, English:** it didn't say older than what. **Done:** new English, AZ and JA (6.7).
5. **Row 37, AZ:** "permission" is "razılıq" (consent), the app's word for agreeing.
6. **Lines that need the lines before them:** 14 (after 6 to 11), 17 (after 16), 24 (after 23), 40 (after 39), 42 (after 41), 50 (after 49), 54 (after 53). Their conditions make sure it is there. The other lines work alone.

### 6.7 Dr. Fatima's meaning check, 27 December 2026

**Approved for meaning, for team builds: 67 of the 69 rows, AZ and JA,** read against the English and the back-translations. The native review, the lawyers and the phone check of row 8 are still needed. Not legal or medical advice.

**Two rows change.** The words below are approved for meaning. Seima checks the language and puts them in; I look again only if she changes the meaning.

| Row | Language | Text | Why |
|---|---|---|---|
| 25, second sentence | AZ only | Bu şirkət məlumatlarınızdan yalnız bunun üçün istifadə edə bilər. (This company may use your data only for this.) | "məlumatlarınızdan başqa heç bir məqsədlə" can be read as "for no purpose other than your data". A limit must have one meaning. JA stays |
| 50 | AZ | Yalnız ən son boy ölçünüz istisnadır: o, sağlamlıq məlumatlarınızı silməzdən əvvəlki vaxta aid ola bilər. Onu yalnız siz qəbul etsəniz, yadda saxlayırıq. (Only your latest height is an exception: it can be from the time before you deleted your health information. We save it only if you accept it.) | New English |
| 50 | JA | 例外は最新の身長だけです。健康情報を削除する前のデータの場合があります。保存するのは、ご自身が承認した場合だけです。 (The only exception is the latest height. It may be data from before you deleted your health information. We save it only if you approve it.) | New English |

**Seima, 27 December 2026:** all three are in the tables. The two AZ texts are word for word as above. In row 50 JA I joined the first two sentences (「例外は最新の身長だけで、…」), because the second one had no subject. The meaning is the same.

**Row 2, AZ, changed after this check (Seima, 27 December 2026): approved for meaning by Dr. Fatima, 27 December 2026.** A title names the subject and makes no promise about where the data is; rows 19, 25 and 26 say what is on our servers. It must never be shortened to "only in the app". "Sağlamlıq məlumatlarınız {app} tətbiqində necə istifadə olunur" (How your health data is used in the {app} app) replaces "{app} tətbiqi sağlamlıq məlumatlarınızdan necə istifadə edir" (How the {app} app uses your health data). The longest word now has 14 letters instead of 17, so the title can grow to 150%. It still says what the page explains.

**Rows 9, 47b, 47c and 49, new on 28 December 2026: approved for meaning, AZ and JA, by Dr. Fatima, 28 December 2026,** for team builds. Row 9 speaks of a typing mistake, not of a wrong or unhealthy weight. Rows 47b and 47c keep every condition (signed in, a connection, the servers first), and 47b says that the app tries, not that it succeeds. Row 49 keeps "only" for using, and "doesn't show, use or save" for older data. The native review and the lawyers are still needed.

**Row 14, new on 28 December 2026: approved for meaning, AZ and JA, by Dr. Fatima, 28 December 2026,** for team builds. In both, "only" covers the whole list: AZ "yalnız bunlar üçün" stands before all of it, JA 「…のためだけです」 closes all of it. "Purposes" for "reasons" is right: rows 6 to 11 say what the data is for, and the promise gets no wider.

**Rows 23 and 24, new on 31 December 2026: approved for meaning, AZ and JA, by Dr. Fatima, 31 December 2026,** for team builds. Row 23 names all three ways to lose the numbers. In row 24, "only" covers the whole list, and "when we saved it or you first answered" is one item with one time, either the one or the other: AZ has one "vaxt" for both, JA joins the two with 「または」. **For row 24 this approval ended on 1 January 2027: its English changed.** The native review and the lawyers are still needed.

**Row 24, new again on 1 January 2027: approved for meaning, AZ and JA, by Dr. Fatima (clinical and compliance advisor), 1 January 2027,** for team builds. "Never" stands in its own sentence, about the numbers only. Neither language claims a complete list, and the technical details are examples (AZ "məsələn", JA 「などの」). The time we saved it or the first answer is still one time. The native review and the lawyers are still needed.

**Answers to 6.6**
- **1, row 8:** leaving out the part in Japanese is fine if the phone really shows 「エクササイズ」. If it shows another word, the part comes back. Not for outsiders before the check, in both languages.
- **2, row 12, AZ:** clear enough. It always stands after the list of what we read, so "other" can only mean the rest.
- **3, rows 35 to 37, 47b, 47c:** yes. Naming the data makes the promises clearer and no narrower: it is the same data as in row 34.
- **4, row 50:** yes, changed above and in the privacy section.
- **5, row 37, AZ:** yes. "Aydın razılıq" promises at least as much as "clear permission". The lawyer confirms the word. It never means the health agreement: that one doesn't allow giving data to others.

**"Never" and limits, checked one by one:** 12, 13, 14, 16, 17, 24, 30 to 32, 34 to 37, 40 to 42, 47 to 49, 52, 52b. Nothing is stronger or weaker than the English, apart from the unclear sentence in row 25.

**For the native reviewers, first:** AZ 7 ("yatdığınız": asleep, not "went to bed"?), 25, 36 ("iş barədə": is it clear that it means jobs?), 37, 50. JA 37, 47b, 50.
