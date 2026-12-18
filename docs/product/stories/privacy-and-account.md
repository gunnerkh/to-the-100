# User stories: privacy and account (PRD F15, P0), with quit day 1

| | |
|---|---|
| Status | 0.4, 18 Dec 2026 (Kataoka, RF-77): both Open items closed with links (reinstall on the phone-only beta: Dr. Fatima's checklist R4; vaper points: her 2 Dec ruling); PD6 vaper criteria added from that ruling and the day 1 lines updated to her signed text (ruling 6, item 6); after her #400 review, PD6 adds the first-anniversary end (ruling 7.1) and her slip wording, and the unit-test line says day 1 counts 0 for smokers and 3 for vapers. No new decision. 0.3, 2 Dec 2026 (Kataoka): founder decisions 59-60 (quit plan for vapers too, PD6 note; build order app lock, then Export, then the quit-plan screen and receipt wiring). 0.2, 1 Dec 2026 (Kataoka): founder decisions 56-58 (export before public launch, not before the first test build; account-delete retry off in test builds until hosting; the deletion day's steps are dropped). 0.1: first version, after Hirao's F15 plan (decisions 51-55), Dr. Fatima's checklist 1.0 and Malik's F15 test plan |
| Based on | [PRD F15](../prd.md#f15-privacy-and-account-p0), [Hirao's F15 plan](../../architecture/f15-privacy-and-account-plan.md), [Dr. Fatima's F15 checklist](../../compliance/f15-consent-checklist.md), [Me tab, app lock and deleting health information](../../design/other-screens.md#me-tab), [pillar detail 11 (quit day 1)](../../design/pillar-detail.md#11-smoke-free), [Malik's F15 test plan](../../qa/f15-test-plan.md) |
| Build spec | These stories describe **behaviour only**. Halimat's specs win on layout, wording and test IDs; Hirao's plan wins on how it is built; Dr. Fatima's checklist wins on what must be deleted, kept and said. Tell Kataoka if one of them changes a behaviour below |
| Checklist IDs | In brackets after each criterion: Dr. Fatima's checklist IDs (G, H, K, B, R, A, W, T). Quit day 1 has no checklist items; its criteria map to Malik's cases (QD) and Dr. Fatima's health-wording check (HW) |
| Owners | Sulaman (screens, flows, app lock, wiring the deletes), Gunduz (phone erase, server deletes, local settings table, export), Hirao (quit-date scoring, review), Halimat (copy), Seima (AZ, JA), Dr. Fatima (sign-off), Malik (tests) |

**Why this matters.** F15 is P0 and a gate: **no build goes to anyone outside the team until both delete rows work** (decision 51, PRD F15, checklist G1). Users aged 40-70 trust a health app with their data only if they can see it, take it with them and remove it. Quit day 1 is in this file because it shipped in the same founder round (decision 54) and touches the same people.

**Version 1 only.** Not in these stories, stays in "Coming soon" or later rounds: deleting single items of every kind (counsel question L1), an app-specific PIN, an encrypted export file, a web page to request deletion until the hosted project (A11, before Google Play listing), keeping a consent record after account deletion (A10, counsel).

**Build stages.** Internal beta is phone only (decision 30). Criteria marked **(hosted)** are built and tested against local Supabase now and switched on with the first hosted project; until then the copy says "from this phone" (G2, G3, W6).

---

## PD1. Delete my health information

As a user, I want to delete my health information but keep my account, so that I can start fresh or remove what I shared without losing the app.

Acceptance criteria:
- Me → Privacy and data has the row "Delete my health information" with "Your account and settings stay.", after "Export my data" and before "Delete my account"; a plain row, no red, no bin icon (W2, W4).
- Works with health information **on or off**, and offline (B1). With app lock on, device authentication comes first (B3).
- **Step 1** is a screen listing what's deleted and what stays, ending "This can't be undone.", with Continue and Cancel equally easy to reach; nothing pre-selected, no countdown (W1, W3). Once Export my data exists, a link "export your data first" is shown, never an extra step (W8).
- **Step 2** is a short confirm with "Delete" and "Keep it"; never "OK", "Yes" or "Continue" (W2). "Keep it" returns to step 1; Cancel or Back on step 1 returns to Privacy and data; nothing changes (W1, B2).
- Deleted on the phone, in one transaction: every health table, live rows and tombstones; their outbox entries and pull cursors; wheelchair set to unanswered (never "No"); onboarding main focus and "stay healthy for" answers; in-memory stores and health-content notifications; deleted pages vacuumed (H1-H4, H6, H7). Lab files once F7 adds them (H5).
- Kept: account, sign-in and paid plan; birth year, sex, height, typical day, region, language; settings and buddies; **every consent record**, and unsynced consent entries still get sent; everything in Apple Health or Health Connect (K1-K4).
- All or nothing: if it fails, the failed state says nothing was changed and that is true; "Try again" runs at once without step 2; no word "error" (B2, W9).
- Done state: "Your health information is deleted"; with health off, also "Your score stays off. You can turn it back on in Me." Health stays on if it was on: deleting isn't withdrawing (B4).
- Afterwards Home shows the building state from nothing: no old number, areas with no data show "—", never 0; Activity asks the wheelchair question again before scoring steps (H1, H3).
- Wording: no "wipe", "lose", "lost", "erase forever", no guilt, no condition names; "from this phone" until the server part is live (W3-W6, G2).
- **(hosted)** Server copies are hard-deleted at once; buddies see nothing of it in the same transaction; other phones erase on their next sync; offline, nothing syncs until the server erase succeeds; backups go within 30 days and a restore replays the erase (H-S1 to H-S5, K5).
- On the day of the deletion, that whole day's steps are dropped, including steps taken after the deletion; steps come back from the next day (decision 58, Malik's F17). Apple Health and Health Connect give one daily total, so part of a day can't be kept.
- The step 1 line about new data, today "from now on", tells the user that today's steps won't count and steps come back from tomorrow (Halimat's new wording, then Seima's AZ/JA, then Dr. Fatima; decision 58).
- **Same release as PD3**, and the health-off dialog switches to `bodyWithDelete` in that release (G1).

