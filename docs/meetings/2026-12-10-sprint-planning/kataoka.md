# Kataoka (PM): round 1 report, 10 Dec 2026

Read scratch checkouts with decisions 68-73, PRD 0.12 and the register to RF-99 (no shell).

**1. Done since 6 Dec**
- Decisions 70-73 recorded. RF-04 is set to "in progress" (#234).
- PRD 0.12 records the decision 71 cut, and the PRD status is now "Approved" (decision 73).
- The V1 dates plan is written (`docs/product/v1-dates-proposal.md`), with the critical path and the risks that would move each date.
- Health-numbers stories 0.3 and 0.4 (decision 71, RF-38 and RF-39; #222).
- Register round 2 (#244).

**2. Open and risks**
- **High (14 Dec):** I own RF-85, the first internal test plan, and it is still not written. Malik also has no written G1 gate result.
- **High (14 Dec):** the Apple account was due today. If it is late, Android goes on 14 Dec and iPhone follows later.
- **High (2 Mar):** the advisors must be hired by 18 Dec. Each day late moves launch by a day. The lawyer is due 12 Dec, and without the lawyer there is no hosted backend and no beta.
- **Med:** RF-23 (score snapshots, F6 workouts, weight and blood pressure) is P0 work that has still not started.
- **Med:** `first_score_seen` fires before sign-in, so that funnel step will read close to zero.
- **Med:** the RF-30 allowed list (mine) is empty. Every stub link fails preview builds until I fill it.
- **Low:** RF-83, oral nicotine, needs a scope call.

**3. Top 3 for 11-24 Dec**
1. **RF-85 plan and a 14 Dec go/no-go.** Done means a development-build plan for team phones only, gate items checked with Hirao and Malik, and the founder says go. Size S. Depends on the Apple account and Malik's G1 run.
2. **F7 restart.** All the prerequisites are merged: RF-01, 02, 06, 07, 08, 11, 20, 27, 38 and 39. The build spec (1.1) and Dr. Fatima's ruling exist. But stories 0.4 still say "no build spec", and Open 1, 2 and 5 were already answered by her ruling. Done means stories 0.5 point to spec 1.1, those open items are closed, and Sulaman starts F7. Size S. Depends on Dr. Fatima signing Halimat's new "H" strings.
3. **External-beta blocker board.** Done means one table of every unfixed P1 with its owner and a date; the `first_score_seen` P1 row added; RF-49 and RF-30 closed. Size M.
   - Still blocking a beta: RF-04, 05, 09, 10, 14, 23, 24, 35, 36, 37, 42, 44, 46, 47, 49, 82, 83, 85, 88, 89, 91, 92, 93 and 97.
   - Also these gates: G3 (RF-08), all four self-harm lists signed, a real support email (RF-31), and hosting.

**4. Needs**
- **Founder:** the Apple account; the G1 quiet evening with Docker and disk; the lawyer by 12 Dec; the advisors by 18 Dec; answers on RF-49; an owner and a date for Japan's legal check.
- **Founder decisions next** (my recommendation in brackets):
  - a team-only preview build (no: development builds only);
  - oral nicotine (Coming soon, with Dr. Fatima rewording "nicotine" in the copy);
  - approving the account-deletion support process.
- **Dr. Fatima:** sign off the F7 "H" strings.
- **Hirao:** the development build profiles.
- **Malik:** the G1 result.
- **Gunduz:** a start date for RF-23.

**5. Stop or change**
Stop adding follow-up rows faster than Malik can verify fixes: there are 32 fixed rows waiting for him. Verify in batches by area, and add a new row only if it blocks the beta.
