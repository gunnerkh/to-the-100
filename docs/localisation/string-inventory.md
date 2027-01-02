# To-the-100: string inventory (English source pass)

| | |
|---|---|
| Version | 1.13 (1 Jan 2027, RF-224: new row 669a, the note in the exported file, with AZ and JA). 1.12 (31 Dec 2026, MOB-006: new rows 699a to 699h, a database that doesn't open, with AZ and JA; section 12 priority 22). 1.11 (27 Dec 2026, Seima, RF-226: new row 584a, `me.privacy.healthOff.answersDiffer`, with AZ and JA; section 12 priority 21). 1.10 (18 Dec 2026, Seima, RF-112: new row 532b, `focusIdea.smokeFree.tellSomeone` retired, not allowed (decision 62; Dr. Fatima, #405). The AZ `focusIdea.smokeFree.cravingPlan` in `az.ts` is now G56 "Çəkmək istəyəndə…" from batch 9 row 29). 1.9 (18 Dec 2026, Seima, RF-84: row 538 `pillar.smokeFree.why` now carries the AZ/JA of batch 13 row R1, in `az.ts` / `ja.ts` since 18 Dec; English signed by Dr. Fatima 14 Dec). 1.8 (13 Dec 2026, Halimat, RF-102: row 83 `onboarding.consent.noConsent` new English and new row 83a `onboarding.consent.notNow`, both signed by Dr. Fatima on 13 Dec (noConsent with changes); AZ and JA are Seima's next, then Dr. Fatima's check). 1.7 (4 Dec 2026, Seima, round 24: rows 675-683, the #148 Delete my account receipt states (sign-in needed, Keep my account, cap), English signed off by Dr. Fatima on 3 Dec; AZ and JA drafts from batch 6 section 9 now in `az.ts` and `ja.ts`, status "in files, awaiting Fatima's AZ/JA check"; section 12 priority 20). 1.6 (3 Dec 2026, Seima: rows 670-674, Need help saved country (decision 63), with AZ and JA; row 674 English changed to Halimat's final text; section 12 priority 19). 1.5 (1 Dec 2026, Seima, Round 18: rows 523a-523b (decision 54 Day 1), 600-607 (app lock, `common.ok`) and 610-619 (deleting the account, Sulaman's AZ and JA reviewed) added and in the app; row 592 now "from now on" with the in-app AZ and JA; rows 523 and 585 changed for decision 54 (F10, Dr. Fatima approved); section 12 priorities 15-17). 1.4 (1 Dec 2026, Seima: F8 AZ and JA checked against the app after #104. Row 532a `focusIdea.smokeFree.smokeFreeHome` added with AZ and JA; rows 382, 386, 452, 459 and 540 AZ or JA corrected; rows 531-532 English and drafts now carry the "Your answer:" prefix; rows 548, 564, 566-568, 570 and 571 brought in line with the keys and English in the app). 1.3 (1 Dec 2026, Halimat: row 523 and 582 English changed; rows 585 `scoreInfo.smokeFreeQuit` and 586-597 deleting health information added; AZ and JA for these are Seima's to draft. Then Dr. Fatima's ruling: rows 517, 538, 582, 590, 591 and 592 English changed, 586-597 approved for the phone-only beta, rows 583-584 moved back under 582). 1.2 (adds rows 576-584, the consent ruling keys now in the app, under section 9 "Me tab"; row 236 notes the focus plurals. 1.1 added section 7a: area detail and How your score works, F8, with AZ and JA drafts; rows 253, 255 changed, 262, 263 retired, 265, 266 split) |
| Owner | Seima (localisation). Key names checked with Sulaman; English fixes to agree with Halimat; health strings to Dr. Fatima |
| Last updated | 31 December 2026 |
| Source | Every quoted user-facing string in `docs/design/*.md` (README, onboarding, daily-check-in, home-and-pillars, weekly-review, other-screens, notifications, score-display-rules), plus the four new strings recommended in `docs/design/wireframes/README.md` |
| Status | All keys and fixes are **proposed**. Nothing here is native-approved. |
| Related | [Glossary](../process/glossary.md), [core-i18n key naming](../../packages/core-i18n/README.md#key-naming), [design foundations 4 and 6](../design/README.md), [PR checklist E and F](../process/pr-checklist.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the list Sulaman turns into `en.ts`, and the list the native reviewers and Dr. Fatima work through. It was drafted by an AI language reviewer. **A native speaker of each language must check every string in context before anything ships.** Section 12 lists the strings that need that most.

---

## 1. Summary of English copy problems

378 strings are listed: 370 quoted in the design specs and the wireframes README, and 8 marked **new** that the screens need but the specs don't quote. (Section 7a, added 30 Nov, lists the F8 area detail keys as rows 379-575, with AZ and JA drafts; this summary covers rows 1-378.) 111 of the quoted strings have a proposed English fix. The main problems:

1. **Tone rule breaks.** "AI read this. Please check." uses "please" (fix agreed in the team review, G48). "Four quick questions" and "Five quick questions about the last two weeks" spell out numbers. "Any days we missed?" uses "missed", which is on the tone scan list (glossary 15). Two strings have no full stop where the sentence around them does.
2. **Glossary clashes still in the source.** The group "Body" (now "Physical", G20), the mood faces "Good" and "Great" (now "Happy" and "Very happy", G31 and G32), "Sugar" for blood sugar (G59), "goal" for focus in the weekly review and one notification (G41), and "In my doctor's target range" where compliance 2.3 says "in the target range your doctor gave you" (G60).
3. **Idioms and wordplay that won't survive translation.** "Snap or say" (G47), "fits nicely into today", "winding down", "stick better", "worked out from", "stays yours", "pick out", "I slipped" (G55). Most have a plainer English version below. For the rest, the glossary already gives the AZ and JA wording.
4. **Sentences built from pieces, and names with grammar attached.** "Mum reached her step goal" (a name plus a gendered pronoun), "Leyla's family plan covers you" (possessive on a name), "Your focus: walk after lunch · 4 of 5 days" (an action dropped mid-sentence in lower case), "See you next [Sunday]" (weekday in a sentence; Azerbaijani needs a suffix on it), "+2 Activity · +1 Sleep" (a sign instead of words, with no form for a fall). Each one gets a whole-sentence key with ICU placeholders. Names are never inflected in Azerbaijani, and Japanese adds さん in the key.
5. **Unclear questions that translators will guess at.** "how many hours did you sit outside work?" (outdoors, or apart from work?), "Do you know your blood pressure from the last year?", "a real conversation", "What did you have today?", "Slept about 23:30 to 07:00?", "1-5 years · 5-15 years" (5 is in both ranges). Ambiguous English means three different questions in three languages, and these answers feed the score.
6. **One answer scale used for two questions.** "How rested do you feel?" reuses the mood faces. "Very low … Very happy" doesn't answer a rest question, so it needs its own five labels.
7. **Missing strings.** The specs imply strings they don't quote: a bundled notification for more than 2 cheers, the plural of "add 1 more area", greetings for morning and afternoon, the answer buttons for "in person or by phone", screen-reader labels for "✓" and "—", and the share-link text for invites. Those that are needed are listed here and marked **new**.
8. **Licensed questionnaires.** AUDIT-C and WHO-5 wording must come from validated translations, not from us (compliance 7). Their items are not in the specs and are not keyed here, apart from the intro line.

---

## 2. How to read this inventory

**Keys** follow `packages/core-i18n/README.md`: `area.screen.element` in lowerCamelCase, keys named by meaning, role suffixes (`title`, `body`, `button`, `label`, `hint`, `a11yLabel`, `error`, `empty`), shared words under `common`, notifications under `notifications`, and glossary terms under `term.<area>.<name>` (glossary 1.9). **For Sulaman:** the README lists `app, tabs, home, checkIn, weeklyReview, settings, notifications, common`. This inventory also uses `term`, `onboarding`, `scoreInfo`, `pillar`, `areasToAdd`, `progress`, `family`, `quitPlan`, `paywall` and `needHelp`. The Me tab content stays under `settings`, as in the README. Please confirm or rename before keys go into `en.ts`.

**English source** is the text as the spec has it today. **Fixed English** is what I propose instead; "—" means keep the source.

**Max** is the English length to design for, in characters, at default text. The layout must also take Azerbaijani at +40%. "wrap" means body text that may run to several lines and must never truncate.

**Placeholders** use ICU (`{count, plural, …}`, `{name}`, `{date}`). Dates, times, weekdays, durations, numbers and prices come from `Intl` formatted to the region, never from a string.

**Flags**

| Flag | Meaning |
|---|---|
| TONE | Breaks a tone rule in the English source (design README 4) |
| GL | Uses or changes a glossary term (ID given) |
| ID | Idiom, wordplay or phrasal verb that translates badly |
| HW | Health wording: Dr. Fatima checks it in all 3 languages (compliance 2.3) |
| N | Shown on the lock screen: must stay neutral |
| NAME | Contains a person's name: no suffix on the name in AZ; key adds さん in JA |
| PZ | Was built from pieces, or has a placeholder that changes the grammar |
| LEN | May not fit at 200% text, or AZ is likely over +40% |
| LOC | Content (foods, drinks, examples) differs per language |
| LIC | Licensed or platform-owned wording: use the official translation |
| LEGAL | Legal or consent text: needs legal review per market |
| NR | Needs native review first (see section 12) |
| new | Not quoted in the spec, but the screen needs it |

---

## 3. Shared terms and common words

These strings appear on many screens. One key each, so a term changes in one place (glossary 1.9).

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 1 | `app.name` | To-the-100 | Product name everywhere (already in `en.ts`) | — | Non-breaking hyphens U+2011 | — | GL G01, NR (JA screen-reader reading) |
| 2 | `tabs.home` | Home | Tab bar (already in `en.ts`) | 10 | — | — | GL G35 |
| 3 | `tabs.progress` | Progress | Tab bar (already in `en.ts`) | 10 | — | — | GL G36, NR |
| 4 | `tabs.family` | Family | Tab bar (already in `en.ts`) | 10 | — | — | GL G37 |
| 5 | `tabs.me` | Me | Tab bar (already in `en.ts`) | 10 | — | — | GL G38 |
| 6 | `term.score.name` | To-the-100 score | Score card label, How your score works | 20 | — | — | GL G02, NR |
| 7 | `term.pillar.activity` | Activity | Area rows, focus card, Progress | 22 | — | — | GL G09 |
| 8 | `term.pillar.fitness` | Fitness and strength | Area rows | 22 | — | — | GL G12 |
| 9 | `term.pillar.sleep` | Sleep | Area rows, Today row | 22 | — | — | GL G14 |
| 10 | `term.pillar.body` | Body | Area rows | 22 | — | — | GL G17, HW, NR |
| 11 | `term.pillar.food` | Food | Area rows | 22 | — | — | GL G10 |
| 12 | `term.pillar.smokeFree` | Smoke-free | Area rows | 22 | — | — | GL G11, NR |
| 13 | `term.pillar.alcohol` | Alcohol | Area rows (never in notifications) | 22 | — | — | GL G16, HW |
| 14 | `term.pillar.mood` | Mood | Area rows (never in notifications) | 22 | — | — | GL G18, HW |
| 15 | `term.pillar.familyFriends` | Family and friends | Area rows | 22 | — | — | GL G15 |
| 16 | `term.pillar.purpose` | Purpose | Area rows | 22 | — | — | GL G19, NR |
| 17 | `term.pillar.healthNumbers` | Health numbers | Area rows, Health numbers card | 22 | — | — | GL G13, HW, LEN (AZ +71%) |
| 18 | `term.group.physical` | Body | Group card heading on Home and How your score works | 20 | — | **Physical** | GL G20 (clash fixed), LEN, NR |
| 19 | `term.group.dailyHabits` | Daily habits | Group card heading | 20 | — | — | GL G21 |
| 20 | `term.group.mindPeople` | Mind and people | Group card heading | 20 | — | — | GL G22, NR |
| 21 | `term.group.healthNumbers` | Health numbers | Group card heading | 20 | — | — | GL G23 |
| 22 | `term.level.gettingStarted` | Getting started | Level label on area rows | 16 | — | — | GL G24, NR |
| 23 | `term.level.good` | Good | Level label | 16 | — | — | GL G25 |
| 24 | `term.level.great` | Great | Level label | 16 | — | — | GL G26 |
| 25 | `term.level.notAdded` | — | Visible dash on area rows | 1 | — | — | GL G27 |
| 26 | `term.level.notAddedA11yLabel` | Not added yet | Screen reader for "—"; visible in pillar detail | 20 | — | — | GL G27, LEN (AZ +54%) |
| 27 | `term.mood.veryLow` | Very low | Mood face 1 label | 12 | — | — | GL G28, HW, NR |
| 28 | `term.mood.low` | Low | Mood face 2 label | 12 | — | — | GL G29, HW, NR |
| 29 | `term.mood.okay` | Okay | Mood face 3 label | 12 | — | — | GL G30, NR |
| 30 | `term.mood.happy` | Good | Mood face 4 label (design README 5 and check-in Card B) | 12 | — | **Happy** | GL G31 (clash with level fixed), NR |
| 31 | `term.mood.veryHappy` | Great | Mood face 5 label | 12 | — | **Very happy** | GL G32 (clash with level fixed), NR |
| 32 | `term.mood.question` | How do you feel today? | Check-in Card B and onboarding screen 8 | 30 | — | — | GL G33, LEN (AZ +52%, 2 lines at 200% is fine) |
| 33 | `common.continue` | Continue | Step buttons | 16 | — | — | GL G75, NR (AZ register) |
| 34 | `common.skip` | Skip | Every question step | 12 | — | — | GL G75 |
| 35 | `common.done` | Done | Check-in sticky button, Today row | 12 | — | — | GL G75 |
| 36 | `common.notNow` | Not now | Secondary dismiss | 14 | — | — | GL G74 |
| 37 | `common.looksRight` | Looks right | Profile confirm, AI confirm sheet | 16 | — | — | GL G50 |
| 38 | `common.whyWeAsk` | Why we ask | Link on tobacco, alcohol, weight, mood and health-number screens | 16 | — | — | GL G77 |
| 39 | `common.yes` | Yes | Answer buttons | 8 | — | — | — |
| 40 | `common.no` | No | Answer buttons | 8 | — | — | — |
| 41 | `common.notSure` | Not sure | Answer option on baseline and health-number questions | 14 | — | — | — |
| 42 | `common.change` | Change | Sleep card, other edit buttons | 12 | — | — | — |
| 43 | `common.readMore` | Read more | Consent layered explanation | 14 | — | — | — |
| 44 | `common.offline` | Offline · will sync | Small note under the Home header and elsewhere | 24 | — | Offline · Will sync later | LEN |
| 45 | `common.saved` | Saved | Weight step when weight numbers are hidden | 10 | — | — | HW |
| 46 | `common.needHelp` | Need help? | Always-visible link and button (check-in, Mood detail, Me) | 18 | — | — | GL G44, HW, NR |
| 47 | `common.today` | Today | Quit date choice; Today card title (new) | 10 | — | — | — |
| 48 | `common.tomorrow` | Tomorrow | Quit date choice | 10 | — | — | — |
| 49 | `common.pickDate` | Pick a date | Quit date choice | 16 | — | Choose a date | — |
| 50 | `common.pickTime` | Pick a time | Check-in time choice | 16 | — | Choose a time | — |
| 51 | `common.other` | Other | Chip lists (mood, triggers) | 10 | — | — | — |
| 52 | `common.addReading` | Add a reading | Areas to add card, Health numbers detail | 20 | — | — | HW |
| 53 | `common.makeItMyFocus` | Make it my focus | First score reveal, pillar detail | 20 | — | — | GL G41 |
| 53a | `common.actionError` | That didn't go through. Check your internet connection, then try again. | Under "Make it my focus" and the picker's Save, when an idea can't be saved now (RF-267); Family actions. Was `family.actionError` | 90 | — | — | NR |

---

## 4. Onboarding

### Screen 1: Welcome and your why

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 54 | `onboarding.welcome.title` | Habits for a longer, healthier life | Screen title | 40 | — | — | GL G63, HW |
| 55 | `onboarding.welcome.body` | One score out of 100 for the habits research links to living well for longer, and one small step each week. | Body under the title | wrap | — | One score out of 100 for habits that research links to a longer, healthier life, and one small step each week. | HW, ID ("habits research links to" reads as a noun phrase "habits research"; translators will misparse it) |
| 56 | `onboarding.why.question` | What do you want to stay healthy for? | Multi-select question | 50 | — | — | NR (AZ and JA must restructure; ending on a preposition has no direct match) |
| 57 | `onboarding.why.grandchildren` | See my grandchildren grow up | Chip | 30 | — | — | LEN (AZ "Nəvələrimin böyüdüyünü görmək" about +10%, but chips wrap) |
| 58 | `onboarding.why.independent` | Stay independent | Chip | 30 | — | — | — |
| 59 | `onboarding.why.travel` | Travel | Chip | 30 | — | — | — |
| 60 | `onboarding.why.energy` | More energy | Chip (separate key from screen 2; the role differs) | 30 | — | — | — |
| 61 | `onboarding.why.family` | Be there for my family | Chip | 30 | — | — | ID (mild; "be there for" means "support", not a place) |
| 62 | `onboarding.why.other` | Something else | Chip; opens text or voice | 30 | — | — | — |
| 63 | `onboarding.welcome.signInLink` | I already have an account | Secondary text link | 30 | — | — | — |
| 64 | `home.why.travelNudge` | For your trips: a 20-minute walk today | Example personalised message built from the why answer | wrap | One whole key per why option and action; never `{reason}: {action}` | A 20-minute walk today, for your travels | PZ, LOC |

### Screen 2: Main focus

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 65 | `onboarding.mainFocus.title` | What would you most like to improve? | Screen title | 50 | — | — | — |
| 66 | `onboarding.mainFocus.energy` | More energy | Large answer button | 24 | — | — | — |
| 67 | `onboarding.mainFocus.sleep` | Better sleep | Answer button | 24 | — | — | — |
| 68 | `onboarding.mainFocus.stress` | Less stress | Answer button | 24 | — | — | HW (mild; not a mental-health claim) |
| 69 | `onboarding.mainFocus.fitness` | Fitness | Answer button | 24 | — | Fitness and strength | GL G12 (match the area name) |
| 70 | `onboarding.mainFocus.eating` | Eating well | Answer button | 24 | — | — | — |
| 71 | `onboarding.mainFocus.quitSmoking` | Quit smoking | Answer button | 24 | — | — | GL G53 |
| 72 | `onboarding.mainFocus.drinkLess` | Drink less | Answer button | 24 | — | Drink less alcohol | HW (JA "飲む量を減らす" is ambiguous without お酒) |
| 73 | `onboarding.mainFocus.notSure` | Not sure yet | Answer button | 24 | — | — | — |

### Screen 3: Your data, your choice

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 74 | `onboarding.consent.title` | Your health data stays yours | Screen title | 40 | — | Your health data belongs to you | ID ("stays yours") |
| 75 | `onboarding.consent.pointUse` | We use it only to build your score and suggestions. | Point with icon | wrap | — | — | — |
| 76 | `onboarding.consent.pointAds` | Never for ads. Never sold. | Point with icon | wrap | — | We never use it for ads, and we never sell it. | PZ (fragments with no subject; AZ and JA need a full sentence) |
| 77 | `onboarding.consent.pointDelete` | You can delete everything at any time. | Point with icon | wrap | — | — | — |
| 78 | `onboarding.consent.checkbox` | I agree that To-the-100 may process my health information to calculate my score | Consent checkbox; per-market wording (APPI, GDPR Art. 9) | wrap | Separate keys per market: `onboarding.consent.checkboxJp`, `…Eu`, `…Az` | I agree that To-the-100 may process my health information to calculate my score. | LEGAL, GL G01 (AZ: no suffix on the brand), NR |
| 79 | `onboarding.consent.connectAppleHealth` | Connect Apple Health | Primary (iOS) | 28 | — | — | LIC (JA uses Apple's name 「ヘルスケア」; iOS has no AZ UI, so keep "Apple Health") |
| 80 | `onboarding.consent.connectHealthConnect` | Connect Health Connect | Primary (Android) | 28 | — | Connect to Health Connect | LIC (Google's JA name 「ヘルスコネクト」), ID (repeated "Connect") |
| 81 | `onboarding.consent.installHealthConnect` | Install Health Connect to bring in your steps | State: Health Connect not installed | wrap | — | Install Health Connect to add your steps automatically | ID ("bring in"), LIC |
| 82 | `onboarding.consent.permissionDenied` | No problem. You can add things by hand, and connect later in Me. | State: permission denied | wrap | "Me" must match `tabs.me` in each language | No problem. You can add things yourself and connect later in Me. | ID ("by hand"), GL G38 |
| 83 | `onboarding.consent.noConsent` | You can turn this on later in Me | State: no consent | wrap | As above | **Signed by Dr. Fatima with changes (13 Dec 2026, RF-102):** No problem. We won't read your health app or calculate a score. Check-ins you add stay on this phone only. You can change this any time in Me. (Replaces "You can turn this on later in Me.", which is in the app today.) Checked against `onboarding.firstScore.noConsentBody`: no change there ([onboarding, RF-102](../design/onboarding.md#team-decisions)) | TONE (missing full stop), GL G38, HW, LEGAL |
| 83a | `onboarding.consent.notNow` | — (**new**; the button uses `common.notNow` "Not now" today) | Screen 3 secondary button, main state only: declines the health-data consent even with the box ticked (T4). Since 23 Dec 2026 also the health agreement screen (`HealthConsentView`), where it stores a "no" (Dr. Fatima agreed, all three languages). `common.notNow` (row 36) stays everywhere else | 28 | — | **Signed by Dr. Fatima as proposed (13 Dec 2026, RF-102):** "Continue without agreeing" (a button label, no full stop). Not "I don't agree yet" ("yet" assumes later agreement; Dr. Fatima, 12 Dec, EDPB 03/2022) | new, HW, LEGAL, LEN (2 lines at 200% on a 375 pt phone, up to 3 on 360 dp; AZ at most 40 characters; JA breaks only between phrases) |
| 84 | `onboarding.consent.tickBoxError` | Tick the box to connect Health. | Wireframes rec. 9: tap Connect without consent | wrap | — | — | new (from wireframes) |

### Screen 4: Confirm your profile

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 85 | `onboarding.profile.title` | Confirm your profile | Screen title (taken from the spec heading; the spec gives no title) | 40 | — | Check your details | new |
| 86 | `onboarding.profile.sexFemale` | Female | Sex option | 20 | — | — | — |
| 87 | `onboarding.profile.sexMale` | Male | Sex option | 20 | — | — | — |
| 88 | `onboarding.profile.sexNotSay` | Prefer not to say | Sex option | 20 | — | — | LEN |
| 89 | `onboarding.profile.sexNotSayHint` | We'll use averages for targets | Helper under "Prefer not to say" | wrap | — | We'll use averages to set your targets. | TONE (missing full stop) |
| 90 | `onboarding.profile.hideWeight` | Hide weight numbers from me | Toggle (default off) | 36 | — | Hide my weight numbers | HW (eating-disorder sensitivity, compliance 6.3) |
| 91 | `onboarding.profile.note` | We use these to set fair targets for your age. | Short note | wrap | — | — | — |

### Screen 5: Tobacco

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 92 | `onboarding.tobacco.title` | Do you use tobacco or nicotine? | Screen title | 50 | — | — | HW |
| 93 | `onboarding.tobacco.never` | Never | Answer | 16 | — | — | — |
| 94 | `onboarding.tobacco.usedTo` | I used to | Answer | 16 | — | — | — |
| 95 | `onboarding.tobacco.whenStopped` | When did you stop? | Follow-up | 40 | — | — | — |
| 96 | `onboarding.tobacco.stoppedUnder1` | Less than 1 year | Answer | 24 | `{count, plural, …}` per language | Less than 1 year ago | — |
| 97 | `onboarding.tobacco.stopped1to5` | 1-5 years | Answer | 24 | Range; JA 「1〜5年前」 | 1 to 5 years ago | PZ (5 is in two ranges; scoring spec to confirm the boundary) |
| 98 | `onboarding.tobacco.stopped5to15` | 5-15 years | Answer | 24 | Range | 5 to 15 years ago | PZ (boundary as above) |
| 99 | `onboarding.tobacco.stoppedOver15` | More than 15 years | Answer | 24 | — | More than 15 years ago | — |
| 100 | `onboarding.tobacco.whichOnes` | Which ones? | Multi-select follow-up | 30 | — | What do you use? | — |
| 101 | `onboarding.tobacco.cigarettes` | Cigarettes | Chip | 20 | — | — | — |
| 102 | `onboarding.tobacco.vape` | Vape | Chip | 20 | — | — | LOC |
| 103 | `onboarding.tobacco.hookah` | Hookah | Chip | 20 | — | — | LOC (AZ "qəlyan", common) |
| 104 | `onboarding.tobacco.heated` | Heated tobacco | Chip | 20 | — | — | LOC (JA 加熱式たばこ, very common) |
| 105 | `onboarding.tobacco.cigarsPipe` | Cigars or pipe | Chip | 20 | — | — | — |
| 106 | `onboarding.tobacco.howMany` | Roughly how many a day? | Stepper question | 40 | JA needs a counter per product (本 for cigarettes; vapes and hookah have none): one key per product | About how many a day? | PZ, NR |
| 107 | `onboarding.tobacco.quitOffer` | Want to try a quit plan later? We can help. | Gentle offer | wrap | — | — | GL G53 |
| 108 | `onboarding.tobacco.quitOfferYes` | Yes, later | Offer button | 16 | — | — | — |
| 109 | `onboarding.tobacco.quitOfferNo` | No | Offer button | 16 | — | No, thanks | — |
| 110 | `onboarding.tobacco.smokeAtHome` | Does anyone smoke inside your home? | Extra question for everyone | wrap | — | — | — |

### Screen 6: Alcohol

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 111 | `onboarding.alcohol.title` | Do you drink alcohol? | Screen title | 40 | — | — | HW |
| 112 | `onboarding.alcohol.noOrRarely` | No or rarely | Answer | 20 | — | — | — |
| — | `onboarding.alcohol.auditC.*` | (3 AUDIT-C items, not quoted) | One at a time, with drink pictures | wrap | — | Use the validated translation, word for word | LIC, HW (not counted) |

### Screen 7: Quick baseline

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 113 | `onboarding.baseline.title` | 2 quick questions | Screen title | 30 | — | 2 quick questions | TONE (numerals rule). **Changed 2 Jan 2027:** two questions were removed |
| 114 | ~~`onboarding.baseline.vegDays`~~ | ~~On how many days a week do you eat vegetables?~~ **Removed 2 Jan 2027:** nothing in the app used the answer (decision 107, RF-307) | Question 1 | wrap | Options 0-2 · 3-5 · 6-7 are ranges, formatted per language | — | — |
| 115 | `onboarding.baseline.closePeople` | How many people could you count on if you had a problem? | Question 1 (also quarterly review, `weeklyReview.quarterly.closePeople`, same text) | wrap | Options 0 · 1-2 · 3-5 · 6+ | — | HW (signed, Dr. Fatima F4; RF-12), NR. AZ and JA avoid the Need help label (G44) and "crisis" |
| 116 | `onboarding.baseline.strengthDays` | How many days a week do you do strength exercise? | Question 2 | wrap | Options 0 · 1 · 2+ | On how many days a week do you do strength exercise? | — |
| 117 | ~~`onboarding.baseline.bloodPressure`~~ | ~~Do you know your blood pressure from the last year?~~ **Removed 2 Jan 2027:** nothing in the app used the answer (decision 107, RF-307) | Question 4 | wrap | — | Do you know your blood pressure reading from the last 12 months? | HW, PZ (unclear what is asked) |
| 118 | ~~`onboarding.baseline.roughly`~~ | ~~Roughly~~ **Removed 2 Jan 2027:** nothing in the app used the answer (decision 107, RF-307) | Answer to question 4 | 14 | — | — | — |

### Screen 8: First check-in and first score

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 119 | `onboarding.firstScore.label` | Your starting score | Score label on the reveal (score display rules row 1) | 24 | — | — | GL (propose new term G78) |
| 120 | `onboarding.firstScore.outOf100` | out of 100 | Beside the number | 14 | — | — | — |
| 121 | `onboarding.firstScore.areasLine` | Your starting score · 7 of 11 areas measured | Line under the card, 6+ areas | 50 | `{count}`. AZ "11 sahədən 8-i" puts a suffix on the number, and the suffix depends on the number; prefer a form without one ("{count}/11 sahə"), or the native reviewer decides | — | PZ, GL G04, NR |
| 122 | `onboarding.firstScore.expectation` | This is where you start. Over the next 7 days we'll build your baseline. | Sentence under the card | wrap | `{days}` | — | GL G07 (AZ and JA avoid "baseline") |
| 123 | `onboarding.firstScore.a11yLabel` | Your starting score, 64 out of 100. 7 of 11 areas measured. | Screen reader | — | `{score}`, `{count}` | — | PZ |
| 124 | `onboarding.firstScore.buildingLine` | Building your score · 5 of 11 areas measured | Reveal, fewer than 6 areas | 50 | `{count}` | — | GL G06 |
| 125 | `onboarding.firstScore.buildingHint` | Add 1 more area to see your number. Areas you haven't added don't lower your score. | Reveal, fewer than 6 areas | wrap | `{count, plural, one {Add # more area…} other {Add # more areas…}}` | — | PZ, GL G43 |
| 126 | `onboarding.firstScore.buildingA11yLabel` | Score not shown yet. 5 of 11 areas measured. Add 1 more area to see your score. | Screen reader | — | `{count}`, `{missing, plural, …}` | — | PZ |
| 127 | `onboarding.firstScore.knownTitle` | What we know so far | Heading | 30 | — | — | — |
| 128 | `onboarding.firstScore.knownLevel` | Smoke-free: Great · Sleep: Good | Lines of area plus level | 40 | One key `{area}: {level}`; both values come from `term.*` keys | — | PZ |
| 129 | `onboarding.firstScore.knownFromSteps` | Activity: from your steps | Line for an area measured from the phone | 40 | `{area}` | Activity: based on your steps | PZ |
| 130 | `onboarding.firstScore.firstStepTitle` | Your first step this week | Heading over one action | 30 | — | — | GL G42 |
| 131 | `onboarding.firstScore.chooseLater` | Choose later | Text link next to "Make it my focus" (wireframes rec. 8) | 16 | — | — | new (from wireframes) |

### Screen 9: Your rhythm and save your score

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 132 | `onboarding.rhythm.checkInTime` | When should we check in? | Question | 40 | — | When would you like your daily check-in? | GL G39 (verb "check in" vs the noun term), ID |
| 133 | `onboarding.rhythm.morning` | Morning (8:00) | Option | 20 | `{time}` from `Intl` | — | PZ |
| 134 | `onboarding.rhythm.evening` | Evening (20:00) | Option | 20 | `{time}` from `Intl` | — | PZ |
| 135 | `onboarding.rhythm.reviewDay` | Weekly review day | Question; weekday options come from `Intl`, not strings | 30 | — | Which day for your weekly review? | GL G40 |
| 136 | `onboarding.rhythm.lockApp` | Lock the app? | Toggle | 30 | Method names (Face ID, fingerprint, PIN) come from the platform | Lock the app with Face ID, fingerprint or PIN? | LIC |
| 137 | `onboarding.rhythm.notificationsPrimer` | One gentle reminder a day at most. Neutral text, nothing personal on your lock screen. | Above the system permission (also in notifications spec) | wrap | — | At most 1 gentle reminder a day. The text stays neutral, with nothing personal on your lock screen. | PZ (second sentence has no verb), TONE (numerals) |
| 138 | `onboarding.save.title` | Save your score | Title (screen 9b) | 30 | — | — | — |
| 139 | `onboarding.save.apple` | Continue with Apple | Sign-in button | — | — | — | LIC (Apple supplies the localised button) |
| 140 | `onboarding.save.google` | Continue with Google | Sign-in button | — | — | — | LIC (Google branding guidelines) |
| 141 | `onboarding.save.email` | Use email | Sign-in button | 24 | — | Continue with email | — (matches the other two) |
| 142 | `onboarding.save.storageNote` | Your data is stored in the EU and encrypted. | Small text | wrap | — | — | LEGAL |

---

## 5. Daily check-in

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 143 | `checkIn.sleep.title` | Last night | Card A heading | 24 | — | — | — |
| 144 | `checkIn.sleep.confirm` | Slept about 23:30 to 07:00? | Card A, pre-filled | 40 | `{start}`, `{end}` from `Intl` | Did you sleep from about 23:30 to 07:00? | PZ (no subject; AZ and JA need one) |
| 145 | `checkIn.sleep.fellAsleep` | fell asleep | Time picker label | 20 | — | Fell asleep | TONE (sentence case) |
| 146 | `checkIn.sleep.wokeUp` | woke up | Time picker label | 20 | — | Woke up | TONE (sentence case) |
| 147 | `checkIn.sleep.rested` | How rested do you feel? | Optional row with 5 faces | 40 | — | — | NR |
| 148 | `checkIn.sleep.restedScale` | (uses the mood faces) | 5 labels for the rested faces | 12 each | 5 keys `checkIn.sleep.rested1`…`rested5` | **Very tired · Tired · Okay · Rested · Very rested** | new, GL (propose G80); the mood labels don't answer this question |
| 149 | `checkIn.mood.affectingQuestion` | What's affecting it? | Optional chips after a face | 30 | — | What's affecting your mood? | PZ ("it" has no clear referent for translators) |
| 150 | `checkIn.mood.work` | Work | Chip | 14 | — | — | — |
| 151 | `checkIn.mood.sleep` | Sleep | Chip (separate key from the area name) | 14 | — | — | — |
| 152 | `checkIn.mood.family` | Family | Chip | 14 | — | — | — |
| 153 | `checkIn.mood.health` | Health | Chip | 14 | — | — | HW |
| 154 | `checkIn.mood.money` | Money | Chip | 14 | — | — | — |
| 155 | `checkIn.drinks.title` | Drinks today | Card C heading | 24 | — | Drinks today (alcohol) | HW, GL G16 (JA 「今日のお酒」 is clear; AZ "içki" alone is clear; EN "Drinks" could mean tea) |
| 156 | `checkIn.drinks.none` | None | Answer | 10 | — | — | — |
| 157 | `checkIn.drinks.threeOrMore` | 3 or more | Answer; opens a stepper | 12 | `{count}` | — | — |
| 158 | `checkIn.drinks.helper` | 1 drink = a small beer, a glass of wine or one shot | Helper with local picture | wrap | — | 1 drink = a small beer, a small glass of wine or a single shot of spirits | LOC, HW (sizes must equal 10 g, G52), NR, ID ("shot") |
| 159 | `checkIn.drinks.voiceA11yLabel` | (microphone icon) | Screen reader for the mic | — | — | Say your drinks | new |
| 160 | `checkIn.food.question` | What did you have today? | Card D question 1 | 30 | — | What did you eat today? | PZ ("have" is vague in AZ and JA) |
| 161 | `checkIn.food.vegetables` | Vegetables | Chip | 18 | — | — | LOC |
| 162 | `checkIn.food.fruit` | Fruit | Chip | 18 | — | — | LOC |
| 163 | `checkIn.food.wholeGrains` | Whole grains | Chip | 18 | — | — | LOC |
| 164 | `checkIn.food.beansSoy` | Beans or soy | Chip | 18 | — | — | LOC (JA natto, tofu, miso) |
| 165 | `checkIn.food.nutsSeeds` | Nuts or seeds | Chip | 18 | — | — | LOC |
| 166 | `checkIn.food.fish` | Fish | Chip | 18 | — | — | LOC |
| 167 | `checkIn.food.healthyOils` | Healthy oils | Chip | 18 | — | Olive or other plant oils | HW ("healthy" is a claim; translators will guess what counts) |
| 168 | `checkIn.food.noneOfThese` | None of these | Chip | 18 | — | — | — |
| 169 | `checkIn.food.limitQuestion` | Any of these today? | Card D question 2 | 30 | — | — | GL G51 |
| 170 | `checkIn.food.processedMeat` | Processed meat | Limit chip | 20 | — | — | LOC (AZ kolbasa) |
| 171 | `checkIn.food.sugaryDrinks` | Sugary drinks | Limit chip | 20 | — | — | LOC (AZ sweet tea, JA 缶コーヒー) |
| 172 | `checkIn.food.friedFast` | Fried or fast food | Limit chip | 20 | — | — | LOC |
| 173 | `checkIn.food.sweets` | Sweets | Limit chip | 20 | — | — | LOC |
| 174 | `checkIn.food.verySalty` | Very salty food | Limit chip | 20 | — | — | LOC (turşu, 漬物, miso) |
| 175 | `checkIn.food.fromPhotos` | From your meal photos | Note on pre-selected chips | 30 | — | From the meals you logged | PZ (voice logs too, not only photos) |
| 176 | `checkIn.food.snapOrSay` | Snap or say a meal | Button in the card (also Home) | 24 | — | — | GL G47, ID, LEN, NR |
| 177 | `checkIn.smokeFree.question` | Smoke-free today? | Card E (quit mode only) | 30 | — | — | GL G54 |
| 178 | `checkIn.smokeFree.slipped` | I slipped | Answer | 16 | — | — | GL G55, ID, NR |
| 179 | `checkIn.smokeFree.slippedReply` | That's okay. Every smoke-free day still counts. | Reply after "I slipped" (also quit mode) | wrap | — | — | GL G55, HW |
| 180 | `checkIn.done.toast` | Check-in done. See you tomorrow. | Toast after Done | 40 | — | — | GL G39, N (no sensitive words) |
| 181 | `checkIn.extras.question` | Anything extra today? | Compact row above Done | 30 | — | — | GL G45 |
| 182 | `checkIn.extras.water` | Water goal | Extras chip | 18 | — | — | LOC |
| 183 | `checkIn.extras.sunscreen` | Sunscreen | Extras chip | 18 | — | — | — |
| 184 | `checkIn.extras.outdoors` | Time outdoors | Extras chip | 18 | — | — | — |
| 185 | `checkIn.extras.sauna` | Sauna | Extras chip | 18 | — | — | LOC (AZ hamam, JA 銭湯・温泉) |
| 186 | `checkIn.extras.mindful` | Mindful minutes | Extras chip | 18 | — | — | LIC (match Apple's localised term), ID |
| 187 | `checkIn.extras.hobby` | Hobby | Extras chip | 18 | — | Time for a hobby | — |
| 187a | `checkIn.extras.adventures` | A small adventure | Extras chip, last, and the name under its badge (decision 109, 2 Jan 2027). AZ and JA drafts: [check-in strings](check-in-strings.md) row 79a | 18 | — | — | GL G45, ID, NR |

### Snap or say

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 188 | `checkIn.snap.takePhoto` | Take a photo | Large button | 20 | — | — | GL G47 |
| 189 | `checkIn.snap.sayIt` | Say it | Large button | 20 | — | Say it out loud | GL G47, ID (needs an object in AZ and JA) |
| 190 | `checkIn.snap.intro` | We'll pick out the foods. You check them. | Line under the buttons | wrap | — | We'll find the foods. Then you check them. | ID ("pick out") |
| 191 | `checkIn.snap.gallery` | Choose from gallery | Camera alternative | 24 | — | Choose a photo | LIC ("gallery" is Android-only wording) |
| 192 | `checkIn.snap.reading` | Reading your meal… | Up to 5 s | 30 | — | — | — |
| 193 | `checkIn.snap.limitChipsLabel` | Limit | Label for limit chips on the confirm sheet | 14 | — | Foods to limit | GL G51 |
| 194 | `checkIn.snap.changeFoods` | Change foods | Secondary on confirm sheet | 20 | — | — | — |
| 195 | `checkIn.snap.photoDeleted` | Photo deleted after reading. | Small text | wrap | — | The photo is deleted once it's read. | — |
| 196 | `checkIn.voice.prompt` | Tell us what you ate, drank or did | Voice screen | wrap | — | Tell us what you ate, drank or did today | — |
| 197 | `checkIn.voice.example1` | Lentil soup, bread and a salad | Example | 40 | — | — | LOC (AZ mərci şorbası, JA 味噌汁とご飯) |
| 198 | `checkIn.voice.example2` | Two beers with friends | Example | 40 | — | 2 beers with friends | TONE (numerals), LOC, HW |
| 199 | `checkIn.voice.example3` | Walked for 40 minutes | Example | 40 | — | — | — |
| 200 | `checkIn.confirm.foodGroups` | Food groups | Confirm sheet group heading | 20 | — | — | — |
| 201 | `checkIn.confirm.drinks` | Drinks | Confirm sheet group heading | 20 | — | — | HW |
| 202 | `checkIn.confirm.activity` | Activity | Confirm sheet group heading | 20 | — | — | GL G09 |
| 203 | `checkIn.confirm.timeWithPeople` | Time with people | Confirm sheet group heading | 20 | — | — | — |
| 204 | `checkIn.confirm.aiLabel` | AI read this. Please check. | Label on every AI confirm sheet | wrap | — | **AI read this. Check it looks right.** | TONE ("please"), GL G48, LEN (AZ about +70%; wrap, never truncate) |
| 205 | `checkIn.snap.limitReached` | You've used today's 3 AI logs. Choose the foods instead, or get unlimited logs with Plus. | Sheet after the 3rd AI log on Free | wrap | `{count}` | — | GL G49, G70 (AZ: "Plus tarifi") |
| 206 | `checkIn.snap.chooseFoods` | Choose foods | Primary on limit sheet | 20 | — | Choose the foods | — |
| 207 | `checkIn.snap.seePlus` | See Plus | Secondary on limit sheet | 16 | — | — | GL G70 |
| 208 | `checkIn.snap.photoError` | Couldn't read this photo. Try again in better light, or choose the foods instead. | Error | wrap | — | — | — (design README has a shorter variant; use this one only) |
| 209 | `checkIn.voice.error` | Didn't catch that. Try again or type it. | Error | wrap | — | We didn't hear that clearly. Try again or type it. | ID ("catch") |
| 210 | `checkIn.snap.offline` | Needs internet. You can still choose the foods. | Offline state | wrap | — | This needs the internet. You can still choose the foods. | — |

**Rows 196-199 are out of date (31 Dec 2026, Seima).** The app uses `snap.voice.prompt`, `snap.voice.fieldLabel` and `snap.voice.examples`, without activity, other people or alcohol: current texts in [batch 33](native-review-batch-33.md) rows 3 to 5.

### Activities and time with people (step 3c, decision 110; not in the app yet)

English signed by Dr. Fatima, 2 Jan 2027, for team builds only. All AZ and JA are drafts (Seima, 2 Jan 2027): Dr. Fatima's meaning check is done for team builds (2 Jan 2027), and they need native review (batch 52). **The texts, with back-translations, are only in the tables linked here**, so that they can't drift apart. When 700-708 are in the app, 706-708 replace batch 33 rows 3 to 5, and `snap.leftOut` (batch 33) and `snap.item.minutesUnknown` are retired.

| # | Key | English source | Texts | Plural / placeholders | Flags |
|---|---|---|---|---|---|
| 700 | `snap.addActivityOrPeople` | Add an activity or time with people | [Snap 4.8](../design/snap-confirm.md#48-activities-and-time-with-people-step-3c) row 1. Approved by the founder (decision 111) | — | LEN, NR |
| 701 | `snap.notScored` | You'll find this under {area}. Logging it doesn't change your score. | Row 2 | `{area}`; AZ no suffix on it | HW, PZ, LEN, NR |
| 702 | `snap.strengthCanCount` | You'll find this under {area}. Of the activities you log, only strength exercise can change your score. | Row 3, with pull request 4 | `{area}`; AZ no suffix on it | HW, PZ, LEN, NR |
| 703 | `snap.activityKind.otherItem` | Other activity | Row 4 | — | NR |
| 704 | `snap.edit.minutesOptional` | You can leave this empty. | Row 5 | — | NR |
| 705 | `snap.add.needsChoice` | Choose one first. | Row 6 | — | NR |
| 706 | `snap.voice.prompt` (changed) | Tell us what you ate, drank or did | Row 7 | — | NR |
| 707 | `snap.voice.examples` (changed) | For example: “Lentil soup, bread and a salad” · “I walked for 30 minutes” | Row 8. No people in any language | — | LOC, LEN, NR |
| 708 | `snap.voice.fieldLabel` (changed) | What you ate, drank or did | Row 9 | — | NR |
| 709 | `logs.title` | What you logged | [Area detail 7.1](../design/pillar-detail.md#71-what-you-logged-step-3c) row 10 | — | NR |
| 710 | `logs.notScored` | Logging this doesn't change your score. | Row 11 | — | HW, NR |
| 711 | `logs.strengthCanCount` | Of the activities you log, only strength exercise can change your score. | Row 12, with pull request 4 | — | HW, LEN, NR |
| 712 | `logs.showOlder` | Show older | Row 13 | — | NR |
| 713 | `logs.deleteTitle` | Delete this log? | Row 14 | — | NR |
| 714 | `logs.deleteBody` | It will be deleted from all your phones. Your score doesn't change. | Row 15 | — | HW, LEN, NR |
| 715 | `logs.deleted` | Log deleted. | Row 16 | — | NR |
| 716 | `weeklyReview.q.peopleLogged` | You logged time with people on {days, plural, one {# day} other {# days}}. | [Weekly review 5.2.1](../design/weekly-review.md#521-the-logged-line-step-3c) row 17 | `{days}`: AZ `one` and `other`, JA `other` | HW, PZ, NR |

---

## 6. Home

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 211 | `home.greeting.evening` | Good evening, Leyla | Header | 30 | `{name}`; also `home.greeting.morning`, `home.greeting.afternoon` (new) | — | NAME, LEN (long names wrap) |
| 212 | `home.greeting.welcomeBack` | Welcome back, Leyla | Header after 3+ days away | 30 | `{name}` | — | GL G76, NAME |
| 213 | `home.score.howItWorks` | How it works | Link on the score card | 16 | — | — | GL G46 |
| 214 | `term.trend.higher` | 3 higher than last week | Score trend (Home, weekly review step 1) | 34 | `{count}`; AZ adds "bal", JA 点 | — | GL G08, PZ |
| 215 | `term.trend.same` | Same as last week | Score trend | 34 | — | — | GL G08 |
| 216 | `term.trend.lower` | 2 lower than last week · See why | Score trend | 40 | `{count}`; "See why" is its own link key | — | GL G08, PZ (one sentence key, link styled inside) |
| 217 | `home.score.seeWhy` | See why | Link inside the trend line | 12 | — | — | — |
| 218 | `home.score.baseline` | Building your baseline · day 3 of 7 | Status line, days 1-7 | 40 | `{day}`, `{total}` | — | GL G07, LEN (2 lines at default, wireframes H5) |
| 219 | `home.score.ringSegments` | X of 11 | Inside the segmented ring | 8 | `{count}` | — | GL G04 |
| 220 | `home.score.building` | Building your score · add 2 more areas | Status line, fewer than 6 areas | 40 | `{count, plural, one {add # more area} other {add # more areas}}` | Building your score · Add 2 more areas | GL G06, PZ (spec asks for singular and plural forms) |
| 221 | `home.score.waitingComparison` | First comparison after your review on Sunday | Score display row 4b | 50 | `{weekday}`: use ICU `select` per weekday so AZ can inflect ("bazar günü") | — | PZ, NR (AZ weekday suffix) |
| 222 | `home.score.scoringUpdated` | Scoring updated · See what changed | Score display row 6 | 40 | — | — | GL (propose G79) |
| 223 | `home.score.areasLine` | 8 of 11 areas · How it works | Score card third line (one string so it wraps as a unit) | 34 | `{count}` | — | PZ, LEN (360 dp phones) |
| 224 | `home.score.a11yLabel` | To-the-100 score 68 out of 100, 3 higher than last week | Screen reader (and variants for each status line in score display rules) | — | `{score}`, plus the status line text | — | GL G02, PZ |
| 225 | `home.score.notShownA11yLabel` | To-the-100 score not shown yet. 5 of 11 areas measured. Add 1 more area to see your score. | Screen reader, row 2 | — | `{count}`, `{missing, plural, …}` | — | PZ |
| 226 | `home.review.card` | Your weekly review is ready · about 1 minute | Review card | 50 | `{minutes, plural, …}` | — | GL G40, LEN (about 160 dp at 200% on Android) |
| 227 | `home.today.checkInRow` | Check-in | Today row label | 16 | — | — | GL G39 |
| 228 | `home.today.questionsLeft` | 3 questions | Today row value | 16 | `{count, plural, one {# question left} other {# questions left}}`; covers "1 question left" (wireframes rec. 4) | 3 questions left | PZ |
| 229 | `home.today.sleepRow` | Sleep | Today row label; value "7 h 10 min" from `Intl` duration | 16 | `{duration}` | — | GL G14, 200% review, 20 Dec (Sulaman, Seima): the value key `home.sleepValue` has AZ no-break spaces in "{hours} saat" and "{minutes} dəq". Layout only. 200% review, 20 Dec, follow-up (Sulaman, Seima): EN no-break spaces in "{hours} h" and "{minutes} min"; the space between them stays plain. Layout only. |
| 230 | `home.today.sleepConfirm` | Confirm in check-in | Sleep value when no data | 24 | — | — | — |
| 231 | `home.today.stepsRow` | Steps | Today row; value "6,240 / 8,000" from `Intl` | 16 | `{steps}`, `{goal}` | — | — |
| 232 | `home.today.startCheckIn` | Start check-in | Primary button | 24 | — | — | GL G39, LEN (AZ +64%), NR |
| 233 | `home.today.finishCheckIn` | Finish check-in | Primary on day 1 (wireframes rec. 4) | 24 | — | — | new, LEN |
| 234 | `home.today.allDone` | All done for today. See you tomorrow. | Replaces the button when done | wrap | — | — | — |
| 235 | `home.focus.title` | This week's focus · Activity | Focus card heading | 40 | `{area}` from `term.pillar.*` | — | GL G41, PZ |
| 236 | `home.focus.progress` | 3 of 5 days | Under the progress bar | 16 | `{done}`, `{target, plural, …}` | — | PZ. **In the app (1 Dec 2026)** as `home.focus.days` and `home.focus.reached`, with `target` as an ICU plural in EN, AZ and JA: EN "1 of 1 day"; AZ "Gün: 1/1" / "Günlər: 3/5"; JA 「5日中3日」 (`other` only). `home.focus.startsToday` still has a plain `{target}` ("1 of 1 days · starts today"); same fix needed, not yet made |
| 237 | `home.focus.change` | Change focus | Focus detail | 20 | — | — | GL G41 |
| 238 | `home.areas.title` | Your areas | Heading below the fold | 20 | — | — | GL G04 |
| 239 | `home.areas.quitPlanLink` | Quit plan → | On the Smoke-free row (current smokers) | 16 | Arrow is an icon, not text (mirrors for RTL later) | Quit plan | GL G53 |
| 240 | `home.areas.quitPlanDay` | Quit plan · day 12 | Smoke-free row in quit mode | 24 | `{day}` | — | GL G53, PZ (JA 「禁煙プラン・12日目」) |
| 241 | `home.healthNumbers.row` | Blood pressure ✓ · Sugar — · Cholesterol — | Health numbers card | 50 | Build from 3 label keys plus status icons; screen reader reads "added" and "not added yet" | Blood pressure ✓ · Blood sugar — · Cholesterol — | GL G59, HW, LEN (wraps in AZ) |
| 242 | `home.areasToAdd.title` | Areas to add · 3 left | Card heading | 30 | `{count}` | — | GL G43 |
| 243 | `home.areasToAdd.bpSuggestion` | Blood pressure · A pharmacy reading takes 2 minutes | Suggestion (one key per item) | wrap | — | Blood pressure · A reading at a pharmacy takes about 2 minutes | LOC (pharmacy machines are common in Japan, less so in Azerbaijan; AZ may say "evdə və ya aptekdə"), HW |
| 244 | `home.areasToAdd.reassure` | Areas you haven't added don't lower your score. | Card line | wrap | — | — | GL G43 |
| 245 | `home.family.update` | Mum reached her step goal | Family card update | 40 | `{name}` | {name} reached their step goal | NAME, PZ (gendered pronoun; AZ and JA have none, EN must not guess) |
| 246 | `home.family.cheer` | Cheer | Button | 14 | — | — | GL G66, NR |
| 247 | `home.family.noBuddy` | Health habits stick better with someone you know. | No-buddy state (also Family tab) | wrap | — | Habits are easier to keep with someone you know. | ID ("stick"), HW (mild claim) |
| 248 | `home.family.invite` | Invite a buddy | Button (from day 3) | 24 | — | — | GL G65, LEN (AZ +100%, must wrap) |
| 249 | `home.extras.title` | Extras in the last 7 days | Card heading. Was "Extras this week" until 2 Jan 2027 (decision 108) | wrap | — | — | GL G45 |
| 250 | `home.today.noStepData` | No step data · Check settings | Steps row after 4+ days | 34 | — | — | — |
| 251 | `home.notifications.turnOn` | Turn on reminders | Shown once after week 1 if declined | 24 | — | — | — |

---

## 7. How your score works, pillar detail, Areas to add, Progress

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 252 | `scoreInfo.title` | How your score works | Screen title | 30 | — | — | GL G46 |
| 253 | `scoreInfo.intro` | **Changed (F8, 30 Nov):** Your To-the-100 score adds up 11 habit areas linked to a longer, healthier life. Each area's points are based on published research. | How your score works, section 2, under "What the score is" | wrap | — | — (Halimat took the fix and added "To-the-100") | HW (compliance 2.3 allowed form "Based on published research"), GL G02, G63. AZ and JA: section 7a, row 253 |
| 254 | `scoreInfo.groupPoints` | Body 39 · Daily habits 34 · Mind and people 17 · Health numbers 10 | Group rows with max points | 30 per row | One key `{group} · {points} points` | Physical · 39 points | GL G20, G03, PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): EN no-break space in "{points} points". Layout only. |
| 255 | `scoreInfo.measured` | **Changed (F8, 30 Nov):** Areas you haven't added don't lower your score. It's based only on the areas you've added. | How your score works, section 6, under "Areas you haven't added" | wrap | **None.** `{count}` removed; the count moved to `scoreInfo.measuredCount` (section 7a) | — | GL G43. AZ and JA: section 7a, row 255 |
| 256 | `scoreInfo.methodLink` | Full method and sources | Link | 30 | — | — | — |
| 257 | `scoreInfo.whatChanged` | What changed this week | **Now a section heading** on How your score works (F8 14.4); Home's "See what changed" scrolls to it | 30 | — | — | — |
| 258 | `scoreInfo.footer` | A habits score, not a medical test. | Footer | wrap | — | — | GL G62, HW |
| 259 | `pillar.detail.nextStepTitle` | Your next step | Card title (from spec text and G42) | 24 | — | — | GL G42 |
| 260 | `pillar.detail.addNow` | Add now | Primary when not measured | 16 | — | — | — |
| 261 | `pillar.detail.whatCounts` | What counts | Section heading | 20 | — | — | ID (mild) |
| 262 | ~~`pillar.activity.whatCountsLines`~~ | **Retired (F8, 30 Nov).** Replaced by one key per part (`pillar.<pillarId>.<componentId>.name`, `.help`, `.status`), section 7a | — | — | — | — | Don't translate |
| 263 | ~~`pillar.detail.thisWeek`~~ | **Retired (F8, 30 Nov).** Replaced by `pillar.detail.yourData` ("Your data") with a period line per list, so a 4-week list never reads as "this week" (section 7a) | — | — | — | — | Don't translate |
| 264 | `pillar.detail.points` | 11 of 15 points | Small text | 20 | `{points}`, `{max}` | — | GL G03, NR (AZ "xal") |
| 265 | `pillar.detail.source` | **Split (F8, 30 Nov):** From {sources} | Area detail, Points section, line 5 | wrap | `{sources}`: source-name keys joined with `Intl.ListFormat` in the app language. The "updated" half is now its own key, `pillar.detail.latest` (265a), and the names are `pillar.source.*` (265b) | — | PZ, GL G86, G87 |
| 265a | `pillar.detail.latest` | Latest data: {when} | Area detail, Points section, line 6 | wrap | `{when}` = `pillar.detail.when.today` / `.yesterday` or a date | — | PZ, new (split from 265) |
| 265b | `pillar.source.*` | Apple Health · Health Connect · your check-ins · your weekly review · your answers · readings you added · lab reports you added | List items inside 265 | — | One key each | — | GL G86, G87, G39, G40, G92, new (split from 265) |
| 266 | `pillar.detail.whyMatters` | **Split (F8, 30 Nov):** Why this matters | Area detail, Points section, link (48 pt) | 30 | — | — | new form; "· sources" retired |
| 266a | `pillar.why.sourcesTitle` | Sources | Heading on the Why this matters screen (sources moved there) | 20 | — | — | new (split from 266) |
| 267 | `pillar.smokeFree.startQuit` | Start a quit plan | Smoke-free entry for current smokers | 24 | — | — | GL G53 |
| 268 | `pillar.healthNumbers.targetRange` | In my doctor's target range: Yes / No / Not sure | Health numbers detail rows; also Areas to add flow "In my doctor's target range?" | wrap | Answers use `common.*` | Is it in the target range your doctor gave you? | GL G60, HW, NR (AZ "norma" risk) |
| 269 | `areasToAdd.scanLabReport` | Scan a lab report | Areas to add input option | 24 | — | — | HW (import only, compliance 2.2) |
| 270 | `progress.history.title` · `.range` · `.a11y` | Score history · Last 8 weeks, out of 100 · Score history, out of 100. First, {firstDate}: {first}. Latest, {lastDate}: {last}. Every week is in the list below. | Progress, Score history card; the last one for the screen reader only | 24 (title) | `{firstDate}`, `{first}`, `{lastDate}`, `{last}` | — | **In the app (2 Jan 2027, step 3a).** EN signed by Dr. Fatima; AZ and JA drafted (Seima), need native review |
| 271 | `progress.moved.title` | Why your score moved | Why your score moved, title | 30 | — | — | **Changed (#425, Dr. Fatima signed; in `en.ts` 20 Dec, Sulaman):** was "Why my score moved" (tone rule, second person). **AZ/JA drafted (Seima, 20 Dec 2026), NEEDS NATIVE REVIEW: section 7a.1 row 271** |
| 272 | `progress.moved.higher` · `progress.moved.lower` | {area} · {count} higher · {area} · {count} lower | Why your score moved, part 4 | 30 | `{area}`, `{count}` | — | **Split (#425, Dr. Fatima signed; in `en.ts` 20 Dec, Sulaman):** was `progress.moved.change` "+2 Activity · +1 Sleep". No bare signs (score display rules). New keys with it, also signed on #425: `now`, `then`, `summaryA11y`, `biggestTitle`, `higherA11y`, `lowerA11y`, `pointsNote`, `small` (HW), `notYet`, `noNumber` ([why-score-moved 10](../design/why-score-moved.md#10-strings)). **AZ/JA drafted (Seima, 20 Dec 2026), NEEDS NATIVE REVIEW: section 7a.1 rows 272 and 272a-272i; `small` (272g): health wording checked by Dr. Fatima 20 Dec 2026 (back-translation, #425).** PZ, GL G08 |
| 273 | `progress.moved.newArea` | Now counted in your score: Health numbers. | Note | 40 | `{area}` | — | PZ |
| 274 | `progress.past.title` | Past weeks | Progress section 3 | 30 | — | — | GL G40 |
| 275 | `progress.history.notYet` | Your score history starts when two weeks have a score. | The same card before two weeks have a score | wrap | — | — | **In the app (2 Jan 2027, step 3a).** Replaces `progress.empty`, which was never built. EN signed by Dr. Fatima; AZ and JA drafted (Seima), need native review |
| 275a | `progress.week.noScoreWhy` | A week can only get a score if you open the app on your review day and at least 6 areas are measured. | An opened past week, under "No score for that week" | wrap | — | — | **In the app (2 Jan 2027, step 3a).** EN signed by Dr. Fatima; AZ and JA drafted (Seima), need native review |
| 275b | `progress.week.focus` | Focus · {area} | An opened past week, above the focus of that week | wrap | `{area}` | — | **In the app (2 Jan 2027, step 3a).** EN signed by Dr. Fatima; AZ and JA drafted (Seima), need native review |
| 275c | `progress.week.notMeasured` · `.notMeasuredA11y` | — means not measured. It isn't counted as 0. · Areas that weren't measured aren't counted as 0. | An opened past week, under the areas, only when one wasn't measured; the second one for the screen reader, instead of the first | wrap | — | — | **In the app (2 Jan 2027, step 3a).** EN signed by Dr. Fatima; AZ and JA drafted (Seima), need native review |

---

## 7a. Area detail and How your score works (F8, 30 Nov 2026)

Source: [pillar-detail.md](../design/pillar-detail.md) 1.0 for build (Halimat), sections 5-14 and 18. The English is Halimat's final build copy, so there's no "Fixed English" column. Instead this section has **my AZ and JA drafts**, ready for Sulaman's build PR. They are `seima-reviewed` drafts. **Nothing is native-approved**, and every **HW** row waits for Dr. Fatima's sign-off on the English before the translation is final (pillar-detail 18.3, item 3).

Rows 379-575 are new. Rows 253, 255, 257, 259-261, 264-266a, 267-268 and 273 are listed again at the top (7a.1) only to give them AZ and JA. Their English is in section 7.

**Rules I applied (glossary 1):**
- **Terms:** area = sahə / 項目 (G04); points = xal / 点 (G03; the score itself is "bal", G02); next step G42; focus G41 (hədəf / 目標, never for health numbers); check-in G39; weekly review G40; Not added yet G27; target range G60 (never "norma", never 目標); "Research:" words G98 (new, below).
- **AZ suffix rule:** nothing attaches to `{area}`, `{part}`, `{action}`, `{date}`, `{count}` or any number placeholder. I use "{area} sahəsi…", colons ("Əlavə olunub: {date}"), "{max} xaldan {points}", or a noun after the number.
- **AZ ordinal:** "day 12" uses ICU `selectordinal` with the CLDR Azerbaijani categories: `one` → -ci (1, 2, 5, 7, 8), `few` → -cü (3, 4), `many` → -cı (6), `other` → -cu (9, 10, 30). **Sulaman: unit-test 1, 3, 6, 9, 10, 12, 20, 40, 60, 100.** This also fixes G53's example "12-ci gün", which put a suffix on a number.
- **"part" (one row in What counts):** AZ "hissə"; JA 「要素」, **not** 項目, which means area (pillar-detail 17). New G99.
- **"phone or watch":** AZ "telefon və ya ağıllı saat", JA 「スマートフォンやスマートウォッチ」. Older users may read a bare "saat" or 「時計」 as an ordinary watch. New G97.
- **JA:** です/ます in sentences; headings and labels as noun phrases; no 「あなた」 in titles (batch 2); 「直近7日」 for "last 7 days".
- **Lower case:** `pillar.healthNumbers.addFromTest` puts the name key mid-sentence. EN and AZ lower-case it ("qan şəkəri"); JA has no case.

### 7a.1 Existing inventory rows: AZ and JA

| # | Key | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|
| 252 | `scoreInfo.title` | Balınız necə hesablanır | スコアのしくみ | G46 | GL |
| 253 | `scoreInfo.intro` | To-the-100 balınız uzun və sağlam həyatla əlaqəli 11 vərdiş sahəsini bir yerə toplayır. Hər sahənin xalları dərc olunmuş araşdırmalara əsaslanır. | To-the-100スコアは、健康で長生きすることと関連する11の習慣の項目を合わせたものです。各項目の点数は、公表された研究に基づいています。 | JA says 「関連する」 rather than G63's 「つながる」, which can read as "leads to" (cause). Note added to G63 for Dr. Fatima | HW, GL G63 |
| 254 | `scoreInfo.groupPoints` | {group} · {points} xal | {group}・{points}点 | AZ "Ruh halı və ünsiyyət · 17 xal" wraps at 200% | GL G03, LEN, 200% review, 20 Dec (Sulaman, Seima): AZ no-break space in "{points} xal", so "xal" never sits alone on a line. Layout only. |
| 255 | `scoreInfo.measured` | Əlavə etmədiyiniz sahələr balınızı aşağı salmır. Bal yalnız əlavə etdiyiniz sahələrə əsasən hesablanır. | 追加していない項目があっても、スコアは下がりません。スコアは、追加した項目だけで計算しています。 | First sentence = G43 line | GL G43 |
| 256 | `scoreInfo.methodLink` | Tam metodika və mənbələr | 計算方法と出典（詳しく） | Opens the public page; offline "İnternet lazımdır" / 「インターネット接続が必要です」 (G93) | — |
| 257 | `scoreInfo.whatChanged` | Bu həftə nə dəyişdi | 今週変わったこと | Now a heading | — |
| 258 | `scoreInfo.footer` | Bu, vərdişlər balıdır, tibbi müayinə deyil. | 生活習慣のスコアです。医療検査ではありません。 | Batch 1 row 132, unchanged | HW, GL G62 |
| 259 | `pillar.detail.nextStepTitle` | Növbəti addımınız | 次の一歩 | G42 | GL |
| 260 | `pillar.detail.addNow` | İndi əlavə edin | 今すぐ追加 | Primary button, max 16 (AZ 15) | — |
| 261 | `pillar.detail.whatCounts` | Nələr sayılır | スコアに入るもの | JA avoids 「数えるもの」 (sounds like counting objects) | — |
| 264 | `pillar.detail.points` | {max} xaldan {points} | {max}点中{points}点 | G03 pattern; the suffix goes on "xal" | GL G03, NR |
| 265 | `pillar.detail.source` | Mənbə: {sources} | データ元：{sources} | AZ colon pattern: the list often ends in a brand (Apple Health), which can't take a suffix | PZ, GL G86, G87 |
| 265a | `pillar.detail.latest` | Son məlumat: {when} | 最新のデータ：{when} | — | PZ |
| 265b | `pillar.source.appleHealth` · `.healthConnect` · `.checkIns` · `.weeklyReview` · `.answers` · `.readings` · `.labReports` | Apple Health · Health Connect · gündəlik qeydləriniz · həftəlik icmalınız · cavablarınız · əlavə etdiyiniz nəticələr · əlavə etdiyiniz analiz cavabları | ヘルスケア · ヘルスコネクト · 今日のチェック · 週のふりかえり · ご自身の回答 · 追加した数値 · 追加した検査結果の用紙 | AZ list "Mənbə: Apple Health və gündəlik qeydləriniz". JA joined with 「、」 by `Intl.ListFormat` | GL G86, G87, G39, G40, G92 |
| 266 | `pillar.detail.whyMatters` | Bu niyə vacibdir | なぜ大切なのか | Link | — |
| 266a | `pillar.why.sourcesTitle` | Mənbələr | 出典 | Heading | — |
| 267 | `pillar.smokeFree.startQuit` | Tərk etmə planına başlayın | 禁煙プランを始める | G53. AZ 26 vs EN 17 (+53%); the button wraps | GL G53, LEN |
| 268 | `pillar.healthNumbers.targetRange` | Həkiminizin dediyi aralıqdadırmı? | 医師から言われた範囲内ですか？ | G60 question form | HW, GL G60, NR |
| 271 | `progress.moved.title` | Balınız niyə dəyişdi | スコアが変わった理由 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Second person as the English. "moved" = "dəyişdi" / 「変わった」, never "düşdü/qalxdı" or 「下がった/上がった」. JA echoes Home's 「理由を見る」. AZ 20, JA 10 (max 30) | GL G02, NR |
| 272 | `progress.moved.higher` · `progress.moved.lower` | {area} · {count} bal çox · {area} · {count} bal az | {area}・{count}点アップ · {area}・{count}点ダウン | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Word for word Home's `home.score.trendUp` / `trendDown` (G08): AZ "bal çox / bal az", JA 「点アップ / 点ダウン」. These are score points, so AZ "bal", never "xal" (G03 is area detail only; Dr. Fatima, #425). JA middle dot 「・」 as Home. AZ longest "Sağlamlıq göstəriciləri · 2 bal çox" (+80%), splits onto 2 lines at 200%. Native reviewer: does 「アップ/ダウン」 sound neutral next to an area name (why-score-moved 8)? | PZ, GL G02, G03, G08, LEN, NR 200% review (20 Dec, Sulaman): AZ no-break spaces in "{count} bal çox/az", here and in `home.score.trendUp` / `trendDown`, so "az"/"çox" never sits alone on a line; screen reader keys keep plain spaces. Layout only. |
| 272a | `progress.moved.now` | Hazırkı balınız: {score} | 今のスコア：\u2060{score} | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Colon pattern, so no ending on the number. JA full-width colon. Halimat's 200% review (20 Dec): EN/AZ no-break space and JA word joiner (U+2060) before `{score}`, so the score stays with 「：」. Layout only, Dr. Fatima's sign-off holds | PZ, GL G02 |
| 272b | `progress.moved.then` | Həftəlik icmal günü ({date}): {score} | {date}\u2060のふ\u2060り\u2060か\u2060え\u2060り\u2060：\u2060{score} | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Halimat's 200% review (20 Dec): JA broke as 「12月14日（月）のふりか / えり：93」; word joiners (U+2060) keep 「ふりかえり」 whole, 「：」 with `{score}` and `{date}` with 「の」, so the line breaks only after 「の」 (EN/AZ: no-break space before `{score}`). Layout only, Dr. Fatima's sign-off holds. "Review day" = G40: AZ "həftəlik icmal günü" (as row 570), JA 「ふりかえり」 (as Home's `waiting.*`). Not section 8's AZ "Həftəlik nəticə günü": "nəticə" is on G02's avoid list. AZ `{date}` in brackets, so the `Intl` date takes no ending. JA puts `{date}` first, so 「12月13日（日）のふりかえり：68」 has no bracket inside a bracket (section 8's 「振り返りの日（12月13日（日））」). AZ "Həftəlik icmal günü (bazar, 13 dekabr): 68" is about +30% | PZ, GL G40, LEN |
| 272c | `progress.moved.summaryA11y` | Hazırkı balınız: {now}. Həftəlik icmal günü, {date}: {then}. {trend} | 今のスコアは{now}です。{date}のふりかえりでは{then}でした。{trend} | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Screen reader only. Same words as 272a and 272b; `{trend}` is `home.score.a11y.trend*` ("Keçən həftədən 2 bal az." / 「先週より2点ダウン。」). JA in full sentences (です/でした) so it reads naturally aloud | PZ, A11Y |
| 272d | `progress.moved.biggestTitle` | Dəyişən sahələr | 変わった項目 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Heading. Area = "sahə" / 項目 (G04) | GL G04 |
| 272e | `progress.moved.higherA11y` · `progress.moved.lowerA11y` | {area}, {count, plural, other {# bal}} çox. · {area}, {count, plural, other {# bal}} az. | {area}、{count, plural, other {#点}}アップ。 · {area}、{count, plural, other {#点}}ダウン。 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Screen reader: "Hərəkət, 2 bal çox." / 「活動量、2点アップ。」, as Home's `a11y.trend*`. AZ and JA plurals have only `other` (as `home.score.building`). No "plus", "minus" or dot read | PZ, A11Y, GL G08 |
| 272f | `progress.moved.pointsNote` | Dəyişiklik 100 ballıq balınız üzrə, həftəlik icmal gününüzlə müqayisədə göstərilir. | 100点満点のスコアの点数で、ふりかえりの日と比べた変化です。 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Back-translation AZ "The change is shown on your 100-point score, compared with your weekly review day."; JA "In points of the score out of 100, the change compared with the review day." AZ "bal" throughout (G02, G08), never "xal". AZ about 85 vs EN 56 (+50%), 2-3 lines at 200% | GL G02, G08, G40, LEN, NR |
| 272g | `progress.moved.small` | Heç bir sahə tam bir bal dəyişməyib. Kiçik dəyişikliklər birlikdə bu fərqi yaradıb. | 1点以上変わった項目はありません。小さな変化が積み重なった結果です。 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW; health wording checked by Dr. Fatima 20 Dec 2026 (back-translation, #425)).** Back-translation AZ "No area changed by a whole point. Small changes together made this difference."; JA "No area changed by 1 point or more. It is the result of small changes adding up." Neutral: no "only", no blame, no direction. AZ "bir" in words so no digit starts or ends a clause. AZ about 85 vs EN 59 (+45%), JA 2-3 lines | HW, LEN |
| 272h | `progress.moved.notYet` | İlk həftəlik icmalınızdan sonra balınızın niyə dəyişdiyini burada görəcəksiniz. | はじめての週のふりかえりのあと、スコアが変わった理由をここで確認できます。 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** "First review day" = the first weekly review (G40). JA 「はじめての」 as Home's `waiting.*` | GL G40 |
| 272i | `progress.moved.noNumber` | Balınız rəqəmlə göstəriləndə onun niyə dəyişdiyini burada görəcəksiniz. | スコアが数字で表示されるようになると、変わった理由をここで確認できます。 | **Seima, 20 Dec 2026 (#425; draft, NEEDS NATIVE REVIEW).** Same ending as 272h, so the two empty states read as a pair | — |
| 273 | `progress.moved.newArea` | {area} sahəsi artıq balınıza hesablanır. | {area}がスコアに入るようになりました。 | **Changed (Seima, 19 Dec 2026, #424; draft, NEEDS NATIVE REVIEW, health wording checked by Dr. Fatima 19 Dec (back-translation)):** new English "Now counted in your score: {area}." (signed by Dr. Fatima; name last so plural names such as Health numbers read right), was "New area added: {area}". One line for an area counting for the first time and for counting again after a pause, so no "yeni" / 「新しい」. Same verb as `pillar.detail.notCounted` and `scoreInfo.change.paused`: AZ "hesablanır" ("balınıza hesablanır" = counted toward your score), JA 「スコアに入る」. Never measured, monitored or tracked. AZ "{area} sahəsi" keeps the ending off the name, as `pillar.detail.buildingLine`. Used in What changed, the Progress tab and weekly review step 1. AZ "Sağlamlıq göstəriciləri sahəsi…" 57 vs EN 40 (+43%), 2 lines | PZ, HW, NR, LEN |

### 7a.2 Area detail: shared keys (pillar-detail 4-8, 13, 16, 18.1)

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 379 | `pillar.detail.addHelper` | Areas you haven't added don't lower your score. | Əlavə etmədiyiniz sahələr balınızı aşağı salmır. | 追加していない項目があっても、スコアは下がりません。 | G43 line, same as `home.areasToAdd.reassure` | GL G43 |
| 380 | `pillar.detail.levelBuilding` | Building · {progress} | Formalaşır · {progress} | 準備中・{progress} | Same root as G06 | PZ, GL G06 |
| 381 | `pillar.detail.progress` | {have} of {need} {unit, select, days {days} nights {nights} taps {mood check-ins} weeks {weeks} other {}} | {have}/{need} {unit, select, days {gün} nights {gecə} taps {əhval qeydi} weeks {həftə} other {}} | {unit, select, days {{need}日中{have}日} nights {{need}日中{have}日} taps {{need}回中{have}回} weeks {{need}週中{have}週} other {{need}中{have}}} | **JA nights use 日, not 晩 or 夜.** 「夜中」 would read as "midnight", and 「4晩中2晩」 is rare in speech. AZ slash pattern (G04, G07); no plural after a number | PZ, NR, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{need} gün", "{need} gecə" and "{need} həftə" ("əhval qeydi" unchanged). Layout only. |
| 382 | `pillar.detail.buildingLine` | {progress} so far. {area} joins your score at {need}. | Hələlik {progress}. Bu say {need} olanda, {area} sahəsi balınıza qoşulacaq. | 今のところ{progress}です。{unit, select, days {{need}日} nights {{need}日} taps {{need}回} weeks {{need}週} other {{need}}}になると、{area}がスコアに加わります。 | **Sulaman: JA needs `unit` passed to this key too**, because a bare 「4になると」 has no counter (done in the app, `{unit, select, other {{need}}}` in all three). AZ "Bu say {need} olanda" keeps the suffix off both placeholders. **Seima, 1 Dec 2026 (F8 check):** AZ "Say" → "Bu say" ("this count"; a bare "Say 4 olanda" reads oddly); JA 「これまでに4日中2日。」 had no verb, now 「今のところ…です。」 | PZ, LEN, NR |
| 383 | `pillar.detail.buildingDoneToday` | Nothing more to do today. | Bu gün başqa heç nə lazım deyil. | 今日やることは、もうありません。 | — | — |
| 384 | `pillar.detail.buildingAuto` | This fills in by itself from your phone or watch. | Məlumatlar telefonunuzdan və ya ağıllı saatınızdan özü gəlir. | スマートフォンやスマートウォッチから、自動で記録されます。 | G97 | GL G97 |
| 385 | `pillar.detail.seeFocus` | See your focus | Həftənin hədəfinə baxın | 今週の目標を見る | G41 | GL G41 |
| 386 | `pillar.detail.allPoints` | You have all {points} points from the parts measured now. | Hazırda ölçülən hissələr üzrə {points} xalın hamısını toplamısınız. | 現在スコアに入っている要素では、{points}点すべてを取れています。 | JA avoids 満点 (exam word) and 獲得 (game word). **Seima, 1 Dec 2026:** 「得ています」 → 「入っています」, the everyday 「点数が入る」 used in rows 523 and 539 | PZ, GL G03 |
| 387 | `pillar.detail.nothingToChange` | Nothing to change here right now. | Hazırda burada dəyişməli bir şey yoxdur. | 今のところ、ここで変えることはありません。 | — | — |
| 388 | `pillar.detail.scoreOffTitle` | Your score is off | Balınız söndürülüb | スコアはオフです | Same as `home.score.off` first half (batch 3 row 181) | — |
| 389 | `pillar.detail.scoreOffBody` | Turn it on to see your level, points and next step for this area. | Bu sahənin səviyyəsini, xallarını və növbəti addımını görmək üçün balı açın. | オンにすると、この項目のレベル、点数、次の一歩が表示されます。 | — | GL G03, G42 |
| 390 | `pillar.detail.scoreOffTurnOn` | Turn it on | Açın | オンにする | Matches batch 3 row 181 fix | — |
| 391 | `pillar.detail.addPart` | Add | Əlavə edin | 追加 | Text link | — |
| 392 | `pillar.detail.addPartA11y` | Add {part} | Əlavə edin: {part} | {part}を追加 | Screen reader | PZ |
| 393 | `pillar.detail.gapWeeklyReview` | Asked in your weekly review | Həftəlik icmalda soruşulur | 週のふりかえりでおたずねします | G40 | GL G40 |
| 393a | `pillar.detail.gapCheckIn` | Asked in your daily check-in | Gündəlik qeyddə soruşulur | 今日のチェックでおたずねします | **31 Dec 2026 (Halimat; draft, NEEDS NATIVE REVIEW, [batch 36](native-review-batch-36.md) row 2).** Food, Alcohol and Mood while Building. Same pattern as row 393. G39 | GL G39 |
| 394 | `pillar.detail.gapDevice` | Comes from your phone or watch | Telefonunuzdan və ya ağıllı saatınızdan gəlir | スマートフォンやスマートウォッチから記録されます | G97 | GL G97 |
| 395 | `pillar.detail.gapExpired` | Last added {monthYear}. Add a new one. | Son dəfə əlavə olunub: {monthYear}. Yenisini əlavə edin. | 最後に追加したのは{monthYear}です。新しく追加してください。 | Never "expired" | PZ |
| 395a | `pillar.detail.changeAnswer` | Change answer | Cavabı dəyişin | 回答を変更 | **1 Jan 2027 (RF-285; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 6).** Link on the Smoke-free page, the same text as row 453f | — |
| 395b | `pillar.detail.changeAnswerA11y` | Change answer: {part} | Cavabı dəyişin: {part} | 回答を変更：{part} | **1 Jan 2027 (Seima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 14).** The same link, screen reader. No suffix on the name | A11Y, PZ |
| 396 | `pillar.detail.gapHelper` | Parts you haven't added don't lower this area. | Əlavə etmədiyiniz hissələr bu sahənin xalını aşağı salmır. | 追加していない要素があっても、この項目の点数は下がりません。 | "lower this area" needs "points" in both languages, because an area itself can't be lowered. G99 | LEN, NR, GL G99 |
| 397 | `pillar.detail.yourData` | Your data | Məlumatlarınız | これまでの記録 | Replaces retired 263 | — |
| 398 | `pillar.detail.todaySoFar` | Today so far | Bu gün (indiyədək) | 今日（ここまで） | First list row | — |
| 399 | `pillar.detail.weekTo` | Week to {date} | Həftə: {date} tarixinədək | {date}までの1週間 | AZ: the noun after the date takes the suffix (rule 2) | PZ |
| 400 | `pillar.detail.daysValue` | {count, plural, one {# day} other {# days}} | {count, plural, other {# gün}} | {count, plural, other {#日}} | — | PZ |
| 401 | `pillar.detail.nothingA11y` | nothing recorded | qeyd yoxdur | 記録なし | Screen reader, lower case mid-sentence | — |
| 402 | `pillar.detail.pointsTitle` | Points | Xallar | 点数 | G03 | GL G03 |
| 403 | `pillar.detail.pointsCounted` | Counted from the parts measured now. Parts not measured don't lower this area. | Hazırda ölçülən hissələrə əsasən hesablanıb. Ölçülməyən hissələr bu sahənin xalını aşağı salmır. | 現在スコアに入っている要素だけで計算しています。入っていない要素があっても、この項目の点数は下がりません。 | G99 | LEN, GL G99 |
| 404 | `pillar.detail.partPoints` | {part}: {points} of {max} | {part}: {max} xaldan {points} | {part}：{max}点中{points}点 | — | PZ, GL G03 |
| 405 | `pillar.detail.weight` | {area} is worth up to {weight} of the 100 points in your score. | {area} sahəsi balınızı təşkil edən 100 xaldan ən çox {weight} xal verir. | {area}は、スコア100点のうち最大{weight}点です。 | **AZ "bal" vs "xal":** the score is "bal" (G02), area and group points are "xal" (G03, pillar-detail 17). This line bridges them: "the 100 points (xal) that make up your score (bal)". Native to confirm it doesn't confuse | PZ, LEN, NR |
| 406 | `pillar.detail.notCounted` | Not counted yet. Areas you haven't added don't lower your score. | Hələ hesablanmır. Əlavə etmədiyiniz sahələr balınızı aşağı salmır. | まだスコアに入っていません。追加していない項目があっても、スコアは下がりません。 | — | GL G43 |
| 407 | `pillar.detail.when.today` | today at {time} | bu gün, saat {time} | 今日 {time} | Mid-sentence after "Latest data:" | PZ |
| 408 | `pillar.detail.when.yesterday` | yesterday | dünən | 昨日 | — | — |
| 409 | `pillar.detail.headerA11y` | {area}. {level}. | {area}. {level}. | {area}。{level}。 | Screen reader | PZ |
| 410 | `pillar.detail.makeFocusA11y` | Make it my focus: {action} | Həftənin hədəfi olsun: {action} | 今週の目標にする：{action} | Matches `common.makeItMyFocus` (batch 2 row 14) | PZ, GL G41 |
| 411 | `pillar.detail.focusSavedToast` | This week's focus: {action} | Həftənin hədəfi: {action} | 今週の目標：{action} | Toast, 4 s or more | PZ, GL G41 |
| 412 | `pillar.detail.loadingA11y` | Loading {area} | Yüklənir: {area} | {area}を読み込んでいます | Screen reader | PZ |
| 413 | `pillar.detail.error` | Couldn't load this area. Try again. | Bu sahəni açmaq alınmadı. Yenidən cəhd edin. | この項目を読み込めませんでした。もう一度お試しください。 | No blame | — |
| 414 | `pillar.changeFocus.title` | Change this week's focus? | Həftənin hədəfini dəyişirsiniz? | 今週の目標を変更しますか？ | AZ avoids the "-ilsin?" passive (batch 3 row 122) | GL G41 |
| 415 | `pillar.changeFocus.body` | Your new focus starts today. Days already counted for {currentAction} stay counted. | Yeni hədəfiniz bu gün başlayır. Əvvəlki hədəf üzrə sayılan günlər qalır: {currentAction}. | 新しい目標は今日から始まります。「{currentAction}」ですでに数えた日は、そのまま残ります。 | AZ: action after a colon; JA: action in 「」 (pillar-detail 17) | PZ, GL G41 |
| 416 | `weeklyReview.focus.changeHelperTomorrow` | Your new focus starts tomorrow. | Yeni hədəfiniz sabah başlayır. | 新しい目標は明日から始まります。 | — | GL G41 |
| 417 | `pillar.changeFocus.confirm` | Change focus | Hədəfi dəyişin | 目標を変更する | Primary | GL G41 |
| 418 | `pillar.changeFocus.keep` | Keep current focus | İndiki hədəf qalsın | 今の目標のままにする | Secondary | GL G41 |
| 419 | `pillar.why.title` | Why {area} matters | {area} sahəsi niyə vacibdir | {area}が大切な理由 | AZ: no suffix on `{area}` (pillar-detail 12) | PZ |
| 420 | `pillar.why.needsInternet` | Needs internet | İnternet lazımdır | インターネット接続が必要です | G93 | GL G93 |
| 421 | `home.areas.quitPlanDay` | Quit plan · day {day} | Tərk etmə planı · {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün | 禁煙プラン・{day}日目 | **Shared with Home** (N in pillar-detail 18.2). Same as inventory 240, now with the AZ ordinal | PZ, GL G53, NR |

### 7a.3 Next step: how to add each area (pillar-detail 5.1)

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 422 | `pillar.activity.add` | Steps come from your phone or watch. None have arrived yet. | Addımlar telefonunuzdan və ya ağıllı saatınızdan gəlir. Hələ heç bir məlumat gəlməyib. | 歩数はスマートフォンやスマートウォッチから記録されます。まだ届いていません。 | Never "denied" (5.1) | GL G97 |
| 423 | `pillar.food.add` | Answer the food question in today's check-in. | Bugünkü gündəlik qeyddə yemək sualına cavab verin. | 今日のチェックで、食事の質問に答えてください。 | — | GL G39 |
| 423a | `pillar.food.stillCounts` | Your last food answers still count, up to and including {date}. Food updates after 3 days of answers within a week. | Yeməklə bağlı son cavablarınız hələ də nəzərə alınır: {date} tarixinədək, o gün də daxil olmaqla. Bir həftə ərzində 3 gün cavab verəndən sonra “Yemək” sahəsi yenilənəcək. | 直近の食事の回答は、{date}まで（当日を含む）、引き続きスコアに使われます。1週間のうち3日分の回答がそろうと、食事の項目が更新されます。 | **31 Dec 2026 (SCO-003; draft, NEEDS NATIVE REVIEW, [batch 36](native-review-batch-36.md) row 1).** `{date}`: day and month, the last day the answers count | HW, LEN |
| 424 | `pillar.alcohol.add` | Answer the drinks question in today's check-in. | Bugünkü gündəlik qeyddə spirtli içkilər sualına cavab verin. | 今日のチェックで、お酒の質問に答えてください。 | AZ says "spirtli içkilər", like the card title (`checkIn.drinks.title`); a bare "içkilər" could mean any drink | GL G16, G39 |
| 425 | `pillar.sleep.add` | Confirm last night's sleep in today's check-in. | Dünən gecəki yuxunuzu bugünkü gündəlik qeyddə təsdiqləyin. | 今日のチェックで、昨夜の睡眠を確認してください。 | — | GL G39 |
| 426 | `pillar.mood.add` | Tap how you feel in today's check-in. | Bugünkü gündəlik qeyddə özünüzü necə hiss etdiyinizi seçin. | 今日のチェックで、今の気分をタップしてください。 | — | GL G33, G39 |
| 427 | `pillar.fitness.add` | Tell us on how many days you did strength exercise this week. | Bu həftə neçə gün güc məşqi etdiyinizi bizə deyin. | 今週、筋トレをした日数を教えてください。 | JA 「筋トレ」 to match the question it opens (`weeklyReview.q.strengthDays`). Batch 3 row 80 has the open 筋トレ vs 筋力トレーニング question | NR |
| 428 | `pillar.familyFriends.add` | Answer one question about people you can count on. | Arxalana biləcəyiniz insanlar barədə bir suala cavab verin. | 頼れる人について、1つの質問に答えてください。 | — | — |
| 429 | `pillar.body.add` | Add your weight. It takes a few seconds. | Çəkinizi əlavə edin. Bir neçə saniyəlik işdir. | 体重を追加してください。数秒で終わります。 | AZ avoids "çəki … çəkir" (weight … takes) side by side | HW |
| 430 | `pillar.body.addWithHeight` | Add your height and weight. | Boyunuzu və çəkinizi əlavə edin. | 身長と体重を追加してください。 | — | HW |
| 431 | `pillar.purpose.add` | Answer 2 short questions. About 30 seconds. | 2 qısa suala cavab verin. Təxminən 30 saniyə. | 短い質問2つに答えてください。30秒ほどです。 | — | — |
| 432 | `pillar.smokeFree.add` | Answer one question about tobacco. About 10 seconds. | Tütün barədə bir suala cavab verin. Təxminən 10 saniyə. | たばこについての質問1つに答えてください。10秒ほどです。 | — | GL G11 |

### 7a.4 Your data lists (pillar-detail 7)

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 433 | `pillar.activity.data` | Steps, last 7 days | Addımlar, son 7 gün | 歩数（直近7日） | Period line | — |
| 434 | `pillar.food.data` | Food, last 7 days | Yemək, son 7 gün | 食事（直近7日） | — | GL G10 |
| 435 | `pillar.alcohol.data` | Alcohol, last 7 days | Spirtli içkilər, son 7 gün | お酒（直近7日） | — | GL G16 |
| 436 | `pillar.sleep.data` | Sleep, last 7 nights | Yuxu, son 7 gecə | 睡眠（直近7日） | JA counts nights as 日 (row 381) | — |
| 437 | `pillar.fitness.data` | Strength days, last 4 weeks | Güc məşqi olan günlər, son 4 həftə | 筋トレをした日（直近4週間） | Same words as the weekly review steppers | — |
| 438 | `pillar.familyFriends.data` | Days with a real conversation, last 4 weeks | Səmimi söhbət olan günlər, son 4 həftə | しっかり話した日（直近4週間） | Same words as `weeklyReview.stepperLabel.socialDays` | — |
| 439 | `pillar.mood.data` | Practice days, last 4 weeks | Özünüzə vaxt ayırdığınız günlər, son 4 həftə | 心を整えた日（直近4週間） | Matches the part name (row 498); nothing about mood answers | LEN, NR |
| 440 | `pillar.food.dataRow` | {good, plural, one {# good group} other {# good groups}} · {limit, plural, one {# limit food} other {# limit foods}} | {good, plural, other {# faydalı qrup}} · {limit, plural, other {# azaltmağa dəyər qida}} | {good, plural, other {良い食品グループ#つ}}・{limit, plural, other {控えたいもの#つ}} | **Sulaman:** the spec writes this row as plain text ("4 good groups · 1 limit food"); it needs these two plurals. AZ "faydalı" for good groups: **no glossary term yet** (G51 covers only limit foods), so I propose one with the part name (row 454) | PZ, LEN, NR, GL G51 |
| 441 | `pillar.alcohol.dataRow` | {count, plural, one {# drink} other {# drinks}} | {count, plural, other {# içki}} | {count, plural, other {#ドリンク}} | 1 drink = 10 g (G52) | HW, GL G52, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "# içki". Layout only. |
| 442 | `pillar.sleep.dataRow` | {duration} · {start}-{end} | {duration} · {start}–{end} | {duration}・{start}〜{end} | Times from `Intl`; no suffixes | PZ |

### 7a.5 What counts: parts of each area (pillar-detail 9)

Placeholders arrive already formatted (numbers, dates, durations). AZ "orta hesabla" = on average.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 443 | `pillar.activity.steps.name` | Steps | Addımlar | 歩数 | — | — |
| 444 | `pillar.activity.steps.status` | {steps} steps a day on average | Gündə orta hesabla {steps} addım | 1日平均{steps}歩 | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{steps} addım". Layout only. |
| 445 | `pillar.activity.activeMinutes.name` | Active minutes | Aktiv dəqiqələr | 活発に動いた時間 | JA avoids katakana アクティブ | NR |
| 446 | `pillar.activity.activeMinutes.help` | Brisk walking or more. Harder exercise counts double. | Cəld yerişdən başlayaraq. Daha ağır məşq iki qat sayılır. | 早歩き以上の運動です。きつめの運動は2倍で数えます。 | — | — |
| 447 | `pillar.activity.activeMinutes.status` | {minutes, plural, one {# active minute} other {# active minutes}} in the last 7 days | Son 7 gündə {minutes, plural, other {# aktiv dəqiqə}} | 直近7日で{minutes, plural, other {#分}} | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "# aktiv" ("dəqiqə" can still wrap). Layout only. |
| 448 | `pillar.activity.sitting.name` | Sitting outside work | İşdən kənar oturma vaxtı | 仕事以外で座っている時間 | Matches the weekly review question | LEN |
| 449 | `pillar.activity.sitting.status` | About {hours} hours a day | Gündə təxminən {hours} saat | 1日約{hours}時間 | Also used for `tv.status` | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{hours} saat" (also `tv.status`). Layout only. |
| 450 | `pillar.activity.tv.name` | TV and videos | Televizor və videolar | テレビ・動画 | — | — |
| 451 | `pillar.activity.tv.status` | About {hours} hours a day | Gündə təxminən {hours} saat | 1日約{hours}時間 | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{hours} saat". Layout only. |
| 452 | ~~`pillar.activity.pushes.name`~~ | ~~Pushes~~ | — | — | **Removed 31 Dec 2026** (PRD-002): pushes are never scored or shown | — |
| 453 | ~~`pillar.activity.pushes.status`~~ | ~~{pushes} pushes a day on average~~ | — | — | As row 452 | — |
| 453a | `pillar.activity.wheelchair.notMeasured` | The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score. | Tətbiq təkərli kreslodan istifadə edənlər üçün Hərəkət sahəsini hələ ölçə bilmir. Bu sahə 0 kimi hesablanmır. Bal üçün istənilən başqa 6 sahə kifayətdir. | このアプリではまだ、車いすを使う方の活動量を測ることができません。0点として計算することはありません。ほかの項目のうち、どれか6⁠項目があれば、スコアが表示されます。 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 1).** Activity page after "Yes"; How your score works, for everyone | HW, LEN, GL G09 |
| 453b | `pillar.activity.wheelchair.line` | Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you. | Bu suala cavab verilənə qədər Hərəkət sahəsi nəzərə alınmır. Tətbiq bu sahəni sizin üçün ölçə bilib-bilməyəcəyini cavabınızdan öyrənir. | この質問への回答があるまで、活動量はスコアに入りません。回答をもとに、アプリで活動量を測れるかどうかがわかります。 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 2).** Activity page, under the question | HW, LEN, GL G09 |
| 453c | `pillar.detail.notMeasured` | Not measured | Ölçülmür | スコアに入っていません | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 3).** Activity page, the level under the name | HW, LEN |
| 453d | `pillar.activity.whyGeneral` | Moving more during the day is linked to a longer, healthier life. | Gün ərzində daha çox hərəkət etmək uzun və sağlam həyatla əlaqəlidir. | 日中によく体を動かすことは、健康で長生きすることと関連しています。 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 4).** Why Activity matters, after "Yes" and without an answer | HW |
| 453e | `pillar.activity.addQuestion` | Answer one question about using a wheelchair. | Təkərli kreslodan istifadə barədə bir suala cavab verin. | 車いすの使用について、1つの質問に答えてください。 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 5).** Areas to add | HW |
| 453f | `pillar.activity.wheelchair.change` | Change answer | Cavabı dəyişin | 回答を変更 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 6).** Link on the Activity page | — |
| 453g | `pillar.activity.wheelchair.changeA11y` | Change answer: Do you use a wheelchair? | Cavabı dəyişin: Təkərli kreslodan istifadə edirsiniz? | 回答を変更：車いすを使っていますか？ | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 7).** The same link, screen reader | A11Y |
| 453h | `home.areas.notMeasuredNowA11yLabel` | {area}, not measured | {area}: ölçülmür | {area}、スコアに入っていません | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 8).** Home, Your areas, screen reader | A11Y, PH |
| 454 | `pillar.food.goodGroups.name` | Good food groups | Faydalı qida qrupları | 良い食品グループ | Proposed glossary pair to G51. Never "healthy"/"sağlam"/「健康的」, which judge the user's food | NR |
| 455 | `pillar.food.goodGroups.help` | Vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, healthy oils | Tərəvəz, meyvə, tam taxıl, paxlalılar, qoz-fındıq və tum, balıq, zeytun və ya bitki yağı | 野菜、果物、玄米・雑穀など、豆・大豆製品、ナッツ・ごまなど、魚介類、オリーブ油・植物油 | Uses the check-in chip names (`checkIn.food.*`) so the two screens match | LOC |
| 456 | `pillar.food.goodGroups.status` | {avg} a day on average, {days, plural, one {# day} other {# days}} logged | Gündə orta hesabla {avg} qrup, {days, plural, other {# gün}} qeyd olunub | 1日平均{avg}グループ（記録{days, plural, other {#日}}） | Decimal comma in AZ ("2,5"). AZ and JA add the counter "qrup" / グループ | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "# gün". Layout only. |
| 457 | `pillar.food.limitFoods.name` | Limit foods | Azaltmağa dəyər qidalar | 控えたいもの | G51 | GL G51 |
| 458 | `pillar.food.limitFoods.help` | Processed meat, sugary drinks, fried or fast food, sweets and pastries, very salty foods | Kolbasa və sosiska, şirin içkilər, qızartma və fast-fud, şirniyyat və şirin xəmir, çox duzlu yeməklər | ハム・ソーセージ、甘い飲み物、揚げ物やファストフード、甘いお菓子や菓子パン、塩分の多いもの | Same as `checkIn.food.limitHelper` in both | LOC, GL G51 |
| 459 | `pillar.food.limitFoods.status` | {avg} a day on average, {days, plural, one {# day} other {# days}} logged | Gündə orta hesabla {avg} növ, {days, plural, other {# gün}} qeyd olunub | 1日平均{avg}種類（記録{days, plural, other {#日}}） | Its own key, because the JA counter differs (種類). **Seima, 1 Dec 2026:** AZ adds "növ" (kind), like JA 種類: with the AZ decimal comma, "1,5, 3 gün" was unreadable | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "# gün". Layout only. |
| 460 | `pillar.fitness.cardio.name` | Cardio fitness | Kardio dözümlülük | 全身持久力 | JA 全身持久力 is the usual public-health term (体力テスト); AZ: is "kardio" clear to 65+? | NR |
| 461 | `pillar.fitness.cardio.help` | Measured by some watches (VO2 max) | Bəzi ağıllı saatlar bunu ölçür (VO2 max) | 一部のスマートウォッチで測定できます（VO2 max） | — | GL G97 |
| 462 | `pillar.fitness.cardio.status` | From your watch, measured {date} | Ağıllı saatınızdan. Ölçülüb: {date} | スマートウォッチで測定（{date}） | No value shown (pillar-detail 9.4) | PZ |
| 463 | `pillar.fitness.cardio.gap` | Needs a watch that measures it. Not having one doesn't lower your score. | Bunu ölçən ağıllı saat lazımdır. Belə saatınız olmasa da, balınız aşağı düşmür. | 測定できるスマートウォッチが必要です。お持ちでなくても、スコアは下がりません。 | Kind, no blame | GL G97 |
| 464 | `pillar.fitness.strength.name` | Strength days | Güc məşqi olan günlər | 筋トレをした日 | Weekly review stepper wording | NR (筋トレ) |
| 465 | `pillar.fitness.strength.status` | {avg} days a week on average, last 4 weeks | Son 4 həftədə həftədə orta hesabla {avg} gün | 直近4週間で週平均{avg}日 | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{avg} gün". Layout only. |
| 466 | `pillar.sleep.duration.name` | Sleep length | Yuxu müddəti | 睡眠時間 | — | — |
| 467 | `pillar.sleep.duration.status` | {duration} a night on average, last 7 nights | Son 7 gecədə hər gecə orta hesabla {duration} | 直近7日で1晩平均{duration} | — | PZ |
| 468 | `pillar.sleep.regularity.name` | Regular times | Müntəzəm yuxu saatları | 規則正しい睡眠時間帯 | — | — |
| 469 | `pillar.sleep.regularity.help` | Going to sleep and waking at about the same times | Təxminən eyni vaxtda yatmaq və oyanmaq | だいたい同じ時刻に寝て、起きること | — | — |
| 470 | `pillar.sleep.regularity.status` | Your sleep times usually vary by about {minutes} minutes | Yuxu vaxtlarınız adətən təxminən {minutes} dəqiqə dəyişir | 寝る時刻・起きる時刻のずれは、ふだん{minutes}分ほどです | Never "irregular" ("qeyri-müntəzəm", 「不規則」) | PZ |
| 471 | `pillar.sleep.regularity.gap` | Counted when you confirm your sleep in the morning check-in | Səhər gündəlik qeyddə yuxunuzu təsdiqləyəndə sayılır | 朝のチェックで睡眠を確認すると、数えられます | — | GL G39 |
| 472 | `pillar.sleep.rested.name` | Feeling rested | Dinclik hissi | 疲れのとれ具合 | Matches the question `checkIn.sleep.rested` (AZ "Nə qədər dincəlmisiniz?", JA 「どのくらい疲れがとれていますか？」) | NR |
| 473 | `pillar.sleep.rested.help` | The optional faces on the sleep card | Yuxu kartında istəyə görə seçilən üzlər | 睡眠カードの、任意で選べる顔マーク | — | — |
| 474 | `pillar.sleep.rested.status` | {count, plural, one {# answer} other {# answers}} in the last 7 days | Son 7 gündə {count, plural, other {# cavab}} | 直近7日で{count, plural, other {#回}}回答 | — | PZ |
| 475 | `pillar.sleep.rested.gap` | Optional. Tap how rested you feel on the sleep card. | İstəyə bağlıdır. Yuxu kartında nə qədər dincəldiyinizi seçin. | 任意です。睡眠カードで、疲れのとれ具合をタップしてください。 | — | — |
| 476 | `pillar.familyFriends.socialDays.name` | Days with a real conversation | Səmimi söhbət olan günlər | しっかり話した日 | Weekly review wording | — |
| 477 | `pillar.familyFriends.socialDays.status` | {avg} days a week on average, last 4 weeks | Son 4 həftədə həftədə orta hesabla {avg} gün | 直近4週間で週平均{avg}日 | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{avg} gün". Layout only. |
| 478 | `pillar.familyFriends.closePeople.name` | People you can count on | Arxalana biləcəyiniz insanlar | 頼れる人 | — | — |
| 479 | `pillar.familyFriends.closePeople.status` | Your answer: {band} | Cavabınız: {band} | 回答：{band} | "0" stays "0" | PZ |
| 480 | `pillar.familyFriends.groups.name` | A group that meets regularly | Müntəzəm toplaşan qrup | 定期的に集まるグループ | — | — |
| 481 | `pillar.familyFriends.groups.status` | Your answer: {answer} | Cavabınız: {answer} | 回答：{answer} | — | PZ |
| 482 | `pillar.alcohol.pattern.name` | Drinks in the last 7 days | Son 7 gündə spirtli içkilər | 直近7日のお酒 | — | HW, GL G16 |
| 483 | `pillar.alcohol.pattern.status` | {drinks, plural, one {# drink} other {# drinks}}, {days, plural, one {# day} other {# days}} answered | {drinks, plural, other {# içki}}, {days, plural, other {# gün}} cavablanıb | {drinks, plural, other {#ドリンク}}（回答{days, plural, other {#日}}） | No limit, no "over" | HW, PZ, GL G52, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break spaces in "# içki" and "# gün". Layout only. |
| 484 | `pillar.alcohol.pattern.nonDrinker` | You told us you don't drink | Spirtli içki içmədiyinizi bildirmisiniz | お酒は飲まないとお答えいただいています | Never asks why (compliance 6.4) | HW |
| 485 | `pillar.body.bmi.name` | Weight and height | Çəki və boy | 体重と身長 | Never "BMI" on screen | HW |
| 486 | `pillar.body.bmi.status` | {value} · added {date} | {value} · əlavə olunub: {date} | {value}・{date}に追加 | Also the waist. **1 Jan 2027 (RF-296; approved by Dr. Fatima, NEEDS NATIVE REVIEW, [batch 40](native-review-batch-40.md) row 1)** | HW, PZ |
| 486a | `pillar.body.bmi.statusWith` | {value} · {detail} | {value} · {detail} | {value}・{detail} | `{detail}` is a date (a weight from the health app) or "From setup". **1 Jan 2027 (RF-296; [batch 40](native-review-batch-40.md) row 2)** | HW, PZ |
| 487 | `pillar.body.bmi.statusHidden` | Added {date} | Əlavə olunub: {date} | {date}に追加 | Also `waistToHeight.statusHidden` | PZ |
| 488 | `pillar.body.bmi.gapHeight` | Add your height in Profile | Boyunuzu Profil bölməsində əlavə edin | マイページで身長を追加してください | **Halimat:** the tab is "Me" (G38), not "Profile". AZ already says "Profil", the Me tab's AZ name, so it's right; EN may need "in Me" | GL G38 |
| 489 | `pillar.body.waistToHeight.name` | Waist | Bel ölçüsü | 腹囲 | JA 腹囲 is the term used at Japanese health checks, measured at the navel, exactly as the help line says | HW |
| 490 | `pillar.body.waistToHeight.help` | Measured around your middle, level with your belly button | Göbək səviyyəsində, belin ətrafından ölçülür | おへその高さで、お腹まわりを測ります | — | HW |
| 491 | `pillar.body.waistToHeight.status` | {waist} · added {date} | {waist} · əlavə olunub: {date} | {waist}・{date}に追加 | — | HW, PZ |
| 492 | `pillar.body.pointsHidden` | Points are hidden because you chose to hide weight numbers. | Çəki rəqəmlərini gizlətməyi seçdiyiniz üçün xallar göstərilmir. | 体重の数値を表示しない設定のため、点数は表示していません。 | — | HW |
| 493 | `pillar.mood.trend.name` | Mood check-ins | Əhval qeydləri | 気分の記録 | — | GL G18 |
| 494 | `pillar.mood.trend.status` | {count, plural, one {# check-in} other {# check-ins}} in the last 30 days | Son 30 gündə {count, plural, other {# qeyd}} | 直近30日で{count, plural, other {#回}} | Count only, never the answers | PZ |
| 495 | `pillar.mood.who5.name` | Wellbeing questions | Rifah halı sualları | 気分についての5つの質問 | **AZ hidden at launch** (WHO-5 off). JA avoids 心の健康 and メンタルヘルス (G18) | NR |
| 496 | `pillar.mood.who5.help` | 5 short statements, once a month in your weekly review | Ayda bir dəfə, həftəlik icmalda 5 qısa ifadə | 月に1回、週のふりかえりで答える5つの短い文 | — | GL G40 |
| 497 | `pillar.mood.who5.status` | Answered {date} | Cavablanıb: {date} | {date}に回答 | Date only, never a result | PZ |
| 498 | `pillar.mood.practice.name` | Your practice | Seçdiyiniz məşğələ | 心を整える時間 | JA avoids 習慣 (Extras G45) and katakana | NR |
| 499 | `pillar.mood.practice.help` | Mindful minutes, yoga, time outdoors or another practice you choose | Sakit dəqiqələr, yoqa, açıq havada vaxt və ya seçdiyiniz başqa məşğələ | 心を落ち着ける時間、ヨガ、屋外で過ごす時間など、ご自身で選んだもの | — | LOC |
| 500 | `pillar.mood.practice.status` | {days} days a week on average, last 4 weeks | Son 4 həftədə həftədə orta hesabla {days} gün | 直近4週間で週平均{days}日 | — | PZ, 200% review, 20 Dec, follow-up (Sulaman, Seima): AZ no-break space in "{days} gün". Layout only. |
| 501 | `pillar.purpose.purpose.name` | Purpose questions | Həyat məqsədi sualları | 生きがいの質問 | G19 | GL G19 |
| 502 | `pillar.purpose.purpose.help` | 2 short statements, every 3 months | Hər 3 aydan bir, 2 qısa ifadə | 3か月ごとに、短い文2つ | — | — |
| 503 | `pillar.purpose.purpose.status` | Answered {date}. Asked again in {month}. | Cavablanıb: {date}. Yenidən soruşulacaq: {month}. | {date}に回答。次回は{month}におたずねします。 | — | PZ |

### 7a.6 Health numbers (pillar-detail 10)

All **HW**. Never high, low, normal, a range or a disease name (compliance 2.2). G59-G61.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 504 | `pillar.healthNumbers.bloodPressure.name` · `.bloodSugar.name` · `.cholesterol.name` | Blood pressure · Blood sugar · Cholesterol | Qan təzyiqi · Qan şəkəri · Xolesterin | 血圧 · 血糖値 · コレステロール | G59 | HW, GL G59 |
| 505 | `pillar.healthNumbers.value` | {value} {unit} | {value} {unit} | {value} {unit} | As entered; units from config | PZ |
| 506 | `pillar.healthNumbers.measured` | Measured {date} | Ölçülüb: {date} | {date}に測定 | — | PZ |
| 507 | `pillar.healthNumbers.targetLine` | In the target range your doctor gave you: {answer} | Həkiminizin dediyi aralıqda: {answer} | 医師から言われた範囲内：{answer} | AZ drops "-dır" from the pillar-detail 17 draft: "…aralıqdadır: Xeyr" says "it is in range: No" | HW, GL G60, PZ, NR |
| 508 | `pillar.healthNumbers.askDoctor` | Ask your doctor what your target is. | Sizin üçün hansı aralığın uyğun olduğunu həkiminizdən soruşun. | どの範囲が目安になるか、医師に相談してみてください。 | **Neither says "target"**: "hədəf" and 目標 are reserved for focus (G41, G60). G61 style | HW, GL G60, G61, NR |
| 509 | `pillar.healthNumbers.addReading` | Add a reading | Nəticə əlavə edin | 数値を追加 | AZ "nəticə" (result) fits a pharmacy reading and a lab value | HW |
| 510 | `pillar.healthNumbers.addReadingA11y` | Add a reading, {number} | Nəticə əlavə edin: {number} | 数値を追加：{number} | — | PZ |
| 511 | `pillar.healthNumbers.notScored` | Not counted in your score | Balınıza daxil edilmir | スコアには含めていません | — | HW |
| 512 | `pillar.healthNumbers.addFirst` | Add a blood pressure reading. A pharmacy reading takes 2 minutes. | Qan təzyiqinizi əlavə edin. Aptekdə ölçdürmək təxminən 2 dəqiqə çəkir. | 血圧の数値を追加してください。薬局やドラッグストアで測れば、2分ほどです。 | LOC: in Japan the free machines are often in ドラッグストア. Dr. Fatima: is "pharmacy" true in Azerbaijan? | HW, LOC |
| 513 | `pillar.healthNumbers.addFromTest` | Add your {number} from a recent test. | Bu yaxınlarda verdiyiniz analizdəki {number} göstəricisini əlavə edin. | 最近の検査の{number}を追加してください。 | AZ: "göstəricisini" carries the suffix, so `{number}` stays bare and lower case ("qan şəkəri") | HW, PZ, GL G92 |
| 514 | `pillar.healthNumbers.expired` *(proposed key)* | Last added {monthYear}. Add a reading from this year. | Son dəfə əlavə olunub: {monthYear}. Son bir ildə aldığınız nəticəni əlavə edin. | 最後に追加したのは{monthYear}です。直近1年以内の数値を追加してください。 | **Sulaman:** pillar-detail 10 gives this text the key `pillar.detail.gapExpired`, but that key already says "Add a new one." so it needs its own key. **Halimat:** "this year" can be read as the calendar year, but the rule is 12 months. AZ and JA say "the last year"; EN could say "from the last 12 months" | HW, PZ, NR |
| 515 | `pillar.healthNumbers.rowA11y` | {name}. {value}. Measured {date}. In the target range your doctor gave you: {answer}. | {name}. {value}. Ölçülüb: {date}. Həkiminizin dediyi aralıqda: {answer}. | {name}。{value}。{date}に測定。医師から言われた範囲内：{answer}。 | `{value}` spoken ("128 over 82 millimetres of mercury"). AZ: "128-ə 82" would put a suffix on a number, so write "128 / 82, millimetr civə sütunu"; JA: I suggest the everyday 「上が128、下が82、ミリメートル水銀柱」, which is how people say blood pressure. **Sulaman to test both with VoiceOver and TalkBack** | HW, PZ, A11Y, NR |
| 516 | `pillar.healthNumbers.changeAnswerA11y` *(proposed key)* | Change answer | Cavabı dəyişin | 回答を変更 | pillar-detail 16.1 quotes it but gives no key | A11Y |

### 7a.7 Smoke-free (pillar-detail 11)

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 517 | `pillar.smokeFree.risesEachYear` | **Changed (1 Jan 2027, Dr. Fatima, RF-285):** Points go up at 1, 5 and 15 years after quitting. The app asks about this again about once a year. | Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır. Tətbiq təxminən ildə bir dəfə bu barədə yenidən soruşur. | やめてから1年、5年、15年の節目に、点数が上がります。これについては、1年に1回ほど、アプリの中でもう一度おたずねします。 | **Seima, 1 Jan 2027 (drafts, NEEDS NATIVE REVIEW, [batch 36](native-review-batch-36.md) row 3; meaning checked by Dr. Fatima 1 Jan):** sentence 2 is new, because the answer counts for 13 months. JA says "in the app", so nobody waits for a message. **Seima, 1 Dec 2026 (redrafted, needs native review):** AZ "keçəndə" ("when … have passed") and JA 「節目に」 ("at the milestones") both say the rise happens at those points, not continuously. AZ sentence 2 also reworded: the old "əlavə ediləcək bir şey yoxdur" read like a form; the new one says the user needn't add anything. HW resolved: points rise in steps (scoring spec 6.3), and the line is shown to everyone who quit, including 15+ years, so neither "each year" nor "over the years" is true for all. The 1, 5 and 15 follow the `smokeFree` config bands; if they change, this changes. AZ: no suffix on the numbers. Key name kept | HW |
| 518 | `pillar.smokeFree.vapeQuit` | A quit plan works for vaping too, when you're ready. | Hazır olanda tərk etmə planı elektron siqaret üçün də işləyir. | 準備ができたら、電子たばこをやめるときにも禁煙プランを使えます。 | **JA changed (Seima, 2 Dec 2026):** was 「禁煙プランは電子たばこにも使えます」, which can be read as "you can use e-cigarettes in the quit plan too", close to the "switch to vaping" message ruling 4 forbids. Now "you can use the quit plan when you stop e-cigarettes too". Meaning unchanged, so no new HW; Dr. Fatima to glance at the back-translation. **Dr. Fatima, JA:** in Japan 加熱式たばこ (IQOS and similar) is very common and **is tobacco**. 電子たばこ means liquid vapes. The onboarding answer must keep them apart | HW, GL G53, LOC |
| 519 | `pillar.smokeFree.quitBody` | When you're ready, a quit plan helps one day at a time. | Hazır olanda tərk etmə planı sizə gündən-günə kömək edəcək. | 準備ができたら、禁煙プランが1日ずつ支えます。 | No pressure | HW, GL G53 |
| 520 | `pillar.smokeFree.quitDate` | Your quit date is {date}. | Tərk etmə tarixiniz: {date}. | 禁煙開始日は{date}です。 | — | PZ |
| 521 | `pillar.smokeFree.openQuit` | Open your quit plan | Tərk etmə planınızı açın | 禁煙プランを開く | — | GL G53 |
| 522 | `pillar.smokeFree.quitDay` | Day {day} of your quit plan. | Tərk etmə planınızın {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} günü. | 禁煙プラン{day}日目です。 | AZ ordinal as row 421 | PZ, GL G53, NR |
| 523 | `pillar.smokeFree.pointsFromQuit` | **Changed again (1 Dec 2026, decision 54, F10, approved by Dr. Fatima):** Points start the day after your quit date and rise over the years after. | Xallar tərk etmə tarixinizin ertəsi günü başlayır və sonrakı illərdə artır. | 点数は禁煙開始日の翌日から入りはじめ、その後、年がたつにつれて上がっていきます。 | **F10 (Seima, 1 Dec 2026, in the app):** "the day after" = AZ "ertəsi günü", JA 「翌日から」: both say plainly "from the next day" and can't be read as "until the end of the next day" (Dr. Fatima's note). Was AZ "tarixinizdən başlayır", JA 「禁煙開始日から」. **Earlier (Seima, 1 Dec 2026 (redrafted, needs native review):** "over the years after" = AZ "sonrakı illərdə", JA 「年がたつにつれて」; neither says "every year". JA 「点数が入る」 as in row 539. Points rise in steps (scoring spec 6.3), not every year ([version scheme 2](../compliance/version-scheme-and-lawyer-pack-2026-12-01.md#2-k5-smoke-free-disclosure-scoreinfosmokefreequit)). English approved | HW |
| 523a | `pillar.smokeFree.quitDayOne` | **Changed (2 Dec 2026, HW signed by Dr. Fatima, vape quit-plan ruling 6 item 6):** Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}. | Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda başlayır. | 禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から入りはじめます。 | **Seima, 2 Dec 2026 (in the app, needs native review):** "tomorrow" was wrong between 00:00 and 04:00, so the line names the plan's day 2 and the check-in day start `{time}` (04:00 from config, `Intl`-formatted). AZ: no ending on `{time}`: "saat {time} olanda" ("when it is 04:00"), which also reads naturally aloud; "planın 2-ci günü" repeats the plan so "day 2" isn't read as the 2nd of the month. JA: no 「明日から」; 「2日目の4:00から」 names the plan's day and the time. AZ about 112 vs EN 79; JA 41 characters. **Was (1 Dec):** "…start tomorrow, after your first full day." / AZ "…sabah, ilk tam gününüz bitəndən sonra başlayır." / JA 「明日から、…最初のまる1日を終えてからのスタートです。」. **Earlier note (Seima, 1 Dec 2026 (in the app, needs native review and Dr. Fatima, HW):** sentence 1 follows row 522 with the day fixed (AZ "1-ci", no ICU needed). AZ: area name "Tütünsüz" (G11) with "sahəsi üzrə" after it, no suffix on the name; "xal" for points (G03); "sabah … başlayır" is the natural present-for-future. JA: 「禁煙プラン」 for the plan (G53), area name in 「」 (G11, never 「禁煙」 for the area); 「明日から」 opens sentence 2 as the spec asks; 「点数が入りはじめます」 as row 523; 「〜からのスタートです」 keeps it a start, not a wait. Nothing about smoking today. Length: AZ about 111 vs EN 90 (+23%); JA about 55 characters, 3-4 lines at 200% | HW, GL G11, G53, NR |
| 523b | `pillar.smokeFree.pointsStartTomorrow` | **Changed (2 Dec 2026, HW signed by Dr. Fatima):** Points start on day 2 of your quit plan, from {time}. | Xallar tərk etmə planınızın 2-ci günü, saat {time} olanda başlayır. | 点数は、禁煙プラン2日目の{time}から入りはじめます。 | **Seima, 2 Dec 2026 (in the app, needs native review):** same pattern as 523a; also shown on the plan screen (quit-plan 5.2). AZ about 66 vs EN 52; JA 26 characters. **Was (1 Dec):** "Points start tomorrow, after your first full smoke-free day." / AZ "Xallar sabah, ilk tam tütünsüz gününüz bitəndən sonra başlayır." / JA 「明日から、点数が入りはじめます。…」. **Earlier note (Seima, 1 Dec 2026 (in the app, needs native review and Dr. Fatima, HW):** replaces row 523 on day 1 only. AZ "tütünsüz gün" lower case (G54). JA 「禁煙して最初のまる1日」 rather than 「たばこを吸わずに過ごす最初の1日」, which reads like a condition the user might fail; same ending as 523a. Length: AZ about 63 vs EN 60 | HW, GL G54, NR |
| 524 | `pillar.smokeFree.tobaccoStatus.name` | Tobacco and nicotine | Tütün və nikotin | たばこ・ニコチン | — | GL G11 |
| 525 | `…tobaccoStatus.status.never` | Never used tobacco or nicotine | Heç vaxt tütün və ya nikotin istifadə etməmisiniz | たばこ・ニコチンは使ったことがない | — | HW |
| 526 | `…tobaccoStatus.status.quit` | Quit {years, plural, one {# year} other {# years}} ago | {years, plural, other {# il}} əvvəl tərk etmisiniz | {years, plural, other {#年}}前にやめた | — | HW, PZ |
| 527 | `…tobaccoStatus.status.quitUnderYear` | Quit less than a year ago | Bir ildən az əvvəl tərk etmisiniz | やめてから1年未満 | — | HW |
| 528 | `…tobaccoStatus.status.vape` | Vapes only, no tobacco | Yalnız elektron siqaret, tütün yox | 電子たばこのみ（たばこは吸わない） | See row 518 | HW, LOC, NR |
| 529 | `…tobaccoStatus.status.current` | Currently smoking | Hazırda tütün çəkirsiniz | 現在吸っている | "tütün", not "siqaret": it includes hookah (G11) | HW |
| 530 | `…tobaccoStatus.status.quitMode` | Quit plan · day {day} | Tərk etmə planı · {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün | 禁煙プラン・{day}日目 | Same as row 421 | PZ, GL G53 |
| 531 | `pillar.smokeFree.home.noOne` | Your answer: no one smokes inside your home | Cavabınız: evinizdə heç kim tütün çəkmir | 回答：家の中でたばこを吸う人はいません | **1 Dec 2026:** "Your answer:" prefix added in the app, as row 479. Seima confirmed Sulaman's AZ and JA (lower case after the AZ colon) | HW |
| 532 | `pillar.smokeFree.home.someone` | Your answer: someone smokes inside your home | Cavabınız: evinizdə kimsə tütün çəkir | 回答：家の中でたばこを吸う人がいます | F8 resolved (Dr. Fatima, 1 Dec 2026). Prefix as row 531 | HW |
| 532a | `focusIdea.smokeFree.smokeFreeHome` | Talk with the people you live with about smoking outside | Evdəkilərlə bayırda tütün çəkmək barədə danışın | 一緒に暮らす人と、たばこは家の外で吸うよう話し合う | **New (Seima, 1 Dec 2026).** One-off focus idea, shown only when the home answer is "someone" ([pillar-detail 11](../design/pillar-detail.md), weekly review 8.1). AZ "evdəkilər" (the people at home) is warm and covers non-family; "tütün", not "siqaret" (G11, includes hookah); imperative Siz like the other ideas. JA: dictionary form like the other ideas; 「一緒に暮らす人」 rather than 「家族」 (housemates may not be family); 「家の外で」 rather than a bare 「外で」. Never in notifications (focus nudge text is neutral). AZ 48 vs EN 57, JA 26 characters: fine | HW, GL G11, G41, NR |
| 532b | ~~`focusIdea.smokeFree.tellSomeone`~~ | ~~Tell someone you're staying smoke-free~~ | — | — | **Retired, not allowed (decision 62), RF-112, 18 Dec 2026.** Dr. Fatima dropped the idea for every group (#405, [weekly review 8.2](../design/weekly-review.md#82-smokefreetellsomeone-dropped-signed-by-dr-fatima-18-dec-2026-405-rf-112)): a social prompt about quitting, seen mostly by vapers and recent quitters. Deleted, not reworded; nothing replaces it. Not translated; no key in the app once Sulaman's RF-112 PR lands; don't add AZ or JA. [Batch 9](native-review-batch-9.md) row 30 closed as "idea dropped" | RETIRED |

### 7a.8 Why this matters (pillar-detail 12): HW, Dr. Fatima first

**Hold.** Dr. Fatima approves the English first (F9). I've drafted these now so she can check all three languages together. "linked to a longer, healthier life" = AZ "uzun və sağlam həyatla əlaqəlidir" (G63); JA 「健康で長生きすることと関連しています」, not 「つながる」 (see the note added to G63).

| # | Key | AZ draft | JA draft | Notes |
|---|---|---|---|---|
| 533 | `pillar.activity.why` | Gün ərzində daha çox hərəkət etmək, o cümlədən gəzmək, uzun və sağlam həyatla əlaqəlidir. Ən böyük fərq ilk bir neçə min addımdadır, sonra artım yavaşlayır, ona görə həddindən artıq çox addım lazım deyil. | 歩くことも含め、日中によく体を動かすことは、健康で長生きすることと関連しています。差が最も大きいのは最初の数千歩で、その後はゆるやかになるため、極端にたくさん歩く必要はありません。 | "fərq" / 「差」 (difference), not "fayda" / 「効果」 (effect), which would imply cause |
| 534 | `pillar.fitness.why` | Yaxşı dözümlülük və müntəzəm güc məşqləri istənilən yaşda uzun və sağlam həyatla əlaqəlidir. | 体力があり、定期的に筋トレをすることは、何歳であっても、健康で長生きすることと関連しています。 | — |
| 535 | `pillar.sleep.why` | Müntəzəm vaxtlarda təxminən 7-8 saat yatmaq uzun və sağlam həyatla əlaqəlidir. | 規則正しい時間に7〜8時間ほど眠ることは、健康で長生きすることと関連しています。 | — |
| 536 | `pillar.body.why` | Boyunuza nisbətdə bel ölçünüz və çəkiniz uzunmüddətli sağlamlıqla əlaqəlidir. 65 yaşdan sonra aralıqlar daha genişdir. | 身長に対する腹囲と体重は、長い目で見た健康と関連しています。65歳からは、範囲が広くなります。 | Eating-disorder sensitivity (G17) |
| 537 | `pillar.food.why` | Daha çox tərəvəz, meyvə, tam taxıl, paxlalılar, qoz-fındıq və balıq, daha az emal olunmuş və çox duzlu yeməklər uzun və sağlam həyatla əlaqəlidir. Biz kalori və ya porsiyanı yox, qida qruplarını sayırıq. | 野菜、果物、全粒穀物、豆、ナッツ、魚を多めに、加工食品や塩分の多い食べ物を少なめにすることは、健康で長生きすることと関連しています。数えるのは食品グループで、カロリーや量ではありません。 | No calorie or portion words (compliance 6.3) |
| 538 | `pillar.smokeFree.why` | Tütün çəkməmək uzun və sağlam həyatla ən güclü əlaqəsi olan vərdişlərdən biridir. Burada elektron siqaret də nəzərə alınır. Tərk etdikdən 1, 5 və 15 il keçəndə xallar artır. | たばこを吸わないことは、健康で長生きすることと最も強く関連している習慣のひとつです。電子たばこも、ここに含まれます。やめてから1年、5年、15年の節目に、点数が上がります。 | **Seima, 1 Dec 2026:** sentence 2 redrafted to match row 517 word for word; sentence 1 unchanged. Needs native review. **English approved in full (Dr. Fatima, 1 Dec 2026):** "Being smoke-free is the habit most strongly linked to a longer, healthier life. After quitting, the points go up at 1, 5 and 15 years." Sentence 2 replaces "the points rise each year" (scoring spec 6.3 steps). HW: follows the `smokeFree` bands. **RF-84 (Seima, 18 Dec 2026):** English replaced by Dr. Fatima's signed 14 Dec text (#323): "Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years."; the AZ/JA above (batch 13 row R1, approved by Dr. Fatima 14 Dec, #331) applied to `az.ts` / `ja.ts` on 18 Dec (#399). Still needs native review (batch 13) |
| 539 | `pillar.alcohol.why` | Daha az spirtli içki uzun və sağlam həyatla əlaqəlidir. Heç içməmək bütün xalları verir. | お酒を減らすことは、健康で長生きすることと関連しています。飲まない場合は、すべての点数が入ります。 | Avoids 満点 (exam word) |
| 540 | `pillar.mood.why` | Əksər günlərdə özünüzü yaxşı hiss etmək və özünüzə qayğı göstərməyin yollarını bilmək uzun və sağlam həyatla əlaqəlidir. Tətbiq heç vaxt əhvalınıza ad qoymur. | 多くの日を気分よく過ごし、自分をいたわる方法を持っていることは、健康で長生きすることと関連しています。アプリが気分を判定することはありません。 | AZ "yaxşı" here is an ordinary adverb, not the level word in a pill. Native: is that fine? **Seima, 1 Dec 2026:** "Çox günlər" → "Əksər günlərdə" ("most days"; no plural after "çox", and the locative was missing). Meaning unchanged |
| 541 | `pillar.familyFriends.why` | Əziz bildiyiniz insanlarla müntəzəm ünsiyyət uzun və sağlam həyatla əlaqəlidir. | 大切な人と定期的に関わることは、健康で長生きすることと関連しています。 | AZ "əziz bildiyiniz" as in the weekly review question |
| 542 | `pillar.purpose.why` | Həyatda məqsəd hissi uzun və sağlam həyatla əlaqəlidir. Araşdırmalar hələ ilkin mərhələdədir, ona görə bu sahə 3 xaldır. | 生きがいを感じていることは、健康で長生きすることと関連しています。研究はまだ初期段階のため、この項目は3点です。 | — |
| 543 | `pillar.healthNumbers.why` | Qan təzyiqinizi, qan şəkərinizi və xolesterininizi bilmək sizə və həkiminizə sağlamlığınıza qayğı göstərməyə kömək edir. Tətbiq rəqəmləri heç vaxt qiymətləndirmir: onların həkiminizin dediyi aralıqda olub-olmadığını özünüz bildirirsiniz. | 血圧・血糖値・コレステロールを知っておくと、ご自身と医師が健康を見守るのに役立ちます。アプリが数値を判断することはありません。医師から言われた範囲内かどうかは、ご自身で入力します。 | G60 |

### 7a.9 How your score works (pillar-detail 14)

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 544 | `scoreInfo.measuredCount` | {count} of 11 areas measured. | Ölçülən sahələr: {count}/11. | 11項目中{count}項目を記録済み。 | G04 pattern | PZ, GL G04 |
| 545 | `scoreInfo.measuredBuilding` | {count} of 11 areas measured. Add {missing} more to see your score. | Ölçülən sahələr: {count}/11. Balınızı görmək üçün daha {missing} sahə əlavə edin. | 11項目中{count}項目を記録済み。あと{missing}項目を追加すると、スコアが表示されます。 | — | PZ, GL G04, G06 |
| 546 | `scoreInfo.whatItIsTitle` | What the score is | Bal nədir | スコアとは | Heading | — |
| 547 | `scoreInfo.whatItIsntTitle` | What it isn't | Bal nə deyil | スコアが示さないこと | JA: a literal 「スコアではないもの」 is awkward | — |
| 548 | `scoreInfo.whatItIsnt` | **As in the app (F2, Dr. Fatima, 1 Dec 2026):** It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health. | Bu, vərdişlər balıdır, tibbi müayinə deyil. Heç bir diaqnoz qoymur və nə qədər yaşayacağınızı proqnozlaşdırmır. Sağlamlığınızla bağlı sualınız olsa, həkiminizlə danışın. | 生活習慣のスコアで、医療検査ではありません。何かを診断するものではなく、寿命を予測するものでもありません。健康について気になることがあれば、医師に相談してみてください。 | **F2.** The scan words (diaqnoz, proqnoz; 診断, 寿命, 予測) appear only as denials. If Dr. Fatima drops the lifespan clause, drop it in all three | HW, GL G61, G62 |
| 549 | `scoreInfo.addsUpTitle` | How it adds up | Bal necə toplanır | 点数の内訳 | — | — |
| 550 | `scoreInfo.addsUpLine` | Points for each area, out of 100: | Hər sahənin xalları (cəmi 100): | 各項目の点数（合計100点）： | — | GL G03 |
| 551 | `scoreInfo.extras` | Extras, like water or sunscreen, earn ticks only. They never add or take away points. | Su və ya günəşdən qoruyucu krem kimi xırda vərdişlər yalnız işarə qazandırır. Onlar heç vaxt xal artırmır və ya azaltmır. | 水分補給や日焼け止めなどの「ちょっといい習慣」は、チェックが付くだけです。点数が増えたり減ったりすることはありません。 | G45 | GL G45 |
| 552 | `scoreInfo.missingTitle` | Areas you haven't added | Əlavə etmədiyiniz sahələr | 追加していない項目 | — | GL G43 |
| 553 | `scoreInfo.minimum` | You need at least 6 to see a number. | Rəqəmi görmək üçün ən azı 6 sahə lazımdır. | スコアの数値は、6項目以上を追加すると表示されます。 | — | — |
| 554 | `scoreInfo.levelsTitle` | Levels | Səviyyələr | レベル | — | — |
| 555 | `scoreInfo.levelsLine` | On Home, each area shows a word instead of points: | Ana səhifədə hər sahə xal əvəzinə bir sözlə göstərilir: | ホームでは、各項目を点数ではなく、ことばで表示します： | G35 | GL G35 |
| 556 | `scoreInfo.level.gettingStarted` | Getting started · under 45% of the area's points | Başlanğıc · sahə xallarının 45 faizindən az | これから・この項目の点数の45%未満 | AZ "faiz" avoids a suffix on "45%" | GL G24 |
| 557 | `scoreInfo.level.good` | Good · 45% to 79% | Yaxşı · 45-79 faiz | 順調・45〜79% | — | GL G25 |
| 558 | `scoreInfo.level.great` | Great · 80% or more | Əla · 80 faiz və daha çox | とても順調・80%以上 | — | GL G26 |
| 559 | `scoreInfo.level.notAdded` | — · not added yet | — · hələ əlavə olunmayıb | —・まだ追加していません | — | GL G27 |
| 560 | `scoreInfo.evidenceTitle` | How strong the research is | Elmi əsas nə qədər güclüdür | 研究の裏付けの強さ | G98 | GL G98 |
| 561 | `scoreInfo.evidenceIntro` | Each area shows how much research links it to a longer, healthier life. It describes the studies, not you. | Hər sahədə onu uzun və sağlam həyatla əlaqələndirən araşdırmaların nə qədər olduğu göstərilir. Bu, sizi yox, araşdırmaları təsvir edir. | 各項目に、健康で長生きすることとの関連を示す研究がどれくらいあるかを表示しています。あなたではなく、研究についての説明です。 | — | HW, GL G98 |
| 562 | `scoreInfo.evidence.label` | Research: {level} | Elmi əsas: {level} | 研究の裏付け：{level} | Plain text, never a pill | PZ, GL G98 |
| 563 | `scoreInfo.evidence.strong` | Strong | güclü | 強い | **Lower case in AZ** after the colon. Must not reuse level words (F1) | HW, GL G98, NR |
| 564 | `scoreInfo.evidence.moderate` (was `.good`) | Moderate | orta səviyyəli | 中程度 | **Not "Yaxşı" or 「順調」** (G25). F1 resolved: EN is "Moderate", so AZ is "orta səviyyəli" (was "kifayət qədər") and JA stays 中程度. Confirmed in the app by Seima, 1 Dec 2026. Native: "orta" must not read as a school grade here; it only ever follows "Elmi əsas:" | HW, GL G98, NR |
| 565 | `scoreInfo.evidence.early` | Early | ilkin | 初期段階 | — | HW, GL G98 |
| 566 | `scoreInfo.evidenceMeaning.strong` (spec: `evidence.strong.meaning`; a key can't be both a string and a branch) | Many large studies over many years point the same way. | Uzun illər aparılmış çoxlu böyük araşdırma eyni nəticəni göstərir. | 長年にわたる多くの大規模研究が、同じ方向を示しています。 | — | HW |
| 567 | `scoreInfo.evidenceMeaning.moderate` | Large studies point the same way, with some open questions. | Böyük araşdırmalar eyni nəticəni göstərir, amma bəzi suallar hələ açıqdır. | 大規模研究が同じ方向を示していますが、まだわかっていない点もあります。 | — | HW |
| 568 | `scoreInfo.evidenceMeaning.early` | Fewer studies so far, so the area has fewer points. | Hələlik araşdırmalar azdır, ona görə bu sahənin xalı da azdır. | 研究がまだ少ないため、この項目の点数も少なめです。 | — | HW |
| 569 | `scoreInfo.updatesTitle` | When your score changes | Balınız nə vaxt dəyişir | スコアが変わるとき | — | — |
| 570 | `scoreInfo.updates` | Your score is calculated on your phone when you open the app and after you add something. Your first 7 days build your baseline. After that, it's compared with your last weekly review day. | Balınız tətbiqi açanda və nəsə əlavə edəndən sonra telefonunuzda hesablanır. İlk həftədə tətbiq adi vəziyyətinizi öyrənir. Bundan sonra bal son həftəlik icmal gününüzlə müqayisə olunur. | スコアは、アプリを開いたときと何かを追加したあとに、スマートフォンの中で計算されます。はじめの1週間で、ふだんの様子をつかみます。その後は、前回の週のふりかえりの日と比べます。 | "baseline" never appears in AZ or JA (G07). **Halimat:** "worked out" was flagged as an idiom in row 255; "calculated" would translate more safely | GL G07, G40, ID |
| 571 | `scoreInfo.version` | Method version {version} | Metodika versiyası: {version} | 計算方法のバージョン{version} | **1 Dec 2026:** the app ships without `{date}` in all three (Sulaman, #104); placeholders match | PZ |
| 572 | `scoreInfo.areaRow` | Up to {weight} points · Research: {level} | Ən çox {weight} xal · Elmi əsas: {level} | 最大{weight}点・研究の裏付け：{level} | AZ 2 lines at 200% | PZ, LEN, GL G98, 200% review, 20 Dec (Sulaman, Seima): AZ no-break space in "{weight} xal"; `areaRowA11y` keeps plain spaces. Layout only. 200% review, 20 Dec, follow-up (Sulaman, Seima): EN no-break space in "{weight} points"; `areaRowA11y` keeps plain spaces. Layout only. |
| 573 | `scoreInfo.areaRowA11y` | {area}. Up to {weight} points. Research: {level}. | {area}. Ən çox {weight} xal. Elmi əsas: {level}. | {area}。最大{weight}点。研究の裏付け：{level}。 | Screen reader | PZ, A11Y |
| 574 | `scoreInfo.fitnessComingSoon` | Functional test (2 points): coming soon | Funksional test (2 xal): tezliklə | 体力テスト（2点）：近日対応予定 | — | — |
| 575 | `scoreInfo.change.updated` · `scoreInfo.change.paused` | Scoring updated on {date}. · Not counted in your score right now: {area}. This area counts again once there's recent data for it. | Hesablama yeniləndi: {date}. · {area} sahəsi hazırda balınıza hesablanmır. Bu sahə üzrə təzə məlumat olanda yenidən hesablanacaq. | {date}に計算方法を更新しました。 · {area}は、今はスコアに入っていません。この項目の最近のデータがあれば、またスコアに入ります。 | Never "dropped", "lost", "expired". **`paused` changed (Seima, 19 Dec 2026, #424; draft, NEEDS NATIVE REVIEW, health wording checked by Dr. Fatima 19 Dec (back-translation)):** new English signed by Dr. Fatima, was "It comes back when new data arrives." Same verb in both sentences and as `progress.moved.newArea` (row 273): AZ "hesablanmır … yenidən hesablanacaq" (was "hesablanmır … sayılacaq"), JA 「スコアに入っていません … またスコアに入ります」 (was 「また加わります」). "Recent data" is time only: AZ "təzə məlumat" (not "son məlumat", which is `pillar.detail.latest`), JA 「最近のデータ」. No suspended, interrupted, invalid or abnormal. AZ about 115 vs EN 88 (+31%). `updated` unchanged | PZ, HW, NR |
| 575a | `scoreInfo.change.pausedHealthNumbers` | Not counted in your score right now: {area}. | {area} sahəsi hazırda balınıza hesablanmır. | {area}は、今はスコアに入っていません。 | Since 31 Dec 2026 also for Activity after "Yes" to the wheelchair question. **New (27 Dec 2026, English signed by Dr. Fatima, [rulings 5.7](../compliance/step1-rulings-2026-12-26.md#57-hiraos-check-four-answers-26-dec)):** Health numbers only, in place of `paused`. The first sentence of row 575 `paused` in AZ and JA, whose meaning Dr. Fatima has checked. No "counts again once there's recent data": after a newer "No" or "Not sure" the reading is recent, so that wouldn't be true. NEEDS NATIVE REVIEW, together with row 575: a correction there applies here too | PZ, HW, NR |
| 575b | `scoreInfo.change.pausedActivityQuestion` | Not counted in your score right now: Activity. There's one question about it. | Hərəkət sahəsi hazırda balınıza hesablanmır. Bununla bağlı bir sual var. | 活動量は、今はスコアに入っていません。これについて、質問が1つあります。 | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 9).** What changed this week | HW, GL G09 |
| 575c | `scoreInfo.change.answerQuestion` | Answer the question | Suala cavab verin | 質問に答える | **31 Dec 2026 (signed by Dr. Fatima; drafts, NEEDS NATIVE REVIEW, [batch 37](native-review-batch-37.md) row 10).** Link under row 9 | — |
| 585 | `scoreInfo.smokeFreeQuit` | **Changed (1 Dec 2026, decision 54, F10, approved by Dr. Fatima):** For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. **Sentence 3 added (2 Dec 2026, HW pre-approved, vape quit-plan ruling 6 item 1a):** If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes. | Tütün çəkənlər üçün bu sahə tərk etmə gününə qədər, o gün də daxil olmaqla, 0 xal verir. Ertəsi gündən etibarən xalların bir hissəsini verir. Tərk etmə tarixindən 1, 5 və 15 il keçəndə xal daha da artır. Son 7 günün ən azı 3 günündə tütün çəkildiyi qeyd olunsa, bu dəyişənə qədər sahə yenə 0 xal verir. | たばこを吸う人の場合、この項目は禁煙開始日の当日まで0点です。翌日から点数の一部が入り、1年、5年、15年たつと、さらに増えます。直近7日のうち3日以上たばこを吸ったと記録された場合は、その状況が変わるまで、また0点になります。 | **Sentence 3 (Seima, 2 Dec 2026, in the app, needs native review and Dr. Fatima's back-translation check):** the condition for `pointsPaused` (row 633), so it must ship first or together. AZ "Son 7 günün ən azı 3 günündə" ("on at least 3 of the last 7 days") keeps endings off the numbers; "tütün çəkildiyi qeyd olunsa" is passive like the English "is reported", so it names no one; "bu dəyişənə qədər" = "until that changes". JA 「直近7日のうち3日以上」 and 「吸ったと記録された場合」 (reported, not judged); 「その状況が変わるまで、また0点」. Smokers only, as the English: no vaper version (a vaper goes back to 3). AZ now about 285 vs EN 235; JA about 105 characters, 5-6 lines at 200% on How your score works. **F10 (Seima, 1 Dec 2026, in the app):** translated as Dr. Fatima asked, by meaning: "0 up to and including the quit date, points from the next day". A literal "until the day after" (AZ "ertəsi günədək", JA 「翌日まで」) could be read as "0 until the end of the next day", so: AZ "tərk etmə gününə qədər, o gün də daxil olmaqla" + "Ertəsi gündən etibarən"; JA 「禁煙開始日の当日まで」 + 「翌日から」. Was AZ "tərk etmə tarixinədək … Həmin tarixdən etibarən", JA 「禁煙開始日まで … その日から」. AZ now about 205 vs EN 170. **Earlier (Seima, 1 Dec 2026 (draft, needs native review and Dr. Fatima's back-translation check):** AZ "tütün çəkənlər" (G11: covers hookah, not vapes, matching "people who smoke"); AZ splits into 3 sentences so no sentence starts with a digit; "tərk etmə tarixinədək" puts the suffix on "tarix", not a number. JA 禁煙開始日 as row 520. Length: AZ about 190 characters vs EN 160 (+20%); JA fine. Third line of the Smoke-free row on How your score works (pillar-detail 14.3). General method text, never the user's state. Keep "people who smoke" (not "smoke or vape": vaping scores 3). The 1, 5 and 15 follow the `smokeFree` config bands; if they change, this changes. AZ: no suffix on the numbers | HW, LEN |

**Length (LEN) at 200% text, AZ on 360 x 800:** rows 382, 396, 403, 405, 439, 440, 448 and 572 run 50-90% over the English. They all wrap and none truncates, but Malik should screenshot Fitness and strength, Health numbers and Mood area detail, plus the How your score works group headings, in AZ (pillar-detail 22, test 29).

---

## 8. Weekly review

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 276 | `weeklyReview.week.wentWell` | What went well | Step 1 heading | 24 | — | — | — |
| 277 | `weeklyReview.week.stepsDays` | Steps: 5 of 7 days over 8,000 | Line | 40 | `{days}`, `{steps}` from `Intl` | Over 8,000 steps on 5 of 7 days | PZ, 200% review, 20 Dec (Sulaman, Seima): AZ no-break spaces in "{count} gün" and "{steps} addımdan çox", so "çox" never sits alone on a line; it can still break before "{steps}". Layout only. |
| 278 | `weeklyReview.week.alcoholFreeDays` | 3 alcohol-free days | Line | 30 | `{count, plural, …}` | 3 alcohol-free days this week | HW (in-app only, never in notifications) |
| 279 | `weeklyReview.week.noticedTitle` | One thing we noticed | Heading | 24 | — | — | — |
| 280 | `weeklyReview.insight.sleepAlcohol` | You slept 40 minutes longer on alcohol-free nights. | Insight template | wrap | `{minutes}` | — | HW (correlation must not read as a health claim), NR |
| 281 | `weeklyReview.week.focusResult` | Your focus: walk after lunch · 4 of 5 days | Focus result | wrap | Action on its own line from the focus library; `{done}`, `{target}` | Your focus · 4 of 5 days, then the action on the next line ("Walk after lunch") | PZ (action pasted mid-sentence in lower case) |
| 282 | `weeklyReview.week.firstWeek` | Your first week · here's your baseline | Step 1, first week | 40 | — | Your first week · Here's your baseline | GL G07 |
| 283 | `weeklyReview.week.quiet` | A quiet week. That's okay. | Step 1, no data | 30 | — | — | — |
| 284 | `weeklyReview.week.smokeFreeDays` | Smoke-free days: 6 of 7 | Step 1, quit mode | 30 | `{count}` | — | GL G54 |
| 285 | `weeklyReview.q.conversationDays` | On how many days did you have a real conversation with someone you care about? | Question, everyone | wrap | Stepper 0-7 | — | NR (translator note: "real" means a meaningful talk, not small talk) |
| 286 | `weeklyReview.q.inPersonOrPhone` | Mostly in person or by phone? | Follow-up, two buttons | 40 | Buttons `inPerson`, `byPhone` (new) | Mostly in person, or by phone or video? | new (buttons), PZ |
| 287 | `weeklyReview.q.strengthDays` | On how many days did you do strength exercise? | Question | wrap | Stepper 0-7 | — | — |
| 288 | `weeklyReview.q.sittingHours` | On a typical day, how many hours did you sit outside work? | Question, everyone | wrap | Half-hour stepper; decimals from `Intl` | On a typical day, how many hours did you sit, not counting work? | PZ ("outside work" reads as "outdoors"), NR |
| 289 | `weeklyReview.q.screenHours` | How many hours of TV or videos? | Follow-up | wrap | As above | And how many hours of TV or videos? | — |
| 290 | `weeklyReview.q.cigarettes` | Roughly how many cigarettes a day this week? | Smokers not in quit mode | wrap | JA counter 本 | About how many cigarettes a day this week? | HW |
| 291 | `weeklyReview.q.quitOffer` | You're smoking less. Want a quit plan? | Soft offer | wrap | — | You're smoking less than last time. Would a quit plan help? | GL G53, HW |
| 292 | `weeklyReview.q.missedDays` | Any days we missed? | Fewer than 4 check-ins | 30 | — | Fill in other days this week? | TONE ("missed" is on the scan list; "we" is unclear) |
| 293 | `weeklyReview.monthly.intro` | Five quick questions about the last two weeks. | WHO-5 intro | wrap | — | 5 quick questions about the last 2 weeks. | TONE (numerals), LIC (items and answers "At no time … All of the time" from the validated translation) |
| 294 | `weeklyReview.quarterly.groups` | Are you part of a club, team, volunteer group, class or community that meets regularly? | Quarterly | wrap | — | — | LOC (JA 町内会, サークル; AZ mosque or religious groups are a "community"), LEN |
| 295 | `weeklyReview.typicalDay.title` | Your typical day | First review only | 24 | — | — | — |
| 296 | `weeklyReview.typicalDay.sitting` | Mostly sitting | Option | 30 | — | — | — |
| 297 | `weeklyReview.typicalDay.onFeet` | Mostly on my feet | Option | 30 | — | Mostly standing or walking | ID ("on my feet") |
| 298 | `weeklyReview.typicalDay.physical` | Physically hard work | Option | 30 | — | — | — |
| 299 | `weeklyReview.typicalDay.shift` | Shift or night work | Option | 30 | — | — | — |
| 300 | `weeklyReview.typicalDay.notWorking` | Not working right now | Option | 30 | — | — | — |
| 301 | `weeklyReview.goal.title` | One goal for next week | Step 5 title | 30 | — | Your focus for next week | GL G41 (goal vs focus) |
| 302 | `weeklyReview.goal.keep` | Keep this week's goal | Option | 30 | — | Keep this week's focus | GL G41 |
| 303 | `weeklyReview.goal.otherArea` | Choose another area | Option | 30 | — | — | GL G04 |
| 304 | `weeklyReview.goal.save` | Save my week | Primary | 20 | — | Save and finish | PZ (AZ and JA literal versions are odd) |
| 305 | `weeklyReview.goal.closing` | See you next [Sunday]. | Closing line | 30 | `{weekday, select, sun {…} mon {…} … }` in each language | — | PZ, NR (AZ "Gələn bazar günü görüşərik") |

---

## 9. Family, quit mode, paywall, Me, Need help

### Family tab and invites

**Superseded for F10 (Seima, 22 Dec 2026).** The current keys and English are in [family.md 13](../design/family.md#13-strings); AZ and JA are in [batch 17](native-review-batch-17.md). Not used any more: `family.buddy.activityStep` (307), `family.buddy.cheerA11yLabel` (308, now `family.cheer.title`), `family.cheer.heartA11yLabel` (318, now `family.cheer.heart`), `home.family.noBuddy` (247, now `family.intro`), `home.family.invite` (248, now `family.inviteButton`). `home.family.cheer` (246) is now the received cheer; the button is `family.cheer.button`. Later: `family.share.steps` (312, Part 2), `family.invite.planCovers` (320, F14).

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 306 | `family.title` | Family | Screen title (own key, not `tabs.family`) | 20 | — | — | GL G37 |
| 307 | `family.buddy.activityStep` | Reached her step goal today | Buddy row line | 40 | — | Reached the step goal today | PZ (gendered pronoun) |
| 308 | `family.buddy.cheerA11yLabel` | (Cheer button) | Screen reader | — | `{name}` | Cheer {name} | new, NAME |
| 309 | `family.inviteButton` | Invite a buddy | Button (same text as Home; own key) | 24 | — | — | GL G65, LEN |
| 310 | `family.share.title` | What I share | Settings heading | 24 | — | — | GL G69 |
| 311 | `family.share.score` | Score | Toggle | 20 | — | Your score | GL G02 |
| 312 | `family.share.steps` | Steps | Toggle | 20 | — | — | — |
| 313 | `family.share.checkInDone` | Check-in done | Toggle | 20 | — | Check-in done today | GL G39 |
| 314 | `family.share.focusProgress` | Focus progress | Toggle | 20 | — | — | GL G41 |
| 315 | `family.cheer.wellDone` | Well done | Preset cheer | 20 | — | — | GL G68, NR (register) |
| 316 | `family.cheer.keepGoing` | Keep going | Preset cheer | 20 | — | — | GL G68, NR |
| 317 | `family.cheer.thinkingOfYou` | Thinking of you | Preset cheer | 20 | — | — | GL G68, NR |
| 318 | `family.cheer.heartA11yLabel` | a heart | Preset; screen reader | — | — | Send a heart | new |
| 319 | `family.invite.received` | Leyla invited you to be health buddies | Receiver's screen | wrap | `{name}` | — | GL G64, NAME, NR |
| 320 | `family.invite.planCovers` | Leyla's family plan covers you | Invite screen, family plan | wrap | `{name}` | {name}'s family plan includes you | GL G71, NAME (AZ rewrite without a suffix) |
| 321 | `family.invite.pending` | Waiting for Murad | Pending invite | 30 | `{name}` | Waiting for Murad to accept | NAME (AZ "Cavab gözlənilir · {name}") |
| 322 | `family.invite.shareMessage` | (not in spec) | Text that goes with the link in WhatsApp, Telegram, LINE, SMS | wrap | `{name}`, `{link}` | Join me on To-the-100, and we can support each other: {link} | new, NAME, NR |

### Quit mode

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 323 | `quitPlan.setup.when` | When do you want to stop? | Setup 1 | 40 | — | When would you like to stop? | — |
| 324 | `quitPlan.setup.triggers` | What usually makes you want to smoke? | Setup 2 | wrap | — | — | — |
| 325 | `quitPlan.trigger.coffee` | Coffee | Chip | 16 | — | Coffee or tea | LOC (in Azerbaijan, tea with a cigarette is the usual pairing) |
| 326 | `quitPlan.trigger.afterMeals` | After meals | Chip | 16 | — | — | — |
| 327 | `quitPlan.trigger.stress` | Stress | Chip | 16 | — | — | — |
| 328 | `quitPlan.trigger.friends` | With friends | Chip | 16 | — | — | — |
| 329 | `quitPlan.trigger.alcohol` | Alcohol | Chip | 16 | — | Drinking alcohol | — |
| 330 | `quitPlan.trigger.driving` | Driving | Chip | 16 | — | — | — |
| 331 | `quitPlan.setup.price` | Price of a pack | Setup 3, optional | 30 | `{amount}` local currency | Price of a pack (optional) | LOC (JA 1箱) |
| 332 | `quitPlan.screen.daysSmokeFree` | Days smoke-free | Big number label | 24 | `{count}` | Smoke-free days | GL G54 |
| 333 | `quitPlan.screen.moneySaved` | money saved | Label | 24 | `{amount}` from `Intl` currency | Money saved | TONE (sentence case) |
| 334 | `quitPlan.screen.cravingHelp` | Craving help | Button | 24 | — | — | GL G56, ID |
| 335 | `quitPlan.craving.logTrigger` | Log what triggered it | After breathing, optional | 30 | — | What made you want to smoke? | ID ("triggered" is jargon), PZ |
| 336 | ~~`quitPlan.screen.tellBuddy`~~ | ~~Tell a buddy you're quitting?~~ | **Retired (decision 62, 2 Dec 2026):** the buddy prompt is dropped for good because smoking is never shareable (quit-plan Q4). Not translated; no key in the app; don't add AZ or JA | — | — | — | RETIRED |
| 337 | ~~`quitPlan.share.dayLine`~~ | ~~Quit plan day 12~~ | **Retired (decision 62, 2 Dec 2026):** smoking is never shareable, so a buddy never sees the quit plan. Not translated; no key in the app | — | — | — | RETIRED |
| 338 | `quitPlan.timeline.*` | (recovery timeline, not quoted) | Public health content | wrap | — | — | HW, NR (not counted) |

Rows 323-338 are the old sketch. The build uses the date flow below; triggers, pack price, money saved, craving help, the timeline and the buddy prompt are "Later" (quit-plan 14) and have no keys yet.

### Quit plan: date flow, plan screen, change and stop (quit-plan.md 12, 2 Dec 2026, in the app)

Source: [quit-plan.md](../design/quit-plan.md) section 12 (Halimat), HW lines signed by Dr. Fatima ([vape quit-plan ruling 6](../compliance/vape-quit-plan-ruling-2026-12-02.md)). All AZ and JA drafts by Seima, 2 Dec 2026, **need native review**. Rows 421 (`home.areas.quitPlanDay`), 520 (`quitDate`), 521 (`openQuit`) and 522 (`quitDay`) are now in the app with the drafts given there; 523a, 523b, 518 (JA) and 585 changed above.

Conventions for this block:
- `{product}` is `vape` (vape is the only product) or `smoke` (any tobacco, heated tobacco included). JA: vaper branches say 電子たばこ, never 加熱式たばこ. AZ: "elektron siqaret", the onboarding word (batch 2 row 100), not "Veyp".
- `{day}` is a `selectordinal` in all three languages so the AZ ending follows the number (G53); EN and JA use only `other`, so they read exactly as Halimat's English. Sulaman: pass `day` as a number. The AZ endings are allow-listed in `packages/core-i18n/src/checks/allowList.ts`.
- `{date}` and `{time}` come formatted; AZ never puts an ending on them (a colon or a noun goes first).
- JA quit date = 「禁煙開始日」 (row 520) and the plan = 「禁煙プラン」 (G53) for everyone, vapers included: they are names. Lines only a vaper sees say 電子たばこ outright, and no line pairs 電子たばこ with 禁煙 as a means.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 632 | `home.areas.quitPlanDayA11yLabel` | {area}. Quit plan, day {day} | {area}. Tərk etmə planı, {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün | {area}。禁煙プラン、{day}日目 | Screen reader for the Home pill (row 421) | PZ, A11Y, GL G53 |
| 633 | `pillar.smokeFree.pointsPaused` | Points are paused for now. They come back by themselves after a few smoke-free days. | Xallar hələlik fasilədədir. Bir neçə tütünsüz gündən sonra öz-özünə geri qayıdır. | 点数は今、一時的に止まっています。たばこを吸わない日が何日かあると、自然に戻ります。 | Smokers, 3+ slip days in 7. **Ships only with row 585 sentence 3** (K5). AZ "fasilədədir" (is on pause) rather than "dayandırılıb" (someone stopped it); "öz-özünə" = by themselves. JA 「何日かあると」, not 「続くと」: the days needn't be in a row (3-of-7 window). No count, no blame | HW, GL G54, NR |
| 634 | `pillar.smokeFree.pointsPausedVape` | Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days. | Tütünsüz sahəsi üzrə xallarınız hələlik başlanğıc səviyyəsinə qayıdıb. Bir neçə elektron siqaretsiz gündən sonra öz-özünə yenə artır. | 「たばこなし」の点数は今、はじめの点数に戻っています。電子たばこを吸わない日が何日かあると、自然にまた上がります。 | Vapers back to 3 (never 0). Area name with a noun after it (AZ) and in 「」 (JA), G11. AZ about 135 vs EN 118 | HW, GL G11, G107, LEN, NR |
| 635 | `pillar.smokeFree.quitDayOneVape` | Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}. | Tərk etmə planınızın 1-ci günü. Tütünsüz sahəsi üzrə xallarınız planın 2-ci günü, saat {time} olanda artır. | 禁煙プラン1日目です。「たばこなし」の点数は、2日目の{time}から上がります。 | Pattern of 523a with "go up" (artır / 上がります) | HW, PZ, GL G11, G53 |
| 636 | `pillar.smokeFree.pointsFromQuitVape` | Your Smoke-free points stay as they are until your quit date. From the next day, they go up. | Tütünsüz sahəsi üzrə xallarınız tərk etmə tarixinizə qədər olduğu kimi qalır. Ertəsi gündən isə artır. | 「たばこなし」の点数は、禁煙開始日までは今のままです。翌日から上がります。 | Setup and area detail ahead. "Ertəsi gündən" / 「翌日から」 as row 523, so "the next day" can't be read as "until the end of it" | HW, GL G11, NR |
| 637 | `pillar.smokeFree.pointsUpTomorrowVape` | Your Smoke-free points go up on day 2 of your quit plan, from {time}. | Tütünsüz sahəsi üzrə xallarınız tərk etmə planınızın 2-ci günü, saat {time} olanda artır. | 「たばこなし」の点数は、禁煙プラン2日目の{time}から上がります。 | Pattern of 523b | HW, PZ, GL G11 |
| 638 | `quitPlan.setup.title` | {product, select, vape {When do you want to stop vaping?} other {When do you want to stop smoking?}} | vape: Elektron siqareti nə vaxt tərk etmək istəyirsiniz? · other: Tütün çəkməyi nə vaxt tərk etmək istəyirsiniz? | vape: 電子たばこをやめる日を、いつにしますか？ · other: たばこをやめる日を、いつにしますか？ | AZ "tütün", not "siqaret" (G11: hookah and heated tobacco users get this branch). JA "which day shall it be" is softer than a literal 「いつやめたいですか」 | PZ, GL G107 |
| 639 | `quitPlan.setup.helper` | Pick a day that feels right. You can change it later. | Özünüzə uyğun bir gün seçin. Sonra dəyişə bilərsiniz. | ご自身に合う日を選んでください。あとから変更できます。 | — | — |
| 640 | `.setup.today` · `.tomorrow` · `.anotherDay` · `.anotherDayHelper` | Today · Tomorrow · Another day · Up to 2 weeks from today | Bu gün · Sabah · Başqa gün · Bu gündən etibarən 2 həftəyə qədər | 今日 · 明日 · 別の日 · 今日から2週間先まで | Answer buttons; each shows its date under it, so "Tomorrow" is never ambiguous at 02:00 | — |
| 641 | `.setup.datesA11y` | {count, plural, one {# date below} other {# dates below}} | Aşağıda {count, plural, one {# tarix} other {# tarix}} var | 下に{count, plural, other {#日分}}の日付があります | Screen reader only. AZ noun stays singular after a number | PZ, A11Y |
| 642 | `.setup.chooseFirst` · `.confirm` | Choose a day first. · Set my quit date | Əvvəlcə bir gün seçin. · Tərk etmə tarixini təyin edin | 先に日にちを選んでください。 · 禁煙開始日を決める | AZ button drops "my" (Siz imperative, G75) | — |
| 643 | `.setup.savedToast` · `.saveError` | Your quit plan is set. · Couldn't save your quit date. Try again. | Tərk etmə planınız hazırdır. · Tərk etmə tarixi yadda saxlanılmadı. Yenidən cəhd edin. | 禁煙プランを設定しました。 · 禁煙開始日を保存できませんでした。もう一度お試しください。 | — | GL G53 |
| 644 | `quitPlan.change.title` · `.current` | Change your quit date · Your quit date now: {date} | Tərk etmə tarixinizi dəyişin · Hazırkı tərk etmə tarixiniz: {date} | 禁煙開始日の変更 · 現在の禁煙開始日：{date} | JA title as a noun phrase (button `changeDate` is the verb) | PZ |
| 645 | `.change.restartNote` | {product, select, vape {Your day count starts again from the new date. The vape-free days you've had stay in your check-ins.} other {… The smoke-free days you've had stay in your check-ins.}} | Günlərin sayı yeni tarixdən yenidən başlayır. İndiyədək elektron siqaretsiz / tütünsüz keçən günləriniz gündəlik qeydlərinizdə qalır. | 日数は新しい日付から数えなおします。これまでに電子たばこを / たばこを吸わなかった日は、今日のチェックの記録に残ります。 | "starts again", never "reset" or "lost". AZ about 135 vs EN 115 | PZ, LEN, GL G39, G54, G108 |
| 646 | `.change.pointsRestart` | {product, select, vape {Your Smoke-free points go back to where they started until the day after your new quit date.} other {Smoke-free points start again the day after your new quit date.}} | vape: Tütünsüz sahəsi üzrə xallarınız başlanğıc səviyyəsinə qayıdır və yeni tərk etmə tarixinizin ertəsi günündən yenidən artır. · other: Tütünsüz sahəsi üzrə xallar yeni tərk etmə tarixinizin ertəsi günü yenidən başlayır. | vape: 「たばこなし」の点数は、いったんはじめの点数に戻り、新しい禁煙開始日の翌日から、また上がります。 · other: 「たばこなし」の点数は、新しい禁煙開始日の翌日から、また入りはじめます。 | Vaper branch reordered in AZ and JA ("go back, then go up from the day after") because a literal "until the day after" (ertəsi gününə qədər / 翌日まで) can be read as "until the end of the next day" (row 585 note). Same facts | HW, PZ, GL G11 |
| 647 | `.change.confirm` · `.savedToast` | Save new date · Quit date changed. | Yeni tarixi yadda saxlayın · Tərk etmə tarixi dəyişdirildi. | 新しい日付を保存する · 禁煙開始日を変更しました。 | — | — |
| 648 | `quitPlan.title` · `.startsOn` · `.dayHero` · `.quitDateLine` | Your quit plan · Starts {date} · Day {day} · Quit date: {date} | Tərk etmə planınız · Başlanğıc: {date} · {day, selectordinal, one {#-ci} few {#-cü} many {#-cı} other {#-cu}} gün · Tərk etmə tarixi: {date} | 禁煙プラン · {date}に始まります · {day}日目 · 禁煙開始日：{date} | Hero capped at 1.5x; AZ "120-ci gün" fits (quit-plan 8). JA title without 「あなたの」 (unnatural) | PZ, GL G53 |
| 649 | `quitPlan.freeDays` · `.freeDaysHelper` | {product, select, vape {{count, plural, … # vape-free days so far}} other {{count, plural, … # smoke-free days so far}}} · Counted from your daily check-in. | İndiyədək elektron siqaretsiz / tütünsüz günlər: {count, plural, one {#} other {#}} · Gündəlik qeydlərinizə əsasən sayılır. | これまでに電子たばこを / たばこを吸わなかった日：{count, plural, other {#日}} · 今日のチェックの回答から数えています。 | Colon pattern as the weekly review rows, so no ending on the number. Shown only when count ≥ 1 | PZ, GL G54, G108, G39 |
| 650 | `quitPlan.howTitle` · `.how.checkIn` | How your plan works · {product, select, vape {From your quit date, your daily check-in asks “Vape-free today?”} other {… asks “Smoke-free today?”}} | Planınız necə işləyir · Tərk etmə tarixinizdən etibarən gündəlik qeyddə bu sual olacaq: “Bu günü elektron siqaretsiz / tütünsüz keçirdiniz?” | プランのしくみ · 禁煙開始日からは、今日のチェックで「今日は電子たばこを / たばこを吸わずに過ごせましたか？」とおたずねします。 | Quotes the check-in question exactly (rows 660 and G54). AZ “ ”, JA 「」 | PZ, GL G39, G54, G107 |
| 651 | `.how.everyDay` | Your check-in asks every day. Answering takes a few seconds. | Gündəlik qeyddə bu sual hər gün olur. Cavab vermək bir neçə saniyə çəkir. | 今日のチェックで毎日おたずねします。答えるのは数秒で終わります。 | Day N | GL G39 |
| 652 | `.how.slips` | {product, select, vape {If you slip, tap “I slipped”. Your plan carries on, and every vape-free day still counts.} other {… every smoke-free day still counts.}} | Bir az çəksəniz, “Bir az çəkdim” düyməsinə toxunun. Planınız davam edir və elektron siqaretsiz / tütünsüz keçən hər gün yenə də sayılır. | 吸った日があれば、「少し吸いました」をタップしてください。プランはそのまま続きます。電子たばこを / たばこを吸わなかった日は、どの日もちゃんと数に入ります。 | Button name exactly as G55. JA avoids 「吸ってしまったら」 (guilt, G55). AZ "çəkmək" covers vaping (ruling 4). AZ about 150 vs EN 110 | HW, PZ, GL G55, LEN, NR |
| 653 | `quitPlan.support` | For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor. | Tərk etmək üçün kömək, o cümlədən nikotin plastırı və ya saqqızı barədə əczaçı və ya həkiminizlə danışın. | やめるためのサポートは、ニコチンパッチやガムのことも含めて、薬剤師や医師に相談してみてください。 | "nicotine replacement" as plain product types (patch, gum): AZ not "nikotin əvəzedici terapiya" (terapiya is banned), JA not 「ニコチン置換療法」 (療法, Dr. Fatima Q5). No brand, no strength, nothing about buying nicotine vapes. 「やめるための」 rather than 「禁煙の」 so it reads for vapers too. **Dr. Fatima:** check that naming patch and gum stays signposting, as she suggested for JA | HW, LOC, NR |
| 654 | `quitPlan.changeDate` · `.stopLink` | Change quit date · Stop the quit plan | Tərk etmə tarixini dəyişin · Tərk etmə planını dayandırın | 禁煙開始日を変更する · 禁煙プランを終了する | JA 終了 (neutral end), not 中止 (sounds like giving up) or やめる (would clash with "quit") | GL G53 |
| 655 | `quitPlan.stop.title` · `.body` | Stop your quit plan? · {product, select, vape {Your quit date is removed and the daily Vape-free question stops. …} other {… the daily Smoke-free question stops. You can start a new plan any time.}} | Tərk etmə planınız dayandırılsın? · Tərk etmə tarixiniz silinəcək və gündəlik elektron siqaret / Tütünsüz sualı artıq verilməyəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz. | 禁煙プランを終了しますか？ · 禁煙開始日は削除され、毎日の電子たばこ / たばこについての質問も終わります。新しいプランはいつでも始められます。 | AZ title pattern of row 615 ("…silinsin?"). JA "the question about (e-)cigarettes" instead of quoting it | PZ |
| 656 | `.stop.confirm` · `.keep` | Stop the plan · Keep my plan | Planı dayandırın · Plan qalsın | プランを終了する · プランを続ける | AZ "Plan qalsın" as row 616 "Hesab qalsın" | — |
| 657 | `.stop.question` | {product, select, vape {Are you vape-free and smoke-free now?} other {Are you smoke-free now?}} | vape: Hazırda elektron siqaretsiz və tütünsüz yaşayırsınız? · other: Hazırda tütünsüz yaşayırsınız? | vape: 今、電子たばこもたばこも吸わずに過ごせていますか？ · other: 今、たばこを吸わずに過ごせていますか？ | Positive question so "Bəli" / 「はい」 can't be misread (a negative "çəkmirsiniz?" makes yes/no ambiguous). Vaper branch asks about both (Dr. Fatima 3d) | HW, PZ, GL G54, G107 |
| 658 | `.stop.yes` · `.yesHelper` · `.no` · `.noHelper` | Yes, keep my quit date · The daily question stops. Your quit date stays {date}. · No, not right now · Your quit date is removed. You can start a new plan any time. | Bəli, tərk etmə tarixim qalsın · Gündəlik sual artıq verilməyəcək. Tərk etmə tarixiniz dəyişmir: {date}. · Xeyr, hələlik yox · Tərk etmə tarixiniz silinəcək. İstədiyiniz vaxt yeni plana başlaya bilərsiniz. | はい、禁煙開始日はそのままにする · 毎日の質問は終わります。禁煙開始日は{date}のままです。 · いいえ、今はまだ · 禁煙開始日は削除されます。新しいプランはいつでも始められます。 | Same tone for both answers. AZ colon before `{date}` | PZ |
| 659 | `.stop.toast` · `.keptToast` | Quit plan stopped. · Your quit date is kept. | Tərk etmə planı dayandırıldı. · Tərk etmə tarixiniz saxlanıldı. | 禁煙プランを終了しました。 · 禁煙開始日はそのままです。 | — | GL G53 |
| 660 | `checkIn.smokeFree.questionVape` · `.questionVapeYesterday` | Vape-free today? · Vape-free yesterday? | Bu günü elektron siqaretsiz keçirdiniz? · Dünəni elektron siqaretsiz keçirdiniz? | 今日は電子たばこを吸わずに過ごせましたか？ · 昨日は電子たばこを吸わずに過ごせましたか？ | G107. AZ 39 vs EN 16 (+140%): 2 lines on card E at 200%. JA 22 characters | GL G107, LEN, NR |
| 661 | `checkIn.smokeFree.slippedReplyVape` | That's okay. Every vape-free day still counts. | Eybi yoxdur. Elektron siqaretsiz keçən hər gün yenə də sayılır. | 大丈夫です。電子たばこを吸わなかった日は、ちゃんと記録に残っています。 | Same as the G55 reply with G108 | HW, GL G55, G108 |
| 662 | `weeklyReview.week.vapeFreeDays` | {count, plural, one {# vape-free day this week} other {# vape-free days this week}} | Bu həftə elektron siqaretsiz günlər: {count, plural, one {#} other {#}} | 今週電子たばこを吸わなかった日：{count, plural, other {#日}} | Pattern of `smokeFreeDays` | PZ, GL G108 |

### Export my data (other-screens "Export my data", PD4, 2 Dec 2026, in the app)

All AZ and JA are AI drafts (Seima) and need native review.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 663 | `me.privacy.export.row` | Export my data | Məlumatlarınızı ixrac edin | データを書き出す | Siz imperative without "my"; replaces row 354 | LEGAL |
| 664 | `me.privacy.export.helper` | One file with the information the app keeps about you. | Tətbiqin sizin haqqınızda saxladığı məlumatlar bir faylda. | アプリが保存している、あなたについての情報を1つのファイルにまとめます。 | Not "everything" (Dr. Fatima H2) | LEGAL, NR |
| 665 | `me.privacy.export.notProtected` | When you share or save the file, the app no longer protects it. Anyone who has the file can read it. | Faylı paylaşdıqda və ya yadda saxladıqda tətbiq onu artıq qorumur. Fayl kimdə olsa, onu oxuya bilər. | ファイルを共有したり保存したりすると、アプリによる保護はなくなります。ファイルを持っている人は誰でも中身を読めます。 | PD4 notice, always shown on the row; AZ ~100 chars vs EN 99 | HW, LEGAL, NR |
| 666 | `me.privacy.export.preparing` | Preparing your file… | Faylınız hazırlanır… | ファイルを準備しています… | Announced once | — |
| 667 | `me.privacy.export.failed` | Your file couldn't be prepared. Nothing was changed. | Faylınızı hazırlamaq mümkün olmadı. Heç nə dəyişmədi. | ファイルを準備できませんでした。何も変更されていません。 | "Heç nə dəyişmədi" as in the delete failure lines | LEGAL |
| 668 | `me.privacy.export.authReason` | Confirm it's you to export your data. | Məlumatlarınızı ixrac etmək üçün kimliyinizi təsdiqləyin. | データを書き出すには、ご本人であることを確認してください。 | System prompt: Android title; iOS Touch ID / passcode | NR |
| 669 | `me.privacy.export.linkWords` | export your data | məlumatlarınızı ixrac edin | データを書き出して | Must be inside rows 593 and 627, exactly once | PZ |
| 669a | `me.privacy.export.sleepSyncNote` | sleep_sync: whether your account has this night's sleep times. 0 = nothing to send, 1 = a change is waiting to be sent, 2 = your account may not have these times yet. | sleep_sync: bu gecənin yuxu vaxtlarının hesabınızda olub-olmadığını göstərir. 0 = göndəriləcək heç nə yoxdur, 1 = göndərilməyi gözləyən dəyişiklik var, 2 = bu vaxtlar hələ hesabınızda olmaya bilər. | sleep_sync：この夜の寝た時間と起きた時間が、アカウントにあるかどうかを示します。0 = 送るものはありません。1 = 送信を待っている変更があります。2 = これらの時間は、まだアカウントにない可能性があります。 | **1 Jan 2027 (RF-224; drafts, NEEDS NATIVE REVIEW, [batch 39](native-review-batch-39.md)).** In the exported file, not on a screen. `sleep_sync` is the name of a column and stays as it is | NR |

### Paywall

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 339 | `paywall.title` | Get more from To-the-100 | Title | 34 | — | — | GL G01 (AZ: inflect a noun, not the brand) |
| 340 | `paywall.benefit.unlimitedLogs` | Unlimited photo and voice logging | Benefit | wrap | — | — | GL G49 |
| 341 | `paywall.benefit.insights` | Personal insights in your weekly review | Benefit | wrap | — | — | GL G40 |
| 342 | `paywall.benefit.familyPlan` | Family plan for up to 5 people | Benefit (family plan only) | wrap | `{count}` | — | GL G71 |
| 343 | `paywall.staysFree` | Your score, check-ins and buddies stay free. | Plain line | wrap | — | — | — |
| 344 | `paywall.plan.yearly` | Yearly | Plan option | 20 | — | — | GL G72 |
| 345 | `paywall.plan.perMonth` | $3.25 a month | Under yearly | 20 | `{price}` from the store, per currency | — | PZ, LIC (store price strings) |
| 346 | `paywall.plan.monthly` | Monthly | Plan option | 20 | — | — | — |
| 347 | `paywall.plan.familyYearly` | Family yearly | Plan option | 20 | — | — | GL G71 |
| 348 | `paywall.plan.familyMonthly` | Family monthly | Plan option | 20 | — | — | GL G71 |
| 349 | `paywall.startFreeMonth` | Start free month | Primary | 24 | — | Start your free month | GL G73 |

### Me tab

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 350 | `settings.plan.summary` | Plus · renews 28 Dec | Under the name | 30 | `{date}` from `Intl` | Plus · Renews on 28 Dec | GL G70, PZ |
| 351 | `settings.section.profile` | Profile and goals | Section | 30 | — | — | — |
| 352 | `settings.section.plan` | Plan and family | Section | 30 | — | — | GL G72 |
| 353 | `settings.section.privacy` | Privacy and data | Section | 30 | — | — | — |
| 354 | ~~`settings.privacy.export`~~ | ~~export my data~~ | **Retired (2 Dec 2026):** replaced by `me.privacy.export.row` (row 663). Not translated | — | — | — | RETIRED |
| 355 | `settings.privacy.delete` | delete my account | Row | 30 | — | Delete my account | TONE (sentence case) |
| 356 | `settings.section.notifications` | Notifications | Section | 30 | — | — | — |
| 357 | `settings.notifications.showDetails` | Show details in notifications | Toggle (notifications spec) | 36 | — | — | N, HW |
| 358 | `settings.section.connected` | Connected data | Section | 30 | — | — | — |
| 359 | `settings.connected.fix` | Fix connection | Button | 20 | — | — | — |
| 360 | `settings.section.method` | Method and sources | Section | 30 | — | — | — |
| 361 | `settings.section.language` | Language and units | Section | 30 | — | — | — |
| 362 | `settings.section.help` | Help and contact | Section | 30 | — | — | — |
| 363 | `settings.delete.confirmTitle` | Delete everything? | Delete step 1. **Replaced (Round 20):** the key in the app is `me.privacy.deleteAccount.title`, "Delete your account?" (row 610) | 30 | — | Delete your account? | LEGAL |

### AI consent and Me → Privacy and data: consent ruling keys (in the app, 1 Dec 2026)

Source: Halimat's final English ([other-screens, "Consent ruling copy"](../design/other-screens.md#consent-ruling-copy-halimat-30-nov-2026)) and my drafts in [consent-ruling-strings.md](consent-ruling-strings.md). Rows 576-584 are new. **All are in `en.ts`, `az.ts` and `ja.ts`** (Sulaman added the keys in #89; Seima pasted AZ and JA on 1 Dec 2026). Status: `seima-reviewed`, **needs a native legal reader** in both languages, and counsel per market. Nothing here is native-approved.

| # | Key | English | AZ (in app) | JA (in app) | Notes | Flags |
|---|---|---|---|---|---|---|
| 576 | `aiConsent.statement` | By tapping “Agree and continue”, I agree that To-the-100 sends my meal photos, voice recordings, text I type for reading and lab reports, which can show health information, to {AI_VENDOR_NAME} to be read, as described above. | “Razıyam, davam edin” düyməsinə toxunmaqla To-the-100 tətbiqinin yemək şəkillərimi, səs yazılarımı, oxunmaq üçün yazdığım mətni və analiz cavablarımı (bunlarda sağlamlıq məlumatlarım görünə bilər) yuxarıda deyildiyi kimi oxunmaq üçün {AI_VENDOR_NAME} şirkətinə göndərməsinə razılıq verirəm. | 「同意して続ける」をタップすると、上記のとおり、To-the-100が食事の写真、音声の録音、読み取り用に入力したテキスト、検査結果の用紙（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。 | Brackets cover the whole list. Sticky footer: AZ 8-10 lines at 200% | LEGAL, HW, LEN, NR |
| 577 | `aiConsent.statementCheckbox` | I agree that To-the-100 sends my meal photos, … which can show health information, to {AI_VENDOR_NAME} to be read, as described above. | To-the-100 tətbiqinin yemək şəkillərimi, … (bunlarda sağlamlıq məlumatlarım görünə bilər) … {AI_VENDOR_NAME} şirkətinə göndərməsinə razıyam. | 上記のとおり、To-the-100が…（いずれも健康情報が含まれる場合があります）を、読み取りのために{AI_VENDOR_NAME}に送ることに同意します。 | Per market (on for Azerbaijan), so all 3 languages. AZ counsel to confirm (AZ lawyer question 7) | LEGAL, HW, LEN, NR |
| 578 | `aiConsent.tickBoxError` | Tick the box to continue. | Davam etmək üçün xanaya işarə qoyun. | 続けるには、チェックを入れてください。 | Matches `onboarding.consent.tickBoxError` | LEGAL |
| 578a | `aiConsent.countryChanged` | You changed your country, so we're asking you again. Until you agree, AI reading is off. | Ölkənizi dəyişdiniz, ona görə razı olub-olmadığınızı yenidən soruşuruq. Razılıq verənə qədər süni intellektlə oxuma söndürülmüş qalır. | お住まいの国を変更したため、同意するかどうかをあらためておたずねしています。ご同意いただくまで、AIによる読み取りはオフのままです。 | On the AI agreement, above its text, after a change of country. RF-172, 2 Jan 2027. NEEDS NATIVE REVIEW, [batch 51](native-review-batch-51.md) | LEGAL |
| 578b | `me.privacy.country.confirmAiReading` | AI reading will turn off too. We'll ask you again the next time you use it. | Süni intellektlə oxuma da söndürüləcək. Ondan növbəti dəfə istifadə etmək istəyəndə razı olub-olmadığınızı yenidən soruşacağıq. | AIによる読み取りもオフになります。次に使うときに、同意するかどうかをあらためておたずねします。 | Window "Change your country?", second paragraph, only while AI reading is on. RF-172, 2 Jan 2027. NEEDS NATIVE REVIEW, [batch 51](native-review-batch-51.md) | LEGAL |
| 578c | `me.privacy.aiReadingPaused` | AI reading is paused too. If you agree to the health agreement, it turns on again. | Süni intellektlə oxuma da müvəqqəti dayandırılıb. Sağlamlıq məlumatları üzrə razılıq mətnini qəbul etsəniz, süni intellektlə oxuma yenidən açılacaq. | AIによる読み取りも一時停止しています。健康情報の同意文に同意すると、またオンになります。 | Under the AI reading row in Me while health information is paused. RF-170, 2 Jan 2027. NEEDS NATIVE REVIEW, [batch 54](native-review-batch-54.md) | LEGAL, HW, LEN |
| 578d | `me.privacy.aiReadingPausedUpdate` | AI reading is paused too. | Süni intellektlə oxuma da müvəqqəti dayandırılıb. | AIによる読み取りも一時停止しています。 | The same place, when this app is too old for the health agreement. First sentence of 578c. NEEDS NATIVE REVIEW, [batch 54](native-review-batch-54.md) | LEGAL |
| 579 | `me.privacy.healthData` | Health information for your score | Balınız üçün sağlamlıq məlumatları | スコアに使う健康情報 | Row label | LEGAL, GL G02 |
| 580 | `me.privacy.healthDataHelper` | Used only to build your score and suggestions. | Yalnız balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunur. | スコアと提案をつくるためだけに使います。 | Same words as `onboarding.consent.pointUse` | LEGAL, HW |
| 581 | `me.privacy.healthOff.title` | Turn off use of your health information? | Sağlamlıq məlumatlarınızdan istifadə söndürülsün? | 健康情報の利用をオフにしますか？ | Same pattern as `aiOff.title` | LEGAL |
| 582 | `me.privacy.healthOff.body` | **Changed (1 Dec 2026, Dr. Fatima's ruling, decision 51; interim):** Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can turn this back on in Me. | **Redrafted, not yet in `az.ts`** (Sulaman to paste): Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Məlumat paylaşdığınız insanlar balınızı görməyəcək. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Bunu Profil bölməsində yenidən aça bilərsiniz. | **Redrafted, not yet in `ja.ts`** (Sulaman to paste): スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。共有している相手にも、スコアは表示されなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、またオンにできます。 | **Seima, 1 Dec 2026 (needs native legal reader):** AZ uses the passive "oxunmayacaq" to avoid "tətbiq … tətbiqindən"; "{healthApp} tətbiqindən" keeps the brand bare (G86, G87). AZ "Məlumat paylaşdığınız insanlar", not "Yaxınlar" (G37 keeps that for the tab). Sentences 3-4 reuse the old in-app wording. Length: AZ about 330 characters vs EN 300; JA about 150. Dialog scrolls at 200%. LEGAL resolved for internal builds only: the "Delete my account" sentence is removed, because that row doesn't exist until F15 and the dialog must not point to a missing row. **No build goes to anyone outside the team (decision 42) until F15 ships and row 586 replaces this one.** `{healthApp}` = Apple Health / Health Connect, no AZ suffix. Spec: [other-screens, Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026) | LEGAL, HW, PZ, LEN, GL G38, G40, G101 |
| 583 | `me.privacy.healthOff.aiLine` | AI reading of photos and voice will turn off too. | Şəkil və səsin süni intellektlə oxunması da söndürüləcək. | AIによる写真・音声の読み取りもオフになります。 | Uses the row name (G91). AZ changed from my draft "sönəcək" to match the body | LEGAL, GL G91 |
| 584 | `me.privacy.healthOff.confirm` · `.cancel` | Turn off · Keep on | Söndürün · Açıq saxlayın | オフにする · オンのままにする | G95 | GL G95 |
| 584a | `me.privacy.healthOff.answersDiffer` | We have different answers from you about using your health information. To be safe, we've turned this off. What you've already saved stays, but isn't used for your score or suggestions. You can delete it, or turn this back on, in Me. | Sağlamlıq məlumatlarınızdan istifadə barədə bir-birindən fərqli cavablarınız var. Hər ehtimala qarşı bu istifadəni söndürdük. Artıq saxladıqlarınız qalır, amma balınızı hesablamaq və sizə təkliflər hazırlamaq üçün istifadə olunmur. Profil bölməsində onları silə və ya bu istifadəni yenidən aça bilərsiniz. | 健康情報の利用について、いただいた回答の中に、内容の異なるものがありました。念のため、健康情報の利用をオフにしました。すでに保存した記録はそのまま残りますが、オフの間は、スコアや提案に使われません。マイページから、保存した記録を削除することも、健康情報の利用をまたオンにすることもできます。 | **Added 27 Dec 2026 (RF-226).** One-time dialog on Home with `common.ok`, no title ([other-screens](../design/other-screens.md)). English approved by the founder and Dr. Fatima, 27 Dec. True for one phone and for several, so it names no phone and no number of answers. AZ not "sizdən fərqli cavablar": it can mean "answers different from yours". JA third sentence 「オフの間は、…使われません」: Dr. Fatima's change, 27 Dec, so that it isn't read as a lasting promise ([batch 32](native-review-batch-32.md)). Length: AZ about 30% longer than EN; the dialog scrolls at 200% | LEGAL, HW, LEN, NR, GL G38 |

### Me → Privacy and data: deleting health information (decision 51, 1 Dec 2026)

Source: Halimat's English draft ([other-screens, Health-off and deleting](../design/other-screens.md#health-off-and-deleting-health-information-decision-51-1-dec-2026)), **checked and changed by Dr. Fatima on 1 Dec 2026** ([compliance 3.3, ruling of 1 Dec 2026](../compliance/compliance.md#33-consent-matrix)). Built in F15. English approved for the **phone-only beta**; the words "from this phone" (rows 588, 595) and rows 582/586 must change before any hosted backend. Still LEGAL: counsel per market (EU Q28, Japan Q23, Azerbaijan Q17). AZ and JA: **drafted by Seima on 1 Dec 2026**, status `seima-reviewed`, **needs a native legal reader in both languages**; nothing is native-approved. Rows 587-597 are in the app; row 586 (`bodyWithDelete`) added to all three language files by Seima on 1 Dec 2026.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 586 | `me.privacy.healthOff.bodyWithDelete` | Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from {healthApp}. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me. | **In `az.ts` (Seima, 1 Dec 2026):** Balınız, sahələrin səviyyələri, həftəlik icmal və sağlamlıq göstəriciləri söndürüləcək, {healthApp} tətbiqindən addım və yuxu məlumatları da artıq oxunmayacaq. Məlumat paylaşdığınız insanlar balınızı görməyəcək. Artıq saxladıqlarınız bu telefonda qalır, amma istifadə olunmur. Profil bölməsində onları silə və ya bunu yenidən aça bilərsiniz. | **In `ja.ts` (Seima, 1 Dec 2026):** スコア、各項目のレベル、週のふりかえり、健康の数値はオフになり、{healthApp}から歩数と睡眠のデータを読み込むこともなくなります。共有している相手にも、スコアは表示されなくなります。すでに保存した記録はこのスマートフォンに残りますが、使われることはありません。マイページから、保存した記録を削除することも、またオンにすることもできます。 | **Seima, 1 Dec 2026 (draft, needs native legal reader):** first three sentences identical to row 582. "delete it": AZ "onları" agrees with the plural "saxladıqlarınız"; JA repeats 「保存した記録」 because a bare 「これ」 could point to the setting. Approved (Dr. Fatima's wording). Health-off dialog from F15; replaces row 582. **Added to `en.ts`, `az.ts`, `ja.ts` (Seima, 1 Dec 2026)**, English verbatim from other-screens; `{healthApp}` identical in all three. Sulaman: switch the dialog in `PrivacySection.tsx` (TODO there) and update `healthOffPromise.test.tsx`, `aiConsentScreens.test.tsx` and `health-off-promise.yaml`. Length: AZ about 340 vs EN 305 characters, JA about 165; dialog scrolls at 200%. Status `seima-reviewed`, needs a native legal reader (AZ and JA) | LEGAL, HW, PZ, LEN, NR |
| 587 | `me.privacy.deleteHealth.row` · `.rowHelper` | Delete my health information · Your account and settings stay. | Sağlamlıq məlumatlarınızı silin · Hesabınız və ayarlarınız qalır. | 健康情報を削除する · アカウントと設定は残ります。 | **Seima:** AZ row is a Siz imperative (G75) without "my": "məlumatlarımı silin" mixes persons. Length AZ 31 vs EN 28, fine. Approved. Privacy and data row and helper | LEGAL |
| 588 | `me.privacy.deleteHealth.title` · `.intro` | Delete your health information? · This deletes your health information from this phone. Your account stays, so you can keep using the app. | Sağlamlıq məlumatlarınız silinsin? · Bu, sağlamlıq məlumatlarınızı bu telefondan silir. Hesabınız qalır, ona görə tətbiqdən istifadəyə davam edə bilərsiniz. | 健康情報を削除しますか？ · この操作で、健康情報がこのスマートフォンから削除されます。アカウントは残るので、アプリは引き続きお使いいただけます。 | **Seima:** title follows the `healthOff.title` pattern ("söndürülsün?"). AZ title 34 vs EN 31. "from this phone" = "bu telefondan" / 「このスマートフォンから」: change with the English before any hosted backend. Approved for the phone-only beta. "From this phone" changes before any hosted backend | LEGAL, HW |
| 589 | `me.privacy.deleteHealth.deletedTitle` · `.keptTitle` | What's deleted · What stays | Nələr silinir · Nələr qalır | 削除されるもの · 残るもの | **Seima:** headings, header role. Approved. Step 1 headings | — |
| 590 | `me.privacy.deleteHealth.deleted.answers` · `.logs` · `.numbers` · `.fromHealthApp` · `.tobacco` · `.history` · `.wheelchair` · `.focusAndWhy` | Your answers from check-ins, weekly reviews and other questions · Meals, activities and extras you logged · Health numbers, lab reports, waist and weight you added · Steps, sleep and other data copied from {healthApp} · Your tobacco answers and your quit plan · Your score history and focus history · Your answer about using a wheelchair · Your main focus and what you want to stay healthy for | Gündəlik qeydlərdə, həftəlik icmallarda və digər suallarda verdiyiniz cavablar · Qeyd etdiyiniz yeməklər, fəaliyyətlər və xırda vərdişlər · Əlavə etdiyiniz sağlamlıq göstəriciləri, analiz cavabları, bel ölçüsü və çəki · {healthApp} tətbiqindən köçürülmüş addım, yuxu və digər məlumatlar · Tütünlə bağlı cavablarınız və tərk etmə planınız · Balınızın və həftəlik hədəflərinizin tarixçəsi · Təkərli kreslodan istifadə barədə cavabınız · Ən çox yaxşılaşdırmaq istədiyiniz şey və sağlam qalmaq istəməyinizin səbəbi | 今日のチェック、週のふりかえり、その他の質問への回答 · 記録した食事、活動、ちょっといい習慣 · 追加した健康の数値、検査結果の用紙、腹囲、体重 · {healthApp}から取り込んだ歩数・睡眠などのデータ · たばこに関する回答と禁煙プラン · これまでのスコアと週ごとの目標の履歴 · 車いすの使用についての回答 · いちばん良くしたいことと、何のために健康でいたいか | **Seima, 1 Dec 2026 (draft, needs native review):** same order as the English in this cell; display order per other-screens 2. Glossary: G39, G40, G45, G92, G53, G41, G64. **`.focusAndWhy`:** "main focus" is the onboarding answer, not this week's focus, so AZ and JA echo the onboarding questions the user answered (AZ `mainFocus.title` "Ən çox nəyi yaxşılaşdırmaq istərdiniz?" and "Sağlam qalmaq sizin üçün nəyə görə vacibdir?"; JA 「いちばん良くしたいこと」「何のために健康でいたいですか」) instead of "hədəf" / 「目標」, which G41 reserves for the weekly focus. AZ avoids "məqsəd" (the Purpose area, G19). `.history` "focus history" = the weekly focus, so it does use G41. `.wheelchair` matches onboarding ("təkərli kreslo" since 31 Dec 2026, 「車いす」). JA 「取り込んだ」 for "copied", also in rows 591 and 592. Length: AZ `.focusAndWhy` about 75 vs EN 53 (+42%), `.answers` about 80 vs 62; plain list text, wraps. **Changed (Dr. Fatima):** `.numbers` adds lab reports; `.wheelchair` and `.focusAndWhy` are new (wheelchair use is disability, so health data; main focus can say "Quit smoking" or "Drink less"; the why can be free text or voice). Order: after `.tobacco`, before `.history`. Step 1 list, noun phrases, no full stop | LEGAL, HW, PZ, GL G41, G53 |
| 591 | `me.privacy.deleteHealth.kept.account` · `.profile` · `.settings` · `.choices` · `.healthApp` | Your account, and your paid plan if you have one. Deleting doesn't cancel it. · Your birth year, sex, height and typical day · Your settings, reminders and buddies · A record of what you agreed to and turned off. We keep it to show we followed your choices. · Everything in {healthApp}. We only delete our copy. | Hesabınız və varsa, ödənişli tarifiniz. Silmək tarifinizi ləğv etmir. · Doğum iliniz, cinsiniz, boyunuz və adi gününüz · Ayarlarınız, xatırlatmalarınız və sağlamlıq yoldaşlarınız · Nəyə razılıq verdiyinizin və nəyi söndürdüyünüzün qeydi. Seçimlərinizə əməl etdiyimizi göstərmək üçün onu saxlayırıq. · {healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik. | アカウントと、ご利用中の有料プラン。削除しても、有料プランは解約されません。 · 生まれた年、性別、身長、ふだんの1日 · 設定、お知らせ、仲間 · 同意したことと、オフにしたことの記録。ご希望どおりに対応したことを示すために保管します。 · {healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。 | **Seima, 1 Dec 2026 (draft, needs native legal reader):** `.account` repeats "tarif" / 「有料プラン」 instead of "it", so "cancel" can't be read as the account. AZ "ödənişli tarif" (G72) can't be confused with "tərk etmə planı" (G53). `.profile` uses the onboarding labels (Doğum ili, Cins, Adi gününüz; 生まれた年, 性別, ふだんの1日). JA reminders = 「お知らせ」 as in onboarding. `.choices` JA 「ご希望どおりに対応した」 for "followed your choices"; LEGAL wording for counsel. **MF-03 (12 Dec):** `.profile` drops its second sentence until Me has a Profile row (Dr. Fatima) and, as a single noun phrase, its full stop (Halimat; Seima confirmed AZ/JA). **Changed (Dr. Fatima):** `.account` says "paid plan" so it isn't read as the quit plan in the list above (AZ "tarif", G72); `.profile` names exactly what stays (wheelchair moved to deleted); `.choices` no longer claims a legal duty we haven't confirmed per market | LEGAL, HW, PZ, GL G72 |
| 591a | `me.privacy.deleteHealth.kept.settingsNoBuddies` | Your settings and reminders | Ayarlarınız və xatırlatmalarınız | 設定とお知らせ | In place of `.settings` (row 591) until Family is on. **1 Jan 2027 (RF-299; signed by Dr. Fatima, NEEDS NATIVE REVIEW, [batch 40](native-review-batch-40.md) row 3)** | LEGAL |
| 592 | `me.privacy.deleteHealth.restartLine` | **Changed again (decision 58, Round 20 words, Dr. Fatima 9.5 item 2):** Your score will start again from the beginning. The app will copy sleep from {healthApp} again from now on, and steps from the next full day, starting at midnight. To stop that, turn off health information first. | **In `az.ts` (Seima, Round 20):** Balınız əvvəldən formalaşmağa başlayacaq. {healthApp} tətbiqindən yuxu məlumatları bundan sonra, addım məlumatları isə gecə yarısından başlayan növbəti tam gündən etibarən yenidən köçürüləcək. Bunu istəmirsinizsə, əvvəlcə sağlamlıq məlumatlarından istifadəni söndürün. | **In `ja.ts` (Seima, Round 20):** スコアはもう一度はじめから計算されます。{healthApp}から、睡眠のデータは今から、歩数のデータは次の午前0時からの分を、再び取り込みます。これを止めたい場合は、先に健康情報の利用をオフにしてください。 | **Seima, Round 20 (draft, needs native review):** two time points kept apart, as Dr. Fatima asks: sleep "bundan sonra" / 「今から」, steps "gecə yarısından başlayan növbəti tam gündən etibarən" / 「次の午前0時からの分」. No word for "tomorrow" ("sabah", 「明日」): between 00:00 and 03:59 it points to the wrong day. AZ "gecə yarısı" (midnight) rather than "saat 00:00" (reads like a technical log); JA 「午前0時」 is the everyday form (「深夜0時」 also fine; native to choose). JA 「からの分」 = "the part from" (the steps counted from that midnight), so it can't be read as "start reading at midnight but take the whole earlier day". Length: AZ about 270 vs EN 215 (+26%), JA about 120. Step 1 only while health is on; at 200% it wraps to about 8 lines in AZ, which is fine on a scrolling screen. **Previous wording, before decision 58 (Seima, 1 Dec 2026, after #112):** "from now on" = AZ "bundan sonra" (Sulaman's draft, confirmed: it reads as "after this deletion", which is what decision 53 means; was "bu gündən etibarən"). JA 「今後の」 (was Sulaman's 「これ以降の」, and before that 「今日以降の」): 「これ以降」 put a second 「これ」 in the line next to 「これを止めたい場合は」, with two different things meant. **Earlier notes (Seima, 1 Dec 2026, draft, needs native review):** AZ avoids "sıfırdan" (could read as "your score is 0") and "Başlanğıc" (the level word, G24); "formalaşmaq" echoes "Balınız formalaşır" (G06). "turn off health information" uses the dialog's own words (`healthOff.title`) so users find the setting. Length AZ about 210 vs EN 175. **Changed (Dr. Fatima):** says plainly what comes back and how to stop it. "From today on" matches Hirao's F15 plan 5.2 (`healthImportSince`, no re-import of past days). Step 1, only while health information is on | HW, PZ |
| 593 | `me.privacy.deleteHealth.exportLine` · `.undoLine` | To keep a copy, export your data first. · This can't be undone. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. · Bunu geri qaytarmaq mümkün deyil. | 控えを残したい場合は、先にデータを書き出してください。 · この操作は取り消せません。 | **Seima:** link text = AZ "məlumatlarınızı ixrac edin", JA 「データを書き出して」 (export = "ixrac" / 「書き出す」, as in onboarding `rights`). Approved. Export line only once Export exists; "export your data" is a link | LEGAL |
| 594 | `me.privacy.deleteHealth.continue` · `.cancel` | Continue · Cancel | Davam edin · Ləğv edin | 次へ · キャンセル | **Seima:** G75; Cancel as in the app today. AZ buttons 11 and 9 characters. Approved. Step 1 footer | — |
| 595 | `me.privacy.deleteHealth.confirmTitle` · `.confirmBody` · `.confirm` · `.keep` | Delete your health information now? · It's deleted from this phone straight away. This can't be undone. · Delete · Keep it | Sağlamlıq məlumatlarınız indi silinsin? · Məlumatlar bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil. · Silin · Silməyin | 健康情報を今すぐ削除しますか？ · このスマートフォンからすぐに削除されます。この操作は取り消せません。 · 削除する · 残しておく | **Seima:** "Keep it": AZ "Saxlayın" alone can also mean "Stop", and "Yadda saxlayın" means "Save", so I used "Silməyin" ("Don't delete"), clear for older users; native to choose between it and "Qalsın". JA 「残しておく」. Approved for the phone-only beta. Step 2 dialog | LEGAL |
| 596 | `me.privacy.deleteHealth.working` · `.doneTitle` · `.doneBody` · `.doneOffLine` · `.done` | Deleting your health information… · Your health information is deleted · Your account and settings are still here. You can start adding again whenever you like. · Your score stays off. You can turn it back on in Me. · Done | Sağlamlıq məlumatlarınız silinir… · Sağlamlıq məlumatlarınız silindi · Hesabınız və ayarlarınız yerindədir. İstədiyiniz vaxt yenidən məlumat əlavə etməyə başlaya bilərsiniz. · Balınız hələlik söndürülüb. Onu Profil bölməsində yenidən aça bilərsiniz. · Hazırdır | 健康情報を削除しています… · 健康情報を削除しました · アカウントと設定はそのまま残っています。いつでも、また記録をはじめられます。 · スコアはオフのままです。マイページから、またオンにできます。 · 完了 | **Seima:** Done button = G75 ("Hazırdır", 「完了」). "start adding again" = JA 「また記録をはじめられます」 (「追加をはじめる」 is unnatural). Approved. Working and done states | — |
| 597 | `me.privacy.deleteHealth.failedTitle` · `.failedBody` · `.retry` · `.notNow` | Your health information wasn't deleted · Something stopped it, and nothing was changed. You can try again. · Try again · Not now | Sağlamlıq məlumatlarınız silinmədi · Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz. · Yenidən cəhd edin · İndi yox | 健康情報は削除されませんでした · 何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。 · もう一度試す · あとで | **Seima:** no blame, no "xəta" / 「エラー」. Retry as in the app; Not now = G74. Approved, true only with the one-transaction rule (other-screens). Failed state; never "error" | — |

The health-first intro (decision 44, consent-ruling-strings section 4) is **not** in the app: no key exists and Halimat hasn't written the English.

### App lock (F15, decision 52, 1 Dec 2026)

Source: Halimat's English ([other-screens, App lock under Me](../design/other-screens.md)). **All in `en.ts`, `az.ts` and `ja.ts`** (Seima, 1 Dec 2026). Status `seima-reviewed`, needs native review. **Key change:** the spec's `me.privacy.appLock` (row) is `me.privacy.appLock.row` in code, because one key can't be both a string and the parent of `.helper` (same pattern as `deleteHealth.row`). Sulaman: use `.row`. It also keeps the key apart from the test ID `me.privacy.appLock`.

| # | Key | English | AZ (in app) | JA (in app) | Notes | Flags |
|---|---|---|---|---|---|---|
| 600 | `appLock.title` | To-the-100 is locked | To-the-100 kilidlidir | To-the-100はロックされています | Heading. AZ "kilidlidir" (state), not "kilidlənib" (sounds like someone just did it); brand bare (G86) | GL G104 |
| 601 | `appLock.unlock` | Unlock | Kilidi açın | ロックを解除する | Primary button, full width. AZ Siz imperative (G75); JA dictionary form like the other buttons. Must not be confused with G79 ("Unlock" is forbidden for payment) | GL G104 |
| 602 | `appLock.stillLocked` | Still locked. Tap Unlock to try again. | Hələ də kilidlidir. Yenidən cəhd etmək üçün “Kilidi açın” düyməsinə toxunun. | まだロックされています。もう一度試すには、「ロックを解除する」をタップしてください。 | Button name quoted exactly as row 601. No blame, no count. AZ about 78 vs EN 38 (+105%): it wraps to 3 lines at 200%, under the title; check the button still sits on the first screen at 360 x 800 | LEN, NR |
| 603 | `appLock.needsScreenLock` | To use app lock, first set up a screen lock on your phone. | Tətbiq kilidindən istifadə etmək üçün əvvəlcə telefonunuzda ekran kilidi quraşdırın. | アプリのロックを使うには、先にスマートフォンの画面ロックを設定してください。 | Under the toggle. AZ about 85 vs EN 58 (+47%) | GL G104, G105, LEN |
| 604 | `appLock.turnedOffNotice` | App lock is off because this phone has no screen lock now. You can turn it on again in Me after you set one up. | Bu telefonda artıq ekran kilidi olmadığı üçün tətbiq kilidi söndürülüb. Ekran kilidini quraşdırandan sonra onu Profil bölməsində yenidən aça bilərsiniz. | このスマートフォンに現在、画面ロックが設定されていないため、アプリのロックはオフになっています。画面ロックを設定したあと、マイページから、またオンにできます。 | One-time dialog with `common.ok`. "now" = AZ "artıq" (no longer), JA 「現在」. "Me" = "Profil bölməsində" / 「マイページから」 as in rows 591, 596. AZ "söndürülüb" as in row 596. AZ about 150 vs EN 113 | GL G95, G104, G105, LEN |
| 605 | `me.privacy.appLock.row` | App lock | Tətbiq kilidi | アプリのロック | Row label in Privacy and data; status G95 | GL G104 |
| 606 | `me.privacy.appLock.helper` | Asks for your phone's screen lock when you open the app, or come back after 1 minute away. | Tətbiqi açanda və ya ondan çıxıb ən azı 1 dəqiqə sonra qayıdanda telefonunuzun ekran kilidini istəyir. | アプリを開いたときや、1分以上離れてから戻ったときに、スマートフォンの画面ロックを求めます。 | It locks at exactly 60 s (decision 52), so AZ "ən azı 1 dəqiqə" and JA 「1分以上」 say "1 minute or more", which is exact. "1 minute" is literal text tied to `appLockGraceSeconds`; if the constant changes, all three change. AZ about 103 vs EN 88 | GL G105, LEN |
| 607 | `common.ok` | OK | Oldu | OK | **New shared key.** AZ "Oldu" (the usual acknowledgement in Azerbaijani apps); not "OK" (G75 bans it as an AZ button) and not "Bəli" (that's "Yes" to a question). JA 「OK」 is what Japanese system dialogs use. Only for one-line acknowledgements; a dialog with a choice uses verbs | GL G106, NR |

### Me → Privacy and data: deleting the account (F15, 1 Dec 2026)

Source: **Halimat's final English** ([other-screens section 3](../design/other-screens.md#3-delete-my-account-f15), Round 19, key table at the end), **signed off by Dr. Fatima** ([F15 checklist 9.5](../compliance/f15-consent-checklist.md#95-round-20-sign-off-account-delete-text-halimats-revision-other-screens-section-3-approved-with-one-wording-change), Round 20: HW done; **every line LEGAL until counsel answers L6**). All rows below are in `en.ts`, `az.ts` and `ja.ts` (Seima, Round 20). Rows 610-619 were Sulaman's draft (#112); changed lines are marked. Rows 620-631 are new. Status `seima-reviewed`, **needs a native legal reader in both languages**. **When shown:** phone-only builds use the plain keys; `introSignedIn`, `confirmBodySignedIn`, `doneBodySignedIn`, `deleted.account`, `deleted.buddies`, `unknownTitle` and `unknownBody` are signed-in only and leave the team only after G3; `familyPayerLine` and `deleted.family` wait for Family; `exportLine` waits for the Export my data screen. **`deleted.people` is retired** (it was never in `en.ts` and nothing in `apps/mobile` uses it): replaced by `deleted.buddies` + `deleted.family`. Row 363 (`settings.delete.confirmTitle`, "Delete everything?") is replaced by row 610 `.title`.

| # | Key | English | AZ (in app) | JA (in app) | Notes | Flags |
|---|---|---|---|---|---|---|
| 610 | `me.privacy.deleteAccount.row` · `.title` · `.intro` | Delete my account · **Changed:** Delete your account? · **Changed (phone only):** This deletes everything To-the-100 has saved on this phone. Afterwards, the app starts again from the welcome screen. | Hesabınızı silin · **Changed:** Hesabınız silinsin? · **Changed:** Bu, To-the-100 tətbiqinin bu telefonda saxladığı hər şeyi silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır. | アカウントを削除する · **Changed:** アカウントを削除しますか？ · **Changed:** この操作で、To-the-100がこのスマートフォンに保存したデータがすべて削除されます。そのあと、アプリは最初の画面からはじまります。 | **Seima, Round 20:** title follows `confirmTitle` ("silinsin?" / 「削除しますか？」) without "indi" / 「今すぐ」. Intro names no account (G2: phone only). "the welcome screen": no AZ word for it reads naturally ("salamlama ekranı" is a calque; "başlanğıc" is the level word G24), so AZ says "as when you first opened it"; JA 「最初の画面」. "To-the-100 tətbiqinin" keeps the brand bare (G86). Length: AZ intro about 125 vs EN 117 | LEGAL, NR |
| 611 | `.storeNotice` | **Changed:** Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in {store} first. | **Changed:** Hesabınızı silmək ödənişli tarifinizi ləğv etmir. Ödənişi dayandırmaq üçün əvvəlcə tarifi {store} vasitəsilə ləğv edin. | **Changed:** アカウントを削除しても、有料プランは解約されません。お支払いを止めるには、先に{store}で解約してください。 | `{store}` is the **purchase store** (RevenueCat), shown only when both plan and store are known. AZ keeps "{store} vasitəsilə" (no suffix on the brand, G86; "{store} mağazasında" doubles "store"). "first" = "əvvəlcə" / 「先に」. "tarif" G72 | LEGAL, PZ, GL G72 |
| 612 | `.storeApple` · `.storeGoogle` · `.manageSubscription` | App Store · Google Play · **Changed:** Open subscriptions in {store} | App Store · Google Play · **Changed:** {store} abunəliklərini açın | App Store · Google Play · **Changed:** {store}のサブスクリプションを開く | **Seima, Round 20:** link text; `{store}` is **this phone's** store (link rule). The suffix sits on "abunəlik" (izafet), not on the brand. "abunəliklər" / 「サブスクリプション」 name the store's own page (Google Play AZ "Abunəliklər"; Apple JA 「サブスクリプション」; Google Play JA says 「定期購入」, native to check whether one word fits both). Not "tarif" here: it is the store's page, not our plan. **Code:** the screen now passes `{ store }` (it didn't before, so the raw "{store}" would have shown) | GL G72, NR |
| 613 | `.keptHealthApp` · `.undoLine` | **Changed:** Everything in {healthApp}. We only delete our copy. · This can't be undone. | **Changed:** {healthApp} tətbiqindəki hər şey. Biz yalnız öz nüsxəmizi silirik. · Bunu geri qaytarmaq mümkün deyil. | **Changed:** {healthApp}のデータすべて。削除するのは、このアプリに取り込んだ分だけです。 · この操作は取り消せません。 | Now a list item under "What stays"; same words and translation as row 591 `kept.healthApp` | LEGAL, PZ |
| 614 | `.continue` · `.cancel` | Continue · Cancel | Davam edin · Ləğv edin | 次へ · キャンセル | Unchanged, as row 594 | GL G75 |
| 615 | `.confirmTitle` · `.confirmBody` | Delete your account now? · **Changed (phone only):** Everything is deleted from this phone straight away. This can't be undone. | Hesabınız indi silinsin? · **Changed:** Hər şey bu telefondan dərhal silinəcək. Bunu geri qaytarmaq mümkün deyil. | アカウントを今すぐ削除しますか？ · **Changed:** このスマートフォンから、すべてのデータがすぐに削除されます。この操作は取り消せません。 | Pattern of row 595. No "account" in the body (G2) | LEGAL |
| 616 | `.confirm` · `.keep` | Delete account · Keep account | Hesabı silin · Hesab qalsın | アカウントを削除する · アカウントを残す | **Confirmed (Sulaman's step-2 buttons).** AZ "Hesabı silin" is short and clear on a destructive button; "Hesab qalsın" ("let the account stay") avoids "Saxlayın" (also "stop" / "save", row 595 note) and reads warmly. JA pair is parallel and plain; 「アカウントを残す」 fits one line. Native: choose "Hesab qalsın" vs "Silməyin" (row 595) for one style | LEGAL, NR |
| 617 | `.working` · `.offlineTitle` · `.offlineBody` | Deleting your account… · **Changed:** No internet connection · **Changed:** To delete your account, connect to the internet and try again. Nothing was changed. | Hesabınız silinir… · İnternet bağlantısı yoxdur · **Changed:** Hesabınızı silmək üçün internetə qoşulun və yenidən cəhd edin. Heç nə dəyişmədi. | アカウントを削除しています… · インターネットに接続されていません · **Changed:** アカウントを削除するには、インターネットに接続して、もう一度お試しください。何も変更されていません。 | The AZ and JA titles already said "No internet connection", so only the English moved to them. Body adds "and try again". Shown only when the request never left the phone (W9) | — |
| 618 | `.failedTitle` · `.failedBody` · `.retry` · `.notNow` | Your account wasn't deleted · Something stopped it, and nothing was changed. You can try again. · Try again · Not now | Hesabınız silinmədi · Nəsə buna mane oldu və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz. · Yenidən cəhd edin · İndi yox | アカウントは削除されませんでした · 何らかの理由で完了できなかったため、何も変更されていません。もう一度お試しください。 · もう一度試す · あとで | Confirmed; as row 597 | — |
| 619 | `.wipeFailedTitle` · `.wipeFailedBody` | Your account is deleted · **Changed:** Some of your information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. | Hesabınız silindi · **Changed:** Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da silinəcək. | アカウントを削除しました · **Changed:** 一部の情報が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、この情報は削除されます。 | **Seima, Round 20:** "Try again" quoted as the button text exactly (row 618), like row 602. No "wipe" (W3). The last sentence is true only if the wipe marker survives a thrown wipe (Sulaman to confirm; if not, Halimat drops it in all three). Length: AZ about 190 vs EN 155 (+23%) | LEGAL, NR |
| 620 | `.introSignedIn` | This deletes your account and everything in it, from this phone and from our servers. Afterwards, the app starts again from the welcome screen. | Bu, hesabınızı və içindəki hər şeyi həm bu telefondan, həm də serverlərimizdən silir. Sonra tətbiq, ilk dəfə açdığınız kimi, yenidən başlayır. | この操作で、アカウントとその中のすべてのデータが、このスマートフォンと当社のサーバーから削除されます。そのあと、アプリは最初の画面からはじまります。 | **New, signed in only (G3).** "our servers" = "serverlərimiz" / 「当社のサーバー」, as in the `aiConsent` "more" page. "welcome screen" as row 610 | LEGAL |
| 621 | `.storeNoticeAnyStore` | If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete. | Ödənişli tarifiniz varsa, hesabınızı silmək onu ləğv etmir. Ödənişi dayandırmaq üçün hesabı silməzdən əvvəl tarifi aldığınız tətbiq mağazasında ləğv edin. | 有料プランをご利用中の場合、アカウントを削除しても解約されません。お支払いを止めるには、削除する前に、購入したストアで解約してください。 | **New.** Names no store. AZ "tətbiq mağazası" (app store, generic) so it isn't read as a shop; "onu" in sentence 1 has only one possible noun (tarif); sentence 2 repeats "tarifi" (row 611 note). JA 「ストア」 is how Japanese users say it. Length: AZ about 165 vs EN 140 | LEGAL, GL G72 |
| 622 | `.familyPayerLine` | Your family plan ends, and the people in it go back to the free plan. Their own information isn't deleted. | Ailə tarifiniz bitir və ona daxil olanlar Pulsuz tarifə qayıdır. Onların öz məlumatları silinmir. | ファミリープランは終了し、参加しているご家族は無料プランに戻ります。ご家族ご自身の情報は削除されません。 | **New, ships with Family.** G71 "ailə tarifi" / 「ファミリープラン」; G78 "Pulsuz tarif" / 「無料プラン」 (plan name, capitalised in AZ as G78). JA 「ご家族」 for "the people in it" (warmer than 「メンバー」); native to check it fits a plan shared with a non-relative | LEGAL, GL G71, G78, NR |
| 623 | `.deletedTitle` · `.keptTitle` | What's deleted · What stays | Nələr silinir · Nələr qalır | 削除されるもの · 残るもの | **New**, same as row 589 | — |
| 624 | `.deleted.account` · `.deleted.health` · `.deleted.profile` | Your account and sign-in · Your health information, score history, check-ins and logs · Your profile and settings, including reminders and app lock | Hesabınız və giriş məlumatlarınız · Sağlamlıq məlumatlarınız, bal tarixçəniz, gündəlik qeydləriniz və digər qeydləriniz · Profiliniz və ayarlarınız, o cümlədən xatırlatmalar və tətbiq kilidi | アカウントとログイン情報 · 健康情報、スコアの履歴、今日のチェックの回答、日々の記録 · お知らせやアプリのロックを含む、プロフィールと設定 | **New.** `.account` signed in only. "sign-in" = "giriş məlumatları" / 「ログイン情報」 (JA sign-in screen says 「ログイン」). "check-ins" = "gündəlik qeydlər" / 「今日のチェック」 (G39, row 590); "logs" AZ "digər qeydləriniz" so "qeyd" doesn't repeat with the same meaning, JA 「日々の記録」. App lock G104; reminders JA 「お知らせ」 as row 591. Noun phrases, no full stop. AZ `.health` about 85 vs EN 58 (+47%): wraps, fine in a list | LEGAL, GL G39, G104, LEN |
| 625 | `.deleted.buddies` · `.deleted.family` | Your buddy connections · Your family plan membership | Sağlamlıq yoldaşlarınızla bağlantılarınız · Ailə tarifinə üzvlüyünüz | 仲間とのつながり · ファミリープランへの参加 | **New**, replace `deleted.people`. `.buddies` signed in only; `.family` ships with Family. G64 "sağlamlıq yoldaşı" / 「仲間」: the connection goes, not the buddy's own account. AZ "bağlantı" (link between people) rather than "əlaqə" (also "contact") | GL G64, G71 |
| 626 | `.keptPaidPlan` | Your paid plan, if you have one, until you cancel it in the store | Varsa, ödənişli tarifiniz – onu tətbiq mağazasında ləğv edənə qədər | ご利用中の有料プラン（ストアで解約するまで） | **New**, always shown (9.5 item 4). AZ "Varsa," opens the phrase as in row 591 `kept.account`; the dash keeps it a noun phrase with no full stop. JA 「ご利用中の」 carries "if you have one" as in row 591; brackets keep it one noun phrase | LEGAL, GL G72 |
| 627 | `.exportLine` | To keep a copy, export your data first. | Nüsxəsini saxlamaq istəsəniz, əvvəlcə məlumatlarınızı ixrac edin. | 控えを残したい場合は、先にデータを書き出してください。 | **New**, same as row 593 (link text AZ "məlumatlarınızı ixrac edin", JA 「データを書き出して」). Only once the Export my data screen is wired | LEGAL |
| 628 | `.confirmBodySignedIn` | Your information is deleted from this phone and our servers straight away, and from backup copies within 30 days. This can't be undone. | Məlumatlarınız bu telefondan və serverlərimizdən dərhal, ehtiyat nüsxələrdən isə 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil. | データは、このスマートフォンと当社のサーバーからすぐに削除され、バックアップからも30日以内に削除されます。この操作は取り消せません。 | **New, signed in (G3).** The two time points stay separate ("dərhal … isə 30 gün ərzində"; 「すぐに…、バックアップからも30日以内に」) so nobody reads backups as instant (W6). "backup copies" = "ehtiyat nüsxələr" / 「バックアップ」. "30" is literal text tied to the backup rule: if it changes, all three change | LEGAL, NR |
| 629 | `.unknownTitle` · `.unknownBody` | We couldn't check if your account was deleted · We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish. | Hesabınızın silinib-silinmədiyini yoxlaya bilmədik · Serverlərimizdən cavab gəlmədi, ona görə hesabınız artıq silinmiş ola bilər. İnternet bağlantınızı yoxlayın, sonra başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. | アカウントが削除されたかどうか確認できませんでした · 当社のサーバーから応答がなかったため、アカウントはすでに削除されている可能性があります。インターネット接続を確認してから、「もう一度試す」をタップして完了してください。 | **New, signed in only (A14).** Title must not read as "we checked and it wasn't deleted": AZ "silinib-silinmədiyini" (whether or not) and JA 「削除されたかどうか」 keep both open. No full stop on the title, like the other state titles. Body: "may already be deleted" = "artıq silinmiş ola bilər" / 「すでに削除されている可能性があります」; no "nothing was changed", no "error". Button quoted exactly (row 618). Length: AZ title about 50 vs EN 46; body about 190 vs EN 145 (+31%) | LEGAL, LEN, NR |
| 630 | `.doneTitle` · `.doneBody` · `.doneBodySignedIn` · `.done` | Your account is deleted · Everything To-the-100 saved on this phone has been deleted. · Your information has been deleted from this phone and our servers. Backup copies are deleted within 30 days. · Done | Hesabınız silindi · To-the-100 tətbiqinin bu telefonda saxladığı hər şey silindi. · Məlumatlarınız bu telefondan və serverlərimizdən silindi. Ehtiyat nüsxələr 30 gün ərzində silinir. · Hazırdır | アカウントを削除しました · To-the-100がこのスマートフォンに保存していたデータは、すべて削除されました。 · データは、このスマートフォンと当社のサーバーから削除されました。バックアップは30日以内に削除されます。 · 完了 | **New state.** Title = `wipeFailedTitle` (row 619). `.doneBodySignedIn` signed in only (G3). Done = G75, as row 596 | LEGAL |
| 631 | `.donePlanLine` · `.deletedNotice` | Your paid plan in {store} is still active. To stop paying, cancel it there. · Your account is deleted. | {store} vasitəsilə aldığınız ödənişli tarif hələ də aktivdir. Ödənişi dayandırmaq üçün tarifi orada ləğv edin. · Hesabınız silindi. | {store}で購入した有料プランは、まだ有効です。お支払いを止めるには、{store}で解約してください。 · アカウントを削除しました。 | **New.** `.donePlanLine`: `{store}` is the purchase store, the same rule as row 611; AZ "vasitəsilə" (no suffix) and repeated "tarifi"; JA names the store twice instead of 「そちらで」 (row 611 note). `.deletedNotice` on onboarding screen 1, once, only after a start-up wipe; same words as the title plus a full stop | LEGAL, PZ, GL G72 |

#### Round 22 receipt states: sign-in needed, Keep my account, cap (#148; in the app 4 Dec 2026)

Source: Halimat's English ([other-screens section 3](../design/other-screens.md#3-delete-my-account-f15), key table rows 500-509), **signed off by Dr. Fatima on 3 Dec** with one change to `keptToast` ([receipt-registration check section 6](../compliance/receipt-registration-check-2026-12-02.md)). AZ and JA are Seima's drafts from [batch 6 section 9](native-review-batch-6.md#9-next-delete-my-account-new-states-drafts-en-signed-off-3-dec), unchanged, now in `az.ts` and `ja.ts` (round 24). **Status: in files; Fatima AZ/JA check passed 4 Dec ([check](../compliance/delete-account-azja-check-2026-12-04.md)); native review pending** ([batch 7](native-review-batch-7.md) section 6, N1-N4). **Hosted (signed-in) builds only**; the cap rows ship outside the team only after the support process and the phone-copy condition (Dr. Fatima's ship conditions). Prefix `me.privacy.deleteAccount.`. No row quotes a button name, so G109 doesn't apply.

| # | Key | English | AZ (in app) | JA (in app) | Notes | Flags |
|---|---|---|---|---|---|---|
| 675 | `.signInAgainBody` | Sign in again to finish deleting your account. | Hesabınızı silməyi başa çatdırmaq üçün yenidən daxil olun. | アカウントの削除を完了するには、もう一度ログインしてください。 | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Under `failedTitle` (row 618). Same "finish" verb as row 678. No "session", "token", "expired" (W3) | HW, LEGAL |
| 676 | `.signIn` | Sign in | Daxil olun | ログインする | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Button verb; JA plain verb form like the other buttons (batch 7 N1: or 「ログイン」 as the sign-in screen) | NR |
| 677 | `.keepAccount` | Keep my account | Hesabım qalsın | アカウントを残す | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Next to `retry`, same size. AZ first person, as row 658 "tərk etmə tarixim qalsın"; JA = row 616 `.keep` (batch 7 N2: one AZ style with "Hesab qalsın") | LEGAL, NR |
| 678 | `.keptToast` | We'll stop reminding you to finish deleting your account. | Hesabınızı silməyi başa çatdırmaq barədə sizə artıq xatırlatmayacağıq. | アカウントの削除を完了するよう、今後はお知らせしません。 | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** English as changed by Dr. Fatima (3 Dec). Only the reminders stop. AZ "xatırlatmaq" (not "bildiriş", that is a push); JA plain statement, no apology; 「お知らせ」 as row 624. AZ 70 vs EN 57 | HW, LEGAL, NR |
| 679 | `.capBody` | This can't be finished from the app, and nothing was changed. Email us at {supportEmail} and we'll delete your account for you. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. {supportEmail} ünvanına yazın, hesabınızı biz siləcəyik. | アプリからは削除を完了できません。何も変更されていません。{supportEmail}までメールでご連絡いただければ、こちらでアカウントを削除します。 | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** "This" made explicit (the deleting). No suffix on `{supportEmail}`: "ünvanına" carries it. A promise (batch 7 N4) | HW, LEGAL, PZ, NR |
| 680 | `.capBodyWeb` | This can't be finished from the app, and nothing was changed. You can delete your account on our website, or email us at {supportEmail}. | Hesabın silinməsini tətbiqdən başa çatdırmaq mümkün deyil və heç nə dəyişmədi. Hesabınızı saytımızda silə və ya {supportEmail} ünvanına yaza bilərsiniz. | アプリからは削除を完了できません。何も変更されていません。アカウントは当社のウェブサイトで削除できます。{supportEmail}までメールでご連絡いただくこともできます。 | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Only once the deletion page URL is in config. JA in three sentences. AZ 152 vs EN 136 (plus the address) | HW, LEGAL, PZ, LEN |
| 681 | `.emailUs` | Email us | Bizə e-poçtla yazın | メールで連絡する | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Opens the mail app. AZ +138%: the button wraps at 200%, never cut | LEN, NR |
| 682 | `.emailSubject` | Delete my To-the-100 account | To-the-100 hesabımın silinməsi | To-the-100アカウントの削除依頼 | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Mail subject for support; brand bare (G86), ending on "hesabımın". Support must recognise both (F15 checklist section 10, step 1) | PZ, LEGAL |
| 683 | `.openWebDelete` | Open the deletion page | Hesabı silmə səhifəsini açın | アカウント削除のページを開く | **Fatima AZ/JA check passed 4 Dec; native review pending (batch 7).** Says whose deletion. Offline: "Needs internet" (already translated) | LEN |

### Me → Sign out and the account mismatch screen (architecture 5.3.3, 4 Dec 2026)

Source: **Halimat's final English** ([other-screens "Sign out and the account mismatch screen"](../design/other-screens.md#sign-out-and-the-account-mismatch-screen-architecture-533-4-dec-2026)), **signed off by Dr. Fatima** 4 Dec with four changes applied ([sign-out-copy-signoff-2026-12-04.md](../compliance/sign-out-copy-signoff-2026-12-04.md)); deletion lines **LEGAL until counsel (W10)**. All rows are in `en.ts`, `az.ts` and `ja.ts` (Seima, 4 Dec), replacing Gunduz's draft. Hosted, signed-in builds only. **Status for every row: in files; Fatima AZ/JA check passed 4 Dec (changes applied); native review pending ([batch 7](native-review-batch-7.md)).** Her four AZ and one JA change (rows 685, 686, 688, 690, 695) are in `az.ts` / `ja.ts` word for word. No key was removed; all of Gunduz's keys kept. Shared words: "sign in" AZ "daxil olun" / JA 「ログイン」 (as `onboarding.signIn`); "our servers" "serverlərimiz" / 「当社のサーバー」 and "welcome screen" as row 610/620. "Removes" (it comes back) AZ "bu telefondan çıxarır" (was "götürür", changed by Dr. Fatima 4 Dec) / JA 「取り除く」 vs "deletes" (gone) "silir" / 「削除」, keeping Halimat's split. "changes" (outbox entries) AZ "dəyişiklik" / JA 「変更」 (#件の変更). AZ plurals keep `one`/`other`; JA uses one `other` branch and 「その変更」 for "it / they".

| # | Key | English | AZ (in app) | JA (in app) | Notes | Flags |
|---|---|---|---|---|---|---|
| 684 | `account.signOutRow` · `account.signOut.title` · `.confirm` · `.cancel` | Sign out · **Changed:** Sign out on this phone? · Sign out · Cancel | Hesabdan çıxın · Bu telefonda hesabdan çıxmaq istəyirsiniz? · Hesabdan çıxın · Ləğv edin | ログアウト · このスマートフォンでログアウトしますか？ · ログアウト · キャンセル | AZ title as a question, not the "…silinsin?" pattern ("çıxılsın?" is impersonal and stiff). "Ləğv edin" / 「キャンセル」 G75 | NR |
| 685 | `account.signOut.body` | **Changed:** Everything in your account stays on our servers, and comes back to this phone when you sign in again. On this phone, the app removes your information and starts again from the welcome screen. | Hesabınızdakı hər şey serverlərimizdə qalır və yenidən daxil olanda bu telefona qayıdır. Tətbiq isə məlumatlarınızı bu telefondan çıxarır və ilk dəfə açdığınız kimi yenidən başlayır. | アカウントの情報はすべて当社のサーバーに残り、もう一度ログインすると、このスマートフォンに戻ります。このスマートフォンからは情報が取り除かれ、アプリは最初の画面からはじまります。 | **Fatima AZ/JA check passed 4 Dec (changes applied); native review pending.** AZ changed by Dr. Fatima: "götürür" could read as "the app takes (collects) your information", so "bu telefondan çıxarır" ("çıxarır", not "silir", keeps the removes/deletes split). Length AZ about 185 vs EN 190 | LEGAL, NR |
| 686 | `account.signOut.settingsLine` | **New (Dr. Fatima's words):** App lock, your Need help country and your reminder time are saved only on this phone, so you'll set them again after you sign in. Until then, reminders on this phone stop. | Tətbiq kilidi, “Kömək lazımdır?” üçün seçdiyiniz ölkə və xatırlatma vaxtınız yalnız bu telefonda saxlanılır. Daxil olandan sonra onları yenidən quracaqsınız. O vaxta qədər bu telefonda xatırlatmalar dayanır. | アプリのロック、「困ったときは」で選んだ国、お知らせの時間は、このスマートフォンにだけ保存されています。そのため、ログインしたあと、もう一度設定することになります。それまで、このスマートフォンではお知らせが止まります。 | **Fatima AZ/JA check passed 4 Dec (changes applied); native review pending.** AZ split into three short sentences by Dr. Fatima (no "yenidən … təzədən"). G104 app lock, G44 Need help (quoted as the label), reminders JA 「お知らせ」 as row 624. AZ about 230 vs EN 185 (+24%): may reach 8 lines at 200% | LEGAL, GL G44, G104, LEN, NR |
| 687 | `account.signOut.healthAppLine` | **New:** Nothing in {healthApp} changes. | {healthApp} tətbiqində heç nə dəyişmir. | {healthApp}のデータは何も変わりません。 | `{healthApp}` bare (G86), as row 613 | PZ |
| 688 | `account.signOut.checking` · `.working` | **Changed:** Saving your latest changes to your account… · **Changed:** Signing out and removing your information from this phone… | Son dəyişiklikləriniz hesabınızda saxlanılır… · Hesabdan çıxılır və məlumatlarınız bu telefondan çıxarılır… | 最新の変更をアカウントに保存しています… · ログアウトして、このスマートフォンから情報を取り除いています… | **Fatima AZ/JA check passed 4 Dec (changes applied); native review pending.** Spinner labels. AZ `working` "çıxarılır" (was "götürülür") to match row 685 | — |
| 689 | `account.signOut.failed` · `.retry` | **Changed (Dr. Fatima, W9):** Signing out didn't finish. Nothing was deleted from this phone. You can try again. · Try again | Hesabdan çıxmaq başa çatmadı. Bu telefondan heç nə silinmədi. Yenidən cəhd edə bilərsiniz. · Yenidən cəhd edin | ログアウトを完了できませんでした。このスマートフォンからは何も削除されていません。もう一度お試しください。 · もう一度試す | No "nothing was changed" in any language (sync may have saved changes) | LEGAL |
| 690 | `account.signOut.wipeFailed` · `.doneNotice` | **New:** Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. · **New:** You're signed out. | Hesabdan çıxmaq başa çatmadı. Məlumatlarınızın bir hissəsi hələ də bu telefondadır. Başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda hesabdan çıxmağa yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da telefondan çıxarılacaq. · Hesabdan çıxdınız. | ログアウトを完了できませんでした。一部の情報が、まだこのスマートフォンに残っています。完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度ログアウトを試みます。アプリそのものをスマートフォンから削除した場合も、この情報はスマートフォンから取り除かれます。 · ログアウトしました。 | **Fatima AZ/JA check passed 4 Dec (changes applied); native review pending.** Pattern of row 619; button quoted exactly. AZ subject named, "hesabdan çıxma onu" (was "bu, onu", unclear referents), as row 699 "silmə onu" | LEGAL, NR |
| 691 | `account.unsynced.title` · `.body` | **Changed:** Some changes aren't in your account yet · **Changed:** {count, plural, one {# change hasn't} other {# changes haven't}} reached your account yet. Check your internet connection, then tap Try again. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | Bəzi dəyişikliklər hələ hesabınıza çatmayıb · {count, plural, one {# dəyişiklik} other {# dəyişiklik}} hələ hesabınıza çatmayıb. İnternet bağlantınızı yoxlayın, sonra “Yenidən cəhd edin” düyməsinə toxunun. İndi hesabdan çıxsanız, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil. | アカウントにまだ保存されていない変更があります · {count, plural, other {#件の変更}}が、まだアカウントに届いていません。インターネット接続を確認してから、「もう一度試す」をタップしてください。今ログアウトすると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。 | `{count}` = `pending`. "This can't be undone" as row 613 | LEGAL, PL, LEN |
| 692 | `account.unsynced.stuckTitle` · `.stuckLine` | **New:** Some changes can't reach your account · {count, plural, one {# change couldn't} other {# changes couldn't}} be saved to your account. Trying again won't help, but updating the app may. If you sign out now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | Bəzi dəyişikliklər hesabınıza çata bilmir · {count, plural, one {# dəyişiklik} other {# dəyişiklik}} hesabınızda saxlanıla bilmədi. Yenidən cəhd etmək kömək etməyəcək, amma tətbiqi yeniləmək kömək edə bilər. İndi hesabdan çıxsanız, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil. | アカウントに届かない変更があります · {count, plural, other {#件の変更}}を、アカウントに保存できませんでした。もう一度試しても解決しませんが、アプリを更新すると解決することがあります。今ログアウトすると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。 | `{count}` = `stuck` (parked). "may" kept as possibility: AZ "kömək edə bilər", JA 「ことがあります」 | LEGAL, PL, LEN, NR |
| 693 | `account.unsynced.retry` · `.confirm` · `.cancel` | Try again · Sign out anyway · Cancel | Yenidən cəhd edin · Yenə də hesabdan çıxın · Ləğv edin | もう一度試す · それでもログアウトする · キャンセル | Secondary style, not destructive | — |
| 694 | `account.mismatch.title` · `.body` | **Changed:** This phone has information from another account · **Changed:** The information on this phone belongs to the account used here before, not the one you just signed in with. Nothing has moved between the two accounts. You can sign in with the earlier account, or delete the information on this phone and continue. | Bu telefonda başqa hesabın məlumatları var · Bu telefondakı məlumatlar indi daxil olduğunuz hesaba yox, burada əvvəl istifadə olunan hesaba aiddir. İki hesab arasında heç nə ötürülməyib. Əvvəlki hesabla daxil ola və ya bu telefondakı məlumatları silib davam edə bilərsiniz. | このスマートフォンに、別のアカウントの情報があります · このスマートフォンにある情報は、今ログインしたアカウントではなく、以前ここで使われていたアカウントのものです。2つのアカウントの間で、情報は何も移動していません。以前のアカウントでログインするか、このスマートフォンの情報を削除して続けることができます。 | No blame, names no one. "earlier account" AZ "əvvəlki hesab" / JA 「以前のアカウント」 everywhere | LEGAL, NR |
| 695 | `account.mismatch.methodHint` | **New (Dr. Fatima's ruling, Q5):** {method, select, apple {The earlier account used Sign in with Apple.} google {The earlier account used Sign in with Google.} other {The earlier account used an email address to sign in.}} | {method, select, apple {Əvvəlki hesaba Apple ilə daxil olunub.} google {Əvvəlki hesaba Google ilə daxil olunub.} other {Əvvəlki hesaba e-poçt ünvanı ilə daxil olunub.}} | {method, select, apple {以前のアカウントでは、Appleでのログインが使われていました。} google {以前のアカウントでは、Googleでのログインが使われていました。} other {以前のアカウントでは、メールアドレスでのログインが使われていました。}} | **Fatima AZ/JA check passed 4 Dec (changes applied); native review pending.** ICU `select`, whole sentence per branch (`email` falls to `other`). Never "you" (condition 4): AZ impersonal passive, JA 「〜が使われていました」. AZ has no localised Apple/Google button name (iOS has no AZ UI), so the brand stays bare as our own buttons "Apple ilə davam edin". JA changed by Dr. Fatima: no quoted platform labels (our buttons say 「Appleで続ける」), one term ログイン in all three branches | LEGAL, PZ, NR |
| 696 | `account.mismatch.signInEarlier` · `.deleteData` · `.deleteTitle` · `.deleteBody` · `.deleteConfirm` | Sign in with the earlier account · **Changed:** Delete the information on this phone · **Changed:** Delete the information on this phone? · **Changed:** This deletes everything To-the-100 has saved on this phone. Whatever is already in the earlier account stays there, on our servers. Then you continue with the account you just signed in with, and its own information comes to this phone. · Delete and continue | Əvvəlki hesabla daxil olun · Bu telefondakı məlumatları silin · Bu telefondakı məlumatlar silinsin? · Bu, To-the-100 tətbiqinin bu telefonda saxladığı hər şeyi silir. Əvvəlki hesabda olanlar orada, serverlərimizdə qalır. Sonra indi daxil olduğunuz hesabla davam edirsiniz və həmin hesabın öz məlumatları bu telefona gəlir. · Silin və davam edin | 以前のアカウントでログイン · このスマートフォンの情報を削除する · このスマートフォンの情報を削除しますか？ · この操作で、To-the-100がこのスマートフォンに保存したデータがすべて削除されます。以前のアカウントにすでにあるものは、当社のサーバーにそのまま残ります。そのあとは、今ログインしたアカウントで続けられ、そのアカウントの情報がこのスマートフォンに届きます。 · 削除して続ける | Body sentence 1 as row 610 intro. No "can't be undone" here (correct per sign-off). AZ title "…silinsin?" (G102 pattern) | LEGAL |
| 697 | `account.mismatch.checking` · `.unsyncedTitle` · `.unsyncedBody` · `.deleteUnsyncedConfirm` | **New:** Checking the information on this phone… · **New:** Some changes aren't in the earlier account yet · **New:** {count, plural, one {# change on this phone hasn't} other {# changes on this phone haven't}} reached the earlier account. To keep {count, plural, one {it} other {them}}, sign in with the earlier account. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. · Delete anyway | Bu telefondakı məlumatlar yoxlanılır… · Bəzi dəyişikliklər hələ əvvəlki hesaba çatmayıb · Bu telefondakı {count, plural, one {# dəyişiklik} other {# dəyişiklik}} hələ əvvəlki hesaba çatmayıb. {count, plural, one {Onu} other {Onları}} saxlamaq üçün əvvəlki hesabla daxil olun. İndi silsəniz, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil. · Yenə də silin | このスマートフォンの情報を確認しています… · 以前のアカウントにまだ届いていない変更があります · このスマートフォンにある{count, plural, other {#件の変更}}が、まだ以前のアカウントに届いていません。残したい場合は、以前のアカウントでログインしてください。今削除すると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。 · それでも削除する | `{count}` = `pending`. JA drops "it/them" (「残したい場合は」), natural without an object | LEGAL, PL, LEN |
| 698 | `account.mismatch.stuckTitle` · `.stuckLine` | **New:** Some changes can't reach the earlier account · **New (Dr. Fatima's words):** {count, plural, one {# change on this phone couldn't} other {# changes on this phone couldn't}} be saved to the earlier account. Signing in with the earlier account and updating the app may help. If you delete now, {count, plural, one {it is} other {they are}} deleted from this phone. This can't be undone. | Bəzi dəyişikliklər əvvəlki hesaba çata bilmir · Bu telefondakı {count, plural, one {# dəyişiklik} other {# dəyişiklik}} əvvəlki hesabda saxlanıla bilmədi. Əvvəlki hesabla daxil olub tətbiqi yeniləmək kömək edə bilər. İndi silsəniz, {count, plural, one {bu dəyişiklik} other {bu dəyişikliklər}} bu telefondan silinəcək. Bunu geri qaytarmaq mümkün deyil. | 以前のアカウントに届かない変更があります · このスマートフォンにある{count, plural, other {#件の変更}}を、以前のアカウントに保存できませんでした。以前のアカウントでログインして、アプリを更新すると、解決することがあります。今削除すると、その変更はこのスマートフォンから削除されます。この操作は取り消せません。 | `{count}` = `stuck`. Both steps named together (sign-off): AZ "daxil olub … yeniləmək", JA 「ログインして、…更新すると」 | LEGAL, PL, LEN, NR |
| 699 | `account.mismatch.working` · `.failed` · `.wipeFailed` · `.doneNotice` | **New:** Deleting the information on this phone… · **New:** The information on this phone wasn't deleted, and nothing was changed. You can try again. · **New:** Some of the earlier account's information is still on this phone. Tap Try again to finish deleting it. If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information. · **New (Dr. Fatima's words):** The earlier account's information is deleted from this phone. | Bu telefondakı məlumatlar silinir… · Bu telefondakı məlumatlar silinmədi və heç nə dəyişmədi. Yenidən cəhd edə bilərsiniz. · Əvvəlki hesabın məlumatlarının bir hissəsi hələ də bu telefondadır. Silməni başa çatdırmaq üçün “Yenidən cəhd edin” düyməsinə toxunun. Tətbiqi bağlasanız, növbəti dəfə açanda məlumatları silməyə yenidən cəhd ediləcək. Tətbiqin özünü telefondan silsəniz, bu məlumatlar da silinəcək. · Əvvəlki hesabın məlumatları bu telefondan silindi. | このスマートフォンの情報を削除しています… · このスマートフォンの情報は削除されておらず、何も変更されていません。もう一度お試しください。 · 以前のアカウントの情報の一部が、まだこのスマートフォンに残っています。削除を完了するには、「もう一度試す」をタップしてください。アプリを閉じた場合は、次に開いたときに、アプリがもう一度削除を試みます。アプリそのものをスマートフォンから削除した場合も、この情報は削除されます。 · 以前のアカウントの情報を、このスマートフォンから削除しました。 | "nothing was changed" is true here (sync blocked). `wipeFailed` follows row 619. `doneNotice` "earlier", never "other" | LEGAL |
| 699a | `account.damaged.body` | The app can't read it. You can try again, but that is unlikely to help. To use the app here, you need to start again. That deletes what the app has saved on this phone. We'll ask you once more before anything is deleted. | Tətbiq onları oxuya bilmir. Yenidən cəhd edə bilərsiniz, amma bunun kömək edəcəyi az ehtimaldır. Tətbiqdən burada istifadə etmək üçün əvvəldən başlamalısınız. Bu halda tətbiqin bu telefonda saxladıqları silinəcək. Hər hansı bir şey silinməzdən əvvəl sizdən bir daha soruşacağıq. | この内容を、アプリが読み込めません。もう一度試すこともできますが、解決する可能性は低いです。ここでアプリを使うには、最初からはじめる必要があります。最初からはじめると、アプリがこのスマートフォンに保存したデータは削除されます。削除する前に、もう一度おたずねします。 | First step when what is saved can't be read; the title and buttons are those of `account.keyMissing` | LEGAL, LEN |
| 699b | `account.keyMissing.confirmBodyWithAccounts`, last paragraph | If you recently asked to delete your account, the app can't tell you later if that was finished. To be sure, sign in the same way as before and delete your account again, before you add anything new. If it was already deleted, signing in makes a new, empty account, and you can delete that one too. | Son vaxtlar hesabınızın silinməsini istəmisinizsə, tətbiq bunun başa çatıb-çatmadığını sizə sonradan deyə bilməyəcək. Əmin olmaq üçün yeni bir şey əlavə etməzdən əvvəl əvvəlki üsulla daxil olun və hesabınızı yenidən silin. Hesab artıq silinibsə, daxil olanda yeni, boş hesab yaranacaq. Onu da silə bilərsiniz. | 最近、アカウントの削除を依頼した場合、削除が完了したかどうかを、アプリがあとからお知らせすることはできません。念のため、新しく何かを追加する前に、以前と同じ方法でログインして、もう一度アカウントを削除してください。すでに削除されていた場合は、ログインすると、新しい空のアカウントが作られます。そのアカウントも削除できます。 | After a blank line, below the paragraphs that were there | LEGAL, LEN, GL G92 |
| 699c | `account.needsUpdate.title` | This version of {app} can't open what is saved here | {app} tətbiqinin bu versiyası burada saxlanılanları aça bilmir | このバージョンの{app}では、ここに保存されている内容を開けません | With "Open {store}" (`healthConsent.updateApp.open`) in a build with a store page | PZ, LEN |
| 699d | `account.needsUpdate.body` | Look for an update to the app. If there is one, install it and open the app again. If not, try again later. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | Tətbiq üçün yeniləmə olub-olmadığını yoxlayın. Varsa, onu quraşdırın və tətbiqi yenidən açın. Yoxdursa, daha sonra yenidən cəhd edin. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | アプリの更新があるか確認してください。更新がある場合は、更新してから、アプリを開き直してください。ない場合は、しばらくしてからもう一度お試しください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | Its end is the last part of `account.unreadable.body` | LEN |
| 699e | `account.phoneFull.title` | There isn't enough free space on this phone | Bu telefonda kifayət qədər boş yer yoxdur | このスマートフォンの空き容量が足りません | — | — |
| 699f | `account.phoneFull.body` | {app} needs some free space to open. Remove things you no longer need, such as old videos, then tap Try again. Keep this app installed: deleting it can remove information that isn't saved anywhere else. | {app} tətbiqinin açılması üçün bir qədər boş yer lazımdır. Artıq lazım olmayan şeyləri, məsələn, köhnə videoları silin, sonra “Yenidən cəhd edin” düyməsinə toxunun. Bu tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | {app}を開くには、空き容量が少し必要です。古い動画など、不要になったものを削除してから、「もう一度試す」をタップしてください。このアプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | As 699d, but "this app": right after "remove things", "the app" could read as "any app" | PZ, LEN |
| 699g | `onboarding.storageError.title` | What is saved on this phone can't be opened right now | Bu telefonda saxlanılanları hazırda açmaq mümkün deyil | このスマートフォンに保存されている内容を、今は開けません | Replaces "Your answers can't be opened right now" (batch 2 row 31) | LEN |
| 699h | `onboarding.storageError.body` | Try again, or close the app and open it again. If that doesn't help, check that your phone has free space. Keep the app installed: deleting it can remove information that isn't saved anywhere else. | Yenidən cəhd edin və ya tətbiqi bağlayıb yenidən açın. Kömək etməsə, telefonda boş yer olub-olmadığını yoxlayın. Tətbiqi telefondan silməyin: onunla birlikdə başqa heç yerdə saxlanılmayan məlumatlar da silinə bilər. | もう一度試すか、アプリを閉じてから開き直してください。それでも開けない場合は、スマートフォンに空き容量があるか確認してください。アプリは削除せず、そのままにしておいてください。削除すると、ほかのどこにも保存されていない情報も、一緒に削除されることがあります。 | Replaces batch 2 row 32. Its end as 699d | LEN |

### Need help?

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 364 | `needHelp.title` | You don't have to go through this alone | Screen title | wrap | — | — | GL G44, HW, NR |
| 365 | `needHelp.danger` | If you are in danger now, call [local emergency number]. | Above the large call button | wrap | `{number}` per country (AZ 112/103, JA 119/110; verify) | If you're in danger now, call {number}. | HW, LOC, NR |
| 366 | `needHelp.trustTitle` | Talk to someone you trust | Section | wrap | — | — | HW |
| 367 | `needHelp.messageBuddy` | (button to message a buddy) | Opens the phone's messaging app | 24 | — | Message a buddy | new, GL G64 |
| 368 | `needHelp.disclaimer` | To-the-100 is not a medical or emergency service. | Small text | wrap | — | — | HW, LEGAL, GL G01 |

### Need help: saved country (need-help.md 3.1, 7.1 and 11; decision 63, 3 Dec 2026, in the app)

English by Halimat; `otherShowing` approved by Dr. Fatima. All AZ and JA are AI drafts (Seima) and need native review ([batch 7](native-review-batch-7.md)). Option labels (rows 671-673) have no full stop.

| # | Key | English | AZ draft | JA draft | Notes | Flags |
|---|---|---|---|---|---|---|
| 670 | `help.country.title` | Choose a country | Ölkə seçin | 国を選ぶ | Heading of the country list after "Change country" | NR |
| 671 | `help.country.other` | Another country | Başqa ölkə | その他の国 | Last option in the list; saved as `ZZ` | HW, NR |
| 672 | `help.country.useRegion` | Use my phone's region ({country}) | Telefonun region ayarından istifadə edin ({country}) | スマートフォンの地域設定を使う（{country}） | First option. `{country}` = the `help.country.name.*` value in the app language; no AZ suffix on it (inside brackets). JA full-width brackets | HW, PZ, LEN, NR |
| 673 | `help.country.useRegionUnknown` | Use my phone's region | Telefonun region ayarından istifadə edin | スマートフォンの地域設定を使う | **New key.** Same text as row 672 without the brackets, used when the phone region is unknown (never empty brackets) | HW, NR |
| 674 | `help.country.otherShowing` | You chose another country, so this page shows general help. | Başqa ölkə seçdiyiniz üçün bu səhifədə ümumi kömək göstərilir. | 「その他の国」を選んだので、このページでは一般的な案内を表示しています。 | **Changed English** (was "Showing help for another country."). Above the 3.1 fallback while `ZZ` is saved. No error or refusal tone. AZ 63 vs EN 60; JA 36. May wrap to 3 lines in AZ at 200% | HW, LEN, NR |

---

## 10. Notifications

All of these show on the lock screen. They must stay neutral in every language: no alcohol, smoking, weight, mood or health-number words (notifications spec, PR checklist F). Max 60 characters so iOS and Android don't cut them on one line; AZ at +40% will wrap to 2 lines, which is fine.

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 369 | `notifications.checkIn.body` | Your 20-second check-in is ready | Daily check-in | 60 | `{seconds}` | — | N, GL G39 |
| 370 | `notifications.weeklyReview.body` | Your week is ready to look back on | Weekly review | 60 | — | Your weekly review is ready | N, GL G40, ID (phrasal verb at the end) |
| 371 | `notifications.focus.body` | A small step for this week's goal | Focus nudge | 60 | — | A small step for this week's focus | N, GL G41 |
| 372 | `notifications.move.body` | A short walk fits nicely into today | Move nudge | 60 | — | There's time for a short walk today | N, ID |
| 373 | `notifications.windDown.body` | Time to start winding down | Sleep wind-down | 60 | — | Time to start getting ready for bed | N, ID |
| 374 | `notifications.quitPlan.body` | Your daily check-in for your plan | Quit plan reminder (no "quit" or "smoking" on purpose) | 60 | — | Your plan check-in is ready | N, HW (neutral on purpose; keep "plan" only) |
| 375 | `notifications.cheer.body` | Murad sent you a cheer | Buddy cheer | 60 | `{name}` | — | N, NAME, GL G67 |
| 376 | `notifications.cheer.bundled` | (not in spec) | After 2 cheers a day, bundled | 60 | `{count, plural, one {# new cheer from your buddies} other {# new cheers from your buddies}}` | {count} new cheers from your buddies | new, N, GL G67 |
| 377 | `notifications.areaToAdd.body` | One quick thing to make your score more complete | Area to add | 60 | — | — | N |
| 378 | `notifications.plan.freeMonthEnds` | Your free month ends on 28 Dec | Plan reminder | 60 | `{date}` from `Intl` | — | N, GL G73 |
| — | `notifications.permission.body` | One gentle reminder a day at most. Neutral text, nothing personal on your lock screen. | Same string as row 137; one key, `onboarding.rhythm.notificationsPrimer` | — | — | See row 137 | (not counted twice) |

---

## 11. Strings the screens need but the specs don't give

Not counted above. Halimat to write them, then they go through the same pass: greetings for morning and afternoon; the "Today" card title; profile field labels (birth year, sex, height, weight, wheelchair use); the paywall small print (renewal date, how to cancel, restore purchase, terms, privacy); the Delete account explanation and confirm button; the breathing exercise steps; the Health Connect "Get it on Google Play" button (platform badge); "Last added {date}" on health-number rows; the "Coming soon" fitness tests line; Progress dot labels ("New area", "Scoring updated"); "About" and "Terms" rows in Me.

Proposed new glossary rows (I'll add them as `proposed` in the next glossary update): **G78** "Your starting score" (onboarding reveal), **G79** "Scoring updated", **G80** rested scale "Very tired · Tired · Okay · Rested · Very rested" (note: "Okay" is shared with mood face G30, so it needs its own key), **G81** "Today" (card).

---

## 12. Strings that most need native review

In priority order. Each needs a native speaker looking at it on a real screen (glossary workflow step 3), and the HW ones also need Dr. Fatima (step 4).

| Priority | Rows | Language | Why |
|---|---|---|---|
| 1 | 27-31, 147-148, 280 | JA, AZ (+ Dr. Fatima) | Mood faces, the new rested scale, and the alcohol-and-sleep insight |
| 2 | 115, 268, 364-368 | AZ, JA (+ Dr. Fatima) | "In a crisis", target range without "norma" or 目標, the Need help screen |
| 3 | 158, 155, 198 | AZ, JA (+ Dr. Fatima) | Drink sizes must equal 10 g; local drink pictures |
| 4 | 315-322, 375-376 | AZ, JA | Person-to-person register for cheers and invites; names without suffixes, さん in JA |
| 5 | 176, 178, 188-189, 204 | AZ, JA | "Snap or say", "I slipped", "Say it", the AI label length in AZ |
| 6 | 121, 221, 305 | AZ | Number and weekday suffixes inside ICU placeholders |
| 7 | 232, 248, 17, 18 | AZ | Longest labels: "Start check-in", "Invite a buddy", Health numbers, Physical, at 200% text |
| 8 | 78, 142, 363 | AZ, JA (+ legal) | Consent and data wording per market |
| 9 | 288, 285, 106 | AZ, JA | Questions that feed the score and were ambiguous in English |
| 10 | 369-378 | AZ, JA | Every notification: neutral, natural, polite, and short enough for the lock screen |
| 11 | 507-508, 514, 563-565, 548 | AZ, JA (+ Dr. Fatima) | F8: target-range line and doctor helper without "norma", "hədəf" or 目標; research words that don't reuse level words; "What it isn't" |
| 12 | 381-382, 405, 421, 522, 530 | AZ, JA | F8: Building progress (JA counters), the weight line ("bal" vs "xal"), the AZ ordinal "day 12" via `selectordinal` |
| 13 | 396, 403, 440, 454, 498 | JA, AZ | F8: the word for "part" (JA 要素, not 項目), good food groups, the Mood practice name |
| 14 | 533-543 | AZ, JA (+ Dr. Fatima) | F8: the 11 "Why this matters" lines, once Dr. Fatima approves the English |
| 15 | 523, 523a, 523b, 585 | AZ, JA (+ Dr. Fatima) | Decision 54 Day 1 lines: a start, not a wait; nothing that reads as "if you smoke today" |
| 16 | 611, 616, 619, 592 | AZ, JA (+ legal) | Account deletion: store notice, step-2 buttons, the partial-wipe line; "from now on" in the restart line |
| 17 | 600-607 | AZ, JA | App lock words (G104, G105), "Oldu" for OK, AZ `stillLocked` length at 200% |
| 18 | 523a, 523b, 585, 633-637, 646, 652, 653, 657, 660 | AZ, JA (+ Dr. Fatima) | Quit plan: the `{time}` lines (AZ "saat {time} olanda", JA 「2日目の4:00から」), the 3-of-7 sentence, the paused lines, the support line (patch and gum), the stop question; "elektron siqaretsiz" (G107) at 200%; whether 「禁煙プラン」 and 「禁煙開始日」 read naturally to someone who only uses 電子たばこ |
| 19 | 674, 672-673 | AZ, JA (+ Dr. Fatima) | Need help saved country: `otherShowing` must read as a plain fact, not an error or refusal; AZ "region ayarı" vs "bölgə" and the phone's own settings word; AZ length at 200% |
| 20 | 679, 680, 678, 677, 675 | AZ, JA (+ Dr. Fatima, legal) | Delete my account receipt states: the email promise "we'll delete your account for you" (AZ "biz siləcəyik", JA 「こちらで…削除します」); `keptToast` must not read as "you can't delete any more"; Keep my account neutral; plain words for an expired sign-in |
| 21 | 584a | AZ, JA (+ Dr. Fatima, legal) | Different answers about health information: AZ "bir-birindən fərqli cavablarınız var" and JA 「内容の異なるものがありました」 must sound natural and free of blame |
| 22 | 453a-453h, 575b, 575c, 590 | AZ, JA (+ Dr. Fatima, legal for 590) | Activity and the wheelchair question: AZ "təkərli kreslo" must clearly mean a wheelchair; respectful, no pity, no promise ([batch 37](native-review-batch-37.md)) |
| 23 | 699a, 699b, 699f | AZ, JA (+ Dr. Fatima, legal) | What is saved can't be read, a second account deletion, and a full phone: calm and clear, and "this app" must not sound like "any app" |
