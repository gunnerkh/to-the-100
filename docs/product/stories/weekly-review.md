# User stories: weekly review and focus (PRD F5, P0)

| | |
|---|---|
| Status | 0.5, 18 Dec 2026 (Kataoka, RF-112, #405 follow-up): WR12 drops `smokeFree.tellSomeone` from the one-offs and adds two criteria, `cravingPlan` only for vape-only and former users, and an area with no fitting idea is never suggested, never the fallback and not in "Choose an area" (weekly review design 8.2). 0.4, 18 Dec 2026 (Kataoka, RF-77): Open 3 closed with links (Hirao's H1-H8 in architecture 5.3.4, H9 in the build spec, Dr. Fatima's F1-F8 in the build spec); WR8 sync line matches H7 (per row, not per answer); build spec line no longer says 1.0 is in progress; after Dr. Fatima's #400 review, WR2's quit-mode line says "vape-free days" for vapers. Only the WHO-5 licence items stay open. 0.3, 4 Dec 2026 (Kataoka): WR11 linked to the focus detail spec (#184) and the counting rule (#187); WR12 (focus targets and the step idea) added. 0.2, 30 Nov 2026: aligned with Halimat's build spec 1.0 and the K1-K7 team decisions; WR11 (focus days) added |
| Based on | [PRD F5](../prd.md#f5-weekly-review-and-focus-p0), [weekly review design](../../design/weekly-review.md), [paywall 1 and 3.6](../../design/paywall.md#1-what-is-paid-and-what-is-free), [notifications](../../design/notifications.md), [scoring spec 5, 6, 9](../../scoring/scoring-spec.md) |
| Build spec | Halimat's [weekly review build spec 1.0](../../design/weekly-review.md). These stories describe **behaviour only**. Where they say **(align with Halimat's 1.0)**, her spec wins on layout, wording, order and component details; tell Kataoka if it changes a behaviour below |
| Owners | Sulaman (screens), Gunduz (sync of review answers), Malik (tests), Dr. Fatima (WHO-5 and insight wording), Seima (strings) |

**Why this matters.** The weekly review is the PRD's reason to come back each week (goal 3) and the only source for strength days, social days, sitting and TV. Success metric: review completion at 40% of weekly active users (PRD 13); it also drives weekly acted users, because it ends with next week's focus.

**Version 1 only.** Not in these stories, stays in "Coming soon": fitness tests (chair stand, walk test), past reviews beyond what Progress already lists, any review shared with a buddy, any WHO-5 result screen.

---

## WR1. Know when my review is ready

As a user, I want to be told on my review day that my week is ready, so that I remember to look back without being nagged.

Acceptance criteria:
- On the review day the user chose (onboarding 9a; Sat, Sun or Mon), Home shows the review card and the reminder "Your week is ready to look back on" is sent at 18:00 or the user's set time.
- The reminder is a user-set reminder: it doesn't count toward the one-nudge-a-day limit.
- If the review day is onboarding day 1 or 2, there is no review that week: no Home card, no reminder. The first review is the next review day.
- From onboarding day 3 the review runs as normal, also inside the baseline week and also when the score has no number yet.
- The review can also be opened from Progress → Past weekly reviews ("This week's review · Continue" while started and not saved).
- Opened but not saved: the Home card stays on review day and reads "Finish your weekly review" (team decision K1).
- After the review is saved, the Home review card goes away for that week.

## WR2. See my week in a few seconds

As a user, I want a short, kind look at my week, so that I feel rewarded for what went well.

Acceptance criteria:
- Step 1 is always first and shows: this week's score with the change from last week in neutral words ("3 higher than last week"); up to two "What went well" lines from real data; this week's focus result ("4 of 5 days") if a focus was set.
- Score display follows the [score display rules](../../design/score-display-rules.md): a user with fewer than 6 areas sees "X of 11" and "Building your score", never a number.
- No data this week: "A quiet week. That's okay." and the review moves on to the questions.
- Quit mode: "{n} smoke-free days this week" for smokers, "{n} vape-free days this week" for vapers ([vape quit-plan ruling 4](../../compliance/vape-quit-plan-ruling-2026-12-02.md#4-wording-limits-for-the-vaper-quit-plan-copy)), as the first "What went well" line; never "N of 7", which would read unanswered days as smoking days.
- Nothing on this step is negative, medical or a warning (copy checklist in [design foundations](../../design/README.md)).

## WR3. One personal insight (Plus)

As a Plus user, I want one thing the app noticed about my week, so that I learn what helps me.

Acceptance criteria:
- Plus, free-month and family users see at most one "One thing we noticed" line, drawn from their own data.
- No insight when there isn't enough data, in the first review, or when the only possible insight is negative or medical.
- Free users never see the insight. On review day they may see the one-line "Personal insights" teaser, at most once a month; tapping it opens the paywall ([paywall 3.6](../../design/paywall.md)).
- v1 has exactly three insight templates (weekly review 4.2, team decision K2): sleep on alcohol-free nights, sleep after active days, most active weekday. Each needs 14+ days of data and 3+ days per group; never causal words; never about mood, weight, health numbers or tobacco.
- Insight wording is reviewed by Dr. Fatima before it ships (F2). The teaser is a text link under "What went well".

## WR4. Answer this week's questions quickly

As a user, I want only the 2-4 questions that apply to me, so that the review takes under a minute.

Acceptance criteria:
- Asked of everyone: days with a real conversation with someone I care about, then "Mostly in person or by phone?"; hours sitting outside work and hours of TV or videos (half hours; no device data is used).
- Strength days: asked of everyone. If workouts from Health show strength exercise that week, a line says on how many days; nothing is filled in (27 Dec).
- Cigarettes a day: only for smokers not in quit mode. If lower than last time, a soft offer "You're smoking less. Want a quit plan?" that can be ignored.
- "Fill in other days this week?": only for users with fewer than 4 check-in days this week, listing up to 6 earlier days with quick food and drinks taps. In the first review, only days since onboarding count.
- "Your typical day": after "No" to the wheelchair question, whenever it hasn't been answered (normally the first review only).
- Sitting and TV use steppers with a typed value and "Same as last week" (team decision K3; range buttons only tested in the usability round).
- Steppers start empty ("—"); an untouched stepper is "not answered", never 0.
- Every question step has "Skip"; Back is allowed and shows the earlier answer.
- The step line says where the user is in words ("2 of 3"), not only with a bar.
- Answers feed the scoring engine as in the scoring spec (Fitness and strength, Family and friends, Activity sitting and TV, Smoke-free, Food for missed days).

## WR5. Monthly questions (WHO-5 and weight)

As a user, I want a few monthly questions about how I've felt, without being judged, so that my Mood area stays current.

Acceptance criteria:
- Shown in the first review of each month, never in the user's first review.
- WHO-5: five statements, one per screen, six answers each, official wording in each language, not shortened. The intro is a line on the first statement.
- Tapping an answer saves it and moves on (about 300 ms; instant with reduced motion). No Continue button. Back shows the earlier answer ticked.
- No result screen, no score, no alert, no message to anyone. The Mood area updates silently.
- **Need help:** a "Need help?" link under every WHO-5 question, the same for every answer. No WHO-5 answer ever opens Need help by itself ([need-help.md](../../design/need-help.md) rule 1, test T5).
- Weight: only for users without a smart scale; number pad or Skip. With "hide weight numbers" on, it shows only "Saved".
- WHO-5 can't ship until the WHO-5 licence is signed (founder, `docs/compliance/licence-requests.md`). Until then the monthly block shows weight only.

## WR6. Quarterly questions

As a user, I want a few slower-changing questions every 3 months, so that Purpose and Family and friends stay current.

Acceptance criteria:
- Every 13 weeks, counted from the first review.
- Purpose (two statements, four answers each); "How many people could you call in a crisis?"; "Are you part of a club, team, volunteer group, class or community that meets regularly?"; waist for users who added it.
- If the monthly and quarterly blocks fall in the same review, the quarterly block moves to the next week (never two long blocks at once).
- Step line in words, for example "Every 3 months · 1 of 4" (align with Halimat's 1.0).

## WR7. Choose next week's focus

As a user, I want to pick one small action for next week, so that I know what to do.

Acceptance criteria:
- Title "Next week's focus" (glossary G41); the review never says "goal".
- Three suggested actions from the area with the most points to gain, under "Ideas for [area]"; points are never mentioned. Plus "Keep this week's focus" and "Choose another area".
- Nothing is pre-selected. Saving or skipping without a choice keeps this week's focus.
- "Choose another area" lists only areas with data (team decision K4).
- "Save my week" saves the review; the Home focus card shows the new focus straight away with "Starts tomorrow"; the focus week starts the day after the review day (team decision K5).
- Closing line "Week saved. See you next [review day]." in the toast, at every text size.

## WR8. Stop and come back, or skip it

As a busy user, I want to close the review halfway or skip it, without losing anything or being chased.

Acceptance criteria:
- Answers save as the user goes; closing halfway keeps them, and opening the review again (Home "Finish your weekly review" or Progress) continues at the first screen not yet reached.
- A skipped review's questions move into the next daily check-ins, one per day, as a small extra card (weekly review 12.1; listed in daily check-in 2). This week's focus carries over as a copy (not built yet, RF-295: until then it ends on the review day, and Home says "Pick one small step for this week." from the next day).
- One review reminder, on review day only; never "You missed…".
- Works fully offline; answers sync later. The later save of the week's `weekly_answers` row wins as a whole (per row, as for check-ins), and `completed_at` syncs the done state between phones ([Hirao H5, H7, architecture 5.3.4](../../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao)).

## WR9. First review

As a new user, I want my first review to be short and still worth doing.

Acceptance criteria:
- With a score number: "Your first week · here's your baseline", the ring with no trend, "What went well" only if there is data, the focus result if a focus was chosen in onboarding.
- With fewer than 6 areas: "X of 11" and "Building your score · add N more areas", same strings as Home.
- No insight, no WHO-5, no quarterly block. "Your typical day" is added to step 2, after "No" to the wheelchair question.
- The quarterly count starts from this review.
- Target: under 1 minute.

## WR10. Easy to use at any age and text size

As a user aged 60+, I want to finish the review easily, with large text and a screen reader.

Acceptance criteria:
- Normal week under 1 minute; month with WHO-5 under 2 minutes; quarter under 4 minutes. A tester aged 60+ finishes a normal week in under 60 seconds.
- At 150% text and up, a step with two questions shows the second after the first is answered; long answer lists show "More answers below" until scrolled; nothing is cut off at 200% on 360 x 800 in Azerbaijani.
- Every control has a screen reader label; the step line is read in words.
- All strings exist in EN, AZ and JA and pass Seima's string checks; health wording through Dr. Fatima.
- Every element has a test ID under `weeklyReview.*` (e2e guide section 3), so Malik can write the Maestro flows.

## WR11. Count my focus days

As a user, I want my focus days to count without fuss, so that "3 of 5 days" is true.

Acceptance criteria (team decision K6, [weekly review](../../design/weekly-review.md#team-decisions)):
- A focus day is a check-in day (04:00-03:59 local) inside the focus week on which the action was done; each day counts once, from any source.
- Actions the phone can measure (steps, a walk, a night of 7-9 hours) count automatically when the data arrives. Every action also has a "Done today" button in focus detail.
- "Done today" can mark yesterday until 12:00 and can be undone the same day; no other past days.
- A counted day stays counted; focus progress never changes the score.
- Halimat specs focus detail; Hirao decides storage (weekly review H9). Sulaman builds it after the review screens.
- **Update 4 Dec 2026 (round 26):** the build spec is [focus detail](../../design/focus-detail.md) (#184); storage and the counting rule are in `core-scoring` (#187). Sulaman builds the screen and the Home focus card in round 26; Gunduz adds phone storage and sync. A one-off idea (target 1) shows no "Done today" once its day is counted (weekly review 8.1).
- Review day after "Save my week": no hand mark for the old focus's last day; steps still count automatically (focus detail K-c, accepted).
- Event `focus_day_counted` with only `source` (`tap` or `steps`) and `which` (`today` or `yesterday`), never the area or the action, for the weekly-acted-users metric (focus detail K-d, accepted; Hirao names it).

## WR12. Focus ideas that fit the week

As a user, I want focus ideas whose target makes sense, so that "1 of 1 day" means I did a one-time thing and "0 of 2 days" means a habit.

Acceptance criteria (Kataoka with Halimat, 4 Dec 2026, answering focus detail 14 K-a and K-b):
- **New automatic idea:** `activity.steps` "{steps} steps or more in a day", `checkType: automatic`, target 5, `minSteps` 7,000, `onlyWithoutWheelchair: true`. Counted from steps only; offered only after "No" to the wheelchair question, and never while health information is off (no step data). 7,000 sits below the full-points value on purpose (scoring 6.1).
- **One-off ideas (`tap`, target 1):** `smokeFree.smokeFreeHome`, `smokeFree.cravingPlan`, `healthNumbers.bookCheck`, `familyFriends.trySomething`, `purpose.lookForward`. Each is something done once. Weekly review 8.1 changes from "exactly one one-off" to "the one-offs in this list", and the content test checks this list. (`smokeFree.tellSomeone` was dropped by Dr. Fatima on 18 Dec 2026, #405: a social prompt about quitting, decision 62; [weekly review 8.2](../../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112).)
- **`cravingPlan` only where it fits:** `smokeFree.cravingPlan` is offered only when the tobacco answer is vape-only or former (former smokers and former vapers, including a finished quit plan); never to a never-smoker ([weekly review 8.2](../../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112)).
- **No dead-end areas (Kataoka, 18 Dec 2026):** an area with no fitting idea after the `ideasFor` filters (one-offs done in the last 4 focus weeks included) is never the suggested area, never the fallback, and is left out of "Choose an area". It comes back when an idea fits again ([weekly review 8.2](../../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112); [scoring spec 9](../../scoring/scoring-spec.md#9-weekly-focus)).
- **Habits, target 2 (`tap`):** `familyFriends.meetSomeone` and `alcohol.oneMoreFreeDay`. As one-offs they would vanish for 4 weeks after one use, which is wrong for a habit. Halimat rewords the alcohol idea to fit a count of days (for example "An alcohol-free day"); Dr. Fatima checks.
- **Not offered until F7 is built:** `healthNumbers.bloodPressure` and `healthNumbers.writeDown`. They need health-numbers entry, and 8.1 already holds back "get a reading" ideas for the usability round.
- No idea has `targetDays: 1` with `automatic` (the content test fails the build).
- Dr. Fatima signs off the new and changed wording and the 7,000 number before the strings go into `en.ts`; Seima then translates.
- Owners: Halimat (spec and 8.1 update), Dr. Fatima (check), Sulaman (library file, round 26 with focus detail), Malik (FD7 closed by the content test).

No founder decision is needed: the targets are content, inside decision 64's F5 scope.

---

## Done for the feature
- WR1-WR10 pass on an iPhone and an Android phone (simulators until the developer accounts exist).
- Unit tests for who sees which question, the day 1-2 rule, the monthly and quarterly schedule and the skipped-review carry-over.
- Maestro flows (tag `weeklyReview`): normal week, first review, monthly (weight only until the WHO-5 licence), skipped and resumed, 200% text in Azerbaijani.
- Event `weekly_review_completed` for the completion metric (no answers in the event).
- Hirao approves; local checks pass.

## Open
1. ~~Alignment with Halimat's 1.0.~~ Done (0.2). Where these stories and the build spec differ, the build spec wins on layout and wording.
2. ~~Where in Progress the review opens from.~~ Progress → Past weekly reviews, which PRD F12 already lists; nothing more in v1.
3. ~~Hirao's H1-H9 and Dr. Fatima's F1-F8 in the build spec.~~ **Answered.** H1-H8: Hirao, 30 Nov 2026, [architecture 5.3.4](../../architecture/architecture.md#534-weekly-review-data-decisions-h1-h8-and-the-check-in-done-time-30-nov-2026-hirao). H9: Hirao, 4 Dec 2026, [build spec open questions](../../design/weekly-review.md#open-questions) and architecture 5.3.6. F1-F8: Dr. Fatima, 30 Nov 2026, [her answers in the build spec](../../design/weekly-review.md#dr-fatimas-answers-f1-f8-30-nov-2026). The spec's interim rules are no longer needed.
4. **Still open: the WHO-5 licence** (founder, [licence requests](../../compliance/licence-requests.md)); until it is signed the monthly block shows weight only (WR5). Also from F1: the Azerbaijani WHO-5 authors' permission (Seima); WHO-5 stays off in AZ at launch.
