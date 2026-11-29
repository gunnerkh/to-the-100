# Notifications

| | |
|---|---|
| Related | [PRD F16](../product/prd.md), [design foundations](README.md) |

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
| Daily check-in | User's chosen time, if not done | "Your 20-second check-in is ready" | No |
| Weekly review | Review day, 18:00 or user's time. Not sent when the review day is onboarding day 1 or 2 (see [weekly review](weekly-review.md#first-review-and-baseline-days)) | "Your week is ready to look back on" | No |
| Focus nudge | Afternoon, if behind on the week's focus | "A small step for this week's focus" | Yes |
| Move nudge | Afternoon, if clearly behind usual step pace | "A short walk fits nicely into today" | Yes |
| Sleep wind-down | User-set, optional | "Time to start winding down" | No |
| Quit plan check-in | User-set time in quit mode | "Your daily check-in for your plan" | No |
| Buddy cheer | When a buddy cheers | "Murad sent you a cheer" | No (max 2 a day, bundled after that) |
| Area to add | At most once every 2 weeks | "One quick thing to make your score more complete" | Yes |
| Plan | 3 days before the free month ends | "Your free month ends on 28 Dec" | No |

## Permission
Asked at the end of onboarding, after the user has seen their first score, with the line: "One gentle reminder a day at most. Neutral text, nothing personal on your lock screen." If declined, Home shows a small "Turn on reminders" option once, after the first week.

## Localisation
All texts translated per language; Japanese uses polite form; Azerbaijani uses the formal "Siz".
