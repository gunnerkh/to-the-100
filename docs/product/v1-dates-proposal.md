# Version 1 target dates

| | |
|---|---|
| Status | **Decided: decision 72** (founder, 6 Dec 2026: "Yes, set dates"). Review sprint question 4, Part B; RF-50 |
| Author | Kataoka, 6 Dec 2026 |
| Based on | [Review meeting](../meetings/2026-12-05-review-meeting.md) section 8 (fix plan, decision 68), [findings register](../process/review-findings-2026-12-05.md), decision 70 (physician hired by 18 Dec), decision 71 (Version 1 cut), decisions 42, 56 and 57, [status](../process/status.md) founder list |

## Recommendation

| Milestone | Proposed date | Why this date |
|---|---|---|
| **(a) First internal test build** | **Monday 14 Dec 2026** | It needs only the P0s (three of four merged) and Sulaman's safety and consent fixes, and it runs on development builds on our own phones (RF-85), so it waits for no store review and no advisor. |
| **(b) Public launch** | **Tuesday 2 Mar 2027** | The advisors hired by 18 Dec need about four weeks over the New Year to sign; then a four-week external beta and two weeks for store review. |

## Critical path

**(a) Internal test build, 14 Dec.** Team and founder only, no paywall (decision 42).
1. P0s merged: RF-01, RF-02, RF-03 done; RF-04 is decision 70.
2. Sulaman's safety and consent P1s merged: RF-11, RF-07, RF-06, RF-08 (Dr. Fatima checks each).
3. Malik's G1 gate run (needs the founder's "go", Docker and disk, decision 50).
4. Development builds installed (RF-85). **Every EAS build, Android included, needs the company bundle ID and the EAS organisation** (`apps/mobile/eas.json:11`, `apps/mobile/app.config.ts:94`; T-SP5). Android needs no store account, but that alone is not enough for an EAS build. iPhone also needs the Apple developer account for the HealthKit entitlement. **Fallback (decision 74):** if the bundle ID and EAS organisation are not ready by 11 Dec 12:00, 14 Dec runs on local Android builds installed by cable: a release-variant APK for daily use at home and a debug build in the room (T-SP6 as amended 10 Dec). Testers lose that test data when they move to the EAS build. Plan: [internal test, 14 Dec](../qa/internal-test-2026-12-14.md).

Gunduz's server fixes (RF-15 to RF-20) and the step 3 P1s do not block this build: it is team-only and has no hosted backend yet (decision 57).

**(b) Public launch, 2 Mar.** The longest chain is the advisors, not the code.
1. **By 18 Dec:** physician and mental-health advisor hired (decisions 38 and 70). Lawyer hired by 12 Dec (decision 30).
2. **18 Dec to 15 Jan:** advisors sign the self-harm lists (EN, AZ, JA, RU), the crisis lines and 112, the F7 bands and the 10 provisional scoring values. In parallel the team finishes the step 3 P1s, F7 screens, F6 workouts, weight and blood pressure, score snapshots (RF-23), Me → Notifications (NT7), RevenueCat, and a hosted backend in the region the lawyer approves.
3. **18 Jan to 14 Feb:** external beta (TestFlight and Play closed test), about 30-50 testers across EN, AZ and JA. We watch first score reached, check-in completion and day 1 and 7 retention. The AI accuracy test (micro-F1 at least 0.85 per cuisine, decision 29) passes on the real vendor in this window.
4. **15 Feb:** P2s closed, store submission. **2 Mar:** launch, a week before Eid al-Fitr (around 9-10 Mar) and three before Novruz (around 20-24 Mar).

## Assumptions

- Founder merges keep pace with the team (about 10 PRs a day during the sprint).
- The Apple developer account is active by 10 Dec; Google Play's by 4 Jan (needed for the closed test and store products).
- Vertex AI signup done by 18 Dec (decision 46), so the real vendor and the accuracy test can run in January.
- The first 50 meal photos and the labelled test set exist by 8 Jan (RF-49 asks if this item is live).
- Native AZ and JA reviewers keep up with the string batches (decision 33).
- Nothing new enters Version 1. Every new idea goes to Coming soon unless the founder moves something out.

## Risks that would move each date

**(a) 14 Dec moves if:**
- the bundle ID and EAS organisation are late (after 11 Dec 12:00): no EAS build on either platform, so 14 Dec runs on local Android builds (decision 74);
- the Apple account is late: Android goes on 14 Dec, iPhone two working days after the account is active (it also needs the bundle ID and EAS organisation);
- Dr. Fatima's checks on RF-07 or RF-08 need another round;
- the G1 gate finds a new P0 (the build waits for its fix).

**(b) 2 Mar moves if:**
- **either advisor is hired after 18 Dec:** the launch moves by the same number of days (this is the critical path);
- the lawyer's hosting answer for Azerbaijan comes after 8 Jan: no hosted backend means no external beta;
- the AI accuracy test misses 0.85 for any cuisine: a vendor or prompt change, about 2 weeks;
- Japan's legal check (APPI and medical-device rules) has no owner or date yet. If it is not done by mid-February, the founder decides whether Japan launches later;
- Apple rejects the build (health apps often get one rejection): about 1 week;
- the WHO-5 and AUDIT-C licences are not granted: those screens need a swap and a new advisor check.

## What I need from the founder

A yes, or other dates, for (a) and (b). I then record them as a decision, set RF-50 to fixed and plan rounds 28 onwards backwards from them.
