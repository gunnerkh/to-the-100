# Ruling, 2 January 2027: workouts in the score

| | |
|---|---|
| By | The clinical and compliance advisor |
| For | The build of decision 104: active minutes and recorded strength days in the score, and the strength line in the weekly review |
| Status | **Team builds only** until the physician signs section 5. Nothing here is built yet. Not legal or medical advice |
| Belongs with | Scoring spec 6.1, 6.4 and 8.1, and `rulings-2026-12-27-active-minutes.md` (both with pull request 598); [rulings of 27 December, 3](rulings-2026-12-27.md#3-workouts-weight-and-height-2a) |
| Basis | Read from the spec, the text lists and the workout readers. Nothing was run |

## 1. Past days when no workouts come back

**The tech lead's narrower rule is accepted.** When a past day is scored again:

| What the app gets for the whole period it reads | Activity on a past day |
|---|---|
| At least one workout | We have access. Worked out normally; a deleted workout loses its points |
| No workout at all, **iPhone** | Keeps its saved result if the new one would be lower |
| No workout at all, **Android, permission given and the read finished** | "None" is a fact. Worked out normally |
| **Android without the permission,** or the read failed on either phone | Keeps its saved result if the new one would be lower |

**Fitness and strength has its own rule** (from the tech lead, accepted), so that two phones don't change the score back and forth:

- Once a day is over, its Fitness and strength stays as saved. It is worked out again only when a weekly answer changes, or when a saved strength day on this phone changes between yes and no; once per change.
- Opening the app, or saving a day for the first time, isn't a change.
- Deletions the app notices still win. The limit of 7 days back stays.

**Why:** an iPhone doesn't tell us if access was refused. Lowering a score because of a missing permission would be unfair. Steps and sleep already stay like this (8.1).

**Accepted limits, to be named in 8.1**
1. **On an iPhone, someone who deletes their only workouts of the period keeps those points on past days:** at most 7 days back, and fixed after that. "Deletions always win" gets this one exception, because the app can't see the deletion.
2. A late answer about sitting or TV can't lower such a day either.
3. A strength workout that arrives after the day is over may count in Fitness and strength only from the next day's score.

**Conditions**
1. The exception is only for workouts deleted in the health app that the app can't notice. Every deletion the app knows of still wins, and "Delete my health information" removes every saved score.
2. Only finished past days. Today and later days never use a workout that no longer comes back. (Saved strength days have their own rule, section 2.)
3. Only the area result stays. The app keeps no minutes, kind or time of the workout, and never shows them for that day.
4. The app never says why a past result stayed, and never suggests that the person refused access.
5. Tests: each row of the table, the three limits, a past day where late steps raise the result, and two phones with different strength days that open the app in turn: the past score doesn't change.

## 2. Strength days

**Saving them is accepted, on the phone only, encrypted. Not in the account.**

**The data advisor's design is accepted with changes:** one row per calendar day, strength yes or no. A number per week would become wrong when the person changes the review day. **Kept for 49 days, not 60.**

**Why not in the account:** the rows are needed for one thing, a complete fourth week, and the phone can do that alone. The account already has the score and the area results. Sending more health information needs a reason (data minimisation, GDPR Art. 5(1)(c)), and we have none.

**Why 49 days**

| Step | Oldest day needed |
|---|---|
| On the review day, the fourth week back starts (6.4) | 27 days ago |
| On the last day before the next review | 33 days ago |
| A past day scored again, at most 7 days back (8.1) | 40 days ago |
| Before 04:00, when the day before still counts as today | 41 days ago |

49 days (7 weeks) covers this; 60 has no reason. Changing the review day adds nothing (checked by the tech lead). A test checks the 41 days, also with a changed review day. If more is needed, the texts below change first.

**Conditions**
1. Saved: the day, and yes or no. "Yes" means at least 10 minutes of recorded strength. No times, kinds, minutes or app names. **When the row was saved isn't kept** unless a rule in the spec needs it: the end date follows from the day itself.
2. A row only for a day that is over and was fully read. **On an iPhone, "no" is saved only if at least one workout came back in the whole period read.** With an empty read we don't know if "no" is true.
3. While a day can still be fully read, its row is corrected both ways. An empty read on an iPhone, no access, or a failed read changes no saved row. An empty read on Android with the permission is a fact, so "yes" becomes "no". Once the day can't be read anymore, the row stays until its end date.
4. A week counts only if all 7 days are known and at least one is "yes". **Today comes from the live reading; the other days need a row.** If today's reading fails, or on an iPhone no workout at all came back in the whole period read (condition 2), today is missing. A day without a workout is an ordinary "no". A complete week without strength days is "not answered", never 0. The same when a day is missing.
5. The person's own answer always wins, also 0. The rows stay until their end date, because another review day can put them in another week.
6. **End:** deleted at the first app start more than 49 days after the day.
7. Saved only with a valid health agreement. When health information is turned off, the rows stay but aren't used (decision 51). The end date still applies.
8. "Delete my health information", "Delete my account", signing out, switching the account and deleting the app remove them. Days up to and including the day of "Delete my health information" are never filled in again. **When a phone that was used without an account signs in to an account that had deleted its health information, the rows up to and including that day are removed from the phone too.**
9. The app never shows single days from these rows. Never for buddies, AI, notifications, events or crash reports.
10. **In the export:** yes, in the phone's part, as the day and yes or no. It is information about the person, not a technical note.

**Two phones, accepted for the first version:** each phone knows only its own recorded days, so the scores can differ until the person answers. A new phone may need about 4 weeks to fill up. A missing week is "not answered", never 0, and the app never says that the person did something wrong. The rule for Fitness and strength in section 1 keeps past scores from changing back and forth. If the account is wanted later, it needs a new ruling and a change of the texts below first.

**From which week recorded strength counts (2 January 2027; provisional until the physician confirms it):** from the week that ends on the person's first weekly review day (from day 3 after setup). That week counts as a whole, its days before setup too, and no earlier week counts. In an earlier week nobody was asked, so only weeks with recorded strength would count, and the first score could be too high. The person's own answer still wins. The exceptions are in scoring spec 6.4.

### 2.1 Row for the data list (compliance 3.4)

To be added in the pull request that saves the days:

> | Strength days, from recorded workouts: the calendar day, and yes or no (at least 10 recorded minutes of strength). No times, kinds, minutes or app names. Health data | Worked out on the phone from HealthKit / Health Connect, only with a valid health agreement, once the day is over and was fully read | Phone only (encrypted database) | **No, never.** Never for buddies or AI | 49 days after the day, deleted at the next app start. Earlier when the person deletes their health information or account, signs out, switches the account, or deletes the app. Turning health off keeps it, unused, until its end date. In the phone's part of the export |

The row for single workouts stays "not stored".

### 2.2 Text for the privacy policy and the Health Connect page

English signed for team builds. Azerbaijani and Japanese follow, then my meaning check.

| Key | English | Condition |
|---|---|---|
| `keptStrengthDays` (new, after row 19) | **Strength days:** for each day, we save whether your workouts show strength exercise: yes or no. We keep this on this phone for 7 weeks. We delete it when you next open the app after that. | Workouts, and the build saves the days |
| `keptStrengthDaysAccount` (new) | This list of days doesn't go to your account. | The same, and Account |
| `deleteWorkout` (new, before row 43) | **Delete a workout:** if you delete a workout in Health Connect, we can't read it anymore. Scores and strength days that we've already worked out can stay. To remove them, delete your health information in {app}. | Workouts. Without saved strength days in the build: "Scores that we've already worked out can stay." |

- Row 17, "We don't save your workouts from Health Connect either.", stays true.
- The Apple Health section of the policy needs the same three lines, with "Apple Health". That section isn't written yet.

### 2.3 The delete screen

"Your score history and focus history" doesn't clearly include these days. In the same pull request the line becomes: **"Your score history, strength days and focus history"**. Until the days are saved, it stays as it is. The lawyers' attachment D quotes this line, so it changes too.

## 3. Android privacy text before the switch-on

The texts for workouts, weight and height exist and are signed for team builds: [text list](../localisation/step2-health-connect-page-strings.md), rows 8 to 10, 17, 20 to 22, 43 and 50. **Still needed:**

**In the pull request that asks for the permissions**
1. **Row 8 changes.** The reader also uses pauses, and the text doesn't say so. New English, signed: "**Workouts** (called "Exercise" in Health Connect): the start, the end, any pauses, the kind of exercise and the app it came from. We work out your active minutes and your days with strength exercise. For your "Activity" and "Fitness and strength" areas. We don't use titles, notes, routes, distance or calories." New AZ and JA are needed.
2. **The three new lines in 2.2,** the two about strength days only if the days are saved in that build.
3. **Weight:** rows 20, 21 and 43 describe a saved weight. If the permission comes first and saving later, they wait, and row 17 becomes "We don't save your workouts or your weight from Health Connect either."
4. **Height:** rows 10, 22 and 50 are true only if the app asks before it saves the height. If that question isn't in the build, the height permission waits.
5. The app texts of [27 December, 3.1](rulings-2026-12-27.md#31-app-texts-that-change-in-the-pull-request-that-asks-for-the-permissions), including the corrections of 1 January 2027 ("use", not "copy"), and the line for people who are already connected ([permissions 7.2](../design/permissions.md)).
6. The texts name exactly what the build asks for. An item that isn't in the build leaves every text, and the test for texts and permissions covers all three.
7. The policy file, the data list and the Health Connect page change together.

**Before anyone outside the team**
1. The page that Health Connect opens must be built and show this text, with the full policy under it before a store release.
2. The open placeholders must be filled: company, address, privacy email, hosting company and region.
3. Native review of AZ and JA.
4. The lawyers' answers to L13 and B3 to B7, and their view on the strength days. Attachment B gets the changed row 8 and the new lines.
5. Google's Data safety form and Health apps declaration, with the three new items.

## 4. For the spec

- **8.1:** add the table, the rule for Fitness and strength and the three limits of section 1, and name the exception under "Deletions always win". The row "Health returned nothing of that type" doesn't cover workouts today, because steps can come back while workouts don't.
- **6.4:** the open point "recorded weeks aren't saved yet" is answered by section 2.

## 5. The physician must confirm

1. A past day may keep points from workouts that no longer come back (section 1, limit 1).
2. A saved strength day may count until its week leaves the 4-week average, also if its workout was deleted after the day could no longer be read, or if nothing at all comes back on an iPhone.
