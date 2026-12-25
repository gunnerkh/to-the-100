# Round 2: answers to the open points, 25 December 2026

Short notes of what each person answered. The agents can't hold a phone or sit in a room: "the team uses it" and "one of us present" both mean the founder, or someone the founder picks.

**Hirao**
- Build 1 on the founder's phone: today's main as it is, with three things told beforehand (nothing is saved online; steps can be stale, so close and reopen; some links lead nowhere). It tests signing, Apple Health and the encrypted database. Build 2 follows two or three days later with the honest save step, steps on return and dead ends hidden, installed over build 1. Malik must agree, because MF-08 was due before this build.
- Beta: phone-only, with the hosted test server set up in parallel and not holding it up. 8.5 to 11.5 days plus texts; "Areas to add" is 5.5 more. Outside iPhones need the paid Apple account.
- Testers keep their data when accounts arrive, if it is the same store app, updated without deleting, with a new agreement before upload and a tested upgrade. Data from the founder's free build won't move.
- Backup exclusion: P1 before outside testers, not before the founder. Architecture line 1560 is wrong; the "file protection complete" claim there also needs checking.
- Ask the founder for 10 minutes a day, one problem list, and at most two builds a week. Outside React Native engineer sooner, with their own phones.
- The first build is a local Release build, not the `team` profile (that needs Expo and the bundle ID).

**Sulaman**
- Before the founder's install, 1 day: Health on every return (0.5), honest save step with "Not now" (0.5, plus texts).
- Before five people, about 5: icon and launch screen (0.5), hide Family, "See Plus", "Check settings" and Snap without a server (1.5), phone language setting (0.25), warm background (0.5), check-in ending (1.5), Progress empty message (0.25), the big "0" (0.5, after Halimat's design).
- Before testers at home, about 10.5: backup exclusion (0.75), way out of the locked-out screen (1), reminders screen (2), Areas to add (5.5), "why" on Home and in the review (0.5), soft filled cards (1). In-app language choice as well (Gunduz, 2).
- Language: the phone's own per-app setting probably works on iPhone, not on Android yet. One setting (`supportedLocales`) and a rebuild should fix both; to be checked on both phones.
- Correction: `{AI_VENDOR_NAME}` won't show in the founder's Release build.

**Malik**
- Ran the real `calculateScore`. A person at 68 who adds a blood pressure reading gets 72 with "Yes" and 63 with "Not sure" or "No". A high scorer goes from 95 to 86, a low scorer stays at 22.
- Same person: lowest mood instead of middle costs 4 points (68 to 64); nobody to count on instead of 3 to 5 people costs 3 (65); both, 7 (61).
- One correction to Dr. Fatima, same conclusion: the spec's own example already includes Health numbers, so a made-up person with nearly the same points was used.

**Dr. Fatima**
- iPhone, the founder: Malik's 30-minute test first, with invented answers (it ends by deleting everything). Then real answers, steps and sleep are fine. No Export yet (RF-185). Nothing is backed up.
- Android, the founder: invented answers until RF-166 is checked. Real steps and sleep are fine. No Export.
- Both: don't change medicine or drinking because of the app; in a crisis, call the local emergency number.
- Health numbers: leave them out of the first tests, the founder's too. The physician and the founder settle the rule before testers use the app at home. Mood and people to count on stay as they are; the mental-health advisor decides before home testing.
- The five sessions: the founder alone is enough, and this replaces the 13 December "no" for these sessions only. Say "This isn't a health check. Please make up every answer. You can stop any time." Our phone, health apps not connected, answers wiped between people, Need help and free typing skipped, no Call buttons, no names, no recording. If someone is upset, stop and stay with them; if they are in danger, call the emergency number.
- Who: adults, no close friends or family, friends of friends are fine, never picked because of an illness.

**Halimat**
- Test first, restyle after. Before the sessions only the honest save step, hiding dead ends, the "0" ring and the icon.
- One page with Welcome, Home and check-in in two directions (A Morning: pale sky, white cards; B Warm: cream, soft filled cards, stronger orange). The founder picks a favourite early; the five people see both; final choice by Fri 15 Jan.
- Sessions: 20 minutes each, six read-aloud steps, no helping. Azerbaijani, if whoever runs them speaks it and a native speaker has checked the setup, Home and check-in texts by Fri 8 Jan; otherwise English.
