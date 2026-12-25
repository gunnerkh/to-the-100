# Sulaman, mobile: team review, 25 December 2026

The daily core is good, but the app isn't ready to hand to someone. I found two faults that simulator runs can hide, and several first-day screens promise things that don't work. I read code and pictures and ran nothing. **C** = checked in the file, **J** = my judgement.

## Version 1 features (C)

"Works" means in code, never seen on a real phone. Paths are under `apps/mobile/src/`.

| | Status | Missing | File |
|---|---|---|---|
| F1 Onboarding | Partly | Language choice, Health pre-fill, Apple/Google sign-in | `components/OnboardingSteps/` |
| F2 Home | Partly | "Add now", "Check settings" lead nowhere | `notBuiltTarget.ts` |
| F3 Check-in | Works | Drink pictures | `components/CheckInSheet/` |
| F4 Photo, voice | Partly | AI company, server, accuracy test | `snapServices.ts` |
| F5 Weekly review | Works | "See Plus" leads nowhere | `app/weekly-review.tsx` |
| F6 Health import | Partly | Workouts, weight, blood pressure | `packages/platform-health/src/types.ts` |
| F7 Health numbers | Partly | Lab photo screen | `app/health-numbers/add.tsx` |
| F8 Areas, score info | Works | Source links | `app/how-score-works.tsx` |
| F9 Quit plan | Works | Later parts, by plan | `app/quit-plan/` |
| F10 Buddy | Not built | Server tables only | `app/(tabs)/family.tsx` |
| F11 Extras | Partly | Badges, setting | `components/CheckInCards/ExtrasRow.tsx` |
| F12 Progress | Partly | Tab almost empty | `app/(tabs)/progress.tsx` |
| F13 Need help | Partly | Signed phrase lists | `app/need-help.tsx` |
| F14 Subscriptions | Not built | All | `notBuiltTarget.ts` |
| F15 Privacy | Partly | iPhone backup exclusion | `app/(tabs)/me.tsx` |
| F16 Notifications | Partly | Screen to change reminders | `notificationServices.ts` |

**Works 4, partly 10, not built 2.**

## Most likely to break on a real phone

1. **Steps go stale (C, code only).** Health is read at app start, on a new day or when access changes, not on every return. Open at 8:00, return at 18:00: Home can still show the morning's steps (`hooks/useCheckIn.ts`).
2. **A new iPhone can lock the person out (code C, result J).** The database is in a folder iPhone backs up, but its key never leaves the old phone. After a restore, the app would show "Try again" forever. Our architecture says the database is excluded from backup; I found no code for it (`packages/platform-storage/src/openEncryptedDatabase.ts`).
3. **Health data (J).** Watches, several sources, partial permission. iPhone doesn't tell us when access was refused.
4. **Speed (J).** The goal is Home in 2 seconds on a mid-range Android phone. I found no measurement.
5. **Camera (J).** Android may close our app while the camera is open (RF-163).
6. **App lock (J).** Face ID, calls and app-switcher pictures need a real phone.
7. **Reminders (J).** Some Android brands stop them. We plan 14 days ahead (C), so they end if the app stays closed.
8. **Text size (J).** Well tested in pictures; nobody has used VoiceOver on a phone.

## What feels unfinished on day one (C)

- "Save your score, so it's safe if you change or lose your phone": without a server, every button finishes onboarding **without saving anything elsewhere or saying so**. There is no "Not now".
- Home says "add 6 more areas", but that screen isn't built.
- Family is empty; Progress nearly is.
- "Snap or say a meal" is a big button, but a release build without a server says it isn't ready.
- Me can show `{AI_VENDOR_NAME}`, and has no profile, language or reminders.
- No app icon is set.

## Best improvements for the least work (J, days)

1. Read Health on every return: 0.5.
2. Honest save step with "Not now": 0.5, plus texts.
3. Hide Family, "See Plus", "Check settings", and Snap without a server: 1.5.
4. Backup exclusion, and a way out of the locked screen: 1 to 2.
5. Reminders screen: 2.
6. Then Areas to add: 5.5.

## Stop doing (J)

- Polishing rare delete, export and account-switch cases before one real phone has run the app. I did much of this myself.
- Starting Buddy or the paywall before the beta.
- Saying "fixed" when only a simulator has seen it.

**Direction:** right product, wrong order. Do 1 to 4, put it on one iPhone and one Android phone, and let five people aged 40 to 70 use it for a week before we add more.
