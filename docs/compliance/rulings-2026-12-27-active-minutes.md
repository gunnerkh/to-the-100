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

## 2. "At least 4 days with data"

**Yes: for active minutes, the 28 days replace it. Steps keep their 4 days.**

- **Why:** a day without steps usually means a missing phone or watch. A day without a workout is normal. Two workouts a week can be enough: the WHO target is per week, and bouts of any length count ([WHO 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/)). In a study of about 90,000 people, activity packed into 1 or 2 days went with a similarly lower heart risk as activity spread over the week ([JAMA 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10354673)). It shows a link, not a cause.

**Conditions**
1. **Only a workout that counts for active minutes (section 1) starts the 28 days.** Otherwise someone who records only strength or yoga would get 0 of 5 points for being active.
2. **No access is never 0.** If workouts can't be read (permission or health information off), the part isn't measured.
3. **After "Delete my health information",** the part isn't measured until 7 full days can be read again. Before that, part of the week is unknown, not empty.
4. No minimum length for active minutes. The 10 minutes are only for strength days.

## 3. A workout left running

**A recording of more than 8 hours is left out completely.** Up to and including 8 hours, it counts in full.

- **Why not a limit ("count the first 3 hours"):** 150 minutes already give all 5 points. A forgotten watch would still get full points, so a limit changes nothing.
- **Why 8:** a hike or ride of 5 to 6 hours stays, with room to spare. I found no published limit: **8 is my judgement.**
- **"Left out" means as if it weren't there:** no minutes, no start of the 28 days, no strength day. For strength, the person can still answer in the weekly review, and that answer wins.
- **Leave it out before recordings of the same workout are merged.** The reader starts from the longest one, so a forgotten 10-hour recording could otherwise swallow a real workout inside it.
- Use the length without pauses, as the reader already does.

**Accepted:** a real tour of more than 8 hours gives no active minutes (its steps still count), and a workout forgotten for 3 hours counts too much. Both are rare, and it is at most 5 points for a week.

**For the Activity page, English signed:** "Workouts longer than 8 hours aren't counted." No message to the person about a single workout.

## 4. For the spec

6.1 (sources, kinds, 28 days, 8 hours), section 5 (steps and active minutes get separate rows), section 11 (the 28 days and the 8 hours in the config) and section 13 (the open items below) change in the same pull request, with test cases for each condition above.

## 5. The physician must confirm, before anyone outside the team

1. Running and interval training double, all others once, for every age.
2. Every recorded walk counts, without knowing the speed.
3. Wheelchair activity counts once, or some of it double.
4. The 28 days, also that someone who stops can have 0 of 5 points until they end.
5. The 8 hours.
6. The 10 minutes for a strength day (already open).
