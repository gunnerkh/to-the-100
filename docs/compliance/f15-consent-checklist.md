# F15 consent and deletion checklist

| | |
|---|---|
| Status | 1.0, 1 Dec 2026. **Guidance, not legal or medical advice.** Items marked **(verify)** go to counsel in the lawyer pack (section 7) |
| Author | Dr. Fatima (clinical and compliance) |
| For | Sulaman (screens and phone erase), Gunduz (server erase and `delete-account`), Halimat and Seima (copy), Malik (test cases), Hirao (review) |
| Founder decisions | **51** (turning health information off keeps the data, unused; a separate two-step "Delete my health information" in F15 deletes it; declining in onboarding still clears the answers), **53** (after that delete, past Health days are never re-imported; new days still come in if health is on), **55** ("Turn it on" opens the health consent; nothing turns on without agreement) |
| Sources | [F15 technical plan](../architecture/f15-privacy-and-account-plan.md), [other-screens: Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026), [compliance 3.3 ruling of 1 Dec 2026](compliance.md#33-consent-matrix), [privacy policy, Health Connect section 0.2](privacy-policy-health-connect.md) |
| Review | Dr. Fatima reviews the built screens and the server erase against this list in a later round (section 8). A build that fails a **must** item doesn't go outside the team |

Every item is a **must** unless it says "should". IDs are stable so Malik can map test cases to them.

## 1. Gate (unchanged from the 1 Dec ruling)

- **G1.** "Delete my health information" and "Delete my account" ship **in the same release**, and the health-off dialog switches to `bodyWithDelete` in that release. No build reaches anyone outside the team before that (compliance checklist 7).
- **G2.** Every sentence the user sees about stopping, keeping or deleting (screens, dialogs, privacy policy, store forms) is true of **that build**. Phone-only builds say "from this phone"; server wording appears only once the server part is built and tested (G3).
- **G3.** Server wording ("our servers", "your other phones", "backup copies within 30 days") ships only when Gunduz's erase, the health epoch, `delete-account` and the backup rule pass their pgTAP and integration tests, and the restore runbook has been tried once.

## 2. "Delete my health information" (decision 51)

### 2.1 What it must remove

| # | Must remove | Where |
|---|---|---|
| H1 | Every row, live and tombstoned, of every table classed `health`: check-ins, `food_days`, activities, extras, `health_daily`, `health_numbers` (lab values included), weekly and periodic answers (WHO-5, purpose, waist, typed weight), `tobacco` (status, quit dates, quit-mode events), `focus`, `score_snapshots`, any stored `ScoreResult` | Phone (one transaction) |
| H2 | Their `sync_outbox` entries, parked ones included, and their pull cursors | Phone |
| H3 | `profile.wheelchair` set to **unanswered (`NULL`)**, never "No"; Activity asks again before it scores steps | Phone and server |
| H4 | Onboarding `mainFocus`, `reasons`, `reasonOther` (and any later voice transcript of them) | Phone (`onboarding_state.answers`) |
| H5 | Lab report files kept outside SQLite (when F7 adds them), deleted after commit with a retry flag | Phone |
| H6 | Deleted pages: `wal_checkpoint(TRUNCATE)` and `VACUUM` after commit, `vacuumPending` if killed | Phone |
| H7 | In-memory stores, caches and scheduled notifications that hold health content (check-in, meal log, weekly review, Home, focus nudges) | Phone |
| H8 | Any product event whose name reveals a health fact (there should be none; the name test keeps it so) | Phone and server |
| H-S1 | Hard delete (not tombstones) of every registry table with `erase_with_health` for the user, in one transaction, plus `profile.wheelchair = null` | Server, before any hosted backend |
| H-S2 | Buddy view empty for the deleted data in the same transaction | Server |
| H-S3 | Other phones: the health epoch makes them erase locally and drop unpushed health rows; nothing comes back (E4) | Server and phones |
| H-S4 | Backups expire within **30 days**, and a restore replays erasures (`health_epochs.erased_at`) before restored data is used | Server operations |
| H-S5 | Offline: `healthErasePending` blocks every sync pass until the server erase succeeds | Phone |
| H-S6 | Processors hold no health content: crash logs strip input and screen content; the AI vendor keeps nothing (DPA) | Configuration, checked once per release |

### 2.2 What it must keep (and say so on step 1)

- **K1.** The account, sign-in and paid plan (deleting doesn't cancel a store subscription).
- **K2.** `profile` birth year, sex, height, typical day, region, language, hide-weight flag; `user_settings` (consent market only, allow-listed columns); local settings; buddies.
- **K3.** **Every `consents` row**, which holds purpose, version, language, time and decision only, never health content (GDPR Art. 7(1) and 5(2) proof). Unsynced consent outbox entries stay queued and are pushed (E6).
- **K4.** Apple Health and Health Connect data: never written to or deleted by us. If the app ever writes to them, `kept.healthApp` must say those entries stay there and where to delete them.
- **K5.** `health_epochs` holds only `user_id`, `epoch`, `erased_at` (column allow-list test) and goes with the account.

### 2.3 Behaviour

- **B1.** Works with health information **on or off**, and offline (phone part at once, server part pending).
- **B2.** All or nothing on the phone (one SQLite transaction). The failed state's "nothing was changed" must be literally true.
- **B3.** Device authentication first when app lock is on.
- **B4.** Health off and data kept (decision 51) means: not scored, not synced, not sent anywhere, not read by AI, not shown to buddies. Turning health off must never itself delete anything. **Exception:** declining the health consent in **onboarding** clears the answers given so far (no history yet).
- **B5.** The local database stays excluded from iCloud and Android backups (compliance 3.6); otherwise "deleted from this phone" isn't true.

### 2.4 No re-import after a delete (decision 53)

- **R1.** `healthImportSince` is set to the **moment of deletion** (not the start of the day). Flooring to midnight would copy back data from earlier that day, which the user just deleted.
- **R2.** It persists through turning health off and on, a new consent grant, a new Health permission grant, an app update and a consent re-ask after a version floor change. Only account deletion or the sign-out wipe removes it, and then R4 applies.
- **R3.** Phones that follow another phone's erase (the `health_erased` path) set `healthImportSince` to **no earlier than the server's `erased_at`**. Using the server time is preferred; using the follower's own "now" is also compliant (it can only skip new data, never bring old data back).
- **R4.** **A new phone, a reinstall or signing in again** to an account with `erased_at` set reads `erased_at` from the server before its first Health read and uses it as the floor. Without this, the 30-day first read on a new phone brings back the deleted days. **Gap in the F15 plan today; Hirao and Gunduz to add it** (sync pull of the user's own epoch row, or return it from `sync_pull`). Phone-only beta: a reinstall has no account to link to, so a fresh install with a fresh consent is a new start; acceptable.
- **R5.** New days come in as usual while health is on; nothing comes in while health is off.
- **R6.** Copy says what happens: `restartLine` is shown only while health is on. **Change request (Halimat, Seima):** "from today on" should read **"from now on"** to match R1: "Your score will start again from the beginning, and the app will copy steps and sleep from {healthApp} again, from now on. To stop that, turn off health information first." The privacy policy already says "from the moment you deleted onwards".

## 3. "Delete my account"

### 3.1 What it must remove, and when

| # | Must remove | When |
|---|---|---|
| A1 | Every registered user table on the server (`delete_user_data`): health tables, profile, settings, `consents`, `events`, `ai_log_attempts`, buddy links, family membership, `health_epochs` | **At once** (step 1 of `delete-account`); the function answers success only after this |
| A2 | RevenueCat subscriber record; Apple Sign in token revoked (Apple requirement); `auth.users` row | At once, or by the hourly retry job; target within 24 hours, must be within 30 days |
| A3 | Backups containing the user | Expire within **30 days**; a restore re-runs pending deletions (`account_deletions`) before use |
| A4 | `private.account_deletions` row (id and times only, no content) | 30 days after `auth_deleted_at` |
| A5 | Phone: database and its key, session, scheduled notifications, app lock setting (`tothe100.app-lock.v1`), export folder, onboarding state, Need help country and other local settings | After the server succeeds (server first, then phone); the wipe marker finishes an interrupted wipe |
| A6 | Crash logs: contain no health content; expire after 90 days | Disclosed in the privacy policy; not deleted per user unless the processor supports it **(verify that 90-day expiry is acceptable without per-user deletion)** |

- **A7.** Offline while signed in: refused with a message; nothing changes (E9). Server failure: nothing on the phone is deleted.
- **A8.** Family payer: the group ends, members return to Free, their own data untouched. Members are not told why beyond "the family plan ended" (no reason, no name of the action).
- **A9.** Buddies stop seeing anything at once; they are not told the account was deleted beyond the link disappearing.
- **A10.** **Consent records after account deletion:** deleted with the account in v1 (A1). Keeping a minimal record (purpose, version, decision, time, a non-reversible id) for a limited period as proof of consent is a counsel question (section 7, L3). Don't build retention until counsel answers.
- **A11.** Google Play: a **web link** where users can request account deletion without the app, listed in the Play Console Data safety form (Play's account deletion policy) **(verify current Play requirements)**. Apple: deletion starts inside the app (guideline 5.1.1(v)); done.
- **A12.** Device authentication first when app lock is on; Sign in with Apple users re-authenticate once for the revoke code.

### 3.2 Time limits that this design meets

Live data at once and backups within 30 days meets: GDPR Art. 12(3) (one month); APPI "without delay" for 利用停止等 requests **(verify)**; Washington MHMDA and California CCPA/CPRA (45 days to respond; MHMDA lets archive and backup deletion take up to 6 months **(verify)**); Azerbaijan **(verify, Q8 and Q17)**. We use the strictest common target, 30 days, everywhere.

## 4. Wording rules for both confirms

Applies to step 1 and step 2 of both flows, the done and failed states, the health-off dialog and the privacy policy.

- **W1.** Two steps, always: step 1 lists what is deleted and what stays; step 2 is a short confirm. "Cancel" / "Keep it" are as easy to reach and as visible as the delete button (no greyed or tiny cancel). No countdown, no pre-selected choice.
- **W2.** Name the action exactly as the row: "Delete my health information", "Delete my account". The step 2 button says what it does: "Delete" (health, approved), **"Delete account"** (account, suggested). Never "OK", "Yes", "Continue" on step 2.
- **W3.** Say plainly what goes and what stays, and that it can't be undone. Never "wipe", "erase forever", "lose", "lost", "destroy".
- **W4.** No guilt or pressure: no "Are you sure you want to lose all your progress?", no score shown as something being thrown away, no "Your buddies will miss you". No red, no warning icon on the health delete (approved style); the account delete may use the platform's destructive style for the step 2 button only.
- **W5.** No health judgements, no disease names, no "risk" in any deletion text (compliance 2.3). The lists name data kinds ("health numbers", "tobacco answers"), never conditions.
- **W6.** Time words must match the build: "from this phone" until G3; then "straight away" for live data and "within 30 days" for backups. Never "immediately and completely" (backups).
- **W7.** The subscription notice is on step 1 of the account delete, with a link to the store's subscription settings: "Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {storeName} first." The health delete says the same in `kept.account` (approved).
- **W8.** Offer the export before deleting (`exportLine`), once Export my data exists. Not as a hurdle: a link, not an extra step.
- **W9.** Failed states say nothing was changed only when that is true (B2, A7), and never use the word "error".
- **W10.** Every line goes through Halimat (copy), Seima (AZ and JA, glossary), Dr. Fatima (HW); deletion and consent lines stay LEGAL until counsel answers.

**Suggested account-delete copy for Halimat** (safe starting point; she owns the final words):

| Part | English |
|---|---|
| Step 1 title (existing row 363) | Delete everything? |
| Intro, phone-only | This deletes your account and everything To-the-100 has saved on this phone. The app will start again from the beginning. |
| Intro, hosted | This deletes your account and everything in it, on this phone, your other phones and our servers. |
| Deleted list | Your health information, score history, check-ins and logs; your profile and settings; your buddy connections; your family plan membership |
| Kept | Everything in {healthApp}. We only delete our copy. |
| Family payer only | Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted. |
| Subscription (W7) | Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {storeName} first. |
| Undo line | This can't be undone. |
| Step 2 title | Delete your account now? |
| Step 2 body, phone-only | Everything is deleted from this phone straight away. This can't be undone. |
| Step 2 body, hosted | It's deleted from our servers straight away, and from backup copies within 30 days. This can't be undone. |
| Step 2 buttons | Delete account · Keep account |
| Offline | Connect to the internet to delete your account. Nothing has been deleted. |
| Failed | Your account wasn't deleted. Something stopped it, and nothing was changed. You can try again. |

## 5. "Turn it on" (decision 55)

- **T1.** Every "Turn it on" entry (Home score card, area detail, How your score works, Me → Privacy and data row, the done state's "You can turn it back on in Me") opens the **health consent screen** (onboarding screen 3's text, at the current version and market form). Never a bare toggle, never a silent flip.
- **T2.** Nothing changes until the user agrees: no scoring, no Health read, no sync, no Health permission prompt before agreement. Closing or Back stores nothing and leaves health off. "Not now" stores `granted = false`.
- **T3.** Agreement stores a new `consents` row (purpose, version, market, language, time). In Azerbaijan the checkbox form applies (consent counts only ticked and confirmed).
- **T4.** The Health permission prompt comes only **after** agreement, and only if the platform permission is missing.
- **T5.** AI reading stays off after turning health back on; the next AI tap shows the AI consent (decision 44).
- **T6.** If the data was kept (decision 51), the same data comes back into the score. If it was deleted, the score starts from nothing and R1-R5 still apply (no re-import).
- **T7.** If the market's version floor has moved, the current text is shown, never the one the user saw before.

## 6. Market points

| Market | Points for F15 | Basis |
|---|---|---|
| EU / EEA | Erasure on request and after withdrawal; withdrawal as easy as giving; respond within one month; storage limitation; tell processors; keep proof of consent; privacy by design (the epoch, R4) | GDPR Art. 17(1)(a)(b), 7(3), 12(2)-(3), 5(1)(e), 19, 28(3)(g), 7(1), 5(2), 25 |
| UK | Same as the EU for v1; separate `uk` market so a UK-only change is possible | UK GDPR; Data (Use and Access) Act 2025 changes to subject requests **(verify)** |
| Japan | Health information is special care-required information; requests to stop using or delete (利用停止等) answered without delay; the purposes of use in the Japanese policy must mention deletion and retention | APPI Art. 35 (after the 2020 amendment) and Art. 22 (delete when no longer needed) **(verify article numbers)**; Japan Q23 |
| Azerbaijan | Subject's right to have data destroyed; whether withdrawal requires deletion without a request; whether the checkbox form is valid; Azerbaijani-language texts | Law on Personal Data (2010, amended), article **(verify)**; Azerbaijan Q8, Q17, Q18 |
| US | Every deletion claim must be true (deception); right to delete consumer health data including from processors and backups; a consumer health data privacy policy (Washington); deletion requests within 45 days; a health data breach includes unauthorised disclosure | FTC Act s. 5; Washington MHMDA RCW 19.373 **(verify sections)**; CCPA/CPRA Civ. Code 1798.105 and 1798.130 **(verify)**; FTC Health Breach Notification Rule; Nevada SB 370 and Connecticut consumer health data rules **(verify)** |
| Stores | In-app account deletion (Apple 5.1.1(v)), Sign in with Apple token revoke; Play: in-app and web deletion, Data safety form lists deletion | Apple App Review Guidelines; Google Play User Data policy **(verify current text)** |

## 7. For the lawyer pack (add to the lists the founder sends)

- **L1.** (All markets) Is a separate in-app "Delete my health information" that keeps the account, plus account deletion, enough to meet the erasure right, or must users also be able to delete single items (one check-in, one lab report)? We plan item-level editing but not item-level deletion of every kind in v1.
- **L2.** (All markets) After a health delete we keep the consent records (purpose, version, language, decision, time). Lawful? For how long?
- **L3.** (All markets) After **account** deletion, may or must we keep a minimal consent and deletion record (no health content, non-reversible id) as proof, and for how long? v1 deletes it.
- **L4.** (EU, UK, US) Backups expire within 30 days and a restore replays deletions. Is 30 days acceptable for backups under GDPR Art. 17 and the MHMDA archive rule?
- **L5.** (EU, UK) Crash logs (no health content, 90 days, processor) are not deleted per user on account deletion. Acceptable?
- **L6.** (All) The wording of both confirms and the privacy policy's "How to stop and delete" block (attach section 4 and the policy 0.2).
- **L7.** (US) Is our privacy policy plus the in-app flows enough to meet the MHMDA deletion right, including notice to processors (RevenueCat, hosting, crash reporting)?
- Already in the pack: EU Q28, Japan Q23, Azerbaijan Q17 (erasure after a withdrawal without a request). Their answers decide `{SERVER_COPIES_ON_HEALTH_OFF}` in the policy and the server line of the health-off dialog.

## 8. My review in the later round

I will check, on a phone-only build and later on a hosted build: every H, K, B, R, A, W and T item; the AZ and JA screens at 200% text; the policy 0.2 text against what the build does (G2); and Malik's evidence for R1-R4 (a delete at midday leaves the morning's steps out; a second phone and a fresh sign-in don't bring deleted days back). Sign-off is recorded in compliance 3.3.

*This checklist is guidance from the clinical and compliance advisor, not legal or medical advice. Items marked (verify) need a qualified lawyer in that market.*
