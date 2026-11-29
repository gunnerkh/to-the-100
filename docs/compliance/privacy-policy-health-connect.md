# Privacy policy: "Health Connect data" section (draft)

| | |
|---|---|
| Status | Draft 0.1, 29 Nov 2026. **Not legal advice.** For the founder and counsel (EU/UK, Japan, Azerbaijan, US) to review before it is published. Placeholders in `{braces}` stay until the founder decides them |
| Author | Dr. Fatima (clinical and compliance). Translations: Seima, then native review (glossary step 4) |
| Why this exists | The Health Connect guide says the rationale activity "must display the same privacy policy you provide for your app in the Google Play Console" ([Get started](https://developer.android.com/health-and-fitness/guides/health-connect/develop/get-started)). The Play policy says the privacy policy must say what health data is accessed, how it is "used, stored, and potentially shared (including with any third parties)", retention and deletion, and security ([Health apps policy FAQ](https://support.google.com/googleplay/android-developer/answer/12991134)). Review notes: [crisis and paywall review 4 and 6](crisis-and-paywall-review.md#4-health-connect-rationale-screen-permissions-33) |
| Used by | The published privacy policy (web), the policy bundled in the app, and the Health Connect rationale screen ([permissions 3.3](../design/permissions.md#33-health-connect-rationale-screen-how-to-the-100-uses-your-health-data)), which shows this section first, word for word |
| Related | [compliance 3 and 4](compliance.md), [architecture `health_daily`](../architecture/architecture.md), [Family "What I share"](../design/other-screens.md), `packages/platform-health`, `apps/mobile/app.config.ts` |

## 1. Rules for this text

1. **One text, three places.** The section below is copied word for word into the web policy, the bundled policy and the rationale screen. Any change goes through a PR that updates all three and the policy version number.
2. **It must match the manifest.** Section A lists only the Health Connect permissions the release build actually requests. Before each release, delete the rows for permissions that are not in the merged manifest, and add rows (with Dr. Fatima's review) for new ones. Malik's manifest check (review HC7) also compares the manifest with this table.
3. **It must match the Play Console:** the Data safety form and the Health apps declaration use the same data types and purposes.
4. Plain words, no health judgements, no disease names (compliance 2.2, 2.3). "We never say whether a reading is high or low" is the one approved use of those words (batch 2 row 261, approved by Dr. Fatima: it denies a judgement rather than making one).

## 2. Permissions we request (for Hirao, Sulaman, Gunduz and the Play declaration)

Target list for v1, taken from onboarding screen 3 and narrowed to types that exist in Health Connect. All are **read** permissions.

| Health Connect permission | Record type | Area | Kept on the server | In the build today? |
|---|---|---|---|---|
| `android.permission.health.READ_STEPS` | `StepsRecord` | Activity | Daily step total | **Yes** (`app.config.ts`) |
| `android.permission.health.READ_SLEEP` | `SleepSessionRecord` | Sleep | Sleep start and end per night | **Yes** |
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
> - **Exercise sessions:** for your "Activity" and "Fitness and strength" areas. We work out your active minutes from them.
> - **Sleep:** for your "Sleep" area.
> - **Weight and height:** for your "Body" area.
> - **Blood pressure:** to show that you've measured it recently. We only use the date of your latest reading. We never say whether a reading is high or low.
> - **VO2 max:** for your "Fitness and strength" area, if your phone or watch records it.
> - **Mindfulness sessions:** for your "Mood" area, if your phone records them.
>
> We read only the last 30 days, and only while you're using the app. We only read: we never write or change anything in Health Connect.
>
> We use this data only to build your habits score and your suggestions. The score is a habits score, not a medical test. It doesn't diagnose anything or predict your health.
>
> **Where it's kept and how long**
>
> - **On your phone:** the detailed records stay on your phone, in an encrypted database. They are deleted when you delete the app or your account.
> - **On our servers:** only daily totals are saved to your account (for example your steps per day, when you slept, your latest weight, and the date of your latest blood pressure reading). They are encrypted and stored {STORAGE_REGION}. Our hosting provider stores them for us under a contract and may not use them for anything else.
> - We keep daily totals while you have an account.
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
> - **Stop reading:** turn off any item in Health Connect, or in To-the-100 under Me → Connected data. We stop reading straight away. Daily totals we already saved stay in your account until you delete them{DELETE_IMPORTED_PATH} or delete your account.
> - **Delete:** delete your account in Me → Privacy and data. Everything, including the daily totals from Health Connect, is deleted from our servers within 30 days, backups included. You can also download a copy of your data first in Me → Privacy and data.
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
| `{STORAGE_REGION}` | Founder's hosting decision after the Azerbaijani lawyer's advice (decision 30; R5). Example form: "in data centres in the European Union" | The sentence ends after "encrypted" in any build sent for testing; never name a region we haven't chosen |
| `{CONTROLLER_NAME}`, `{CONTROLLER_ADDRESS}` | Legal entity (compliance checklist 1) | Placeholder; the policy can't be published without them |
| `{PRIVACY_EMAIL}` | Founder | Placeholder |
| `{EU_UK_REPRESENTATIVE_IF_NEEDED}` | Counsel (GDPR Art. 27, UK GDPR) | Line removed if not needed |
| Blood pressure "only the date" | Gunduz and Hirao confirm that BP values are not synced or stored (review HC4) | If values are kept, the line becomes "to show that you've measured it recently. We never say whether a reading is high or low." and the server list drops "the date of" |
| "Access … limited to the people who run them" | Hirao confirms backend access controls (review HC9). A stronger line, "People at To-the-100 don't look at your health data", only if support has no access to health tables | Keep the weaker line |
| "We don't send Health Connect data to AI services" | Gunduz confirms that no Health Connect value is ever in an AI request (AI reads only photos and voice, compliance 5) | Must be true before publishing |
| "the date of your latest blood pressure reading" in the server list | Same as HC4 | — |
| Mindfulness and VO2 max rows | Final type list (permissions R4) | Rows deleted if not requested |
| `{DELETE_IMPORTED_PATH}` | Hirao and Halimat: is there (or will there be) a way to delete the imported daily totals without deleting the account, for example Me → Connected data → "Delete data from Health Connect"? Recommended, because GDPR Art. 17 and APPI let users ask for deletion of part of their data | If yes: ", in Me → Connected data,". If not built for v1: replace with ", by writing to {PRIVACY_EMAIL}," |
| Sharing line: steps, score, focus progress | Matches "What I share" in [other-screens](../design/other-screens.md) (Score, Steps, Check-in done, Focus progress; never mood, alcohol, smoking, weight, health numbers). If that list changes, this line changes | — |
| "except where the law requires us to" | Counsel: confirm wording per market | Keep |

### 3.2 Translations

AZ and JA versions are written by Seima from this English and checked by the native reviewers and counsel in each market (Japan: APPI wording for the purposes of use; Azerbaijan: language requirement, lawyer question 15). Area names are in quotes and must match the glossary. All three versions carry the same version number.

## 4. How it appears in the app (summary; the screen spec is permissions 3.3)

1. The rationale screen shows this section first, word for word.
2. Under it, the **full privacy policy text, bundled in the app** at the same version, so the screen works offline and before sign-in.
3. A link to the web version, which must carry the same version number.
4. Release check: bundled version = published version = the version in the Play Console listing **(verify against current Play review practice)**.
