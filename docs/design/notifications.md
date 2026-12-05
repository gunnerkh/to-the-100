# Notifications

| | |
|---|---|
| Related | [PRD F16](../product/prd.md), [design foundations](README.md), [stories NT1-NT7](../product/stories/notifications.md) |
| Status | Reminder copy for round 26 below ([Reminder copy](#reminder-copy-round-26)), waiting for Dr. Fatima's sign-off. The Me → Notifications screen spec (NT7) follows |

## Rules
- **At most one proactive nudge a day**, chosen by the app from the candidates below by expected impact, and skipped if the action is already done.
- User-set reminders (check-in time, weekly review, quit plan) don't count toward the limit.
- **Neutral lock-screen text by default.** No words about alcohol, smoking, weight, mood or health numbers in any notification. Users can turn on "Show details in notifications" in Me.
- Quiet hours: nothing between 21:30 and 08:00 local time, except a check-in reminder the user set in that window.
- All scheduling happens on the phone; the server never sends health-based pushes.
- No streak-loss or guilt messages ("You missed…", "Don't break your streak").
- After 3 ignored nudges in a row, reduce to every other day; after 7, stop nudges until the user opens the app.

## Types

| Type | When | Default text (neutral) | Counts toward daily limit |
|---|---|---|---|
| Daily check-in | User's chosen time, if not done | "Your check-in is ready when you are." (changed 4 Dec 2026, see [Reminder copy](#reminder-copy-round-26)) | No |
| Weekly review | Review day, 18:00 or user's time (08:00-21:30 only). Not sent when the review day is onboarding day 1 or 2 (see [weekly review](weekly-review.md#first-review-and-baseline-days)) | "Your week is ready to look back on." | No |
| Focus nudge | Afternoon, if behind on the week's focus | "A small step for this week's focus" | Yes |
| Move nudge | Afternoon, if clearly behind usual step pace | "A short walk fits nicely into today" | Yes |
| Sleep wind-down | User-set, optional | "Time to start winding down" | No |
| Quit plan check-in | User-set time in quit mode | "Your daily check-in for your plan" | No |
| Buddy cheer | When a buddy cheers | "Murad sent you a cheer" | No (max 2 a day, bundled after that) |
| Area to add | At most once every 2 weeks | "One quick thing to make your score more complete" | Yes |
| Plan | 3 days before the free month ends | "Your free month ends on 28 Dec" | No |

## Reminder copy (round 26)

| | |
|---|---|
| Status | **English final from design, 4 Dec 2026 (Halimat). Waits for Dr. Fatima's written sign-off** (neutral-text check, NT4). Seima translates AZ and JA only after that sign-off |
| Stories | [NT1-NT7](../product/stories/notifications.md) |
| Code | `packages/platform-notifications` `reminderBodyKeys` already uses the two body keys below |

### Strings

| Key | English | Notes |
|---|---|---|
| `notifications.checkIn.body` | Your check-in is ready when you are. | Daily check-in reminder (NT1) |
| `notifications.weeklyReview.body` | Your week is ready to look back on. | Weekly review reminder (NT2, WR1) |
| `notifications.channel.reminders` | Reminders | Android only: the channel name people see in the phone's notification settings for this app. Without it Android shows "Miscellaneous". Both reminders use this one channel |

**No title key.** iOS and Android already show the app name ("To-the-100") in bold above the text. A title would repeat it or add words to the lock screen. The adapter sends the body only. If a later reminder type needs a title, it gets its own key then.

**Why "when you are" and not "Your 20-second check-in is ready".** No numbers in reminders. "20 seconds" is a promise that doesn't hold for everyone (large text, voice, a slow day) and reads like a timer. "When you are" leaves the choice with the person, with no pressure. NT1 and the type table above follow this text; Kataoka updates the story text.

### Rules for these strings (and Seima's AZ and JA)
- **Neutral (NT4):** nothing about health, alcohol, drinks, smoking, vaping, weight, mood, sleep or the score; no numbers, no names, no streaks, no "missed", no exclamation marks, no emoji.
- **Short for the lock screen:** English at most 45 characters, Azerbaijani at most 65, Japanese at most 30 characters. One full sentence with a full stop (JA 「。」), so it reads as complete if the phone cuts it.
- **Azerbaijani:** formal "Siz" (e.g. "Sizin" / verb ending "-sınız"), no "please". **Japanese:** polite form (です / ます). Both languages use the app's own words for "check-in" and "week" from the glossary, the same as in `checkIn.*` and `weeklyReview.*`.
- **No variant per user or time of day.** The same two texts every time, so nothing about a person can be guessed from them.
- **Language:** the app's language, not the phone's (NT4); rescheduled when the app language changes.

### Weekly review time: limited to 08:00-21:30 (answers NT3 / Open 1)

**Yes, limit it.** The quiet-hours exception is for the check-in only: a check-in reminder at 22:00 can make sense for a night owl who checks in before bed, but a weekly review takes a few minutes of thought, and a reminder late at night is the kind that wakes a partner or gets turned off for good.

For the Me → Notifications spec (time row of the weekly review reminder):
- Allowed: **08:00 up to 21:29**. 21:30 is quiet hours (NT3 boundary: 21:29 fires, 21:30 does not).
- A helper line always shows under the time: **"Any time between {from} and {to}"** (`notifications.weeklyReview.timeHelper`; `{from}` 08:00 and `{to}` 21:30, formatted with the locale's time format).
- iPhone: the native time wheel gets a minimum of 08:00 and a maximum of 21:29, so a time outside can't be picked.
- Android: the clock dialog can't be limited. If a time outside is picked, the old time stays, and the helper line is replaced by **"Choose a time between {from} and {to}."** (`notifications.weeklyReview.timeOutside`), announced by the screen reader. No colour change, no red; the words carry it. The line goes back to the helper after a valid pick.
- The default 18:00 is inside the window. Onboarding doesn't ask for the review time.
- `outsideQuietHours` in the package (moves a review time in quiet hours to 08:00 the same day) stays as a safety net for a stored value that didn't come from this picker.
- The two new keys above are for Dr. Fatima's sign-off together with the reminder texts.

## Permission
Asked at the end of onboarding, after the user has seen their first score, with the line: "One gentle reminder a day at most. Neutral text, nothing personal on your lock screen." If declined, Home shows a small "Turn on reminders" option once, after the first week.

## Localisation
All texts translated per language; Japanese uses polite form; Azerbaijani uses the formal "Siz".
