# Halimat (design): round 1 report, 10 Dec 2026

Read recent scratch checkouts (no shell); may be slightly behind main.

**1. Done since 6 Dec**
- #221: F7 health-numbers spec 1.1. RF-38 (no Me row) and RF-39 (`lab_photo`) are fixed.
- #245: NT7 Me → Notifications spec (RF-36, spec part), Areas to add build spec (RF-40), the per-market storage-line spec (RF-09, spec part), and the new reminder primer line (RF-10, spec part).

**2. Open and risks**
- **Med: F7 is ready to build.** RF-20, 27, 38 and 39 are all merged. My **H** strings still need Dr. Fatima before Seima starts AZ/JA. The bands need the physician, but that only matters for the external beta. Spec section 14 still shows Hirao's questions as open, though architecture 5.3.7 now answers most of them.
- **Low: Areas to add is ready.** Three of its items open F7 screens, so they wait for F7. The "Check settings" link (Activity) still opens a stub. Low for 14 Dec, because development builds skip the release gate.
- **Med: NT7 is ready.** It is built after F7, so testers can't change reminders in the app (team-only build).
- **Low: "Show details in notifications".** My answer is in the spec: the switch is stored only, and the helper says honestly that reminders stay neutral. Dr. Fatima still has to confirm this, and Kataoka has to close stories Open 3.
- **Med: Undo on focus detail is not settled.** Spec 5.2 and test case 8 still allow next-morning Undo. Hirao's `undoableFocusDays` allows Undo only on the day of the tap and has no 12:00 cap. Sulaman and Malik could build or test the wrong rule.
- **My open RF rows:** RF-74, 75, 84 and 56(c) are open. RF-09 and RF-10 are partly fixed; the code side is Sulaman's and Seima's. RF-91 is still open in the register, but both spec lines are already gone, so it needs a status check. I also owe spec edits for RF-05 and RF-59.
- **Med for January: usability.** No answer yet on the incentive budget or recruiting (RF-49).

**3. Top 3 for 11-24 Dec**
1. **One spec PR for RF-74 and RF-56(c):** Undo, the bar colour, and marking the answered Hirao questions in both specs. Done means no contradictions between specs and code, and Hirao has answered yes or no. Size S. Depends on Hirao.
2. **Wording PR for RF-84, RF-75, RF-05 and RF-59.** Done means the specs match Dr. Fatima's wording and the glossary. Size S. Depends on Dr. Fatima and Seima.
3. **Usability plan, plus reviewing Sulaman's F7, Areas to add and NT7 screens.**
   - Internal test (team and founder, 14-24 Dec): a script for the first-week path (onboarding → building state → a timed check-in under 20 s → focus Done and Undo → Areas to add → Need help), run at 200% text in AZ and JA, with notes in one form.
   - External round (from 18 Jan): 5 people per language, 15 minutes each, using health-numbers section 16 tasks.
   - Size M. Depends on Sulaman's builds.

**4. Needs**
- **Hirao:** a yes or no on the 12:00 cap and next-morning Undo.
- **Dr. Fatima:** the F7 H strings, the Show details helper line, and RF-84.
- **Kataoka:** close notifications Open 3, and get the founder's answer on usability incentives and recruits.
- **Founder:** the incentive budget.

**5. Change**
The register still lists rows as open after the fix has already landed in the spec (RF-91). Each spec PR should update its register row in the same PR.
