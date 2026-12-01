# Quit plan: set a quit date, the plan screen, change and stop

| | |
|---|---|
| Status | **1.0 for build**, 2 Dec 2026 (Halimat). Founder-approved round: the quit-plan screen. Covers decision 54 (quit day 1) and decision 59 (the quit plan covers vapers too, same date flow) |
| Goal | Let a person who smokes or vapes pick a quit date in under 20 seconds, see where they are in the plan (before the date, day 1, day N), and change or stop the plan without guilt |
| Entry points | Smoke-free area detail ("Start a quit plan", "Open your quit plan"); weekly review quit offer ("See the quit plan"); deep link (section 2) |
| Related | [PRD F9](../product/prd.md), [area detail 11](pillar-detail.md#11-smoke-free), [Home 6](home-and-pillars.md#6-your-areas-the-pillar-row-slot-f), [daily check-in card E](daily-check-in.md#card-e-smoke-free-quit-mode-from-the-quit-date), [weekly review 5.5](weekly-review.md#55-cigarettes-smokers-not-in-quit-mode), [scoring spec 6.3](../scoring/scoring-spec.md#63-smoke-free-13), [architecture 6.1 (decision 54 wiring)](../architecture/architecture.md), [glossary G53-G55](../process/glossary.md#9-quit-plan-and-smoking), [compliance 2.2 rule 6](../compliance/compliance.md), [F15 checklist 9.1 (F10 approved lines)](../compliance/f15-consent-checklist.md#91-f10-smoke-free-lines-after-decision-54-approved) |
| Data | The quit plan record (`quitDate` as a check-in day `YYYY-MM-DD`, plan status `active` or `finished`), the onboarding tobacco answer (products, so smoker or vaper wording), check-in Smoke-free answers, the stored `ScoreResult` |
| Sign-off needed | Dr. Fatima (every **HW** string, section 12; questions Q3, Q5, Q6), Seima (all strings, AZ and JA; new glossary terms for "vape-free"), Kataoka (Q2, Q4), Hirao (storage, the vaper baseline and the "finished" status, section 11), Malik (sections 10 and 13) |
| Vapers | Written within **Dr. Fatima's vape quit-plan ruling, 2 Dec 2026** (`docs/compliance/vape-quit-plan-ruling-2026-12-02.md`, sections 2 and 4): vapers keep 3 points up to and including the quit date (level `quitPlan`), 6 from the next check-in day, then 9, 11 and 13 at 1, 5 and 15 years; 3 or more slip days in 7 send a vaper back to 3, never to 0. Copy limits in section 7 |

**What this spec replaces.** The "Quit mode" section in [other screens](other-screens.md#quit-mode) was a sketch with three setup steps (date, triggers, pack price) and a plan screen with money saved, a recovery timeline, craving help and a buddy prompt. **This build is the date flow only**: one setup screen, the plan screen with the day count, change and stop. Triggers, pack price and money saved, craving help, the recovery timeline and the buddy prompt move to "Later" (section 14). Rule: one thing at a time, and nothing here needs a health claim beyond what Dr. Fatima has already approved.

## 1. Rules this flow never breaks

1. **A slip is not a failure.** No word for failing, relapse or starting over. Slips are never counted on screen, never coloured and never mentioned in a notification. The day count never resets by itself.
2. **The quit date is day 1** (decision 54). Day number = check-in days since the quit date + 1. Check-in days start at 04:00 (`checkInDayFor`), as everywhere else.
3. **"Today" is the check-in day**, not the calendar date (`quitDateForToday(now)` in `apps/mobile/src/checkInAnswers.ts`). At 02:00 on Thursday 3 December, "Today" is Wednesday 2 December.
4. **No points promise that the score can take back.** Smokers see only the F10-approved points lines; vapers see only the lines in section 7 (from Dr. Fatima's allowed list, HW).
5. **Wording:** "quit plan" (G53), "smoke-free days" (G54) for smokers, "vape-free days" for vapers (never "smoke-free days" for a vaper), "I slipped" (G55). Never "addiction", "dependence", "withdrawal", "treatment", "therapy", "cure", "clean", "relapse", "failed", "stay strong", no praise words, no exclamation marks. For vapers also never "safer", "less harmful than smoking" or "harm reduction", no product, brand, flavour, nicotine strength or dose, nothing about where to buy, and never a suggestion to switch from smoking to vaping (ruling section 4).
6. **Private.** The quit plan is health information: stored under the health-data consent, deleted by "Delete my health information" (already listed: "Your tobacco answers and your quit plan"), never shared with buddies (smoking is never shareable, Family tab), never in a notification or on the lock screen, never in an analytics event name (compliance: no "quit_mode_opened").
7. **One primary button at most per screen.** The setup screen has one; the plan screen has none in this build (the craving help button takes that place later).

## 2. Entry points, routes and who can start a plan

### 2.1 Who can start

A plan can be started when **all** of these are true: health-data consent is on; the tobacco question is answered; the answer is a current smoker of any tobacco (`status = current`) **or** vapes only (`status = vapeOnly`); no plan is active. Never-users and people who already quit never see "Start a quit plan".

**Smoker or vaper wording** (`product` placeholder in the strings): `vape` when the tobacco status is `vapeOnly` (Vape is the only product); `smoke` for every current tobacco user, including someone who vapes **and** uses any tobacco (they score as a smoker, scoring spec 6.3, so the smoker wording is the true one). **Heated tobacco is tobacco** (JA 加熱式たばこ), so heated-tobacco users get the smoker flow; the vaper flow is for liquid vapes only (JA 電子たばこ).

### 2.2 Entry points

| From | Element (test ID) | Opens | After saving or Back |
|---|---|---|---|
| Smoke-free area detail, no plan (smoker or vaper) | "Start a quit plan" (`area.detail.nextStep.startQuit`, exists) | Set your quit date (section 3) | Closes to area detail, which shows the new state at once (pillar detail 2.2) |
| Smoke-free area detail, plan active | "Open your quit plan" (`area.detail.nextStep.openQuit`, exists in pillar detail 19) | The plan screen (section 5) | Back to area detail |
| Home, Smoke-free row | `home.area.smokeFree` | Smoke-free area detail, never the plan directly (K6, decided) | — |
| Weekly review, quit offer (smokers not in quit mode) | "See the quit plan" (`weeklyReview.q.quitOfferOpen`) | Set your quit date | Closes back to the review step with the answer kept (weekly review 5.5) |
| Onboarding, "Want to try a quit plan later?" | "Yes, later" | **Nothing opens.** The answer is stored (`wantsQuitPlan`), as today. The plan is one tap away from Smoke-free area detail | — |
| Plan screen | "Change quit date" | Set your quit date in change mode (section 6.1) | Back to the plan screen |

Not entry points in this build: notifications (the "Quit plan check-in" reminder in [notifications](notifications.md) opens the check-in and is set in Me later), the Family tab, Me.

### 2.3 Routes and deep links

| Route (expo-router, suggested file) | Deep link | Opens |
|---|---|---|
| `/quit-plan` (`app/quit-plan/index.tsx`) | `tothe100://quit-plan` | The plan screen when a plan is active; otherwise the setup screen if the person can start (2.1); otherwise Smoke-free area detail |
| `/quit-plan/date` (`app/quit-plan/date.tsx`), `?mode=change` | `tothe100://quit-plan/date` | Setup; `mode=change` only when a plan is active (else setup) |

- `hrefForAreaLink` in `apps/mobile/src/areaRoutes.ts`: `quitPlan` stops opening the not-built stub. "Start a quit plan" pushes `/quit-plan/date`; "Open your quit plan" pushes `/quit-plan`.
- Both are pushed screens without the tab bar, with Back (pillar detail 2.2). Onboarding not finished: onboarding first. App lock: unlock first. Opened with nothing under it: Back goes to Home.

## 3. Set your quit date (setup)

### 3.1 Layout

One scrolling column with a sticky footer.

| Slot | Content | Key |
|---|---|---|
| A. Top bar | Back | `common.back` |
| B. Title (heading, 22 pt) | Smoker: "When do you want to stop smoking?" · Vaper: "When do you want to stop vaping?" | `quitPlan.setup.title` (select on `product`) |
| C. Helper (secondary) | "Pick a day that feels right. You can change it later." | `quitPlan.setup.helper` |
| D. Answers (one radio group, full-width answer buttons, 56 pt or more) | 1. "Today" with the date under it ("Wednesday 2 December") · 2. "Tomorrow" with its date · 3. "Another day" with "Up to 2 weeks from today" under it | `quitPlan.setup.today`, `.tomorrow`, `.anotherDay`, `.anotherDayHelper`; dates from `Intl.DateTimeFormat` (weekday, day, long month) |
| E. Date list (only after "Another day") | Appears in place under "Another day", no animation: one answer button per day from today + 2 to today + 14 (13 rows), each the full date. Choosing one ticks it; "Another day" stays ticked as the group | Dates only, no key |
| F. Points line (secondary) | Smoker: "Points start the day after your quit date and rise over the years after." · Vaper: "Your Smoke-free points stay as they are until your quit date. From the next day, they go up." | Smoker `pillar.smokeFree.pointsFromQuit` (**E**, approved, F10) · vaper `pillar.smokeFree.pointsFromQuitVape` (**N**, Dr. Fatima's allowed line, ruling 4; HW to confirm in place) |
| G. Footer (sticky) | Primary "Set my quit date" | `quitPlan.setup.confirm` |

- **Nothing is chosen when the screen opens.** "Today" is not pre-selected: the app doesn't push anyone to quit today.
- **The button is never disabled** (same rule as the check-in's Done). Tapped with nothing chosen, or with "Another day" but no date: the line "Choose a day first." (`quitPlan.setup.chooseFirst`) shows above the button, is announced, and gets focus.
- **No calendar control, no wheel, no slider.** A list of 13 large buttons is easier at 200% text and with a screen reader than a month grid or a spinning wheel.
- **Why 14 days:** a short gap keeps the decision fresh (unchanged from the earlier sketch). The 14 is config `quitPlan.maxDaysAhead`, not a constant in the screen.

### 3.2 Which dates the answers mean

`today = quitDateForToday(now)` (the check-in day). "Tomorrow" = `today + 1`. The list = `today + 2` … `today + 14`. Every option shows its date, so the 04:00 rule never surprises anyone:

| Opened at | "Today" shows | "Tomorrow" shows |
|---|---|---|
| 10:00 Thu 3 Dec | Thursday 3 December | Friday 4 December |
| 02:00 Thu 3 Dec (before 04:00) | Wednesday 2 December | Thursday 3 December |

- **Saving across 04:00:** the screen stores the date the chosen option showed. If that date is now before `quitDateForToday(now)` (for example "Today" chosen at 03:58 and saved at 04:01), it stores `quitDateForToday(now)` instead. A quit date is never in the past.
- The dates on screen don't change while the screen is open (nothing moves under the user's eyes); they are worked out again when it is opened again.

### 3.3 Saving

- **Set my quit date:** stores the plan (`quitDate`, status `active`) on the phone, recalculates the score (scoring spec 8), shows the toast "Your quit plan is set." (`quitPlan.setup.savedToast`, announced, at least 4 seconds) and closes to the screen it came from (2.2). Focus goes to the next step card on area detail.
- **Back without saving:** nothing stored, no message, no second ask.
- **Save fails** (local storage error): "Couldn't save your quit date. Try again." (`quitPlan.setup.saveError`) above the button with "Try again" (`common.tryAgain`); the choice stays.
- **Offline:** works (all local; syncs later).
- **Two phones:** the later save wins (platform-sync rules).

## 4. The three phases: what each screen shows

The phase comes from the quit plan record and the check-in day, **never from the points** (pillar detail 11, Hirao's engine note). `day = checkInDaysBetween(quitDate, today) + 1`.

| Phase | When | Home row (Smoke-free) | Area detail next step | Check-in card E | Plan screen hero |
|---|---|---|---|---|---|
| **Ahead** | `today < quitDate` | Outline pill "Quit plan ›" (as a smoker with no plan; the date is one tap away) | "Your quit date is {date}." + primary "Open your quit plan" | Not shown | "Starts {date}" |
| **Day 1** | `today = quitDate` | "Quit plan · day 1 ›" | Smoker: "Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}." (`pillar.smokeFree.quitDayOne`, **C**, Dr. Fatima 2 Dec 2026: "tomorrow" is wrong between 00:00 and 03:59) · Vaper: "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}." (`pillar.smokeFree.quitDayOneVape`, HW signed) · both + "Open your quit plan". `{time}` = the check-in day start (04:00, same config as `checkInDayFor`), formatted with `Intl` hour and minute | From 12:00 as "Smoke-free today?" (vaper "Vape-free today?"); in the morning window no "yesterday" card (daily check-in 4.3) | "Day 1" |
| **Day N** (2 and on) | `today > quitDate` | "Quit plan · day {day} ›" | "Day {day} of your quit plan." + "Open your quit plan" | Every day, today or yesterday wording (daily check-in 4.3) | "Day {day}" |

### 4.1 Points on area detail (slot G), by phase

| | Smoker (score: 0 up to the quit date) | Vaper (score: 3 up to the quit date, ruling 2.1) |
|---|---|---|
| Ahead | No points lines (K5). Weight line, then `pointsFromQuit` (approved) | Points lines shown ("3 of 13 points"; it isn't a 0, so K5's reason doesn't apply), then `pointsFromQuitVape` (HW) |
| Day 1 | No points lines. `pointsStartTomorrow` (approved) | Points lines shown, then `pointsUpTomorrowVape` "Your Smoke-free points go up on day 2 of your quit plan, from {time}." (HW signed) |
| Day N | All points lines (quit under 1 year: 6; then 9, 11, 13 at 1, 5, 15 years) | Same as smokers (ruling 2.2) |
| Day N, 3 or more slip days in the last 7 (scoring 6.3; level `quitPlan`) | No points lines (K5 applies again). `pillar.smokeFree.pointsPaused` **HW** in place of `pointsFromQuit` | Points lines shown (back to 3, never 0, ruling 2.3), then `pillar.smokeFree.pointsPausedVape` **HW** |

All these lines carry the test ID `area.detail.pointsFromQuit`, whichever text shows.

- **Back to the starting points after slips** changes nothing else: the pill stays "Quit plan · day {day}", the next step stays "Day {day} of your quit plan.", the plan screen is unchanged. There is no banner, no message and no notification. The day count carries on.
- The header pill on area detail is the same as Home's pill in every phase, for smokers and vapers.
- `area.detail.state.*` still follows `level` (pillar detail 4.1): anyone ahead, on day 1 or back to the starting points after slips is `.state.quitPlan` (smokers and vapers alike, ruling 2.1); day N otherwise is `.state.partial` or `.state.full`. Flows assert the phase with the plan screen's markers (section 10) or the text of the pill. Sulaman: for vapers with `level = quitPlan`, `PointsSection` shows the points lines (they aren't 0) plus the vaper line; only smokers get K5's hidden lines.

## 5. The plan screen ("Your quit plan")

### 5.1 Layout

Pushed screen, one scrolling column, **no primary button** in this build.

| Slot | Content | Key | Shown |
|---|---|---|---|
| A. Top bar | Back | `common.back` | Always |
| B. Title (heading) | "Your quit plan" | `quitPlan.title` | Always |
| C. Day block | Hero line (28 pt bold, wraps): Ahead "Starts {date}" · Day 1 and on "Day {day}". Under it, secondary: "Quit date: {date}" | `quitPlan.startsOn`, `quitPlan.dayHero`, `quitPlan.quitDateLine` | Always |
| D. Smoke-free days | "{count} smoke-free days so far" (vaper "vape-free days"), helper "Counted from your daily check-in." | `quitPlan.freeDays`, `quitPlan.freeDaysHelper` | Day 2 and on, **only when the count is 1 or more**. A count of 0 hides the block (missing is not bad) |
| E. How your plan works | Heading, then two or three short lines (5.2) | `quitPlan.howTitle`, `quitPlan.how.*` | Always |
| F. Support | One line (secondary) | `quitPlan.support` **HW** | Always |
| G. Actions | Secondary button "Change quit date"; then a text button "Stop the quit plan" (48 pt) at the very end | `quitPlan.changeDate`, `quitPlan.stopLink` | Always |

- **Smoke-free days** counts check-in answers "Yes" on card E from the quit date on. It never shows slips, never shows "of {n}" (an unanswered day is neither), never a streak, never a percentage. It doesn't reset when a slip happens.
- No money saved, no recovery timeline, no craving help, no buddy prompt in this build (section 14).
- No colour by phase. The hero is plain text, not a ring or a counter animation.

### 5.2 "How your plan works" lines

| Line | Smoker | Vaper | Phase |
|---|---|---|---|
| Check-in | "From your quit date, your daily check-in asks "Smoke-free today?"" | "…asks "Vape-free today?"" | Ahead, Day 1 |
| Slips | "If you slip, tap "I slipped". Your plan carries on, and every smoke-free day still counts." (**HW**) | "…every vape-free day still counts." | Always |
| Points | Ahead: `pillar.smokeFree.pointsFromQuit` (approved) · Day 1: `pillar.smokeFree.pointsStartTomorrow` (approved) · Day N: no line | Ahead: `pointsFromQuitVape` · Day 1: `pointsUpTomorrowVape` · Day N: no line | As listed |
| Day N | "Your check-in asks every day. Answering takes a few seconds." | Same | Day N (replaces the check-in line) |

The slips line is the only place the plan talks about slips, and it says what happens, not what it means. It never mentions the 3-of-7 scoring rule (that stays in the scoring spec; the paused lines on area detail are the only trace of it, 4.1). "I slipped" is one tap and never asks which product (ruling 2.3).

## 6. Change the quit date, stop the plan

### 6.1 Change quit date

The setup screen in change mode (`/quit-plan/date?mode=change`):

- Title "Change your quit date" (`quitPlan.change.title`); under it "Your quit date now: {date}" (`quitPlan.change.current`).
- Same answers and list as 3.1 (from today's check-in day; never a past date). If the current quit date is among the options, it is shown ticked.
- **Day 2 and on, a note above the button (secondary):** "Your day count starts again from the new date. The smoke-free days you've had stay in your check-ins." (`quitPlan.change.restartNote`, vaper select). When the day-N points are showing, add: smoker "Smoke-free points start again the day after your new quit date." · vaper "Your Smoke-free points go back to where they started until the day after your new quit date." (`quitPlan.change.pointsRestart`, select on `product`, **HW**). This is honest: a new quit date sets the quit-year count back (scoring 6.3), so a smoker on day 40 goes back to 0 and a vaper to 3 until the day after the new date.
- Primary "Save new date" (`quitPlan.change.confirm`). Saving the same date closes with no toast. A new date: toast "Quit date changed." (`quitPlan.change.savedToast`), back to the plan screen, which shows the new phase at once.
- Ahead or on day 1: no note (nothing has started counting yet).

### 6.2 Stop the quit plan

"Stop the quit plan" opens a bottom sheet (`quit.stop`). Close ✕ and swipe down = keep the plan. Two versions:

**Ahead and Day 1:**
- Title "Stop your quit plan?" (`quitPlan.stop.title`)
- Body: smoker "Your quit date is removed and the daily Smoke-free question stops. You can start a new plan any time." · vaper "…the daily Vape-free question stops…" (`quitPlan.stop.body`)
- Primary "Stop the plan" (`quitPlan.stop.confirm`); secondary "Keep my plan" (`quitPlan.stop.keep`).
- Stop: the plan is removed; Smoke-free goes back to the tobacco answer (smoker: "Quit plan ›" with "Start a quit plan"; vaper: their level). Toast "Quit plan stopped." (`quitPlan.stop.toast`). Back to area detail (the plan screen is gone).
- Check-in answers already given stay in the history. Nothing else is deleted.

**Day 2 and on (smokers and vapers):**
- Title "Stop your quit plan?"; then the question: smoker "Are you smoke-free now?" · vaper "Are you vape-free and smoke-free now?" (`quitPlan.stop.question`, select on `product`; vaper wording changed by Dr. Fatima, 2 Dec 2026: "Yes" keeps them counted as quit for up to a year with no slip rule, and a vaper's quit means no tobacco or nicotine, ruling 2.3).
- Two answer buttons, each with a helper line under it (no primary, it's a question):
  - "Yes, keep my quit date" (`quitPlan.stop.yes`) · "The daily question stops. Your quit date stays {date}." (`quitPlan.stop.yesHelper`) → plan status `finished`: the quit date stays as the day they quit, the check-in card stops, slips are no longer asked. Smoke-free shows the "quit" rows of area detail 11 ("Quit less than a year ago", level pill, `risesEachYear`). Toast "Your quit date is kept." (`quitPlan.stop.keptToast`).
  - "No, not right now" (`quitPlan.stop.no`) · "Your quit date is removed. You can start a new plan any time." (`quitPlan.stop.noHelper`) → same as Stop above (smoker back to 0, vaper back to 3).
  - A vaper who now smokes tobacco changes the tobacco answer in Me (ruling 2.3); this sheet never asks which product.
- Secondary "Keep my plan" under them.
- Neither answer is judged: no "unfortunately", no "that's okay" here (they haven't slipped by stopping), no change of tone between the two.

**After the first anniversary** (recommendation, Q2): the plan finishes by itself, exactly as "Yes, keep my quit date", the morning after day 365, with no message. Scoring already treats quit mode as over after `quitModeYears` (1).

## 7. Smokers and vapers: one flow, different words

Decision 59: same date flow for both. Dr. Fatima's vape quit-plan ruling (2 Dec 2026) sets the vaper points and the copy limits; every vaper line below stays inside her section 4.

| | Smoker (any tobacco, including heated tobacco, and tobacco plus vape) | Vaper (vape is the only product) |
|---|---|---|
| Setup title | When do you want to stop smoking? | When do you want to stop vaping? |
| Check-in question (card E) | Smoke-free today? / Smoke-free yesterday? (G54, exist) | Vape-free today? / Vape-free yesterday? (**N**; Q6) |
| Slip answer | I slipped (G55), one tap, no product question | Same |
| Slip reply | That's okay. Every smoke-free day still counts. (exists) | That's okay. Every vape-free day still counts. (**N**) |
| Days line | smoke-free days so far | vape-free days so far (never "smoke-free days") |
| Weekly review "went well" | "6 smoke-free days this week" (exists) | "6 vape-free days this week" (**N**) |
| Area name | Smoke-free (G11) for both | Smoke-free (G11) |
| Points up to the quit date | 0, points lines hidden (K5); F10 lines | 3, points lines shown; vaper lines (`pointsFromQuitVape`, `pointsUpTomorrowVape`) |
| Points after | 6 from the next check-in day; 9, 11, 13 at 1, 5, 15 years | Same (ruling 2.2) |
| 3 or more slip days in 7 | Back to 0 (current smoker), `pointsPaused` | Back to 3 (vape only), never 0, `pointsPausedVape` (ruling 2.3) |
| Support line | `quitPlan.support` (one line for both, Dr. Fatima's allowed wording) | Same |

**Engine (Hirao, ruling 3):** `tobaccoInputForQuitPlan` takes the baseline status (`current` or `vapeOnly`); `tobaccoFor` in `apps/mobile/src/checkInScore.ts` stops leaving vapers out ("a vaper's level is left as it is" goes). Until that lands, a vaper's area shows 3 before and after the date, so the vaper "go up" lines must ship **with** the engine change, not before.

**Never for vapers (ruling 4):** "safer", "less harmful than smoking", "harm reduction", recovery timelines, disease names, "adds years", "addiction", "withdrawal", "dependence", "relapse", product or nicotine-strength or dose advice, switching from smoking to vaping, brands, flavours, where to buy. **JA:** 電子たばこ and 加熱式たばこ stay separate in every string; the vaper flow is 電子たばこ only, and no line may assume nicotine vapes can be bought. **AZ:** "Veyp" as in onboarding; "Bir az çəkdim" covers vaping.

## 8. Large text (150% and up, checked at 200%)

- **Setup, first screen at 200%** (390 x 844 and 360 x 800, EN, AZ, JA): title, helper and at least "Today" and "Tomorrow" with their dates. The footer button stays sticky and full width; its label wraps to 2 lines, never shrinks. The column scrolls above it; the "Choose a day first." line sits inside the scroll, directly above the footer, and is scrolled into view when shown.
- Answer buttons: the label and the date each wrap on their own line; minimum 56 pt, grows with the text. Date rows: one date per row, wraps.
- **Plan screen, first screen at 200%:** title, the hero and the quit date line. The hero is capped at `maxFontSizeMultiplier` 1.5 (42 pt) so "Day 120" or AZ "120-ci gün" never breaks inside a word; everything else follows the system size.
- Stop sheet: becomes a full-height sheet that scrolls at 150% and up; the answer buttons and "Keep my plan" stack, each full width.
- Nothing truncates, no ellipsis anywhere.

## 9. Screen reader

- **Setup:** Back · title (heading) · helper · the radio group "Choose your quit date": "Today, Wednesday 2 December, 1 of 3", "Tomorrow, Thursday 3 December, 2 of 3", "Another day, up to 2 weeks from today, 3 of 3", each "selected" or not. Choosing "Another day" announces "13 dates below" (`quitPlan.setup.datesA11y`, plural) and focus stays on it; each date row reads the full date and its position. Points line. Button. The "Choose a day first." line is announced and gets focus.
- **Plan screen:** Back · "Your quit plan" (heading) · day block as **one element**: "Day 12 of your quit plan. Quit date: Wednesday 2 December." (`pillar.smokeFree.quitDay` + `quitPlan.quitDateLine`); ahead: "Starts Thursday 3 December." · days line with its helper as one element · "How your plan works" (heading) and each line · support line · "Change quit date, button" · "Stop the quit plan, button".
- **Stop sheet:** focus on the title when it opens; each answer button reads its label then its helper ("Yes, keep my quit date. The daily question stops. Your quit date stays 2 December. Button.").
- Toasts are announced. Focus after saving: the next step card on area detail, or the day block on the plan screen.
- Reduced motion: no animation anywhere (the date list and the sheet appear without sliding).
- Body 17-18 pt, secondary 15 pt or more; targets 48 x 48 pt with 8 pt between; contrast 4.5:1 text, 3:1 borders. The ticked answer has a tick icon and a heavier border, never colour alone.

## 10. Test IDs

New first segment **`quit`** (register it in [e2e 3](../qa/e2e.md#3-test-id-convention) and `apps/e2e/src/testIds.ts`; Malik and Sulaman). Translation keys start with `quitPlan.`, test IDs with `quit.`, so no test ID equals a key.

| Screen | Root | Elements |
|---|---|---|
| Setup | `quit.setup` | `quit.setup.back`, `quit.setup.title`, `quit.setup.option.today`, `quit.setup.option.tomorrow`, `quit.setup.option.anotherDay`, date rows `quit.setup.date.d2` … `quit.setup.date.d14` (days after today's check-in day), `quit.setup.pointsNote`, `quit.setup.chooseFirst`, `quit.setup.confirm`, `quit.setup.error`, `quit.setup.tryAgain` |
| Setup, change mode | | `quit.setup.mode.change` (empty marker view), `quit.setup.current`, `quit.setup.restartNote`, `quit.setup.pointsRestart` |
| Plan screen | `quit.screen` | `quit.screen.back`, phase markers `quit.screen.phase.ahead`, `.phase.dayOne`, `.phase.dayN` (empty marker views, one shown), `quit.screen.hero`, `quit.screen.quitDate`, `quit.screen.freeDays`, `quit.screen.how`, `quit.screen.support`, `quit.screen.changeDate`, `quit.screen.stop` |
| Stop sheet | `quit.stop` | `quit.stop.confirm`, `quit.stop.keep`, `quit.stop.close`, `quit.stop.answer.yes`, `quit.stop.answer.no` |
| Toast | | `quit.toast` (shared toast host) |
| Area detail (exist) | | `area.detail.nextStep.startQuit`, `area.detail.nextStep.openQuit`, `area.detail.pointsFromQuit` (also carries `pointsPaused`) |

Maestro: `openLink: tothe100://quit-plan`; assert `quit.screen` and one `quit.screen.phase.*`. Dates are asserted by ID (`quit.setup.date.d3`), not by text, so flows don't depend on the language or the calendar.

## 11. Build notes (Sulaman, Hirao)

1. **Storage (Hirao decides the place; suggestion: the local `user_settings` table from #120).** Fields: `quitDate` (`YYYY-MM-DD`, a check-in day), `quitPlanStatus` (`active` | `finished`). `CheckInSettings.quitDate` in `useCheckIn` reads `quitDate` only while the status is `active` (today's default `null` TODO goes away). Stored under the health-data consent; synced; exported; deleted by "Delete my health information" and "Delete my account".
2. **"Today":** `quitDateForToday(now)`. All day maths in check-in days (`checkInDayFor`, `addDays`), never the calendar date or a time zone offset.
3. **Vapers (Hirao, ruling 3):** `tobaccoInputForQuitPlan` gets the baseline (`current` | `vapeOnly`) and returns it up to the quit date and on 3-of-7 slips; the slip path must never send a vaper to `current`. `tobaccoFor` in `checkInScore.ts` then runs for vapers too. The vaper "go up" lines (`pointsFromQuitVape`, `quitDayOneVape`, `pointsUpTomorrowVape`) ship in the same release as this engine change.
4. **`finished` (stop with "Yes, keep my quit date", and the anniversary, Q2):** the scoring input treats the person as a former user whose quit date is `quitDate` (years from the quit date, as `tobaccoInputForQuitPlan` does from day 2) with **no slip rule** (no daily card, so no slips). Hirao: either a `finished` branch in `tobaccoFor` or an update of the stored tobacco answer; it must survive "Delete my health information" the same way as the tobacco answer. Needs Q3.
5. **Area detail** (`areaDetail.ts`, `smokeFreeStepFor`): pick the phase from the plan, not from `tobacco.status`, because anyone on day N is `formerSmoker` and would otherwise get `risesEachYear`. Order: plan active → phase rows (4); else the current rows. Remove the TODO at "Day 1 has a plan already" and add `openQuit`. `PointsSection` (4.1): smokers with `level = quitPlan` keep K5 (hidden lines) with `pointsFromQuit` / `pointsStartTomorrow` / `pointsPaused`; vapers with `level = quitPlan` show their points lines plus `pointsFromQuitVape` / `pointsUpTomorrowVape` / `pointsPausedVape`.
5a. **Home** (`AreasSection.tsx`): the pill comes from the plan when it is active (ahead: "Quit plan ›"; day 1 and on: `home.areas.quitPlanDay`), for smokers and vapers; screen reader `home.areas.quitPlanDayA11yLabel`.
6. **Check-in card E:** `product = vape` uses the vape question, yesterday question and reply keys (section 12).
7. **Weekly review:** a vaper in quit mode gets `weeklyReview.week.vapeFreeDays` in "What went well".
8. **Smoke-free days count:** check-in records with `smokeFree = yes` and `day >= quitDate`. Never computed from the score.

## 12. Strings (key → English, for Seima)

**N** new, **E** exists, **C** changed. Flags: **HW** Dr. Fatima checks the wording first; GL glossary; PZ placeholders, plurals or selects; LEN over +40% risk.
`{product}` is `vape` or `smoke` (2.1). `{date}` is a full date from `Intl.DateTimeFormat` (weekday, day, long month: "Wednesday 2 December"; AZ "2 dekabr, çərşənbə"; JA 「12月2日（水）」), passed formatted; AZ: no suffix on `{date}`. `{day}` in AZ uses the G53 `selectordinal` pattern.

### 12.1 Keys Sulaman named (area detail and Home)

| Key | English | | Flags |
|---|---|---|---|
| `pillar.smokeFree.openQuit` | Open your quit plan | N | GL G53 |
| `home.areas.quitPlanDay` | Quit plan · day {day} | N | GL G53, PZ (AZ selectordinal; JA 「禁煙プラン・{day}日目」) |
| `home.areas.quitPlanDayA11yLabel` | {area}. Quit plan, day {day} | N | PZ |
| `pillar.smokeFree.quitDate` | Your quit date is {date}. | N | PZ |
| `pillar.smokeFree.quitDay` | Day {day} of your quit plan. | N | PZ, GL G53 |
| `pillar.smokeFree.pointsPaused` | Points are paused for now. They come back by themselves after a few smoke-free days. | N | HW signed (smokers; condition: method text, ruling 6) |
| `pillar.smokeFree.pointsPausedVape` | Your Smoke-free points are back where they started for now. They go up again by themselves after a few vape-free days. | N | HW signed (vapers), GL G11 |
| `pillar.smokeFree.quitDayOne` | Day 1 of your quit plan. Your Smoke-free points start on day 2, from {time}. | **C** (was "…start tomorrow, after your first full day.") | HW signed, PZ (`{time}`), GL G11. Replaces the F10 text in pillar detail 11 |
| `pillar.smokeFree.quitDayOneVape` | Day 1 of your quit plan. Your Smoke-free points go up on day 2, from {time}. | N | HW signed, PZ (`{time}`), GL G11 (area name, no suffix in AZ) |
| `pillar.smokeFree.pointsFromQuitVape` | Your Smoke-free points stay as they are until your quit date. From the next day, they go up. | N | HW signed in place (ruling 4) |
| `pillar.smokeFree.pointsUpTomorrowVape` | Your Smoke-free points go up on day 2 of your quit plan, from {time}. | N | HW signed, PZ (`{time}`), GL G11 |

`{time}` in the three day-1 lines is the start of the check-in day (04:00, the same config `checkInDayFor` uses, never typed into the string), formatted with `Intl` hour and minute (EN "04:00" or "4:00 AM" by locale; AZ "04:00"; JA 「4:00」). The key names keep "Tomorrow" so code doesn't churn; the text no longer does (Seima's 04:00 question).

### 12.2 Setup and change

| Key | English | | Flags |
|---|---|---|---|
| `quitPlan.setup.title` | {product, select, vape {When do you want to stop vaping?} other {When do you want to stop smoking?}} | N | PZ |
| `quitPlan.setup.helper` | Pick a day that feels right. You can change it later. | N | — |
| `quitPlan.setup.today` | Today | N | — |
| `quitPlan.setup.tomorrow` | Tomorrow | N | — |
| `quitPlan.setup.anotherDay` | Another day | N | — |
| `quitPlan.setup.anotherDayHelper` | Up to 2 weeks from today | N | — |
| `quitPlan.setup.datesA11y` | {count, plural, one {# date below} other {# dates below}} | N | PZ |
| `quitPlan.setup.chooseFirst` | Choose a day first. | N | — |
| `quitPlan.setup.confirm` | Set my quit date | N | — |
| `quitPlan.setup.savedToast` | Your quit plan is set. | N | GL G53 |
| `quitPlan.setup.saveError` | Couldn't save your quit date. Try again. | N | — |
| `quitPlan.change.title` | Change your quit date | N | — |
| `quitPlan.change.current` | Your quit date now: {date} | N | PZ |
| `quitPlan.change.restartNote` | {product, select, vape {Your day count starts again from the new date. The vape-free days you've had stay in your check-ins.} other {Your day count starts again from the new date. The smoke-free days you've had stay in your check-ins.}} | N | PZ, LEN |
| `quitPlan.change.pointsRestart` | {product, select, vape {Your Smoke-free points go back to where they started until the day after your new quit date.} other {Smoke-free points start again the day after your new quit date.}} | N | HW signed, PZ |
| `quitPlan.change.confirm` | Save new date | N | — |
| `quitPlan.change.savedToast` | Quit date changed. | N | — |
| `pillar.smokeFree.pointsFromQuit` | Points start the day after your quit date and rise over the years after. | E (F10 approved) | reused on setup and the plan screen |
| `pillar.smokeFree.pointsStartTomorrow` | Points start on day 2 of your quit plan, from {time}. | **C** (was "Points start tomorrow, after your first full smoke-free day.", F10) | HW signed, PZ (`{time}`, 12.1). Reused on area detail and the plan screen |

### 12.3 Plan screen

| Key | English | | Flags |
|---|---|---|---|
| `quitPlan.title` | Your quit plan | N | GL G53 |
| `quitPlan.startsOn` | Starts {date} | N | PZ |
| `quitPlan.dayHero` | Day {day} | N | PZ (AZ selectordinal "{day}-ci gün"; JA 「{day}日目」) |
| `quitPlan.quitDateLine` | Quit date: {date} | N | PZ |
| `quitPlan.freeDays` | {product, select, vape {{count, plural, one {# vape-free day so far} other {# vape-free days so far}}} other {{count, plural, one {# smoke-free day so far} other {# smoke-free days so far}}}} | N | PZ, GL G54 |
| `quitPlan.freeDaysHelper` | Counted from your daily check-in. | N | — |
| `quitPlan.howTitle` | How your plan works | N | — |
| `quitPlan.how.checkIn` | {product, select, vape {From your quit date, your daily check-in asks "Vape-free today?"} other {From your quit date, your daily check-in asks "Smoke-free today?"}} | N | PZ (quote marks per language: JA 「」) |
| `quitPlan.how.everyDay` | Your check-in asks every day. Answering takes a few seconds. | N | — |
| `quitPlan.how.slips` | {product, select, vape {If you slip, tap "I slipped". Your plan carries on, and every vape-free day still counts.} other {If you slip, tap "I slipped". Your plan carries on, and every smoke-free day still counts.}} | N | HW signed, PZ, GL G55 |
| `quitPlan.support` | For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor. | N | HW signed for smokers and vapers, all markets (Q5; widened from the ruling 4 line by Dr. Fatima, 2 Dec 2026). JA: no line may suggest buying nicotine vapes; "nicotine replacement" = ニコチン置換療法 is a medical term, prefer ニコチンパッチやガムなど or Seima's plain equivalent, never a brand |
| `quitPlan.changeDate` | Change quit date | N | — |
| `quitPlan.stopLink` | Stop the quit plan | N | — |

### 12.4 Stop sheet

| Key | English | | Flags |
|---|---|---|---|
| `quitPlan.stop.title` | Stop your quit plan? | N | — |
| `quitPlan.stop.body` | {product, select, vape {Your quit date is removed and the daily Vape-free question stops. You can start a new plan any time.} other {Your quit date is removed and the daily Smoke-free question stops. You can start a new plan any time.}} | N | PZ |
| `quitPlan.stop.confirm` | Stop the plan | N | — |
| `quitPlan.stop.keep` | Keep my plan | N | — |
| `quitPlan.stop.question` | {product, select, vape {Are you vape-free and smoke-free now?} other {Are you smoke-free now?}} | N | HW signed (Q3; vaper branch changed), PZ, GL G54 and "vape-free" |
| `quitPlan.stop.yes` | Yes, keep my quit date | N | — |
| `quitPlan.stop.yesHelper` | The daily question stops. Your quit date stays {date}. | N | PZ |
| `quitPlan.stop.no` | No, not right now | N | — |
| `quitPlan.stop.noHelper` | Your quit date is removed. You can start a new plan any time. | N | — |
| `quitPlan.stop.toast` | Quit plan stopped. | N | — |
| `quitPlan.stop.keptToast` | Your quit date is kept. | N | — |

### 12.5 Vaper wording elsewhere

| Key | English | | Flags |
|---|---|---|---|
| `checkIn.smokeFree.questionVape` | Vape-free today? | N | GL (new term "vape-free", Seima) |
| `checkIn.smokeFree.questionVapeYesterday` | Vape-free yesterday? | N | GL |
| `checkIn.smokeFree.slippedReplyVape` | That's okay. Every vape-free day still counts. | N | HW signed, GL |
| `weeklyReview.week.vapeFreeDays` | {count, plural, one {# vape-free day this week} other {# vape-free days this week}} | N | PZ, GL |

**Seima, glossary:** "vape-free" and "vape-free days" need entries next to G54. JA must use 電子たばこ for vaping and never mix it with 加熱式たばこ (ruling 4); avoid 「クリーン」 as for G54. AZ uses "Veyp" as in onboarding (batch 2 row 100). AZ G53 note: the full form "Siqareti tərk etmə planı" is for cigarettes only; vapers and other tobacco get "Tərk etmə planı". JA: 「禁煙」 is right for the plan (G53) and smokers' lines; for vapers check that 「禁煙」 doesn't read as cigarettes only.

## 13. Acceptance criteria and test cases (Malik)

**Acceptance**
1. A current smoker or a vaper with health consent on can set a quit date from Smoke-free area detail in 3 taps (Start a quit plan → Today → Set my quit date), and from the weekly review offer.
2. "Today" stores `quitDateForToday(now)`; every option shows its date; no past date can be stored; the list ends at today + 14.
3. Home, area detail, the check-in and the plan screen show the phase from section 4 for every phase, for smokers and vapers.
4. Smokers see no points lines ahead, on day 1, or after 3 slip days in 7; vapers see "3 of 13 points" at those times (never 0) and the same points as smokers from day 2 (ruling 2).
5. No slip count, streak, red, failure word or praise word anywhere in the flow (string scan, section 13 test 14).
6. Change and stop work as section 6; stopping never deletes check-in answers.
7. At 200% (EN, AZ, JA; 390 x 844 and 360 x 800): the setup's title, Today and Tomorrow and the plan screen's hero are on the first screen; nothing truncates.
8. Screen reader order and labels as section 9.
9. Every HW string is signed by Dr. Fatima before release.

**Test cases**
1. Smoker, 10:00 Thu 3 Dec: Smoke-free → Start a quit plan → Set my quit date with nothing chosen: "Choose a day first." shows and has focus; nothing saved. Choose Today → save: toast "Your quit plan is set."; back on area detail with pill "Quit plan · day 1", the day 1 line, "Open your quit plan", `area.detail.pointsFromQuit` reads "Points start on day 2 of your quit plan, from 04:00." (time per locale); Home "Quit plan · day 1 ›". Same at 02:00 on the next calendar day (still day 1): the same text, and the points lines show at 04:00 (Dr. Fatima's condition).
2. Same at 02:00 Thu 3 Dec: "Today" shows Wednesday 2 December; saved quit date is 2 Dec. At 04:00 the plan is on day 2 and the points lines show.
3. "Today" chosen at 03:58, saved at 04:01: stored date is the new check-in day, not the one shown.
4. Smoker chooses Tomorrow: area detail "Your quit date is {date}.", no points lines, `pointsFromQuit`; Home "Quit plan ›"; no Smoke-free card in the check-in. Next day after 04:00: day 1 rows.
5. Another day → 13 rows `d2`…`d14`; choose `d5`; plan screen "Starts {date}", phase marker `ahead`.
6. Day 12 smoker, 8 "Yes" answers and 3 slips earlier: plan screen "Day 12", "8 smoke-free days so far"; no slip count anywhere. 0 "Yes" answers: no days block.
7. Day 12 smoker with 3 slip days in the last 7: area detail pill still "Quit plan · day 12", no points lines, `area.detail.pointsFromQuit` reads "Points are paused for now…"; no message on Home; next day with fewer than 3 slip days in 7: points lines back.
8. Vaper, quit date tomorrow: setup title "When do you want to stop vaping?", setup line "Your Smoke-free points stay as they are until your quit date…"; area detail pill "Quit plan ›", "3 of 13 points" shown with the same line. Day 1: "Day 1 of your quit plan. Your Smoke-free points go up on day 2, from 04:00.", still 3. Day 2 (04:00): 6 of 13. Check-in asks "Vape-free today?"; "I slipped" reply "…every vape-free day still counts."; no product question.
8a. Vaper, day 12, 3 slip days in the last 7: "3 of 13 points" (never 0) with `pointsPausedVape`; pill "Quit plan · day 12". Slip on the quit date plus 2 more in the window: still 6 (ruling tests 15, 18).
8b. Copy check: no "smoke-free days" anywhere a vaper can see it (plan screen, weekly review, check-in reply); string scan for "safer", "less harmful", "harm reduction", "withdrawal", "dependence" in all three languages; JA vaper strings use 電子たばこ, never 加熱式たばこ.
9. Vaper who also uses heated tobacco: smoker wording and smoker points rules (0 up to the quit date).
10. Change date on day 40 (smoker): restart note and points note shown; save Today → day 1, no points lines, toast "Quit date changed."; past "Yes" answers still in the check-in history. Change while ahead: no notes.
11. Stop while ahead: sheet with "Stop the plan" / "Keep my plan"; Keep changes nothing; Stop → "Quit plan stopped.", area detail back to "Start a quit plan"; check-in card gone.
12. Stop on day 40 (smoker): question sheet. "Yes, keep my quit date" → toast "Your quit date is kept.", area detail shows "Quit less than a year ago" with a level pill, no check-in card. Again with "No, not right now" → back to "Start a quit plan", 0 points (K5 lines). Close ✕ → plan unchanged.
13. Never-user, quit user, tobacco skipped, consent off: no "Start a quit plan"; `tothe100://quit-plan` opens Smoke-free area detail. Plan active: the link opens the plan screen.
14. String scan over `quitPlan.*`, `pillar.smokeFree.quit*`, `checkIn.smokeFree.*Vape*`, all three languages: no "addiction", "treatment", "therapy", "cure", "relapse", "fail", "clean", "!", "please", "stay strong"; AZ no "Müalicə", "Uğursuz"; JA no 「治療」「依存」「失敗」「再発」「クリーン」.
15. 200% text, AZ and JA, both screen sizes: setup and plan screen fit rules (8); the date list scrolls; the stop sheet scrolls; no truncation.
16. VoiceOver and TalkBack: radio group positions and "selected"; "13 dates below" announced; the day block reads as one element; toasts announced.
17. Airplane mode: setup, change, stop and the plan screen all work.
18. "Delete my health information" with a plan active: plan gone, Smoke-free back to the tobacco question state, no check-in card.
19. Two phones: set Tomorrow on phone A, then Today on phone B after it: both end with Today after sync.

## 14. Later (not in this build)

From the [other screens](other-screens.md#quit-mode) sketch, each a separate spec when it's picked:
- **Craving help** (2-minute breathing, then optional trigger chips): becomes the plan screen's one primary button.
- **Triggers and pack price, money saved:** setup steps 2 and 3 of the sketch. Vapers need their own price question (pods or liquid per week).
- **Recovery timeline:** only from WHO or a national health service, and only with Dr. Fatima's sign-off (clinical review 10). Not in this build, so this flow makes no health claim.
- **Buddy prompt** "Tell a buddy you're quitting?": conflicts with the Family rule that smoking is never shareable (Q4).
- **Quit plan reminder** at a set time: Me → Notifications, [notifications](notifications.md).
- **Cut-down counter** for smokers not ready to quit (pillar detail 20.5).

## 15. Open questions

| # | Question | For |
|---|---|---|
| Q1 | **Resolved (Dr. Fatima, vape quit-plan ruling, 2 Dec 2026).** Vapers keep 3 up to the quit date (level `quitPlan`), 6 from the next check-in day, then the smoker ladder; 3 slip days in 7 return them to 3. Sections 4.1 and 7 | — |
| Q2 | Does the plan finish by itself at the first anniversary (recommended, matching `quitModeYears` = 1), with no message? | Kataoka |
| Q3 | **Resolved (Dr. Fatima, 2 Dec 2026; Hirao for the build conditions).** Yes: the person's own word is enough, as for every tobacco answer. Conditions: the "Yes" counts as a fresh tobacco answer dated the stop day, so the 13-month re-check (scoring 5) applies; a later change in Me overrides the finished plan; the vaper question asks about vaping and smoking (12.4). Sign-off in the [vape quit-plan ruling, section 6](../compliance/vape-quit-plan-ruling-2026-12-02.md) | — |
| Q4 | Drop "Tell a buddy you're quitting?" from the plan for good, since smoking is never shareable? | Kataoka |
| Q5 | **Resolved (Dr. Fatima, 2 Dec 2026).** One line for smokers and vapers in all markets, widened to "For help with quitting, including nicotine replacement, talk to a pharmacist or your doctor." (12.3) | — |
| Q6 | **Resolved (Dr. Fatima, 2 Dec 2026).** Keep "Vape-free today?" for the daily question; someone who now smokes changes their tobacco answer in Me (ruling 2.3). The stop question, which has longer effects, asks about both (12.4) | — |
