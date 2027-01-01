# Rulings, 2 January 2027: the step 3 designs and the release check

| | |
|---|---|
| By | The clinical and compliance advisor |
| For | [Four short designs for step 3](../architecture/step3-designs-2027-01-02.md), sections 1, 2, 3 and 5 |
| Status | For team builds. **(physician)**, **(mental-health advisor)** and **(counsel)** mark what must be confirmed before anyone outside the team. Not legal or medical advice |
| Basis | Read from the designs, the specs, the texts and the code named in them. Nothing was run |

## 1. 3c: activities and time with people

### 1.1 The AI agreement

**Yes to both.** It names time with people before version 1.0, and until that text is signed and in the app, the real reader doesn't ask for people. A new kind of data is a major change (compliance 3.3). Version 1.0 asks everyone anyway, so nobody is asked twice.

English, signed for team builds. AZ and JA by Seima, then my meaning check. **(counsel, with the rest of 1.0)**

| Key | New English |
|---|---|
| `aiConsent.what.body` | only what you send, to pick out foods, drinks, activities, time with people or the numbers on a lab report. For time with people, we save only "family", "friends" or "a call", never a name. It never judges your mood and never receives a recording of your voice. |
| `aiConsent.more.why.body` | so you can log a meal, a drink, an activity, time with people or a lab report in a few seconds. AI reading is optional; every log can also be made by tapping or typing. |

- The second sentence of `what.body` is true only with the build of 3c. Before that, it stays out.
- **The reader returns no name for a person,** only the kind. The prompt says so, and the app drops any text that comes back for such an item. The text that someone says or types can still contain a name; it is deleted after reading, as the agreement says.

### 1.2 Does the health agreement cover it?

**Not clearly enough.** The box says "to calculate my score", and the page says "We use it only to build your score and suggestions." But time with people and all activities except strength give no points. Saving them only to show them is a second purpose (GDPR Art. 5(1)(b); Art. 9(2)(a) asks for consent to specific purposes).

- **Team builds:** acceptable, because the texts are test versions.
- **Before version 1.0:** the health agreement names it. Proposal for counsel, in every market:

| Key | Proposed English |
|---|---|
| `onboarding.consent.checkbox.*` | I agree that {app} may process my health information to calculate my score and to show me what I log. |
| `onboarding.consent.pointUse` | We use it only to build your score and suggestions, and to show you what you log. |
| `me.privacy.healthDataHelper` | Used only to build your score and suggestions, and to show you what you log. |

**"Family", "friends" or "a call" is acceptable without naming anyone.** We treat it as health data, because it stands next to mood and wellbeing. The app draws no conclusion from it.

### 1.3 Conditions for saving

1. **`source` (tap or voice) isn't saved,** unless Hirao names a use for it. Nothing in the design uses it (data minimisation). The `activities` table on the server requires it today, so its migration changes too.
2. **Every saved row can be seen and deleted.** With a list of 4 weeks, older rows would stay for years where nobody can reach them. So the list shows all rows, for example with "Show earlier". The other way is an end date for old rows; then the texts in 1.4 change first.
3. The review line only informs: "You logged this on 3 days". It shows only from 1 day, never "only", never "0 days", no comparison, and the weekly question stays unanswered until the person answers it.
4. No message, notification or idea reacts to little time with people.
5. The two sections are offered only with a valid health agreement, checked again inside the save, as designed.

### 1.4 Data list, privacy policy and store forms

**Data list (compliance 3.4),** in the pull request that saves them:

> | Activities the person logs (`activities`): the day, the kind (walk, cycling, housework, gardening, swimming, strength, other) and the minutes, if given. No name, no sentence, no time of day. Health data | User, by tapping or with AI reading; only what the person confirms | Phone + EU backend | Yes, only with a valid health agreement. Never for buddies or AI | Until the person deletes the log, their health information or their account (timing as for the sleep times above). Turning health off keeps them, unused. In both parts of the export |
> | Time with people the person logs (`people_time`): the day and the kind (family, friends, a call). No name, no sentence, not how long. Treated as health data | The same | Phone + EU backend | The same | The same |

