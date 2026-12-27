# Privacy policy: "Health Connect data" section (draft)

| | |
|---|---|
| Status | Draft 0.5, 27 Dec 2026 (0.4: earlier the same day; 0.3 and 0.2: 1 Dec 2026; 0.1: 29 Nov 2026). **Not legal advice.** For the founder and counsel (EU/UK, Japan, Azerbaijan, US) to review before it is published. Placeholders in `{braces}` stay until the founder decides them |
| Copy for lawyers | [Attachment B](lawyer-attachment-b-health-connect-privacy-text.md), updated 27 December 2026. Send that one, not this page |
| Changes in 0.5 | (1) "Stop reading one item": no switch in our app in Version 1; new placeholder `{CONNECTED_DATA_LINE}` (3.1). (2) Workouts, weight and height (2a) written out and marked `[2a]`: planned, not read today. (3) "The last 30 days" is now "at most the last 31 days", as in attachment B. (4) "On your phone" and "On our servers" no longer say that daily totals such as steps are saved: they aren't (Hirao, 27 Dec). They now name what is saved; new placeholder `{SERVER_HEALTH_ITEMS}`. Attachment B itself doesn't change now: it marks daily totals as "planned". The lawyers hear of (1), (2) and (4) in the [later addition](lawyer-later-addition-draft-2026-12-27.md). Reasons: [rulings of 27 Dec](rulings-2026-12-27.md) |
| Changes in 0.4 | RF-210 part S: the sleep times the user confirms in the check-in are saved to the account. "On our servers", how long we keep them, and the delete bullet now name them; table in section 2 and row in 3.1 updated. These times are the user's own answers: the app asks only when Health Connect has no sleep for that night, and suggests fixed times |
| Changes in 0.3 | "On your phone" corrected: the app keeps no raw Health samples, only one value per day and the sleep times the user confirms (Hirao, F15 plan 4). Server erase and `delete-account` built (#113): `{DELETE_HEALTH_SERVER_SCOPE}` and the account line updated, still **pending a real-server test**; the account line now discloses the 30-day deletion record. [F15 checklist 9.4](f15-consent-checklist.md#94-privacy-policy-and-compliance-34) |
| Changes in 0.2 | Founder decisions 51, 53 and 55 (1 Dec 2026): turning health information off keeps what is saved, unused; "Delete my health information" (F15) is the separate way to delete it; deleted days are never copied back; turning health back on always shows the agreement again. "Where it's kept" and "How to stop and delete" rewritten; `{DELETE_IMPORTED_PATH}` resolved; new placeholders `{SERVER_COPIES_ON_HEALTH_OFF}` and `{DELETE_HEALTH_SERVER_SCOPE}`. Build rules: [F15 consent checklist](f15-consent-checklist.md) |
| Author | Dr. Fatima (clinical and compliance). Translations: Seima, then native review (glossary step 4) |
| Why this exists | The Health Connect guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console" ([Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started)). The Play policy says the privacy policy must say what health data is accessed, how it is "used, stored, and potentially shared (including with any third parties)", retention and deletion, and security ([Health apps policy FAQ](https://support.google.com/googleplay/android-developer/answer/12991134)). Review notes: [crisis and paywall review 4 and 6](crisis-and-paywall-review.md#4-health-connect-rationale-screen-permissions-33) |
| Used by | The published privacy policy (web), the policy bundled in the app, and the Health Connect rationale screen ([permissions 3.3](../design/permissions.md#33-health-connect-rationale-screen-how-to-the-100-uses-your-health-data)), which shows this section first, word for word |
| Related | [compliance 3 and 4](compliance.md), [architecture `health_daily`](../architecture/architecture.md), [Family "What I share"](../design/other-screens.md), `packages/platform-health`, `apps/mobile/app.config.ts` |

## 1. Rules for this text

1. **One text, three places.** The section below is copied word for word into the web policy, the bundled policy and the rationale screen. Any change goes through a PR that updates all three and the policy version number.
2. **It must match the manifest.** Section A lists only the Health Connect permissions the release build actually requests. Before each release, delete the rows for permissions that are not in the merged manifest, and add rows (with Dr. Fatima's review) for new ones. Malik's manifest check (review HC7) also compares the manifest with this table.
3. **It must match the Play Console:** the Data safety form and the Health apps declaration use the same data types and purposes.
4. **It must match the build.** Every statement about stopping, keeping and deleting must be true of the build that shows it (the phone-only beta has no server copy; see the placeholders in 3.1). A promise about deletion that the build doesn't keep is a deceptive practice risk (FTC Act s. 5) and breaks GDPR Art. 5(1)(a) transparency.
5. Plain words, no health judgements, no disease names (compliance 2.2, 2.3). "We never say whether a reading is high or low" is the one approved use of those words (batch 2 row 261, approved by Dr. Fatima: it denies a judgement rather than making one).

## 2. Permissions we request (for Hirao, Sulaman, Gunduz and the Play declaration)

Target list for v1, taken from onboarding screen 3 and narrowed to types that exist in Health Connect. All are **read** permissions.

| Health Connect permission | Record type | Area | Kept on the server | In the build today? |
|---|---|---|---|---|
| `android.permission.health.READ_STEPS` | `StepsRecord` | Activity | **Planned:** daily step total (`health_daily`, not filled today) | **Yes** (`app.config.ts`) |
| `android.permission.health.READ_SLEEP` | `SleepSessionRecord` | Sleep | **Planned:** sleep start and end per night (`health_daily`, not built). The sleep times the user confirms in the check-in are also on the server, but they are the user's own answer, not read with this permission | **Yes** |
| `android.permission.health.READ_EXERCISE` | `ExerciseSessionRecord` | Activity, Fitness and strength | Active minutes per day, worked out from exercise sessions | Not yet |
| `android.permission.health.READ_WEIGHT` | `WeightRecord` | Body | Latest weight | Not yet |
| `android.permission.health.READ_HEIGHT` | `HeightRecord` | Body | Height | Not yet |
| `android.permission.health.READ_BLOOD_PRESSURE` | `BloodPressureRecord` | Health numbers | **Only the date of the latest reading** (review HC4; Gunduz and Hirao to confirm) | Not yet |
| `android.permission.health.READ_VO2_MAX` | `Vo2MaxRecord` | Fitness and strength | Latest VO2 max | Not yet |
| `android.permission.health.READ_MINDFULNESS` | `MindfulnessSessionRecord` | Mood | Mindful minutes per day | Not yet. Only where the phone supports it (`FEATURE_MINDFULNESS_SESSION`, Health Connect 1.1 or later) **(verify)** ([Track mindfulness](https://developer.android.com/health-and-fitness/guides/health-connect/develop/mindfulness)) |

**Never requested** (each must be absent from the merged manifest; CI check by Malik):
- **Any `WRITE_*` permission.** We don't write to Health Connect.
- **Calorie and nutrition permissions:** `READ_ACTIVE_CALORIES_BURNED`, `READ_TOTAL_CALORIES_BURNED`, `READ_BASAL_METABOLIC_RATE`, `READ_NUTRITION` (compliance 6.3: no calorie counts anywhere).
- `READ_HEALTH_DATA_IN_BACKGROUND` and `READ_HEALTH_DATA_HISTORY` (no background reads, no history beyond 30 days in v1; team decision 2, 28 Nov).
- Types we don't score: heart rate, heart rate variability, resting heart rate, blood glucose, body fat, oxygen saturation, body temperature, menstruation and other cycle data, hydration. Data minimisation: if a feature needs one later, it gets a review first.

Not in Health Connect, so asked in the app instead: birth year, sex and wheelchair use (Apple Health has them; Android users enter them on onboarding screen 4). Alcohol and State of Mind are iOS-only items in onboarding 3 and are not on this list.

## 3. The policy text (English source)

> **Health Connect data**
>
> *Version {POLICY_VERSION}, {DATE}. This section is part of the To-the-100 privacy policy. The full policy follows below.*
>
> **What we read and why**
>
> If you allow it, To-the-100 reads these items from Health Connect. You choose each one, and you can turn any of them off at any time.
>
> - **Steps:** for your "Activity" area.
> - `[2a]` **Exercise sessions:** for your "Activity" and "Fitness and strength" areas. We use the start, the end, the length, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise from them. We don't use or keep titles, notes, routes, distance or calories.
> - **Sleep:** for your "Sleep" area.
> - `[2a]` **Weight and height:** for your "Body" area. We use the last weight of each day, and your latest height to fill in your profile. Your height is saved only if you accept it.
> - **Blood pressure:** to show that you've measured it recently. We only use the date of your latest reading. We never say whether a reading is high or low.
> - **VO2 max:** for your "Fitness and strength" area, if your phone or watch records it.
> - **Mindfulness sessions:** for your "Mood" area, if your phone records them.
>
> We read at most the last 31 days, and only while you're using the app. We only read: we never write or change anything in Health Connect.
>
> We use this data only to build your habits score and your suggestions. The score is a habits score, not a medical test. It doesn't diagnose anything or predict your health.
>
> **Where it's kept and how long**
>
> - **On your phone:** we don't copy the individual records; they stay in Health Connect. The app reads your steps and sleep `[2a]` and exercise sessions when you use it, and doesn't save them. It saves what it works out from them: your daily score, the result for each area, and the days that count for your weekly focus. It also saves the sleep times you confirm in your check-in `[2a]` and your latest weight with its date. All of this is in an encrypted database. These are deleted when you delete your health information, your account or the app. `[2a]` A height you accept becomes part of your profile: it stays when you delete your health information, and is deleted with your account.
> - **On our servers:** if you sign in and have agreed to the health agreement, we save to your account the sleep times you confirm in your check-in, your daily score, the result for each area, and the days that count for your weekly focus. {SERVER_HEALTH_ITEMS} They are encrypted and stored {STORAGE_REGION}. Our hosting provider stores them for us under a contract and may not use them for anything else.
> - We keep these sleep times and results until you delete your health information or your account (see "How to stop and delete" below). Turning health information off doesn't delete them.
>
> **Who can see it**
>
> - **Your buddies and family members** see only the items you turn on in Family → What I share. Everything there is off until you turn it on. Of your Health Connect data, only your steps can be shared as they are. Your score and your focus progress, if you share them, are partly worked out from it. Your weight, blood pressure and mood are never shared.
> - **Nobody else.** We don't send Health Connect data to AI services, advertisers, data brokers or analytics companies. Our app has no advertising or third-party analytics tools.
>
> **What we never do**
>
> - We never sell your health data.
> - We never use it for ads or marketing.
> - We never use it to decide on credit, insurance or employment, and we never give it to anyone who would.
> - We never share it with anyone without your explicit permission, except where the law requires us to.
>
> **How to stop and delete**
>
> - **Stop reading one item:** turn it off in Health Connect. {CONNECTED_DATA_LINE} We stop reading it straight away. Data we don't save, such as your steps, then no longer shows in the app. What's already saved, such as your past scores, stays until you delete it (below).
> - **Turn off health information:** in Me → Privacy and data. We stop reading from Health Connect and stop using your health information for your score straight away. What you've already saved stays on your phone but isn't used, synced or sent anywhere, so it's still there if you turn health information back on. {SERVER_COPIES_ON_HEALTH_OFF}
> - **Turn it back on:** we always show you the agreement again first. Nothing turns back on until you agree.
> - **Delete your health information and keep your account:** in Me → Privacy and data → Delete my health information. It takes two steps, and the first one lists what is deleted and what stays. Everything we copied from Health Connect, and the sleep times you confirmed, are deleted from your phone{DELETE_HEALTH_SERVER_SCOPE}. Health Connect keeps its own data: we only delete our copy. We keep a record of what you agreed to and turned off, with no health information in it, to show we followed your choices.
> - **After you delete:** we never copy back the days you deleted. If health information is still on, we copy only new data, from the moment you deleted onwards. To stop that, turn off health information first.
> - **Delete your account:** in Me → Privacy and data → Delete my account. Everything, including the data from Health Connect, is deleted from your phone and from our servers straight away, and from our backup copies within 30 days. We keep a note that the account was deleted (the account's ID and the dates of each step, nothing else) for 30 days, so we can finish the deletion and answer questions about it.
> - **Keep a copy first:** you can download your data in Me → Privacy and data → Export my data.
>
> **How we protect it**
>
> Your data is encrypted on your phone, on the way to our servers, and on our servers. Access to our systems is limited to the people who run them, with two-step sign-in and access logs.
>
> **Contact**
>
> Questions or requests: {PRIVACY_EMAIL}. {CONTROLLER_NAME}, {CONTROLLER_ADDRESS}. {EU_UK_REPRESENTATIVE_IF_NEEDED}. You can also complain to your data protection authority.

### 3.1 Placeholders and lines waiting on someone

| Placeholder or line | Waiting on | Until then |
|---|---|---|
| Lines marked `[2a]` | The pull request that switches on the permissions for workouts, weight and height. It decides what is saved; if that differs from these lines, they change first. The delete bullet then also needs "apart from a height you accepted into your profile" after "Everything we copied from Health Connect", and "On our servers" names your latest weight only if it is saved there ([ruling 3](rulings-2026-12-27.md#3-workouts-weight-and-height-2a)) | **Planned, not read today.** Leave these lines out of every build and page that shows this text. The mark itself is never published |
| "What's already saved, such as your past scores, stays" | The score history fix: today, turning off steps can still change yesterday's finished score | **Must be true before publishing.** Not in any build or page before that fix is merged |
| `{SERVER_HEALTH_ITEMS}` | Any item from Health Connect that a build really saves in the account, for example the latest weight or the date of the latest blood pressure reading. The server table for daily totals (`health_daily`) exists, but the app doesn't fill it | **Must be true before publishing.** Removed: today no steps, sleep, workouts or weight from Health Connect are saved, on the phone or the server. If a later build saves one, this text names it first |
| `{CONNECTED_DATA_LINE}` | The Connected data screen (2e). In the build that has it: "Me → Connected data shows you the way." Version 1 has no switches for single items ([ruling 1](rulings-2026-12-27.md#1-connected-data-no-switches-for-single-items-in-version-1)). `permissions.rationale.stopBody` is **not in the app yet**, because the page that Health Connect opens isn't built (checked in the code, 27 Dec 2026). When it is built, it uses the new signed text, which promises no switch | Removed: the text goes straight on to "We stop reading it straight away." |
| `{STORAGE_REGION}` | Founder's hosting decision after the Azerbaijani lawyer's advice (decision 30; R5). Example form: "in data centres in the European Union" | The sentence ends after "encrypted" in any build sent for testing; never name a region we haven't chosen |
| `{CONTROLLER_NAME}`, `{CONTROLLER_ADDRESS}` | Legal entity (compliance checklist 1) | Placeholder; the policy can't be published without them |
| `{PRIVACY_EMAIL}` | Founder | Placeholder |
| `{EU_UK_REPRESENTATIVE_IF_NEEDED}` | Counsel (GDPR Art. 27, UK GDPR) | Line removed if not needed |
| Blood pressure "only the date" | Gunduz and Hirao confirm that BP values are not synced or stored (review HC4) | If values are kept, the line becomes "to show that you've measured it recently. We never say whether a reading is high or low." and the server list drops "the date of" |
| "Access … limited to the people who run them" | Hirao confirms backend access controls (review HC9). A stronger line, "People at To-the-100 don't look at your health data", only if support has no access to health tables | Keep the weaker line |
| "We don't send Health Connect data to AI services" | Gunduz confirms that no Health Connect value is ever in an AI request (AI reads only photos and voice, compliance 5) | Must be true before publishing |
| "the date of your latest blood pressure reading" in the server list | Same as HC4 | — |
| Mindfulness and VO2 max rows | Final type list (permissions R4) | Rows deleted if not requested |
| ~~`{DELETE_IMPORTED_PATH}`~~ | **Resolved, 1 Dec 2026 (decision 51):** the path is Me → Privacy and data → Delete my health information (F15), now written into the text. It deletes all health information, not only the Health Connect totals; there is no Health-Connect-only delete in v1 | — |
| `{SERVER_COPIES_ON_HEALTH_OFF}` | Counsel: EU Q28, Japan Q23, Azerbaijan Q17 (must server copies be erased after a withdrawal without a request?) | **Phone-only builds:** removed (there is no server copy). **Hosted backend, counsel says keeping is allowed:** "Copies already saved to your account stay there, unused, until you delete them." **Counsel says erase:** "Copies already saved to our servers are deleted within {N} days." and the health-off dialog changes the same way (compliance 3.3, ruling item 8) |
| `{DELETE_HEALTH_SERVER_SCOPE}` | **Built, pending a real-server test (1 Dec 2026).** #113: `erase_my_health_data` hard-deletes every health row in one transaction, sets `profile.wheelchair` to unanswered, raises the health epoch (other phones then erase their copy) and stores `erased_at` (the no-re-import floor; `health_erase_status` gives it to new phones). Before the hosted wording may ship (checklist G3): the pgTAP and integration tests pass **on a real hosted project**, not only locally; the phone calls the erase and handles `health_erased` (today `privacyDeletionServices` still throws "not built yet"); backups on the hosting plan are confirmed to expire within 30 days; the restore runbook (replay erasures after `erased_at`) is tried once; Malik's R1-R4 and E4 tests pass | **Phone-only builds and any build before that test:** empty (the sentence ends "from your phone."). **Hosted backend, after the test:** " and our servers straight away, from your other phones the next time the app is opened there, signed in and with an internet connection, and from our backup copies within 30 days. If this phone is offline, our servers delete it the next time the app is open on this phone, signed in and with an internet connection" (corrected 27 Dec 2026, as in attachment B). Counsel decides in L6 if the text must also mention the two exceptions for entries made on another phone |
| "never copy back the days you deleted" | Decision 53; `healthImportSince` built as in the [F15 checklist](f15-consent-checklist.md) R1-R6, including new phones and sign-in again | Line not published until R1-R6 pass Malik's tests |
| "deleted … from our servers straight away, and from our backup copies within 30 days" and "We keep a note that the account was deleted … for 30 days" (account) | **Built, pending a real-server test (1 Dec 2026).** #113: `delete-account` deletes every registered table first (answers success only after that), then RevenueCat, the Apple token revoke and the sign-in record, with an hourly retry; `private.account_deletions` keeps the ID and step times only, removed 30 days after the sign-in record is gone. Same conditions as the row above (hosted tests, backup expiry, restore runbook replaying `account_deletions`), plus the phone calling `delete-account` (today it throws "not built yet") and [checklist A14](f15-consent-checklist.md#31-what-it-must-remove-and-when) | Phone-only builds: "Everything is deleted from your phone." with no deletion-note sentence (there is no server record). Never promise a time the build doesn't meet (FTC Act s. 5, GDPR Art. 5(1)(a)) |
| ~~"On your phone: the detailed records stay on your phone"~~ | **Resolved, 1 Dec 2026 (Hirao, F15 plan 4):** no raw Health samples are stored, on the phone or the server; samples are reduced in memory to day values, and the app also keeps the sleep times the user confirms in the check-in (on the phone only until 27 Dec 2026; from RF-210 part S also in the account. They are the user's own answer, not Health-derived: corrected 27 Dec 2026). Text corrected; compliance 3.4 corrected. A `platform-storage` test keeps it true (no sample ids, time series or heart-rate columns) | — |
| "We keep a record of what you agreed to and turned off" | Counsel confirms consent records may be kept after a health delete (EU Q28, Japan Q23, Azerbaijan Q17(b)) | Keep: it matches the approved `kept.choices` copy and claims no legal duty |
| Sharing line: steps, score, focus progress | Matches "What I share" in [other-screens](../design/other-screens.md) (Score, Steps, Check-in done, Focus progress; never mood, alcohol, smoking, weight, health numbers). If that list changes, this line changes | — |
| "except where the law requires us to" | Counsel: confirm wording per market | Keep |

### 3.2 Translations

AZ and JA versions are written by Seima from this English and checked by the native reviewers and counsel in each market (Japan: APPI wording for the purposes of use; Azerbaijan: language requirement, lawyer question 15). Area names are in quotes and must match the glossary. All three versions carry the same version number. **Seima (0.2):** the "Where it's kept" last bullet and the whole "How to stop and delete" block are new; the row and screen names ("Delete my health information", "Delete my account", "Export my data", "Privacy and data") must match the in-app keys word for word (`me.privacy.deleteHealth.row` and the F15 rows). **Seima (0.3):** the "On your phone" bullet is rewritten, and the account bullet has a new last sentence (the 30-day deletion note). **Seima (0.4):** the "On our servers" bullet, the "We keep …" bullet under it, and the sentence "Everything we copied from Health Connect, …" in the delete bullet have changed. **Seima (0.5):** the "Stop reading one item" bullet, the "Exercise sessions" and "Weight and height" bullets, the "at most the last 31 days" paragraph, and the "On your phone", "On our servers" and "We keep …" bullets have changed.

## 4. How it appears in the app (summary; the screen spec is permissions 3.3)

1. The rationale screen shows this section first, word for word.
2. Under it, the **full privacy policy text, bundled in the app** at the same version, so the screen works offline and before sign-in.
3. A link to the web version, which must carry the same version number.
4. Release check: bundled version = published version = the version in the Play Console listing **(verify against current Play review practice)**.
