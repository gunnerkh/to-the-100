# User story: counting the first score after sign-in (RF-100, success metrics)

| | |
|---|---|
| Status | **0.2, 14 Dec 2026 (Kataoka): approved by Dr. Fatima 14 Dec with changes applied** (see "Ruling" below; her changes: the consent text line, the time-limit check without an account, test (f)). Build: January, before the 18 Jan beta |
| Register | [RF-100](../../process/review-findings-2026-12-05.md) (P1) |
| Based on | [PRD section 13, "First score reached during onboarding"](../prd.md#13-success-metrics) (80% of installs); [compliance 3.3 and the events row](../../compliance/compliance.md) (product improvement: separate toggle, off by default); [RF-18 rulings 4.2](../../compliance/review-sprint-rulings-2026-12-06.md#42-product-events-13-months-confirmed); [sprint planning 10 Dec](../../meetings/2026-12-10-sprint-planning.md) (Kataoka item 7, Dr. Fatima item 6) |
| Owners | Kataoka (story), Dr. Fatima (ruling), Gunduz (build and tests, `apps/mobile/src/sync`, `packages/platform-storage`), Sulaman (app wiring, if any), Malik (verification), Hirao (review) |

**The problem.** `first_score_seen` fires on onboarding screen 8 (`useFirstScore.ts:58`). Sign-in is on screen 9 (PRD flow 1). The sync layer queues nothing before the database belongs to an account (`appSync.ts:712-714`, `recordEvent`; Dr. Fatima's RF-22 rule), so the event is dropped for almost everyone. The beta funnel step "first score reached" (decision 72) will read close to zero, and we will think onboarding is broken when it is not.

**The fix in one line.** Keep a small "first score seen" mark on the phone (no score, no answers, no event). Send `first_score_seen` once, after the account exists, only with both consents, and drop the mark on any delete, decline or time limit.

**Not in this story:** any new event; sending the score, the level or any answer; a funnel dashboard; counting installs (that number comes from the stores, not from events).

---

## FS1. My first score is counted once I have an account and agree

As the product team, we want to know how many people reach their first score, so that we can see whether onboarding works in the beta, without sending anything before the person has an account and has agreed.

Acceptance criteria:

**Before an account exists**
- When screen 8 shows a score (state `ready`), the phone stores one local mark: "first score seen", with the check-in day only. No score, level, answer or time of day. Nothing is queued in the outbox and nothing leaves the phone.
- No score shown (state `noConsent`, health-data consent declined) means no mark.
- If the database already belongs to an account when screen 8 shows the score ("I already have an account" path), the event is queued as today; no mark is needed.

**Sending it**
- After the account exists, the next sync pass queues `first_score_seen` once, **only if**: the product-improvement consent is granted, and the health-data consent is granted (it is a health-revealing event, `healthErase.ts:45`). The same checks as `recordEvent` today.
- The event is a name and a time only (`eventRecord`). Its time is the time it is queued, not the screen 8 time.
- Once queued, the mark is removed and the existing once-per-install mark (`event.sent.first_score_seen`) is set. A second reveal or a reinstall of the same data never sends a second one.
- The product-improvement consent text covers this: "This can include whether you reached your first score in the last 7 days." No screen asks for this consent in order to count the first score.

**When the mark is dropped, never sent**
- The person records a "no" for product improvement (on this phone or pulled from another phone): the mark is removed with the queued events (`dropQueuedProductEvents`).
- "Delete my health information": the mark is removed in the same erase transaction, like a queued health-revealing event.
- Sign-out with wipe, "Delete my account", or the account-mismatch wipe: the mark is removed with the rest of the local data. It never goes to a different account.
- **Time limit:** the mark is removed if it has not been sent within **7 days** of its check-in day. The check runs at every app start and every sync pass, with or without an account, so a person who never signs in does not keep the mark.

**Checks (Gunduz builds; Malik reruns; T-SP2)**
- Unit tests in `apps/mobile/src/sync/appSync.test.ts`, each failing on today's code where it applies: (a) reveal before sign-in, then bind, both consents on: exactly one `first_score_seen` queued; (b) bind with product improvement off: nothing queued, mark kept; then a "no": mark gone; (c) erase before bind: mark gone, nothing queued after bind; (d) 8 days old at bind: nothing queued; (e) two reveals: one event; (f) 8 days old, no account ever created: mark gone after app start.
- The export (PD4) and the erase drift test know the new mark's class (`localTableClasses` or the `sync_state` key list), so erase, wipe and export see it.
- The server needs no change: `first_score_seen` is already on the allow-list (`20261220100000_events_allow_list.sql:44`) and the health-epoch check still applies.
- Network check (T12 / SH-S2, when Malik runs it): no request carries an event before sign-in.

**Metric note (Kataoka, after the ruling).** The event counts only people who signed in and gave both consents within 7 days. PRD section 13 says "80% of installs". In the beta readout I will report it as "of people who signed in and agreed", and propose the PRD wording in the same PR as the ruling.

---

## Ruling

"FS1 keeps my 'no events before an account' rule: a local 'first score seen' mark with only the check-in day is not an event, because nothing is queued or sent until the account exists and both the product-improvement and health-data consents are granted. A product-improvement 'yes' given within 7 days of that day may send the event once, timed when it is queued. The mark is deleted on any 'no', health erase, wipe or after 7 days, whichever comes first. (Dr. Fatima, 14 Dec 2026; guidance, not legal advice.)"

Answers: **Q1 yes** (counsel item: ePrivacy Art. 5(3) for the local mark, low risk; Dr. Fatima adds it to the lawyer pack; nothing waits on it). **Q2 yes.** **Q3 acceptable.**

---

## Questions for Dr. Fatima (answered 14 Dec, see "Ruling")

1. **Main question:** does FS1 keep "no events before an account" (the mark is local only, like the onboarding answers), yes or no?
2. **Consent given later:** product improvement is off by default. If the person turns it on within 7 days of the reveal, may the event (a past fact, no content) be sent then? Kataoka recommends yes, with the 7-day limit. If your answer is no, the rule becomes "only if the consent was already granted when the account was created".
3. **The day in the mark:** we keep the check-in day only to apply the 7-day limit. Is that acceptable on the phone, or should it be a plain yes/no with the limit counted from sign-in?
