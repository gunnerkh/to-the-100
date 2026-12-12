# Status check 12 Dec 2026, round 1: Kataoka (PM)

## 1. Done since 10 Dec
- Mine: sprint minutes and register RF-100 (#264); 14 Dec test plan, go/no-go list and dates plan Android line (#266).
- Team, 35 PRs (#244-#286): test prep (#265 notice, #268 build steps, #270 checklist, #271 script); RF-89 profile sync (#272, #273, #274); RF-24 report (#269); RF-97 CI job (#267); 125-case catalogue (#275); 11 Dec manual run (#279).
- Every 11 Dec finding is fixed and merged: MF-18 (#281), MF-20/21 (#280), MF-15/16/17 (#283), MF-19 (#284), MF-03 (#285), MF-22 (#286); MF-23 withdrawn (#282). Only open PR: #255 (RF-35, Sulaman, untouched since 6 Dec).

## 2. My sprint items (11-24 Dec)
1. 14 Dec test plan and go/no-go (11 Dec): **done** (#266), but go items 1, 5 and 6 need a rewrite (see risk 1).
2. Send tester notice, collect "read" (13 Dec): **at risk**. Notice merged (#265); I cannot confirm every tester replied.
3. F7 stories 0.5, close Open 1, 2, 5 and notifications Open 3 (14 Dec): **late**. No PR yet; waits on Dr. Fatima's F7 "H" sign-off.
4. Dates plan Android line (14 Dec): **done** (#266). Revised iPhone date: **blocked** on the Apple account.
5. Advisor shortlists with Dr. Fatima (15 Dec): **at risk**. Nothing sent yet.
6. RF-30 allowed stub list (18 Dec): **on track**, not started.
7. RF-100 `first_score_seen` story (17 Dec): **on track**, not started.
8. Test readout (18 Dec) and 9. beta blocker board (23 Dec): **on track**, depend on the 14 Dec test.

## 3. Risks (top 3)
1. **Go list cannot pass as written.** Item 6 says "all CI jobs green", but Actions is paused; G1 (item 1) and the Maestro run (item 5) are not recorded. Fix: I amend item 6 to "local lint, typecheck, test green on the build commit"; Malik writes G1 and Maestro counts by Sun 13 Dec, or we call no-go and move one day.
2. **Backend changes merge without the Docker jobs** (Database, Edge function, Sync/AI). Fix: Hirao or Gunduz runs those three locally with Docker before any merge that touches `supabase/` or sync, and notes it in the PR.
3. **Advisors and native reviewers late** (founder items 7, 8 due 18 Dec; status unknown). Launch moves day for day. Fix: shortlists to the founder on Tue 15 Dec; founder confirms reviewer contracts this week.

## 4. Plan, Mon 14 to Wed 16 Dec (max 2 open PRs; safety first)
- **Mon 14, morning:** run the go/no-go with Hirao and Malik; tell the founder go or no-go with reason. Done means: six boxes ticked or a new date sent, written in `internal-test-2026-12-14.md`.
- **Mon 14:** PR 1, docs only: go item 6 reworded to local checks plus "Docker jobs run if backend changed"; tester "read" list. Done means: merged, Hirao or me as reviewer (T-SP3 docs rule).
- **Mon 14:** chase #255 with Sulaman and Hirao (safety: screen-reader labels). Done means: rebased by merge, reviewed, or a written reason and date.
- **Tue 15:** advisor shortlists with Dr. Fatima (RF-04, safety). Done means: 2-3 names per role sent to the founder; register row updated.
- **Tue 15:** PR 2: F7 stories 0.5 and Open items, only after Dr. Fatima signs the F7 "H" strings. Done means: stories match spec 1.1 and her ruling; RF-77 row updated. If she has not signed, I do item 6 instead.
- **Wed 16:** RF-100 story with acceptance criteria to Dr. Fatima; first test readout from day 1-2 notes (beta blockers only, T-SP8). Done means: story sent for her line; readout draft in status. Also add Kataoka's PRD F3 line and MT-CHK-09 to the same PR 2 if still open.
- Seima translates F7 strings only after Dr. Fatima signs the English; I will not ask for AZ/JA before that.

## 5. What I need
- **Malik:** G1 result and Maestro counts written by Sun 13 Dec evening.
- **Sulaman:** SM1 on 2 Android phones by Mon 09:00; a decision on #255 (finish or close) by Mon.
- **Hirao:** confirm the go item 6 wording; Docker backend jobs before backend merges; ticket the useWeeklyReview first-load gap.
- **Dr. Fatima:** F7 "H" sign-off Mon 14 (Seima and I wait on it); 1 hour Tue for shortlists.
- **Halimat:** her view on the check-in "Clear" link gap (~168 px) by Tue, so it is in or out of the test notes.
- **Founder (status of each is unknown to me):** bundle ID and EAS org (recommend: send now, it blocks every EAS build); Apple account (recommend: finish this week, iPhone follows 2 days later); AZ lawyer (recommend: hire by Tue, holidays start 24 Dec); licence emails and Russian reviewer message (recommend: send Mon, 10 minutes); native reviewers and advisors by 18 Dec (recommend: pick from Tue shortlists Wed); Vertex and support email by 18 Dec (recommend: support email first, it is a release gate); Docker Desktop on during merges (recommend: yes, or pay for Actions again before backend work resumes).
