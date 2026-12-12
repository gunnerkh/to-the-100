# Dr. Fatima (clinical and compliance): round 1 report, 10 Dec 2026

Read-only; checked against a worktree matching the 10 Dec register. Not legal or medical advice.

**1. Done since 6 Dec**
- #224 rulings:
  - RF-07 English signed.
  - RF-05 consent English signed.
  - RF-09 AZ-market storage line.
  - RF-27 tie-break.
  - RF-47 dish mapping.
  - RF-18 events kept 13 months.
  - RF-87 recorded in compliance 6.3.
- RF-22 review (#251): no events before an account exists. Withdrawing consent clears queued events. This is built and tested in `packages/platform-storage/src/consents.ts:135,242` and `consents.test.ts:232`.
- #262: row 19 pg_net accepted-risk sign-off. #263: RF-99 sign-off.

**2. Open and risks**
- **High:** the Azerbaijani lawyer hire (12 Dec) and the lawyer pack are not done. RF-09's location line and hosting wait on them.
- **High:** the advisors are not hired (decisions 38 and 70, due 18 Dec). No shortlist is sent yet. That blocks the 15 Jan sign-offs and the 18 Jan beta.
- **High:** RF-92 is open. Advisor-brief item 8 still says "Skip blood sugar scoring", so the physician would sign an old rule.
- **Med, for 14 Dec:** dev builds show unverified crisis lines under a banner (`NeedHelpScreen.tsx:28`, `showUnverified={__DEV__}`). No written tester notice exists. The 14 Dec test can run on dev builds and team phones only if each tester gets that notice first.
- **Med:** compliance checklist row 11 is out of date (it still says the physician budget is open) and row 13 is out of date (the licence tracker shows nothing sent). AUDIT-C in onboarding waits for the licence.
- **Low:** if someone turns health consent off without deleting, health-revealing events stay queued and would be sent if they turn it back on. That needs a ruling from me.

**3. Top 3 for 11-24 Dec**
1. **Tester notice for 14 Dec (RF-85).** Done means a one-page notice: self-harm lists are drafts, crisis lines are unverified, call the local emergency number in a crisis, team phones only. Kataoka sends it. Size S. Depends on nothing.
2. **RF-92 plus the advisor shortlists (RF-04).** Done means brief item 8 is rewritten and the founder has 2-3 names per role by 15 Dec. Size M. Depends on Kataoka.
3. **Compliance PR.** Done means rows 11 and 13 are updated; section 3.6 records the queue-drop ruling and my health-withdrawal ruling; the data inventory items are added; the RF-14 and RF-46 AZ/JA checks are done. Size M. Depends on Seima's drafts.

**4. Needs**
- **Founder:** the lawyer pack and the AZ lawyer by 12 Dec; sign and send the licence emails; advisor contracts by 18 Dec.
- **Kataoka:** co-own the shortlist and send the tester notice.
- **Hirao:** confirm that dev builds alone are used on 14 Dec.
- **Seima:** RF-14 drafts.

**5. Change**
Stop counting "drafted" as progress on founder items. The licence and lawyer emails have sat unsent for over a week. Track a sent date in the status file.
