# To-the-100: string inventory (English source pass)

| | |
|---|---|
| Version | 1 (first draft, week 2) |
| Owner | Seima (localisation). Key names checked with Sulaman; English fixes to agree with Halimat; health strings to Dr. Fatima |
| Last updated | 28 November 2026 |
| Source | Every quoted user-facing string in `docs/design/*.md` (README, onboarding, daily-check-in, home-and-pillars, weekly-review, other-screens, notifications, score-display-rules), plus the four new strings recommended in `docs/design/wireframes/README.md` |
| Status | All keys and fixes are **proposed**. Nothing here is native-approved. |
| Related | [Glossary](../process/glossary.md), [core-i18n key naming](../../packages/core-i18n/README.md#key-naming), [design foundations 4 and 6](../design/README.md), [PR checklist E and F](../process/pr-checklist.md), [compliance 2.3](../compliance/compliance.md#23-wording-rules-apply-to-app-store-listing-website-ads) |

This is the list Sulaman turns into `en.ts`, and the list the native reviewers and Dr. Fatima work through. It was drafted by an AI language reviewer. **A native speaker of each language must check every string in context before anything ships.** Section 12 lists the strings that need that most.

---

## 1. Summary of English copy problems

378 strings are listed: 370 quoted in the design specs and the wireframes README, and 8 marked **new** that the screens need but the specs don't quote. 111 of the quoted strings have a proposed English fix. The main problems:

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
| 83 | `onboarding.consent.noConsent` | You can turn this on later in Me | State: no consent | wrap | As above | You can turn this on later in Me. | TONE (missing full stop), GL G38 |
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
| 113 | `onboarding.baseline.title` | Four quick questions | Screen title | 30 | — | 4 quick questions | TONE (numerals rule) |
| 114 | `onboarding.baseline.vegDays` | On how many days a week do you eat vegetables? | Question 1 | wrap | Options 0-2 · 3-5 · 6-7 are ranges, formatted per language | — | — |
| 115 | `onboarding.baseline.closePeople` | How many people could you call in a crisis? | Question 2 (also quarterly review) | wrap | Options 0 · 1-2 · 3-5 · 6+ | If you needed help, how many people could you call? | HW ("crisis" sits near the Need help wording, G44), NR. If this is a validated item, the scoring spec wording wins |
| 116 | `onboarding.baseline.strengthDays` | How many days a week do you do strength exercise? | Question 3 | wrap | Options 0 · 1 · 2+ | On how many days a week do you do strength exercise? | — (matches question 1) |
| 117 | `onboarding.baseline.bloodPressure` | Do you know your blood pressure from the last year? | Question 4 | wrap | — | Do you know your blood pressure reading from the last 12 months? | HW, PZ (unclear what is asked) |
| 118 | `onboarding.baseline.roughly` | Roughly | Answer to question 4 | 14 | — | — | — |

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
| 229 | `home.today.sleepRow` | Sleep | Today row label; value "7 h 10 min" from `Intl` duration | 16 | `{duration}` | — | GL G14 |
| 230 | `home.today.sleepConfirm` | Confirm in check-in | Sleep value when no data | 24 | — | — | — |
| 231 | `home.today.stepsRow` | Steps | Today row; value "6,240 / 8,000" from `Intl` | 16 | `{steps}`, `{goal}` | — | — |
| 232 | `home.today.startCheckIn` | Start check-in | Primary button | 24 | — | — | GL G39, LEN (AZ +64%), NR |
| 233 | `home.today.finishCheckIn` | Finish check-in | Primary on day 1 (wireframes rec. 4) | 24 | — | — | new, LEN |
| 234 | `home.today.allDone` | All done for today. See you tomorrow. | Replaces the button when done | wrap | — | — | — |
| 235 | `home.focus.title` | This week's focus · Activity | Focus card heading | 40 | `{area}` from `term.pillar.*` | — | GL G41, PZ |
| 236 | `home.focus.progress` | 3 of 5 days | Under the progress bar | 16 | `{done}`, `{target, plural, …}` | — | PZ |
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
| 249 | `home.extras.title` | Extras this week | Card heading | 24 | — | — | GL G45 |
| 250 | `home.today.noStepData` | No step data · Check settings | Steps row after 4+ days | 34 | — | — | — |
| 251 | `home.notifications.turnOn` | Turn on reminders | Shown once after week 1 if declined | 24 | — | — | — |

---

## 7. How your score works, pillar detail, Areas to add, Progress

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 252 | `scoreInfo.title` | How your score works | Screen title | 30 | — | — | GL G46 |
| 253 | `scoreInfo.intro` | Your score adds up 11 habit areas linked to a longer, healthier life. Each area has points based on research. | Paragraph | wrap | — | Your score adds up 11 habit areas linked to a longer, healthier life. Each area's points are based on published research. | HW (compliance 2.3 allowed form "Based on published research") |
| 254 | `scoreInfo.groupPoints` | Body 39 · Daily habits 34 · Mind and people 17 · Health numbers 10 | Group rows with max points | 30 per row | One key `{group} · {points} points` | Physical · 39 points | GL G20, G03, PZ |
| 255 | `scoreInfo.measured` | X of 11 areas measured. Areas you haven't added don't lower your score; your score is worked out from the areas you have. | Explainer line | wrap | `{count}` | {count} of 11 areas measured. Areas you haven't added don't lower your score. It's based only on the areas you've added. | ID ("worked out"), PZ (long sentence with a semicolon) |
| 256 | `scoreInfo.methodLink` | Full method and sources | Link | 30 | — | — | — |
| 257 | `scoreInfo.whatChanged` | What changed this week | Link | 30 | — | — | — |
| 258 | `scoreInfo.footer` | A habits score, not a medical test. | Footer | wrap | — | — | GL G62, HW |
| 259 | `pillar.detail.nextStepTitle` | Your next step | Card title (from spec text and G42) | 24 | — | — | GL G42 |
| 260 | `pillar.detail.addNow` | Add now | Primary when not measured | 16 | — | — | — |
| 261 | `pillar.detail.whatCounts` | What counts | Section heading | 20 | — | — | ID (mild) |
| 262 | `pillar.activity.whatCountsLines` | Steps each day · Active minutes · Time sitting | Lines per area (one key per area) | wrap | — | — | LOC |
| 263 | `pillar.detail.thisWeek` | This week | Section heading | 20 | — | — | — |
| 264 | `pillar.detail.points` | 11 of 15 points | Small text | 20 | `{points}`, `{max}` | — | GL G03, NR (AZ "xal") |
| 265 | `pillar.detail.source` | From: phone steps and your check-ins · updated today | Small text | wrap | Sources as a list of keys joined by `Intl.ListFormat`; `{updated}` relative date | From your phone's steps and your check-ins · Updated today | PZ |
| 266 | `pillar.detail.whyMatters` | Why this matters · sources | Two links | 30 | Two keys: `whyMatters` and `sources` | Why this matters · Sources | PZ |
| 267 | `pillar.smokeFree.startQuit` | Start a quit plan | Smoke-free entry for current smokers | 24 | — | — | GL G53 |
| 268 | `pillar.healthNumbers.targetRange` | In my doctor's target range: Yes / No / Not sure | Health numbers detail rows; also Areas to add flow "In my doctor's target range?" | wrap | Answers use `common.*` | Is it in the target range your doctor gave you? | GL G60, HW, NR (AZ "norma" risk) |
| 269 | `areasToAdd.scanLabReport` | Scan a lab report | Areas to add input option | 24 | — | — | HW (import only, compliance 2.2) |
| 270 | `progress.history.title` | Score history | Progress section 1 (from spec text) | 24 | Range toggle "8 weeks / 6 months / 1 year" from ICU plural keys | — | — |
| 271 | `progress.moved.title` | Why my score moved | Progress section 2 | 30 | — | Why your score moved | TONE (second person rule) |
| 272 | `progress.moved.change` | +2 Activity · +1 Sleep | Biggest area changes | 30 | One key per direction: `{area} · {count} higher` and `{area} · {count} lower` | Activity · 2 higher | PZ (no bare signs; score display rules) |
| 273 | `progress.moved.newArea` | New area added: Health numbers | Note | 40 | `{area}` | — | PZ |
| 274 | `progress.past.title` | Past weekly reviews | Progress section 3 | 30 | — | — | GL G40 |
| 275 | `progress.empty` | Your progress appears after your first full week. | Empty state | wrap | — | Your progress will show here after your first full week. | — |

---

## 8. Weekly review

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 276 | `weeklyReview.week.wentWell` | What went well | Step 1 heading | 24 | — | — | — |
| 277 | `weeklyReview.week.stepsDays` | Steps: 5 of 7 days over 8,000 | Line | 40 | `{days}`, `{steps}` from `Intl` | Over 8,000 steps on 5 of 7 days | PZ |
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
| 336 | `quitPlan.screen.tellBuddy` | Tell a buddy you're quitting? | Optional prompt | wrap | — | — | GL G64 |
| 337 | `quitPlan.share.dayLine` | Quit plan day 12 | What the buddy sees | 24 | `{day}` | Quit plan · day 12 (same form as Home) | GL G53, PZ |
| 338 | `quitPlan.timeline.*` | (recovery timeline, not quoted) | Public health content | wrap | — | — | HW, NR (not counted) |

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
| 354 | `settings.privacy.export` | export my data | Row | 30 | — | Export my data | TONE (sentence case) |
| 355 | `settings.privacy.delete` | delete my account | Row | 30 | — | Delete my account | TONE (sentence case) |
| 356 | `settings.section.notifications` | Notifications | Section | 30 | — | — | — |
| 357 | `settings.notifications.showDetails` | Show details in notifications | Toggle (notifications spec) | 36 | — | — | N, HW |
| 358 | `settings.section.connected` | Connected data | Section | 30 | — | — | — |
| 359 | `settings.connected.fix` | Fix connection | Button | 20 | — | — | — |
| 360 | `settings.section.method` | Method and sources | Section | 30 | — | — | — |
| 361 | `settings.section.language` | Language and units | Section | 30 | — | — | — |
| 362 | `settings.section.help` | Help and contact | Section | 30 | — | — | — |
| 363 | `settings.delete.confirmTitle` | Delete everything? | Delete step 1 | 30 | — | — | LEGAL |

### Need help?

| # | Key | English source | Context | Max | Plural / placeholders | Fixed English | Flags |
|---|---|---|---|---|---|---|---|
| 364 | `needHelp.title` | You don't have to go through this alone | Screen title | wrap | — | — | GL G44, HW, NR |
| 365 | `needHelp.danger` | If you are in danger now, call [local emergency number]. | Above the large call button | wrap | `{number}` per country (AZ 112/103, JA 119/110; verify) | If you're in danger now, call {number}. | HW, LOC, NR |
| 366 | `needHelp.trustTitle` | Talk to someone you trust | Section | wrap | — | — | HW |
| 367 | `needHelp.messageBuddy` | (button to message a buddy) | Opens the phone's messaging app | 24 | — | Message a buddy | new, GL G64 |
| 368 | `needHelp.disclaimer` | To-the-100 is not a medical or emergency service. | Small text | wrap | — | — | HW, LEGAL, GL G01 |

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