**Privacy policy, general part** (not the Health Connect page, because this isn't read from there). English, signed for team builds:

> **Activities and time with people you log:** we save the day, the kind and, for an activity, the minutes if you give them. For time with people, the kind is only "family", "friends" or "a call". We never save who it was. We use this to show you what you've logged. Days with strength exercise can also count in your score. You can delete each one in {app}.

"Days with strength exercise…" comes in with pull request 4. The delete screen already says "Meals, activities and extras you logged" (`deleted.logs`). It becomes **"Meals, activities, time with people and extras you logged"** in the pull request that saves them.

**Store forms,** for the person who fills them in. The names of the categories must be checked in the form itself **(verify)**:

| | Activities | Time with people |
|---|---|---|
| Apple, privacy details | Health and Fitness: fitness | User content: other user content |
| Google, Data safety | Health and fitness: fitness info | App activity: other user-generated content |
| Both | Collected, linked to the person, for how the app works, optional, can be deleted. Not for tracking, ads or analytics | The same |

What is sent to the AI company is declared with AI reading.

### 1.5 The 10 minutes for a logged strength day

**Right: the same 10 minutes as for recorded strength.** It is my judgement, not from a guideline **(physician, with 2a)**.

- Several logged strength activities on one day are added together.
- **Logged and recorded minutes are never added to each other,** because they can be the same exercise. The day counts if one of the two alone reaches 10.
- Without minutes it is saved, but is never a strength day. Nobody guesses the minutes, also not the AI.
- The person's own weekly answer wins, also 0.
- **For the physician:** a week with one logged strength day and no answer counts as 1 day. The person may have done more, so the area can be a little too low until they answer.

## 2. 3d: coming back on a new phone

**May the same agreement text be used? Yes.** It is the same agreement, for the same purpose. Asking again on this phone is fair, because health information is about to be downloaded to it. Conditions:

1. **The text is the one for the country in the account,** not for the region setting of the new phone.
2. Nothing is ticked beforehand, and the page never says that the person "only has to confirm".
3. If the agreement has changed since the last yes, the existing text for that case shows instead of the first line below.
4. **Leaving the page stores no answer.** Going back, closing the app or losing the connection is never a "no".

**Must the page say what "Continue without agreeing" does on the other phones? Yes.** Someone could think it is only about this phone, and would then lose the score on a phone they use every day. English, signed for team builds **(counsel, with the agreement)**:

| Key | English | When |
|---|---|---|
| `healthConsent.returning.intro` | You've agreed to this before. We ask again before we download your information to this phone. | Only when the app has read that the account's latest answer is a valid yes |
| `healthConsent.returning.declineNote` | "Continue without agreeing" turns off your health information on your other phones too, and AI reading if it's on. What you've already saved isn't deleted. To answer later, close the app. | Signed in, unless the app has read that the latest answer is already "no". Also when it couldn't read the answer |

- The note stands above the buttons, as plain text and not as a warning. The words in quotation marks are always the button's own words.
- "To answer later, close the app" is true only if the page opens again at the next start (condition 4). A test checks this.
- When Family is on (F10), the note also needs a line about sharing, as in "Turn off use of your health information?".

**One thing the order must ensure:** the app asks for access to the health app before the download. **It may not read, use or save anything from the health app until it knows when the account last deleted its health information.** Otherwise deleted days could come back (compliance 3.3, F15 checklist, item 1). Please add a test: health information deleted yesterday, new phone, health app with 30 days of data.

**Also:**
- "Getting your information" must not promise everything, because some things don't come back.
- Need help works on every one of these pages, also offline. It uses the phone's region until the person chooses a country.

## 3. RF-212: the mark "filled in from a log"

**May it stay out of the export? Yes for team builds (counsel, with L9).** The number of drinks itself is in the export. The mark only says how the app got it. Unlike "Sleep times removed", it never leaves the phone, which makes it easier to accept. Row for the data list:

> | "Filled in from a log" mark for the day's number of drinks (`checkins.drinks_from_log`: yes or empty; no amount, no time). Health data | The phone, when a confirmed log fills in the number | Phone only (encrypted database), on that day's check-in | No. Never sent | Until the person taps an answer for that day, another phone's number replaces it, or the check-in, the health information or the account is deleted, or the person signs out. Not in the export **(counsel: L9)** |

**Is the limit with two phones acceptable? Yes.** The morning card shows only on the phone with the log. The number is one the person confirmed, and it leaves the 7 days within a week.

**One more limit to name and check (Hirao, with RF-267 part 3):** a phone that downloads the number doesn't have the mark, so it treats it as the person's own. As I read the design, a drink logged on that second phone then doesn't raise the day's number, and too few drinks count. Acceptable for team builds. Before accounts outside the team, RF-267 part 3 must solve it or I rule on it again.

The rest of the design matches [step 1 ruling 5.10](step1-rulings-2026-12-26.md#510-logged-drinks-after-no-or-rarely-rf-211-26-dec). RF-214: nothing new.

## 4. The release check: the 17 missing items

**All 17 belong on the list.** Four need a change (5, 9, 10 and 12), and three a small addition (11, 15 and 17).

| # | Answer |
|---|---|
| 1 to 4, 6 to 8, 13, 14, 16 | Right, and the right person |
| **5** | **Only the physician** signs. "The founder if a value changes" is a rule for later, not a signature that is missing |
| **9** | **Add counsel.** The extra window at very high and very low typed numbers must stay outside the medical device rules ([health numbers ruling](health-numbers-ruling-2026-12-05.md)) |
| **10** | Item 11 is right. **The second half (item 13, a reading from the health app without an answer) moves to "added by the pull request that switches it on",** because nothing imports such a reading yet |
| 11 | Right. Add: the quit plan for people who only vape, and the points after quitting (advisor brief, item 5) |
| **12** | **Too wide to sign.** Two entries: food groups and salt (item 6); sleep regularity (item 9). Then one entry "every other provisional value, levels included", which names the config version the physician has read (brief D1 and D2). The VO2 max table comes with the pull request that reads VO2 max |
| 15 | Right. A crisis line that isn't verified doesn't show, so it doesn't block a build; the page and its test cases do |
| 17 | Right. **Only counsel signs;** Kataoka makes the proposal |

**Missing, please add**

| # | What | Who must sign |
|---|---|---|
| 18 | The app's intended purpose: a wellness app and not a medical device, in each market | Counsel |
| 19 | Birth year, sex and height may be asked without the health agreement ([31 December](rulings-2026-12-31-setup-profile.md)) | Counsel |
| 20 | The English health wording as a whole (brief D3), and the safety notes (D4) | Physician and mental-health advisor, each for their part |
| 21 | The tone of the quit plan, slips included, and of the mood texts | Mental-health advisor |
| 22 | The pregnancy line on Body and Activity (compliance 6.2). Planned in 3e, not in the app yet | The fix, then the physician |
| 23 | Which workouts count as strength, for example not yoga or Pilates. Add it to the existing 2a entry | Physician |
| 24 | The purpose "to show me what I log" in the health agreement (1.2). Added by 3c | Counsel |
| 25 | The text about the other phones (2). Added by 3d | Counsel |
| 26 | Extras: whether "Sauna" and "Water goal" need a safety line ([Extras](../design/home-and-pillars.md#extras-badges-and-the-setting)) | Physician |

**Not a signature, but a check:** WHO-5 is off in all three languages today and must stay off until WHO has given written permission. I found nothing in the release folder that refuses a build with WHO-5 on. Hirao, please add it.

**The list at the end of section 5** ("added by the pull request that switches them on") is right. Add the moved half of 10, and for the strength days of 3c the week with one logged day (1.5).
