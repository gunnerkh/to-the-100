# Status meeting, 1 January 2027: minutes

Chair: Kataoka. Asked for by the founder. Reports: [Dr. Fatima](2027-01-01-status-meeting/fatima.md), [Gunduz](2027-01-01-status-meeting/gunduz.md), [Halimat](2027-01-01-status-meeting/halimat.md), [Hirao](2027-01-01-status-meeting/hirao.md), [Malik](2027-01-01-status-meeting/malik.md), [Seima](2027-01-01-status-meeting/seima.md), [Sulaman](2027-01-01-status-meeting/sulaman.md). They read the code and documents; nobody ran the app for this meeting.

## The short answer

1. **13 of the 16 features can be used in team builds;** 10 of them still have gaps. Meal reading uses a test reader. Family and subscriptions have no screens yet.
2. **Step 2 is not finished.** Most of it is merged, but the app still asks the phone only for steps and sleep.
3. **Ready for real phones: likely Thu 4 February, late Sun 7 March.** This is an estimate, not a promise.
4. **Nobody outside the team can get the app yet.** No advisor, lawyer or native reviewer has approved anything.
5. **Most urgent for you:** don't send the lawyer files yet, and sign the two advisors.

## The 16 features today

"Works" means built and connected in the code. 12 features changed after their last full try-out on the simulator.

| Feature | State | What is missing |
|---|---|---|
| F1 Setup | Works with gaps | Profile filled in from the health app; a shorter return on a new phone |
| F2 Home | Works with gaps | Family card, Extras |
| F3 Check-in | Works with gaps | Drink pictures |
| F4 Snap or say | **Prepared, not connected** | A real AI service; saving activities and time with people |
| F5 Weekly review | Works with gaps | Personal insights. Wellbeing questions stay off (your decision) |
| F6 Health data | Works with gaps: steps and sleep only | Workouts, weight and blood pressure are prepared, not connected |
| F7 Health numbers | Works with gaps | Lab photo |
| F8 Area pages | Works with gaps | Source links, pregnancy line |
| F9 Quit plan | Works | Nothing for now |
| F10 Family | **Nothing yet** for a person | All screens and most of the server |
| F11 Extras | Works with gaps: ticks on Sundays | Badges, a setting for other days |
| F12 Progress | Works with gaps | Chart, opening a past week |
| F13 Need help | Works | Nothing to build. Helplines must be checked by the advisor |
| F14 Subscriptions | **Nothing yet** for a person | All screens and purchases |
| F15 Privacy, account | Works with gaps | Final policy and terms, support address |
| F16 Reminders | Works | Nothing for now |

## What is left, and the dates

Team working days, one step after another, weekends included. Day 1 is 2 January.

| Step | Days: likely / late | Done: likely | Done: late |
|---|---|---|---|
| 2. Health data | 3 / 6 | Mon 4 Jan | Thu 7 Jan |
| 3. Progress and Extras | 5 / 9 | Sat 9 Jan | Sat 16 Jan |
| 4. Subscriptions, no real buying | 5 / 9 | Thu 14 Jan | Mon 25 Jan |
| 5. Family | 13 / 24 | Wed 27 Jan | Thu 18 Feb |
| 6. Lab photos | 1 / 3 | Thu 28 Jan | Sun 21 Feb |
| Known faults | 4 / 7 | Mon 1 Feb | Sun 28 Feb |
| Full check and fixes | 3 / 7 | **Thu 4 Feb** | **Sun 7 Mar** |
| **Total** | **34 / 65** | | |

- **Why not 22 January?** Sulaman's date is right for Sulaman's own work (54 days at about 2.6 a day). It leaves out waiting for Family's server and the full check.
- **Why I keep Hirao's dates:** two small things are not in them: test runs after each step (2 days) and reading text from lab photos on the phone (up to 1 day). But faults can partly be fixed beside the features, which saves about as much.
- **Not in the dates:** waiting for your answers, advisors, lawyers, native reviewers, accounts, the hosted server, switching on blood pressure, and Android testing. I assume you answer about pictures the same day.
- The old dates were 28 January and 23 February.

