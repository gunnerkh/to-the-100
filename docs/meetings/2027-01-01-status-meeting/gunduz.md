# Gunduz: server, sync, AI reading, health readers, Family, subscriptions

Code claims: read on `main` (71587726). Days, founder items and past runs: from our documents. I ran nothing. Days are likely / worst case.

## 1. Done since 27 December

- **Server and sync:** restore from a backup (#594, #600, #601), sign-in without passwords (#602), consent with two phones (#588, #604), only changed fields are sent (#617, #623), safer sync (#622, #624, #631), limits (#633).
- **Export and deletion:** only complete files (#589), two-account test (#632), sync stops after account deletion (#626).
- **Health agreement inside every save (RF-250):** all five parts (#627, #639 to #642).
- **Health readers:** workouts, weight, profile details (#592), saved weight (#603), blood pressure (#609, #610, #625, #628).

## 2. Not finished

| Part | In the code | Missing | Days left |
|---|---|---|---|
| **Family (F10)** | Sharing rules on the server: consent per buddy, a link ends for both, health "no" stops sharing. Country and agreement versions | Names, invites, blocking, the overview, cheers, and every screen. The tab is hidden | Gunduz 8, Sulaman 18.25, Malik 2.5 (plan, minus what is built) |
| **Subscriptions (F14)** | Plan table, AI limits by plan, RevenueCat step in account deletion | Plan page, purchases, store events. The quota answer names the plan, but not its end date | Before store accounts: Gunduz 1.5, Sulaman 9.5. After: Gunduz 3.5, Sulaman 4. Family plan: 5 each. Plus Malik |
| **Lab photos** | Server reading of lab text, strict checks, unit conversion in code, storage | Camera screens, "Check what AI read", and **text recognition on the phone: no package for it is installed** | Sulaman 3, Gunduz 2 (plan says 1; my estimate) |
| **AI meal reading** | Full path, tested with a fake reader only | A real model, contract checks (all four still "to verify"), 50 photos, accuracy test. **We have no accuracy, speed or cost figures** | Gunduz 2 / 4, after the account and photos |
| **Health readers** | The app asks for steps and sleep only. Blood pressure is never called | Workouts in the score (open branch `active-minutes`), permissions, signatures | Mostly Sulaman |
| **Step 3, server part** | No place for time with people | Saving activities and people, return on a new phone | Gunduz 2.5 |

**Before a hosted server with accounts**

| Item | State | Gunduz, days |
|---|---|---|
| Server setup, sign-in email (RF-194), new keys on the server (RF-98; code is ready) | Waits for the staging password and an email service | 1.5 / 3 |
| Restore test on staging (G3) | Rehearsed locally only | 1 / 2 |
| RF-256, RF-258: unfinished deletions | Open | 1.75 (my estimate) |
| RF-267, part 3: drinks on two phones | Parts 1 and 2 merged. The phone doesn't send the new field yet | 1 (my estimate) |
| RF-159: access check of our own accounts | Open | 0.5 |
| RF-172: country in the AI agreement | Open; before AI text 1.0 and lab photos | 1.5 |
| RF-195: AI model | The default is still the model with a listed end date of 20 October 2026 | In the accuracy test |

Also open: RF-199, RF-246, RF-268, and the 1.0 agreement texts from counsel.

**Two phones:** the sync code of two simulated phones is tested against a real local server, and GitHub has jobs for this, including a restore. I didn't check today's results. I found **no record** of a run with two real phones or a hosted server. Two-person Family use isn't built.

## 3. Risks and wrong documents

1. Nothing has run on a hosted server. Email, scheduled jobs, keys and restore can still surprise us.
2. AI accuracy is unknown. Below 85% costs about two more weeks (estimates document).
3. Family is the largest part left, and its screens wait for my 8 days.

**Wrong today:** the status page and feature table (27 December); section 2 of the Family plan describes the time before its first server part, and its 35.75 days include 7 that are done; the lab photo estimate leaves out text recognition.

## 4. Next

1. RF-267 part 3, RF-256, RF-258.
2. Subscriptions server part and RF-172.
3. Family server, starting with names and invites.

**From the founder:** staging password, email service, AI account and model, meal photos, store accounts. **From Hirao:** the choice of text recognition, and the short designs for step 3. **From counsel:** whether EU countries need different AI legal lines (RF-172).