## PD2. Deleted days stay deleted, and I choose when the score comes back

As a user who deleted my health information, I want my old steps and sleep never to come back, and the score to restart only if I agree.

Acceptance criteria (decisions 53 and 55):
- Nothing from before the deletion comes back: this morning's steps don't come back after a midday delete (R1). For steps, the whole deletion day is dropped and import restarts with the next day (decision 58).
- The floor survives turning health off and on, a new consent, a new Health permission, an app update and a consent re-ask (R2).
- With health on, new days after the deletion still come in and the score builds from them; with health off, nothing comes in (R5).
- The step 1 restart line shows only while health is on and matches decision 58 (steps from tomorrow; Halimat rewords "from now on") (R6).
- **(hosted)** A second phone uses the server's erase time; a new phone, a reinstall or a new sign-in reads the erase time before its first Health read, and offline it waits rather than reading (R3, R4). Phone-only beta: a reinstall is a fresh start, accepted for internal builds by Dr. Fatima ([F15 checklist R4](../../compliance/f15-consent-checklist.md#24-no-re-import-after-a-delete-decision-53); Malik's DH25).
- Every "Turn it on" (Home, area detail, How your score works, Me) opens the health consent screen at the current version; nothing switches on, no Health read and no permission prompt before "Agree"; Back stores nothing; "Not now" stores a refusal (T1, T2, T4, T7).
- Agreeing stores a new consent record (checkbox form in Azerbaijan); AI reading stays off until its own consent (T3, T5).
- After a delete the score starts from nothing; if the data was only turned off, the same data comes back into the score (T6).

## PD3. Delete my account

As a user, I want to delete my account and everything in it from inside the app, so that I can leave cleanly.

