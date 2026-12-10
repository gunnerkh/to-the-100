# Seima (localisation EN/AZ/JA): round 1 report, 10 Dec 2026

Read a worktree that had the register up to the RF-99 row (no shell); later merges may be missing.

**1. Done since 6 Dec**
- #218, RF-03: the "Why we ask" lines. Malik verified it, and Dr. Fatima signed EN/AZ/JA.
- #223, RF-12: one wording for the close-people question. Fixed.
- #247, RF-46, RF-48 and RF-07/08 AZ/JA: batch 8 rows 1-3, 6-7 and 10-36 are in the files. The new batch register is `docs/localisation/batch-register.md`. RF-58 is partly fixed. Batch 9 (62 rows) is drafted.

**2. Open and risks**
- **High:** no native reviewer is contracted, and no batch has been sent. Batches 1-4 need a re-check against the files before sending. Batch 8 waits for Dr. Fatima's AZ/JA check of its HW rows.
- **High:** the Russian reviewer (decision 66). The brief (#205) is ready, but the founder hasn't sent it. Together with the advisor, this keeps the four-list gate (RF-85) shut, so 14 Dec must use dev builds.
- **Med, what AZ/JA testers would see on 14 Dec:** all AZ/JA text is AI drafts, none native-reviewed. Three things are still English: the Profile "Sign in" row with its body (RF-29) and the `erasePending` sheet (both marked `TODO(Seima)`, waiting for English sign-off). Three lines say things that aren't true: the old "1 reminder a day" promise (RF-10), "voice recordings" in the AI consent (RF-05) and "stored in the EU" in AZ (RF-09). The alcohol caution (RF-14) is unchecked.
- **Low:** the AZ/JA `NSPhotoLibraryUsageDescription` is already in `apps/mobile/locales/az.json:5` and `ja.json:5`, but it isn't in any batch. Separately, `permissions.md:188` still says "lab report", which doesn't match `en.json`.

**3. Top 3 for 11-24 Dec**
1. **RF-05 consent AZ/JA (+ RF-10 primer, RF-09 AZ storage line).** Done means the keys are in all three languages, the consent version goes to 0.2 and Dr. Fatima has checked the AZ/JA. Size M. Depends on the RF-10/RF-09 English landing in `en.ts`.
2. **Ready the batches to send.** Done means batches 3 and 4, then 1 and 2, are re-checked against the files, and the photo-library prompt is added. Size M. Depends on the founder hiring reviewers.
3. **RF-62 banned words (+ RF-60).** Done means the AZ/JA patterns are in `healthWords.ts` and the checks pass. Size S-M. Hirao reviews.

**4. Needs**
- **Founder:** contract the AZ/JA reviewers, send batches 1-7, and send the Russian message.
- **Dr. Fatima:** the batch 8 HW-row check, the RF-14 English (D4) and the `erasePending` AZ/JA check.
- **Halimat:** confirm the RF-29 sign-in English.
- **Sulaman:** the RF-10 key in `en.ts`.

**5. Change**
Don't count any AZ/JA string as "done" until it shows in the batch register as sent.

Strings that most need a native speaker: the Need help and self-harm sheet lines, consent/LEGAL rows, the alcohol caution, and all lock-screen reminders.
