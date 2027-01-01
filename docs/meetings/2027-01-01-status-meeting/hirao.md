# Hirao, Tech Lead: report for 1 January 2027

I read the code on `main` at 71587726 and the unmerged branches. I ran no tests. "(doc)" means I only read it in a document. Estimates are my judgement.

## 1. Done since 27 December

- **Score:** saved readings count (#591, #595). Food carries over for 14 days (#615). Activity needs the wheelchair answer (#620). Blood sugar can be left out (#616).
- **Score history:** past scores follow deletions and late readings (#606), and the code that writes them has its own file (#643).
- **Database start-up:** RF-253 is fixed (#619). If the phone's data can't be read, the person can start again.
- **Agreement inside every save:** RF-250, all five parts (#627, #639 to #642).

## 2. Plan steps 2 to 6

**The main correction: the app still asks the phone only for steps and sleep.** Weight, workouts, height and blood pressure have readers, but no permission is requested. So no weight can arrive from the health app today, although #603 is merged.

| Piece | State in code | Missing |
|---|---|---|
| 2a | Readers merged. Scoring rules in #598, not used yet | Permissions, workouts in the score, strength line, Activity page, filling in the profile. I found no founder's yes to the pictures |
| 2b | Built, switched off (C1 to D2) | Part E: permission, policy lines, signatures |
| 2c, 2d, 2e, 2f, 2g, 2h | Merged | Signatures for 2d (blood sugar), 2f and 2g. 2e shows only steps and sleep |
| 2i | Storage, sync and screens merged | Permission, and how to ask people who are already connected |
| 2j | Not started; no page in the code | All of it. Needs the founder's yes to the pictures and to Android testing |
| 3 | Not started. Past weeks is a list that can't be opened | Chart, badges, activities and people, new phone, links. RF-203 is fixed in a branch |
| 4 | Server has a plan table and AI limits | Everything a person sees; RF-172 |
| 5 | Server PR 1 of the Family plan only. The tab is a placeholder | Invites, overview, cheers, all screens, family plan |
| 6 | Server function has a lab report kind (seen in its tests) | Reader on the phone, screens, full check |

**Working days left** (team days, one step after another, weekends included as until now):

| | Step 2 | Step 3 | Step 4 | Step 5 | Lab photo | Findings below | Full check | Total |
|---|---|---|---|---|---|---|---|---|
| Likely | 3 | 5 | 5 | 13 | 1 | 4 | 3 | **34, about 4 Feb** |
| Late | 6 | 9 | 9 | 24 | 3 | 7 | 7 | **65, about 7 Mar** |

- **Basis:** the plan's sizes, at about 2.5 estimated days a day for Sulaman and 1.6 for Gunduz. That is my rough count of step 2 since 27 December, when much time went to the engineering audit. Late is about half that pace.
- **Not included:** waiting for signatures, accounts or the founder, and part E of 2b. The old plan said 28 January, late 23 February.

## 3. Open findings (59)

- **Before anyone outside the team:** RF-193 (physician), RF-159, RF-185, RF-189, RF-212, RF-214, RF-221, RF-239, RF-240, RF-241, RF-254, RF-255, RF-257, RF-275. I add RF-151, RF-153, RF-166 and RF-188. Also the rest of RF-289, which counts as partly fixed.
- **Before accounts:** RF-267 (part 3 is missing), RF-194, RF-246, RF-256, RF-258, RF-199, RF-268. RF-246 already blocks outside builds. If testers get accounts, both lists come first.
- **Before one feature:** AI reading RF-172, RF-195. Family RF-110, RF-259, RF-271. Public launch RF-200.
- **Fixed in the five small branches, not merged:** RF-203, 213, 220, 224, 230, 232, 243, 244, 260, 262, 274, 280. The branches also add three open ones: RF-290 (before accounts), RF-291 and RF-295 (before outsiders).
- **Can wait:** RF-59, 96, 163 (check on a real phone), 170, 171, 187, 202, 215, 218, 222, 229, 269, 273, 287, 288, 293.

**Three main risks**
1. Family is the largest and least certain step, and only its first server part exists.
2. Health data has never met a real phone in this plan. Switching on weight and workouts is where surprises will show.
3. The default AI model is still `gemini-2.5-flash`. Its listed retirement date, 20 October 2026 (doc), has passed.

**Wrong documents:** the status page and section 1 of the feature plan (state of 27 December); the RF-23 row (its Home trend is merged); the scoring spec's 28-day strength rule, until #598 merges.

## 4. Next

1. Finish step 2: after #598, one pull request each for weight and workouts, with permission, texts and the question to connected people.
2. RF-212 with RF-214, then RF-254 with RF-255 (mine, about 3.5 days, late 6).
3. 2j, starting with the half-day Android trial.

**From the founder:** a yes to the strength and Activity pictures, and to the 2j pictures and an Android emulator or phone. **From Dr. Fatima and Halimat:** the texts for RF-255, and how we ask connected people for more data. **From Gunduz:** RF-267 part 3 first.
