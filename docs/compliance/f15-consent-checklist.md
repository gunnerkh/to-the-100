# F15 consent and deletion checklist

| | |
|---|---|
| Status | 1.2, 1 Dec 2026 (1.2: 9.5, Round 20 sign-off of the account-delete text, `restartLine` reworded, deletion receipts retention). 1.1, 1 Dec 2026 (1.1: R4 server part built in #113; new A13; section 9, sign-offs for Round 18). 1.0, 1 Dec 2026. **Guidance, not legal or medical advice.** Items marked **(verify)** go to counsel in the lawyer pack (section 7) |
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
| H5 | Lab report files kept outside SQLite: **none in Version 1** (founder decision 67, 5 Dec 2026: the lab photo is read, then discarded; keeping it is Coming soon). When it ships: deleted after commit with a retry flag. V1 still deletes unfinished lab extractions and their in-memory results | Phone |
| H6 | Deleted pages: `wal_checkpoint(TRUNCATE)` and `VACUUM` after commit, `vacuumPending` if killed | Phone |
| H7 | In-memory stores, caches and scheduled notifications that hold health content (check-in, meal log, weekly review, Home, focus nudges) | Phone |
| H8 | Any product event whose name reveals a health fact (there should be none; the name test keeps it so) | Phone and server |
| H-S1 | Hard delete (not tombstones) of every registry table with `erase_with_health` for the user, in one transaction, plus `profile.wheelchair = null` | Server, before any hosted backend |
| H-S2 | Buddy view empty for the deleted data in the same transaction | Server |
| H-S3 | Other phones: the health epoch makes them erase locally and drop unpushed health rows; nothing comes back (E4) | Server and phones |
| H-S4 | Backups expire within **30 days**, and a restore replays erasures (`health_epochs.erased_at`) before restored data is used | Server operations |
| H-S5 | Offline, or the server erase keeps failing: `healthErasePending` holds back every sync pass until the server erase succeeds. Until then only consent answers and the country are sent, and nothing is fetched (RF-136). The same applies while a phone that has just signed in can't ask whether an earlier delete exists (RF-134) | Phone |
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
- **R4.** **A new phone, a reinstall or signing in again** to an account with `erased_at` set reads `erased_at` from the server before its first Health read and uses it as the floor. Without this, the 30-day first read on a new phone brings back the deleted days. **Server part built (#113, 1 Dec 2026):** `public.health_erase_status()` returns the caller's epoch and `erased_at`. Still open: the phone must call it before its first Health read after sign-in, and Malik's fresh-sign-in test (section 8) must pass on a real hosted project. Phone-only beta: a reinstall has no account to link to, so a fresh install with a fresh consent is a new start; acceptable.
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
- **A13.** (Added 1 Dec 2026) **The user's other signed-in phones.** The F15 plan doesn't yet say what another phone does when its account is gone. Before any account-delete text says "your other phones", that phone must run the same wipe (A5) the next time it reaches the server and learns the account is gone, and Malik tests it. Until then, the account-delete text names only "this phone" and "our servers" (Hirao, Gunduz).
- **A14.** (Added 1 Dec 2026) **A lost answer is not a failure.** `delete-account` answers success once step 1 is done. If the request was sent but no answer came back (timeout, connection dropped), the phone can't know whether the data is gone, so "nothing was changed" may be false (W9). That case needs its own state and copy (section 9.2, item 7). A retry after the server finished must lead to the phone wipe, not to a second "failed" (for example, treat "account no longer exists" after a sent request as done) (Hirao, Sulaman, Gunduz).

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
- **L6.** (All) The wording of both confirms and the privacy policy's "How to stop and delete" block (attach section 4 and the policy 0.2). **Added 23 Dec 2026 (Dr. Fatima):** The delete text says: "This deletes your health information from this phone, your other phones and our servers." There are two exceptions. (a) If another phone wasn't signed in when the deletion ran, entries made on it stay there. (b) If the person had just signed in on a new phone, but that phone hadn't reached our server yet, the entries made on it before then also stay. When the phone connects, they are saved to the account only if the person's latest answer to the health agreement is still a valid yes. Otherwise they stay on that phone only and aren't used. The person can remove them by deleting again on that phone. About timing: the app has no background sync. Another phone therefore removes its copy the next time the app is opened there, signed in and with an internet connection, also if health information is turned off or paused there. In the same way, a deletion made offline, or after the person's sign-in has ended, reaches our servers the next time the app is open on that phone, signed in and with an internet connection. The delete screen says when the other phones are cleared (attachment D, part 3, step 1). Is "your other phones" still accurate with exceptions (a) and (b), or should the text say, for example, "your other phones that are already connected to your account"? The same exceptions apply to the offline text (L12) and to "your other phones" in attachment B. Must these texts mention them?
- **L7.** (US) Is our privacy policy plus the in-app flows enough to meet the MHMDA deletion right, including notice to processors (RevenueCat, hosting, crash reporting)?
- **L8.** (All markets; added 3 Dec 2026) **Privacy-policy line for the deletion receipt.** Proposed text: "When you ask us to delete your account, your phone sends us a random code so it can later check that the delete is done. Until then, the code is stored with your account. After your account is deleted, we keep the code for up to 1 year without anything that could identify you, then delete it." Facts: the server keeps a SHA-256 hash of a random secret made on the phone; before the delete, a row links the hash to the user id (at most 20 per user); that row is deleted in the same transaction as the account; afterwards only the hash and a creation date remain, with no user id, for up to 1 year (backups 30 days). Questions: (a) Is the unlinked hash still personal data, given the phone deletes its secret once the check succeeds? (b) If it is, is the legal basis legitimate interest (making sure the erasure finished on the person's phone) or compliance with the erasure duty, and is 1 year proportionate? (c) Is the line accurate and enough for GDPR Art. 13, APPI purposes of use, the Azerbaijani policy and the Washington consumer health data policy? Source: [receipt registration check](receipt-registration-check-2026-12-02.md) sections 1 and 4; checklist 9.5.
- **L9.** (All markets; added 3 Dec 2026) **Deleted items left out of both exports.** When a person deletes a check-in, answer or focus, the phone and the server keep an empty sync record (id, its natural key such as the day, a "deleted" flag, the update time and a device id; no content) so other phones learn the item is gone. Export my data leaves these records out of both the phone and the server sections; the export format says deleted items are not included. Does this meet the right of access and portability (GDPR Art. 15 and 20; UK GDPR; APPI disclosure request; CCPA right to know; MHMDA right to confirm and access; Azerbaijan), given that the record still shows the day of a deleted item? Or must the export list them (for example "1 deleted check-in, 12 Nov 2026")? Source: receipt check 5.3; [export check](export-privacy-check-2026-12-02.md) R2.
- **L10.** (All markets; added 3 Dec 2026) **Deletion-request rows left out of Export.** While a delete is pending, `account_deletion_requests` holds the receipt hash, the user id and the creation time (at most 20 rows). We treat it as a short-lived security token, like a password hash, and leave it out of Export my data. Is that compatible with the right of access (Art. 15; the same laws as L9)? If not, is a plain line enough, for example "A request to delete your account is pending since {date}", without the hash? **Added 22 Dec 2026 (RF-129):** the same question for `private.health_erase_requests` (user id, a random request id, erase count, time; no health data), kept with the account so that one "Delete my health information" runs once. The export already gives the time of the latest erase. **The note kept after a sign-out (Dr. Fatima, 22 Dec 2026):** "If a person signs out before their request to delete health information has reached our servers, the phone keeps a small note (account ID, times, request id and a counter; no health data) so the delete can be finished when they sign in on that phone again. It has no time limit. On iPhone it can stay after the app is deleted. If the account is deleted on another phone, the note can stay on this one with an ID that no longer leads to an account. Is this acceptable without a fixed end date, may we leave the note out of the export, and does the privacy policy need to mention it?" Source: receipt check C6; compliance 3.4.
  - **Draft line for the privacy policy, for counsel. Not to be published** (Dr. Fatima, 22 Dec 2026): "If you sign out before your request to delete health information reaches our servers, your phone keeps a small note so we can finish the delete when you sign in on that phone again. The note has no health information in it. On iPhone, it can stay on the phone after you delete the app."
- **L11.** (All markets; added 3 Dec 2026) **Deleting an account by email.** When the app can't finish a delete (the 20-registration cap), it says "Email us at {supportEmail} and we'll delete your account for you." Please review the draft process in section 10: (a) Is confirming the request through the email address on the account (or a sign-in on our web page) a reasonable identity check, without asking for ID documents? (b) Does the time limit start when the email arrives or when the identity is confirmed (GDPR Art. 12(3) one month; MHMDA and CCPA 45 days; APPI "without delay"; Azerbaijan **verify**)? (c) How long may we keep the support email and the log line that the deletion was done (ties to L3)? (d) Is the in-app sentence acceptable as a promise, and is the reply text in step 5 accurate?
- **L12.** (All markets; added 6 Dec 2026, register RF-90) **Health delete while offline.** A person with an account can delete their health information with no connection, or after their sign-in has ended. The phone erases at once, but the server copies are erased only the next time the app is open on this phone, signed in and with an internet connection (the health epoch, H-S3). If that never happens, for example the app is removed first, the server copies stay until the account is deleted. If another phone hasn't learned about the deletion yet, for example because it is offline, health information added there in the meantime is deleted too, even after our servers have deleted theirs. The text is `doneServerPending` (RF-162). Questions: (a) Does the erasure right (GDPR Art. 17 and 12(3); APPI; MHMDA; Azerbaijan **verify**) start when the person taps Delete on the phone or when our server learns of it? (b) Is this text enough, or must we offer another route, such as email support (L11)? (c) The text says that health information added on another phone before our servers have deleted theirs is deleted too. Must it also say that this can happen after that? Source: the plan in the #233 review comments.
- **L13.** (All markets; added 23 Dec 2026; approved by Dr. Fatima, 23 Dec 2026) **The health agreement should name what people log.** The "Read more" text of the health agreement now says: "What we use: the answers you give in this app, and the health data you allow us to read." People also log food and drinks, by photo or voice. For signed-in people, the food groups from these logs are saved to their account; the amount of alcohol stays on the phone. The number of drinks in the daily check-in, which a log can fill in, is saved to the account. For version 1.0 we propose: "What we use: the answers you give and what you log in this app, such as food and drinks, and the health data you allow us to read." Questions: (a) Is this clear and complete enough for consent to use health data in each market, or must the text name more kinds of data, for example alcohol, smoking, mood, or blood pressure and blood test results? (b) Is it enough to say this under "Read more", or must it stand beside the checkbox? (c) The checkbox says: "I agree that To-the-100 may process my health information to calculate my score." A line above it says: "We use it only to build your score and suggestions." Must the checkbox name suggestions too? We also use drinks answers and logs to decide when to show a safety note about alcohol. Is that covered? (d) Please approve or correct the exact English wording. (e) The text also says: "Where it is kept: encrypted on this phone. Nothing leaves the phone until you sign in." After sign-in, health information is also saved on our server. We propose: "Where it is kept: encrypted on this phone. When you sign in, also on our servers in {region}." Is that enough, or must the agreement also name the company and who receives the data? **We need the answer before version 1.0 goes into a build:** by Fri 22 January 2027 for a 1 February beta. Source: `onboarding.consent.details.what`, `.checkbox`, `.pointUse`.
- **L14.** (All markets; added 23 Dec 2026, Dr. Fatima; facts by Hirao) **Asking for the health agreement again.** When a person changes their country in the app, or the agreement changes, we show the health agreement again. Until they answer, we stop calculating the score, reading Apple Health or Health Connect, AI reading, and syncing health data in both directions. Only consent records and the country group still sync. What they saved is kept. Answers they add in the meantime stay on the phone, and are sent only if they agree. "Agree and continue" with a ticked box is a yes. "Continue without agreeing" is a no: it turns off health information, and AI reading if it was on. Closing the screen stores no answer. The texts are in attachment D, part 1. Questions: (a) Are these texts clear and correct? (b) Is "Continue without agreeing" a good enough label for a no when an agreement is asked again? (c) May we keep the saved data while the person hasn't answered, and for how long? **We need the answer by Fri 22 January 2027 for a 1 February beta.**
- **L15.** (All markets; added 23 Dec 2026, Dr. Fatima) **The language of the agreement.** Which agreement a person gets depends on their country. Its language doesn't: it follows the language of the phone. The app has English, Azerbaijani and Japanese. If the phone uses none of these, the app shows English. For example, a person in the UK with a Japanese phone reads the UK agreement in Japanese. The AI reading agreement works the same way, and the deletion texts also follow the phone's language. We save the language with each answer to an agreement. Questions, for each country: (a) Is consent valid in each of these three languages, if the person understands it? If not, which languages may we show? (b) Which language versions must be checked before people in that country use the app? Can counsel clear all three, or is a checked translation of the cleared version enough? (c) If we may not show one of them, what must the app do for a person whose phone uses it? (d) If the phone's language is one we don't have, is the English text enough? (e) Do the same answers apply to the privacy policy and the deletion texts? (f) (EU, US) **One text for several countries.** In the app, the EU countries, Norway, Iceland, Liechtenstein and Switzerland are one choice, and so is the whole US. May one agreement text, one legal line and one form (checkbox or statement) cover every country in the first group, for both the health agreement and the AI reading agreement? Or do some countries need their own, for example because of national rules on health data (GDPR Art. 9(4))? If one text is enough, must we ask again when a person moves from one of these countries to another? The same for the US states. For Switzerland, see also EU Q34. (The answer to (f) decides how the country goes into the AI agreement's version, RF-172.) **We need the answer for a country before anyone there joins the test.** Overlaps with Azerbaijan Q18(c) and EU Q14. Source: `apps/mobile/src/i18n.ts`, `resolveLanguage`. The copies name an example that fits each market.
- **The copies have newer facts than L2-L5, L7-L9 and L12 above** (Hirao, 23 Dec 2026): what is planned, the device ID in the consent records, the 30-day technical record after an account deletion, single-item deletion, and no automatic deletion of unused accounts. For these, the copies count.
- **L1-L15 are copied into each market's list** (Kataoka, 23 Dec 2026), following the markets in brackets: [EU, UK and US](lawyer-questions-eu-uk-us.md), [Japan](lawyer-questions-japan.md), [Azerbaijan](lawyer-questions-azerbaijan.md). The copies leave out our code names and the laws of other markets. The texts they ask about are in [attachment D](lawyer-attachment-d-consent-and-deletion-texts.md). If a question changes here, change the copies too.
- Already in the pack: EU Q28, Japan Q23, Azerbaijan Q17 (erasure after a withdrawal without a request). Their answers decide `{SERVER_COPIES_ON_HEALTH_OFF}` in the policy and the server line of the health-off dialog.

## 8. My review in the later round

I will check, on a phone-only build and later on a hosted build: every H, K, B, R, A, W and T item; the AZ and JA screens at 200% text; the policy 0.2 text against what the build does (G2); and Malik's evidence for R1-R4 (a delete at midday leaves the morning's steps out; a second phone and a fresh sign-in don't bring deleted days back). Sign-off is recorded in compliance 3.3.

## 9. F15 round sign-offs, 1 Dec 2026 (Round 18)

Dr. Fatima. Guidance, not legal or medical advice. Founder decisions 52-55 checked in the [decisions log](../product/decisions-log.md).

### 9.1 F10: Smoke-free lines after decision 54: **approved**

| Key | Approved English | Note |
|---|---|---|
| `pillar.smokeFree.pointsFromQuit` (inventory 523) | Points start the day after your quit date and rise over the years after. | Replaces "Points start from your quit date…". Shown only before points start (no plan, quit date ahead), so "rise over the years after" looks forward and is true |
| `scoreInfo.smokeFreeQuit` (inventory 585, K5 condition) | For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. | Keeps the K5 co-sign condition exactly true with decision 54. Replaces the wording in [version scheme 2](version-scheme-and-lawyer-pack-2026-12-01.md#2-k5-smoke-free-disclosure-scoreinfosmokefreequit) |
| `pillar.smokeFree.quitDayOne` | Day 1 of your quit plan. Your Smoke-free points start tomorrow, after your first full day. | Also in F10: approved. No praise, pressure or slip warning |
| `pillar.smokeFree.pointsStartTomorrow` | Points start tomorrow, after your first full smoke-free day. | Also in F10: approved. A slip on day 1 still gives points on day 2 (pillar-detail 11), so the line errs toward encouragement, never toward a promise the score takes back |

- **For Seima (AZ, JA):** translate the meaning "0 up to and including the quit date; points from the next day" (JA e.g. 「禁煙開始日の翌日から」). Avoid a form that reads "until the end of the day after". Area name per G11.
- **For Halimat and Malik:** pillar-detail test 22 ("Points start from your quit date…") and test 25 ("…until their quit date…") must use the new strings. If the `smokeFree` quit-year bands change, `scoreInfo.smokeFreeQuit` changes with them (HW).

### 9.2 Account-delete copy (Sulaman's draft, `me.privacy.deleteAccount.*`): **changes required**

Checked against W1-W10 and A1-A14. Fine as drafted: two steps; Cancel and Keep account are full buttons next to the action; no countdown; "Delete account" / "Keep account" on step 2 (W2); no "wipe", "lose" or guilt (W3, W4); no health words (W5); the store notice and store link are on step 1 (W7); offline and failed bodies (W9, given item 7); `wipeFailed` keeps the user on the retry.

Required changes (Halimat owns the final words; the suggested table in section 4 is still a safe start):
1. **Step 1 must list what is deleted and what stays (W1, W3).** Today it has only the intro, the store notice and the Health app line. Add "What's deleted" and "What stays" as in the health delete. Deleted: your account and sign-in; your health information, score history, check-ins and logs; your profile and settings, including reminders and app lock; your buddy connections; your family plan membership (once Family exists). Stays: everything in {healthApp} (we only delete our copy); a paid plan bought in a store, until you cancel it (item 4).
2. **Two variants for the scope words, chosen by whether the user has a server account (W6, G2, G3).**
   - No server account (phone-only beta, `noAccount`): intro "This deletes everything To-the-100 has saved on this phone. The app will start again from the beginning."; `confirmBody` "Everything is deleted from this phone straight away. This can't be undone."
   - Server account: intro "This deletes your account and everything in it, on this phone and on our servers."; `confirmBody` "It's deleted from our servers straight away, and from backup copies within 30 days. This can't be undone."
   - The draft `confirmBody` "Your account and everything in it are deleted straight away" is **not acceptable** in either build: it implies backups go at once, and it promises a server account where there is none.
3. **No "your other phones"** in the account text until A13 is built and tested. The health delete may say it once H-S3 passes (the epoch covers it).
4. **Store notice (W7):** `{store}` comes from the phone's platform, which is wrong for someone who bought on the other platform. Use the store the purchase came from when known (RevenueCat), otherwise neutral wording: "Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in the store where you bought it, before you delete." Keep the "Manage your paid plan" link.
5. **Export link (W8):** when Export my data ships in the same release (F15 plan 4), step 1 shows `exportLine` as a link, not an extra step.
6. **Family payer line (A8):** shown only to a family payer, once Family exists: "Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted."
7. **Unknown result (W9, A14):** new state for "request sent, no answer". Suggested: title "We couldn't check if your account was deleted", body "Your connection stopped before we heard back. Try again to finish." Buttons "Try again" and "Not now". Never "nothing was changed" there.
8. **Should:** `wipeFailedBody` adds "It also finishes the next time you open the app." (true: the wipe marker, A5). After a successful delete, onboarding screen 1 shows a one-time line "Your account is deleted." so the user knows it worked.
9. **W10:** every line, including the new ones, goes through Seima (AZ, JA) and stays LEGAL until counsel answers L6. Malik checks A12 (device authentication first when app lock is on) and that step 1's Continue is not in destructive style (W4).

### 9.3 Scoring spec 6.3 wording for decision 54 (for Hirao): **this wording accepted**

Replace the "Quit mode" and "Years since quitting" bullets with:

> - **Quit mode (decision 54).** The quit date is day 1. Up to and including the quit date, Smoke-free counts 0 (level `quitPlan`), as for current smokers. From the next check-in day (which starts at 04:00 local time, as everywhere in this spec), the user counts as "quit less than 1 year", unless they have reported smoking on 3 or more of the last 7 days, in which case they count as current. Single slips do not change status. Choosing "Today" sets the quit date to the current check-in day.
> - Years since quitting are counted from the quit date, so the 1, 5 and 15-year steps come on those anniversaries without new input.

Add test case: "Quit mode, today's check-in day is the quit date → Smoke-free = 0, level `quitPlan`; the next check-in day from 04:00, no smoking days reported → 6".

- "Once the quit date has passed" is retired: it doesn't say whether that means midnight or 04:00, or whether the quit date itself counts.
- **Recommendation, not a condition (Hirao and Kataoka decide):** don't count smoking reported **on the quit date itself** toward the 3-of-7 rule. Decision 54 exists because people often smoke on the morning they quit. Counting that day as a slip works against the same reason.
- The method text in 9.1 stays true with this wording. If the rule changes, `scoreInfo.smokeFreeQuit` changes too (K5).

### 9.4 Privacy policy and compliance 3.4

- `{DELETE_HEALTH_SERVER_SCOPE}` and the account line: the server part exists (#113). Both stay **pending a real-server test** ([policy 3.1](privacy-policy-health-connect.md#31-placeholders-and-lines-waiting-on-someone)). Phone-only wording is used until G3 passes on a hosted project.
- "Detailed records" corrected: the phone keeps no raw Health samples, only day values and the sleep times the user confirms (Hirao, F15 plan 4). Fixed in the policy (0.3) and [compliance 3.4](compliance.md#34-data-inventory-and-retention).

### 9.5 Round 20 sign-off, account-delete text (Halimat's revision, other-screens section 3): **approved with one wording change**

Dr. Fatima, 1 Dec 2026. Checked against W1-W10, A13-A14, G2-G3 and decision 58. HW signed off; every line stays **LEGAL** until counsel answers L6. Seima may translate the key table in [other-screens section 3](../design/other-screens.md#3-delete-my-account-f15) as it now stands.

| # | Item | Verdict |
|---|---|---|
| 1 | `unknownBody` and "never Nothing was changed after an unknown" | **Approved.** "May already be deleted" is honest in both directions; "Try again to finish" is true whichever way the first request ended; no blame, no "error" (W3, W9). The rule that an unknown is never followed by `offlineBody` or `failedBody` is required (A14). Signed-in only, so it ships outside the team only with G3. **Condition:** the "delete pending check" after Not now (Hirao, Sulaman) is built and tested before signed-in text leaves the team; until then a phone may keep data for an account that is gone |
| 2 | `restartLine` (decision 58) | **Changed.** The build (`healthImportFloor.ts`) drops steps by calendar date (midnight), which is privacy-safe at every hour: no step taken before the delete comes back. But after a delete between 00:00 and 03:59, the app's own "today" is still the previous check-in day (04:00), so "steps from tomorrow" points to a day whose steps are not copied. New words: "…and steps from the next full day, starting at midnight." True at any hour. **Condition (Malik):** test a delete at 23:30, 00:30 and 03:30 local time; no step total for the delete date or earlier is imported; the delete date counts as missing, never 0 |
| 3 | `storeNotice`, `storeNoticeAnyStore` | **Approved** (W7). The any-store version is true for free users, family members and plans bought on the other platform. "Before you delete" is advice, not a claim that cancelling later is impossible, so it stays |
| 4 | `keptPaidPlan` for someone with no plan | **Approved.** "If you have one" keeps it true, and the phone can't reliably know there is no plan (another platform). Keep it always shown |
| 5 | "Account" in the phone-only build (`row`, `title`, `wipeFailedTitle`, `doneTitle`, `deletedNotice`) | **Approved under W2.** The row must match the action name, and stores expect "delete account" wording (Apple 5.1.1(v)). The scope sentences (`intro`, `confirmBody`, `doneBody`) say "this phone" only and claim nothing about servers, so G2 holds. **Condition for `wipeFailedTitle`:** true only because the wipe marker makes the delete committed and it finishes on the next open. Sulaman must confirm the marker survives a thrown wipe (open point in section 3); if not, both that title and the "next time you open it" sentence must change before any build leaves the team. **For counsel (L6):** the phone-only privacy policy should say that "account" means the profile and data on this phone |
| 6 | `deletedNotice` on onboarding screen 1 | **Approved.** Shown once, only after a start-up wipe that succeeded. The flag that shows it must hold nothing but "show once" (no user id, no data). Announced to the screen reader like the other state titles. The same line may later be used for the pending-check path in item 1 |

**Server deletion receipts (Hirao, PR #124, architecture 5.4.1): 1-year retention accepted, with conditions.** `private.account_deletion_receipts` holds only a SHA-256 hash of a secret held on the phone and `created_at`, with no user id, no health content and no account data. It exists so a phone can learn that its account is gone and finish the local wipe, which protects the user (A14, A13). With content this small, keeping it for 1 year is proportionate (GDPR Art. 5(1)(c) and (e)): a phone left unused after "Not now" may not reach the server for months, and an expired receipt would leave health data on that phone. Conditions:
- The secret is random, at least 32 bytes, made on the phone, never derived from the user id, email or device id, and never sent anywhere in plain form; the phone deletes it once the check succeeds.
- Once the delete commits, no table or log links the hash to the user id (amended 2 Dec 2026: before the delete, `account_deletion_requests` may hold the link and is deleted in the same transaction as the account; [receipt registration check](receipt-registration-check-2026-12-02.md)). Request logs that hold an IP address next to the hash follow the normal log retention, not 1 year.
- `created_at` at day precision is enough (should); a nightly job purges rows older than 1 year, and a test proves it.
- A backup restore must not bring back purged receipts beyond the 30-day backup window (A3).
- The privacy policy mentions it in one line (replaced 2 Dec 2026 by the wording in the [receipt registration check](receipt-registration-check-2026-12-02.md) section 4). Add to L3 for counsel **(verify)**. A shorter period (for example 90 days) is also acceptable if product prefers; longer than 1 year is not.

## 10. Deleting an account by email: support process (draft for the founder)

Dr. Fatima, 3 Dec 2026. **Status: adopted by the founder, 10 Dec 2026 (decision 78; the founder owns the mailbox, a backup is named before `capBody` ships). Counsel reviews it as L11.** Guidance, not legal advice. Needed because `capBody` says "we'll delete your account for you" ([receipt check section 6](receipt-registration-check-2026-12-02.md#6-sign-off-halimats-round-22-delete-my-account-strings-148-3-dec-2026)). It applies to every deletion request that arrives by email, whatever brought the person there.

**Before `capBody` ships outside the team:** this process is adopted in writing, the mailbox is live, a named owner and a backup are set, and the reply templates exist in EN, AZ and JA (Seima translates).

1. **Mailbox and acknowledgement.** One support address (`support.email` in app config). Only the owner and the backup can read it, with two-factor sign-in; the mail provider is under a data processing agreement, EU region where offered **(verify)**. Check it at least every 2 working days, including holidays (the backup covers). Recognise the subject "Delete my To-the-100 account" in EN, AZ and JA, and any other message that asks to delete. Acknowledge within 2 working days, in the language of the request: "We've received your request to delete your To-the-100 account. To make sure it's yours, we've sent a message to the email address on the account. Please follow it to confirm."
2. **Identity check: the sender must own the account.** Never act on the sender's address alone (it can be faked), and never ask for ID documents, health information or payment details.
   - Look up the account by the email address given. Send a one-time confirmation (a link or code, valid 7 days) **to the address stored on the account**, not to the sender. For Sign in with Apple accounts with a hidden address, the stored relay address forwards to the person.
   - The request is confirmed when the person uses that link or code. Alternative, once it exists: signing in on the web deletion page.
   - **Don't reveal whether an account exists.** Whether or not one is found, the reply is the same: "If an account uses this address, we've sent a confirmation to it." If no account is found and nothing is confirmed within 7 days, close the request and delete the thread (step 6).
   - Never delete an account other than the one confirmed. If the details don't match, ask again; don't guess.
3. **Delete.** After confirmation, run the same server delete the app uses (`delete-account`, through an admin path that takes the confirmed user id and records the admin action in `private.account_deletions`). Never delete by hand in the database. The scope is the same as in the app: live data at once, backups within 30 days, the Apple token revoke and RevenueCat by the retry job, the deletion-request rows in the same transaction. **Hirao and Gunduz:** this admin path doesn't exist yet and is a ship condition for `capBody`.
4. **Time limit.** Finish as soon as possible, aiming for within 7 days of confirmation. **Hard limit: one month from the day the email arrived** (GDPR Art. 12(3); the shortest limit across our markets as far as known: MHMDA and CCPA 45 days, APPI "without delay", Azerbaijan **verify**). Count from arrival, not confirmation, until counsel answers L11(b). If the person doesn't confirm, send one reminder after 3 days. Never use the Art. 12(3) extension without asking counsel first.
5. **Confirmation to the person** (to the address on the account, in their language): "Your To-the-100 account is deleted. Your information has been deleted from our servers, and backup copies are deleted within 30 days. If you have a paid plan, it isn't cancelled: to stop paying, cancel it in the App Store or Google Play. To remove the copy on your phone, delete the app." (Corrected 23 Dec 2026, Hirao: opening the app online removes the copy only if that phone has an unfinished deletion request of its own.) No health information in any reply. Same 30-day wording as `doneBodySignedIn`.
6. **Records.** Keep a log line per request: request number, date received, date confirmed, date deleted, who handled it. No health content, and no email address or user id in the log after the delete. Delete the email thread 90 days after the confirmation in step 5 (or after closing an unconfirmed request) unless counsel says otherwise (L3, L11(c)).
7. **If it goes wrong.** If the delete fails, retry the same day and tell Hirao. If the deadline in step 4 is at risk, the owner tells the founder at once. A missed deadline breaks a legal duty; it is not just a support backlog.
8. **Other requests by email** (access, correction, objection, complaint; compliance 3.5) use the same identity check in step 2 and the same time limit.

*This checklist is guidance from the clinical and compliance advisor, not legal or medical advice. Items marked (verify) need a qualified lawyer in that market.*
