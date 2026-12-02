# Export my data (PR #147): privacy check

| | |
|---|---|
| Checked by | Dr. Fatima (clinical and compliance advisor), 2 December 2026 |
| Checked | PR #147 (Sulaman): `packages/platform-storage/src/exportLocalData.ts`, `apps/mobile/src/exportFlow.ts`, `apps/mobile/src/exportServices.ts`, `apps/mobile/src/components/DeletionParts/ExportLine.tsx`, plus the code they call (`healthErase.ts`, `syncedTable.ts`, `_layout.tsx`, `localDataWipe.ts`, `app.config.ts`) |
| Against | [PD4](../product/stories/privacy-and-account.md#pd4-export-my-data), [F15 plan](../architecture/f15-privacy-and-account-plan.md) section 4 and E13-E15, [F15 checklist](f15-consent-checklist.md) A5, A12 and W8, [compliance](compliance.md) row 7 |
| Result | **Approved for internal team test builds.** Before any build reaches people outside the team: R1. Before public launch: R1-R4. Halimat's copy (PR #148): section 3 |

**This is not legal advice.** GDPR Art. 15 and 20 points marked **(verify)** go to counsel (lawyer pack L3).

## 1. What passes

| Item | Verdict |
|---|---|
| App lock check before anything is read (A12, AL23) | Pass. A cancelled prompt prepares nothing |
| Works with the health consent off or below the version floor (E13) | Pass, and correct: the right to a copy doesn't depend on consent |
| Contents: health, settings and consent tables; app lock setting; no outbox, cursors or erase state, no database key, no raw Health samples | Pass. The export uses the same table classification as the erase, and its test fails on an unclassified table, so a new table can't be missed silently |
| One read transaction | Pass. A sync pass can't change the file halfway through |
| File in the cache folder; deleted in `finally` when the sheet closes; folder emptied on every start (E14) and in the sign-out and account wipe (A5, E15) | Pass. `_layout.tsx` and `localDataWipe.ts` call `clearExportFolder`. Android `allowBackup: false`. The iOS cache folder is not backed up |
| Errors not logged ("can carry stored values") | Pass |
| Server section only when signed in to the owning account, with a reason when missing | Pass. The phone and server copies are kept as separate sections, not merged |
| `onboarding_state.answers` as stored JSON text | Pass for now. It is complete and readable by a machine. **Should:** parse it into an object when `json_valid`, so the file is easier to reuse (Art. 20) |
| iOS file protection `complete` not available, so the cache default applies (complete until first unlock) | **Accepted, as a known residual risk.** The file exists only while the share sheet is open on an unlocked phone and is cleared on the next start. Hirao keeps the TODO; if a native option appears, use it |
| Missing "isn't protected once it leaves the app" line | **OK for internal team builds only**: testers export their own test data and know the file is plain JSON. See R1 |

## 2. Required changes

| # | When | Change | Owner | Why |
|---|---|---|---|---|
| R1 | **Before any build outside the team** (external TestFlight or beta) | Either show Halimat's line that the file isn't protected once it leaves the app (PD4), once, before the share sheet opens, together with "Preparing…" instead of the shared "Loading…"; **or** hide the export link behind a flag in those builds | Halimat (copy), Sulaman, Seima (AZ, JA) | Users must know that the copy they share is unencrypted health data; once it leaves the app, the app can't protect it |
| R2 | Before public launch | **Tombstones must not keep content.** `tombstoneRow` only sets `deleted = 1`, so a check-in, answer or focus the person deleted keeps its full content on the phone, and the export shows it again. Clear the content columns when tombstoning; keep only id, natural key, `deleted`, `updated_at` and `device_id`. Existing tombstones need the same done once, in a migration. Tombstones are then left out of both exports ([receipt registration check](receipt-registration-check-2026-12-02.md) 5.3, 2 Dec 2026). Gunduz checks the server side too: does a server tombstone keep content? **(verify)** | Hirao, Gunduz | Data minimisation (GDPR Art. 5(1)(c)). Someone who deletes an item expects it gone, not hidden. Sync needs only "this id is deleted" |
| R3 | Before public launch | **Add the "Export my data" row in Me → Privacy and data** (PD4: before "Delete my health information"), with the same app lock check. Today the export can only be reached from step 1 of the two delete flows | Sulaman | Access to your data must not depend on starting a delete (Art. 15 and 20; W8 says the delete link is an extra, not the way in) |
| R4 | Before public launch | **Android:** test that the receiving app (Gmail, Drive, Files) gets the whole file. Android's share sheet can return before the receiving app reads the file, and the file is deleted in `finally`. If it fails, delete it on the next start (E14 covers this) instead of straight away on Android | Malik, Sulaman | Functional, but a broken export denies the right to a copy |

**Notes, not blocking:**
- Both delete flows use the account-delete key (`me.privacy.deleteAccount.exportLine`) for the line and the app lock reason. That's fine if Halimat confirms the same words suit the health delete.
- **Quit plan (when built):** `quitDate` and `quitPlanStatus` go in the export, and "Delete my health information" removes them (quit-plan 11.1; my ruling 7.1.5). Put them in a table of their own classified `health`, and the classification test then catches them automatically. If they go in `user_settings` (class `setting`), the erase has to clear those two fields itself, as it already does for the health answers in `onboarding_state`.
- The export creates no analytics event naming the export or its content. I found none in this PR, so keep it that way.

## 3. Addendum: Halimat's Export copy (PR #148), 2 Dec 2026

Checked: the "Export my data (PD4, 2 Dec 2026)" section in `docs/design/other-screens.md` on Halimat's branch, against PD4, R1 above and compliance 2.3. **Result: approved with one wording change (H2) and two small fixes (H3 and H6).**

| # | Item | Verdict |
|---|---|---|
| H1 | **PD4 notice stays on the row, always**: "When you share or save the file, the app no longer protects it. Anyone who has the file can read it." | **Approved. This meets R1 and PD4, and does it better than a one-time line.** The person reads it before the file exists, on every export, at every text size, and the screen reader reads it as part of the row's label before the button is activated. A line inside the share sheet isn't possible, and one shown during "Preparing…" would disappear before anyone could read it. The words are true: the file is plain JSON, and once it is shared or saved the app has no control over it. They name no place, so they hold for every share target, and they don't scare anyone ("warning", red). **Optional:** add "It includes your health information." so people know what's in the file before they send it. This is LEGAL, so counsel may still want changes (lawyer pack L3) **(verify)**. Kataoka: change PD4's "The sheet says once" to "The Export my data row says, every time" |
| H2 | Helper "One file with everything the app keeps about you." | **Change it to "One file with the information the app keeps about you."** "Everything" is an absolute claim we can't keep true in every case: the server section is missing when someone is offline or signed out (`serverIncluded: false`), and some server records (AI log counts, logs) aren't in the phone's file. "The information the app keeps about you" stays accurate, and the file itself says when the server part isn't included. Seima translates the new wording |
| H3 | "Inside the app the file is in a protected cache folder" (the explanation in Halimat's spec, not the screen text) | **Correct the spec:** "in the app's own storage, which other apps can't read". iOS file protection `complete` isn't applied (section 1), so "protected cache folder" claims too much. The screen text doesn't change |
| H4 | Failure "Your file couldn't be prepared. Nothing was changed." | **Approved.** Export only reads, and when it fails no file is left and nothing has been shared. That's true for both failures (the build fails, or the sheet doesn't open). No blame, no "error" |
| H5 | App lock reason "Confirm it's you to export your data." | **Approved.** It doesn't mention health and gives nothing away if someone else sees the prompt. Its own key replaces the build's reuse of the export line, which closes my note in section 2 |
| H6 | Link words "export your data"; the link on the delete screens goes to the Export row instead of starting the export | **Approved, and preferred.** This way the person always passes the notice (H1) before a file is made, and the delete flow stays a link, not a step (W8). **Sulaman: change `ExportLine.tsx`** from starting the export to this navigation (close as Cancel would, land on the row, focus on it). Approved with the rule that the link words appear exactly once in every language, or the whole line becomes the link |

**Effect on section 2:** R1 is met once the row and the notice ship as specified, with H2 applied. Until then, keep the export link hidden in builds that go outside the team. R3 is met by the same row.
