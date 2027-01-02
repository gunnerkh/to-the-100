# Privacy policy: "Health Connect data" section (draft)

| | |
|---|---|
| Status | Draft 0.8, 1 Jan 2027 (started 31 Dec 2026; 0.7: 28 Dec 2026; 0.6, 0.5 and 0.4: 27 Dec 2026; 0.3 and 0.2: 1 Dec 2026; 0.1: 29 Nov 2026). **Not legal advice.** For the founder and counsel (EU/UK, Japan, Azerbaijan, US) to review before it is published. Placeholders in `{braces}` stay until the founder decides them |
| Copy for lawyers | [Attachment B](lawyer-attachment-b-health-connect-privacy-text.md), updated 1 January 2027. Send that one, not this page. It has the wording of draft 0.8, with questions B1 to B8. A lawyer with an older copy (draft 0.4) needs the new one |
| Changes in 0.8 | Two sentences about blood pressure from the health app (text list, rows 23 and 24; not switched on). (1) Signing out also deletes the numbers from the phone. (2) The account also gets when the reading was saved or first answered, and technical details; "only" is out, and "The numbers never go to your account" is in (1 Jan). Reasons: [rulings 6.1](rulings-2026-12-27.md#61-hiraos-storage-rule-accepted-27-dec-2026), notes of 31 Dec and 1 Jan. (3) The end of the weight line (row 20) says how long a weight with a wrong date, and the other one next to it, can stay, and that we save whether the date seemed to be wrong (RF-277, RF-279, RF-286; [rulings 5](rulings-2026-12-27.md#5-a-weight-from-the-health-app-that-counts-for-90-days), condition 2). (4) "Delete a weight" now says "usually", and what to do if our copy stays: after the phone's date was wrong twice, the app may not notice that a weight was deleted in Health Connect (RF-289; rulings 5, condition 4). (5) "Delete a blood pressure reading" now says "usually" too, and what to do if our copy stays (row 44; not switched on): only a phone that has the numbers can notice that a reading was deleted in Health Connect, so our copy can stay when another phone read it, or after the app was installed again or the person signed in again (RF-289; rulings 6.1). (6) A single weight or reading can be deleted in the app only while health information is on (rows 20, 43 and 44); "Delete my health information" also works while it is off (row 45). Rows 46 and 47 now start with "Your health information" |
| Changes in 0.7 | Three sentences about "Delete my health information" are now true as built (text list, rows 47b, 47c and 49). (1) The server part can also fail online, and is then tried again. (2) Other phones follow only after the servers have deleted. (3) After a deletion the app **uses** only newer data. It said "reads", but the app can also get older steps and sleep from Health Connect, and drops them (`healthImportFloor.ts`). Also: weight is used to check a typed weight for typing mistakes (row 9), so "We use this data only…" now says "only for the reasons above" (row 14). A new use must be named in the list first |
| Changes in 0.6 | (1) Section 3 is rewritten in plainer words, line by line the same as the [page that Health Connect opens](../localisation/step2-health-connect-page-strings.md). Each part shows only in builds where it is true. (2) The name is Hale. (3) The promise that past scores stay is gone: recent scores may change. (4) Blood pressure follows the [storage rule of 27 Dec](rulings-2026-12-27.md): the numbers stay on the phone that read them; the account gets the time, the answer and the source. (5) A saved weight, and how to delete a weight or a blood pressure reading, are in. (6) VO2 max and mindfulness are out: "Coming soon" (decision 71). (7) Sharing is out until F10, and steps can't be shared. (8) "Two-step sign-in" shows only when it is on for everyone; "access logs" is out until Hirao confirms them |
| Changes in 0.5 | (1) "Stop reading one item": no switch in our app in Version 1. (2) Workouts, weight and height (2a) written out: planned, not read today. (3) "The last 30 days" is now "at most the last 31 days", as in attachment B. (4) "On your phone" and "On our servers" no longer say that daily totals such as steps are saved: they aren't (Hirao, 27 Dec). Attachment B itself doesn't change now: it marks daily totals as "planned". The lawyers hear of (1), (2) and (4) in the [later addition](lawyer-later-addition-draft-2026-12-27.md). Reasons: [rulings of 27 Dec](rulings-2026-12-27.md) |
| Changes in 0.4 | RF-210 part S: the sleep times the user confirms in the check-in are saved to the account. These times are the user's own answers: the app asks only when Health Connect has no sleep for that night, and suggests fixed times |
| Changes in 0.3 | "On your phone" corrected: the app keeps no raw Health samples (Hirao, F15 plan 4). Server erase and `delete-account` built (#113), still **pending a real-server test**; the account line discloses the 30-day deletion record. [F15 checklist 9.4](f15-consent-checklist.md#94-privacy-policy-and-compliance-34) |
| Changes in 0.2 | Founder decisions 51, 53 and 55 (1 Dec 2026): turning health information off keeps what is saved, unused; "Delete my health information" (F15) is the separate way to delete it; deleted days are never copied back; turning health back on always shows the agreement again. Build rules: [F15 consent checklist](f15-consent-checklist.md) |
| Author | Dr. Fatima (clinical and compliance). Translations: Seima, then native review (glossary step 4) |
| Why this exists | The Health Connect guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console" ([Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started)). The Play policy says the privacy policy must say what health data is accessed, how it is "used, stored, and potentially shared (including with any third parties)", retention and deletion, and security ([Health apps policy FAQ](https://support.google.com/googleplay/android-developer/answer/12991134)). Review notes: [crisis and paywall review 4 and 6](crisis-and-paywall-review.md#4-health-connect-rationale-screen-permissions-33) |
| Used by | The published privacy policy (web), the policy bundled in the app, and the Health Connect rationale screen ([permissions 3.3](../design/permissions.md#33-health-connect-rationale-screen-how-hale-uses-your-health-data)), which shows this section first, word for word |
| Related | [compliance 3 and 4](compliance.md), [architecture `health_daily`](../architecture/architecture.md), [Family "What I share"](../design/other-screens.md), `packages/platform-health`, `apps/mobile/app.config.ts` |

## 1. Rules for this text

1. **One text, three places.** The section below is copied word for word into the web policy, the bundled policy and the rationale screen. Any change goes through a PR that updates all three, the [text list](../localisation/step2-health-connect-page-strings.md) and the policy version number.
2. **It must match the manifest.** It names only the Health Connect permissions the build actually requests. A new permission brings its lines in the same PR (with Dr. Fatima's review). Malik's manifest check (review HC7) also compares the manifest with the table in section 2.
3. **It must match the Play Console:** the Data safety form and the Health apps declaration use the same data types and purposes.
4. **It must match the build.** Every statement about stopping, keeping and deleting must be true of the build that shows it (the phone-only beta has no server copy; see the marks in section 3). A promise about deletion that the build doesn't keep is a deceptive practice risk (FTC Act s. 5) and breaks GDPR Art. 5(1)(a) transparency.
5. Plain words, no health judgements, no disease names (compliance 2.2, 2.3).

## 2. Permissions we request (for Hirao, Sulaman, Gunduz and the Play declaration)

Target list for v1. All are **read** permissions.

| Health Connect permission | Record type | Area | Kept | In the build today? |
|---|---|---|---|---|
| `android.permission.health.READ_STEPS` | `StepsRecord` | Activity | Not saved. The server table for daily totals (`health_daily`) isn't filled | **Yes** (`app.config.ts`) |
| `android.permission.health.READ_SLEEP` | `SleepSessionRecord` | Sleep | Not saved. The sleep times the user confirms in the check-in are saved, on the phone and in the account, but they are the user's own answer, not read with this permission | **Yes** |
| `android.permission.health.READ_EXERCISE` | `ExerciseSessionRecord` | Activity, Fitness and strength | Not saved | Not yet (2a) |
| `android.permission.health.READ_WEIGHT` | `WeightRecord` | Body | Latest weight and its date, on the phone and in the account (2i) | Not yet (2a, 2i) |
| `android.permission.health.READ_HEIGHT` | `HeightRecord` | Body | Only a height the user accepts, in the profile | Not yet (2a) |
| `android.permission.health.READ_BLOOD_PRESSURE` | `BloodPressureRecord` | Health numbers | Numbers only on the phone that read them. Account: when it was taken, when it was saved or first answered, the user's answer, the source, and technical details (record ID, random device ID, time of the last change, deleted or not, kind and unit). Never the numbers ([rulings, section 6](rulings-2026-12-27.md)) | Not yet (2b) |

**Not in Version 1** ("Coming soon", decision 71): `READ_VO2_MAX` and `READ_MINDFULNESS`. They get a review and their own lines first.

**Never requested** (each must be absent from the merged manifest; CI check by Malik):
- **Any `WRITE_*` permission.** We don't write to Health Connect.
- **Calorie and nutrition permissions:** `READ_ACTIVE_CALORIES_BURNED`, `READ_TOTAL_CALORIES_BURNED`, `READ_BASAL_METABOLIC_RATE`, `READ_NUTRITION` (compliance 6.3: no calorie counts anywhere).
- `READ_HEALTH_DATA_IN_BACKGROUND` and `READ_HEALTH_DATA_HISTORY` (no background reads, no history beyond 30 days in v1; team decision 2, 28 Nov).
- Types we don't score: heart rate, heart rate variability, resting heart rate, blood glucose, body fat, oxygen saturation, body temperature, menstruation and other cycle data, hydration, wheelchair pushes. Data minimisation: if a feature needs one later, it gets a review first.

Not in Health Connect, so asked in the app instead: birth year, sex and wheelchair use (checked in [Google's list of data types](https://developer.android.com/health-and-fitness/guides/health-connect/plan/data-types), 27 Dec 2026). Apple Health has them; Android users enter them on onboarding screen 4. Alcohol and State of Mind are iOS-only items in onboarding 3 and are not on this list.

## 3. The policy text (English source)

**Marks in `code style` are never published.** They say in which builds a sentence or a bullet shows; without a mark it is in every build. The mark covers the text up to the next mark or the end of the bullet. `[all]` ends a mark. `[phone only]`: no backend. `[account]`: with a backend. `[workouts]`, `[weight]`, `[height]`, `[blood pressure]`: the build asks for that permission. `[sharing]`: F10. `[known]`: left out until the placeholder has its value.

> **How Hale uses your health data**
>
> *Version {POLICY_VERSION}, {DATE}*
>
> If you agree to our health agreement and allow it in Health Connect, Hale reads the data below. You choose each kind of data.
>
> **What we read and why**
>
> - **Steps:** how many steps you take each day. For your "Activity" area.
> - **Sleep:** when you slept, with the sleep stages if they were recorded. We use this to work out how long you slept. For your "Sleep" area.
> - `[workouts]` **Workouts** (called "Exercise" in Health Connect): the start, the end, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories.
> - `[weight]` **Weight:** your last weight of each day. For your "Body" area, to choose suggestions that suit you, and to check a weight you type for typing mistakes.
> - `[height]` **Height:** your latest height, to fill in your profile. We save it only if you accept it. For your "Body" area.
> - `[blood pressure]` **Blood pressure:** your readings and when they were taken. For your "Health numbers" area. We ask you if a reading is in the target range your doctor gave you. Your score uses your answer, not the numbers. We don't check the numbers or warn you about them.
>
> We don't read anything else from Health Connect.
>
> We read at most the last 31 days, and only while you're using Hale. We only read. We never add or change anything in Health Connect.
>
> We use this data only for the reasons above, to show it to you in Hale, and for your habits score, your weekly focus and your suggestions.
>
> The score is about habits. It's not a medical test. It doesn't diagnose anything or predict your health. If you have questions about your health, talk to your doctor.
>
> **Where it's kept and how long**
>
> - We don't save your steps or your sleep from Health Connect. They stay in Health Connect, and Hale reads them there when you use it. `[workouts]` We don't save your workouts from Health Connect either.
> - **On this phone:** we save what we work out: your daily score, the result for each area, and the days that count for your weekly focus. If Health Connect has no sleep for a night, Hale can ask you for the times. We save the times you confirm.
> - `[account]` **In your account:** if you sign in and have agreed to the health agreement, we save the same things to your account on our servers. This lets you use Hale on another phone.
> - `[weight]` **Weight:** we save your latest weight and its date. When you delete a weight, or a newer one replaces it, we remove the number. Its date stays until you delete your health information or your account. With the date, we also save whether it seemed to be wrong. An older weight can stay for a short time next to a newer one, usually until you open Hale on a later day. If the date on your phone was wrong, a weight may be saved with a date in the future. It can stay next to your other weight until that date, and then for up to 90 days more. After that, or as soon as you have a later weight with a date that seems right, we keep only the newest one. You can delete either weight while health information is on. `[weight and account]` If you're signed in, your weight and its date are saved in your account too.
> - `[height]` **Height:** a height you accept becomes part of your profile. It stays there when you delete your health information.
> - `[blood pressure]` **Blood pressure:** the numbers stay on the phone that read them. We keep the readings you've answered for. Of the others, we keep only the newest. If you lose that phone, delete the app or sign out, we can't bring the numbers back. `[blood pressure and account]` The numbers never go to your account. It gets when the reading was taken, when we saved it or you first answered, your answer about your target range, that it came from a health app, and technical details, such as which phone sent it and when it was last changed.
> - `[account, known]` {HOSTING_COMPANY} runs our servers for us. It may not use your data for anything else. `[account, known]` Our servers are in {STORAGE_REGION}.
> - What we save stays until you delete it. You can read how below.
>
> **Who can see it**
>
> - `[until sharing]` You can't share your score or health data with other people inside Hale. If you export your data, you decide who gets the file.
> - `[sharing]` Your buddies see only what you turn on under Family → What I share. Everything there is off until you turn it on. Your score and your focus progress are partly worked out from your Health Connect data. Buddies never see your steps, sleep, weight or blood pressure.
> - `[account]` Only the people who run our servers can get into them.
> - We don't send your Health Connect data to AI services, advertisers, data brokers or analytics companies. Crash reports never contain it.
>
> **What we never do**
>
> - We never sell your health data.
> - We never use it for advertising or marketing.
> - We never use it for decisions about loans, insurance or jobs, and we never give it to anyone for that.
> - We never give it to anyone else without your clear permission, unless the law requires it.
>
> **How to stop and delete**
>
> - You can turn off any item in Health Connect at any time. Hale then stops reading it. Data we don't save, such as your steps, no longer shows. What's already saved stays, but your recent scores may change.
> - **Stop everything:** in Hale, go to Me → Privacy and data and turn off "Health information for your score". Hale then stops reading from Health Connect and stops using your health information. What's already saved stays, but isn't used. If you want to turn it on again, we show you the agreement first. `[account]` What's already in your account stays there, until you delete it.
> - `[weight]` **Delete a weight:** if you delete a weight in Health Connect, we usually delete our copy the next time we read your weights, if we can still read that day. If it stays, you can delete it in Hale, under Me → Profile. Health information must be on for that.
> - `[blood pressure]` **Delete a blood pressure reading:** if you delete it in Health Connect, we usually delete our copy and your answer the next time we read your blood pressure, if we can still read that day. If our copy stays, for example because another phone read it, you can delete it in Hale. Health information must be on for that.
> - **Keep a copy first:** before you delete your data in Hale, you can save a copy. Go to Me → Privacy and data → Export my data.
> - **Delete your health information:** in Hale, go to Me → Privacy and data → Delete my health information. The app first shows you what is deleted and what stays. This also works while health information is off. `[phone only]` Your health information is deleted from this phone straight away. `[account]` Your health information is deleted from this phone and our servers straight away, and from backup copies within 30 days. If our servers can't delete it straight away, for example because this phone is offline, Hale tries again each time you open it here, signed in and with an internet connection, until it's deleted. Once it's deleted from our servers, your other phones delete it too, the next time you open Hale there, signed in, and it can reach our servers. `[all]` We keep a record of what you agreed to and turned off, to show that we followed your choices. Your health data isn't in it.
> - After you delete your health information, Hale doesn't bring back the days you deleted. If health information is still on, it uses only data from after you deleted. When Hale reads from Health Connect, it can also get older data, but it doesn't show, use or save it. Steps start again with the next full day, at midnight. To stop that, turn off health information first. `[height]` Your latest height is the one exception: it can be from before you deleted your health information. We save it only if you accept it.
> - `[phone only]` **Delete everything:** in Hale, go to Me → Privacy and data → Delete my account. Everything Hale has saved on this phone is deleted.
> - `[account]` **Delete your account:** in Hale, go to Me → Privacy and data → Delete my account. Everything is deleted from this phone and our servers straight away, and from backup copies within 30 days. For 30 days, we keep a note about the deletion, so that we can finish it and answer questions. It has your account's ID and technical details, such as dates and error codes. Your health data isn't in it.
> - If you delete the app from your phone, everything it saved on the phone is deleted too. `[account]` Your account stays. To delete it, do that in Hale first.
> - None of this deletes anything in Health Connect. You can delete that data in Health Connect itself.
>
> **How we protect it**
>
> What we save on your phone is encrypted. `[account]` What we save in your account is encrypted on the way to our servers and on our servers. `[account, when switched on]` The people who run our servers sign in with an extra security step.
>
> `[known]` **Contact**
>
> `[known]` Questions or requests: {PRIVACY_EMAIL}
>
> `[known]` Responsible for your data: {CONTROLLER_NAME}, {CONTROLLER_ADDRESS}
>
> `[known, if needed]` Our representative in the EU and the UK: {EU_UK_REPRESENTATIVE}
>
> `[known]` You can also complain to your data protection authority.

### 3.1 Placeholders and lines waiting on someone

| Placeholder or line | Waiting on | Until then |
|---|---|---|
| Lines marked `[workouts]`, `[weight]`, `[height]`, `[blood pressure]` | The PR that asks for that permission. It decides what is saved; if that differs from these lines, they change first. The weight lines describe a saved weight (2i). Conditions: [text list, section 3](../localisation/step2-health-connect-page-strings.md#3-what-each-pull-request-must-be-true-about) | **Planned, not read today.** Left out |
| "Your recent scores may change" | True today and after the score history fix. Never promise that past scores stay | Keep |
| `{HOSTING_COMPANY}` | Founder: the company and the signed contract with it | Line left out. Needed before a build with accounts goes to anyone outside the team |
| `{STORAGE_REGION}` | Founder's hosting decision after the Azerbaijani lawyer's advice (decision 30; R5). Example: "the European Union" | Line left out; never name a region we haven't chosen |
| `{CONTROLLER_NAME}`, `{CONTROLLER_ADDRESS}`, `{PRIVACY_EMAIL}` | Founder: legal entity (compliance checklist 1) and email address | Lines left out in team builds; the policy can't be published without them |
| `{EU_UK_REPRESENTATIVE}` | Counsel (GDPR Art. 27, UK GDPR) | Line left out if not needed |
| Blood pressure: numbers only on the phone | Answered 27 Dec 2026 (HC4): [rulings, section 6](rulings-2026-12-27.md). The server must refuse the numbers | Comes with 2b |
| "Only the people who run our servers can get into them" | Hirao confirms backend access controls (review HC9). Google allows people to look at someone's data only with consent, for security or if the law requires it: this must be a rule for the team before outsiders | Keep |
| "The people who run our servers sign in with an extra security step" | Hirao: on for everyone. "Access logs" can come back when he confirms them | Left out |
| "We don't send your Health Connect data to AI services" and "Crash reports never contain it" | Gunduz confirms that no Health Connect value is ever in an AI request (compliance 5) or a crash report | Must be true before publishing |
| "What's already in your account stays there, until you delete it" | Counsel: EU Q28, Japan Q23, Azerbaijan Q17 (must server copies be erased after a withdrawal without a request?) | True today. If counsel says erase: "What's already on our servers is deleted within {N} days.", and the health-off dialog changes the same way (compliance 3.3, ruling item 8) |
| Delete my health information, `[account]` | **Built, pending a real-server test** (#113: `erase_my_health_data`). Before anyone outside the team sees it (checklist G3): the pgTAP and integration tests pass **on a real hosted project**, not only locally; backups on the hosting plan are confirmed to expire within 30 days; the restore runbook (replay erasures after `erased_at`) is tried once; Malik's R1-R4 and E4 tests pass. Counsel decides in L6 if the text must also mention the two exceptions for entries made on another phone | Team builds only |
| "Doesn't bring back the days you deleted" | Decision 53; `healthImportSince` as in the [F15 checklist](f15-consent-checklist.md) R1-R6, including new phones and sign-in again. Each new kind of data must follow it too | Not published until R1-R6 pass Malik's tests |
| Delete your account, `[account]` | **Built, pending a real-server test** (#113: `delete-account`; `private.account_deletions` is removed 30 days after the sign-in record is gone). Same conditions as above, plus [checklist A14](f15-consent-checklist.md#31-what-it-must-remove-and-when). L8 proposes one more line about the deletion receipt. Never promise a time the build doesn't meet (FTC Act s. 5, GDPR Art. 5(1)(a)) | Team builds only |
| "We don't save your steps or your sleep" | Checked 27 Dec 2026 (Hirao). If a later build saves them (`health_daily`), this text changes first. A `platform-storage` test keeps raw samples out | Keep |
| "We keep a record of what you agreed to and turned off" | Counsel confirms consent records may be kept after a health delete (EU Q28, Japan Q23, Azerbaijan Q17(b)) | Keep: it matches the approved `kept.choices` copy and claims no legal duty |
| The sharing line | Matches "What I share" in [Family](../design/family.md). Steps can't be shared before its part 2; if that list changes, this line changes first | Comes with F10 |
| "Unless the law requires it" | Counsel: confirm wording per market | Keep |

### 3.2 Translations

AZ and JA versions are written by Seima from the [text list](../localisation/step2-health-connect-page-strings.md), checked by Dr. Fatima, then by the native reviewers and counsel in each market (Japan: APPI wording for the purposes of use; Azerbaijan: language requirement, lawyer question 15). Area names are in quotes and must match the glossary. Row and screen names must match the in-app keys word for word. All three versions carry the same version number. **Seima (0.6):** the whole text is new. **(0.7):** rows 9, 14, 47b, 47c and 49 again.

## 4. How it appears in the app (summary; the screen spec is permissions 3.3)

1. The rationale screen shows this section first, word for word. **First version, for team builds:** only this section.
2. Under it, before any store release and before anyone outside the team: the **full privacy policy text, bundled in the app** at the same version, so the screen works offline and before sign-in.
3. A link to the web version, which must carry the same version number.
4. Release check: bundled version = published version = the version in the Play Console listing **(verify against current Play review practice)**.
