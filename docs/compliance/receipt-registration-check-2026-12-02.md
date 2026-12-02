# Deletion receipt registration (PR #142, reworked): privacy check

| | |
|---|---|
| Checked by | Dr. Fatima (clinical and compliance advisor), 2 December 2026 |
| Checked | Gunduz's rework of #142 after my [vape ruling 7.4 E](vape-quit-plan-ruling-2026-12-02.md#74-answers-to-the-team-round-22): the new table `private.account_deletion_requests` (`receipt_hash`, `user_id`, `created_at`; at most 5 rows per user; deleted in the same transaction as the account's data; listed in the deletion registry; not exported) and the status answers `deleted`, `pending`, `not_found` |
| Against | [F15 checklist](f15-consent-checklist.md) 9.5 (server deletion receipts) and A3; GDPR Art. 5(1)(c) and (e) |
| Result | **Approved with conditions C1 to C6 (C2 replaced by 5.1).** Follow-up rulings in section 5. The 9.5 condition "no other table links the hash to the user id" is amended below |

**This is not legal advice.** Items marked **(verify)** go to counsel (lawyer pack L3).

## 1. Is the link between the hash and the user id acceptable?

**Yes.** The 9.5 rule was there so that once an account is deleted, nothing on the server can tie the leftover receipt back to the person. That still holds: the request row is deleted in the same transaction as the account's data, so after the delete only the unlinked receipt remains, for up to 1 year. While the account is live, storing a random hash next to its own user id adds almost nothing. The server already holds that person's whole account. Gunduz was right to reject the lookup by user id with no sign-in: it would let anyone holding a user id test whether an account exists.

**Amended 9.5 condition:** "Once the delete commits, no table or log links the receipt hash to the user id. Before the delete, `account_deletion_requests` may hold the link and is deleted in the same transaction as the account's data."

## 2. Conditions

| # | Condition | Owner | Why |
|---|---|---|---|
| C1 | **The phone sends delete-account only after the server has confirmed the hash was registered.** If registration fails, the delete is not sent, and the phone shows the normal offline or "try again" message, not "unknown" | Gunduz, Sulaman | Otherwise `not_found` could mean "the delete was never sent", and the phone would wipe itself and say "deleted" while the account is still live |
| C2 | **Superseded by section 5 (1).** Original text: **Registration is idempotent.** A phone keeps one secret for all its retries until it has an answer, so retries don't use up the 5 rows. **At the cap, the delete is never refused:** drop the oldest row. Then, before wiping on `not_found`, a phone that still has a session tries one session refresh. If the refresh works, the account exists, so the phone shows "unknown" again and doesn't wipe | Gunduz, Sulaman | Refusing would block the right to delete (Art. 17). The refresh check covers the rare case where a dropped row would otherwise make a phone wipe while the account is still live |
| C3 | **No age-based purge of request rows while the account is live.** They go with the account (or with the cap in C2) | Gunduz | Purging them would turn `pending` into `not_found` and cause a wrong wipe. At most 5 tiny rows is proportionate |
| C4 | **Logs:** request logs don't record the hash together with the user id. If they do, those logs follow the normal log retention, never 1 year | Gunduz | Same as 9.5 |
| C5 | **Backups:** the link can stay in backups for up to the 30-day backup window. A restore must apply the deletion registry again before going live (A3), so a restored request row never comes back alive | Hirao, Gunduz | A3 |
| C6 | **Export:** leaving the request row out of Export my data is acceptable for now. It is a short-lived security token, like a password hash, not information about the person **(verify)** | Counsel (L3) | Art. 15 normally covers credentials only as far as the controller decides; counsel confirms |

## 3. Dead session: `pending` plus an expired session

