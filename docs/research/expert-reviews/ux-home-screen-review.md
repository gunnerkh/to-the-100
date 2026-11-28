# UX review: Home screen

## Verdict

The home screen gets the big things right: one score, an honest "Building your baseline" week, a single weekly focus and one primary button. Most of what makes it feel complex is duplication and labelling. It has two kinds of badge and five levels. Check-in has three entry points (a row, a button and a tab), and every empty row carries a "Not measured yet +" link. Cut those and move Today above the focus card, and the two-screen home stays simple without losing anything.

## Recommended layout

**First screen**

1. **Header.** Shows "Good evening, Leyla" and the date. Remove the bell: with one nudge a day there is nothing for an inbox, and buddy news already shows as a dot on the Family tab.
2. **Score card.** A ring with "68" and "out of 100" written underneath. To the right are "Your To-the-100 score", a trend line, and "8 of 11 areas measured · How it works". The whole card opens "How your score works". The ring is one brand colour, never coloured by value.
3. **Today card.** Rows with ticks and text: "Check-in · 3 quick questions" (or "Done ✓"), "Sleep · 7 h 10 min ✓", "Steps · 6,240 of 8,000". Below them, a primary "Start check-in" button and a full-width secondary "Snap or say a meal" button. Delete the small camera icon from the header.
4. **This week's focus.** "Walk 20 min after lunch", a "3 of 5 days" bar, and "Change".

**Below the fold**

5. **Your areas.** Four group cards. Each pillar row shows an icon, a name and a level word. Groups have no badge of their own.
6. **Areas to add.** One card: "3 areas not measured yet · they don't lower your score". It offers one suggestion at a time and has "Not now".
7. **Buddy.** A cheer row, or the invite state.
8. **Extras this week.** Only the Extras the user chose, shown with labels ("Water · 4 days"). Hidden if they chose none.

**Review day:** the "Your week is ready · about 1 min" card goes directly under the score. It is the reward of the week, so it shouldn't sit at the bottom.

**Tab bar:** Home, Progress, Family, Me.

## Top changes

### Critical

**1. Cut the levels from five to three, and drop "Needs care".**
"Strong" and "Excellent" are both green, so they look identical and fail colour-blind users. An amber "Needs care" next to Smoke-free, Alcohol or Body reads as a verdict on the person. Use three words: **Getting started** (grey), **Good** (blue), **Great** (green with a check icon). The word is always shown, and colour is never the only cue. A current smoker's Smoke-free row shows "Quit plan →" instead of a level.

**2. Stop "Not measured yet" from feeling like homework.**
Four to six blue "+" links on day 1 turn Home into a to-do list. On unmeasured rows, show a quiet grey "—" with no link. Gather them into the single "Areas to add" card. Offer one suggestion at a time, easiest and most valuable first ("Add your blood pressure · 1 min"). "Not now" snoozes it for 2 weeks. Never show these in Today or in notifications.

### High

**3. Put Today above the focus card, with one way into the check-in.**
Today is the reason to open the app every day. At 200% text, the current order pushes "Start check-in" off the first screen. Keep one primary button plus "Snap or say a meal". Show the AI limit only when it applies ("2 left today", then "Upgrade for unlimited").

**4. Replace the Check-in tab with Progress.**
Check-in is an action, not a place, and the tab duplicates the Home button. A Progress tab holds score history, past weekly reviews and "why my score moved", which gives the trend a home without crowding Home.

**5. Remove the group badges.**
A badge on each group plus a badge on every pillar inside it is double grading.

**6. Write neutral wording for every trend direction.**
- Up: "3 higher than last week".
- Flat: "Same as last week".
- Down: "2 lower than last week · See why". No red, and no bare minus number.
- After missed days: "Welcome back". Never "you missed 3 days".

### Medium

**7. Make the one-pillar Health numbers group informative.**
Show it as "Blood pressure ✓ · Sugar — · Cholesterol —", the "know your numbers" row.

**8. Pillar detail leads with the next step.**
Order it as: level word, one sentence on what counts, the next-step button, then "11 of 15 points" and the sources in smaller text. Keep "Need help?" at the top of Mood, and add it to Me too.

**9. Keep the buddy row warm but private.**
Show only what the buddy chose to share, with preset cheers only. Two buddy updates at most on Home; the rest go in Family.

## States to design

| State | What Home shows |
|---|---|
| Day 1 | Score with "Building your baseline · day 1 of 7". Today shows the check-in only. The focus card reads "Pick this week's focus" with 3 suggestions. Areas to add stays collapsed. A soft buddy invite appears from day 3. |
| No check-in yet | The primary button. After 18:00 it reads "Still time for today's check-in". |
| All done today | Today collapses to "All done for today ✓" with sleep and steps. Focus moves up. A small tick animation, none when reduced motion is on. |
| Missed days | "Welcome back" and the normal Today card. Offer one optional "Fill in the last 2 days" link. Never list the misses. |
| No step data today | "No steps yet · check Health settings". It doesn't count against the ticks. |
| Review day | The review card under the score, kept until opened. |
| No buddy | "Walk together with family · Invite someone". It can be dismissed for good; the invite stays available in Family. |
| Quit mode | A Today row, "Smoke-free today?", with Yes and a gentle "I slipped". |
| Larger text, up to 200% | The score card stacks with the ring above the text and the number at least 44pt. Rows wrap and nothing truncates. Accept that the first screen ends at Today. |
| Japanese / Azerbaijani | Japanese: about 1.6 line-height, 17pt minimum, no all-caps. Azerbaijani: allow 30-40% more length, so "Fitness and strength" must wrap, not truncate. RTL isn't needed for the v1 languages, but use start/end alignment so it can come later. |

## Accessibility for ages 40-70

- 17-18pt body text and a 44-48pt score number. Support Dynamic Type and Android font scaling.
- Tap targets of at least 48pt, with whole rows tappable, not just a "+" or text link.
- Levels and ticks always come with words. Contrast at least 4.5:1; check the amber and blue text, which often fail.
- Progress bars carry their numbers as text.
- The screen reader reads the score as "Score 68 out of 100, 3 higher than last week".
- Reduced motion turns off the ring animation.

## Open questions for the founder

1. **Should the Check-in tab stay?** Recommended: no, replace it with Progress.
2. **How many levels?** Recommended: three, plus "—" for not measured.
3. **Keep the bell?** Recommended: remove it.
4. **Today or focus first?** Recommended: Today first.
5. **Where does the review card go?** Recommended: under the score on review day.
6. **Should a smoker see a level on Smoke-free?** Recommended: no, show "Quit plan →".
7. **Should the Extras section show when a user has none?** Recommended: hide it, and offer Extras in Me and the weekly review.