Acceptance criteria:
- Last row in Me → Privacy and data. With app lock on, device authentication comes first; Sign in with Apple users confirm once more (A12).
- **Step 1** "Delete everything?" lists what goes and what stays (Apple Health or Health Connect data stays), says "This can't be undone.", and shows the subscription notice with a link to the store's subscription settings: deleting doesn't cancel a paid plan (W1, W3, W7). A family payer is told the family plan ends and members go back to Free with their own data untouched (A8).
- **Step 2** button says "Delete account" (Halimat's final copy); the keep button is equally visible; destructive style allowed on that one button only (W2, W4).
- Phone-only beta: the phone wipe deletes the database and its key, the session, notifications, the app lock setting, the export folder, onboarding state, the Need help country and other local settings; the app opens onboarding screen 1; an interrupted wipe finishes on the next start (A5).
- Offline while signed in: "Connect to the internet to delete your account. Nothing has been deleted."; nothing changes (A7). Server failure: nothing on the phone is deleted; "Try again" offered, no word "error" (A7, W9).
- Buddies stop seeing anything at once and aren't told why; family members are told only that the plan ended (A8, A9).
- **(hosted)** Server first, then phone: all user data on the server goes at once and the function answers success only then; the store subscriber record, Apple token and sign-in record go at once or within 24 hours by retry (must be within 30 days); backups within 30 days; the deletion log keeps only ids and times and goes 30 days later (A1-A4).
- Copy by Halimat (starting from Dr. Fatima's suggested table), AZ and JA by Seima, checked by Dr. Fatima; deletion lines stay marked LEGAL until counsel answers (W10).
- **Same release as PD1** (G1). Google Play web deletion link before the Play listing (A11, verify).
- **Test builds:** the server retry stays off until a hosted project exists; it is built and tested on local Supabase and switched on with hosting (decision 57).

## PD4. Export my data

As a user, I want a copy of everything the app keeps about me, so that I can see it or take it elsewhere.

Acceptance criteria:
- Me → Privacy and data → "Export my data". With app lock on, device authentication first; then "Preparing…", then the phone's share sheet.
- Allowed with health information off and below a consent version floor: access doesn't depend on that consent (F15 plan E13).
- One JSON file, `tothe100-export-YYYY-MM-DD.json`, machine-readable: every user-data table on the phone (health, settings, consents), the local-only settings (from Gunduz's local settings table), stored units as stored (kg, cm, ISO dates). No sync internals, no database key, no raw Health samples, photos or audio (we keep none).
- **(hosted)** When signed in and online, a separate `server` section from `export-data`; otherwise `server` is empty and says the server wasn't included.
- The file sits in a non-backed-up cache folder, is deleted when the share sheet closes, and the folder is emptied on every start (F15 plan E14). Account deletion and sign-out remove it (A5).
- The Export my data row says, every time and plainly, that the file isn't protected once it leaves the app (Halimat's copy).
- Once Export exists, the export link appears on step 1 of both deletes, as a link, not a step (W8).
- **Release gate:** Export my data must work before public launch; it is not required for the first test build, whose gate stays G1 (both deletes) (decision 56). The builder and `export-data` are merged (#120); Sulaman wires the button in a later round.

## PD5. App lock

As a user who shares or leaves my phone around, I want the app to ask for my phone's screen lock, so that others can't see my health information.

Acceptance criteria (decision 52):
- Off by default; turned on in onboarding 9a or Me → Privacy and data. Turning it on or off asks for the phone's own authentication once; cancelled means unchanged. No screen lock on the phone: the toggle stays off with "To use app lock, first set up a screen lock on your phone."
- Locks on every cold start and on return after **60 seconds or more** in the background; under 60 seconds, no lock. Control Centre, the notification shade, a call banner or the system prompt itself don't lock. If time away can't be measured, it locks.
- Uses Face ID, Touch ID, fingerprint or face unlock with the phone passcode as fallback; no app PIN, no own attempt counter.
- Lock screen: app name, "To-the-100 is locked", Unlock, and "Need help?" that opens without unlocking. The system prompt opens by itself once; a cancel shows "Still locked. Tap Unlock to try again.", no red, no count.
- After unlock the user is exactly where they were, including a half-filled check-in; a notification tapped while locked opens after unlock.
- App switcher shows a cover with the app name only on both platforms; on Android screenshots are blocked while app lock is on.
- If the phone's screen lock is removed, app lock turns off with a one-time notice.
- Background sync and the health-off changes still run while locked.
- Both deletes and the export ask for device authentication first when app lock is on (B3, A12).
- The setting is local only; sign-out and account deletion remove it (A5).
- AZ and JA at 200% text on 360 x 800: nothing cut off, Unlock on the first screen.
- Built after Sulaman's delete wiring merges; first in round 21, before the Export button (decision 60).

## PD6. Quit day 1

As a smoker who starts a quit plan today, I want the app to mark day 1 kindly, without a "0 points" verdict, so that I feel I've started.

Acceptance criteria (decision 54):
- When today (the check-in day, from 04:00) is the quit date, from the setup choice "Today" or a chosen date arriving, the pill reads "Quit plan · day 1" on Home and area detail; screen reader "Smoke-free. Quit plan, day 1." (QD1, QD3).
- Area detail shows "Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}." with "Open your quit plan"; no points lines; the points line reads "Points start on day 2 of your quit plan, from {time}." `{time}` is the check-in day start (04:00), so the line is true after midnight too; this replaced the "tomorrow" lines ([Dr. Fatima's sign-off, item 6](../../compliance/vape-quit-plan-ruling-2026-12-02.md#6-sign-off-quit-plan-screen-health-wording-hw-2-dec-2026)) (QD1, QD2).
- The score counts 0 for Smoke-free on day 1, as for current smokers; from the next check-in day it scores as quit under 1 year and all points lines show (QD4). Hirao builds this in `core-scoring` from the quit date, not from the points.
- "Tomorrow" shows the quit-date-ahead row, then day 1 the next morning (QD5). "I slipped" on day 1 changes nothing on area detail; day 2 still shows points (QD6).
- No countdown, no "only", no praise words, no "stay strong", nothing about smoking today. AZ uses "Tütünsüz" without a suffix; JA uses 「たばこなし」 for the area (QD7, Seima).
- Dr. Fatima signs the new lines and the proposed changes to `pointsFromQuit` and `scoreInfo.smokeFreeQuit` before they ship (HW, pillar detail F10).

**Vapers (decision 59; [Dr. Fatima's ruling, 2 Dec 2026](../../compliance/vape-quit-plan-ruling-2026-12-02.md#2-the-ruling); [scoring spec 6.3](../../scoring/scoring-spec.md#63-smoke-free-13)).** The quit plan covers vape-only users with the same date flow as smokers: the same "Today" / "Tomorrow" / date choice, the same "Quit plan · day 1" pill and the same no-verdict rules (QD7). The points differ:
- Up to and including the quit date (day 1 included), a vape-only user keeps the vape-only points (3 of 13, level `quitPlan`). Starting a plan never lowers the score.
- From the next check-in day (04:00) they count as "quit less than 1 year" (6); then 9 at 1 year, 11 at 5 years, 13 at 15 years, counted from the quit date. The plan ends quietly at the first anniversary; if slips were reported on 3 or more of the 7 days before it, the plan is removed and the vaper stays at 3 ([ruling 7.1](../../compliance/vape-quit-plan-ruling-2026-12-02.md#71-decision-61-the-plan-ends-at-the-first-anniversary)).
- A slip is any day the user reports using any tobacco or nicotine product (vape or tobacco); the app never asks which. On 3 or more slip days in the last 7 (the quit date not counted) a vaper goes back to 3, never 0.
- Anyone who also uses tobacco, heated tobacco included, follows the smoker rules above.
- Day 1 copy for vapers is `quitDayOneVape` "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}." ([sign-off, item 6](../../compliance/vape-quit-plan-ruling-2026-12-02.md#6-sign-off-quit-plan-screen-health-wording-hw-2-dec-2026)); a vaper never sees "smoke-free days" ([ruling 4](../../compliance/vape-quit-plan-ruling-2026-12-02.md#4-wording-limits-for-the-vaper-quit-plan-copy)).
- The vape-only value is provisional (scoring spec open item 5, the clinical advisors); if it changes, the day 1 and 3-of-7 values follow it. Malik's tests are the ruling's cases 13-18, next to QD1-QD6. Build order: the quit-plan screen comes after app lock and Export (decision 60).

---

## Done for the feature
- PD1-PD6 pass on an iPhone and an Android phone (simulators until the developer accounts exist), in EN, AZ and JA, default and 200% text.
- Every **must** item of Dr. Fatima's checklist that applies to a phone-only build is covered by a case in Malik's test plan section 6, and passes. Hosted items pass Gunduz's pgTAP and integration tests before the first hosted project.
- Unit tests as in Hirao's plan section 8 (lock at 60 s not 59; every local table classified; erase atomic; import floor; export has no outbox; quit day 1 counts 0 for smokers and 3 for vapers; day 2 counts as quit).
- Maestro flows tagged `privacy` leave `pending` (Malik's entry criteria).
- Dr. Fatima's written sign-off in the PR (checklist 8). Hirao approves; local checks and CI pass.
- **External builds unblocked only when PD1 and PD3 both work** (G1). **Public launch also needs PD4** (decision 56).

## Open
1. ~~The phone-only beta forgets the erase time on a reinstall (PD2). Acceptable for internal builds?~~ **Answered (Dr. Fatima):** yes, a fresh install with a fresh consent is a new start; acceptable ([F15 checklist R4](../../compliance/f15-consent-checklist.md#24-no-re-import-after-a-delete-decision-53)).
2. ~~How a vaper's Smoke-free points work in the quit plan, day 1 and after (PD6, decision 59).~~ **Answered (Dr. Fatima, 2 Dec 2026):** 3 up to and including the quit date, 6 from the next check-in day, back to 3 on 3-of-7 slips ([vape quit-plan ruling 2](../../compliance/vape-quit-plan-ruling-2026-12-02.md#2-the-ruling)); now in PD6.

Still open, owned elsewhere: the vape-only value itself (scoring spec open item 5, clinical advisors); deletion lines marked LEGAL until counsel answers (W10) and the Google Play web deletion link (A11), both in the lawyer pack (founder).

Decided 1 Dec 2026: export timing (56), account-delete retry on test builds (57), the deletion day's steps (58).
