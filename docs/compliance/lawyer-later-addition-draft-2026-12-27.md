# Later addition to the lawyer files

| | |
|---|---|
| Status | **Draft, 27 December 2026. Not for sending yet.** Send it after the four files, and before anyone outside the team gets a version with these changes |
| Goes with | The question lists for all markets, and attachment B |

**This is not legal advice.** Text in **[square brackets]** isn't decided yet, or is a note to you.

## 1. Turning off one item (changes attachment B)

Attachment B says that a user can turn off one item "in Health Connect **[planned: or in To-the-100 under Me → Connected data]**". **We no longer plan the part in brackets for the first version.** The new sentence is:

> **Stop reading one item:** turn it off in Health Connect. Me → Connected data shows you the way. We stop reading it straight away. Data we don't save, such as your steps, then no longer shows in the app. What's already saved, such as your past scores, stays until you delete it (below).

On iPhone, users do the same in Apple Health. In our app they can still turn off all health information, or delete all of it.

**Questions**
1. Is it enough that a single item can be turned off only in the phone's health settings?
2. A user can't delete one item alone in the app (for example only the steps), only all health information. One exception is planned: a single weight from the health app can be deleted in Profile (section 2). Is that enough? What must we do if someone asks us to delete just one item?

## 2. More items from the phone's health app **[planned, not read today]**

Attachment B already names exercise sessions and weight as planned. New:

- **Height,** on Android and iPhone.
- **On iPhone also birth year** (not the full date), **sex and wheelchair use,** from Apple Health.
- Height and these three only fill in the user's profile. Each one is saved only if the user accepts it. After "Delete my health information", birth year, sex and height stay in the profile, as today; wheelchair use is deleted. The delete text in attachment B would say so for height.
- **Weight:** we would keep the latest weight with its date, on the phone and, for users who are signed in, in their account on our server. It counts in the score for 90 days, and Android lets us read only about 30 days back. After the 90 days we keep it only so that the app can hold back its "Body" suggestions for someone with a low weight, until there is a newer weight or the user deletes it.
- **When a newer weight replaces it, or the user deletes it,** we remove the number. An older weight can stay for a short time next to a newer one, until the score for the past days is worked out or the newer one is 7 days old, whichever comes first. If another of the user's phones saved the older one, it also stays until the day after the newer one: otherwise two phones in different time zones would undo what the other saved. We remove its number the next time the app is opened after that. If the date on the user's phone was wrong, a weight may be saved with a date in the future. It and the other weight can stay next to each other until that date, and then for up to 90 days more, because the protection for people with a low weight needs both. After that, or as soon as there is a later weight with a date that doesn't seem wrong, we keep only the newest one. A later weight whose date also seems wrong doesn't end this. The user can delete either one while health information is on. With it off, only deleting all health information is possible. The date without a number stays until the user deletes all health information or the account. With the date, we also save whether it seemed to be wrong: yes or nothing, without a time or a reason. We save this also for a weight the user types. It is for the same protection, and it goes earlier when the user deletes the weight. For a weight deleted in our app we also keep a "deleted here" mark, so that the same weight isn't copied again.
- **Less is saved than attachment B planned.** It marks "one value per day (for example your steps for the day)" and daily totals on our server as planned. The app reads steps, sleep and exercise sessions when it is used, and doesn't save them. It saves what it works out from them: the daily score, the result for each area, and the days that count for the weekly focus (for example, days with 7,000 steps or more). **[We tell you before that changes.]**

The lines in attachment B would become:

> **Exercise sessions:** for your "Activity" and "Fitness and strength" areas. We use the start, the end, the length, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise from them. We don't use or keep titles, notes, routes, distance or calories.
>
> **Weight and height:** for your "Body" area. We use the last weight of each day, and your latest height to fill in your profile. Your height is saved only if you accept it.

**Questions**
1. The health agreement says "the health data you allow us to read". Does that cover these items, or must we name them and ask users again? (See question L13.)
2. Wheelchair use can show a disability. Is it enough that the user allows it in Apple Health, has agreed to the health agreement, and accepts it in the profile?
3. May the dates of replaced and deleted weights, without a number, stay until the user deletes all health information or the account? For a replaced weight, the app needs the date to tell "replaced" from "deleted", so that yesterday's score stays right. For a deleted weight, it needs the date so that the same weight isn't copied again.
4. The export from our server shows such a date. The export from the phone doesn't, so a user without an account doesn't see it. Neither shows the "deleted here" mark. May we leave these out?
5. While health information is off, a single weight or reading can't be deleted, only all health information together. To delete one item, the user must agree again first. Is that acceptable?

## 3. Our own three questions about alcohol

We don't use the published questionnaire AUDIT-C. We wrote three questions of our own, for users who say that they drink alcohol:

1. "In a usual week, on how many days do you drink alcohol?" Less than 1 · 1 · 2 · 3 · 4 · 5 · 6 · 7 · Not sure
2. "On a day with alcohol, about how much do you have?" 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure
3. "In the last 4 weeks, what was the most you had in one day?" No alcohol · 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure

- Each question can be skipped. The app shows no result and gives no label.
- The answers don't change the score. The app uses them for two things only: to decide whether it may suggest "An alcohol-free day", and where it shows the safety note "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day."
- For users who agreed to the health agreement, the answers are saved on the phone and, when signed in, on our server. They are in the export, and "Delete my health information" removes them.
- Attachment A says when the safety note shows today. With these questions it also shows on the question pages, to everyone who sees them. On the Alcohol page it also shows when the answers say 6 or 7 days a week, or a large amount in one day.

**Questions**
1. Are these questions far enough from AUDIT-C that we need no licence from the World Health Organization?
2. The health agreement says "to calculate my score". These answers have another purpose. Does the agreement need another line, and must we ask users again?
3. Is each of the three answers necessary for this purpose?
4. Do the questions, or the way the app uses them, change your answer on whether the app is a medical device?

## 4. How long the phone keeps the note that an entry was deleted (changes L9)

On the phone, the empty records from L9 have no time limit. They stay until the user deletes their health information (for health entries) or account, signs out, or deletes the app.

**Question**
1. Is that acceptable under the storage limitation rule (GDPR Art. 5(1)(e) and the matching laws), or must they end earlier?

---

## Not for sending (delete this part first)

- Sources: [rulings of 27 Dec](rulings-2026-12-27.md), [our three alcohol questions](alcohol-questions-2026-12-27.md), [policy draft 0.5](privacy-policy-health-connect.md).
- The texts in attachment D about turning health information off, and about starting again after a delete, change too when these items are read ([rulings of 27 Dec, 3.1](rulings-2026-12-27.md#31-app-texts-that-change-in-the-pull-request-that-asks-for-the-permissions)). Add them here before sending.
- Part 1 says that past scores stay. Don't send it before the score history fix is merged.
- Before sending: Hirao and Sulaman confirm what is saved and where, and Dr. Fatima checks every statement against the build.
- Blood pressure from the health app isn't in this addition yet. Before anyone outside the team gets it, add: what is saved and where, that a single reading can be deleted too (part 1, question 2), the "deleted here" mark, and that a phone offline for more than 30 days can bring a deleted reading back ([rulings 6.1](rulings-2026-12-27.md#61-hiraos-storage-rule-accepted-27-dec-2026)).
- If attachment B gets a new version for another reason, parts 1, 2 and 4 go into it, and only part 3 is sent as an addition.
