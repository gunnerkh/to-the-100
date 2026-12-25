# Malik (QA): does the app work, and how do we find out?

**Short answer:** the logic is well tested. The app as something a person uses isn't.

## The evidence

| Proven by | What | What it doesn't show |
|---|---|---|
| Automated tests | Scoring, saving, deleting, consent and screen rules. All 41 tasks pass (agenda, not rerun) | Real phones, or whether people understand it |
| Emulator or simulator | Android, 11 Dec: 44 of 55 top-priority cases passed, 4 failed (since fixed), 7 blocked or not run. iPhone, 24 Dec: agreements, export, failed deletion | No case was completed on 24 Dec. The 89 tap-through tests have no full passing run on record; the last large one (12 Dec) had 15 passes and 21 fails, none an app fault |
| Nothing | Any real phone: real steps and sleep, Face ID, camera, speed, VoiceOver. A hosted server. A week of real use. Anyone outside the team | |

**Checked** in `docs/qa`: `manual-run-2026-12-11.md`, `manual-run-2026-12-24.md`, `maestro-fixes-2026-12-12.md`.

## Do we find what matters?

Mostly rare cases. None of the newest 64 findings (RF-126 to 189) came from a real phone or an outside user (**checked**, register). Many need two phones, two accounts or a badly timed failure. Privacy deserves care, but we overdid it (**my judgement**).

**Known fault in build 1:** "Save your score" says "So it's safe if you change or lose your phone", but nothing is saved online (**checked**: `SaveStep.tsx`, MF-08). I agree to build 1 for the founder only, if told first. Build 2 must fix it.

## Which reviews, in order (my judgement)

1. **Usability:** you first, then 5 people aged 40 to 70.
2. **Accessibility:** VoiceOver and TalkBack on real phones, before the beta.
3. **Security and privacy:** our own check before testers' data reaches a server; an outside test before launch.
4. **Code:** nothing extra; every change gets one.

## Your first phone test (30 minutes)

Use made-up answers. **Don't tap any Call button.** No personal text, Export or health numbers. Note anything wrong, slow or confusing.

| # | Do | You should see |
|---|---|---|
| 1 | Open the app | "Habits for a longer, healthier life" within about 5 seconds |
| 2 | Go through setup. Tick the health agreement, connect Health, allow only Steps. Skip "4 quick questions" and the first check-in | The phone's own Health question |
| 3 | At "Your rhythm", tap "Choose a time" and pick the first half hour at least 15 minutes away. Continue, allow notifications | The phone asks once |
| 4 | At "Save your score", tap the first button | Home opens. Ignore "safe": nothing is saved online |
| 5 | Me → "Need help?" Look, then close | The right emergency number: Japan 119 and 110, Azerbaijan 112 |
| 6 | Swipe the app away, open it, then compare Steps on Home with the phone's health app | About the same number. If "No step data", note it |
| 7 | Airplane mode on. Swipe the app away, open it, then airplane mode off | Home, with nothing lost |
| 8 | Lock the phone and wait for your time. Don't start the check-in before | "Your check-in is ready when you are." |
| 9 | Tap it, answer every card, tap Done. Time it | The check-in opens. Under 30 seconds. Home says "Done" |
| 10 | Me → turn on App lock. Leave the app for over 1 minute, return | "To-the-100 is locked", with "Need help?". Face, finger or PIN opens it |
| 11 | Set the phone's text to the largest size. Look at Home and Me, then set it back | Nothing cut off |
| 12 | Me → "Delete my account", confirm | The welcome screen |

Then tell us: would you open it tomorrow?

**Can't work without a server:** real sign-in (step 4), backup, a second phone, reading meals from a photo or voice.

**Left for me later:** VoiceOver, sharing the export file (RF-185), call buttons, meal photos (MT-BE-13).

## What testing should stop

- Hunting new rare faults by reading code, except for privacy, deletion and safety.
- Forced-fault simulator runs before one normal run on a phone.
- Growing the 150 written cases and 89 tap-through tests. Keep about 10 passing on every build.
