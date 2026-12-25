# Team review, 25 December 2026: minutes

Chair: Kataoka. Sources: [eight reports and round 2](2026-12-25-team-review/). The plan is a proposal until you answer.

> **The founder's answer, later on 25 December: finish first.** Design, then architecture, then all 16 features where possible, then Family, and only then real phones. The stages and dates in section 3 no longer apply, and neither does the pause on Family, subscriptions and lab photos in section 2. The findings still stand. The founder also chose the look: "Morning Garden".

**Our plan was partly wrong.** We polished rare deletion and account cases before any real phone had run the app. I set that order.

## 1. Your questions

**Status.** The daily core works in code: check-in, weekly review, quit plan, score pages. Of 16 features, 4 work, 10 are partly built and 2 aren't built. Nothing has run on a real phone, and no native speaker has approved any text.

**Direction.** Sensible product, wrong order. We don't know yet whether people want it.

**Do we need review?** Yes, in this order:
1. You, on your phone.
2. Five people, watched.
3. A physician, a mental-health advisor, one lawyer and a native reader, before anyone tests at home.
4. An outside phone-app engineer, after the first phone run.
5. A security engineer, before testers' data reaches a server.

**What's missing?** *Development:* fresh steps on return, "Areas to add", reminder settings, language choice, a proven server, crash reports. *Design:* a warm look, the app icon, a rewarding end to the check-in. Family and Progress are nearly empty.

**How to test on real phones?** Both ways are free, but untried.
- **iPhone (iOS 16.4 or later):** connect it to this Mac and tap Trust, sign in to Xcode with your own Apple ID, turn on Developer Mode and restart. We install. If the phone asks, trust the developer certificate. Repeat every 7 days, over the old app.
- **Android (9 or later, with Google services):** turn on USB debugging, connect it and tap Allow. On Android 9 to 13, install Health Connect. We install.

## 2. We stop now

- Hunting rare delete, export and account faults. We still fix data loss, leaks, safety faults and false statements.
- Work on Family, subscriptions and lab photos.
- Legal texts for countries we aren't opening, and translating unfinished English.

## 3. The plan

### Stage 1: your own phone. Aim: Wed 30 December

- **Build 1:** today's app, unchanged.
- **Build 2, by Mon 4 January:** steps read on every return, an honest save step, dead ends hidden.
- **Who:** Sulaman and Hirao build. You do Malik's 30-minute test with invented answers, then set the app up again (the test ends by deleting everything) and use it about 10 minutes a day until 15 January.
- **Before it starts:** your yes, a connected phone, and the notice that nothing is saved online: if the app is deleted or the phone is lost, the answers are gone. Malik and Dr. Fatima have agreed to T-TR2.
- **Build 1's limits:** nothing is saved online; steps can be old (close and reopen); some links lead nowhere; its data won't move to the beta app.
- **Safety:** on iPhone, real answers are fine after Malik's test. On Android, invented answers until RF-166 is checked; real steps and sleep are fine. No Export or health numbers. Don't change medicine or drinking because of the app. In a crisis, call the local emergency number.

### Stage 2: five watched sessions. 11 to 15 January

- **Who:** you, or someone you pick, 20 minutes each. Adults aged 40 to 70, two over 60, no close friends or family.
- **How:** our phone, invented answers, health apps not connected, answers wiped between people. Need help and free typing are skipped. No names, no recording. Halimat writes the script. Whoever runs it reads Dr. Fatima's rules first, and checks that Need help shows the right number without tapping Call. If someone is upset, stop and stay with them; if they are in danger, call the emergency number.
- **Before it starts:** build 2, plus about 1.5 days by Sulaman: icon, the big "0", Progress message, phone language.
- **Warm background and check-in ending come after.** People see two pictures of the new look; you choose on 15 January.
- **Language:** Azerbaijani if the person running it speaks it and a native speaker has checked setup, Home and check-in by 8 January. Otherwise English.

### Stage 3: phone-only beta at home. Mon 15 February

