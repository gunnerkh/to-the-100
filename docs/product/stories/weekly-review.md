# User stories: weekly review and focus (PRD F5, P0)

| | |
|---|---|
| Status | Draft 0.1, 30 Nov 2026 (Kataoka) |
| Based on | [PRD F5](../prd.md#f5-weekly-review-and-focus-p0), [weekly review design](../../design/weekly-review.md), [paywall 1 and 3.6](../../design/paywall.md#1-what-is-paid-and-what-is-free), [notifications](../../design/notifications.md), [scoring spec 5, 6, 9](../../scoring/scoring-spec.md) |
| Build spec | Halimat is finishing the weekly review build spec 1.0 in parallel. These stories describe **behaviour only**. Where they say **(align with Halimat's 1.0)**, her spec wins on layout, wording, order and component details; tell Kataoka if it changes a behaviour below |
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
- The review can also be opened from Progress (align with Halimat's 1.0 for the entry point).
- After the review is saved, the Home review card goes away for that week.

## WR2. See my week in a few seconds

As a user, I want a short, kind look at my week, so that I feel rewarded for what went well.

Acceptance criteria:
- Step 1 is always first and shows: this week's score with the change from last week in neutral words ("3 higher than last week"); up to two "What went well" lines from real data; this week's focus result ("4 of 5 days") if a focus was set.
- Score display follows the [score display rules](../../design/score-display-rules.md): a user with fewer than 6 areas sees "X of 11" and "Building your score", never a number.
- No data this week: "A quiet week. That's okay." and the review moves on to the questions.
- Quit mode: adds "Smoke-free days: N of 7".
- Nothing on this step is negative, medical or a warning (copy checklist in [design foundations](../../design/README.md)).

## WR3. One personal insight (Plus)

As a Plus user, I want one thing the app noticed about my week, so that I learn what helps me.

Acceptance criteria:
- Plus, free-month and family users see at most one "One thing we noticed" line, drawn from their own data.
- No insight when there isn't enough data, in the first review, or when the only possible insight is negative or medical.
- Free users never see the insight. On review day they may see the one-line "Personal insights" teaser, at most once a month; tapping it opens the paywall ([paywall 3.6](../../design/paywall.md)).
- Insight rules and wording are reviewed by Dr. Fatima before build (align with Halimat's 1.0 for the teaser's place).

## WR4. Answer this week's questions quickly

As a user, I want only the 2-4 questions that apply to me, so that the review takes under a minute.

Acceptance criteria:
- Asked of everyone: days with a real conversation with someone I care about, then "Mostly in person or by phone?"; hours sitting outside work and hours of TV or videos (half hours; no device data is used).
- Strength days: only for users without automatic strength workouts from Health.
- Cigarettes a day: only for smokers not in quit mode. If lower than last time, a soft offer "You're smoking less. Want a quit plan?" that can be ignored.
- "Any days we missed?": only for users with fewer than 4 check-ins this week, listing the missed days with quick food and drinks taps. In the first review, only days since onboarding count.
- "Your typical day": first review only.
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
- "Save my week" saves the review; the Home focus card shows the new focus straight away.
- Closing line "See you next [review day]." (in the confirmation toast at 150% text and up).

## WR8. Stop and come back, or skip it

As a busy user, I want to close the review halfway or skip it, without losing anything or being chased.

Acceptance criteria:
- Answers save as the user goes; closing halfway keeps them, and opening the review again continues where they stopped (align with Halimat's 1.0 for the exact resume point).
- A skipped review's questions move into the next daily check-ins, one per day, as a small extra card.
- No review reminder after the second day.
- Works fully offline; answers sync later (last change wins per answer, as for check-ins; Gunduz to confirm the table).

## WR9. First review

As a new user, I want my first review to be short and still worth doing.

Acceptance criteria:
- With a score number: "Your first week · here's your baseline", the ring with no trend, "What went well" only if there is data, the focus result if a focus was chosen in onboarding.
- With fewer than 6 areas: "X of 11" and "Building your score · add N more areas", same strings as Home.
- No insight, no WHO-5, no quarterly block. "Your typical day" is added to step 2.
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

---

## Done for the feature
- WR1-WR10 pass on an iPhone and an Android phone (simulators until the developer accounts exist).
- Unit tests for who sees which question, the day 1-2 rule, the monthly and quarterly schedule and the skipped-review carry-over.
- Maestro flows (tag `weeklyReview`): normal week, first review, monthly (weight only until the WHO-5 licence), skipped and resumed, 200% text in Azerbaijani.
- Event `weekly_review_completed` for the completion metric (no answers in the event).
- Hirao approves; local checks pass.

## Open
1. Halimat's build spec 1.0 may change wording, order or resume details marked above; Kataoka updates these stories when it merges.
2. Where in Progress the review opens from, and whether past reviews are listed in v1 (keep to the PRD F12 Progress list; anything more goes to "Coming soon").
