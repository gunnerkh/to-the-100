# Area detail and How your score works

| | |
|---|---|
| Status | **27 Dec 2026** (Halimat): active minutes from recorded workouts can add to Activity and never count against anyone; how the page shows them is in 9.1 ([ruling](../compliance/rulings-2026-12-27-active-minutes.md), section 2). For team builds only until a physician signs. **26 Dec 2026** (Halimat, step 1): every page asks only for what can be answered from it (RF-198); no "Start check-in" when the check-in has no question for the area (RF-208); the check-in opens at the top (5.1). New lines signed by Dr. Fatima, 26 Dec, except the one for Alcohol after a change to "No or rarely" ([texts.md](step1-2026-12-26/texts.md)). **19 Dec 2026** (Halimat, #424 review): What changed this week lists items since the last weekly review day, scoring update first, then added, then paused areas in Home order (14.4); its two lines use Dr. Fatima's signed English; `?section=whatChanged` moves screen reader focus to the heading (16.2); per-area test IDs (19). Why my score moved has its own spec, [why-score-moved.md](why-score-moved.md). **12 Dec 2026** (Halimat, RF-74): Alcohol safety line slot D2 (section 3); the focus helper on the next step card is the plain count, as built (5.3 rule 1, 14a). **12 Dec 2026** (Dr. Fatima): open item F7 resolved, `pillar.healthNumbers.askDoctor` and `gapExpired` signed ([F7 ruling 11.4](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)). **1.2**, 2 Dec 2026, round 22 (Halimat): Smoke-free quit-mode rows split into smoker and vaper rows (Day 1 lines for both, no "smoke-free days" for a vaper, section 11); the pre-approved 3-of-7 sentence placed with its test ID (section 14.3); the plan ends at the first anniversary (decision 61). **1.1**, 1 Dec 2026 (Halimat): founder decisions 54 (quit day 1) and 55 ("Turn it on"), and answers to Sulaman's three F8 questions (S1-S3, below). 1.0 for build, 30 Nov 2026. Scope approved by the founder on 30 Nov 2026. Replaces the short "How your score works" and "Pillar detail" sections in [Home, pillars and Progress](home-and-pillars.md) |
| Goal | Show one area plainly: where you are, what counts, what's missing (without blame), and one small next step. Explain the score honestly: what it is, what it isn't, and how strong the research behind each area is |
| Entry points | Home: Your areas rows, Health numbers row, Today's Sleep and Steps rows, score card ("How it works"). Me: "How your score works". [Why my score moved](why-score-moved.md) (area lines). Deep links (section 2.3) |
| Related | [PRD F8, F2, F5, F7, F9, F13](../product/prd.md), [scoring spec 3-10](../scoring/scoring-spec.md), [score display rules](score-display-rules.md), [Home build spec 6](home-and-pillars.md#6-your-areas-the-pillar-row-slot-f), [weekly review 8 (focus picker) and K6 (focus days)](weekly-review.md), [Need help 2](need-help.md#2-how-to-reach-it), [compliance 2.2, 2.3, 6.3, 6.4](../compliance/compliance.md), [glossary](../process/glossary.md) (G03, G04, G24-G27, G42, G46, G53, G59-G63), [string inventory 252-268](../localisation/string-inventory.md), [e2e test IDs](../qa/e2e.md#3-test-id-convention) |
| Data | `ScoreResult` and `PillarResult` from `@tothe100/core-scoring` (per-component `earned`/`max`), the input builder's windows, `focus`, `weekly_answers`, `periodic_answers`, `checkins`, `health_daily`, health number readings, profile (hide weight numbers, quit mode), score consent |
| Sign-off needed | Dr. Fatima (F4, F9 before release, and every string marked HW), Seima (all strings; AZ and JA), Malik (sections 19 and 22), Hirao (build note 20.3, progress counts). Kataoka's K1-K6 and Dr. Fatima's F1, F2, F3, F5, F6, F7 (12 Dec 2026), F8: resolved, see below |

> **Founder decisions K1-K6, 30 Nov 2026** (Kataoka's questions, section 23):
> - **K1:** area detail shows the area's weight ("worth up to 15 of the 100 points") and the user's points in the area ("11 of 15"); never the area's contribution to today's total (section 8).
> - **K2:** "Make it my focus" mid-week opens the confirm sheet; the new focus counts from today with its normal target; days already counted for the old focus stay counted (section 13).
> - **K3:** the Me row is renamed "How your score works" and opens the in-app screen ([other screens, Me row 8](other-screens.md#me-tab)).
> - **K4:** the public method page moves to Coming soon. The "Full method and sources" link is **hidden in v1** (section 14.1 row 11).
> - **K5:** current smokers see no points lines in Smoke-free (section 11). **Co-signed by Dr. Fatima (1 Dec 2026)** on one condition: How your score works says Smoke-free counts 0 until the quit date (section 14.3).
> - **K6:** the Home Smoke-free row in quit mode opens Smoke-free area detail, which has "Open your quit plan" (section 2.1).

> **Dr. Fatima's answers, 1 Dec 2026** ([f8-and-consent-answers-2026-12-01](../compliance/f8-and-consent-answers-2026-12-01.md), PR #85). F4, F7 and F9 stay open until before release.
> - **F1:** the research word "Good" becomes **"Moderate"** (`scoreInfo.evidence.moderate`), always after "Research:" so it can't read as "moderate drinking" (sections 12, 14.2).
> - **F2:** new `scoreInfo.whatItIsnt` text (section 14.1 row 3).
> - **F3:** no Body idea when BMI is under 18.5, or under 22 from age 65; unknown age uses the under-65 rule. Never show BMI, waist-to-height, VO2 max or an imported cardio-fitness grade (sections 5.3, 9.4, 9.8).
> - **F5:** agreed. Never "safe", "within limits" or "moderate drinking"; the limit is "the score's weekly line" (section 9.7).
> - **F6:** agreed. Also, Home's Today Sleep and Steps rows are hidden when score consent is off ([score display rules H1](score-display-rules.md#priority-table); section 2.1).
> - **F8:** new home lines and focus idea (section 11).

> **Founder decisions 54 and 55, 1 Dec 2026:**
> - **54, quit day 1:** when today is the quit date (the setup choice "Today", or the day a chosen date arrives), Smoke-free shows **no points** and a **"Day 1" message**. Points start from the first full smoke-free day, so they appear the next day (day 2). Section 11.
> - **55, "Turn it on":** the score-off "Turn it on" link opens the **health-data consent screen** (onboarding screen 3's consent, on its own), then returns. Sections 5.4, 14.1.

> **Answers for Sulaman (F8, PR #104), Halimat, 1 Dec 2026.** The spec now matches the build; no code change is needed for S1 or S2.
> - **S1, research meaning keys:** use `scoreInfo.evidenceMeaning.<level>` as built. A key can't be both a string and a branch, so `scoreInfo.evidence.<level>.meaning` was wrong in the spec. Sections 12, 14.2, 18.1.
> - **S2, "Not added yet":** use `pillar.detail.notAddedYet` ("Not added yet", G27) as built, for the visible level line (4.2) and the gap line (6.2). `term.level.notAddedA11yLabel` doesn't exist, and `home.areas.notAddedA11yLabel` is a screen-reader label with `{area}` in it, so it can't be the visible text. Sections 4.2, 6.2, 18.1.
> - **S3, the method date:** the date comes from the **scoring config**: a new `releasedOn` field (ISO date) next to `version`, set when a config version is locked (Hirao, `core-scoring`). The same date feeds "Scoring updated on {date}" (14.4). **Until `releasedOn` exists, ship the version line without a date**, as built ("Method version {version}"). Then `scoreInfo.version` becomes "Method version {version} · {date}" in one change with Seima. Section 14.1 row 12.

"Pillar" is an internal word (glossary G05). On screen it is always **area**. This spec calls the screen **area detail**; code may keep `pillar` in names and keys.

## 1. Rules these screens never break

1. **Next step first, numbers last.** Area detail opens with the area's name and level word, then one next step. Points come at the bottom in smaller text.
2. **One primary button at most**, and it lives in the next step card. How your score works has none.
3. **Missing is not bad.** A part with no data says "Not added yet" with a way to add it, never 0, "missing", "no data" or a warning. Every gap line is followed by, or sits under, the sentence that it doesn't lower the score.
4. **Kind, never judging.** No red or amber, no "low", "poor", "bad", "missed", no praise words. A real answer of 0 is shown as the user's answer, never as a failing mark.
5. **Points live only here.** Area detail is the only place area points appear (glossary G03; design foundations principle 2). Home, the weekly review and buddies never show them.
6. **Wellness wording only** (compliance 2.3). Every "why" line says "linked to a longer, healthier life" or describes research; nothing predicts lifespan, names a disease next to the user's data, or interprets a health number.
7. **The same numbers as the score.** Every level, point and part status comes from the same `ScoreResult` the score card uses. Area detail never recalculates on its own.

## 2. Entry points and navigation

### 2.1 Entry points

| From | Element (test ID) | Opens |
|---|---|---|
| Home, Your areas | Area row `home.area.<pillarId>` (all 11, including `healthNumbers`) | Area detail for that area |
| Home, Health numbers row card | The row (same `home.area.healthNumbers`) | Area detail: Health numbers |
| Home, Smoke-free row with "Quit plan ›" or "Quit plan · day 12 ›" | `home.area.smokeFree` | Area detail: Smoke-free (quit plan state, section 11). Always area detail, never the quit plan screen directly, so the row does one thing for everyone (K6, decided). The quit plan is one tap further, through "Open your quit plan" |
| Home, Today, Sleep row | `home.today.sleepRow` | Area detail: Sleep (except "Confirm in check-in", which opens the check-in, Home 4.1) |
| Home, Today, Steps row | `home.today.stepsRow` | Area detail: Activity ("Check settings" still opens Me → Connected data) |
| | | With score consent off, both Today rows are **hidden** (F6; [score display rules H1](score-display-rules.md#priority-table)), so with consent off area detail is reached only from Me → How your score works |
| Home, score card | Whole card, "How it works" | How your score works (Home 3.3; building state: the card opens Areas to add, the separate "How it works" link opens How your score works) |
| Home, score card | "See what changed" | How your score works, scrolled to What changed this week |
| Me | **Row "How your score works"** (G46), renamed from "Method and sources" (row 8, [other screens](other-screens.md#me-tab); K3, decided) | How your score works. From there, every area row opens its area detail, so area detail is reachable from Me in two taps, also when Home hides the areas (score consent off) |
| How your score works | Area row `scoreInfo.area.<pillarId>` | Area detail |
| Area detail | "Why this matters" | Why this matters screen for that area (section 12) |
| Area detail | "How your score works" | How your score works |
| [Why my score moved](why-score-moved.md) | Each area line | Area detail |

Not entry points in v1: notifications (none opens an area; the "Area to add" nudge is Coming soon, decision 71), the focus card (opens focus detail), the weekly review (its score card is not a button).

### 2.2 Screen type and Back

- Both screens are **pushed screens without the tab bar**, like the weekly review (design foundations 2). Top bar: **Back** at the start side ("‹ Back" at default text, chevron alone from 150%; screen reader "Back" in both). The chevron grows with the text, 24 pt at default up to 36 pt (150% and above), so it doesn't look tiny beside 200% text; the tap target stays 48 pt or more. No Close.
- **Back returns to where the user came from**, with its scroll position kept: Home, Me, How your score works or the previous area detail. Android system back and the iOS edge swipe do the same.
- Area detail → How your score works → another area detail is allowed; Back walks the stack. To stop loops, the "How your score works" link on area detail **pops back** instead of pushing when How your score works is already the screen under it.
- **After an action** started from area detail ("Add now", "Add a reading", "Start check-in", "Start a quit plan", "Turn it on"), the flow closes back to **area detail**, not Home, and area detail shows the new state at once (the score recalculates on save, scoring spec 8).

### 2.3 Routes and deep links

| Route (expo-router, suggested file) | Deep link | Notes |
|---|---|---|
| `/area/[pillar]` (`app/area/[pillar].tsx`) | `tothe100://area/sleep` | `pillar` is a `PillarId` (`activity`, `fitness`, `sleep`, `body`, `food`, `smokeFree`, `alcohol`, `mood`, `familyFriends`, `purpose`, `healthNumbers`) |
| `/area/[pillar]/why` | `tothe100://area/sleep/why` | Why this matters |
| `/how-score-works` | `tothe100://how-score-works`, `…?section=whatChanged` | `section` scrolls to that section; unknown values are ignored |

- Deep links exist for Maestro (`openLink`) and later use. **No v1 notification uses them.**
- Onboarding not finished: the link opens onboarding where the user left off, never the area. App lock on: unlock first, then the screen. Unknown `pillar`: How your score works. Opened with no screen under it: Back goes to Home.
- Home's `HomeLink` targets `area`, `howScoreWorks` and `whatChanged` stop opening the "not built" stub (`home.notBuilt.target.area.<pillarId>`, `.howScoreWorks`, `.whatChanged`); Malik's flows that assert those targets change in the same PR.

## 3. Area detail: layout

One scrolling column. Slots, top to bottom:

| Slot | Content | Shown |
|---|---|---|
| **A. Top bar** | Back | Always |
| **B. Header** | Area name (title, 22 pt default, heading) · one level line under it (section 4.2) | Always |
| **C. Need help?** | Secondary button "Need help?" (`help.link`, G44), full width, 48 pt, directly under the header | **Mood only**, in every state, including score off and loading ([need help 2](need-help.md#2-how-to-reach-it)) |
| **D. Your next step** | Card: title "Your next step" (G42) · one action line (body bold) · optional helper line · at most one primary button or one text link (section 5) | Every state except loading and error; score off shows its own card |
| **D2. Alcohol safety line** | Secondary plain text under the next step card: "If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day." (`focusDetail.alcoholCaution`, test ID `area.detail.alcoholCaution`). Never red, never an alert, no icon. Signed 12 Dec, physician confirmation still needed before beta ([Dr. Fatima, rulings 5.5](../compliance/self-harm-sheet-rulings-2026-12-04.md)) | **Alcohol only**, when there were drinks, answered in the check-in or logged with Snap or say (above 0 g, RF-147), on 6 or 7 of today and the 6 days before. Never only because answers are missing. **When health information isn't on** (off, paused or never answered), drinks answers and logs aren't read for this: the note always shows here, and nothing is offered (Dr. Fatima, 23 Dec 2026). The focus page closes by itself then. It looks at the drinks logged, not at the setup answer, so it also shows without a "Yes" in setup. "An alcohol-free day" has its own, stricter rule ([focus detail 10.2](focus-detail.md#102-targets-idea-by-idea) row 9; RF-146) |
| **E. What counts** | Heading · one row per part of the area: part name (body bold), one help line (secondary) where listed, one status line (body) or a gap line with an "Add" link (section 6) | Always (without status lines when the score is off) |
| **F. Your data** | Heading · one short list per area (section 7), each with its period ("Last 7 days") | Only when the area has a list and at least one value in it |
| **G. Points and sources** | Small text (secondary size): heading "Points" · area points · one line per part · the area's weight · "From …" · "Latest data: …" · links "Why this matters" and "How your score works" (section 8) | Always; some lines hidden by state |

- Cards: 16 pt padding, 28 pt corners. Since Morning Garden (25 Dec 2026, `looks-2026-12-25/screens-1.html` 6) E, F and the points in G are cards too, each under its own heading.
- **Points:** the area points in bold with a neutral bar under them, hidden from the screen reader; the part lines follow in the card, the other lines and links below it.
- **No charts in v1.** Lists read well with a screen reader and at 200%. Each list row may have a thin neutral bar after the value at default text (length = value ÷ the highest value in that list; decorative, hidden from the screen reader, no target line, no colour by value). No bars from 150%.
- Level pill: the same component as the Home row (word in a tinted pill: neutral, blue, green with a tick; G24-G26), without the "›": the header opens nothing.

## 4. States

### 4.1 Which state applies (first true row wins)

| # | State | Condition |
|---|---|---|
| S0 | **Loading** | No stored `ScoreResult` yet on this phone (only on the very first open; normally it opens at once from the stored result) |
| S1 | **Score off** | Score consent off ([score display rules H1](score-display-rules.md#priority-table)) |
| S2 | **Quit plan** (Smoke-free only) | `level = quitPlan`: a current tobacco smoker with or without quit mode, or a vaper in quit mode up to the quit date or after 3 slip days in 7 (decision 59; section 11) |
| S3 | **Not added** | `measured = false` and no progress toward the required part's minimum (section 4.3), except Food that was logged before (S4) |
| S4 | **Building** | `measured = false` and the required part has some data but not its minimum (for example 2 of 4 days with steps). Food also at 0 of 3, when it was logged before (4.3) |
| S5 | **Partial** | `measured = true` and at least one part that can be added for this user has `earned = null` |
| S6 | **Full** | `measured = true` and every part that can be added for this user has a value |

**Activity while steps don't count for this person** (31 Dec 2026) is its own state, after S1 and before S3: "Not measured" (4.5).

**Parts that can't be added for this user are left out of E and G**, never shown as missing: parts nothing in the app can fill yet (Activity "Active minutes", Fitness "Cardio fitness" and "Functional test", Sleep "Regular times", Mood "Your practice"; the list is `partsWithoutSource` in `apps/mobile/src/areaDetail.ts`, and a part comes back with its source), Mood "Wellbeing questions" where WHO-5 is off for the language (`weeklyReview.who5Enabled`), Health numbers "Blood sugar" when the user has chosen not to be scored on it (scoring 6.5; shown as one neutral line, section 10). The functional test stays listed in How your score works. So a Fitness user with strength days is **Full** for now.

**Activity, "Active minutes" (27 Dec 2026)** is never a part that "can be added": it doesn't decide between Partial and Full, and it never has a gap line. Its row in E follows 9.1.

Partial is not worse than Full. Both show the level, the next step and points; the only difference is the gap lines.

### 4.2 What each slot shows

| Slot | S1 Score off | S3 Not added | S4 Building | S5 Partial | S6 Full |
|---|---|---|---|---|---|
| B level line | Nothing under the name | "Not added yet" (`pillar.detail.notAddedYet`, G27; S2 answer), plain text | "Building · 2 of 4 days" (`pillar.detail.levelBuilding`) | Level pill | Level pill |
| C (Mood) | Need help? | Need help? | Need help? | Need help? | Need help? |
| D next step | Score-off card (section 5.4) | How to add it (5.1) | Progress and how to continue (5.2) | One small step (5.3) | One small step (5.3) |
| E what counts | Part names and help lines only, no status | Every part as a gap line | Status lines; gap lines for empty parts | Status lines; gap lines for empty parts | Status lines |
| F your data | Hidden | Hidden | Shown if the list has a value | Shown | Shown |
| G points | Weight line, "Why this matters", "How your score works" only | Weight line + "Not counted yet. Areas you haven't added don't lower your score." (`pillar.detail.notCounted`; not in the saved cases, 5.2) + links | Same as Not added | Everything, plus the counted-parts line | Everything |

Smoke-free S2 and Health numbers have their own layouts in sections 11 and 10.

### 4.3 Building: what counts as progress

The engine returns this count as `PillarResult.progress` (build note 20.3, done). It uses the minimum-data rules in scoring spec 5 (config `minimumData`) for the **required** part:

| Area | Required part | Progress unit | Need |
|---|---|---|---|
| Activity | Steps | days with steps in the last 7 | 4 |
| Food | Food check-ins | logged days in the last 7. In a break Food stays measured for up to 14 days (5.3; scoring 5) | 3 |
| Alcohol | Drinks answers | answered days in the last 7 | 4 |
| Sleep | Sleep length | nights in the last 7 | 4 |
| Mood | Mood check-ins | mood taps in the last 30 days | 8 |
| Fitness and strength | Strength days (no watch VO2 max) | weeks answered in the last 4 | 2 |
| Family and friends | Social days (no close-people answer) | weeks answered in the last 4 | 2 |

**Food at 0 of 3:** someone who logged food before, but has no logged day that counts now, is Building ("Building · 0 of 3 days"), not Not added. Home reads "Food, not measured yet".

Areas made of one answer (Smoke-free, Body, Purpose, Health numbers, and Family and friends with a close-people answer) are never Building: one answer measures them.

### 4.4 Loading, error, offline, app lock

- **Loading (S0):** skeleton of the header, the next step card and two rows, for up to 1 second; screen reader "Loading {area}" (`pillar.detail.loadingA11y`). Never a 0 or an empty level.
- **Error** (the stored result can't be read): "Couldn't load this area. Try again." (`pillar.detail.error`) with "Try again" (`common.tryAgain`). Back still works. Mood keeps Need help? above it.
- **The same error when what is saved for an area that isn't measured can't be read** (26 Dec 2026): the health readings for Health numbers; the weekly answers for Body, Purpose, Family and friends, and Fitness and strength. The page never says "Not added yet" then, because something may be saved. An area that is measured shows its level as normal. **A part inside it that asks for an answer** (waist in Body, groups in Family and friends; RF-216, 1 Jan 2027) then has its name and help line only, also for a screen reader: no "Not added yet", no "Add". The same error with "Try again" stands under the list of parts (`area.detail.partsError`). While it stands there is no next step card: not "You have all {n} points", no idea and not "nothing to change", because the points may be different once the answer is read (Hirao and Halimat, 1 Jan 2027). A focus for this area still shows, and the card is back once "Try again" works.
- **Offline:** everything works (all data and scoring are on the phone). Only links to the web change: source links on Why this matters (and "Full method and sources", once the public page exists; hidden in v1, K4) show "Needs internet" (`snap.offline.needsInternet` pattern; key `pillar.why.needsInternet`) and do nothing when tapped. No "Offline" banner on these screens (Home owns it).
- **App lock:** hidden in the app switcher like every screen.

### 4.5 Activity and the wheelchair question

Built 31 Dec 2026 (PRD-002, RF-249, [decision 103](../product/decisions-log.md); texts and rules signed by Dr. Fatima, 31 Dec 2026, until a physician signs). Steps say something about activity only for someone who answered "No" to "Do you use a wheelchair?" (scoring spec 6.1).

| Answer | Level line (B) | In place of the next step card | Below it |
|---|---|---|---|
| **No** | As every area (4.2) | The next step card | As every area |
| **Yes** | "Not measured" (`pillar.detail.notMeasured`) | "The app can't measure Activity yet for people who use a wheelchair. It isn't counted as 0. Any 6 other areas are enough for a score." (`pillar.activity.wheelchair.notMeasured`), with the text link "Change answer" (`pillar.activity.wheelchair.change`), which opens the question in Profile | "Why this matters" and "How your score works" |
| **Not answered** (skipped in setup, or deleted with the health information) | "Not measured" | "Do you use a wheelchair?" (`onboarding.profile.wheelchair`), "Activity isn't counted until this question is answered. Your answer tells the app if it can measure Activity for you." (`pillar.activity.wheelchair.line`), and the answers Yes and No | The same two links |

- **Left out in both cases:** What counts, Your data, Points, the weight line, "Areas you haven't added…" and every line about steps or the phone's settings.
- **The question:** nothing is picked before a tap, and leaving without an answer is fine. No reminder and no pop-up. A tap saves as in [Profile](profile.md). If it can't be saved, the usual line shows and the question stays.
- **After "No"** Activity is back at once, from the steps the health app already has. After an answer, screen-reader focus goes to the page title, because the question is gone.
- **Only while the health agreement is on.** Off or paused: the page of 5.4, without the question.
- **Words that never show here:** anything that says or hints that someone can't be active or should move more, "because of", "0 steps", "0 of 4 days", "missing", "soon" or a date. "Yet" stays.
- "Change answer" is read as "Change answer: Do you use a wheelchair?" (`pillar.activity.wheelchair.changeA11y`).

### 4.6 Activity with recorded workouts: every state

Halimat, 1 Jan 2027. **Approved by the founder, 1 Jan 2027 ([decision 104](../product/decisions-log.md)); not built yet:** [activity-strength.html](wireframes/activity-strength.html), frames 1, 2, 3 and 6. The rules and the signed texts are in Dr. Fatima's ruling of 27 Dec 2026 on active minutes, in scoring spec 6.1 and in 9.1 (all three come with pull request 598, which goes first). For team builds only until a physician signs.

The row "Active minutes" stands second in What counts, between Steps and Sitting. It always has its name, its help line and the three signed lines of 9.1. Only the number and the line in Points change:

| State | Number in the row | Line in Points |
|---|---|---|
| No permission yet, or refused | None | None |
| Permission, but no workouts | None | None |
| Workouts that raise the Activity result | "160 active minutes in the last 7 days" | "Active minutes: 5 of 5" |
| Workouts that don't raise it | "30 active minutes in the last 7 days" | None |
| The same workout from two sources (for example watch and phone) | Counted once. Nothing says so | As above |
| Workouts older than 7 days | Not in the number. None left: no number. Nothing says that points went | As above |
| Workouts can't be read, or fewer than 7 full days can | None | None |
| Steps aren't measured yet (S3, S4) | As above, if there is one | None: Activity isn't measured |
| Wheelchair "Yes", or not answered | No row at all: the page of 4.5 | No Points |
| Score off or paused | Name and help only, without the three lines | No part lines |

- **No permission, no workouts and can't be read look the same on purpose.** An iPhone never says which it is, and few or none is never a gap. So the row has no "0", "—", "Not added yet", "Add", "Check settings" or error text. Permission is asked as in [permissions 7.2](permissions.md#72-people-who-are-already-connected-one-question).
- If the steps can't be read either, the steps row and the next step card say so, as today.
- **While the page is open,** a new reading may change the number. It isn't announced, and focus stays.
- **VoiceOver and TalkBack** read the row as one element, then each of the three lines as its own: "Active minutes. From your recorded workouts. Running and interval training count double. 160 active minutes in the last 7 days." Without a number, it ends after "count double." Nothing is added, such as "nothing recorded". In Points: "Active minutes: 5 of 5".
- **200% text on a 360 pt phone:** everything in the row stands in one column and wraps; nothing is cut or folded away. The longest text is the first line in Azerbaijani (frame 6). "Your next step" stays above it, so its button doesn't move.
- **Dark mode:** the theme's dark colours, no new ones. The number has the same colour as the other rows' lines, whether it adds points or not.

**Tests (Malik):** each row of the table, in light and dark; no "0 active minutes", "0 of 5" or "Check settings" in the row in any state; a workout that is in two sources doubles nothing; with wheelchair "Yes" and a recorded workout, no active minutes anywhere on the page; English, Azerbaijani and Japanese at 200% on 360 x 800.

## 5. Your next step

The card always has the title "Your next step" (`pillar.detail.nextStepTitle`, G42), one action line, and at most one button. Which variant shows:

**No longer hidden (RF-192 hid them from 25 Dec 2026):** "Add now" and "Add" are back since Areas to add (step 1). "Check settings" is back since [Connected data](connected-data.md) (step 2e) and opens it, only on a connected phone. On a phone that isn't connected, the Connect text shows instead. On a phone that can't share health data, or until its status is known, neither shows: the action line and helper stay, with no button. This applies to every table in this file.

**One rule for every area (RF-198, 26 Dec 2026): a page asks only for something the person can answer from it.** The line and its button always belong together. If nothing can be answered now, there is no button and the line says when the question comes, never "Nothing more to do today." unless today's question is really answered.

### 5.1 Not added (S3): how to add it

| Area | Action line (key) | Button | Opens |
|---|---|---|---|
| Activity | "Steps come from your phone or watch. None have arrived yet." (`pillar.activity.add`) | "Check settings" (`home.checkSettings`). While this phone isn't connected: the Connect text ([permissions 7.1](permissions.md#71-connecting-after-setup-rf-154)) | Me → Connected data (G88); the Connect text opens the connect step |
| Food | "Answer the food question in today's check-in." (`pillar.food.add`) | "Start check-in" (`home.startCheckIn`) | The check-in |
| Alcohol, question skipped in setup | "Answer one question about alcohol." (`pillar.alcohol.addQuestion`, signed 26 Dec) | "Add now" | `/add/alcohol` |
| Alcohol, the person drinks | "Answer the drinks question in today's check-in." (`pillar.alcohol.add`) | "Start check-in" | The check-in |
| Sleep | "Confirm last night's sleep in today's check-in." (`pillar.sleep.add`) | "Start check-in" | The check-in |
| Mood | "Tap how you feel in today's check-in." (`pillar.mood.add`) | "Start check-in" | The check-in |
| Fitness and strength | "Tell us on how many days you did strength exercise this week." (`pillar.fitness.add`) | "Add now" (`pillar.detail.addNow`) | The strength days question on its own ([weekly review 5.3](weekly-review.md#53-strength-days) screen, saves `weekly_answers.strength_days` for the current review week) |
| Family and friends | "Answer one question about people you can count on." (`pillar.familyFriends.add`) | "Add now" | The close-people question on its own (weekly review 7, `periodic_answers 'close_people'`) |
| Body | "Add your weight. It takes a few seconds." (`pillar.body.add`); no height in the profile: "Add your height and weight." (`pillar.body.addWithHeight`); only the height missing: "Add your height." (`pillar.body.addHeight`, signed 26 Dec) | "Add now" | `/add/weight`, or `/add/height` when only the height is missing |
| Purpose | "Answer 2 short questions. About 30 seconds." (`pillar.purpose.add`) | "Add now" | The two purpose statements on their own (weekly review 7) |
| Smoke-free (tobacco question skipped) | "Answer one question about tobacco. About 10 seconds." (`pillar.smokeFree.add`) | "Add now" | The tobacco question ([onboarding screen 5](onboarding.md)) on its own |
| Health numbers | Section 10 | "Add a reading" | Section 10 |

- **The check-in always opens at the top, not at the area's card** (decided 26 Dec 2026, RF-208; as built). The check-in is one short list. Starting in the middle would hide the cards above, and people would finish without seeing them.
- **"Start check-in" shows only when the check-in, opened now, has an unanswered card for this area.** Otherwise no button and the lines in 5.2. This holds here too.
- Under the action line, for every area: "Areas you haven't added don't lower your score." (`pillar.detail.addHelper`, the G43 line), secondary text.
- **Check-in already done today** (Food, Alcohol, Sleep, Mood answered today but the area still needs more days): this is Building, not Not added.
- **Health permission denied** (Activity, Sleep): the same Activity line; Sleep keeps the check-in route. The button: on iPhone, once the app has asked, "Check settings". On Android with nothing allowed, the phone counts as not connected, so the Connect text; if another item is allowed, "Check settings". On iOS denied and "no data" look the same, so the copy never says "denied" (scoring spec 10).

### 5.2 Building (S4): keep going

- Action line: "{have} of {need} days so far. {area} joins your score at {need}." (`pillar.detail.buildingLine`, ICU `unit` select: days, nights, mood check-ins, weeks; section 18).
- **Three cases come first, before the line above and before the table** (26 Dec 2026, exact conditions in [Areas to add A1](home-and-pillars.md#a1-what-counts-as-an-item)). The card has only this one line, no button and no helper:
  - **Alcohol, not measured and the saved answer is "No or rarely":** "This area updates by itself 7 days after your last check-in with drinks." (`pillar.alcohol.updatesItself`), with any number of answered days. It stops when the area is measured, or when the answer becomes "Yes".
  - **Fitness and strength, not measured, this review week answered and the review day not reached:** "Your answer counts from your review day. This area is measured once you have 2 weekly answers." (`pillar.fitness.countsFromReview`).
  - **Health numbers, not measured, with a saved reading that doesn't count** ("No" or "Not sure"): section 10.
  - **Level line (B) in these cases:** "Saved, not measured right now" (`pillar.detail.savedNotMeasured`, signed 26 Dec, [rulings 5.8](../compliance/step1-rulings-2026-12-26.md#58-saved-but-not-measured-what-the-screen-reader-says-26-dec)), plain text, instead of "Not added yet" or "Building · …". The heading for the screen reader follows: "Health numbers. Saved, not measured right now." Home shows "—" and reads `home.areas.savedA11yLabel`. Both change in the same pull request.
  - **Points (G) in these cases:** the weight line and the links only. **No `pillar.detail.notCounted`** ("Not counted yet. Areas you haven't added…"): the person has added something, and "yet" promises that a reading will count (rulings 5.7). The level line and the card already say it, so nothing replaces it (decided 26 Dec 2026).
  - **A fourth case for the level line, Points and Home's label only** (31 Dec 2026): Health numbers, not measured, blood sugar left out of the score, and a blood sugar reading from the last 12 months saved, with any answer ([health numbers 5.2](health-numbers.md#52-leave-blood-sugar-out-of-my-score-ruling-9-hn8-part-2)). If no other reading from the last 12 months is saved, the next step card stays as in section 10 (blood pressure, with its button), and the area stays in Areas to add. With another one (blood pressure or cholesterol), the saved reading case above applies: its line in the card, no button, and not in Areas to add.
  - **Alcohol, What counts:** its only part says "Saved, not measured right now", so "Parts you haven't added don't lower this area." doesn't show under it.
- Then the first row that fits (RF-208, 26 Dec 2026):

| Case | Button | Helper line |
|---|---|---|
| Food, Alcohol, Sleep, Mood: the check-in, opened now, has an unanswered card for this area | "Start check-in" | None |
| Today is already answered | None | "Nothing more to do today." (`pillar.detail.buildingDoneToday`) |
| Food or Alcohol, 04:00-11:59, yesterday answered: today's question isn't there yet | None | "The food question comes back at {time}." (`pillar.food.buildingLater`, signed 26 Dec) / "The drinks question comes back at {time}." (`pillar.alcohol.buildingLater`, signed 26 Dec). `{time}` is `checkIn.morningUntil` (12:00) in the locale's format |
| Fitness and strength, Family and friends: this review week not answered | "Add now" | None |
| The same, this week answered (Fitness: only from the review day on) | None | "Your weekly review asks about this every week." (`pillar.detail.buildingWeekly`, signed 26 Dec) |

- Ask the check-in plan whether it has the card; don't work it out again from the clock ([daily check-in 4.3](daily-check-in.md#43-which-day-each-card-records)). The page looks again at 04:00, at 12:00 and when the app comes to the front.
- Activity and Sleep from Health: no button; helper "This fills in by itself from your phone or watch." (`pillar.detail.buildingAuto`).

### 5.3 Measured (S5, S6): one small step

**Food in a break** (SCO-003, 31 Dec 2026): while the last value counts, one line right under the header says until when (`pillar.food.stillCounts`), with "Start check-in" (`home.startCheckIn`) as a text link while the check-in has an open food card. The card below stays as it is. Only on this page: nothing on Home or in the weekly review. Never "this week" beside it, never blame. Test IDs `area.detail.foodCarried`, `area.detail.foodCarried.startCheckIn`.

Worked out when the screen opens, in this order:

0. **This area is next week's focus, saved today** (review day after "Save my week", or "Make it my focus" after it; RF-262, Halimat, 1 Jan 2027): "Next week's focus" (`weeklyReview.focus.title`, secondary), the focus action, "Starts tomorrow" (`home.focus.startsTomorrow`, secondary). No button, no day count and no link: "See your focus" means this week's. The focus can still be changed from Home's focus card. It comes before this week's focus in the same area, as on Home. Hidden by the wheelchair question: this rule doesn't apply. From the next check-in day (04:00) rule 1 applies by itself. Screen reader: the lines in order, nothing announced when the page opens. Test ID `area.detail.nextStep.nextFocus`.
1. **This area is this week's focus:** action line = the focus action; helper = the plain count only (`home.focus.days`, "3 of 5 days", "1 of 1 day"), with no "starts today" or "done for this week" ending; text link "See your focus" (`pillar.detail.seeFocus`) to focus detail. No primary button. Line above the action: "This week's focus" (`home.focus.titleNone`). Test ID `area.detail.nextStep.isFocus`. *(RF-74, 12 Dec 2026: the spec now matches the build. This card only points to the focus; Home and focus detail carry the full line. The count is the same number on all three.)*
2. **All available points earned** (`earned = available`): "You have all {points} points from the parts measured now." (`pillar.detail.allPoints`). No button and no link: "Add now" beside it sounds as if something is still needed. A part that can still be added (S5) keeps its own link or line under "What counts" (6.2). *(Halimat, 26 Dec 2026, look part 5.)*
3. **Otherwise:** the first idea from the focus library for this area (`focusIdea.<pillarId>.*`) that fits the user, using the **same filter as the focus picker** ([weekly review 8](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker)): typical day, the wheelchair question (4.5), quit mode, and never this week's focus action. A focus that is hidden because of that question ([weekly review 8](weekly-review.md#8-step-5-next-weeks-focus-the-focus-picker)) counts as no focus here. Primary **"Make it my focus"** (`common.makeItMyFocus`). Section 13 says what it does.
4. **No idea fits:** "Nothing to change here right now." (`pillar.detail.nothingToChange`). No button.
   **Another phone on the account (RF-267; Halimat, 31 Dec 2026):** "An alcohol-free day" follows the same rule as in the [weekly review](weekly-review.md), step 5: no waiting, it never appears on an open page, and it is not saved without a sync since the app was opened (`common.actionError` under the button, test ID `area.detail.nextStep.error`). If the sync rules it out, the next idea or `pillar.detail.nothingToChange` takes its place in the same card. Focus stays; the new step is read once, only while this page is in front: `pillar.detail.makeFocusA11y`, or `pillar.detail.nothingToChange` when no idea is left. A tap in the next second does nothing: no message and no disabled look. A second tap works, and the toast names what was saved.

Area exceptions:
- **Body:** ideas are food and activity habits, never weight loss (compliance 6.3). **No idea when the BMI is in a band the scoring config scores lower for being low** (F3, Dr. Fatima, 1 Dec 2026): under 18.5 before age 65, under 22 from age 65. No birth year: the under-65 rule. Then the Body card shows rule 4's line ("Nothing to change here right now.") and no button. Read the cut-offs from the scoring config's BMI bands, not from constants in the screen.
- **Health numbers:** section 10.
- **Smoke-free:** section 11.
- **Mood:** ideas are practices ("Five quiet minutes for yourself each day"), never about the mood answers. The card never mentions mood level.

### 5.4 Score off (S1)

- Card title: "Your score is off" (`pillar.detail.scoreOffTitle`) in place of "Your next step".
- Line: "Turn it on to see your level, points and next step for this area." (`pillar.detail.scoreOffBody`).
- Text link (not a primary button; H1 allows no nag): "Turn it on" (`pillar.detail.scoreOffTurnOn`) → the **health-data consent screen** → back to area detail (**decision 55**, 1 Dec 2026). The score consent *is* the health-data consent; there is no separate score consent screen.
  - The screen is onboarding screen 3's consent shown on its own (same text, same keys, same consent version and test IDs as the Me → Privacy and data toggle, [other screens, consent ruling copy 2](other-screens.md#consent-ruling-copy-halimat-30-nov-2026)), pushed over area detail, with **Back** instead of the onboarding progress bar. No other onboarding screens follow.
  - **Agree** (the screen's primary button, "Connect Apple Health" / "Connect Health Connect", with the tick box where the market has it): stores the health-data consent (`granted = true`) at the current version, then runs the same connect step as onboarding (if the phone already asked for Health access, it continues without a new prompt). Then it closes, and area detail shows the area's normal state at once (the score recalculates; answers kept under decision 51 count again). Focus goes to the header. **Health access denied, Health Connect not installed or not supported:** the consent is still stored (it also covers answers the user types), the screen closes the same way, and Activity and Sleep show their usual gaps, with the link of 5.1: "Check settings", the Connect text (Android with nothing allowed, or Health Connect not installed), or none on a phone that isn't supported. No onboarding "Continue" screens in this route.
  - **"Continue without agreeing"** (`onboarding.consent.notNow`): stores a "no", returns to the same S1 card. **✕ or Back:** stores nothing, returns to the card as it was. No message, no second ask.
  - **AI reading stays off** after agreeing (other screens, consent ruling copy 2: turning health back on never turns AI back on).
  - The same route serves every "Turn it on" link: Home's "Your score is off · Turn it on" (Home 3.3), How your score works row 1 (14.1), and this card. Each returns to the screen it came from.
  - Test IDs: the link `area.detail.nextStep.turnOn` (exists); the consent screen uses its existing onboarding screen 3 IDs.

**Score paused (RF-156, 23 Dec 2026).** When a "yes" to the health agreement waits for a new answer or an app update, the page is as S1, with other words on the card (signed by Dr. Fatima):
- Title "Your score is paused" (`pillar.detail.scorePausedTitle`), line "You'll see your level, points and next step for this area when your score is on again." (`pillar.detail.scorePausedBody`), link "See why" (`pillar.detail.scorePausedSeeWhy`, test ID `area.detail.nextStep.seeWhy`).
- The link opens the same screen, which says why. "Continue without agreeing" changes the card to "Your score is off"; ✕ keeps "paused".
- Never answered, or a "no": the "off" words above, also when the app is too old for the agreement.

## 6. What counts (slot E)

### 6.1 Rows

- Heading "What counts" (`pillar.detail.whatCounts`).
- One row per part that can be added for this user (4.1), in the order of section 9. Each row:
  1. **Part name**, body bold (`pillar.<pillarId>.<componentId>.name`).
  2. **Help line**, secondary, where section 9 has one (`….help`): what the part is, in plain words.
  3. **Status line**, body (`….status`), from the user's data, or a **gap line** (6.2). In S4 the count ("1 of 3 days") is only in the level line and the card: it belongs to the area, not to one part. *(Halimat, 31 Dec 2026; replaces a progress line on the required part.)*
- A row is one screen-reader element (section 16); the "Add" link is a separate button.
- Values use the user's number format and units ("6,240"; AZ "6.240", provisional, [glossary RF-59](../process/glossary.md#number-format-note-rf-59-halimat-14-dec-2026-provisional); JA 「6,240」; kg or lb; cm or in; mmol/L or mg/dL).
- A real answer of 0 shows as the answer ("0 days a week on average"), never hidden and never styled differently.

### 6.2 Gap lines (data gaps)

| Gap | Line | Link |
|---|---|---|
| Never added, can add now | "Not added yet" (`pillar.detail.notAddedYet`) | "Add" (`pillar.detail.addPart`), to the same target as 5.1 for that part |
| **Area is Building (S4)**, on the parts the daily check-in fills: both Food parts, Alcohol `pattern`, Mood `trend` (Halimat, 31 Dec 2026) | "Asked in your daily check-in" (`pillar.detail.gapCheckIn`) | None (the card has "Start check-in" when there is something to answer) |
| Comes from the weekly review | "Asked in your weekly review" (`pillar.detail.gapWeeklyReview`) | None (review day brings it) |
| Comes from Health and nothing arrived | "Comes from your phone or watch" (`pillar.detail.gapDevice`) | "Check settings" (`home.checkSettings`), or the Connect text while this phone isn't connected (5.1). **Known gap, for a later text round (27 Dec 2026):** a screen reader reads this link without the name of the part, unlike "Add". It needs a new text in three languages |
| Expired (scoring spec 5) | "Last added {monthYear}. You can add a new one." (`pillar.detail.gapExpired`, changed and signed by Dr. Fatima, 26 Dec 2026) | "Add" |
| Optional part the user didn't use | Section 9 line for that part | As listed |

- **Under the last row of E, when any gap shows:** "Parts you haven't added don't lower this area." (`pillar.detail.gapHelper`), secondary.
  - It doesn't show for the lines "Asked in your daily check-in" and "Saved, not measured right now" alone: those parts have answers.
- Gap lines never use "missing", "incomplete", "expired" or a warning icon. The expired line names the month only ("Last added August 2025").

## 7. Your data (slot F)

- Heading "Your data" (`pillar.detail.yourData`). Under it, each list has its own period line, so a 4-week list never reads as "this week".
- Rows newest first. Day rows: "Today so far" (`pillar.detail.todaySoFar`) for today, then local short date ("Sat 28 Nov"; AZ "28 noy, şnb"; JA 「11/28（土）」). Week rows: "Week to {date}" (`pillar.detail.weekTo`), weeks ending on the user's review day.
- No value: "—" (screen reader "nothing recorded", `pillar.detail.nothingA11y`). Never 0 for a missing day.
- No target lines, no "goal reached" ticks, no colour by value.

| Area | List (key for the period line) | Row value |
|---|---|---|
| Activity | Steps, last 7 days (`pillar.activity.data`) | "6,240" |
| Food | Food, last 7 days (`pillar.food.data`) | "4 good groups · 1 limit food" (`pillar.food.dataRow`); "—" when not answered |
| Alcohol | Alcohol, last 7 days (`pillar.alcohol.data`) | "None" (`checkIn.drinks.none`) or "{count} drinks" (`pillar.alcohol.dataRow`); non-drinkers: no list |
| Sleep | Sleep, last 7 nights (`pillar.sleep.data`) | "7 h 10 min · 23:15-06:25" (`pillar.sleep.dataRow`); confirmed in the check-in without times: the length only |
| Fitness and strength | Strength days, last 4 weeks (`pillar.fitness.data`) | "2 days" (`pillar.detail.daysValue`) |
| Family and friends | Days with a real conversation, last 4 weeks (`pillar.familyFriends.data`) | "3 days" |
| Mood | Practice days, last 4 weeks (`pillar.mood.data`) | "3 days". **No list of mood answers** (open question F4) |
| Body, Purpose, Smoke-free, Health numbers | No list | — |

### 7.1 What you logged (step 3c)

Halimat, 2 January 2027. **Approved by the founder, 2 January 2027 (decision 111); not built yet:** [activities-and-people.html](wireframes/activities-and-people.html), frames 13 to 19, 24, 27 and 30. Only on **Activity** and on **Family and friends**. How entries are made: [snap-confirm 4.8](snap-confirm.md#48-activities-and-time-with-people-step-3c).

**Place: slot H, the last thing on the page,** under "Why this matters" and "How your score works". The list can grow for years, and this way nothing stands below it that would move. The next step, What counts, Your data and Points stay as they are.

| Part | Rule |
|---|---|
| Heading | "What you logged", and under it "Logging this doesn't change your score." With pull request 4, on Activity only: "Of the activities you log, only strength exercise can change your score." |
| Rows | One for each saved entry, newest first, never added together. "Walk · 40 minutes", "Gardening" (no minutes: nothing in their place), "With friends". Under it the day with its weekday, as in the list of weights, and the year when it isn't this one. Activity has all seven kinds, also strength |
| "Delete" | A text link in every row, 48 pt. From 150% it goes under the date |
| First view | The last 4 weeks: today and the 27 days before |
| "Show older" | The last line of the card, only when there are older entries. Each tap adds the next 50, down to the very first. The screen reader's focus goes to the first new row. After the last one the link is gone |
| Nothing in the last 4 weeks, but older ones | Heading, line and "Show older" alone. No sentence says that the last weeks are empty |
| **Nothing at all** | **No heading, no card, no text, no invitation.** An empty list on Family and friends could read as a comment on someone's life |

- **Never:** a total, an average, a number of entries, a chart, a target, a colour by value, a comparison, or a word about few or no entries.
- **Every state of the page has it** while the health agreement is valid, also "Not added yet" and "Not measured" (4.5): someone who uses a wheelchair sees and deletes what they logged there. Score off or paused (S1): no list, like all other saved values; the entries stay saved and come back with the agreement.
- **Loading:** the page shows without waiting, and the list comes in at the end. **Can't be read:** the heading, "Couldn't load this area. Try again." (`pillar.detail.error`) and "Try again". Never an empty page end, which would look like nothing saved.
- While the page is open, a change from another phone updates the list quietly. Focus stays.

**Deleting** works like a weight ([profile 6](profile.md)), with the same window:
1. "Delete this log?", then which one ("Walk · 40 minutes · Saturday 2 January"), then "It will be deleted from all your phones. Your score doesn't change." With pull request 4, for strength: "It will be deleted from all your phones. Your score may change." (`healthNumbers.delete.body`, exists).
2. "Keep it" (main button, first) and "Delete" (outline, not red). Android Back is "Keep it".
3. **Deleted:** the window closes, the row goes, "Log deleted." shows once. The focus goes to the page's title, because the row is gone. After the last entry the whole part goes. There is no Undo.
4. **Failed:** the window stays open with "Couldn't delete it. Try again." above the buttons, read out. The row stays.
5. **Offline** it works at once, in the same way and with the same words: the phone deletes the entry, and the delete waits and is sent later. "Couldn't delete it. Try again." shows only when the phone itself couldn't delete it, never because of the connection. An answer in the weekly review never changes with it.

**New English: signed by Dr. Fatima, 2 January 2027, for team builds only** (numbers go on from snap-confirm 4.8; not legal or medical advice). AZ and JA: Seima's drafts, 2 January 2027; **Dr. Fatima's meaning check: done, 2 January 2027, for team builds only, from the back-translations (not native approval); JA 12 changed.** The native review (batch 52) is open.

| # | Key | English | AZ | Back-translation | JA | Back-translation | Dr. Fatima ("Signed": the English) |
|---|---|---|---|---|---|---|---|
| 10 | `logs.title` | What you logged | Qeyd etdikləriniz | The things you logged | 記録した内容 | What you logged | Signed. AZ, JA approved |
| 11 | `logs.notScored` | Logging this doesn't change your score. | Bunları qeyd etmək balınızı dəyişmir. | Logging these doesn't change your score. | 記録しても、スコアは変わりません。 | Even if you log, the score doesn't change. | Signed, changed: it is about the log, not about the walk or the friends. AZ, JA approved |
| 12 | `logs.strengthCanCount` (with pull request 4) | Of the activities you log, only strength exercise can change your score. | Qeyd etdiyiniz fəaliyyətlərdən yalnız güc məşqi balınızı dəyişə bilər. | Of the activities you log, only strength exercise can change your score. | ご自分で記録した活動のうち、スコアが変わることがあるのは筋力トレーニングだけです。 | Of the activities you logged yourself, strength training is the only one that can change the score. | Signed, changed: steps and recorded workouts on this page change the score too. AZ approved. JA changed: 「ご自分で」 (yourself) added, as in text 3 |
| 13 | `logs.showOlder` | Show older | Əvvəlki qeydləri göstərin | Show earlier logs | 以前の記録を表示 | Show earlier logs | Signed. AZ, JA approved |
| 14 | `logs.deleteTitle` | Delete this log? | Bu qeyd silinsin? | Should this log be deleted? | この記録を削除しますか？ | Delete this log? | Signed. AZ, JA approved |
| 15 | `logs.deleteBody` | It will be deleted from all your phones. Your score doesn't change. | Bu qeyd bütün telefonlarınızdan silinəcək. Bu, balınızı dəyişmir. | This log will be deleted from all your phones. This doesn't change your score. | この記録は、お使いのすべてのスマートフォンから削除されます。スコアは変わりません。 | This log will be deleted from all the smartphones you use. The score doesn't change. | Signed. True offline too, if the delete waits on the phone and is sent later: another phone removes the entry when it next syncs. AZ, JA approved |
| 16 | `logs.deleted` | Log deleted. | Qeyd silindi. | The log was deleted. | 記録を削除しました。 | The log was deleted. | Signed. AZ, JA approved |

AZ 13 says "earlier logs", not "Köhnələri göstərin" as for health numbers: under "Dostlarla" that could read as "old friends". 14 to 16 are about one entry: AZ "bu qeyd", JA 「この記録」.

**With pull request 4 (Seima):** the strength delete reuses `healthNumbers.delete.body`. Its AZ says "Bu nəticə" (this result), which is wrong for a log, so it needs its own key: AZ "Bu qeyd bütün telefonlarınızdan silinəcək. Balınız dəyişə bilər." (This log will be deleted from all your phones. Your score may change.) The Japanese fits as it is. **Dr. Fatima, 2 January 2027: approved, AZ and JA, for team builds only.** The English and the Japanese of the new key are the same words as in `healthNumbers.delete.body`.

13 has the same English as `healthNumbers.list.showOlder`, but that Japanese says "older values". Reused: `snap.activityKind.*`, `snap.people.*`, `snap.item.minutes`, `snap.item.groupSeparator`, `profile.weights.delete`, `.keep`, `.deleteError`, `.deleteA11y`, `pillar.detail.error`, `common.tryAgain`.

**Screen reader,** after "How your score works, button": the heading, the line, then for each row "Walk · 40 minutes, Saturday 2 January" as one element and "Delete Walk · 40 minutes, Saturday 2 January, button"; last "Show older, button".

**Large text, dark mode, languages:** at 200% on 360 wide an entry, its date and "Delete" stand under each other and wrap. Dark mode uses the theme's colours only. In Japanese, date and weekday stay together, as in the list of weights (`keepWeekdayWhole`).

**Test IDs:** `area.detail.logs`, `.logs.row0` … (newest first), `area.detail.logs.row0.delete`, `area.detail.logs.showOlder`, `.logs.error`, `.logs.tryAgain`; window `area.deleteLog` with `.detail`, `.keep`, `.confirm`, `.error`; toast `home.toast.logDeleted`.

**Checks**
1. Nothing logged: the page ends with "How your score works". No heading and no empty card, on both pages.
2. An entry from 27 days ago shows at once; one from 28 days ago only after "Show older".
3. Only an entry from a year ago: "Show older" alone, then the row with its year, and it can be deleted.
4. 120 entries older than 4 weeks: 50, 100, then all, and the link goes. Nothing above moves.
5. Two walks on one day: two rows. Deleting one leaves the other.
6. The phone's own delete fails: the line in the window, the row stays. Second try works: one message.
   6a. Airplane mode: "Delete" removes the row at once, with "Log deleted." and no "Couldn't delete it". After closing and opening the app, still offline, it is still gone. Online again: it goes from the account and, at its next sync, from the other phone, and it never comes back.
   6b. Online, but sending the delete fails: the same as 6a. It is sent again later, without a message here.
7. The last entry deleted: the part is gone, and the focus is on the title.
8. Wheelchair "Yes" and not answered: the list is there, with the two links above it. Health agreement off: no list; on again: the same entries.
9. The level, the points and the weekly answers are the same before and after adding and deleting, while recorded workouts are off.
10. String scan on both pages: no "only", "0", "no activity", "no time" or "nothing logged" in this part, except text 12 ("…only strength exercise…") once it is on.
11. 200% on 360 x 800 in three languages, light and dark: nothing is cut.

## 8. Points and the area's share of the score (slot G)

After everything else. The area points are bold body text, the other lines secondary size (at least 15 pt). Heading "Points" (`pillar.detail.pointsTitle`).

1. **Area points:** "{points} of {max} points" (`pillar.detail.points`, inventory 264, G03), where `max` is the area's **available** points (the parts measured). Example: "11 of 15 points".
2. **Counted-parts line**, only when available < weight (S5, or Fitness without the coming-soon part), and never only because active minutes are left out (9.1): "Counted from the parts measured now. Parts not measured don't lower this area." (`pillar.detail.pointsCounted`).
3. **One line per measured part:** "{part}: {points} of {max}" (`pillar.detail.partPoints`), in section 9 order. Parts without a value are not listed here (they are in E).
4. **The area's share of the score:** "{area} is worth up to {weight} of the 100 points in your score." (`pillar.detail.weight`). Always shown, also in S1, S3 and S4.
5. **Sources of the data:** "From {sources}" (`pillar.detail.source`), the sources joined with `Intl.ListFormat` in the app language ("From Apple Health and your check-ins"). Source names in section 18.
6. **Latest data:** "Latest data: {when}" (`pillar.detail.latest`): "today at 09:12", "yesterday", or a date (`pillar.detail.when.*`). It is the time of the newest input in this area, not of the recalculation.
7. Links (each 48 pt tall): **"Why this matters"** (`pillar.detail.whyMatters`) → section 12; **"How your score works"** (`scoreInfo.title`) → section 14.

**What "share of the score" means here (K1, decided by the founder on 30 Nov 2026):** the area's weight ("worth up to 15 of the 100 points") and the user's points inside the area ("11 of 15"). We do **not** show the area's contribution to today's total (`100 × fraction × weight ÷ Σ measured weights`, scoring spec 8): it changes when another area is added, which reads as the area changing by itself. That figure stays in [Why my score moved](why-score-moved.md), as changes only, and nowhere else.

**Rounding.** Area points: `earned` rounded half up to a whole number; `max` is always whole. Part points: whole numbers by the **largest remainder** method so the part lines add up exactly to the area line shown. Never decimals, never a minus sign.

**Hidden points:**
- Body with "Hide weight numbers" on: lines 1-3 hidden; in their place "Points are hidden because you chose to hide weight numbers." (`pillar.body.pointsHidden`). The level stays (scoring spec 6.9).
- Smoke-free for current smokers: section 11.

## 9. Per-area content

Every row: key prefix `pillar.<pillarId>.<componentId>`; `.name`, `.help`, `.status`, plus the extra keys named. All **new** for Seima unless marked. Placeholders are formatted before they're passed (numbers, dates, durations). HW = Dr. Fatima checks the wording.

### 9.1 Activity (`activity`, 15)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `steps` (8) | Steps | — | "{steps} steps a day on average" | Device gap (6.2) |
| `activeMinutes` (5), hidden until it has a source (4.1) | Active minutes | "From your recorded workouts. Running and interval training count double." (**changed**, signed 27 Dec 2026) | "{minutes, plural, one {# active minute} other {# active minutes}} in the last 7 days", only from 1 minute | **None, ever** (below) |
| `sitting` (1) | Sitting outside work | "Include time at home, in the car and on transport." (`weeklyReview.q.sittingHelper`, exists) | "About {hours} hours a day" | Weekly review gap |
| `tv` (1) | TV and videos | — | "About {hours} hours a day" | Weekly review gap |

- These parts show only after "No" to the wheelchair question (4.5). Wheelchair pushes are never scored or shown (31 Dec 2026; scoring spec 6.1).
- Sitting and TV only score when steps are measured (weekly review 10); in S3 they show their status if answered, with no points.

**Active minutes (27 Dec 2026).** They count only when they make the Activity result higher; otherwise the score leaves them out ([ruling, section 2](../compliance/rulings-2026-12-27-active-minutes.md#2-when-active-minutes-count)). Drawing: [active-minutes.html](step2-2026-12-27/active-minutes.html), 3 and 4.

| | They raise the result | They don't, 1 minute or more | 0 minutes, no access, or fewer than 7 full days read |
|---|---|---|---|
| Row in What counts | Name, help, "160 active minutes in the last 7 days" | **The same row**, with its own number | Name and help only |
| Line in Points | "Active minutes: 5 of 5" | None | None |
| Area points (steps, sitting and TV measured) | "11 of 15 points" | "6 of 10 points" | "6 of 10 points" |

- **The row looks the same whether the minutes add points or not.** Nothing on it says that they don't: no "0 of 5", no "—", no "Not added yet", no "Add", no "Check settings", no grey text. Only Points differs, by leaving out a line. Someone without step data still gets "Check settings" from the steps row and the next step card.
- **Never "0 active minutes".** Below 1 minute after rounding, the row has no number.
- **The explanation** stands inside the same card, under the name, help and number, as three short secondary lines, 4 pt apart, each its own text (never joined in code):
  1. "Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you." (`pillar.activity.activeMinutes.canAdd`)
  2. "Today's workouts count from tomorrow." (`pillar.activity.activeMinutes.fromTomorrow`)
  3. "Workouts longer than 8 hours aren't counted." (`pillar.activity.activeMinutes.tooLong`)
- The three lines are the same for everyone and always there, except when the score is off or paused (S1). They never react to a workout, and there is no message about a single one.
- **Points when they are left out:** `max` is what the other parts give (10 with steps, sitting and TV), as everywhere (section 8). The counted-parts line shows only when steps, sitting or TV has no value. With all points in the other parts, minutes can't raise the result, so the card says "You have all 10 points in this area.", also after many workouts. The score is the same as with 15 of 15.
- **When a workout gets older than 7 days,** the points can go down again. Nothing on this page says so when it happens. [Why my score moved](why-score-moved.md) says only "Activity · 1 lower", as for any other reason.
- **Screen reader:** the row is one element ("Active minutes. From your recorded workouts. Running and interval training count double. 160 active minutes in the last 7 days."). The three lines follow, one element each.

### 9.2 Food (`food`, 15)

| Part | Name | Help | Status |
|---|---|---|---|
| `goodGroups` (10) | Good food groups | "Vegetables, fruit, whole grains, beans and soy, nuts and seeds, fish, and olive, rapeseed (canola) or sesame oil" | "{avg} a day on average, {days, plural, one {# day} other {# days}} logged" |
| `limitFoods` (5) | Limit foods (G51) | "Processed meat, sugary drinks, fried or fast food, sweets and pastries, very salty foods" | Same pattern as good groups |

- `{avg}` has one decimal ("2.5"; AZ "2,5"). We count food groups, never portions or calories (compliance 6.3).
- Only one food question answered on a day (PRD F3): a food day counts only when both food questions are answered; a single answer is saved but not scored, and an unanswered question is never read as "No". While the area is Building both parts say "Asked in your daily check-in" (6.2).

### 9.3 Smoke-free (`smokeFree`, 13)

Section 11.

### 9.4 Fitness and strength (`fitness`, 10)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `cardio` (5), hidden until it has a source (4.1) | Cardio fitness | "Measured by some watches (VO2 max)" | "From your watch, measured {date}" | "Needs a watch that measures it. Not having one doesn't lower your score." (`pillar.fitness.cardio.gap`), no link |
| `strength` (3) | Strength days | `weeklyReview.q.strengthHelper` (exists) | "{avg} days a week on average, last 4 weeks" | Weekly review gap, plus "Add" when this week isn't answered yet |

- **Recorded strength (27 Dec 2026):** a week without an answer counts with its recorded days ([weekly review 5.3](weekly-review.md#53-strength-days)). "Strength days, last 4 weeks" shows the value that counted for each week. When one of them is from recorded workouts, "From …" names Apple Health or Health Connect too.
- `functional` (2) is coming soon: not shown here; listed in How your score works with "Coming soon".
- **Never shown (F3, Dr. Fatima, 1 Dec 2026):** a VO2 max value or percentile, or a cardio-fitness grade imported from Apple Health or Health Connect ("Low", "Below average", "Above average" and the like). Only the date measured. These read as a fitness grade against other people.

### 9.5 Sleep (`sleep`, 8)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `duration` (4) | Sleep length | — | "{duration} a night on average, last 7 nights" ("7 h 10 min") | Device gap, plus "Add" (check-in Sleep card) |
| `regularity` (3), hidden until it has a source (4.1) | Regular times | "Going to sleep and waking at about the same times" | "Your sleep times usually vary by about {minutes} minutes" | Phone-schedule users without morning confirms: "Counted when you confirm your sleep in the morning check-in" (`pillar.sleep.regularity.gap`) |
| `rested` (1) | Feeling rested | "The optional faces on the sleep card" | "{count, plural, one {# answer} other {# answers}} in the last 7 days" | "Optional. Tap how rested you feel on the sleep card." (`pillar.sleep.rested.gap`) |

`{minutes}` is the sleep-midpoint standard deviation, rounded to 5 minutes. The words never say "irregular".

### 9.6 Family and friends (`familyFriends`, 8)

| Part | Name | Status | Gap |
|---|---|---|---|
| `socialDays` (4) | Days with a real conversation | "{avg} days a week on average, last 4 weeks" | Weekly review gap |
| `closePeople` (2) | People you can count on | "Your answer: {band}" (bands `weeklyReview.quarterly.closePeople*`, exist) | "Add" (close-people question) |
| `groups` (2) | A group that meets regularly | "Your answer: {answer}" (`common.yes` / `common.no`) | "Add" (groups question) |

Status lines quote the user's answer and add nothing. "0" stays "Your answer: 0".

### 9.7 Alcohol (`alcohol`, 6)

| Part | Name | Help | Status |
|---|---|---|---|
| `pattern` (6) | Drinks in the last 7 days | `checkIn.drinks.helper` (exists, 10 g) | Drinker: "{drinks, plural, one {# drink} other {# drinks}}, {days, plural, one {# day} other {# days}} answered" · Non-drinker from onboarding: "You told us you don't drink" (`pillar.alcohol.pattern.nonDrinker`) |

- Never shows the weekly limit, a heavy-day line or "over" (F5, agreed by Dr. Fatima, 1 Dec 2026; also fine on a shared phone with app lock off).
- **Words (F5):** never "safe", "within limits" or "moderate drinking" in any alcohol string (and, as above, never "over"). Where any copy has to refer to the weekly number, it is **"the score's weekly line"**: it is the score's rule, not a health threshold.
- Non-drinkers: no "Your data" list and "You told us you don't drink", except while one of the last 7 days has drinks (then the same list and line as for a drinker, RF-211); never an alcohol-free count, never asked why (compliance 6.4).

### 9.8 Body (`body`, 6)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `bmi` (3) | Weight and height | — | Typed: "{value} · added {date}" (`pillar.body.bmi.status`). From the health app: "{value} · {date}", never "added" (`pillar.body.bmi.statusWith`). From setup, not copied to the account yet: "{value} · From setup". Hide weight numbers: "Added {date}" (`pillar.body.bmi.statusHidden`, signed 26 Dec), the date alone, or "From setup" | "Not added yet" with "Add": the weight, or the height when only that is missing (`/add/height`). `pillar.body.bmi.gapHeight` ("Add your height in Me") is **retired** (RF-198, 26 Dec 2026): it sent people away for something this page can ask |
| `waistToHeight` (3) | Waist | "Measured around your middle, level with your belly button" | "{value} · added {date}" · hidden: "Added {date}" (the same two keys as the weight) | "Add" (waist) |

- **Never shown (F3 confirmed by Dr. Fatima, 1 Dec 2026):** BMI, the waist-to-height ratio, a band, "healthy weight", "overweight", "underweight", a target weight. With "Hide weight numbers" on, no weight or waist number appears anywhere on these screens.
- **The lines for weight and waist** (RF-296, 1 Jan 2027; texts approved by Dr. Fatima, Seima and Halimat): the same weight, unit and date format as [Profile's row](profile.md), so the year only when it isn't this one, and no line for one that no longer counts (weight after 90 days). Hidden numbers are hidden from the screen reader too. No change, arrow or colour, and the low-weight protection changes nothing here. The line wraps at 200% text. While the saved answers can't be read, there is no line, and the error of 4.4 stands under the parts.
- **A weight from the health app** (28 Dec 2026): the line "From your answers" is left out while that weight is the one that counts, and a status line never says "added" for it. [Profile 6.1](profile.md#61-a-weight-from-the-health-app-order-other-places-large-text-2i-28-dec-2026).
- Pregnancy note: not in v1 scope (scoring spec 10, "to design"); not on this screen.

### 9.9 Mood (`mood`, 6)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `trend` (3) | Mood check-ins | — | "{count, plural, one {# check-in} other {# check-ins}} in the last 30 days" | "Add" (check-in) |
| `who5` (2) | Wellbeing questions | "5 short statements, once a month in your weekly review" | "Answered {date}" | Weekly review gap |
| `practice` (1), hidden until it has a source (4.1) | Your practice | "Mindful minutes, yoga, time outdoors or another practice you choose" | "{days} days a week on average, last 4 weeks" | "Not added yet" (no link in v1; build note 20.5) |

- **Need help?** at the top in every state (slot C).
- No mood average, no faces history, no "lower mood" line, no wellbeing result. WHO-5 shows only the date answered (compliance 2.2 rule 4).
- `who5` row hidden where WHO-5 is off for the language (Azerbaijani at launch).

### 9.10 Purpose (`purpose`, 3)

| Part | Name | Help | Status | Gap |
|---|---|---|---|---|
| `purpose` (3) | Purpose questions | "2 short statements, every 3 months" | "Answered {date}. Asked again in {month}." | "Add" (purpose questions) |

The answers themselves are not repeated on screen.

### 9.11 Health numbers (`healthNumbers`, 10)

Section 10.

## 10. Health numbers

Its own E slot: three **reading rows** instead of part rows. No "Your data" list. Glossary G59-G61; scoring spec 6.5; PRD F7.

**Reading row** (one card-less row each, at least 48 pt, in this order: blood pressure, blood sugar, cholesterol):

| Line | With a reading in the last 12 months | Not added | Older than 12 months | Not scored for this user |
|---|---|---|---|---|
| Name (body bold) | Blood pressure / Blood sugar / Cholesterol (`pillar.healthNumbers.bloodPressure.name` …) | Same | Same | Same |
| Value | "128/82 mmHg" or "5.6 mmol/L" or "39 mmol/mol", as entered, with its unit (`pillar.healthNumbers.value`) | "Not added yet" | "Last added {monthYear}. You can add a new one." (`pillar.detail.gapExpired`, the general line in 6.2, signed 26 Dec 2026). `pillar.healthNumbers.gapExpired` is **retired** (26 Dec 2026, never built): the general line is kinder and doesn't push for a reading, which counts only with "Yes" | "Not counted in your score" (`pillar.healthNumbers.notScored`) |
| Date | "Measured {date}" (`pillar.healthNumbers.measured`) | — | — | — |
| Target answer | "In the target range your doctor gave you: {answer}" (`pillar.healthNumbers.targetLine`, G60; answer `common.yes` / `common.no` / `common.notSure`), tappable to change | — | — | — |
| Helper (Not sure only) | "Ask your doctor what your target is." (`pillar.healthNumbers.askDoctor`, scoring 6.5, G61 style) | — | — | — |
| Doesn't count ("No" or "Not sure"), only when another reading measures the area | "Your reading is saved. It doesn't count in your score right now." (`pillar.healthNumbers.savedNotCounted`). When the area isn't measured, the next step card says it once | — | — | — |
| Link | "Add a reading" (`pillar.healthNumbers.addReading`) | "Add a reading" | "Add a reading" | — |

- **Changing the answer** (not for an imported reading, see below): tapping the target line opens a bottom sheet titled "Is it in the target range your doctor gave you?" (`pillar.healthNumbers.targetRange`, inventory 268, fixed English) with Yes · No · Not sure as answer buttons and Close. Saves on tap, closes, recalculates.
- **"Add a reading"** opens the Areas to add input for that number (number pad, voice or "Scan a lab report"; then the target question), and returns here.
- **Round 27 (5 Dec 2026):** the entry, lab photo, past readings, "See all readings" link and the blood sugar row's "Leave blood sugar out of my score" / "Left out of your score" / "Count it again" (Dr. Fatima's HN8, which replaces "Not counted in your score" for that case) are specified in [health numbers](health-numbers.md) sections 3, 5.2 and 6. Voice means keyboard dictation into the same fields.
- **Blood sugar left out (2d, built 31 Dec 2026):** the row, both links and what happens after a tap are in [health numbers 5.2](health-numbers.md#52-leave-blood-sugar-out-of-my-score-ruling-9-hn8-part-2). Pictures 16 and 17 in [readings-2.html](step2-2026-12-27/readings-2.html).
- **Blood pressure from the health app (2b; Halimat, 27 Dec 2026).** Picture 20. The screens are built (31 Dec 2026), the import isn't, so nobody has such a reading yet.
  - **The latest answered reading comes first,** with its value, date and answer, as today: it is the one that decides. If it is imported, the date has its time and the source line "From another health app" (`healthNumbers.list.fromHealthApp`) comes under it, and its target line is a 48 pt link that opens [the reading's own page](health-numbers.md#71-a-blood-pressure-from-the-health-app-2b), **not the target sheet** (Dr. Fatima, 27 Dec 2026): on a phone without the numbers the answer can't be changed. If it is older than 12 months, its place has the "Last added {monthYear}…" line.
  - **An unanswered reading comes under it,** 12 pt lower, with its own value, "Measured {date and time}", source, and "Not answered yet, so it doesn't count in your score." (`healthNumbers.list.notAnswered`). Then the question "Is it in the target range your doctor gave you?" as a text link (48 pt), which opens that reading ([health numbers 7.1](health-numbers.md#71-a-blood-pressure-from-the-health-app-2b)). Without an answered reading it stands alone, without "Not added yet".
  - **Numbers not on this phone:** "The numbers aren't on this phone. They're kept only on the phone that read them." (`healthNumbers.list.numbersElsewhere`) takes the place of the value, and there is no question link.
  - "Add a reading" stays last in the row. No badge or colour, and the order of the three numbers doesn't change.
- **Never:** "high", "low", "normal", "abnormal", a range, a colour, an arrow, a trend, or a disease name (compliance 2.2 rules 1-2). No interpretation text at all.

**Next step (D) for Health numbers:**

| Case | Action line | Button |
|---|---|---|
| **The area isn't measured, with at least one saved reading from the last 12 months** (so "No" or "Not sure"; 2h, 27 Dec 2026). Blood sugar readings don't count for this row while "Leave blood sugar out of my score" is on. Comes before all rows below | "Your reading is saved. It doesn't count in your score right now." (`pillar.healthNumbers.savedNotCounted`, signed 26 Dec). No "Areas you haven't added…" helper | None. The other numbers keep "Add a reading" in their own rows |
| No reading at all (S3) | "Add a blood pressure reading. A pharmacy reading takes 2 minutes." (`pillar.healthNumbers.addFirst`) | "Add a reading" (blood pressure) |
| Measured, some missing or older than 12 months. A number whose saved reading doesn't count isn't missing, nor is blood sugar left out of the score | Blood pressure: same line. Blood sugar or cholesterol: "Add your {number} from a recent test." (`pillar.healthNumbers.addFromTest`, `{number}` from the name key in lower case where the language needs it; Seima) | "Add a reading" (that number) |
| Measured, nothing missing, and all three numbers count | "You have all 10 points from the parts measured now." (`pillar.detail.allPoints`) | None |
| Measured, nothing missing, but a number doesn't count (its newest reading is "No" or "Not sure", or blood sugar is left out) | **No next step card** (Halimat, 27 Dec 2026). "You have all 7 points in this area" isn't true of a 10-point area, and it sounds like praise beside a "No". The number's own row says what is saved. A focus in this area still shows its card (5.3) | None |

Order of missing numbers: blood pressure, blood sugar, cholesterol.

**With 2d and 2b (Halimat, 27 Dec 2026):**
- A blood sugar reading that is left out doesn't lead to the first row. If it is the only reading, the card is the "No reading at all" one, so there is a way forward.
- An unanswered imported blood pressure is treated like "No" and "Not sure": it isn't missing, and it gives the first row when nothing measures the area. The card never asks for the answer (no reminder, ruling 6). The same holds for Home's Areas to add.

## 11. Smoke-free

| User | Level line (B) | Next step (D) | What counts (E) | Points (G) |
|---|---|---|---|---|
| Never used tobacco or nicotine | Level pill | All points (5.3 rule 2) unless someone smokes at home: idea `focusIdea.smokeFree.smokeFreeHome` + "Make it my focus" | Tobacco status line + home line | All lines |
| Quit, any time | Level pill | "Points go up at 1, 5 and 15 years after quitting. The app asks about this again about once a year." (`pillar.smokeFree.risesEachYear`; **changed 1 Jan 2027**, Dr. Fatima, RF-285; first **ruled by Dr. Fatima, 1 Dec 2026**: points rise in steps, scoring spec 6.3, so "each year" was wrong, and "rise over the years" is untrue for anyone who quit 15 or more years ago; the 1, 5 and 15 follow the `smokeFree` config bands, HW), no button; home rule as above | Same | All lines |
| Vapes only, no tobacco | Level pill | "A quit plan works for vaping too, when you're ready." (`pillar.smokeFree.vapeQuit`) + primary "Start a quit plan" (`pillar.smokeFree.startQuit`, inventory 267) | Same | All lines |
| **Current tobacco smoker, no quit plan** (S2) | Outline pill "Quit plan" (`home.areas.quitPlan`), as on Home | "When you're ready, a quit plan helps one day at a time." (`pillar.smokeFree.quitBody`) + primary "Start a quit plan" | Same | **No points lines.** Weight line, then "Points start the day after your quit date and rise over the years after." (`pillar.smokeFree.pointsFromQuit`, **changed 1 Dec 2026**: Dr. Fatima's wording, F10 in [F15 checklist 9.1](../compliance/f15-consent-checklist.md#91-f10-smoke-free-lines-after-decision-54-approved); points rise in steps, not every year) |
| **Smoker, quit mode, quit date ahead** (S2) | Outline pill "Quit plan" | "Your quit date is {date}." (`pillar.smokeFree.quitDate`) + primary "Open your quit plan" (`pillar.smokeFree.openQuit`) | Same | As current smoker |
| **Smoker, quit mode, today is the quit date: day 1** (S2; **decision 54**) | Outline pill "Quit plan · day 1" (`home.areas.quitPlanDay`) | "Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}." (`pillar.smokeFree.quitDayOne`, **C**, HW signed 2 Dec 2026) + primary "Open your quit plan" | Same; status "Quit plan · day 1" | **No points lines.** Weight line, then "Points start on day 2 of your quit plan, from {time}." (`pillar.smokeFree.pointsStartTomorrow`, **C**, HW signed 2 Dec 2026) in place of `pointsFromQuit` |
| **Quit mode, date passed: day 2 and on** (smokers and vapers) | Outline pill "Quit plan · day 12" (`home.areas.quitPlanDay`, Home 6) | "Day {day} of your quit plan." (`pillar.smokeFree.quitDay`) + "Open your quit plan" | Same | All lines (counts as quit under 1 year, scoring 6.3; vapers too, ruling 2.2) |
| Tobacco question skipped (S3) | "Not added yet" | 5.1 | Gap | Not counted line |
| **Smoker, quit mode, day 2 and on, 3 or more slip days in the last 7** (level `quitPlan` again) | "Quit plan · day {day}" | "Day {day} of your quit plan." + "Open your quit plan" | Same | **No points lines.** "Points are paused for now. They come back by themselves after a few smoke-free days." (`pillar.smokeFree.pointsPaused`, **N**, HW signed 2 Dec 2026 **on condition** that the 3-of-7 sentence is in `scoreInfo.smokeFreeQuit` first, section 14.3) |
| **Vaper, quit mode, quit date ahead** (S2, level `quitPlan`; decision 59, Dr. Fatima's vape quit-plan ruling 2.1) | Outline pill "Quit plan" | "Your quit date is {date}." (`pillar.smokeFree.quitDate`) + primary "Open your quit plan" | Same; status "Vapes only, no tobacco" | **Points lines shown** ("3 of 13 points"; never 0, so K5 doesn't apply), weight line, then "Your Smoke-free points stay as they are until your quit date. From the next day, they go up." (`pillar.smokeFree.pointsFromQuitVape`, HW signed 2 Dec 2026) |
| **Vaper, quit mode, today is the quit date: day 1** (S2, level `quitPlan`; decisions 54, 59) | Outline pill "Quit plan · day 1" | "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}." (`pillar.smokeFree.quitDayOneVape`, HW signed 2 Dec 2026) + primary "Open your quit plan" | Same; status "Quit plan · day 1" | **Points lines shown** ("3 of 13 points"), weight line, then "Your Smoke-free points go up on day 2 of your quit plan, from {time}." (`pillar.smokeFree.pointsUpTomorrowVape`, HW signed 2 Dec 2026) in place of `pointsFromQuitVape` |
| **Vaper, quit mode, day 2 and on, 3 or more slip days in the last 7** (level `quitPlan` again; ruling 2.3) | "Quit plan · day {day}" | "Day {day} of your quit plan." + "Open your quit plan" | Same | **Points lines shown** ("3 of 13 points", back to the vape-only points, never 0), then "Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days." (`pillar.smokeFree.pointsPausedVape`, HW signed 2 Dec 2026). **Never `pointsPaused`** (it says "smoke-free days") |

**Change answer (1 Jan 2027, RF-285).** Under the tobacco line in What counts there is always, when the score is on, the link "Change answer" (`pillar.detail.changeAnswer`; read as "Change answer: Tobacco and nicotine", `.changeAnswerA11y`), for every answer and with a quit plan. It opens [Profile 7.2](profile.md#72-tobacco-no-quit-plan-running), or while a quit plan is running [Profile 7.3](profile.md#73-tobacco-while-a-quit-plan-is-running), where only what doesn't touch the plan can change. Back returns here. "Yes" counts without a time limit, so the page must offer the change (Dr. Fatima). When the answer is too old to count, the tobacco line says when it was last added, with "Add", as for other old answers.

**Quit plan (2 Dec 2026):** the setup, the plan screen, change and stop, the smoker and vaper wording, and every phase are specified in **[quit-plan.md](quit-plan.md)**. "Start a quit plan" opens its setup (`/quit-plan/date`); "Open your quit plan" (`pillar.smokeFree.openQuit`) opens the plan screen (`/quit-plan`). Area detail picks the quit-mode rows from the **plan record**, not from `tobacco.status` (on day 2 and on the status is `formerSmoker`, which would otherwise show `risesEachYear`).

**No points for current smokers (K5, decided 30 Nov 2026; co-signed by Dr. Fatima on 1 Dec 2026).** In the smoker S2 rows (no plan, quit date ahead, quit day 1, and day 2 and on with 3 or more slip days in 7), slot G shows no area points, counted-parts or part lines: "0 of 13" in the user's biggest area reads as a verdict. The score itself still counts 0 for the area; only the display changes. **Condition of the co-sign:** How your score works says so for everyone (section 14.3, `scoreInfo.smokeFreeQuit`), so the 0 is never hidden from the method.

**Quit day 1 (decision 54, founder, 1 Dec 2026).** Answers Malik's Q3 ([F8 test plan 1](../qa/f8-test-plan.md)): a plan whose quit date is today is neither "quit date ahead" nor "date passed"; it has its own row above.
- **When:** today (the check-in day, which starts at 04:00 as everywhere else) **is** the quit date. That covers the setup choice "Today" and the morning a "Tomorrow" or picked date arrives. Day number = check-in days since the quit date + 1, so the quit date is always day 1.
- **Why no points on day 1:** the user may already have smoked that morning, and showing points for a day that hasn't happened yet would be a promise the score then takes back. Points start from the **first full smoke-free day**: on day 2 the area counts as "quit under 1 year" (scoring spec 6.3, "once the quit date has passed"), and all points lines show as in the row below it.
- **Vapers on day 1 (decision 59, ruling 2.1):** the area keeps the vape-only points (3 of 13), so the points lines stay **shown**; there is no 0 to hide. The day-1 message says the points **go up** on day 2 (`quitDayOneVape`), not that they **start**, because they are already there. From day 2 the area counts as quit under 1 year (6 of 13), as for smokers.
- **The message is a start, not a wait.** It names the day first ("Day 1 of your quit plan."), then says plainly when points start (smokers) or go up (vapers). No countdown, no "only", no praise words, no "stay strong", and nothing that says what happens if they smoke or vape today.
- **A slip on day 1** ("I slipped" in the check-in) changes nothing on this screen: day 2 still shows the points (a slip on the quit date doesn't count, ruling 2.3). The status rule (3 or more slip days in 7 means current again for smokers, vape-only again for vapers) stays with the scoring spec.
- **No "smoke-free days" for a vaper (ruling 4).** On area detail the only line with that wording is the smoker's `pointsPaused`; a vaper always gets `pointsPausedVape` ("vape-free days"). `PointsSection` picks every quit-mode points line by `product` (`vape` when the tobacco status is `vapeOnly`; quit plan 2.1), never by `level` alone. Someone who vapes **and** uses any tobacco (heated tobacco included) gets the smoker rows and lines. The area name "Smoke-free" (G11) and "Your Smoke-free points" stay for vapers: that is the area's name, not a claim about their days.
- Home row: outline pill "Quit plan · day 1 ›" (Home 6, same key with `{day}` = 1); screen reader "Smoke-free. Quit plan, day 1."
- **Engine (Hirao):** on the quit date, `smokeFree` has `level = quitPlan` and counts 0 for smokers, 3 for vapers, as for "quit date ahead"; from the next check-in day it scores as quit under 1 year. Area detail picks the day-1 row from the quit date, not from the points. The vaper "go up" lines ship with the vaper engine change ([quit plan 11.3](quit-plan.md#11-build-notes-sulaman-hirao)), never before it.
- **First anniversary (decision 61):** the plan finishes by itself with no message ([quit plan 6.3](quit-plan.md#63-the-first-anniversary-the-plan-ends-quietly-decision-61)); from that check-in day area detail shows the "Quit, any time" row ("Quit 1 year ago", level pill, `risesEachYear`) and none of the quit-mode rows. **Guard (Dr. Fatima's ruling addendum 7):** with slips on 3 or more of the 7 check-in days before the anniversary, the plan ends as "No, not right now" instead: the smoker row "Current tobacco smoker, no quit plan" (0, points lines hidden) or the vaper row "Vapes only, no tobacco" (3). Still no message.
- **Method text follows (K5 condition):** `scoreInfo.smokeFreeQuit` and `pointsFromQuit` now say the points start the day after the quit date (F10, approved). The 3-of-7 sentence for `pointsPaused` is in section 14.3.

| Key | English | Status |
|---|---|---|
| `pillar.smokeFree.quitDayOne` (**C**, 2 Dec 2026) | Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}. | HW signed, Dr. Fatima, 2 Dec 2026 (vape quit-plan ruling 6, item 6). Replaces the F10 text "…start tomorrow, after your first full day." |
| `pillar.smokeFree.pointsStartTomorrow` (**C**, 2 Dec 2026) | Points start on day 2 of your quit plan, from {time}. | HW signed, Dr. Fatima, 2 Dec 2026. Replaces the F10 text "Points start tomorrow, after your first full smoke-free day." |
| `pillar.smokeFree.pointsFromQuit` (**C**) | Points start the day after your quit date and rise over the years after. | Approved, Dr. Fatima, F10 (F15 checklist 9.1) |
| `pillar.smokeFree.pointsPaused` (**N**) | Points are paused for now. They come back by themselves after a few smoke-free days. | Smokers only. HW signed, Dr. Fatima, 2 Dec 2026, on the 14.3 condition |
| `pillar.smokeFree.quitDayOneVape` (**N**) | Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}. | Vapers. HW signed, Dr. Fatima, 2 Dec 2026 (ruling 6, items 1c and 6) |
| `pillar.smokeFree.pointsFromQuitVape` (**N**) | Your Smoke-free points stay as they are until your quit date. From the next day, they go up. | Vapers. HW signed in place, 2 Dec 2026 (ruling 6, item 2a) |
| `pillar.smokeFree.pointsUpTomorrowVape` (**N**) | Your Smoke-free points go up on day 2 of your quit plan, from {time}. | Vapers. HW signed, 2 Dec 2026 (ruling 6, items 1c and 6) |
| `pillar.smokeFree.pointsPausedVape` (**N**) | Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days. | Vapers. HW signed, 2 Dec 2026 (ruling 6, item 1b) |

All eight lines are in `en.ts` as written (no English change this round); the vaper lines are the same as [quit plan 12.1](quit-plan.md#121-keys-sulaman-named-area-detail-and-home), one source of truth.

- **Why the change (2 Dec 2026):** "tomorrow" was wrong for anyone reading it between 00:00 and 04:00 on the quit day (the check-in day hasn't ended, so "tomorrow" pointed one day too far), and "after your first full day" didn't say when that day ends. Naming day 2 and the time it starts is true at any hour.
- **`{time}`** is the start of the check-in day: the same setting `checkInDayFor` uses (`checkIn.dayStartsAt`, default 04:00), read from config, never typed into the string. Formatted with `Intl.DateTimeFormat` hour and minute in the app language and region (EN "04:00" or "4:00 AM" by locale; AZ "04:00"; JA 「4:00」). Same rule for the vaper lines `quitDayOneVape` and `pointsUpTomorrowVape` ([quit plan 12.1](quit-plan.md#121-keys-sulaman-named-area-detail-and-home)). The key names keep "Tomorrow" so code doesn't churn.
- AZ: "Smoke-free" in `quitDayOne` is the area name (G11, AZ "Tütünsüz", never "Siqaretsiz") and takes no suffix; put a noun after it ("Tütünsüz sahəsi üzrə…", Seima). `{time}` takes no suffix either. JA: the area name is G11 「たばこなし」, never 「禁煙」 for the area; 「禁煙」 is fine for the quit plan itself (G53, G54), so "Day 1 of your quit plan" can use it. Seima redoes AZ and JA for both keys (the #110 translations said "tomorrow"); don't use 「明日から」.
- Test IDs: the next step line uses the card's text; the points line gets **`area.detail.pointsFromQuit`**, one ID on whichever S2 points line shows (`pointsFromQuit`, `pointsStartTomorrow`, `pointsPaused`, or a vaper line), so Malik's K5 checks don't depend on the language (his F8 question 2).

**What counts rows for Smoke-free:**
- `tobaccoStatus` name "Tobacco and nicotine"; status by answer (`pillar.smokeFree.tobaccoStatus.status.*`): never "Never used tobacco or nicotine" · quit "Quit {years, plural, one {# year} other {# years}} ago" · quit under a year "Quit less than a year ago" · vape "Vapes only, no tobacco" · current "Currently smoking" · quit mode "Quit plan · day {day}".
- Home line (`pillar.smokeFree.home.*`, Dr. Fatima's wording, F8, 1 Dec 2026): "Your answer: no one smokes inside your home" (`.noOne`) / "Your answer: someone smokes inside your home" (`.someone`) / not answered: no line. Quoting it as the user's answer keeps it a fact they gave, not a judgement of anyone at home.

**Smoke-free home focus idea (F8).** `focusIdea.smokeFree.smokeFreeHome` = "Talk with the people you live with about smoking outside". It replaces the draft "Keep your home smoke-free" and is offered only when the home answer is "someone".
- **A one-off idea with a 1-day target** (check type `tap`). The full rules are in [weekly review 8.1](weekly-review.md#81-the-focus-library-check-type-and-target-one-off-ideas-1-dec-2026): which ideas may have a 1-day target, the Home card lines, what tapping does, mid-week changes and how the review counts it. In short: Home reads "0 of 1 day" until "Done today" in focus detail, then "1 of 1 day · done for this week"; the card itself never marks it done; "Make it my focus" mid-week starts it today at "0 of 1 day · starts today" (its own target is 1, so K2's "normal target" rule holds); once done it isn't offered again for that week and the next 4 focus weeks. The focus progress keys are ICU plurals on `target` (weekly review 8.1), so English never shows "1 of 1 days".
- **On this card (5.3 rule 1) while it's this week's focus:** helper "0 of 1 day" or "1 of 1 day" (`home.focus.days`, the plain count) and "See your focus". While it's left out after being done (above), rule 3 skips it; with no other Smoke-free idea that fits, the card shows rule 2 or 4 as usual.
- The idea never names who smokes and never mentions health effects on others (no "second-hand smoke" line on this card).
- No "Your data" list (the quit plan screen has the days count).
- Never "addiction", "treatment", "therapy", "cure" (compliance 2.2 rule 6, G53).

## 12. Why this matters (pushed screen)

| Part | Content | Key |
|---|---|---|
| Top bar | Back | — |
| Title | "Why {area} matters" | `pillar.why.title` (AZ: `{area}` must not take a suffix; Seima) |
| Why text | 1-3 sentences per area (table below) | `pillar.<pillarId>.why` **HW** |
| Research line | "Research: Strong" / "Research: Moderate" / "Research: Early" with the one-line meaning (section 14.2) | `scoreInfo.evidence.label`, `scoreInfo.evidence.<level>`, `scoreInfo.evidenceMeaning.<level>` |
| Sources heading | "Sources" | `pillar.why.sourcesTitle` |
| Source list | One row per study: authors, year, journal (never translated); tapping opens the DOI in the in-app browser; offline: "Needs internet" under the list | From the content file (build note 20.4) |
| Link | "How your score works" | `scoreInfo.title` |

**Why lines (English draft, HW: Dr. Fatima to approve all 11):**

| Area | `pillar.<id>.why` | Research | Sources (from the [research report](../research/research-report.md)) |
|---|---|---|---|
| Activity | Moving more during the day, including walking, is linked to a longer, healthier life. The gain is biggest for the first few thousand steps, then levels off, so you don't need extreme amounts. | Strong | Ekelund et al., BMJ 2019; Paluch et al., Lancet Public Health 2022 |
| Fitness and strength | Good fitness and regular strength exercise are linked to a longer, healthier life, at every age. | Strong | Mandsager et al., JAMA Netw Open 2018; Momma et al., Br J Sports Med 2022 |
| Sleep | Sleeping about 7 to 8 hours, at regular times, is linked to a longer, healthier life. | Moderate | Cappuccio et al., Sleep 2010 |
| Body | Your waist and weight compared with your height are linked to long-term health. The ranges are wider from age 65. | Moderate | Global BMI Mortality Collaboration, Lancet 2016 |
| Food | Eating more vegetables, fruit, whole grains, beans, nuts and fish, and fewer processed and very salty foods, is linked to a longer, healthier life. We count food groups, not calories or portions. | Moderate | Shan et al., JAMA Intern Med 2023 |
| Smoke-free | Not smoking is one of the habits most strongly linked to a longer, healthier life. Vapes count here too. After quitting, the points go up at 1, 5 and 15 years. | Strong | Jha et al., NEJM 2013; Lloyd-Jones et al., Circulation 2022 (Life's Essential 8, for vaping) |
| Alcohol | Less alcohol is linked to a longer, healthier life. No alcohol gets full points. | Moderate | Zhao et al., JAMA Netw Open 2023 |
| Mood | Feeling well most days, and having ways to look after yourself, is linked to a longer, healthier life. The app never labels your mood. | Moderate | Cuijpers et al., Am J Psychiatry 2014 (open question F4) |
| Family and friends | Regular contact with people you care about is linked to a longer, healthier life. | Moderate | Wang et al., Nat Hum Behav 2023; Holt-Lunstad et al., PLoS Med 2010 |
| Purpose | Having a sense of purpose is linked to a longer, healthier life. The research is still early, so this area has 3 points. | Early | Alimujiang et al., JAMA Netw Open 2019 |
| Health numbers | Knowing your blood pressure, blood sugar and cholesterol helps you and your doctor look after your health. The app never judges the numbers: you tell us if they're in the range your doctor gave you. | Strong | Lloyd-Jones et al., Circulation 2022 (Life's Essential 8) |

Activity: this text shows only after "No" to the wheelchair question. After "Yes", and without an answer, it is one sentence without walking or steps: "Moving more during the day is linked to a longer, healthier life." (`pillar.activity.whyGeneral`, signed by Dr. Fatima, 31 Dec 2026).

Smoke-free: **approved by Dr. Fatima, 1 Dec 2026** (both sentences). The second sentence replaces "the points rise each year", the same inaccuracy as K5: the points rise in steps at the quit-year bands (scoring spec 6.3). The 1, 5 and 15 are the method's own bands, allowed under the rule below; if the `smokeFree` bands change, this line changes with them (HW). The other ten why lines still wait for F9.

No hazard ratios, percentages or "years" (of life gained or lost) anywhere in the app copy. The "1, 5 and 15 years" in `scoreInfo.smokeFreeQuit` are the method's own quit-year bands, not study results, so they are allowed; numbers from studies stay out of the app (the public method page, Coming soon after v1, may carry them).

## 13. "Make it my focus"

- **No focus this week:** tapping saves this action as this week's focus at once (`focus` row for the current focus week: `pillar` = this area, `action` = the idea id, counted days start today, [weekly review](weekly-review.md) K6 focus-day rules). Toast: "This week's focus: {action}" (`pillar.detail.focusSavedToast`), announced, at least 4 seconds. The card switches to 5.3 rule 1.
- **A focus exists this week:** a bottom sheet first (`area.changeFocus`):
  - Title "Change this week's focus?" (`pillar.changeFocus.title`)
  - Body "Your new focus starts today. Days already counted for {currentAction} stay counted." (`pillar.changeFocus.body`)
  - Primary "Change focus" (`pillar.changeFocus.confirm`); secondary "Keep current focus" (`pillar.changeFocus.keep`). Close ✕ = keep.
  - Confirm: same save and toast as above; the previous area goes into `dismissed_pillars` only if it was the weekly suggestion (weekly review 8 rule).
- **Review day after "Save my week"** (next week's focus already saved): the new focus replaces next week's row instead. The sheet has the title "Change next week's focus" (`weeklyReview.focus.changeTitleNext`) and the body "Your new focus starts tomorrow." (`weeklyReview.focus.changeHelperTomorrow`). Toast: "Next week's focus: {action}" (`focusDetail.nextSavedToast`). When next week's focus is hidden (a walking idea without a "No" to the wheelchair question), it is replaced at once, without the sheet. When the review was saved without a next focus, the new one is saved for next week the same way, without the sheet. The card then switches to 5.3 rule 0. Other areas still offer their idea, with the sheet.
- **Counting a mid-week change (K2, decided 30 Nov 2026):** the new focus counts from today with its **normal target** (for example "0 of 5 days" with 4 days left), never a target cut to the days left, so there is no second number to explain. Days already counted for the old focus stay counted in its history. "Normal target" is the action's own library target: for a one-off idea it is 1 ("0 of 1 day · starts today"), never the old focus's 5 ([weekly review 8.1](weekly-review.md#81-the-focus-library-check-type-and-target-one-off-ideas-1-dec-2026)). "Done today" for yesterday (K6) only reaches days from the new focus's start, so a focus chosen today can't mark yesterday.
- Never changes the score. Never shown with score consent off (S1 has no next step).

## 14. How your score works (methodology screen)

### 14.1 Layout

Pushed screen, title "How your score works" (`scoreInfo.title`, G46). One column, sections with headings, no primary button, no expanding parts (everything visible, so nothing is hidden behind a tap at 200% or from a screen reader; this replaces the expandable groups in the old Home section).

| # | Section | Content (English) | Key |
|---|---|---|---|
| 1 | Measured line | "{count} of 11 areas measured." (G04); fewer than 6: "{count} of 11 areas measured. Add {missing} more to see your score." · Score off: "Your score is off · Turn it on" (link, same as Home; opens the health-data consent screen and returns here, decision 55, section 5.4) · Score paused: "Your score is paused · See why" (link, opens the same screen, which says why). Screen reader for these two: 14.5 | `scoreInfo.measuredCount`, `scoreInfo.measuredBuilding` (plural), `home.score.off`, `home.score.paused` |
| 2 | What it is | Heading "What the score is". "Your score adds up 11 habit areas linked to a longer, healthier life. Each area's points are based on published research." | `scoreInfo.whatItIsTitle`, `scoreInfo.intro` (**changed**: inventory 253 fixed English) |
| 3 | What it isn't | Heading "What it isn't". "It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health." | `scoreInfo.whatItIsntTitle`, `scoreInfo.whatItIsnt` (Dr. Fatima's wording, F2, 1 Dec 2026) |
| 4 | How it adds up | Heading "How it adds up". Line "Points for each area, out of 100:". Then four group blocks in Home order, each a heading with its total, then its area rows (14.3) | `scoreInfo.addsUpTitle`, `scoreInfo.addsUpLine`, `scoreInfo.groupPoints` ("{group} · {points} points", inventory 254 fixed) |
| 5 | Extras line | "Extras, like water or sunscreen, earn ticks only. They never add or take away points." | `scoreInfo.extras` |
| 6 | Areas you haven't added | Heading "Areas you haven't added". "Areas you haven't added don't lower your score. It's based only on the areas you've added. You need at least 6 to see a number." | `scoreInfo.missingTitle`, `scoreInfo.measured` (**changed**: inventory 255, `{count}` removed, moved to section 1), `scoreInfo.minimum` |
| 7 | Levels | Heading "Levels". "On Home, each area shows a word instead of points:" then three lines with the level pills: "Getting started · under 45% of the area's points" · "Good · 45% to 79%" · "Great · 80% or more" · "— · not added yet" | `scoreInfo.levelsTitle`, `scoreInfo.levelsLine`, `scoreInfo.level.gettingStarted`, `.good`, `.great`, `.notAdded` |
| 8 | How strong the research is | Heading "How strong the research is". "Each area shows how much research links it to a longer, healthier life. It describes the studies, not you." Then the three words and meanings (14.2) | `scoreInfo.evidenceTitle`, `scoreInfo.evidenceIntro`, 14.2 keys **HW** |
| 9 | When it changes | Heading "When your score changes". "Your score is calculated on your phone when you open the app and after you add something. Your first 7 days build your baseline. After that, it's compared with your last weekly review day." | `scoreInfo.updatesTitle`, `scoreInfo.updates` (**changed 1 Dec 2026**: "worked out" → "calculated"; Seima: "worked out" is an idiom that also means "exercised", and it translates badly) |
| 10 | What changed this week | Only when something changed since your last weekly review day (14.4). Heading "What changed this week" | `scoreInfo.whatChanged` (inventory 257, now a heading) |
| 11 | Links | **Hidden in v1** (K4: the public method page is Coming soon). When the page exists: "Full method and sources" (public page, in-app browser, in the app language; offline: "Needs internet"). Gate it on a method page URL being set in the content file, so it appears without an app change | `scoreInfo.methodLink` (inventory 256; keep the key, not shown in v1) |
| 12 | Version line | **Now (as built):** "Method version {version}" (secondary). **Once the scoring config has `releasedOn`:** "Method version {version} · {date}". Both values come from the scoring config: `version` and the new `releasedOn` (ISO date the config version was locked; Hirao adds it in `core-scoring`, S3). `{date}` is a full date in the app language (`Intl.DateTimeFormat`, day, long month, year: "1 December 2026"; AZ "1 dekabr 2026"; JA 「2026年12月1日」). `{version}` is shown without the internal "v" ("Method version 1", not "v1"). Never the date the phone calculated the score | `scoreInfo.version` (**C** when the date arrives: one change, Seima) |
| 13 | Footer | "A habits score, not a medical test." | `scoreInfo.footer` (inventory 258, G62, exists in batch 1) |

### 14.2 Research words (evidence level)

| Level | Word on screen | Meaning line | Keys |
|---|---|---|---|
| `strong` | Strong | "Many large studies over many years point the same way." | `scoreInfo.evidence.strong`, `scoreInfo.evidenceMeaning.strong` |
| `moderate` | Moderate | "Large studies point the same way, with some open questions." | `scoreInfo.evidence.moderate`, `scoreInfo.evidenceMeaning.moderate` (was `good`; F1) |
| `early` | Early | "Fewer studies so far, so the area has fewer points." | `scoreInfo.evidence.early`, `scoreInfo.evidenceMeaning.early` |

The meaning keys are `scoreInfo.evidenceMeaning.<level>`, a sibling of `scoreInfo.evidence`, not `scoreInfo.evidence.<level>.meaning`: a key can't be both a string and a branch (S1, as Sulaman built it).

- Shown as "Research: Strong" (`scoreInfo.evidence.label`, "Research: {level}"). Plain text, no pill, no colour, no stars or bars, so it can't be confused with a level word.
- **"Moderate", not "Good" (F1, Dr. Fatima, 1 Dec 2026).** "Good" is a level word (G25), so the middle research word is "Moderate". It is **never shown without "Research:" in front**, so it can't read as "moderate drinking" (on the Alcohol line it reads "Research: Moderate"). Never in a pill. Seima: AZ and JA must use a root different from the level word "Good" (G25) and from any word for moderate drinking (for example JA research 「中程度」, never 「適度」).
- The per-area mapping (section 12 table) is accepted: Strong for Activity, Fitness and strength, Smoke-free, Health numbers; Moderate for Food, Sleep, Body, Alcohol, Mood, Family and friends; Early for Purpose.
- Proposed mapping per area: section 12 table. It's a design draft for Dr. Fatima and the advisors; it lives in the content file, not in code.

### 14.3 Group blocks and area rows

- Group heading (header role): "Physical · 39 points", "Daily habits · 34 points", "Mind and people · 17 points", "Health numbers · 10 points" (G20-G23).
- Area rows under it, in Home order, each **one button** (48 pt or more) to that area's detail: line 1 area name (body); line 2 secondary "Up to {weight} points · Research: {level}" (`scoreInfo.areaRow`). Chevron at the end (decorative).
- **Activity adds a third line, for everyone, whatever they answered** (31 Dec 2026): `pillar.activity.wheelchair.notMeasured` (4.5), read as part of the row. It is part of the method, so it says nothing about the person reading it.
- Fitness and strength adds a third line: "Functional test (2 points): coming soon" (`scoreInfo.fitnessComingSoon`).
- **Smoke-free adds a third line (K5 condition, Dr. Fatima, 1 Dec 2026):** "For people who smoke, this area counts 0 points until the day after their quit date. From then it gives part of the points, with more after 1, 5 and 15 years. If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes." (`scoreInfo.smokeFreeQuit`, **C**). The first two sentences are F10, approved ([F15 checklist 9.1](../compliance/f15-consent-checklist.md#91-f10-smoke-free-lines-after-decision-54-approved)). **The third sentence is new (2 Dec 2026), pre-approved by Dr. Fatima (HW) in her quit-plan sign-off (vape quit-plan ruling 6, item 1a), and is the condition for `pillar.smokeFree.pointsPaused`:** that line hides a 0 after 3 slip days in 7, so the method must say the 0 exists. `pointsPaused` must not ship before this sentence does. Seima translates it with the rest of the line. Keep "people who smoke": vaping alone scores 3, not 0, so never widen it to "smoke or vape". The 1, 5 and 15 years are the quit-year bands of the `smokeFree` scoring config (scoring spec 6.3); if the bands change, this string changes with them (HW). It is general method text, the same for every user, so the screen still shows nobody's own state. It is the one place the 0 is said, because area detail hides the points for current smokers (section 11).
  - It must stay exactly true, because it is the condition of the K5 co-sign. "People who smoke" stays: a vaper's 3-of-7 case goes back to 3, never 0 (vape quit-plan ruling 2.3), so the third sentence is true for smokers only and needs no vaper version.
  - **Placement (round 22, 2 Dec 2026).** The 3-of-7 sentence is the **last sentence of `scoreInfo.smokeFreeQuit`**, one key and one paragraph with the F10 sentences, not a key of its own: "it" points back to "this area", which only works in the same paragraph, and the method reads as one rule (before the quit date, after it, and when it goes back). It shows as the third line of the Smoke-free row, under "Up to 13 points · Research: Strong", in secondary text, wrapping, never truncated, at every text size. It is also read by the screen reader as part of the row's label (`scoreInfo.areaRowA11y` followed by the extra lines, as built). No icon, no colour, no "Note:" label.
  - **Test ID:** `scoreInfo.screen.smokeFreeQuit` on the text element of this line (a test ID may not equal the key `scoreInfo.smokeFreeQuit`, section 19). Unit tests (`areaDetailScreen.test.tsx`) assert it by this ID. Maestro on iOS: the row is one accessibility element, so flows assert the text inside `scoreInfo.area.smokeFree`, as `area-smoke-free.yaml` does today; the expected text in `apps/e2e/src/areaTestIds.ts` (`smokeFreeQuitMethod`) must include the third sentence (Malik).
  - **Ship gate for `pointsPaused` (K5 condition):** met only when `scoreInfo.smokeFreeQuit` in `en.ts`, `az.ts` and `ja.ts` all carry the third sentence and Dr. Fatima has checked the AZ and JA. As of #140 all three files carry it; Dr. Fatima's AZ/JA check of that sentence is still to record. Until then `pointsPaused` stays off.
- No user levels or points in these rows (this screen explains the method; Home and area detail show the user's state). Rows look the same in every state.

### 14.4 What changed this week

Items since your last weekly review day, each one line, in this order (19 Dec 2026, #424):

1. **A scoring update** first (it is the only item with a date).
2. **Added areas**, in Home order.
3. **Paused areas**, in Home order.

Why this order: added and paused areas come from comparing today's score with **one row**, the weekly score on your last review day (the same row as Home's trend). So they have no date of their own and can't be sorted by date. Home order keeps the list the same every time it's opened.

| Item | Line (English) | Key | Shown when |
|---|---|---|---|
| Scoring config update that changed this user's score (score display rules row 6) | "Scoring updated on {date}." then one plain line per change from the release notes in the content file ("Sleep: 7 to 8 hours now gets full points.") | `scoreInfo.change.updated`, content `scoreChanges.<version>.<n>` | The config's `releasedOn` is after the last weekly review day, and the update changed this user's score by 1 or more |
| An added area | "Now counted in your score: {area}." | `progress.moved.newArea` (inventory 273; **English changed**, signed by Dr. Fatima, #424). The same key on Why my score moved and in weekly review step 1 (4.1 row 2) | Measured today, not in the last weekly score's `pillar_fractions` |
| A paused area (data stopped or expired) | "Not counted in your score right now: {area}. This area counts again once there's recent data for it." | `scoreInfo.change.paused` (inventory 575; **English changed**, signed by Dr. Fatima, #424) | In the last weekly score's `pillar_fractions`, not measured today |

- **Health numbers has its own paused line** (signed by Dr. Fatima, 27 Dec 2026): "Not counted in your score right now: {area}." (`scoreInfo.change.pausedHealthNumbers`), here and on Why my score moved. After a newer "No" or "Not sure" the reading is recent, so "This area counts again once there's recent data for it" isn't true. AZ and JA are the first sentence of the paused line. It shows whenever Health numbers stops counting, also when its reading is too old.
- **Activity has its own paused lines** (signed by Dr. Fatima, 31 Dec 2026), here and on Why my score moved. "This area counts again once there's recent data for it" would give the wrong reason.
  - **Wheelchair question not answered:** "Not counted in your score right now: Activity. There's one question about it." (`scoreInfo.change.pausedActivityQuestion`), with the link "Answer the question" (`scoreInfo.change.answerQuestion`) to the Activity page. People who skipped the question before 31 December 2026 see it until the first review day after the change.
  - **"Yes":** "Not counted in your score right now: Activity." (`scoreInfo.change.pausedHealthNumbers`), without a link.
- These scroll here (`?section=whatChanged`): "See what changed" on Home (score display rules row 6) and on weekly review step 1; "See why" on Home in row 8 (an area added or paused); and the same "See why" on weekly review step 1. If nothing is listed, the screen opens at the top.
- **No weekly score yet** (baseline days, or score display rules row 4b): there is no row to compare with, so only a scoring update can be listed.
- The same lines, with the same keys, are on [Why my score moved](why-score-moved.md) (section 2, part 3).
- Never a warning icon, never "dropped", "lost" or "expired". No point figure on any line here (K1: points per area change live only on Why my score moved).

### 14.5 States

| State | Changes |
|---|---|
| Score with a number | As 14.1 |
| Fewer than 6 areas | Section 1 uses the building line |
| Score consent off | Section 1 is "Your score is off · Turn it on"; section 10 hidden; everything else unchanged (it's general information). Area rows still open area detail (S1 state) |
| Score paused (RF-156) | Section 1 is "Your score is paused · See why" (`home.score.paused`, test ID `scoreInfo.seeWhy`), which opens the health agreement screen with the reason; the rest as "Score consent off". Screen reader, off and paused: Home's label, then "link": "Your score is off. Turn it on, link" (`home.score.a11y.off`), "Your score is paused. See why, link" (`home.score.a11y.paused`). The "·" is never read |
| Offline | Unchanged (no web link on this screen in v1, K4) |
| Loading | Never: all content ships with the app and the config |

## 15. Large text (150% and up, checked at 200%)

Applies at iOS AX1 and up and Android font scale 1.5 and up.

**Area detail**
- Back is the chevron alone. The area name wraps (never truncates); the level pill sits on its own line under it.
- **First screen at 200%** on 390 x 844 and 360 x 800: the area name, the level line and the whole next step card **including its button** (Mood: Need help? and the next step title at least; the button may be below the fold). Estimate for Mood at 200% on 390 x 844: about 650 pt of 714; Malik checks Azerbaijani on 360 x 800.
- Buttons full width, labels wrap to 2-3 lines, never shrink.
- What counts rows: name, help, status and "Add" each on their own line; "Add" end-aligned.
- Your data rows: date on one line, value under it; no bars.
- Points lines wrap; links are full-width text buttons, 48 pt.
- Nothing truncates, nothing uses an ellipsis.

**How your score works**
- Group heading wraps ("Mind and people · 17 points" may take 2 lines; AZ "Ruh halı və ünsiyyət · 17 xal" 2-3 lines).
- Area rows: name line, then "Up to 15 points" and "Research: Strong" on separate lines when they don't fit.
- Level lines: the pill on its own line, the meaning under it.

## 16. Screen reader

### 16.1 Area detail reading order

1. Back ("Back, button").
2. Header, as one heading: "{area}. {level}." (`pillar.detail.headerA11y`): "Activity. Good." · "Purpose. Not added yet." · "Sleep. Building, 2 of 4 nights." · "Smoke-free. Quit plan, day 12." · score off: "Activity."
3. Mood: "Need help?, button".
4. Next step card: heading "Your next step" · the action line · the helper line · the button. Button labels carry their object when the action is above them: "Make it my focus: Walk 20 minutes after lunch, button" (`pillar.detail.makeFocusA11y`); "Start check-in, button"; "Add a reading, blood pressure, button" (`pillar.healthNumbers.addReadingA11y`).
5. "What counts" heading, then each part row as **one element**: "{part}. {help}. {status}." ("Steps. 6,240 steps a day on average."); gap: "Sitting outside work. Asked in your weekly review." Its "Add" link follows as "Add {part}, button" (`pillar.detail.addPartA11y`). Then the gap helper.
6. "Your data" heading; each list's period line; each row "Saturday 28 November, 6,240." Missing: "Friday 27 November, nothing recorded." Bars hidden.
7. "Points" heading; each line as written; "Why this matters, button"; "How your score works, button".

- Focus starts on the header when the screen opens. Returning from a flow (5.1) puts focus back on the next step card.
- Level pills are read as words only; the tick icon is hidden.
- Health numbers rows, one element each: "Blood pressure. 128 over 82 millimetres of mercury. Measured 3 November 2026. In the target range your doctor gave you: Yes." (`pillar.healthNumbers.rowA11y`; Sulaman formats "128/82" as "128 over 82" and units spoken in full per language), then "Change answer, button" and "Add a reading, blood pressure, button".
- Toast after "Make it my focus" is announced.

### 16.2 How your score works reading order

Back · title (heading) · measured line · each section heading followed by its text · group headings · area rows ("Activity. Up to 15 points. Research: strong. Button.", `scoreInfo.areaRowA11y`) · level lines ("Getting started: under 45% of the area's points.") · What changed items · ("Full method and sources, link", not in v1) · version line · footer.

**Opened with `?section=whatChanged`** (Home's "See what changed", Home's "See why" in score display rules row 8, the same two links on weekly review step 1, the deep link): the screen scrolls to What changed this week **and** moves screen reader focus to its heading "What changed this week", so the user hears the list first. Rules:
- **Once**, when the screen opens. Coming back to this screen with Back (from an area detail) keeps focus where the user left it; it doesn't jump again.
- **Only when the section is shown.** If nothing is listed (or score consent is off, 14.5), there is no heading to go to: the screen opens at the top with focus on the title, as with no `section`.
- Reading goes on from the heading through the items, then the rest of the screen in the order above.

### 16.3 Other rules

- Body 17-18 pt, secondary 15 pt or more, nothing under 13 pt; targets 48 x 48 pt with 8 pt between; contrast 4.5:1 text, 3:1 pills and borders.
- No colour alone: pills have words; nothing else is coloured.
- Reduced motion: no animation anywhere on these screens (the sheet appears without sliding).

## 17. Azerbaijani and Japanese length risks

Allow 40% extra for Azerbaijani; Japanese line height 1.6; lines break between any two characters, with hand-placed word joiners only where [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao) says. AZ and JA below are glossary terms where marked, otherwise drafts for Seima.

| String | EN | AZ (risk) | JA (risk) | Layout rule |
|---|---|---|---|---|
| Area names (G09-G19) | Fitness and strength; Health numbers | "Dözümlülük və güc"; "Sağlamlıq göstəriciləri" (+71%) | 体力と筋力; 健康の数値 | Title wraps to 2 lines at default text in AZ |
| Points (G03) | 11 of 15 points | "15 xaldan 11" (no suffix on a placeholder: pattern to confirm, glossary rule 2) | 15点中11点 | Wraps |
| Weight line | Activity is worth up to 15 of the 100 points in your score. | About +50%; the area name must not take a suffix ("Hərəkət sahəsi…": noun after the placeholder) | 「活動量は、スコア100点のうち最大15点です。」 (draft) | Wraps 2-3 lines |
| Building line | 2 of 4 days so far. Activity joins your score at 4. | "2/4 gün" pattern; "{area} sahəsi…" | 「4日中2日。4日になると活動量がスコアに加わります。」 (draft) | Wraps |
| Not added (G27) | Not added yet | Hələ əlavə olunmayıb (+54%) | まだ追加していません | Level line wraps |
| Gap helper | Parts you haven't added don't lower this area. | Long (+50%) | 「追加していない項目があっても、この項目は下がりません。」: 項目 is also "area" (G04); Seima to pick a word for "part" that isn't 項目 | Wraps |
| Evidence word | Research: Moderate | Must not reuse "Yaxşı" (G25) or a word for moderate drinking | Must not reuse 「順調」 (G25) or 「適度」 | Plain text |
| Why lines | 1-3 sentences | +40-60% | 2-4 lines | Wrap freely |
| Health numbers target line (G60) | In the target range your doctor gave you: Yes | "Həkiminizin dediyi aralıqdadır: Bəli" (never "norma") | 「医師から言われた範囲内：はい」 (never 目標) | Wraps |
| Change focus body | Your new focus starts today. Days already counted for {action} stay counted. | `{action}` mid-sentence: put it after a colon in AZ | Quote the action in 「」 | Sheet scrolls at 200% |
| Group heading | Mind and people · 17 points | "Ruh halı və ünsiyyət · 17 xal" | 「こころとつながり・17点」 | Wraps |

## 18. Strings

Every key in sections 5-14 is listed in its table. This section adds the shared keys and the Seima work list. **N** = new, **C** = changed, **E** = exists (reuse, no new translation). Flags: GL glossary term, HW Dr. Fatima, LEN over +40% risk, PZ placeholders or plurals, NR native review.

### 18.1 Shared keys for area detail

| Key | English | Seima | Flags |
|---|---|---|---|
| `pillar.detail.nextStepTitle` | Your next step | E (inventory 259) | GL G42 |
| `pillar.detail.notAddedYet` | Not added yet | N (in `en.ts` since #104; S2) | GL G27 |
| `pillar.detail.addNow` | Add now | E (260) | — |
| `pillar.detail.addHelper` | Areas you haven't added don't lower your score. | N | GL G43 |
| `pillar.detail.levelBuilding` | Building · {progress} | N | PZ |
| `pillar.detail.progress` | {have} of {need} {unit, select, days {days} nights {nights} taps {mood check-ins} weeks {weeks} other {}} | N | PZ (AZ "{have}/{need} gün"; JA counters 日・晩・回・週) |
| `pillar.detail.buildingLine` | {progress} so far. {area} joins your score at {need}. | N | PZ |
| `pillar.detail.buildingDoneToday` | Nothing more to do today. | N | — |
| `pillar.detail.buildingAuto` | This fills in by itself from your phone or watch. | N | — |
| `pillar.detail.seeFocus` | See your focus | N | GL G41 |
| `pillar.detail.allPoints` | You have all {points} points from the parts measured now. | N | PZ, GL G03 |
| `pillar.detail.nothingToChange` | Nothing to change here right now. | N | — |
| `pillar.detail.scoreOffTitle` | Your score is off | N | — |
| `pillar.detail.scoreOffBody` | Turn it on to see your level, points and next step for this area. | N | — |
| `pillar.detail.scoreOffTurnOn` | Turn it on | N | — |
| `pillar.detail.scorePausedTitle` | Your score is paused | N (RF-156) | — |
| `pillar.detail.scorePausedBody` | You'll see your level, points and next step for this area when your score is on again. | N (RF-156) | — |
| `pillar.detail.scorePausedSeeWhy` | See why | N (RF-156) | — |
| `pillar.detail.whatCounts` | What counts | E (261) | — |
| `pillar.detail.addPart` | Add | N | — |
| `pillar.detail.addPartA11y` | Add {part} | N | PZ |
| `pillar.detail.gapWeeklyReview` | Asked in your weekly review | N | GL G40 |
| `pillar.detail.gapCheckIn` | Asked in your daily check-in | N (Halimat, 31 Dec 2026) | GL G39 |
| `pillar.detail.gapDevice` | Comes from your phone or watch | N | — |
| `pillar.detail.gapExpired` | Last added {monthYear}. You can add a new one. | C (signed 26 Dec) | PZ |
| `pillar.detail.changeAnswer` / `.changeAnswerA11y` | Change answer / Change answer: {part} | N (1 Jan 2027, RF-285, section 11) | A11Y, PZ |
| `pillar.detail.buildingWeekly` | Your weekly review asks about this every week. | N, signed 26 Dec | GL G40 |
| `pillar.food.buildingLater` / `pillar.alcohol.buildingLater` | The food question comes back at {time}. / The drinks question comes back at {time}. | N, signed 26 Dec | PZ |
| `pillar.food.stillCounts` | Your last food answers still count, up to and including {date}. Food updates after 3 days of answers within a week. | N (31 Dec 2026, SCO-003) | HW, LEN |
| `pillar.detail.savedNotMeasured` | Saved, not measured right now | N, signed 26 Dec | HW |
| `pillar.detail.notMeasured` | Not measured | N, signed 31 Dec (4.5) | HW, LEN |
| `pillar.activity.wheelchair.notMeasured` / `.line` | The app can't measure Activity yet for people who use a wheelchair. … / Activity isn't counted until this question is answered. … (both in full in 4.5) | N, signed 31 Dec | HW, LEN |
| `pillar.activity.wheelchair.change` / `.changeA11y` | Change answer / Change answer: Do you use a wheelchair? | N, signed 31 Dec | A11Y |
| `pillar.activity.addQuestion` | Answer one question about using a wheelchair. | N, signed 31 Dec ([Areas to add](home-and-pillars.md#a1-what-counts-as-an-item)) | HW |
| `pillar.activity.whyGeneral` | Moving more during the day is linked to a longer, healthier life. | N, signed 31 Dec (12) | HW |
| `scoreInfo.change.pausedActivityQuestion` / `.answerQuestion` | Not counted in your score right now: Activity. There's one question about it. / Answer the question | N, signed 31 Dec (14.4) | HW |
| `pillar.activity.pushes.*` | — | **Removed** 31 Dec 2026: pushes are never scored | — |
| `pillar.healthNumbers.savedNotCounted` | Your reading is saved. It doesn't count in your score right now. | N, signed 26 Dec | HW |
| `pillar.fitness.countsFromReview` | Your answer counts from your review day. This area is measured once you have 2 weekly answers. | N, signed 26 Dec | HW, GL G40 |
| `pillar.alcohol.updatesItself` | This area updates by itself 7 days after your last check-in with drinks. | N, signed 26 Dec | HW |
| `pillar.alcohol.addQuestion` / `pillar.body.addHeight` | Answer one question about alcohol. / Add your height. | N, signed 26 Dec | HW |
| `pillar.detail.gapHelper` | Parts you haven't added don't lower this area. | N | LEN, NR (JA "part" word) |
| `pillar.detail.yourData` | Your data | N (replaces `pillar.detail.thisWeek`, inventory 263, **retired**) | — |
| `pillar.detail.todaySoFar` | Today so far | N | — |
| `pillar.detail.weekTo` | Week to {date} | N | PZ (AZ no suffix on the date) |
| `pillar.detail.daysValue` | {count, plural, one {# day} other {# days}} | N | PZ |
| `pillar.detail.nothingA11y` | nothing recorded | N | — |
| `pillar.detail.pointsTitle` | Points | N | GL G03 |
| `pillar.detail.points` | {points} of {max} points | E (264) | GL G03, NR |
| `pillar.detail.pointsCounted` | Counted from the parts measured now. Parts not measured don't lower this area. | N | — |
| `pillar.detail.partPoints` | {part}: {points} of {max} | N | PZ |
| `pillar.detail.weight` | {area} is worth up to {weight} of the 100 points in your score. | N | PZ, LEN |
| `pillar.detail.notCounted` | Not counted yet. Areas you haven't added don't lower your score. | N | — |
| `pillar.detail.source` | From {sources} | C (265: split into this, the source names and `latest`) | PZ (ListFormat) |
| `pillar.detail.latest` | Latest data: {when} | N | PZ |
| `pillar.detail.when.today` / `.yesterday` | today at {time} / yesterday | N | PZ |
| `pillar.source.appleHealth` / `.healthConnect` / `.checkIns` / `.weeklyReview` / `.answers` / `.readings` / `.labReports` | Apple Health / Health Connect / your check-ins / your weekly review / your answers / readings you added / lab reports you added | N | GL G86, G87 (AZ: brand names never take a suffix) |
| `pillar.detail.whyMatters` | Why this matters | C (266 split; "· sources" retired) | — |
| `pillar.detail.headerA11y` | {area}. {level}. | N | PZ |
| `pillar.detail.makeFocusA11y` | Make it my focus: {action} | N | PZ |
| `pillar.detail.focusSavedToast` | This week's focus: {action} | N | PZ, GL G41 |
| `pillar.detail.loadingA11y` | Loading {area} | N | PZ |
| `pillar.detail.error` | Couldn't load this area. Try again. | N | — |
| `pillar.changeFocus.title` / `.body` / `.confirm` / `.keep` | Change this week's focus? / Your new focus starts today. Days already counted for {currentAction} stay counted. / Change focus / Keep current focus | N | PZ, GL G41 |
| `pillar.why.title` / `.sourcesTitle` / `.needsInternet` | Why {area} matters / Sources / Needs internet | N | PZ |
| `pillar.activity.activeMinutes.help` | From your recorded workouts. Running and interval training count double. | C, signed 27 Dec | HW |
| `pillar.activity.activeMinutes.canAdd` | Recorded workouts from the last 7 days can add to your Activity score. After that, they stop adding to it. Having few recorded workouts, or none, doesn't count against you. | N, signed 27 Dec | HW, LEN |
| `pillar.activity.activeMinutes.fromTomorrow` | Today's workouts count from tomorrow. | N, signed 27 Dec | HW |
| `pillar.activity.activeMinutes.tooLong` | Workouts longer than 8 hours aren't counted. | N, signed 27 Dec | HW |
| `pillar.activity.whatCountsLines` | — | **Retired** (inventory 262; replaced by the part keys in 9.1-9.10) | — |

### 18.2 Reused keys (no new translation)

`help.link`, `common.makeItMyFocus`, `common.tryAgain`, `common.yes`, `common.no`, `common.notSure`, `common.back`, `common.close`, `home.startCheckIn`, `home.checkSettings`, `home.focus.days`, `home.focus.titleNone`, `home.areas.quitPlan`, `home.score.off`, `term.pillar.*`, `term.level.*`, `term.level.notAddedA11yLabel`, `checkIn.drinks.none`, `checkIn.drinks.helper`, `weeklyReview.q.sittingHelper`, `weeklyReview.q.strengthHelper`, `weeklyReview.quarterly.closePeople*`, `focusIdea.*`, `progress.moved.newArea`, `scoreInfo.title`, `scoreInfo.methodLink`, `scoreInfo.footer`, `pillar.smokeFree.startQuit`, `pillar.healthNumbers.targetRange`.

`home.areas.quitPlanDay` ("Quit plan · day {day}") is in Home 6 but not in `en.ts` yet: **N**, shared with Home.

### 18.3 Seima's work list

1. All **N** and **C** keys above and in sections 5, 9-14 (about 150 strings with the 11 why lines).
2. **High:** the evidence words (must not reuse level words, 14.2); the gap helper "part" word in JA (not 項目); `pillar.detail.weight` and `buildingLine` with `{area}` (AZ suffix rule); `pillar.healthNumbers.targetLine` (AZ never "norma"; JA never 目標).
3. **Dr. Fatima first (HW), then Seima:** the 11 why lines (F9), `pillar.alcohol.pattern.nonDrinker`. `pillar.healthNumbers.askDoctor` and `pillar.healthNumbers.gapExpired` (F7) were signed on 12 Dec 2026 (F7 below). `gapExpired` was retired on 26 Dec 2026 (section 10); don't translate it.
   - **Approved English (Dr. Fatima, 1 Dec 2026), ready for Seima:** `scoreInfo.smokeFreeQuit` (new, K5 condition, inventory 585) and `pillar.smokeFree.pointsFromQuit` (changed, inventory 523). Both were superseded by F10 (same day) and `smokeFreeQuit` again on 2 Dec 2026; the current English is in sections 11 and 14.3.
   - **Ruled (Dr. Fatima, 1 Dec 2026), ready for Seima and Sulaman:** `pillar.smokeFree.risesEachYear` (inventory 517) "Your points go up at 1, 5 and 15 years after quitting. Nothing else to add here." and `pillar.smokeFree.why` (inventory 538) "Being smoke-free is the habit most strongly linked to a longer, healthier life. After quitting, the points go up at 1, 5 and 15 years." Not "over the years": this line is shown to everyone who quit, including people who quit 15 or more years ago, whose points no longer rise. The key name stays `risesEachYear` (renaming costs more than it saves); the text is what counts. (Text changed again on 1 Jan 2027, section 11.) The AZ and JA drafts say "hər il" / 「毎年」 and must be redrafted. HW: the 1, 5 and 15 follow the `smokeFree` config bands.
   - **Decision 54, approved (F10), then changed and re-signed by Dr. Fatima on 2 Dec 2026, ready for Seima:** `pillar.smokeFree.quitDayOne` "Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}." and `pillar.smokeFree.pointsStartTomorrow` "Points start on day 2 of your quit plan, from {time}." (section 11; `{time}` = check-in day start via `Intl`). Redo the AZ and JA from #110, which said "tomorrow". `pillar.smokeFree.pointsFromQuit` and `scoreInfo.smokeFreeQuit` as in sections 11 and 14.3, including the new third sentence of `smokeFreeQuit` (pre-approved, 2 Dec 2026).
4. **Approved English, ready for Seima (Dr. Fatima, 1 Dec 2026):** `scoreInfo.whatItIsnt` (F2), `scoreInfo.evidence.*` and `scoreInfo.evidenceMeaning.*` with `moderate` replacing `good` (F1), `pillar.smokeFree.home.noOne` / `.someone` (F8), `focusIdea.smokeFree.smokeFreeHome` (F8). Also the ICU plural on `target` for `home.focus.days`, `.reached` and `.startsToday`, exact English in [weekly review 8.1](weekly-review.md#81-the-focus-library-check-type-and-target-one-off-ideas-1-dec-2026).
6. **Changed English (1 Dec 2026, Seima's points):** `pillar.body.bmi.gapHeight` "Add your height in Me"; `pillar.healthNumbers.gapExpired` (**N**, split from `pillar.detail.gapExpired`) "Last added {monthYear}. Add a reading from the last 12 months."; `scoreInfo.updates` "Your score is calculated on your phone when you open the app and after you add something. Your first 7 days build your baseline. After that, it's compared with your last weekly review day."
5. Inventory updates: 253 and 255 changed, 262 and 263 retired, 265 and 266 split.
7. **Changed English, signed by Dr. Fatima (#424, 19 Dec 2026), ready for Seima:** `progress.moved.newArea` "Now counted in your score: {area}." (inventory 273; was "New area added: {area}") and `scoreInfo.change.paused` "Not counted in your score right now: {area}. This area counts again once there's recent data for it." (inventory 575; was "…It comes back when new data arrives."). Dr. Fatima checked AZ and JA for both in #424; the exact text is in [Why my score moved 8](why-score-moved.md#8-azerbaijani-and-japanese). AZ: `{area}` never takes a suffix ("sahəsi" follows it), and score points are "bal", not "xal". `newArea` is also used on Why my score moved and in weekly review step 1.

## 19. Test IDs

Format from [e2e 3](../qa/e2e.md#3-test-id-convention). **Two new first segments: `area` and `scoreInfo`**, registered in e2e 3 and `apps/e2e/src/testIds.ts` (Halimat, 30 Nov 2026). Placeholders only in the last segment (so `appTestIds.ts` can read them).

| Screen | Root | Elements |
|---|---|---|
| Area detail (shared) | `area.detail` | `area.back`; `area.detail.pillar.<pillarId>` (an empty marker view, not an accessibility element, like `home.notBuilt.target.*`, so flows can assert which area opened); `area.detail.title`, `area.detail.level` |
| States | | `area.detail.state.loading`, `.state.error`, `.state.scoreOff`, `.state.quitPlan`, `.state.notAdded`, `.state.building`, `.state.partial`, `.state.full`, `.state.notMeasured` (4.5) (one, on the state's container); `area.detail.tryAgain` |
| Need help (Mood) | | `area.detail.needHelp` |
| Next step | `area.detail.nextStep` | `area.detail.nextStep.makeFocus`, `.nextStep.addNow`, `.nextStep.startCheckIn`, `.nextStep.checkSettings`, `.nextStep.connectHealth`, `.nextStep.addReading`, `.nextStep.seeFocus`, `.nextStep.turnOn`, `.nextStep.startQuit`, `.nextStep.openQuit`, `.nextStep.allPoints`, `.nextStep.isFocus`, `.nextStep.nextFocus` |
| Wheelchair question (4.5) | `area.detail.wheelchair` | `area.detail.wheelchair.change`; `area.detail.wheelchair.answers`, `.answer.yes`, `.answer.no`, `.error`. How your score works: `scoreInfo.screen.change.answerQuestion` |
| What counts | `area.detail.whatCounts` | Part rows `area.detail.part.<componentId>` (for example `area.detail.part.steps`); add links `area.detail.addPart.<componentId>`; `area.detail.gapHelper`; `area.detail.activeMinutesNote` (the three lines, 9.1) |
| Your data | `area.detail.data` | Rows `area.detail.data.row0` … `.row6` (newest first) |
| Points | `area.detail.points` | `area.detail.points.part.<componentId>`, `area.detail.weight`, `area.detail.source`, `area.detail.latest`, `area.detail.whyMatters`, `area.detail.howScoreWorks`, `area.detail.pointsHidden`, `area.detail.pointsFromQuit` (new, 1 Dec 2026: the Smoke-free S2 points line, either text, section 11) |
| Health numbers rows | | `area.detail.reading.bloodPressure` (`bloodSugar`, `cholesterol`); `area.detail.reading.<number>.target` (the target line button); `area.detail.readingAdd.<number>`; `area.detail.readings.seeAll` (2c, with at least one saved reading) |
| Target answer sheet | `area.target` | `area.target.answer.yes`, `.answer.no`, `.answer.notSure`, `area.target.close` |
| Change focus sheet | `area.changeFocus` | `area.changeFocus.confirm`, `.keep`, `.close` |
| Why this matters | `area.why` | `area.why.title`, `area.why.text`, `area.why.evidence`, `area.why.source0` … `.source2`, `area.why.needsInternet`, `area.why.howScoreWorks` |
| Toast | | `home.toast.focusSaved` (shown over area detail; shared toast host) |
| How your score works | `scoreInfo.screen` | `scoreInfo.back`, `scoreInfo.screen.title`, `scoreInfo.screen.measured`, `scoreInfo.turnOn` (score off); sections `scoreInfo.section.whatItIs`, `.whatItIsnt`, `.addsUp`, `.extras`, `.missing`, `.levels`, `.evidence`, `.updates`, `.whatChanged`; groups `scoreInfo.group.physical`, `.dailyHabits`, `.mindPeople`, `.healthNumbers`; area rows `scoreInfo.area.<pillarId>`; `scoreInfo.screen.smokeFreeQuit` (new, 2 Dec 2026: the Smoke-free method line including the 3-of-7 sentence, section 14.3); What changed items (14.4), one per area so the IDs stay the same when the list changes (Sulaman's IDs, agreed with Hirao, #424): `scoreInfo.screen.change.updated` (the scoring update line), `scoreInfo.screen.change.added.<pillarId>`, `scoreInfo.screen.change.paused.<pillarId>` (`scoreInfo.whatChanged.item0` … is **retired**); `scoreInfo.screen.version`, `scoreInfo.screen.footer`. Not in v1 (K4): `scoreInfo.screen.methodLink`, `scoreInfo.screen.methodOffline`. **No test ID may equal a translation key** (`scoreInfo.measured`, `.version`, `.footer`, `.methodLink` are keys): the ID reader in `apps/e2e/src/appTestIds.ts` skips such literals unless the line says `testID` |
| Me | | `tabs.me.howScoreWorks` (the new row) |

Maestro: open area detail by `home.area.<pillarId>` or `openLink: tothe100://area/<pillarId>`; assert `area.detail.pillar.<pillarId>` and one `area.detail.state.*`.

## 20. Build notes for Sulaman

1. **Routes:** section 2.3. `HomeScreen`'s `open` pushes `/area/{pillar}`, `/how-score-works` and `/how-score-works?section=whatChanged` instead of the stub. Me gets the row.
2. **One source of truth:** read the stored `ScoreResult` (the same one Home shows); never call the engine with different inputs here. Points come from `PillarResult.components[].earned`/`max`; state from `measured` and the 4.1 table.
3. **Progress counts: done (Hirao, 1 Dec 2026).** Every `PillarResult` in the stored `ScoreResult` has `progress: { have, need, unit: 'days' | 'nights' | 'taps' | 'weeks' } | null`, and `@tothe100/core-scoring` exports `pillarProgress(pillarId, input, config?)` and `isBuilding(pillar)`. Built from the same input counts and `minimumData` config as the score, so `have >= need` exactly when the area is measured (property-tested). Read it from the stored result (note 2); don't recompute. State mapping for 4.1: `isBuilding(pillar)` is S4; not measured with `progress` null or `have = 0` is S3. `progress` is null for areas one answer measures (Smoke-free including quit mode, Body, Purpose, Health numbers, non-drinkers, a close-people answer, a VO2 max value, a WHO-5 answer). Unit tests at 0, need − 1 and need per area in `packages/core-scoring/src/progress.test.ts`; usage in the [core-scoring README](../../packages/core-scoring/README.md#building-progress).
4. **Content file** (with the scoring config, versioned like it): per area the evidence level, the why key, 1-3 sources (authors, year, journal, DOI); `scoreChanges.<version>` release lines; an optional method page URL per language, empty in v1 (K4: the public page is Coming soon; while it's empty, How your score works shows no link). When the page is built, it reads the same file.
5. **Not in this build:** a picker for the Mood practice (the gap shows without a link); the cut-down counter on Smoke-free; Progress links. Each is a follow-up, not a blocker.
6. **Data lists (section 7)** come from the local tables: `health_daily` (steps, sleep), `checkins` (food, drinks), `weekly_answers` (strength, social), practice days. Days and weeks use the check-in day (04:00) and the review week, as everywhere else.
7. **Units and formats:** `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.ListFormat` in the app language and region; durations "7 h 10 min" from the existing `home.sleepValue` pattern.
8. **Focus save** (section 13) writes the `focus` row through the same function as the focus picker, so focus-day counting (weekly review K6) and `dismissed_pillars` stay in one place.
9. **Text sizes:** `maxFontSizeMultiplier` as on Home; pill and list layouts switch at font scale 1.5.

## 21. Acceptance criteria

1. Every Home area row (11) opens its area detail; Back returns to Home at the same scroll position.
2. Me → "How your score works" opens the screen; every area row there opens its area detail.
3. Area detail shows, in order: name and level line, (Mood) Need help?, the next step card, What counts, Your data (when it has values), Points and sources.
4. Each of the states S1-S6 (and Smoke-free S2, Health numbers) shows exactly what sections 4.2, 10 and 11 say, for every area where it can happen.
5. No missing value is ever shown as 0, "no data", "missing" or with a warning; every gap has the "don't lower" line.
6. No red or amber, no level without its word, no BMI, ratio, VO2 max value, imported cardio-fitness grade, mood average, WHO-5 result, drink limit or health-number interpretation anywhere on these screens.
7. Area points shown equal `PillarResult.earned` rounded; part lines add up to the area line exactly.
8. At most one primary button on each screen; How your score works has none.
9. At 200% text on 390 x 844 and 360 x 800 (EN, AZ, JA): the next step card and its button are on area detail's first screen (Mood: Need help? and the card title); nothing truncates on either screen.
10. Screen reader reads both screens in the section 16 order, with the labels given; every control is labelled.
11. With score consent off, area detail shows no level, points, data or part statuses, and no next step (F6, confirmed); Home hides the Today Sleep and Steps rows; How your score works still explains the method.
12. Every string is a key with English copy; Dr. Fatima has signed off every HW string before release.
13. Offline, both screens work; only web links show "Needs internet".
14. In v1, How your score works has no "Full method and sources" link (K4).

## 22. Test cases (for Malik)

1. Each `home.area.<pillarId>`: area detail opens with `area.detail.pillar.<pillarId>`; Back returns to Home at the same scroll.
2. `home.today.sleepRow` with sleep data opens Sleep; `home.today.stepsRow` opens Activity.
3. Me → How your score works → `scoreInfo.area.purpose` → Purpose → "How your score works" link pops back (no second copy on the stack).
4. Deep link `tothe100://area/sleep` from a cold start: Sleep opens; Back goes to Home. `tothe100://area/nonsense`: How your score works. During onboarding: onboarding.
5. Purpose never answered: "Not added yet", next step "Answer 2 short questions…" with "Add now"; no "Your data"; Points shows only the weight line and the not-counted line; no 0 anywhere.
6. Purpose → Add now → answer both → returns to Purpose area detail, level pill shown, points "x of 3".
7. Activity with steps on 2 of the last 7 days: "Building · 2 of 4 days"; next step "2 of 4 days so far. Activity joins your score at 4."; no button; Home row still "—".
8. Food building with today's check-in done: "Nothing more to do today."; check-in not done: "Start check-in" opens the check-in at the top, with a Food card in it, and returns here.
8a. Food and Alcohol building, at 08:00 (RF-208): yesterday not answered, "Start check-in"; yesterday answered, no button and "The food question comes back at 12:00." / "The drinks question comes back at 12:00.". Leave the page open until 12:00: "Start check-in".
8b. Everything skipped in setup (RF-198): Smoke-free, Alcohol, Body, Purpose, Fitness, and Family and friends each show "Add now", and it opens a screen that asks exactly what the line says. Weight added but no height: "Add your height.", `/add/height`, then the area is measured. Fitness answered this week, before the review day: only "Your answer counts from your review day…", no button. From the review day on, with one answer: "1 of 2 weeks so far…", no button, "Your weekly review asks about this every week."
8c. Alcohol "No or rarely", drinks in a check-in 2 days ago, 3 answered days: only `pillar.alcohol.updatesItself`, no "of 4 days" anywhere on the page. Change to "Yes": the usual line and button. Blood pressure saved with "No", nothing else: only the saved line on the card. In both, "Saved, not measured right now" under the name, never "Not added yet".
9. Activity measured, sitting and TV never answered: state Partial; gap lines "Asked in your weekly review"; "Parts you haven't added don't lower this area."; Points "x of 8 points" (steps only) with the counted-parts line; weight line says 15.
   9a to 9d are for the change that brings recorded workouts; until then the row is hidden (4.1). In test 9, Points is then "x of 13 points" when active minutes raise the result, and stays "x of 8 points" when they are left out.
9a. Steps, sitting and TV measured, 30 active minutes that don't raise the result: "30 active minutes in the last 7 days" in the row; Points "x of 10 points" with no active minutes line, no counted-parts line and no gap helper; state Full. No "0 of 5", "Add" or "Check settings" on the page.
9b. The same with 160 minutes that raise it: the same row with 160; "x of 15 points" and "Active minutes: 5 of 5".
9c. No workouts, no access to workouts, or 6 full days read: name and help only, no number, never "0 active minutes"; state and points as 9a.
9d. The three lines of 9.1 are on the page in 9a, 9b and 9c, word for word the same. With the score off they aren't there.
10. Fitness, strength days measured: only the Strength days row, no cardio fitness and no functional test (4.1); state Full.
11. Part points: seed an area whose parts round awkwardly (3.4 + 3.4 + 3.4 = 10.2): area "10 of …", parts 4 + 3 + 3 (largest remainder), never 3 + 3 + 3.
12. Area with all points: "You have all {n} points from the parts measured now.", no primary button.
13. Measured area, no focus this week: "Make it my focus" saves, toast "This week's focus: …", card shows "This week's focus" and "0 of 5 days" with "See your focus"; Home focus card shows the new focus.
14. Measured area, another focus this week: the change sheet opens; "Keep current focus" changes nothing; "Change focus" saves; days counted for the old focus stay in its history; the new focus shows its normal target from today ("0 of 5 days"), not one cut to the days left (K2).
14a. Smoke-free, home answer "someone", another focus this week: "Make it my focus" on "Talk with the people you live with about smoking outside" → "Change focus": Home reads "0 of 1 day · starts today"; yesterday can't be marked; "Done today" → Home "1 of 1 day · done for this week"; area detail shows the plain count "1 of 1 day" with "See your focus" (5.3 rule 1). Change to another focus afterwards: the done day stays in the old focus's history, and the one-off idea isn't offered again this week (weekly review 8.1).
15. Review day after "Save my week": the sheet says "starts tomorrow", the toast says "Next week's focus", and next week's focus row changes, not this week's. With next week's focus hidden: the same, without the sheet.
    15a. Same day, the page of next week's focus: "Your next step", "Next week's focus", the idea, "Starts tomorrow"; no button, count or link, also when the area has all its points or this week's focus is there too. Another area still offers its idea. At 03:59 the next morning it is the same; from 04:00 the normal focus card (RF-262).
16. Mood: Need help? is the first control after the header in every state (including score off and error); no mood average or faces list anywhere; AZ: no Wellbeing questions row.
17. Body with "Hide weight numbers": no weight or waist number, "Added {date}" only, Points replaced by the hidden line; level pill still shown.
18. Body with BMI under 18.5 (age 40): next step "Nothing to change here right now.", no idea, no button. Same for BMI 21 at age 67. BMI 21 at age 50, and BMI 21 with no birth year: an idea shows (F3).
19. Health numbers, blood pressure only, answer "Not sure": row shows value, "Measured …", target line "Not sure", "Ask your doctor what your target is."; the area isn't measured, so the next step card says only "Your reading is saved. It doesn't count in your score right now.", with no button, and the row doesn't repeat it; no colour, range or "high/low" (string scan).
    19a. Blood pressure "No", cholesterol "Yes", no blood sugar: next step "Add your blood sugar from a recent test…"; the blood pressure row has "It doesn't count in your score right now." Add blood sugar with "Yes": no next step card, never "You have all 6 points" or "all 7 points".
20. Change the target answer from the row: sheet with three answers; choose "Yes"; points rise; the row says "Yes".
21. Blood pressure reading 13 months old: "Last added {month year}. You can add a new one."; not counted.
22. Current smoker: pill "Quit plan", "Start a quit plan" primary, no points lines, "Points start the day after your quit date…". Vape only, no plan: level pill and "A quit plan works for vaping too…". Quit mode day 12: "Day 12 of your quit plan." and "Open your quit plan". Smoker on day 12 with 3 slip days in the last 7: no points lines, `area.detail.pointsFromQuit` reads "Points are paused for now…", and How your score works shows the 3-of-7 sentence (14.3).
22a. **Quit day 1 (decision 54):** start a quit plan with "Today": back on area detail, pill "Quit plan · day 1", next step "Day 1 of your quit plan. Your Smoke-free points start on day 2, from 04:00." with "Open your quit plan"; no points lines; `area.detail.pointsFromQuit` reads "Points start on day 2 of your quit plan, from 04:00."; Home row "Quit plan · day 1". `{time}` check: with `checkIn.dayStartsAt` set to 05:00 both lines say "from 05:00"; with a 12-hour EN locale "from 4:00 AM"; open at 02:00 on the quit day and the lines are the same (no "tomorrow" anywhere). Vaper: "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00." with "3 of 13 points" shown. Move the clock past 04:00 the next day: pill "Quit plan · day 2", "Day 2 of your quit plan.", all points lines shown. A plan with "Tomorrow": the first day shows the quit-date-ahead row, the next day the day-1 row. "I slipped" on day 1: day 2 still shows the points.
22b. **Vaper rows (decision 59; round 22).** Vape only, quit date tomorrow: pill "Quit plan", "Your quit date is {date}.", "3 of 13 points" shown, `area.detail.pointsFromQuit` reads "Your Smoke-free points stay as they are until your quit date…"; status "Vapes only, no tobacco". Day 1: pill "Quit plan · day 1", next step "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00.", "3 of 13 points", `area.detail.pointsFromQuit` reads "Your Smoke-free points go up on day 2 of your quit plan, from 04:00." (same `{time}` checks as 22a). Day 2 at 04:00: "6 of 13 points", all lines. Day 12 with 3 slip days in the last 7: "3 of 13 points" (never 0, no hidden lines), `area.detail.pointsFromQuit` reads "Your Smoke-free points are back where they started for now…". Vape and heated tobacco, same dates: smoker rows and lines (no points lines up to day 1, `pointsPaused`).
22c. **No "smoke-free days" for a vaper.** For a vape-only user in every quit-mode state above, area detail contains no text matching "smoke-free day" (EN), and the AZ and JA equivalents of G54 (Seima gives the exact patterns); "vape-free days" appears only in `pointsPausedVape`. "Smoke-free" as the area name and "Your Smoke-free points" are allowed.
22d. **First anniversary (decision 61).** Smoker and vaper with quit date 2 Dec 2026: from 04:00 on 2 Dec 2027 area detail shows the "Quit, any time" row ("Quit 1 year ago", level pill, `risesEachYear`, 9 of 13), no "Open your quit plan", no quit-mode line; no toast or message on any screen. Again with slips on 3 of the 7 check-in days before 2 Dec 2027: smoker "Quit plan ›" with "Start a quit plan" and no points lines; vaper level pill with "A quit plan works for vaping too…" and 3 of 13; no message ([quit plan 13, test 20a](quit-plan.md#13-acceptance-criteria-and-test-cases-malik)).
23. Non-drinker: "You told us you don't drink"; no data list; no alcohol-free count.
24. Score consent off: Home shows no Today Sleep or Steps row (`home.today.sleepRow`, `home.today.stepsRow` not visible). Me → How your score works → `scoreInfo.area.sleep` opens Sleep with no level, "Your score is off" card with "Turn it on" link, no data, Points shows the weight line only; Turn it on → the health-data consent screen (onboarding screen 3's consent, with Back) → agree → back to Sleep in its normal state; AI reading still Off in Me. Again with "Continue without agreeing": back to the same "Your score is off" card (decision 55).
25. How your score works: four groups with 39 · 34 · 17 · 10, eleven area rows with "Up to … points · Research: …", Fitness shows "Functional test (2 points): coming soon"; Smoke-free shows "For people who smoke, this area counts 0 points until the day after their quit date… If smoking is reported on 3 or more of the last 7 days, it counts 0 again until that changes." (K5 condition; unit test by `scoreInfo.screen.smokeFreeQuit`, Maestro by text inside `scoreInfo.area.smokeFree`; check in EN, AZ and JA, and at 200% the three sentences wrap with nothing cut); the middle research word is "Research: Moderate", never "Good" (F1); "What it isn't" reads "…doesn't diagnose anything or predict how long you'll live…" (F2); level lines; footer "A habits score, not a medical test."
26. Fewer than 6 areas: How your score works line "5 of 11 areas measured. Add 1 more to see your score."
27. Scoring config update within 7 days: Home "See what changed" opens How your score works scrolled to What changed this week with the release lines. Older than 7 days: section hidden, screen opens at the top.
28. Airplane mode: both screens work; source links on Why this matters show "Needs internet" and don't open anything. How your score works has no "Full method and sources" link at all in v1 (K4; `scoreInfo.screen.methodLink` not visible, online or offline).
29. 200% text, AZ and JA, 360 x 800 and 390 x 844: Fitness and strength, Health numbers and Mood area details: name wraps, next step button on the first screen (Mood: card title), no truncation; How your score works group headings wrap.
30. VoiceOver and TalkBack: order and labels as in section 16; part rows read as one element; focus returns to the next step card after an Add flow.
31. String scan over `pillar.*` and `scoreInfo.*` in all three languages: no "missing", "no data", "high", "low", "normal", "abnormal", "predict", "risk", disease names, "goal", "please", "!"; in alcohol strings no "safe", "within limits", "moderate drinking" (F5); "Moderate" only right after "Research:" (F1); AZ no "norma", JA no 目標 in health-number strings.
32. Automated colour check: no red or amber on either screen.

## 23. Open questions

| # | Question | For |
|---|---|---|
| K1 | **Resolved (founder, 30 Nov 2026).** Show the area's weight ("worth up to 15 of the 100 points") and the user's points in the area ("11 of 15"); not the contribution to today's total, which stays in Why my score moved. Section 8 | — |
| K2 | **Resolved (founder, 30 Nov 2026).** Mid-week "Make it my focus" opens the confirm sheet; the new focus counts from today with its normal target; old days stay counted. Section 13 | — |
| K3 | **Resolved (founder, 30 Nov 2026).** The Me row is renamed "How your score works" and opens the in-app screen. [Other screens](other-screens.md#me-tab), section 2.1 | — |
| K4 | **Resolved (founder, 30 Nov 2026).** The public method page moves to Coming soon; the "Full method and sources" link is hidden in v1. Sections 14.1, 20.4 | — |
| K5 | **Resolved (founder, 30 Nov 2026; co-signed by Dr. Fatima, 1 Dec 2026).** Current smokers see no points in Smoke-free, only "Points start from your quit date…". The score still counts 0 there, and How your score works says so (the co-sign condition, section 14.3). Section 11 | — |
| K6 | **Resolved (founder, 30 Nov 2026).** The quit-mode row on Home opens Smoke-free area detail, with "Open your quit plan". Section 2.1 | — |
| F1 | **Resolved (Dr. Fatima, 1 Dec 2026).** "Good" becomes "Moderate" (`scoreInfo.evidence.moderate`), always after "Research:". Mapping as drafted. Sections 12, 14.2 | — |
| F2 | **Resolved (Dr. Fatima, 1 Dec 2026).** "It's a habits score, not a medical test. It doesn't diagnose anything or predict how long you'll live. Talk to your doctor if you have questions about your health." Section 14.1 | — |
| F3 | **Resolved (Dr. Fatima, 1 Dec 2026).** No Body idea under BMI 18.5, or under 22 from age 65 (unknown age: under-65 rule). Never BMI, waist-to-height, VO2 max or an imported cardio-fitness grade. Sections 5.3, 9.4, 9.8 | — |
| F4 | **Mood:** no mood history on area detail (only counts and practice days); and the Mood source is a depression study (Cuijpers 2014). Is that citation acceptable on the sources list, or should Mood cite a wellbeing study instead? | Dr. Fatima, before release |
| F5 | **Resolved (Dr. Fatima, 1 Dec 2026).** Agreed. Never "safe", "within limits" or "moderate drinking"; the weekly number is "the score's weekly line". Section 9.7 | — |
| F6 | **Resolved (Dr. Fatima, 1 Dec 2026).** Agreed: no personal data on area detail with consent off. Home's Today Sleep and Steps rows are hidden too ([score display rules H1](score-display-rules.md#priority-table)). Sections 2.1, 22 test 24 | — |
| F7 | **Resolved (Dr. Fatima, 12 Dec 2026; [F7 ruling 11.4](../compliance/health-numbers-ruling-2026-12-05.md#11-sign-off-design-h-strings-call-button-area-detail-lines-12-dec-2026)).** Signed as written: `pillar.healthNumbers.askDoctor` "Ask your doctor what your target is." and `pillar.healthNumbers.gapExpired` "Last added {monthYear}. Add a reading from the last 12 months." Seima may translate | — |
| F8 | **Resolved (Dr. Fatima, 1 Dec 2026).** Home lines "Your answer: someone smokes inside your home" / "Your answer: no one smokes inside your home"; focus idea "Talk with the people you live with about smoking outside" (tap, target 1 day, so it works with focus-day counting). Section 11 | — |
| F9 | **The 11 why lines** in section 12 | Dr. Fatima, before release |
| F10 | **Resolved (Dr. Fatima, 1 Dec 2026; day-1 lines re-signed 2 Dec 2026).** `quitDayOne` and `pointsStartTomorrow` now name day 2 and `{time}` instead of "tomorrow"; `scoreInfo.smokeFreeQuit` gains the 3-of-7 sentence, the condition for `pointsPaused`; placed as its last sentence with test ID `scoreInfo.screen.smokeFreeQuit` (round 22). Sections 11, 14.3 | Dr. Fatima (AZ/JA check of the third sentence) |
| S1 | **Answered (Halimat, 1 Dec 2026).** Research meaning keys are `scoreInfo.evidenceMeaning.<level>`, as built. Sections 12, 14.2 | — |
| S2 | **Answered (Halimat, 1 Dec 2026).** The visible "Not added yet" is `pillar.detail.notAddedYet`, as built. Sections 4.2, 6.2, 18.1 | — |
| S3 | **Answered (Halimat, 1 Dec 2026).** The method date is a new `releasedOn` field in the scoring config (Hirao). Until it exists the version line has no date, as built. Section 14.1 row 12 | Hirao (`releasedOn`), then Sulaman and Seima |