## Order of work, 2 to 15 January

| When | Who | What |
|---|---|---|
| First | Main session | Merge 598 when all checks pass, then the five small fixes (645 was merged during the meeting) |
| Right after these | Malik | **Catch-up run on the iPhone simulator, 1 day.** Saving first: check-in, weekly review, quit plan, readings, meals. Then RF-175, RF-176 and the rest. The Mac must be free |
| To 4 Jan | Halimat; Sulaman | Pictures of the strength line and Activity page. Sulaman fixes RF-241 first, then connects workouts, weight and profile |
| To 4 Jan | Dr. Fatima, Hirao; Seima | Correct the lawyer files. Seima: second package for the native reviewers |
| To 4 Jan | Hirao | Short designs for step 3; add the missing sign-offs to the release check. Then RF-212, RF-214, RF-254, RF-255 |
| From 2 Jan | Gunduz | RF-267, RF-256, RF-258, RF-246. Then the server parts of steps 3 and 4, then Family |
| 5 to 9 Jan | Halimat, Sulaman | Step 3: chart, past week, badges. Pictures come before building |
| 10 to 14 Jan | Sulaman, Gunduz | Step 4: plan page, limits, insights |
| From 15 Jan | Gunduz, Sulaman | Family |

All faults have a place in the [feature plan, section 4](../process/feature-plan-2026-12-26.md#4-open-findings).

## Settled between the reports

- **Faults: 59 are open.** The five small fixes close 12 and add 3, so about 50 remain. Gunduz, not Sulaman, takes RF-256.
- **RF-218 and RF-222:** Halimat wants them first, Hirao says they can wait. They go into step 3.
- **New health data:** separate pull requests, but the person gets one permission question for all of it.
- **Malik's catch-up run needs no new yes:** decision 85 allows the iPhone simulator.
- **Badges, my proposal:** you get an Extra's badge the first time you tick it that week. Home shows this week's badges and on how many days you ticked. A new week starts empty; past weeks keep theirs. Removing the tick removes it. No points, levels, streaks, reminders or "missed". It fits the PRD. Halimat draws it now, and you decide with the pictures.

## What only you can decide or do, most urgent first

| | Question | I recommend | By |
|---|---|---|---|
| 1 | **Were the lawyer files, the review package of 28 December or batch 22 already sent? When?** | Lawyer files: wait for the corrected ones, and tell us if they went out. Native review: send the package now without batch 13 rows 23-30, then batch 22 | Now |
| 2 | **Will you sign both advisors and hire the lawyers?** | Yes. The crisis texts need about 6 weeks: signed on 4 January means about 15 February | Mon 4 Jan |
| 3 | **Do we drop 1 February (beta) and 2 March (launch)?** | Yes. New dates after the first real-phone test | Mon 4 Jan |
| 4 | **Are the Health Connect pictures right, and may we use an Android emulator?** | Yes to both. It is free, and Android has not been tried since 12 December | Was 29 Dec |
| 5 | **May we remove the three setup questions nothing uses?** | Yes, all three | Was 30 Dec |
| 6 | **Are the strength and Activity pictures right?** | Look at them the day they come; workouts wait for this | When ready |
| 7 | **Can you arrange the accounts?** Staging password, email service, AI account and model, Apple and Google | Staging password first. The AI model set today is past its listed end date | Start Mon 4 Jan |

## Not yet

- **Don't send** the lawyer files: attachments A, B and D have mistakes. Don't send native-review batches 1-4, 8, 9 or 11, or batch 13 rows 23-30.
- **No build for anyone outside the team,** and no real personal data on a hosted server.
- **No new health permission** before RF-241 is fixed. Blood pressure from the health app stays off until the physician and lawyers sign.
- **No real-phone tests before the features are done** (decision 88).
