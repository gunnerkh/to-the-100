# Step 2: the page "How Hale uses your health data" (2j), English

| | |
|---|---|
| Version | 0.1, 27 December 2026. **English signed by Dr. Fatima for team builds.** Not for anyone outside the team before section 5 is done. Not legal or medical advice |
| Translations | Seima: AZ and JA from this page, then Dr. Fatima checks the meaning, then the native review. The old rows 255 to 272 of [native review batch 2](native-review-batch-2.md) (section 7.4) are replaced by this page |
| The same text | [Privacy policy, Health Connect section](../compliance/privacy-policy-health-connect.md#3-the-policy-text-english-source), draft 0.6. It is this page put together, with "Hale" for `{app}`. **Change both in the same pull request** |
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
| 1 | `back` | Back to Health Connect | Always. Label of the back arrow |
| 2 | `title` | How {app} uses your health data | Always |
| 3 | `version` | Version {version}, {date} | Always. The same as in the policy file |
| 4 | `intro` | If you agree to our health agreement and allow it in Health Connect, {app} reads the data below. You choose each kind of data. | Always |
| 5 | `readHeading` | What we read and why | Always. Heading |
| 6 | `readSteps` | **Steps:** how many steps you take each day. For your "Activity" area. | Always |
| 7 | `readSleep` | **Sleep:** when you slept, with the sleep stages if they were recorded. We use this to work out how long you slept. For your "Sleep" area. | Always |
| 8 | `readWorkouts` | **Workouts** (called "Exercise" in Health Connect): the start, the end, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories. | Workouts |
| 9 | `readWeight` | **Weight:** your last weight of each day. For your "Body" area, and to choose suggestions that suit you. | Weight |
| 10 | `readHeight` | **Height:** your latest height, to fill in your profile. We save it only if you accept it. For your "Body" area. | Height |
| 11 | `readBloodPressure` | **Blood pressure:** your readings and when they were taken. For your "Health numbers" area. We ask you if a reading is in the target range your doctor gave you. Your score uses your answer, not the numbers. We don't check the numbers or warn you about them. | Blood pressure |
| 12 | `readNothingElse` | We don't read anything else from Health Connect. | Always |
| 13 | `readLimits` | We read at most the last 31 days, and only while you're using {app}. We only read. We never add or change anything in Health Connect. | Always |
| 14 | `purpose` | We use this data only to show it to you in {app}, and for your habits score, your weekly focus and your suggestions. The score is about habits. It's not a medical test. It doesn't diagnose anything or predict your health. If you have questions about your health, talk to your doctor. | Always |

### 2.2 Where it's kept, and how long

| # | Key | English | Condition |
|---|---|---|---|
| 15 | `keptHeading` | Where it's kept and how long | Always. Heading |
| 16 | `keptNotSaved` | We don't save your steps or your sleep from Health Connect. They stay in Health Connect, and {app} reads them there when you use it. | Always |
| 17 | `keptWorkouts` | We don't save your workouts from Health Connect either. | Workouts |
| 18 | `keptPhone` | **On this phone:** we save what we work out: your daily score, the result for each area, and the days that count for your weekly focus. If Health Connect has no sleep for a night, {app} can ask you for the times. We save the times you confirm. | Always |
| 19 | `keptAccount` | **In your account:** if you sign in and have agreed to the health agreement, we save the same things to your account on our servers. This lets you use {app} on another phone. | Account |
| 20 | `keptWeight` | **Weight:** we save your latest weight and its date. When you delete a weight, or a newer one replaces it, we remove the number. Its date stays until you delete your health information or your account. An older weight can stay for a short time next to a newer one, until your score for the past days is worked out. | Weight |
| 21 | `keptWeightAccount` | If you're signed in, your weight and its date are saved in your account too. | Weight and Account |
| 22 | `keptHeight` | **Height:** a height you accept becomes part of your profile. It stays there when you delete your health information. | Height |
| 23 | `keptBloodPressure` | **Blood pressure:** the numbers stay on the phone that read them. We keep the readings you've answered for. Of the others, we keep only the newest. If you lose that phone or delete the app, we can't bring the numbers back. | Blood pressure |
| 24 | `keptBloodPressureAccount` | Your account gets only the time of the reading, your answer about your target range and that it came from a health app. | Blood pressure and Account |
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
| 39 | `stopBody` | You can turn off any item here in Health Connect at any time. | Always. Signed earlier; AZ and JA exist ([Connected data, row 26](step2-connected-data-strings.md)) |
| 40 | `stopEffect` | {app} then stops reading it. Data we don't save, such as your steps, no longer shows. What's already saved stays, but your recent scores may change. | Always |
| 41 | `stopAll` | **Stop everything:** in {app}, go to Me → Privacy and data and turn off "Health information for your score". {app} then stops reading from Health Connect and stops using your health information. What's already saved stays, but isn't used. If you want to turn it on again, we show you the agreement first. | Always |
| 42 | `stopAllAccount` | What's already in your account stays there, until you delete it. | Account |
| 43 | `deleteWeight` | **Delete a weight:** if you delete a weight in Health Connect, we delete our copy the next time we read your weights, if we can still read that day. You can also delete it in {app}, under Me → Profile. | Weight |
| 44 | `deleteBloodPressure` | **Delete a blood pressure reading:** if you delete it in Health Connect, we delete our copy and your answer the next time we read your blood pressure, if we can still read that day. You can also delete it in {app}. | Blood pressure |
| 45 | `deleteHealth` | **Delete your health information:** in {app}, go to Me → Privacy and data → Delete my health information. The app first shows you what is deleted and what stays. | Always |
| 46 | `deleteHealthPhone` | It is deleted from this phone straight away. | Phone only |
| 47 | `deleteHealthAccount` | It is deleted from this phone and our servers straight away, and from backup copies within 30 days. If this phone is offline, our servers delete it the next time you open {app} here, signed in and with an internet connection. Your other phones delete it the next time you open {app} there, signed in and with an internet connection. | Account |
| 48 | `deleteRecord` | We keep a record of what you agreed to and turned off, to show that we followed your choices. Your health data isn't in it. | Always |
| 49 | `deleteAfter` | After you delete your health information, {app} doesn't bring back the days you deleted. If health information is still on, it reads only new data. Steps start again with the next full day, at midnight. To stop that, turn off health information first. | Always |
| 50 | `deleteAfterHeight` | Only your latest height can be older. We save it only if you accept it. | Height |
| 51 | `deleteAccountPhone` | **Delete everything:** in {app}, go to Me → Privacy and data → Delete my account. Everything {app} has saved on this phone is deleted. | Phone only |
| 52 | `deleteAccount` | **Delete your account:** in {app}, go to Me → Privacy and data → Delete my account. Everything is deleted from this phone and our servers straight away, and from backup copies within 30 days. For 30 days, we keep a note about the deletion, so that we can finish it and answer questions. It has your account's ID, the dates of each step, the number of tries, any error code, and whether an Apple sign-in had to be cancelled. | Account |
| 53 | `deleteApp` | If you delete the app from your phone, everything it saved on the phone is deleted too. | Always |
| 54 | `deleteAppAccount` | Your account stays. To delete it, do that in {app} first. | Account |
| 55 | `deleteHealthConnect` | None of this deletes anything in Health Connect. You can delete that data in Health Connect itself. | Always |
| 56 | `exportFirst` | To keep a copy, first go to Me → Privacy and data → Export my data. | Always |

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
| Rows 47 and 52 | The words are for team builds only until the deletion has been tested on the real server (G3) |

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
| The store description says that the app isn't a medical device and doesn't diagnose, treat, cure or prevent any medical condition, and reminds people to ask a health professional | Open: store text. Counsel confirms the "not a medical device" sentence first. Row 14 has the reminder |

## 5. What the lawyers must confirm before anyone outside the team

Each lawyer for their own market (EU and UK, US, Japan, Azerbaijan).

| Rows | Question |
|---|---|
| 14 | Do "not a medical test" and "doesn't diagnose or predict" fit the intended purpose and the local rules? |
| 19, 25, 26 | Name of the hosting company, the contract with it, the country, and sending data abroad |
| 20, 24 | May the date of a deleted weight, and the time and answer of a blood pressure reading, be kept like this? |
| 11 | Is "We don't check the numbers or warn you about them" right, together with the fixed safety lines? The physician answers too |
| 32, 34 to 37 | The "never" promises, above all "unless the law requires it" and "clear permission" |
| 40 to 42 | May saved data stay after someone turns health information off (EU question 28, Japan 23, Azerbaijan 17)? If not, 41 and 42 change |
| 47, 48, 49, 52 | Deleting, the 30 days for backup copies, the record of choices and the note about the deletion (L6, L8). Must row 47 mention the two exceptions for entries made on another phone? |
| 61 to 65 | Company, address, representative, and the name of the authority if one is needed |
| All | The Azerbaijani and Japanese versions |

**Signed:** Dr. Fatima, 27 December 2026, all 65 rows, for team builds, each under its condition. This is not legal or medical advice.
