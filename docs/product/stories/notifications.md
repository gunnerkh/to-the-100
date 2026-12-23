# User stories: notifications (PRD F16, P0), round 25 part

| | |
|---|---|
| Status | **0.4, 23 Dec 2026 (Kataoka):** NT5 also removes reminders that are already showing (Dr. Fatima's rule, RF-153; not built yet). 0.3, 12 Dec 2026 (Kataoka): Open 3 closed by Dr. Fatima's "Show details" sign-off ([notifications design](../../design/notifications.md#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026), #288) and Halimat's NT7 spec (build note 6); NT4 and NT7 updated. Open 1 closed as already answered by Halimat's spec (RF-77). Build spec is now [design/notifications.md](../../design/notifications.md) NT7. 0.2, 6 Dec 2026 (Kataoka): decision 71 (the one proactive nudge a day moves to Coming soon; user-set reminders stay). 0.1, 4 Dec 2026: first version for round 25 (decision 64: F16 now, in parallel with F5 and F13) |
| Based on | [PRD F16](../prd.md#f16-notifications-p0), [notifications design](../../design/notifications.md), [permissions 1 and 6](../../design/permissions.md#6-notifications), [onboarding screen 9](../../design/onboarding.md#screen-9-your-rhythm-and-save-your-score), [Me tab item 6](../../design/other-screens.md#me-tab), [architecture 5.3.3 and 10](../../architecture/architecture.md#10-notifications), [weekly review story WR1](weekly-review.md#wr1-know-when-my-review-is-ready) |
| Build spec | These stories describe **behaviour only**. The build spec with states, strings and test IDs is [design/notifications.md](../../design/notifications.md) (Halimat; Me → Notifications in its NT7 section). Her spec wins on layout, wording and test IDs; Hirao's review wins on how it is built. Tell Kataoka if either changes a behaviour below |
| Owners | Gunduz (`packages/platform-notifications`, round 25), Sulaman (wiring in `apps/mobile`, round 26), Halimat (Me → Notifications spec), Seima (AZ, JA), Dr. Fatima (neutral-text check), Malik (tests), Hirao (review) |

**Why this matters.** The daily check-in and the weekly review are how people act each week; a reminder at a time they chose is the cheapest way to bring them back. It drives two success metrics: check-in completion and weekly acted users. Today nothing is scheduled: onboarding screen 9 stores the check-in time but no reminder ever fires (gap check F16).

**Version 1, local only.** Every notification is scheduled on the phone with `expo-notifications`. No push server, no push token, no server sends anything (notifications rule 5). This needs no developer account, so it is not blocked (decision 64); delivery on real phones is checked once the developer accounts exist.

**In these stories (round 25-26):** the user-set daily check-in reminder, the weekly review reminder, quiet hours, neutral text, cancelling on sign-out and wipe, and asking permission at the right moment.

**Coming soon (decision 71, 6 Dec 2026):** the one proactive nudge a day (focus, move, area to add), chosen by the app by expected impact, with back-off after ignored nudges. Version 1 sends only the reminders the user sets (NT1, NT2).

**Later in Version 1, not in these stories:** the quit-plan reminder; the sleep wind-down reminder; buddy cheers (F10); the free-month reminder (needs the paywall, F14). Each gets its own story when it is next.

---

## NT1. Daily check-in reminder at my time

As a user, I want one reminder a day at the time I chose, so that I remember my 20-second check-in without thinking about it.

Acceptance criteria:
- The time comes from onboarding screen 9 (Morning 08:00, Evening 20:00 or a picked time) and can be changed in Me → Notifications. The same value is `checkInTime` in the local settings (and in the export, #171).
- One reminder a day at that local time, text "Your 20-second check-in is ready".
- **Skipped when the check-in is already done that check-in day** (the day starts at 04:00). Done means the same as Home's Today ticks: no cards left to answer.
- Tapping it opens the app on the check-in (after unlock if app lock is on, PD5).
- It is a user-set reminder: it never counts toward the one-nudge-a-day limit (that nudge is Coming soon, decision 71).
- It can be turned off in Me → Notifications without losing the chosen time.
- A changed time takes effect from the next occurrence; the old one is cancelled, so there are never two.
- It follows the phone's local time: after a time-zone change or a daylight-saving change it still fires at the chosen clock time.
- Android uses inexact scheduling; no exact-alarm permission (permissions 6.1). A few minutes late is fine.
- Nothing is sent on days before onboarding is finished.

## NT2. Weekly review reminder

As a user, I want a reminder on my review day, so that I look back on my week and pick next week's focus.

Acceptance criteria (same as WR1, repeated here so the package is complete):
- On the review day chosen in onboarding screen 9 (Sat, Sun or Mon), at 18:00 or the user's set time, text "Your week is ready to look back on".
- Not sent when the review day is onboarding day 1 or 2 (no review that week).
- Not sent if the week's review is already saved. Sent if it was opened but not saved.
- Tapping it opens the weekly review.
- User-set: does not count toward the one-nudge limit (that nudge is Coming soon, decision 71). Can be turned off in Me → Notifications; the day and time are kept.
- A changed day or time cancels the old reminder; never two.

## NT3. Quiet hours

As a user, I want no notifications late at night or early in the morning, so that the app never wakes me.

Acceptance criteria:
- Nothing fires between 21:30 and 08:00 local time.
- **One exception:** a check-in reminder the user set inside that window fires at that time (notifications rule 4). The user chose it.
- The weekly review time can only be set between 08:00 and 21:29 (Halimat's spec, notifications design NT7; closes Open 1). On Android a time outside it keeps the old time and says "Choose a time between 08:00 and 21:30."
- Quiet hours are fixed in Version 1: no setting to change them.
- Boundaries are tested: 21:29 fires, 21:30 does not; 07:59 does not, 08:00 fires.

## NT4. Neutral text, nothing personal on the lock screen

As a user, I want reminders that say nothing about my health, so that someone glancing at my phone learns nothing.

Acceptance criteria:
- Titles and bodies come only from neutral keys in `core-i18n`; the package accepts a key, not free text.
- No words about alcohol, drinks, smoking, cigarettes, vaping, weight, mood, sleep problems, health numbers or the score number; no streaks, no "You missed…", no guilt (notifications rules 3 and 6).
- No badge count.
- Shown in the app's language (not the phone's): EN, AZ with formal "Siz", JA polite form. When the user changes the app language, the scheduled reminders are rescheduled in the new language.
- Dr. Fatima signs off the English keys before Seima translates (the usual chain).
- With app lock on, the text is still neutral, so it can show on the lock screen.
- "Show details in notifications" stays in Version 1 (decision 65). **It changes nothing in Version 1** (Dr. Fatima, 12 Dec 2026, which closed Open 3): the switch is stored only, nothing reads it, and the lock screen shows exactly the same text whether it is on or off. Any later use needs a new ruling from Dr. Fatima before it is built, and even then never shows health numbers or values, the words alcohol, drinks, smoking, vaping, quit plan, weight, food, mood, sleep or the score, a score change, a buddy's name, a past entry's date, or anything about Need help or the self-harm sheet.

## NT5. Cancel everything on sign-out and wipe

As a user who signs out, deletes my account or hands my phone on, I want no reminders left behind.

Acceptance criteria:
- Explicit sign-out (Me): all scheduled notifications are cancelled as part of the wipe, in the order in architecture 5.3.3 (after the database and its key are deleted).
- Delete my account (PD3): the phone wipe cancels them too (already in PD3).
- **Reminders already showing (Dr. Fatima, 23 Dec 2026, RF-153):** account deletion, sign-out and clearing the phone also remove the app's showing notifications, after cancelling the waiting ones; a failure never stops the deletion. "Delete my health information" doesn't change.
- An interrupted wipe finishes on the next start, and the cancel runs then if it had not (the wipe marker). The same start removes the showing notifications.
- Afterwards the app opens onboarding screen 1 and nothing fires until the new onboarding sets times again.
- "Delete my health information" (PD1) does **not** cancel these reminders: they hold no health content and the account stays. (It still removes any health-content notification, H7.)
- Account mismatch (a different account signs in on this phone): if the user picks "delete the data on this phone", the same cancel as sign-out. If they sign in with the earlier account, the reminders stay. A session lost without sign-out keeps them too (architecture 5.3.3).
- Malik's test: schedule both reminders, sign out, then check the phone's pending list is empty. For RF-153: a showing reminder is gone after each of the three; the deletion finishes when the removal fails; a clearing that was cut off removes them at the next start.

## NT6. Asked for permission at the right moment, once

As a user, I want to be asked about notifications only when it makes sense, and not be nagged if I say no.

Acceptance criteria:
- Asked on onboarding screen 9, after the user has seen their first score (screen 8) and chosen a check-in time, with the line "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (the line signed for RF-09; "one a day at most" was untrue on review day) then "Continue", then the system prompt. Never at app launch (permissions 1 and 6.1).
- Never two system prompts back to back (permissions rule 2): not right after the Health prompt or app lock's authentication.
- Android 12 and lower: no prompt; the line still shows and the screen continues.
- No iOS provisional (quiet) permission.
- On "no": nothing right away, the app works fully, times are still saved. **Once**, after the first week, Home shows "Turn on reminders?" with "Turn on" and "Not now"; "Not now" removes it for good (permissions 6.2, test P8).
- "Turn on": the system prompt if the phone can still ask; otherwise the sheet "Reminders are off in your phone's settings" with the path in words and "Open settings".
- If the permission is turned off later in the phone's settings, nothing breaks; Me → Notifications shows "Reminders are off in your phone's settings"; reminders come back on their own when it is turned on again.

## NT7. Me → Notifications

As a user, I want one place to see and change my reminders.

Acceptance criteria:
- Me → Notifications shows: daily check-in reminder (on or off, time), weekly review reminder (on or off, day, time), the permission state (on, off, not asked yet) and the switch "Show details in notifications".
- "Show details in notifications": **off by default**, never suggested, always shown with its signed helper "Your notifications stay neutral either way. Nothing about your health shows on your lock screen." Turning it on or off stores `notificationDetails` and nothing else: no reminder is rescheduled and no text changes (NT4).
- Changes save on the phone at once and reschedule at once. These settings are local only (not synced) and appear in the export under `phone.settings` (`checkInReminderOn`, `checkInTime`, `weeklyReviewReminderOn`, `weeklyReviewTime`, `notificationDetails`; names from design build note 1, Hirao confirms them in his review of Sulaman's PR).
- Works offline and with health information off: reminders do not depend on the health consent.
- Large text up to 200%, AZ and JA on 360 x 800: nothing cut off.
- Screen spec, copy and test IDs: [notifications design NT7](../../design/notifications.md) (Halimat; test ID for the switch `me.notifications.details`). Malik's case: switch on, then the pending reminders' text is unchanged.

---

## Done for the feature (this part)
- **Round 25 (Gunduz):** `packages/platform-notifications` with unit tests covering NT1-NT5: schedule, skip-when-done, reschedule on change, quiet hours and the check-in exception, neutral keys only, cancel all. No `apps/mobile` edits; Hirao reviews; local checks pass.
- **Round 26 (Sulaman):** wired into onboarding screen 9, check-in done, weekly review saved, language change, sign-out and wipe; Me → Notifications from Halimat's spec.
- Malik's cases for NT1-NT7, including the quiet-hours boundaries, time-zone and daylight-saving change, and the empty pending list after sign-out. Run on simulators until the developer accounts exist.
- Strings in EN, AZ and JA, signed off by Dr. Fatima.

## Open
1. **Closed (Halimat, notifications design NT7).** The weekly review time is limited to 08:00-21:29; the quiet-hours exception is for the check-in only (NT3).
2. **Closed (decision 65, 5 Dec 2026):** the founder declined moving "Show details in notifications" (notifications rule 3) to "Coming soon": "No, keep it". The setting stays in Version 1.
3. **Closed (12 Dec 2026).** What "Show details in notifications" changes in Version 1: **nothing the user can see.** Halimat: a switch in Me → Notifications, off by default, always with the helper line (design NT7 item 6). Dr. Fatima: the lock screen shows exactly the same with it on or off; label and helper signed, with the rules for any later use ([sign-off](../../design/notifications.md#show-details-in-notifications-dr-fatimas-sign-off-12-dec-2026), #288). How it is built (design build notes 1 and 6; Hirao confirms in review): stored only, as the local setting `notificationDetails` (default false, in the export under `phone.settings`); nothing reads it. Applied in NT4 and NT7. Sulaman adds both keys to `en.ts`; Seima translates them (string 357's draft rechecked). Decision 65 stands unchanged.
