# Delete my account: receipt states test plan (round 23)

| | |
|---|---|
| Owner | Malik (QA) |
| Date | 3 December 2026 |
| Covers | The "Delete my account" states Sulaman wires next on Gunduz's #142 API and Halimat's #148 copy: the still-pending reminder, Keep my account, sign-in needed, the 20-registration cap, `not_found` → wipe + `deletedNotice` once, and offline staying unknown |
| Sources | [Architecture 5.4.1 and 5.4.2](../architecture/architecture.md#542-deletion-receipt-in-the-app-build-plan-2-dec-2026-hirao-founder-approved-the-round) (incl. "As built", #142); [other-screens 3](../design/other-screens.md) (Halimat #148: unknown buttons, Keep, reminder, sign-in needed, cap, test IDs); [receipt registration check](../compliance/receipt-registration-check-2026-12-02.md) (Dr. Fatima: C1-C6, section 3, section 5 items 1-5); `packages/platform-sync/src/accountData.ts` (#142: `deleteAccountOnServer`, `finishAccountDeletionOnStart`, `hasPendingAccountDeletion`, `keepAccount`) |
| Continues | [F15 test plan](f15-test-plan.md) 4.6 (DA1-DA25). New cases are DA26-DA66 |
| Flows | 6 new pending Maestro flows (section 5), checked by `apps/e2e/src/privacyFlows.test.ts` |

Levels: **U** unit (Sulaman's Vitest, Gunduz's Vitest), **M** Maestro flow, **L** local Supabase stack (needs Docker), **H** by hand on a device, **R** code review.

All of these states are **hosted only** (signed in). The phone-only beta never makes a receipt and never shows any of them (DA16 still holds). On a development build, the proposed `account-server-fake` link (DR-F4) makes them reachable without a server.

## 1. Findings (please read first)

Blocking first.

| # | Finding | Where | Owner | Status |
|---|---|---|---|---|
| DR-F1 | **Blocking for the cap state: the app can't tell the cap refusal from any other failure.** `registerDeletion` turns `register_account_deletion = false` into `AccountDataError('server')` (`accountData.ts` line 715), and `deleteAccountOnServer` then returns `{ status: 'failed', reason: 'server' }` (line 447), the same result as a 503. So Sulaman can only show `failedBody` ("Something stopped it… You can try again.") with **Try again**, which is the retry loop that Halimat's cap state removes and that Dr. Fatima's 5 item 1 (a) forbids ("a refusal must never be a dead end"). **Ask:** a distinct result, e.g. `{ status: 'failed', reason: 'cap' }` (new `AccountDataErrorKind` `'cap'`), with a Vitest case that a `false` registration gives it and sends no delete. Steps to see it: `accountData.test.ts`, fake server whose `registerDeletion` resolves `false` → result equals the 503 case. Expected: a result the app can map to the cap state. Actual: `failed`/`server` | `packages/platform-sync/src/accountData.ts` | Gunduz; Hirao reviews | **Open, blocking** DA48-DA54 |
| DR-F5 | **Keep my account never checks whether the account is already gone.** #148 (and Halimat's "Hirao to confirm") says: if online, ask `account-deletion-status` once (5 s); on `deleted` run the wipe → Welcome with `deletedNotice`, no toast. #142's `keepAccount` (`accountData.ts` 603-620) only calls `cancelDeletion` and removes the receipt. If the first request did delete the account, Keep removes the only marker the start and foreground checks use, so the phone **keeps a deleted account's data with nothing left to check it**: the case Dr. Fatima's ruling 7.4 E rules out ("the data is never kept silently"). Steps (L): unknown after a delete that ran on the server (cut the network after the request leaves), then Keep my account online. Expected: Welcome with `deletedNotice`, no toast. Actual (by the code): toast, data kept, receipt gone, no later check. **Ask:** Hirao confirms the design rule; Gunduz adds the status check to `keepAccount` (or the app runs `deleteAccountOnServer`'s status branch first) | `accountData.ts` `keepAccount`; 5.4.2 | Hirao (decide), Gunduz | **Open, blocking for a hosted release** (DA39) |
| DR-F2 | **None of the #148 delete-account keys are in core-i18n yet:** `keepAccount`, `keptToast` (the account one; `keptToast` exists only for the quit date), `signInAgainBody`, `signIn` (button), `capBody`, `capBodyWeb`, `emailUs`, `emailSubject`, `openWebDelete`. Sulaman can't wire the text without them. `privacyTextAwaitingApp` holds `keepAccount`, `keptToast`, `signInAgainBody`, `capBody` until the screen calls `t()` with them | `packages/core-i18n` | Seima (EN/AZ/JA), Dr. Fatima (sign-off of the AZ/JA lines) | Open |
| DR-F3 | **The phase names decide the test IDs.** `DeleteAccountScreen` builds end-state IDs from the phase kind (`me.deleteAccount.state.${end}`, `me.deleteAccount.${end}.title`). For #148's IDs to come out right, the new phases must be exactly `signInNeeded` and `cap`. `privacyPhasesAwaitingApp` holds both and fails once they are in `DeleteAccountPhase` (the entries go in Sulaman's PR) | `deleteAccountFlow.ts` | Sulaman | Note |
| DR-F4 | **Ask: a development-only `account-server-fake` link.** `account-delete-fake` replaces the whole `deleteAccountOnServer`, so it can't reach the receipt, the start check, the reminder or Keep. The ask swaps only the server port (and the session refresh) and gives the database a fake bound owner, so platform-sync's real decision table, the real receipt in secure storage, the real start and foreground checks and the real wipe all run. Parameters and meaning: `privacyTestIds.ts` (`accountServerFakeParams`); the check fails once `app/debug/account-server-fake.tsx` exists and the entry is still listed. Kept in app storage like `app-lock-fake` so it survives a restart. Without it, every flow in section 5 falls back to the local stack (section 6) | `apps/mobile/src/app/debug/` | Sulaman | **Ask** |
| DR-F6 | **Two reminder rules to settle.** (a) "Once per local day": #148 says "local calendar day" (midnight), 5.4.2 section 6 says the key holds "the check-in day" (04:00 boundary, `checkInDayFor`). A Not now at 01:00 then a start at 05:00 shows the reminder under the check-in rule but not under the calendar rule. (b) Does the unknown state the person just closed with Not now count as today's reminder? My flows expect **yes** (no reminder on a restart the same day; DA27). Hirao and Halimat decide; DA28 tests whichever is chosen | 5.4.2 section 6; other-screens 3 | Hirao, Halimat | Ask |
| DR-F7 | **Architecture 5.4.2 says "Toast none" for Keep my account** ("As built", Keep bullet), while #148, Dr. Fatima's item 4 and this round's brief say toast `keptToast`. My tests follow #148 (toast). Hirao: correct the 5.4.2 line | architecture 5.4.2 | Hirao | Note |
| DR-F8 | **No `support.email` config and no release check exist yet.** #148 requires `{supportEmail}` from config and a release check that fails on an empty or placeholder value; `grep` finds neither in `apps/` or `packages/` (`apps/backend/scripts/check-release-config.sh` has no such check). The cap state's promise ("we'll delete your account for you") also needs Kataoka's and Dr. Fatima's support process first | app config; release check | Sulaman (config, check), Kataoka + Dr. Fatima (process) | Config and check done in #259 (RF-31; `EXPO_PUBLIC_SUPPORT_EMAIL`, `apps/mobile/src/consts/support.ts`, DA51). Still open: the real address (founder item 5) and the support process |
| DR-F9 | **Case numbering clash.** 5.4.2 section 9 calls the foreground check, the cancelled app-lock prompt and the cold start with app lock "DA14-DA16", but F15 plan DA14-DA16 are other cases. Mapping: 5.4.2's DA14 → **DA57**, DA15 → **DA64**, DA16 → **DA58**. Dr. Fatima's 9.5 item 1 condition is met when **DA57** passes | architecture 5.4.2 section 9 | Hirao (references) | Note |
| DR-F10 | **F15 plan DA23-DA25 are superseded.** They were written for the 1-hour settle rule that Dr. Fatima rejected. Now: `not_found` + refresh refused → wipe (**DA55**), `not_found` + refresh works → still pending (**DA56**), offline → nothing (**DA59**) | f15-test-plan.md 4.6 | Malik | Done in this PR |

## 2. Rules under test

| Rule | Source |
|---|---|
| R1. The delete is sent only after registration is confirmed; a failed registration sends nothing and shows offline or failed, never unknown | Dr. Fatima C1; 5.4.2 section 1 |
| R2. Never drop a live registration; same hash again is idempotent; a new hash above 20 is refused, counted as a number only | Dr. Fatima 5 item 1 (b); 5.4.2 "As built" |
| R3. A refusal is never a dead end: the cap state shows the support address (later the web page), no Try again | Dr. Fatima 5 item 1 (a); #148 |
| R4. `not_found` = account gone, but one session refresh first: refresh works → never wipe | Dr. Fatima 5 item 1 ("should"); 5.4.2 "As built" |
| R5. The receipt goes only in a wipe or for another account; the start and foreground checks never drop it silently | Ruling 7.4 E; 5.4.2 section 6 |
| R6. Still pending (receipt > 1 hour, status `pending`): keep data and receipt, show the unknown state; at most once a day; in the app only | Dr. Fatima 5 item 4 (d); 5.4.2 sections 2 and 6; #148 |
| R7. Keep my account: equal to Try again, one tap, no confirm, neutral words, stops the reminder at once, removes this phone's row when signed in | Dr. Fatima 5 item 4 (a)-(e); #148 |
| R8. Sign-in needed only on the 401 of "Try again" after the status confirmed the account; never on unknown in general; never on a first attempt | Dr. Fatima section 3 and 5 item 5; 5.4.2 "A dead session"; #148 |
| R9. Offline or no answer: nothing is deleted without a tap; after an unknown, never `offlineBody` or `failedBody` | 5.4.1 table; 5.4.2 section 3; A14, W9 |
| R10. `deletedNotice` once, only when the wipe happened at start (or in the foreground), not after the done state | other-screens 3; 9.5 item 6 |

## 3. Test data

- **D1** as in the F15 plan: fresh install, `sixAreas` seed (Home shows a number).
- **Fake (M):** `tothe100://debug/account-server-fake?…` (DR-F4). `receiptAge=old` dates receipts 2 hours back so `pending` is final at once; `reminderShown=yesterday` makes the next start a new reminder day.
- **Local stack (L):** `apps/backend`, `supabase start`, short JWT expiry (`[auth] jwt_expiry = 60` in a local-only config change, never committed), two simulators or emulators signed in to one test account. To force states by SQL (service role, local only):
  - cap: insert 20 rows for the user into `private.account_deletion_requests` with random hashes;
  - account gone with the receipt purged: delete the user's `account_deletion_requests` row and the `account_deletion_receipts` row after a real delete;
  - dead session: wait past the JWT expiry with the refresh token revoked (`auth.refresh_tokens` set `revoked`).

## 4. Test cases

### 4.1 Still-pending reminder (R5, R6; DR-F6)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA26 | Fake `delete=noAnswer&status=pending&receiptAge=old`. Delete → unknown → Not now. Move the reminder day back; restart | Delete my account opens at the unknown state with `fromReminder`, the same title, body and three buttons (Try again, Keep my account, Not now). Home's data untouched | R6 | M `privacy-delete-account-reminder` |
| DA27 | After DA26's Not now: restart the same day; return from background the same day | No reminder either way. Also right after the first Not now: no reminder the same day (DR-F6 b) | R6 | M (restart), H (foreground) |
| DA28 | Day boundary: Not now at 23:50, reopen at 00:10, at 03:59 and at 04:00 (phone clock) | Shows exactly once, at the boundary Hirao and Halimat choose (DR-F6 a); never twice in one reminder day | R6 | H, U (Sulaman: the day-key function) |
| DA29 | During DA26-DA28, with notifications allowed: lock the phone, look at the lock screen, the notification centre and the app icon; `adb shell dumpsys notification` / Xcode's scheduled notifications | Never a notification, lock-screen line or badge about the delete | R6, Dr. Fatima 5 item 4 (d) | H |
| DA30 | New reminder day; open the app with (a) app lock on, (b) the check-in open, (c) Need help open, (d) a sheet open, (e) the keyboard up | (a) Reminder only after unlock; (b)-(e) it waits until the person is on a tab's first screen; it never covers Need help | R6; #148 | H |
| DA31 | Receipt 1 hour old or less (fake without `receiptAge=old`), status `pending`, restart | No reminder (`notDeleted`): the request may still be running | R6 | U (Gunduz, done in #142), M variant optional |
| DA32 | Clock moved back so the receipt's `createdAt` is in the future; restart | No reminder, nothing wiped; once the clock passes `createdAt` + 1 hour, the normal rule applies | R6; 5.4.2 "As built" | U (done in #142), H |
| DA33 | Foreground check: Not now, background for 5 minutes, foreground; background 11 minutes, foreground; open `/delete-account` and background/foreground there | At most one status call per 10 minutes; none while `/delete-account` is open (the screen owns the flow) | 5.4.2 section 6 | U (Sulaman), H (proxy log) |
| DA34 | AZ and JA, 200% text, 360 x 800, the reminder opens | Title, body and three buttons readable; buttons stacked full width; nothing truncated | #148 | H |

### 4.2 Keep my account (R7; DR-F5, DR-F7)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA35 | Unknown state, default text and 150% | "Try again" and "Keep my account" same size and style (both secondary outline), neither primary, nothing pre-selected or focused beyond the title, Try again first in reading order; at 150% stacked full width; "Not now" a text button under them | R7 (a) | M (both shown), H (style, focus), U (Sulaman: no `primary` on either) |
| DA36 | Tap Keep my account | No dialog of any kind; toast "We'll stop reminding you to finish deleting your account." announced, shown 4 s or more; back to Privacy and data; Home keeps its number | R7 (b) | M `privacy-delete-account-keep`, H (announcement, 4 s) |
| DA37 | After DA36: new reminder day, restart; open Delete my account | No reminder; Delete my account opens at step 1 (no pending delete); no status call at start (proxy log) | R7 (c) | M, H (proxy) |
| DA38 | Signed in: after DA36, look at the server | This phone's row is gone from `account_deletion_requests` (`cancel_account_deletion`), other phones' rows stay | R7 (c) | L |
| DA38b | Offline or with a dead session: Keep my account | Local receipt removed, toast shown, reminder stops; the server row stays (harmless) | R7 (c) | U (done in #142: `localOnly`), H |
| DA39 | **The account was already deleted** (the first request ran; answer lost). Online, Keep my account | The status says deleted: wipe → Welcome with `deletedNotice`, **no toast**. **Fails today by the code (DR-F5)** | R5; #148 | L, U (after DR-F5) |
| DA40 | Read every Keep string in EN, AZ, JA | No "Are you sure", nothing about losing, missing or keeping data; same tone as Try again; no red, no warning icon | R7 (e) | R (`privacyFlows.test.ts` checks the English), H (AZ, JA with Seima) |

### 4.3 Sign-in needed (R8)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA41 | Fake `delete=noAnswer,unauthorized,deleted&status=pending`. Delete → unknown → Try again | Sign-in-needed state: title "Your account wasn't deleted", body "Sign in again to finish deleting your account.", Sign in (primary), Not now; no Try again; never back to unknown; title focused and announced; no "session", "token", "expired" | R8 | M `privacy-delete-account-sign-in`, H (announce) |
| DA42 | Sign in cancelled (closed sheet) | Same state, no extra message | R8 | M |
| DA43 | Sign in with the same account | Working → done, with no step 2 and no second app-lock prompt; Done → Welcome; from here `offlineBody` / `failedBody` may show again (the server confirmed nothing ran) | R8 | M, L |
| DA44 | Sign in to a different account | Nothing deleted for either account; account-mismatch rule (5.3.3); the screen closes | R8; 5.4.2 section 4 (`boundInvoke`) | L, H |
| DA45 | Not now on the sign-in-needed state | Privacy and data; nothing deleted; the receipt stays (the reminder may come on a later day) | R8, R6 | H, U |
| DA46 | First attempt answered 401 (bound owner, no session) | The failed state (`failedBody`, Try again), receipt removed, **never** sign-in needed, never a `noAccount` wipe (E23) | R8 | M (part 2 of the sign-in flow), U (done in #142) |
| DA47 | Retry where the status gives no answer (5xx or timeout) | Unknown again, no sign-in-needed (`signInToFinish` only after a confirming status); and a 401 when the status said `deleted` or `not_found` + refresh refused → wipe → done, not sign-in-needed | R8 | U (done in #142), H |
| DA47b | **Dr. Fatima section 3, end to end:** local stack, short JWT expiry. Unknown (cut the network after the request leaves, the server rolled back with a 503 forced by the fake store), wait past the expiry, Try again | Sign-in needed; after signing in the same request continues (same hash, idempotent registration), the delete finishes, the phone wipes | R1, R8 | L |

### 4.4 The 20-registration cap (R2, R3; DR-F1, DR-F8)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA48 | 20 rows exist for the account (SQL, or fake `register=cap`). Delete | Cap state: title "Your account wasn't deleted", body with the support address (selectable text), "Email us" primary, "Not now"; **no Try again**; never unknown or sign-in-needed; no receipt kept. **Blocked by DR-F1** | R3 | M `privacy-delete-account-cap`, L |
| DA49 | After DA48: new reminder day, restart | No reminder (no receipt was made) | R3 | M |
| DA50 | Email us; then on a phone with no mail app | Mail opens with To = the address and subject "Delete my To-the-100 account" only: no body, no account id, device data or health words. With no mail app: nothing opens, the address stays and can be copied with a long press | R3; #148 | H |
| DA51 | Build for anyone outside the team with `support.email` empty or a placeholder | The release check fails the build. Built in #259 (RF-31): `apps/mobile/release/supportEmailGate.ts`, test `support email (RF-31)` in `apps/mobile/release/releaseSafety.test.ts` (preview and production refuse an empty, blank, `.invalid` or malformed address; local and development keep the placeholder). Rerun: `pnpm --filter @tothe100/mobile exec jest release/releaseSafety.test.ts -t "support email"` (17 pass, 10 Dec). By hand: an EAS `preview` build with `EXPO_PUBLIC_SUPPORT_EMAIL` empty stops at this test | R3 | R, H |
| DA52 | A deletion page URL in config | "Open the deletion page" first (in-app browser, app language), then Email us, then Not now; body `capBodyWeb`; offline: "Needs internet" on that button | R3 | H (later, A11) |
| DA53 | L: the 21st new hash | `register_account_deletion` returns false; the refusal counter for today goes up by one; it holds no user id or hash; the first registration still answers `pending` | R2 | L (pgTAP 18 covers it; I re-check on the stack) |
| DA54 | L: the same hash registered twice (Try again after a lost answer) | One row, no error, no refusal counted | R2 | L |

### 4.5 `not_found` → wipe and `deletedNotice` once; the start and foreground checks (R4, R5, R10)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA55 | Pending receipt; status `not_found`; the session refresh is refused; restart | The wipe runs inside `openAppDatabase` before any screen reads the database; Welcome with `deletedNotice`; no tab bar. The next restart: Welcome **without** the notice | R4, R10 | M `privacy-delete-account-start-check` part 2, L |
| DA56 | Same, but the refresh **works** for this account | Nothing wiped; the account exists, so it is still pending: the unknown state (on a new reminder day) | R4 | M part 1, L |
| DA56b | Status `deleted` at start | As DA55 (no refresh needed) | R5 | M (offline flow, part 3) |
| DA57 | (5.4.2's "DA14") Not now; another phone (or SQL) deletes the account; app in the background more than 10 minutes, then foreground | Welcome with `deletedNotice`; the services reset (no stale Home) | R5, 9.5 item 1 | L, H |
| DA58 | (5.4.2's "DA16") App lock on, account deleted elsewhere, cold start | The lock overlay closes by itself; Welcome with `deletedNotice`; **no Face ID / PIN prompt** for an empty app | R5; 5.4.2 section 7 | H, L |
| DA58b | A receipt whose `userId` is another account (reinstall that kept the Keychain, signed in as someone else) | Dropped without a status call; nothing wiped | R5 | U (done in #142) |

### 4.6 Offline stays unknown (R9)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA59 | Pending receipt; airplane mode; restart | No status call and no 5-second wait; Home with its number; no reminder; nothing deleted, **even though the server would say deleted** | R9 | M `privacy-delete-account-offline-start` (Android), H (iOS, stopwatch) |
| DA60 | Online but the status call hangs 6 s (proxy delay) | The app starts after 5 s at most, as normal; nothing deleted; the late answer is ignored and picked up by the next foreground check | R9; 5.4.2 section 2 | U (Sulaman), H |
| DA61 | Offline: Me → Delete my account (fresh visit with a pending receipt) | Opens at unknown (`hasPendingDelete`), not step 1; app lock asks once before the first server call | R9; 5.4.2 sections 3 and 7 | M, H (app lock) |
| DA62 | Offline: Try again from DA61 | Unknown again (announced again); never `offlineBody` or `failedBody`; never "Nothing was changed" | R9 | M |
| DA63 | Back online, restart | Status `deleted` → wipe, Welcome with `deletedNotice` | R5, R10 | M |

### 4.7 Registration first, and the app lock (R1)

| ID | Steps | Expected | Rule | Level |
|---|---|---|---|---|
| DA64 | (5.4.2's "DA15") App lock on; Delete; cancel the device prompt | Step 1, no message; **no receipt in the Keychain/Keystore** (debug screen's secure-storage key list), no registration row, nothing sent | R1; 5.4.2 section 7 | M (`lock-deletes-ask-auth` already covers the screen), H (key list), L (no row) |
| DA65 | Registration gets no answer (cut the network after the receipt is saved, before `register_account_deletion` answers) | Offline state ("Nothing was changed" is true), receipt removed, no delete sent, **not** unknown | R1, C1 | U (done in #142), L |
| DA66 | Registration refused for auth (session for another account) | Failed (auth), receipt removed, nothing sent; `boundRpc` sends no request | R1; 5.4.2 section 4 | U (Sulaman: `appSync.test.ts`) |

## 5. Automation map

All six are `privacy`, `seed`, `pending`, IDs only (they run in EN, AZ and JA), and use the proposed `account-server-fake` link (DR-F4).

| Flow (`apps/e2e/flows/`) | Cases | Waits for |
|---|---|---|
| `privacy-delete-account-keep.yaml` | DA35 (presence), DA36, DA37 | Wiring, DR-F2, DR-F4 |
| `privacy-delete-account-reminder.yaml` | DA26, DA27 | Wiring, DR-F4, DR-F6 |
| `privacy-delete-account-sign-in.yaml` | DA41-DA43, DA46 | Wiring, DR-F2, DR-F3, DR-F4 |
| `privacy-delete-account-cap.yaml` | DA48, DA49 | **DR-F1**, DR-F2, DR-F3, DR-F4 |
| `privacy-delete-account-start-check.yaml` | DA55, DA56 | Wiring (start check), DR-F4 |
| `privacy-delete-account-offline-start.yaml` (+ `offline`, Android only) | DA59, DA61-DA63, DA56b | Wiring, DR-F4 |

`privacyFlows.test.ts` (in `pnpm test`) now also checks: the new IDs are in Halimat's design table; the retry buttons the cap and sign-in states must not have are only ever asserted as not visible; Keep is followed directly by "no confirm dialog" and then the toast, and never by a Delete; the reminder marker is asserted only after the reminder day was moved back; sign-in needed is reached only through Try again on unknown, and the first-attempt 401 lands on failed; the cap flow never taps a retry and checks an address is on screen; the start-check flow keeps a live account before it wipes a gone one; the offline flow turns airplane mode off again; every `account-server-fake` link uses only known parameters and values; every flow that confirms a delete ends through Done or is named with its other ending; the English of the four new lines equals the design and avoids the banned words ("session", "token", "expired" on sign-in; "are you sure" and loss words on Keep).

**From pending to running:** Sulaman's wiring PR removes the entries it satisfies from `privacyIdsAwaitingApp`, `privacyPhasesAwaitingApp`, `privacyTextAwaitingApp` and `privacyDebugLinksAwaitingApp` in the same change (each check fails until it does). I run the six flows on the Android emulator and the iOS simulator; each leaves `pending` only after it passes once on a device.

## 6. Local stack run (when Docker is back)

DA38, DA44, DA47b, DA53-DA57, DA60, DA64, DA65 need real Auth and Postgres. Order: `supabase start` in `apps/backend`; the app's dev build pointed at the local stack; one test account on two phones; short JWT expiry; mitmproxy or Charles for the status-call log (DA33, DA37, DA60). Results go in the run record with the date and the commit. This is not the gate evening (decision 50), which still waits for the founder's "go".
