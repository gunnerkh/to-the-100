# Ruling, 27 Dec 2026: active minutes from recorded workouts (Dr. Fatima)

| | |
|---|---|
| For | Hirao (scoring spec 6.1, 6.4 and 5), Kataoka, Gunduz (workout reader) |
| Status | **Team builds only** until the physician signs section 5. Guidance, not legal or medical advice |
| Belongs with | `rulings-2026-12-27.md`, which isn't in this branch yet. This is its section 10, kept as its own file so that the branches don't collide. Strength kinds and the 10 minutes: section 4 there |
| Basis | Read from the code, the spec and the sources below. Nothing was run |

## 1. Which workouts count, and how much

**Yes to the list, with one change: paragliding moves from "sport" to "other".**

| Counts | Kinds |
|---|---|
| Double | running, interval training |
| Once | walking, hiking, cycling, swimming, rowing, elliptical, stairs, dance, sport, wheelchair |
| Not | strength (it has its own part), gentle (yoga, Pilates, stretching), other |

**Why:** the spec counts from 3 MET, and double from 6 MET. The [2024 Compendium](https://pacompendium.com/) gives, for example: jogging 7.5, interval training 7.0 and more; walking for pleasure 3.5, hiking 3.8 to 7.8; general yoga 2.3, Pilates 2.8, stretching 2.3; paragliding 1.8.

**Known simplifications, accepted:**
- **Cycling (4.0 to 14), swimming (5.8 to 10.5), rowing (5.0 to 14), stairs (4.5 to 9.3), elliptical (5.0 to 9.0) and many sports are often vigorous.** The [NHS](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/) lists swimming and walking up the stairs as vigorous. We know only the kind, not the effort, so they count once. This is careful, not exact: some people get fewer points than they could.
- A very slow walk (under 2.5 mph) is below 3 MET. We can't see that, so every recorded walk counts.
- The Compendium is for ages 19 to 59. For older people the same activity is usually harder, so counting it once isn't too generous.
- Wheelchair activity has its own compendium. I couldn't read its values, so "once" is provisional.

**The app never says that a workout "wasn't vigorous" or "doesn't count".**

## 2. When active minutes count

**Changed later on 27 Dec 2026 (Kataoka's rule, accepted; it replaces the 28 days): active minutes count only if they make the Activity result higher than it is without them. Otherwise the part is left out, as if not measured.** Steps keep their "at least 4 days with data"; active minutes don't have that rule.

- **Why this can be defended:** we see only recorded workouts. Many minutes show that someone was active. Few minutes don't show that someone wasn't. This is the spec's own principle 2: missing data never lowers the score.
- **Accepted trade-off:** the score is kinder than the facts for someone who records everything and stops exercising. People who never record are treated like that already. The physician sees this (section 5).
- **Why no "4 days":** a day without steps usually means a missing phone or watch. A day without a workout is normal. Two workouts a week can be enough: the WHO target is per week, and bouts of any length count ([WHO 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/)). In a study of about 90,000 people, activity packed into 1 or 2 days went with a similarly lower heart risk as activity spread over the week ([JAMA 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10354673)). It shows a link, not a cause.

**Conditions**
1. **Compare with the same day's other Activity parts, with the points at 2 decimals, as the score adds them up,** never with whole points (6.4). If the result would be the same, the part is left out. Active minutes never make Activity measured on their own: steps stay required, as today.
2. **No access is never 0.** If workouts can't be read (permission or health information off), the part isn't measured.
3. **After "Delete my health information",** the part isn't measured until 7 full days can be read again. Before that, part of the week is unknown, not empty.
4. No minimum length for active minutes. The 10 minutes are only for strength days.
5. **When the part is left out, the app doesn't show it as 0, as missing or as something to add.** The minutes may be shown, without points and without a judgement.
6. **"Why my score moved" stays neutral** when a workout gets older than 7 days: it never says that the person moved less.
7. The rule is only for active minutes. It isn't a model for other parts: an input that is fully known, such as the person's own answer, may lower the score.
8. The public page about the method names the rule.

**The claim "never lower it" isn't used.** Two reasons: the score falls again when a workout is more than a week old, and to a person that is "lower". And a single recording can still lower the result, for example strength that overlaps a run and takes over the shared minutes.

**For the Activity page, English signed:** "Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you." (Last sentence changed later on 27 Dec, after Seima's note: "few or none" could sound as if little exercise were no problem.)

**The help text in the app today must change with it** (`en.ts`, `activeMinutes.help`: "Brisk walking or more. Harder exercise counts double."). It isn't true for this rule: swimming and cycling count once however hard they are. English signed: "From your recorded workouts. Running and interval training count double."

## 3. A workout left running

**A recording of more than 8 hours is left out completely.** Up to and including 8 hours, it counts in full.

- **Why not a limit ("count the first 3 hours"):** 150 minutes already give all 5 points. A forgotten watch would still get full points, so a limit changes nothing.
- **Why 8:** a hike or ride of 5 to 6 hours stays, with room to spare. I found no published limit: **8 is my judgement.**
- **"Left out" means as if it weren't there:** no minutes and no strength day. For strength, the person can still answer in the weekly review, and that answer wins.
- **Leave it out before recordings of the same workout are merged.** The reader starts from the longest one, so a forgotten 10-hour recording could otherwise swallow a real workout inside it.
- Use the length without pauses, as the reader already does.

**Accepted:** a real tour of more than 8 hours gives no active minutes (its steps still count), and a workout forgotten for 3 hours counts too much. Both are rare, and it is at most 5 points for a week.

**For the Activity page, English signed:** "Workouts longer than 8 hours aren't counted." No message to the person about a single workout.

## 4. For the spec

6.1 (sources, kinds, "only if it raises the result", 8 hours), 6.4 (no automatic 0), section 5 (steps and active minutes get separate rows), section 11 (the 8 hours; both 28-day values go) and section 13 (the open items below) change in the same pull request, with test cases for each condition above. Test: with everything else the same, the Activity result with active minutes is never below the result without them.

## 5. The physician must confirm, before anyone outside the team

1. Running and interval training double, all others once, for every age.
2. Every recorded walk counts, without knowing the speed.
3. Wheelchair activity counts once, or some of it double.
4. **May recorded workouts only raise the Activity result?** Someone who records everything and stops exercising then doesn't see it there. (Replaces the 28 days.)
5. The 8 hours.
6. The 10 minutes for a strength day (already open), and that a week without an answer and without a recorded strength day is left out, not 0.

## 6. Check of Hirao's scoring part, 27 Dec 2026

Read: scoring spec 5, 6.1, 6.4, 11 to 13, `workoutInputs.ts` with its tests, the config and `signOffGate.ts`. No test was run. **It follows this ruling.** No score uses it yet.

### 6.1 Hirao's choices: all accepted

1. **Today's workout counts from tomorrow: yes,** for active minutes, as for steps. The Activity page must say so, or people think that their workout was lost. English signed: "Today's workouts count from tomorrow."
2. **A strength week that couldn't be read completely is "not answered", never 0: yes,** also when some strength days were seen in it. We don't know the rest, and a number that is too low would be unfair. The person's own answer still counts.
3. **Strength under 10 minutes doesn't hide the weekly question: yes.** No longer needed: the question is never hidden (6.3).
4. **Two workouts that overlap by less than half stay two, and shared minutes count once, for strength first, then for the kind that counts more: yes.** Nothing counts twice, and the person gets the better of the two kinds.

### 6.2 Findings

| # | How serious | Where | What |
|---|---|---|---|
| 1 | **High: before recorded strength reaches the score** | [Weekly review](../design/weekly-review.md), "Shown only to users without automatic strength workouts"; architecture 5.3.4, H3; `strength_days` is `null` "when not asked" | The person's own answer always wins, but someone with one recorded strength day in 28 days is never asked. They can't add their Pilates or home exercise, or correct a wrong or left-out recording, and a week can become 0. **Ask everyone.** The recorded days may be shown as information, never filled in. Skipped: the recorded days count, as now. Kataoka and Halimat decide how it looks |
| 2 | **Medium: Kataoka decides, the physician sees it** | Spec 6.1, "So a first workout never lowers the score on the day it is recorded" | True for that day, but it can happen the next day. Example: all other Activity parts full, then one recorded walk of 20 minutes. Activity goes from 15 of 15 to 10.7 of 15. It follows from the 28-day rule, so it isn't a mistake in the code. The spec should say it openly. A milder rule would be to measure only from the second workout in 28 days |
| 3 | **Must be done before 2a is used** | `workoutKinds.ts` line 159 and `workouts.ts` in `platform-health` | In this branch, paragliding is still "sport", and the reader doesn't leave out recordings over 8 hours yet. Test 44 (then 39) in the spec describes it, but the filter isn't there |
| 4 | Low | `workouts.ts`, `toWorkout` | The day of a workout starts at midnight, while spec 5 says that days start at 04:00. For a workout at 01:00 this moves it by one day. Fine if steps do the same; then the spec should say so |

**Findings 1 and 2 are answered** by Kataoka's two rules of the same day: section 2 and 6.3. `signOffGate.ts` and spec 13, item 15 (then 14), must follow the new section 5.

### 6.3 The weekly strength question: accepted

**Everyone is asked each week. Recorded days are shown as information, never filled in. The answer wins, also 0. If it is skipped, the recorded days count. Without both, the week is "not answered": the automatic 0 goes.**

- **Why this can be defended:** the watch doesn't see push-ups at home, so "nothing recorded" isn't "nothing done". And everyone can now correct what was recorded.
- **Accepted trade-off:** someone who skips the question in weeks without strength can look better than they are. This is already so for everyone without a watch.
- **Conditions:** the setup answer is saved for everyone too (architecture 5.3.4, H2 leaves out people with recorded strength; that exception goes). At least 2 weeks are still needed. No reminder because of a skipped question.

**The line in the review, corrected and signed:**

| When | English |
|---|---|
| Question about this week | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} this week. Include any days you didn't record. |
| Question about last week | Your recorded workouts show strength exercise on {days, plural, one {# day} other {# days}} last week. Include any days you didn't record. |

- **Why the second sentence:** otherwise people may think that the answer is already given, or copy the number.
- **No line at 0 days, or when the week couldn't be read completely.** Never "0 days". Only days with at least 10 minutes are in the number.
- If strength was also logged by voice, show one line with each day once, not two numbers. Its words come to me when that is built.

### 6.4 Comparing at 2 decimals: accepted

Section 2 first said "before rounding". Hirao compares the points at 2 decimals, as the score adds them up, before the result is rounded to whole points. **Accepted, 27 Dec 2026:** with completely unrounded values, rounding afterwards could still lower the result by 0.01 in rare cases. His way keeps the rule exactly: the Activity result with active minutes is never below the result without them.