- **What:** 5 to 10 testers, one country, no accounts, server or AI reading. With no usage numbers, someone calls them weekly, without asking for or noting health details.
- **1 February is no longer honest.** Sessions end on 15 January, and no outside expert is signed.
- **Work:** about 20 to 23 working days across the team, new look included, plus texts (Hirao). Sulaman has about 12.75 of them, and 20 working days from 11 January to 5 February. If we run late, the soft cards and the "why" lines go first. "Areas to add" is **in**, because Home sends people there. If it's late on 5 February, it follows in an update.
- **Before it starts:** both advisors and the lawyer have cleared their parts; native check done; pregnancy and medicine lines added; English, Azerbaijani and Russian self-harm lists signed; RF-190 to RF-192 fixed; health numbers hidden, unless RF-193 is settled; real-phone checks passed (RF-166 and the first part of RF-185 included); release check narrowed to one country.

| When | Outside items |
|---|---|
| Mon 28 Dec | Send the native-review files |
| Mon 4 Jan | Choose the country; start talks with both advisors and one lawyer |
| Mon 18 Jan | All three signed; paid Apple account; company bundle ID; Expo account. **Each later day moves the beta a day** |
| Fri 5 Feb | Support address, company details, cleared texts |
| **Can wait** | AI account, server and AI contracts, Google Play, other countries' lawyers, licences. Privacy risk assessment only if the lawyer agrees |

The test server is set up alongside and holds nothing up. The Russian list is needed in Azerbaijan (decision 66).

### Stage 4: public launch. No date yet

2 March isn't possible. I expect **late April to late June**, two weeks later than our old range. Before it: accounts, server, AI and purchases tested with real people, full advisor sign-off, security review. You get one date on **Fri 12 March**, not 15 January as promised.

## 4. Decisions

**Team**

| | Decision |
|---|---|
| T-TR1 | The stages above replace our order of work |
| T-TR2 | The save step had to be fixed before the next handout (MF-08). Exception, agreed by Malik and Dr. Fatima: build 1, founder only, who is told. If build 2 slips past 4 January, the save text is fixed on its own first |
| T-TR3 | Health numbers stay out of all tests until their rule is settled |
| T-TR4 | At most two builds a week, one problem list |
| T-TR5 | Seima prepares setup, check-in and Home for native review first |

**Founder**

| | Question | We recommend | By |
|---|---|---|---|
| 1 | May we use real phones, starting with yours? This changes "simulator only" | Yes | Mon 28 Dec |
| 2 | Will you, or someone you pick, run the five sessions? A thank-you is optional | Yes | Mon 4 Jan |
| 3 | First beta phone-only, in one country, on 15 February? | Yes: Azerbaijan, in Azerbaijani and English | Mon 4 Jan |
| 4 | Family, lab photos and licensed questionnaires after launch, and no launch date until 12 March? (replaces A to D) | Yes | Mon 4 Jan |
| 5 | Should "Not sure" or "No" about a doctor's target stop costing points? | Yes, if the physician agrees | Fri 22 Jan |

## 5. New findings (not in the register yet)

No duplicates found. MF-08 is only in the test log; RF-09 covers another line on that screen.

| | Priority | Finding | Owner |
|---|---|---|---|
| RF-190 | P1 | Steps aren't read again when the app is reopened the same day | Sulaman |
| RF-191 | P1 | iPhone backup includes the database, not its key. After a restore, "Try again" may never end (found by reading, not tried). Architecture line 1560 is wrong | Sulaman, Hirao |
| RF-192 | P1 | The save step says "safe if you change or lose your phone", but saves nothing online (MF-08) | Sulaman, Halimat |
| RF-193 | P1 | Adding a blood pressure reading can lower the score | Dr. Fatima, Hirao |
| RF-194 | P1, before accounts | No email service, so testers can't get sign-in codes | Gunduz |
| RF-195 | P1, before AI reading | Our default AI model, `gemini-2.5-flash`, has a listed retirement date of 20 October 2026. **Checked twice** on [Google's page](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/learn/model-versions), which still lists it as available. Named replacements: `gemini-3.8-flash` or `gemini-3.5-flash-lite`. Whether they run in our EU regions isn't checked | Gunduz |
| RF-196 | P2, before accounts | No crash reports | Gunduz |

## 6. Where reports conflicted

- **Test server:** the agenda says none; an empty one exists (decision 75).
- **Fixes before build 1:** Hirao, not Sulaman: first see if the app runs at all.
- **Founder's answers:** Dr. Fatima's newer rule, not "invented only".
- **Blood pressure:** Malik ran the real code: 72 with "Yes", 63 with "Not sure" or "No".
- **Before the sessions:** Halimat, not Sulaman: test first, restyle after.
