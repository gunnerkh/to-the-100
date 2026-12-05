# @tothe100/platform-notifications

Local reminders on the phone (PRD F16, [notifications](../../docs/design/notifications.md)): the daily check-in reminder and the weekly review reminder the user sets. Nothing goes through a server; the server never sends health-based pushes.

Pure TypeScript. The app supplies a `LocalNotifier` (expo-notifications in `apps/mobile`), so this package has no native dependency.

## What is here

| Export | What it does |
|---|---|
| `LocalNotifier` | What the app supplies: `schedule(request)` (same id replaces), `cancel(id)`, `cancelAll()`. |
| `planReminders(settings, state, options?)` | Pure. The reminders to have waiting from today on, oldest first. |
| `syncReminders(notifier, settings, state, options?)` | Cancels the ids that are not planned, from two days before today to one more horizon after this one (`reminderIdsToCancel`: a plan made before a time-zone change is cancelled too), then schedules the plan. Returns the plan. Nothing is planned while `onboardingDay` is null (NT1). |
| `cancelAllReminders(notifier)` | For the sign-out wipe and the account-deletion wipe (architecture 5.3.3). Safe to run again. |
| `reminderDate({ day, time })` | The phone-local `Date` for a request, for the adapter's date trigger. |
| `createMemoryNotifier()` | In-memory `LocalNotifier`, for tests. |
| `isInQuietHours`, `outsideQuietHours`, `checkInDayOf`, `reminderId`, `reminderIdsInHorizon`, `reminderIdsToCancel` | The rules below, exported for tests in the app. |

## Rules

- **Check-in:** every day at the user's time over the next 14 days (`reminderHorizonDays`), except a check-in day already done and anything at or before now today. A time before 04:00 belongs to the check-in day before (`checkIn.dayStartsAt`). **Quiet hours do not apply**: notifications.md lets a check-in time the user set between 21:30 and 08:00 stay.
- **Weekly review:** on the review day (`sat`, `sun` or `mon`) at 18:00 or the user's time. Not sent on onboarding day 1 or 2, before onboarding is done, or once that review is saved. Pass `weeklyReview: null` when the user turned it off **or the score consent is off** (weekly review: no review, no reminder).
- **Quiet hours 21:30 to 08:00:** a weekly review time inside them moves to **08:00 the same day**, so it stays on the review day and inside the review window (04:00 to 03:59 the next day).
- **Text:** a neutral i18n key only (`notifications.checkIn.body`, `notifications.weeklyReview.body`). A request carries an id, kind, day, time and key: no health data, no numbers, no names.
- **Ids** are `kind:YYYY-MM-DD`, so a time or day change replaces or cancels without listing what is waiting. 14 check-ins and at most 2 reviews stay far below the iOS limit of 64 waiting notifications.

## For the app (round 26, Sulaman)

- The expo adapter: `schedule` maps to `scheduleNotificationAsync({ identifier: id, content: { body: t(bodyKey), data: { kind } }, trigger: { type: 'date', date: reminderDate(request) } })`; `cancel` to `cancelScheduledNotificationAsync`; `cancelAll` to `cancelAllScheduledNotificationsAsync`. Inexact scheduling on Android; do not ask for the exact-alarm permission (permissions 6).
- Call `syncReminders` on start, on coming to the foreground, after a check-in or review is saved, after a reminder setting changes, and when the time zone changes.
- Call `cancelAllReminders` in the wipe (sign-out, account mismatch delete, account deletion), at the "cancel scheduled local notifications" step.
- The English text from notifications.md goes into `core-i18n` through the copy, sign-off and translation steps; this package only names the keys.

## Not here yet

Proactive nudges (one a day at most, ignore back-off), sleep wind-down, quit plan check-in, buddy cheers, "Area to add" and the free-month reminder.
