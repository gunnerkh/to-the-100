# Kataoka, product: team review, 25 December 2026

## 1. Is the direction right?

**The product idea: we don't know. The order of work: no.** I set that order, so this is my mistake too.

- **We have no evidence from users.** Our own experts advised 30 interviews, a landing page with prices and a 4-week trial by hand *before* design. I found no results, and no decision to skip them. **Checked** (`expert-reviews/00-summary-and-decisions.md`; searched product, process and meetings docs).
- **Last week went into protecting data nobody has given us yet.** Of the 45 newest findings (RF-145 to RF-189), about 30 are on deleting, signing out, exporting, agreements and privacy. 18 say they were found "by reading". **Checked** (findings register; the sorting is mine).
- Much of that is needed before outsiders install the app. But it can't tell us if a 60-year-old understands the score or comes back in week three. **My judgement.**

## 2. Is Version 1 too big?

**Yes.** Even without Family, lab photos and the licensed questionnaires, 131.5 working days remain, 211 at worst. **Checked** (`launch-estimates-2026-12-23.md`).

The core is setup, score, check-in, weekly review with one action, reminders and Need help. It is built, apart from "Areas to add", notification settings and language choice. **Checked** (`apps/mobile/src/app`, status page). I'd test it before building subscriptions or more health data. **My judgement.**

## 3. The smallest thing real people could try

| Step | What we learn | What we don't |
|---|---|---|
| **1. Watch five people,** aged 40 to 70, not friends or family. Our device, made-up data | Do they understand the score and the next action? Would they want it, and pay? | Whether they keep using it |
| **2. Team phones,** used daily for two weeks | Real steps, sleep and reminders; crashes | What strangers do |
| **3. A phone-only beta:** no accounts, server or AI reading, one or two countries | Whether people come back in weeks 2 to 4 | Sync, AI reading, payment |

- **Step 1** needs no store account or server. It needs the thank-you approved (item 17) and **Dr. Fatima's ruling**: on 13 December she said no outside tester until the self-harm sheet is tried on a real phone. **Checked** (`self-harm-run-2026-12-13.md`).
- **Step 2, Android** needs a phone and a cable; the guide exists, and decisions 74 and 80 allow it. **Checked.** Sulaman says what is possible on iPhone before the Apple account.
- **Step 3** still needs the advisors, lawyers, the 1.0 health agreement and real-phone checks. **The cost:** no accounts means no usage numbers, so we call testers weekly. **My judgement**; Hirao, Dr. Fatima and counsel must confirm.

## 4. Founder decisions

**These block us:**
- **Test phones and the Apple account** (18, 3): real-phone testing.
- **Advisors** (8), **lawyers** (4, g), **beta countries** (29), **native reviewers** (7, 6): any beta.
- **B and C** (25), **company details** (a), **support address** (10): the beta texts.
- **Thank-you** (17): the five sessions.

**These don't block the next three weeks:** decisions A and D, bundle ID (only for EAS builds), Google Play, invite address, Japan, trademark. With a phone-only beta, the staging password and AI account can wait too.

Our founder list has over 30 items. That is our fault: it hides the few that matter.

## 5. What we should stop

- Searching the code for more rare delete, export and account-switch faults. Fix open P1s; P2s wait.
- Building Family, or starting subscriptions, before the five sessions.
- Polishing rare 200% line breaks before a native reader complains.
- Long status pages. One page: now, blocked, next.

**We don't stop** safety, consent or Need help work.

**One mismatch:** the PRD says ages 40 to 70, our reviewer briefs 40 to 80. **Checked.** Founder decides; I recommend 40 to 70 for now.

## 6. Next steps, in order

1. **Get one Android phone and one iPhone; start the Apple account.** Founder, by Mon 4 Jan.
2. **Put today's app on those phones and use it daily.** Sulaman builds; Malik checks the self-harm sheet first.
3. **Run five watched sessions by Fri 15 Jan.** Halimat leads, after Dr. Fatima's ruling and item 17. Done: one page on what people understood and wanted.
4. **Sign both advisors and the first country's lawyer.** Founder, by Mon 4 Jan.
5. **Decide on the phone-only beta and what stays in Version 1.** I bring one proposal from steps 2 and 3; founder decides, Fri 15 Jan.
