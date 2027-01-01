# Malik (QA): what is tested, and what isn't

**Short answer:** the logic is tested well, and GitHub is green. The app as a person uses it is behind: 12 of the 16 features changed after their last simulator walk-through. I ran nothing today. **[code]** = read in code or git, **[PR]** = taken from the pull request's own text, **[doc]** = from a document.

## 1. Done since 27 December

| How | State |
|---|---|
| Automated tests | 472 test files, plus 54 database test files **[code]**. PR 598's newest version: 44 of 44 tasks at 22:53 (from the brief) |
| GitHub's seven jobs | All seven green on `main` at 71587726 (read on GitHub today). They run on every PR |
| Two phones | Simulated: two phone databases against a real test server, 53 written cases, plus the restore rehearsal in two forms **[code]**. Never two real phones |
| Simulator, everything | Last on **26 Dec**: 57 of 58 walk-throughs passed, the last one after a test correction (#562); then 25 for Areas to add (#570) **[PR]** |
| Simulator, single parts | Tobacco, weights, readings list, Connected data, alcohol questions, weights from the health app (#578, #584, #596, #597, #607, #603). By hand with pictures: calendar, blood sugar, blood pressure (#612, #616, #634) **[PR]** |

## 2. Not finished

**Walk-throughs per feature** (last run against later changes in each feature's screen folders **[code, PR]**; some changes are small):
- **Changed since their last walk-through (12):** F1, F2, F3, F4, F5, F6, F7, F8, F9, F11, F12, F15. Most urgent: F3 check-in, F5 weekly review, F9 quit plan, F7 readings and F4 meals, because RF-250 (#627, #639 to #642) changed how they save.
- **Up to date (2):** F16 reminders; F13 Need help (only an import moved since).
- **Nothing to walk through (2):** F10 Family, F14 subscriptions. No screens yet.
- 15 merged PRs say "not on a simulator" (588, 595, 613, 615, 619, 620, 627, 629, 635, 636, 640 to 644), and so does 645.

**Not tested anywhere:** any real phone; VoiceOver and TalkBack; real Apple Health or Health Connect data; a hosted server; real AI reading; real purchases. **Android:** last emulator run on record is 11-12 December **[doc]**, before the new look. I found no later run.

**My remaining days before real phones: about 5, slow case 8** (my judgement). Catch-up run now 1; one run after each of steps 3 to 6, 2 in total; full check in three languages, large text and dark mode 2. Basis: two timed walk-throughs took 3 and 4 minutes, and there are 105 files, so one English pass is 5 to 7 hours of simulator time. Not included: others' fixes, waiting for features, Android.

## 3. Risks, register and documents

1. **Saving changed almost everywhere on 1 January** and I found no simulator run of it.
2. **Android is unknown.** Its faults will arrive late.
3. **Screen readers were never heard.** RF-186 rests on code only.

**Register: the status line is right.** 286 rows: 11 verified, 189 fixed, 18 partly, 4 done, 3 in progress, 59 open, 2 closed. **The severity line above it is old:** it says 104 P1 and 82 P2; the rows give 4 P0, 122 P1, 132 P2, 27 P3 and one without.

**22 rows compared with the code (by reading, not by test). No wrong status found.**
- Still open, correct (13): RF-96, 110, 151, 153, 171, 188, 195, 218, 221, 232, 257, 274, 288.
- Fixed, the code is there (8): RF-176, 191, 249, 261, 270, 278, 279, 286. Partly fixed, correct (1): RF-28.
- **Row texts to correct:** RF-151 names an old file; the Back code is now in `EntryFlow.tsx`, and two newer screens use the same pattern. RF-208 says its walk-through hasn't run; it passed on 26 December (#564).
- RF-175 and RF-176 still wait for my simulator check. RF-195: the default AI model is past its listed end date (20 October 2026).

**Out of date:**
- `docs/qa/e2e.md`: says tobacco, readings list and Connected data never ran (they passed), and section 6 says no walk-through ever ran.
- `docs/process/status.md`: 230 rows and 37 open; now 286 and 59.
- `docs/qa/internal-test-*` and `device-run-*`: plans for the December Android test that didn't happen; only small edits since.
- `docs/qa/f7-test-plan.md`: last changed 26 December, before the readings list, calendar and blood sugar choice.

## 4. Next

1. Catch-up run on the iPhone simulator after 598 and 645 merge: saving first, then RF-175 and RF-176.
2. Correct `e2e.md` and the two register rows; give Kataoka the new severity counts.
3. One Android emulator run of the main flows.

**I need:** from the founder, a yes to the catch-up run and to an Android emulator (decision 85: iPhone simulator only). From the team, one day with the Mac free. From Sulaman and Gunduz, a simulator look before merging any change to a screen or to saving.
