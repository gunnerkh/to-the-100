# Seima (localisation): status check, Sat 12 Dec 2026

## 1. Done since 10 Dec
- #269 RF-24: AZ and JA self-harm collision report, draft (read by hand, not yet run with the §6 tool).
- #274 RF-89: sign-out held line in AZ and JA (Dr. Fatima approved as drafts).
- #285 MF-03: "What stays" line in AZ (with Dr. Fatima and Halimat).
- Checked on main today: RF-29 sign-in and `erasePending` are still English in `az.ts`/`ja.ts` (`TODO(Seima)` at lines 1677 and 1711); the AZ/JA notification word lists (`notificationText.ts:35`) are still missing.

## 2. My 11-24 Dec sprint items
- 1 RF-24 collision report (14 Dec): done as a draft (#269). Gunduz and I run the §6 tool on Mon 14.
- 2 RF-29 sign-in and `erasePending` AZ/JA (16 Dec): on track. Both English texts are signed (Halimat #271, Dr. Fatima #261). I start Mon.
- 3 RF-14 alcohol caution AZ/JA (17 Dec): at risk. The English (D4) is not signed yet, and I translate only after it is.
- 4 RF-05, RF-10, RF-09 in three languages (18 Dec): on track. RF-05 English is signed (#224). RF-10/09 wait for Sulaman's English PR.
- 5 F7 AZ/JA (21 Dec): at risk. It depends on Dr. Fatima signing the F7 "H" strings on Mon 14.
- 6 Batches 1-4 ready (16 Dec): late. Not started; 793 rows. Batches 3 and 4 can be done by 16 Dec, batches 1 and 2 by 18 Dec.

## 3. Risks
1. **The AZ/JA self-harm masks are unconfirmed.** No native reviewer has checked them. Fix: on Mon, run the §6 tool with Gunduz and mark the masks "provisional" in the PR. The AZ reviewer confirms them once they are contracted (founder action 7).
2. **The 14 Dec test shows AZ/JA screens with English gaps** (RF-29, `erasePending`). Fix: testers use English for the delete and sign-out paths on 14 Dec. My RF-29 PR closes the gap by Wed.
3. **Batches can't go out.** Reviewers aren't contracted, batches 1-4 are stale and batch 8 waits for Dr. Fatima's HW check. Fix: I re-check batches 3 and 4 first. Dr. Fatima checks the batch 8 HW rows (1-2, 6-9, 21, 35, 36) this week, and the founder contracts the reviewers by 18 Dec.

## 4. Plan (at most 2 open PRs; safety first; AZ/JA only after Dr. Fatima signs the English)
**Mon 14**
- RF-24: run the §6 tool with Gunduz on the 18 AZ rows and the JA `methodしたい` cases; update my report in his PR. Done means: every mask in #269 has a tool result, and the mismatches are listed for Gunduz.
- PR 1, RF-29 + `erasePending` AZ/JA (safety-adjacent: health delete). Done means: PR open, both `TODO(Seima)` lines gone, batch register row added, Dr. Fatima asked to check.
**Tue 15**
- PR 2, RF-05 consent keys in EN/AZ/JA, consent version 0.1 to 0.2, with Halimat's three spec lines. Done means: PR open; string checks pass; register row updated (T-SP4).
- RF-14: AZ/JA drafts with back-translations as a doc, if D4 is signed by then. Done means: drafts sent to Dr. Fatima; `alcoholCaution` no longer says "alkoqol" in the draft.
**Wed 16**
- Merge PR 1 after Dr. Fatima's check. Add RF-10/09 AZ/JA to PR 2 once Sulaman's English is merged. Done means: PR 1 merged; PR 2 has all three RFs.
- Batches 3 and 4 re-checked against the files. Done means: batch register shows both as "ready", with "Current text: yes".
- RF-59: draft AZ thousands rule in the glossary, marked "provisional until the AZ reviewer confirms" (Halimat asked for it before Wed). Done means: the rule is in the glossary.
- F7 AZ/JA: start only if Dr. Fatima signed the H strings on Mon.

## 5. What I need
- **Dr. Fatima:** sign the F7 H strings on Mon, D4 (alcohol caution) English by Tue, and check RF-29 AZ/JA within a day. Also check the batch 8 HW rows this week.
- **Gunduz:** one Mon session to run the §6 tool together.
- **Sulaman:** a ping when the RF-10/09 English merges.
- **Halimat:** RF-05 spec lines for my PR 2 by Tue. Also remove the `TODO(Halimat)` at `en.ts:1722` if #271 settled it.
- **Malik:** AZ/JA manual runs after my PRs merge, not before.
- **Founder, native reviewers** (action 7; status unknown): I recommend contracting them by 18 Dec and sending batches 5-7 now. Batches 1-4 follow my re-check; batch 8 waits for Dr. Fatima's check.
- **Founder, Russian reviewer message** (action 6; status unknown): I recommend sending it Mon. The RU self-harm list blocks the release gate.
- **Founder, AZ lawyer** (action 4; status unknown): I recommend hiring by Tue. Until counsel answers, the AZ storage line can't name a place (RF-09).