**Acceptable, with one change.** Keeping the local copy is right: the delete didn't run and the account still exists. But "Try again" fails over and over with a 401, which leaves the person stuck. That goes against W9 (honest status) and makes the right to delete hard to use. **Change:** when "Try again" gets a 401, the unknown state adds a sign-in action with a line like "Sign in again to finish deleting your account." (Halimat writes it, Seima translates, I sign off). After signing in, the same request continues: registration is idempotent (C2) and then the delete is sent. **Malik:** test `pending` with an expired session: sign-in is offered, and after signing in the delete finishes and the phone wipes. This is hosted only; the phone-only beta has no account.

## 4. Privacy policy

**Yes, it needs a line.** Replace the planned 9.5 line with:

> "When you ask us to delete your account, your phone sends us a random code so it can later check that the delete is done. Until then, the code is stored with your account. After your account is deleted, we keep the code for up to 1 year without anything that could identify you, then delete it."

Add it to L3 for counsel **(verify)**.

## 5. Follow-up rulings, 2 Dec 2026

| # | Question | Ruling |
|---|---|---|
| 1 | Hirao: dropping the oldest row at the cap (my C2) can drop another phone's live registration, and that phone would then wipe while the account still exists. His proposal: never delete a live account's registration; the same hash registers again without a new row; refuse new hashes above 20 per user (the phone shows "failed, try again") | **Accepted. This replaces C2.** Hirao is right: dropping the oldest row reopens exactly the hole C1 closes. Conditions: (a) **a refusal must never be a dead end.** At the cap, the failure state also shows the other way to delete (the support address now, the web deletion page once it exists, A11), so the right to delete (Art. 17) is never blocked; (b) the server counts refusals as a number only, with no user id in analytics, so the team sees it if it ever happens; (c) "Keep my account" (below) removes that phone's row, which also frees up room under the cap. Keep the session-refresh check before a wipe on `not_found` as an extra safety net (should) |
| 2 | Architecture 5.4.1: the hash is stored next to the user id while the account is live and deleted with it | **Consistent** with the amended 9.5 rule (section 1), as long as 5.4.1 also says: deleted in the same transaction as the account's data; never in Export; never logged next to the user id (C4); backups as in C5 |
| 3 | #151: the server and phone exports keep deleted rows as empty tombstones (id, natural key, `deleted`, `updated_at`, `device_id`) | **Drop tombstones from both exports.** Once they're empty they are sync bookkeeping: they tell other phones "this id is gone", like the outbox, which PD4 already leaves out as a sync internal. Including them would show people entries they deleted (the date of a deleted check-in, for example) and make them ask why those are still there. The rows on the phone and the server stay empty, as #151 plans (this was my R2), so dropping them from the export hides no content. Gunduz notes in the export format doc that deleted items are not included. Counsel checks that leaving out empty sync records fits Art. 15 **(verify, L3)** |
| 4 | Hirao: should the "still pending" state offer "Keep my account", which removes the registration? Otherwise the reminder comes daily until they delete or reinstall | **Yes.** A daily reminder that someone can only stop by deleting the account or reinstalling the app is pressure, not information (W3; no dark patterns). Rules: (a) "Keep my account" and "Try again" are equal: same size and style, neither is the primary button, and nothing is pre-selected; (b) one tap, no confirm step, because the choice is reversible (they can delete later); (c) it deletes the phone's secret and stops the reminder at once. If signed in, it also removes the server row (it frees room under item 1). If the session has expired, the server row stays until a later sign-in or until the account is deleted, which is harmless; (d) the reminder is only shown in the app when it opens, never as a push notification or on the lock screen; (e) Halimat writes neutral copy, for example "Keep my account" with no "Are you sure" and no loss wording; I sign it off |
| 5 | #148 sign-in copy: "Sign in again to finish deleting your account." with the button "Sign in" | **Approved.** It's true: the account exists, this phone was signed in, and once they sign in the same request continues (C1, item 1). It doesn't say the data was deleted and doesn't blame them. Condition: shown only on the 401 path of "still pending", never on "unknown" in general. Seima translates; native review as usual |
