# Halimat (design): status check, 12 Dec 2026

## 1. Done since 10 Dec
- #271 RF-85 14 Dec test script and notes form; RF-29 sign-in English confirmed for Seima (sprint items 1 and 2).
- #285 MF-03 "What stays" wording (with Dr. Fatima and Seima); #286 MF-22 status-bar design rule (with Sulaman).
- Design calls for MF-16 (steady chips, built in #283). #245 (RF-10, 09, 36, 40 specs) merged 10 Dec, before this window.

## 2. Sprint items 11-24 Dec
- 1 RF-29 English for Seima (11 Dec): done (#271).
- 2 Test script and notes form (13 Dec): done (#271).
- 3 Spec PR, RF-74 Undo + RF-56(c) bar colour (15 Dec): on track; I write it to T-SP1 now, Hirao's 12:00 cap (his item 4) is not merged yet.
- 4 Wording PR, RF-84, RF-75, RF-59, RF-05 specs (18 Dec): on track; RF-05 spec lines go into Seima's RF-05 PR, not mine.
- 5 F7 design reviews (rolling): not started; no F7 PR open yet (Sulaman was on MF fixes). Late risk for 21 Dec.
- 6 Usability plan, 18 Jan round (23 Dec): on track; thank-you amount owed to the founder by 15 Dec (decision 77).

## 3. Risks
- F7 part 1 lands late and in one big PR, so design review is rushed. Fix: Sulaman opens F7 in 2-3 small PRs from 16 Dec; I review each within a day.
- 14 Dec notes come in mixed (bugs, opinions, wording) and slow the readout. Fix: I sort notes with Malik the same evening; only beta blockers become rows (T-SP8).
- Specs drift again after the MF fixes (#280-#286 changed screens). Fix: the RF-74 spec PR also marks MF-15 to MF-22 outcomes in the specs.

## 4. Plan
**Mon 14 Dec**
- 14 Dec test: run the notes form with Malik on team phones (Need help and self-harm path first, then first-week path, 200% text, AZ/JA).
  Done means: every tester's notes in one form; safety notes flagged to Dr. Fatima the same day.
- Check-in "Clear" link (chips pushed down ~168 px): my view is the link must not move the chips. Put "Clear" in the Food card header row, right-aligned, always in the layout (hidden = invisible, not removed).
  Done means: written answer to Sulaman with the layout and test ID; Malik adds a "chips do not move" check.
- Confirm the quit-day morning rule (smoke-free card from 12:00, manual-run note): yes, intended; one line in the daily-check-in spec.
**Tue 15 Dec**
- Spec PR (open PR 1): RF-74 Undo per T-SP1 (focus-detail 5.2, case 8, new 12:00 case), RF-56(c) bar colour, Hirao's answers marked, MF-15 to MF-22 outcomes, MF-22 rule linked.
  Done means: no contradiction between specs and code; register rows RF-74 and RF-56 updated in the same PR (T-SP4).
- Thank-you proposal (decision 77): amount, form and recruiting channels to the founder.
  Done means: one message in status "Founder, open" with a recommended amount.
**Wed 16 Dec**
- Wording PR (open PR 2): RF-84 pillar-detail spec, RF-75 weekly review line, RF-59 AZ number rule in specs (Seima's glossary rule).
  Done means: specs match Dr. Fatima's wording and the glossary; register rows updated. Seima translates only after Dr. Fatima signs the English.
- Design review of any F7 PR Sulaman opens. Done means: one review comment per PR within a working day.

## 5. What I need
- Hirao: merge the 12:00 cap in `undoableFocusDays` by 15 Dec so the spec matches code.
- Sulaman: F7 part 1 as small PRs; take the "Clear" layout once I send it.
- Malik: 14 Dec notes sorted together; add the chips-do-not-move check.
- Dr. Fatima: confirm the RF-84 English is final; same-day look at safety notes from 14 Dec.
- Seima: the AZ thousands rule in the glossary (RF-59) before Wed.
- Founder: approve the thank-you amount on 15 Dec (I recommend a small fixed voucher, same in every country). Bundle ID/EAS, Apple account and advisors (items 1, 3, 8): status unknown; I recommend sending them first, they block iPhone and release builds.
