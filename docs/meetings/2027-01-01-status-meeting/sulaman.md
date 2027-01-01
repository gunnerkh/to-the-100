# Sulaman: the phone app, 1 January 2027

Read in the code at 71587726. I ran nothing. Nothing has run on a real phone, or on Android lately. "Works" means built and connected in the code. There is no hosted server yet, so sign-in and sync work only against our local test server.

## 1. The 16 features today

"**Changed**" marks a row where the plan's table of 27 December is no longer true.

| | A person can | Off, hidden or missing |
|---|---|---|
| F1 Setup | Do all of setup, in 3 languages, now with our three alcohol questions (#607) **Changed** | Missing: filling in the profile from the health app; a short return on a new phone. Apple and Google sign-in say "unavailable" (no accounts). Three questions nothing uses are still asked |
| F2 Home | See score, Today, focus, areas, Areas to add, and "Check settings" (#597) **Changed** | Missing: Family card, Extras |
| F3 Check-in | Do all of it; drink sizes in words (#607) **Changed** | Missing: drink pictures |
| F4 Snap or say | Use it with a **test reader** in development builds. "Say" is the keyboard's dictation | No real AI reading yet. Activities and time with people are left out, and the app says so (#613) |
| F5 Weekly review | Do the review and choose a focus | WHO-5 off in all languages. Missing: personal insights |
| F6 Health data | Use **steps and sleep only**, and see them in Connected data (#597) **Changed** | Workouts, weight, blood pressure and profile details have readers, but the app asks permission for none. Weight storage and its Profile screen are built (#603), blood pressure too, switched off (#628, #634). Workouts don't reach the score |
| F7 Health numbers | Add a number for any date, see all, change, delete, leave blood sugar out; numbers count in the score (#595, #596, #612, #616) **Changed most** | Missing: lab photo |
| F8 Areas, How your score works | Read everything; sources are plain text | Missing: source links, pregnancy line |
| F9 Quit plan | Set or change a date, tap daily, slip, stop | Money saved and craving help: set for later |
| F10 Family | **Nothing.** The tab is hidden | All screens and the phone part |
| F11 Extras | Tick them in the check-in, on Sundays only | Missing: badges, and the setting for other days |
| F12 Progress | See score, past weeks, "Why my score moved" | Missing: chart; a past week can't be opened |
| F13 Need help | Open it from Me and Mood | All helplines are unverified; release builds show only the fallback |
| F14 Subscriptions | **Nothing** | Every screen and the purchases |
| F15 Privacy, account | Consent, app lock, export, both deletions, profile, language, help. New: start again if saved data can't be read (#619) **Changed** | Crash reports off without an address. Policy and terms rows hidden without web pages |
| F16 Reminders | Set both reminders and their times | Nothing to build for Version 1 |

**Cells in the plan that are wrong now:** F1 "our alcohol questions" missing; F2 "Check settings" missing; F3 "better words" missing; F6 Connected data missing (and weight and blood pressure are built, but off); F7 "today or yesterday", "doesn't reach the score" and all of "Missing" except the lab photo; F15 doesn't mention #619. Also incomplete: F11, ticks show on Sundays only.

**Most important:** much of step 2 is merged, but the app still takes in only steps and sleep.

## 2. Not finished: my days

In Hirao's plan days. Steps 3 to 6 are from the plan; step 2 is my estimate.

| Step | Days | Waits for |
|---|---|---|
| 2 | 4.25: workouts in permission, score and screens 2.5; profile from the health app 0.75; weight on 0.5; blood pressure on 0.5 | #598; founder's yes to the strength and Activity pictures; Android privacy text. Blood pressure: physician and counsel |
| 3 | 9.25 | Specs for chart and badges; designs for 3c and 3d |
| 4 | 9.5 | Gunduz's 4a; two gaps in the paywall spec |
| 5 | 23.25 | Gunduz's server part |
| 6 | 3 | 4e (RF-172) |
| **Total** | **49.25**, plus about 5 for findings (my guess) | |

**In calendar time:** in step 2 I finished about 13 plan days in 5 calendar days, beside the audit fixes. At that pace 54 days take **about 3 weeks, so around 22 January**, if nothing waits. Family's server will probably make it later. Step 2 by 2 January isn't possible.

## 3. Risks and open findings

1. **No real phone, no recent Android.** Health permissions, camera, share sheet (RF-185, P1; RF-166, RF-163) and screen readers are unproven.
2. **Before accounts:** RF-256, a waiting health deletion can get lost; RF-258, signing in during an unfinished deletion. RF-267 (P1, Gunduz): parts 1 and 2 are merged (#629, #630), part 3 on the phone is missing, so a number of drinks can still be lost between two phones.
3. **Before outsiders:** RF-254 and RF-255, damaged or empty storage isn't noticed; RF-241, a health reading can start just after health information is turned off (nothing is saved); RF-240, a question window stays over another page; RF-257, no Need help link on one error page; RF-221, the export doesn't mention hidden weight; RF-203, a missing alcohol answer is hidden.

**Release builds for outsiders are refused** while six entries in `signOffGate.ts` wait: five for signatures, one for a fix (RF-246). Other checks refuse too, for example for the unsigned phrase lists, the native review and the support address.

**Wrong documents:** the plan's section 1, step 2 states and dates; `status.md` "Now" (still says #596 is open and 2i waits).

## 4. Next

1. Finish step 2: workouts, then weight and profile, with one permission request for all of them.
2. RF-241 before any new health permission, then RF-256, RF-240 and RF-257.
3. Step 3: chart and past week, as soon as the spec is there.

**I need:** from the founder, a yes or no on the strength and Activity pictures once Halimat has them, on removing the three unused setup questions, and an Android emulator or phone. From Halimat, those pictures and the chart and badge specs. From Dr. Fatima, the Android privacy text. From Gunduz, the format of the Family server's answers early.
