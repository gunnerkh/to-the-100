# Daily check-in and snap/say logging

| | |
|---|---|
| Status | **12 Dec 2026** (Halimat): the 11 Dec run outcomes as built, MF-15 to MF-18 (sections 4.2, 4.3, Card D), and the quit-day morning confirmed (4.3). **1.0 for build**, 29 Nov 2026 (Halimat). Final English copy, answer states, Done rules, edit after Done, missed day, quit mode, offline, consent off, 200% text and AZ/JA length risks. What changed since the last version is listed in [Changes for Sulaman](#changes-for-sulaman) |
| Goal | Keep the score current in about 20 seconds a day |
| Entry points | Home "Start check-in" or "Finish check-in"; the Check-in row on Home's Today card; the daily reminder; Home "Snap or say a meal" |
| Related | [PRD F3, F4](../product/prd.md), [scoring spec 6.2, 6.6, 6.8, 6.10](../scoring/scoring-spec.md), [glossary](../process/glossary.md), [string inventory 143-210](../localisation/string-inventory.md), [snap-confirm](snap-confirm.md), [score display rules H9-H13](score-display-rules.md#priority-table), [Home](home-and-pillars.md) |
| Sign-off needed | Seima (all strings, section 10), Dr. Fatima (cards C and E, open questions 2-4), Kataoka (open questions 1 and 5), Hirao (section 4.3, storage), Malik (section 12) |

## 1. Rules this screen never breaks

1. **A chip or answer nobody tapped never counts as "no".** We store what the user tapped and nothing else. A question nobody answered is "not answered", and the score treats it as unmeasured for that day, never as zero or as "none" ([PRD F3](../product/prd.md)).
2. **Every answer is saved the moment it is tapped**, on the phone, with the local date it is for (section 4.3). Closing the sheet never throws answers away. (This is the opposite of the AI confirm screen, where nothing is saved until "Looks right", because there the AI wrote the answers, not the user.)
3. **One primary button**, "Done", in a sticky footer. It is never greyed out.
4. **Kind, never judging.** No red, no "you skipped", no streaks, no praise or blame for any answer. A slip or a drink gets the same calm treatment as a vegetable.
5. **Food is yes or no per food group only.** No portions, no amounts, no calories (team decision, Kataoka, 29 Nov 2026). Drinks have a count because the Alcohol area needs one.
6. **Under 30 seconds for three cards** at default text, tested with users aged 60+.

## 2. Layout

Opens as a full-screen sheet from Home. One scrolling list of cards, then a sticky footer.

**Header (fixed at the top; from 150% text only "Close" is fixed, section 9):**
- "Close" as a text link at the end side, 48 pt tall, on the title's row (Morning Garden, screens-1, 3; before 25 Dec 2026 at the start side).
- Title "Check-in" (glossary G39), and under it the date of the check-in day, in secondary text: "Saturday 28 November". Cards that ask about yesterday carry their own "Yesterday · …" line (section 4.3).

**Cards, in this order.** Only the cards that apply today are shown:

| Card | Shown when |
|---|---|
| A. Sleep | No sleep data arrived from Apple Health or Health Connect for last night |
| B. Mood | Always |
| C. Alcohol | The user is a drinker (onboarding screen 6, or changed later in Me). After "No or rarely", only for a day with a logged drink (RF-211). Hidden when score consent is off (section 8) |
| D. Food | Always |
| E. Smoke-free | Quit mode is on **and** the quit date has passed. Hidden before the quit date |

In the morning, Food, Alcohol and Smoke-free may ask about **yesterday** instead, or be left out. See [4.3 Which day each card records](#43-which-day-each-card-records).

**Weekly review extra card** (only after a skipped weekly review, for at most 6 days after the review day, and never past the next one): one unanswered weekly question a day, tagged "From your weekly review · week to {date}", after the last card and before the Extras row. Optional; not counted in the answered line or Home's question count; hidden with score consent off. Spec: [weekly review 12.1](weekly-review.md#121-the-extra-card-in-the-check-in) (Kataoka, team decision K7, 30 Nov 2026).

**Extras row** (Sundays, and days the user has Extras turned on): a compact row after the last card, "Anything extra today?", with the Extras chips. Optional; not counted in the answered line.

**Footer (sticky):**
- Primary button **"Done"** (G75), full width, 56 pt.
- Under it, one centred line of secondary text: **"2 of 3 answered"**. It counts every card shown (so 4 or 5 with Sleep and Smoke-free), except yesterday's Alcohol card while a log filled it in (4.3). Information only, never a demand.
- When nothing is answered yet and the user taps Done: the line changes to **"Answer any question to save it, or close to come back later."** and screen reader focus moves to it. The sheet stays open. (Done is never disabled; a greyed button gives older users no clue what to do.)

**Moving through the cards:**
- After the user finishes a single-answer card (Sleep, Mood, Alcohol, Smoke-free), the list scrolls so the next card's title is at the top. A jump, not an animation, when reduced motion is on.
- The Food card doesn't scroll on each chip (the user is picking several). It scrolls to the next card after question 2 is answered.
- With a screen reader on, the list never scrolls by itself. Focus moves to the next card's title instead.

## 3. Cards: final copy

English is final for build. Azerbaijani and Japanese come from the glossary where a term exists; everything else is Seima's ([translation workflow](../process/glossary.md#17-translation-workflow)). Keys follow the [string inventory](../localisation/string-inventory.md); **new** or **changed** keys are marked.

### Card A: Sleep (only when no sleep data arrived)

| Part | English | Key |
|---|---|---|
| Card title | Last night | `checkIn.sleep.title` |
| Question, pre-filled from the user's usual times | Did you sleep from about 23:30 to 07:00? | `checkIn.sleep.confirm` **changed** (`{start}`, `{end}` from `Intl`; AZ uses "{start} ilə {end} arası", never a suffix on a time) |
| Answers | Yes · Change | `common.yes`, `checkIn.sleep.change` |
| "Change" opens two time pickers in the card | Fell asleep · Woke up | `checkIn.sleep.fellAsleep`, `checkIn.sleep.wokeUp` **changed** (sentence case) |
| Optional second question | How rested do you feel? | `checkIn.sleep.rested` |
| Five faces (G85) | Very tired · Tired · Okay · Rested · Very rested | `checkIn.sleep.rested1`…`rested5` |

- The pre-filled times are a **suggestion, not an answer**. Until the user taps "Yes" or saves changed times, last night's sleep is unmeasured. We never record the usual times on the user's behalf.
- "Change" opens the native time pickers (wheels on iPhone, the clock or keyboard input on Android; never a slider). After both are set, the question line reads "Slept 23:45 to 06:30" and the card counts as answered.
- **Once answered (Morning Garden, screens-1, 3):** a tick, "Slept 23:45 to 06:30" and the link "Change" stand on one line in place of the question and its answers. "Change" brings the answers back with the two times. From 150% text the link stands under the times.
- The card is answered when the times are confirmed **or** a rested face is chosen. The two are stored separately: a face alone doesn't confirm the times.

### Card B: Mood (always)

| Part | English | Key |
|---|---|---|
| Question (G33) | How do you feel today? | `checkIn.mood.question` |
| Five faces (G28-G32) | Very low · Low · Okay · Happy · Very happy | `checkIn.mood.1`…`5` |
| Link, shown after a face is chosen | What's affecting your mood? | `checkIn.mood.affectingQuestion` **changed** |
| Chips, open in place after the link | Work · Sleep · Family · Health · Money · Other | `checkIn.mood.work` … `checkIn.mood.other` |
| Link, always visible on the card's first row (G44) | Need help? | `help.link` |

- Faces never reuse the level words "Good" or "Great". Screen reader: "Okay, 3 of 5".
- "Need help?" is visible before and after any answer and never depends on the face chosen. Choosing "Very low" never opens the Need help screen by itself (compliance 2.2 rule 4).
- The "affecting" chips are optional, multi-select and not scored. They are never shared with buddies.

### Card C: Alcohol (drinkers only)

| Part | English | Key |
|---|---|---|
| Card title (G16) | Alcohol today | `checkIn.drinks.title` **changed** (was "Drinks today", which could mean tea; JA 「今日のお酒」) |
| Answers | None · 1 · 2 · 3 or more | `checkIn.drinks.none`, `.one`, `.two`, `checkIn.drinks.threeOrMore` |
| "3 or more" opens a stepper in the card | starts at 3, goes up to 20, plus and minus buttons | `checkIn.drinks.count` |
| Helper line with local pictures (G52) | 1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml) | `checkIn.drinks.helper` |
| Microphone in the card | (icon) screen reader "Say your drinks" | `checkIn.drinks.voiceA11yLabel` |
| Note when drinks were logged by photo or voice today | From your logs: about 2.6 drinks | `checkIn.drinks.fromLogs` |

**Changed with step 2 (2f, 27 Dec 2026):** the helper line and the sizes below have [new words and one size per line](alcohol-questions.md#5-drink-sizes).

**Every picture labelled "1 drink" must contain 10 g of pure alcohol** ([scoring spec 6.8](../scoring/scoring-spec.md), glossary G52). Larger common containers are shown with their drink count so users don't under-count. All sizes **(verify)**:

| Language | Helper line | "1 drink" pictures (about 10 g) | Common containers shown with their count |
|---|---|---|---|
| EN | "1 drink = a small beer (250 ml), a small glass of wine (100 ml) or a single shot (30 ml)" | Beer 5% 250 ml · wine 12% 100 ml · spirits 40% 30 ml | 330 ml beer can about 1.3 · 350 ml can about 1.4 · 500 ml beer (pint-ish) about 2 · 150 ml glass of wine about 1.4 |
| AZ | "1 içki = kiçik pivə (250 ml), kiçik qədəh şərab (100 ml) və ya bir kiçik rümkə araq (30 ml)" | Pivə 5% 250 ml · şərab 12% 100 ml · araq or konyak 40% 30 ml | 0,5 l pivə təxminən 2 · 150 ml şərab təxminən 1,4 · 50 ml rümkə araq təxminən 1,6 |
| JA | 「1ドリンク＝純アルコール10g（ビール250ml・日本酒80ml・焼酎（25%）50ml）」 | ビール 5% 250 ml · 日本酒 15% 80 ml · 焼酎 25% 50 ml · ウイスキー 40% 30 ml（シングル） · ワイン 12% 100 ml | 350ml缶ビール 約1.4 · 500ml缶ビール 約2 · 日本酒1合（180ml）約2 · チューハイ350ml缶：5%で約1.4、7%で約2、9%で約2.5 · グラスワイン（150ml）約1.4 |

Formula: grams = ml × ABV × 0.789. AZ uses a decimal comma (1,4); EN and JA use a point. Count labels say "about" (AZ "təxminən", JA 「約」) and never imply precision. They are rounded as the app rounds a logged drink (`displayDrinkCount`), so the same can shows the same amount everywhere: 350 ml of chuhai at 7% is 1.93, shown as "about 2" (Dr. Fatima, 27 Dec 2026).

- "None" is an explicit answer (0 drinks today). An unanswered card is not "None".
- **From logs:** when the user confirmed drinks by photo or voice today, the nearest answer is pre-selected (rounded half up; 2.6 becomes "3 or more" with the stepper at 3) and counts as answered, because the user confirmed it themselves. The user can change it; the card answer wins for the day ([snap-confirm 5.4](snap-confirm.md#54-where-confirmed-drinks-go), open question 6 there).
- The microphone opens Snap or say in voice mode. Voice and photo logs use the same strength table ([labelling guide](../ai/labelling-guide.md)).
- No limit line, no weekly total, no comparison on this card.

### Card D: Food (always)

Food is **yes or no per food group, no portions**. The user taps the groups they had. Nothing they didn't tap is recorded.

| Part | English | Key |
|---|---|---|
| Question 1 | What did you eat today? | `checkIn.food.question` **changed** (was "What did you have today?"; "have" is vague in AZ and JA) |
| Question 1 chips, multi-select, small icon each | Vegetables · Fruit · Whole grains · Beans or soy · Nuts or seeds · Fish or seafood · Olive, rapeseed (canola) or sesame oil · None of these | `checkIn.food.vegetables` … `checkIn.food.noneOfThese`; **changed:** `checkIn.food.fish` "Fish or seafood" (matches scoring 6.2; seafood is everyday in Japan and on the Caspian) |
| Link under the chips | What counts? | `checkIn.food.whatCounts` **new** |
| Question 2 | Any of these today? | `checkIn.food.limitQuestion` (G51) |
| Helper line, always shown under question 2 | Processed meat, sugary drinks, fried or fast food, sweets or pastries, very salty food | `checkIn.food.limitHelper` **new** |
| Question 2 answers | Yes · No | `common.yes`, `common.no` |
| "Yes" opens chips, multi-select | Processed meat · Sugary drinks · Fried or fast food · Sweets or pastries · Very salty food | `checkIn.food.processedMeat` … `checkIn.food.verySalty`; **changed:** `checkIn.food.sweets` "Sweets or pastries" (matches scoring 6.2; paxlava, şəkərbura and 菓子パン are pastries) |
| Line after "Yes" while no chip is chosen | Tap the ones you had. | `checkIn.food.limitPick` **new** |
| Note on chips that came from a photo or voice log | From the meals you logged | `checkIn.food.fromPhotos` **changed** (voice logs too) |
| Button inside the card (G47) | Snap or say a meal | `checkIn.food.snapOrSay` |

Answer rules:
- **Ticking a chip changes its look in place; it never grows, and the chips after it never move** (MF-16, #283; [design README, choice chip](README.md)). The same holds for the onboarding tobacco product chips and the face rows.
- **Question 1** is answered when at least one chip is on, or "None of these" is on. "None of these" turns the other chips off; tapping any other chip turns "None of these" off. Turning every chip off makes question 1 unanswered again.
- **Question 2** is answered by "No", or by "Yes" plus at least one chip. "Yes" with no chip is not an answer yet: the line "Tap the ones you had." shows, and the card counts as answered only if question 1 is. "No" hides the chips and clears any that were on.
- **The two questions are answered separately, and count together.** A food day counts only when both food questions are answered; a single answer is saved but not scored, and an unanswered question is never read as "No".
- The card counts as answered in the footer line when either question is answered.
- **From logs:** groups from meals confirmed by photo or voice today arrive switched on with the note "From the meals you logged", and count as answers. A logged limit group switches question 2 to "Yes" with that chip on. A log with no limit groups **doesn't** answer question 2: a photo of lunch says nothing about the rest of the day. The user can turn a logged chip off; that changes the day's answer only and doesn't delete the log. A meal logged later the same day adds its groups to the chips.
- **"What counts?"** (can follow in a later PR) expands in place, under the question 1 chips, a short list of local examples per chip from the [glossary 16](../process/glossary.md#16-local-examples-for-chips-pictures-helper-lines-and-test-data) (for example "Beans or soy: lentils, tofu, natto, miso soup"). It never opens a second sheet.

### Card E: Smoke-free (quit mode, from the quit date)

| Part | English | Key |
|---|---|---|
| Question (G54) | Smoke-free today? | `checkIn.smokeFree.question` (AZ "Bu günü tütünsüz keçirdiniz?", JA 「今日はたばこを吸わずに過ごせましたか？」) |
| Answers | Yes · I slipped | `common.yes`, `checkIn.smokeFree.slipped` (G55) |
| Reply under the answers after "I slipped" | That's okay. Every smoke-free day still counts. | `checkIn.smokeFree.slippedReply` (G55) |

- **Vapers in quit mode (decision 59, 2 Dec 2026):** "Vape-free today?" / "Vape-free yesterday?" (`checkIn.smokeFree.questionVape`, `.questionVapeYesterday`, **new**) and the reply "That's okay. Every vape-free day still counts." (`checkIn.smokeFree.slippedReplyVape`, **new**, HW). "I slipped" stays one tap and never asks which product. Never "smoke-free" to a vaper. [Quit plan 7](quit-plan.md#7-smokers-and-vapers-one-flow-different-words).
- The reply is plain text in the card, no icon, no colour, and it stays until the sheet closes. It is read out by the screen reader after the answer.
- A slip never changes Home's status line, never adds a Home message and never triggers a notification ([score display rules H11](score-display-rules.md#priority-table)). The scoring rule (3 or more slips in 7 days count as current smoking, scoring spec 6.3) is never mentioned on this card.
- An unanswered card is not a slip and not a smoke-free day.

### Clear an answer

Once a card has an answer, a text button **"Clear"** (`checkIn.clear` **new**, 48 pt target) appears at the end of the card's title row. The row keeps its room from the start, so the answers don't move when it appears ([notes 14](looks-2026-12-25/notes.md)); from 150% text it stands under the title (section 9). It sets every question in that card back to "not answered". Screen reader: "Clear mood answer". (Tapping a chosen face or answer again does nothing; "Clear" is the one visible way back to "not answered".) At 200% it moves under the title.

## 4. Answers, saving and Done

### 4.1 Three states per question

| State | How it happens | What is stored | Score |
|---|---|---|---|
| Not answered | Nobody tapped it, or "Clear" | Nothing | That day is unmeasured for this input |
| Answered | A tap, a confirmed photo or voice log, or confirmed sleep times | Exactly what was tapped or confirmed | Counts that day |
| Pre-filled suggestion (sleep times only) | Usual times shown in card A | Nothing until "Yes" or saved times | Unmeasured until confirmed |

### 4.2 When the check-in is "done"

| Situation | Today card on Home ([Home: Today card](home-and-pillars.md#4-today-card)) |
|---|---|
| Nothing answered today | Check-in row "3 questions" (count of cards); primary button "Start check-in" |
| Some answered, then closed with ✕, swipe down or Android back | Answers are kept. Check-in row "1 question left" / "2 questions left"; primary button **"Finish check-in"** |
| Done tapped with at least one answer | Check-in row "Done" with a tick; the done message replaces the button ([H9](score-display-rules.md#priority-table)) |
| Every card answered, then closed any way | Same as Done |
| Day 1: mood (and drinks) answered on onboarding screen 8 | Those answers are today's check-in answers, stored once as the onboarding day's check-in (MF-15, #283). Check-in row "1 question left"; "Finish check-in". "Delete my health information" removes them like any check-in; they never come back |

- Done with some cards unanswered is fine. Those cards stay "not answered"; nothing on Home or in a notification mentions them.
- **After the day's first Done, the finished screen opens** (Morning Garden, [notes 6](looks-2026-12-25/notes.md), replaces the toast "Check-in done. See you tomorrow." since 25 Dec 2026). Also when some cards are unanswered, and when every card was already answered before it (MF-17, #283). Only an earlier Done that day makes a later Done an edit ("Changes saved.", section 5).
  - The tea drawing, the title "All done for today. See you tomorrow." (`home.doneMessage`), a card "Your week" (`weeklyReview.week.title`) and one main button "Done", always in view.
  - The card: "Check-ins on 4 days" (`weeklyReview.week.checkInDays`), the days with an answer in the review week so far, counted as the weekly review counts them; and this week's focus with its bar and days, as on Home. No focus, or no health-data consent: no focus lines. After a change of review day, up to 3 days can belong to no review week ([weekly review 2](weekly-review.md#2-weeks-days-and-when-the-review-runs)): no "Check-ins on" line on those days, never "0 days". With no line and no focus, the whole card is left out. Nothing about the score, no praise, no confetti.
  - "Done" and Android Back show the screen the check-in was opened from, never the check-in. The screen also closes when today is no longer done (04:00, or the answers were deleted).
  - **Another screen on top** (Need help, Snap or say and its self-harm sheet, a reminder's check-in): the check-in and the finished screen never close or replace it. They leave when they are in front again.
  - A second tap on Done while it is saving does nothing. A check-in opened before 04:00 and finished after it says "Changes saved.": that day is over.
  - Screen reader: focus on the title; the drawing is hidden.
- The score is recalculated on the phone right after each save, and Home shows the new number when the sheet closes ([score display rules, rule 8](score-display-rules.md#rules-for-ties)).

### 4.3 Which day each card records

**Decision (Halimat, 29 Nov 2026, raised by Seima).** At 08:00, "Alcohol today", "What did you eat today?" and "Smoke-free today?" ask about a day that has barely started, so morning users would answer for yesterday while we stored it as today. We fix this with one rule about which day each card records. There is no second set of cards: the same cards, with "yesterday" wording.

- **Now cards** ask about the present: **Mood** ("How do you feel today?") and **Sleep** ("Last night"). They always record **today**.
- **Day cards** ask about a whole day: **Food, Alcohol and Smoke-free**. Which day they record depends on the time the check-in is opened:

The rule is applied **to each day card on its own** (team decision, Kataoka, 29 Nov 2026): for example, with yesterday's Food answered and yesterday's Alcohol not, a morning check-in shows "Alcohol yesterday" and no Food card.

| Opened (local time) | Yesterday's answer for this card | This card asks about | Stored as |
|---|---|---|---|
| **Morning window**, 04:00-11:59 | Not answered | **Yesterday**: "What did you eat yesterday?", "Alcohol yesterday", "Smoke-free yesterday?" | Yesterday's date |
| Morning window | Already answered | **Not shown.** Today's can't be answered yet; it comes at 12:00, or tomorrow morning as "yesterday" | — |
| Morning window | Alcohol only: a log filled in the number, and the person hasn't tapped an answer since (RF-212) | **Yesterday**: "Alcohol yesterday", with the number already chosen. Tapping any number, also the same one, makes it the person's own answer; the card is then gone at the next opening. Leaving it changes nothing. **Until that tap it isn't a question:** it is in neither number of "1 of 3 answered" nor in Home's count, and "Done" without any answer says "Answer any question…" | Yesterday's date |
| 12:00-03:59 | Either | **Today** (the wording in section 3) | Today's check-in date |

- **The check-in day runs from 04:00 to 03:59** (config `checkIn.dayStartsAt`, default 04:00), so someone who checks in at 00:30 is still finishing the evening they started. The noon end of the morning window is config `checkIn.morningUntil`, default 12:00.
- **Yesterday's cards are marked.** Each day card that asks about yesterday shows a small secondary-text line above its title: **"Yesterday · Saturday 28 November"** (`checkIn.dayTag.yesterday` **new**, `{date}` from `Intl`; AZ "Dünən · {date}", no suffix on the date; JA 「昨日・{date}」). The sheet header keeps today's date. The screen reader reads the tag first.
- **Smoke-free in quit mode:** the "yesterday" version only appears if yesterday was on or after the quit date.
- **Morning of the quit day (confirmed, Halimat, 12 Dec 2026; Malik's 11 Dec run note):** before 12:00 there is no Smoke-free card, since yesterday was before the quit date and today's card waits for 12:00. "Smoke-free today?" / "Vape-free today?" appears from 12:00. This is intended: the person is asked about a smoke-free day once it is under way, not at breakfast. Area detail shows "Day 1" all day either way (decision 54).
- **Day 1 and Home:** the Today card's count and "Finish check-in" count only the cards shown right now ([Home 4.1](home-and-pillars.md#4-today-card)). A morning user who answers Mood and yesterday's day cards and taps Done is "Done" for today. In the afternoon, today's day cards don't reopen the Done state on Home; they show inside the check-in when it's reopened from the "Done ›" row, and tomorrow morning as "yesterday".
- Each answer stores its own local date ([scoring spec 8](../scoring/scoring-spec.md#8-updates-trends-and-history)); answers for yesterday trigger the past-date recalculation (scoring spec 10). Travelling never creates a duplicate or missing day.
- If the sheet is open across 04:00 or 12:00, nothing changes under the user's eyes: answers go to the day each card showed when the sheet opened.
- **Home and reminders follow the clock (MF-18, #281).** With the app left open or in memory, Home works out the check-in day again at 04:00 and 12:00 and whenever the app returns to the foreground. So the morning after a Done, Home shows today's "Start check-in", never yesterday's "Done", and the reminder logic reads today's state.
- Two days ago or earlier is never asked in the check-in. Those days are caught up in the weekly review ("Any days we missed?").
- **Onboarding day (team decision, Kataoka, 11 Dec 2026; MF-15).** On the check-in day on which onboarding finished, there is no morning window: Food, Alcohol and Smoke-free always ask about **today** and are stored as today, at any time of day. Answers given on onboarding screen 8 are that day's answers, so those cards show as already answered and can be changed as in section 5 (the hint is `checkIn.editHint`). No card ever records a date before the onboarding day. From the next check-in day (04:00) the morning rule above applies as usual; that morning, "yesterday" is the onboarding day.

Strings for the yesterday wording (all **new**): `checkIn.food.questionYesterday` "What did you eat yesterday?", `checkIn.food.limitQuestionYesterday` "Any of these yesterday?", `checkIn.drinks.titleYesterday` "Alcohol yesterday", `checkIn.smokeFree.questionYesterday` "Smoke-free yesterday?", `checkIn.dayTag.yesterday` "Yesterday · {date}". Seima: please line these up with your list in PR #43 (`docs/localisation/check-in-strings.md`, not in my branch yet).

## 5. Changing answers after Done

- Until the check-in day ends (04:00, section 4.3), the user can reopen the check-in by tapping the **Check-in row** on Home's Today card (value "Done ›"; screen reader "Check-in, done. Change answers, button"). The done message stays where it is; there is no second button. Day cards answered for yesterday can be changed until the morning window ends (12:00).
- The sheet opens with every answer in place and one extra line under the date: **"You can change these until tomorrow morning."** (`checkIn.editHint` **new**). In the morning window it reads "You can change these until 12:00." (`checkIn.editHintMorning` **new**, `{time}` from `Intl`). On the onboarding day the line also shows when screen 8's answers are already in place, before any Done (MF-15, Halimat).
- Reopened after 12:00 by a morning user, the sheet also shows today's day cards (unanswered). Answering them doesn't change Home's "Done" state.
- Any change saves on tap, as before. Done closes the sheet with the toast **"Changes saved."** (`common.changesSaved`) instead of the finished screen.
- Clearing every answer after Done makes the day "not answered" again: the Today card goes back to "3 questions" and "Start check-in". No message about it.
- After that, the past day can't be opened from Home (except yesterday's day cards in the morning window, section 4.3). Food and drinks for older days are caught up in the weekly review step "Any days we missed?" ([weekly review](weekly-review.md)). Mood and sleep for past days are never asked later (a remembered mood isn't a mood tap).

## 6. Missed day

- No check-in on a day means nothing is stored for that day. It is never a zero, a "None" or a "No".
- **Scoring:** Food averages over days with an answer ([scoring spec 6.2](../scoring/scoring-spec.md#62-food-15)) and Mood over mood taps (6.10), so a missed day doesn't move them. How the Alcohol weekly total treats a day with no answer is open question 2.
- **Home the next day** looks like any other day: "Start check-in", no count of missed days, no "yesterday" card. After 3 or more days away the greeting is "Welcome back, Leyla" ([H12](score-display-rules.md#priority-table)).
- **Reminder:** the normal daily reminder only ([notifications](notifications.md)); never "You missed…".
- **Weekly review:** "Any days we missed?" for users with fewer than 4 check-ins that week.

## 7. Offline

Everything on this screen works offline: all answers are saved and scored on the phone and sync later.

| Part | Offline behaviour |
|---|---|
| All cards, Clear, Done, finished screen, toast | Unchanged |
| Home after Done | Ticks update as usual; the header shows "Offline · will sync" ([H13](score-display-rules.md#priority-table)) |
| Microphone on the Alcohol card | Stays visible. Screen reader "Say your drinks. Needs internet." Tapping it shows one line in the card: **"Voice needs internet. Tap an answer instead."** (`checkIn.drinks.voiceOffline` **new**). No dialog |
| "Snap or say a meal" in the Food card | Stays visible and opens the Snap or say screen, which shows its own offline state ("Needs internet" on the AI buttons, "Choose foods instead" as primary; [snap-confirm 7.1](snap-confirm.md#71-offline)). "Choose foods instead" returns to this card |
| "Need help?" | Works offline ([need help](need-help.md)) |
| Same day changed on two phones while one was offline | Synced by the platform-sync rules (Hirao, PR #30). Design expectation: the later change wins per question; a question cleared on one phone is cleared |

## 8. Consent off and other special cases

| Case | What happens |
|---|---|
| Score consent off ([H1](score-display-rules.md#priority-table)) | Check-in still opens (as onboarding screen 3 promises). Mood, Food and Sleep cards show. **Alcohol is hidden**: drinker status is never asked without consent (onboarding team decision T3), so we can't know who drinks. Smoke-free is hidden (quit mode needs the tobacco answer). Answers stay on the phone only, not scored, not synced ([ruling, 1 Jan 2027](../compliance/rulings-2026-12-31-setup-profile.md#health-answers-after-setup-saving-needs-a-valid-agreement-rf-250-1-january-2027)). The footer line counts only the cards shown |
| Non-drinker | No Alcohol card, except for a day with a drink above 0 g logged by photo or voice (RF-211, [step 1 ruling 5.10](../compliance/step1-rulings-2026-12-26.md)). The card then shows the filled-in number, which the person can change, to "None" too. Nothing comments on it or on the setup answer. A sheet that is already open keeps its cards |
| Quit mode before the quit date | No Smoke-free card; Home's Check-in row counts one fewer |
| Sleep data arrives while the sheet is open | Card A stays for this session (nothing changes under the user's eyes); a confirmed answer and the device data are both kept, and the device data wins in scoring |
| App lock on | The sheet is hidden in the app switcher like every other screen |

## 9. Large text (150% and up)

Applies at iOS AX1 and up and Android font scale 1.5 and up.

- **Header (RF-167):** only "Close" stays fixed at the top, in its own row. The title, the date and the edit hint scroll with the cards, at full width. Done and the answered line stay fixed.
- **Keyboard open (RF-167):** the sheet ends above the keyboard. The number field of the weekly review question comes fully into view by itself, at every text size ([design README 5](README.md#5-accessibility), RF-176), and Done stays visible.
- **Mood and rested faces** become a vertical list of full-width answer buttons (face, then label), each at least 56 pt tall.
- **Alcohol answers** become a 2 x 2 grid (None · 1 / 2 · 3 or more) at 150%, and a vertical list at 200%.
- **Yes / No and Yes / I slipped** stack, full width, at 200%.
- **Chips** wrap one or two per row; nothing truncates and nothing uses an ellipsis.
- "Clear" stands under the card title, in line with it (below 150% at the end of the title row). "Need help?" has its own row under the mood question at every text size.
- The whole check-in is about 3-4 screens at 200% (wireframes C3-C4). Done stays sticky; the user can stop after any card. The footer line wraps to 2 lines; it never shrinks below 15 pt equivalent.
- The drink helper pictures stay in one row of three, with the label under each picture; the helper sentence wraps above them.

## 10. Azerbaijani and Japanese length risks

Allow 40% extra for Azerbaijani; Japanese uses line height 1.6 and breaks between any two characters (neither platform breaks by phrase today). Numbers stay with their counters through hand-placed word joiners (U+2060); other bad splits get a joiner only after Seima's 200% review and a native reviewer's confirmation. Android 13+ phrase breaking (`wordBreak="auto-phrase"`) comes with a later React Native upgrade (Sulaman). See [architecture 4.1](../architecture/architecture.md#41-japanese-line-breaks-no-budoux-in-version-1-20-dec-2026-hirao). AZ and JA in this table are glossary terms where marked, otherwise drafts for Seima.

| String | EN | AZ (risk) | JA (risk) | Layout rule |
|---|---|---|---|---|
| Title (G39) | Check-in | Gündəlik qeyd | 今日のチェック | Fits at every size |
| Mood question (G33) | How do you feel today? | Bu gün özünüzü necə hiss edirsiniz? (+52%) | 今日の気分はいかがですか？ | Wraps to 2 lines at 200%; "Need help?" goes under it |
| Mood faces (G28-G32) | Very low … Very happy | "Bir az qəmgin", "Çox qəmgin" | 「とてもつらい」「とても元気」 | At default each face is about 62 pt wide on 360 dp: labels wrap to 2 lines, the face buttons grow to the tallest one (all five the same height) |
| Rested faces (G85) | Very tired … Very rested | "Çox yorğun", "Tam dinc" | 「とても疲れている」 (8 characters) | **JA risk:** 3 lines in a 62 pt face. Rule: allow 3 lines; if any label needs 4, the row switches to the vertical list even at default. Seima's JA 1-2 length check is open (G85) |
| Sleep question | Did you sleep from about 23:30 to 07:00? | "{start} ilə {end} arası" pattern, no suffix on a time | 時刻 placeholders keep 「23:30〜7:00」 together | Times never split across lines (non-breaking around the range) |
| Alcohol helper (G52) | 1 drink = a small beer (250 ml) … | About 90 characters, 3-4 lines | About 40 characters, 2 lines | Wraps above the pictures; "250 ml" and "1,4" never split (non-breaking space between number and unit) |
| "3 or more" | 3 or more | 3 və ya çox (draft) | 3杯以上 (draft; 「杯」 is glasses, not the 10 g drink, Seima to decide) | Button wraps to 2 lines, never truncates |
| Food chips | Beans or soy · Nuts or seeds · Fish or seafood | "Paxlalılar və ya soya", "Qoz-fındıq və ya toxum" (drafts, about +60%) | 「豆・大豆製品」「ナッツ・種」「魚・魚介」 (drafts) | One chip per row is fine; a chip label may wrap to 2 lines inside the chip |
| Limit helper | Processed meat, sugary drinks, … | About +45%, 3 lines | 2 lines | Always visible above Yes / No |
| Question 2 (G51) | Any of these today? | Bu gün bunlardan nəsə oldu? | 今日、これらを食べましたか？ | **JA wording risk:** sugary drinks are drunk, not eaten. Seima: 「口にしましたか」 or similar |
| Snap or say (G47) | Snap or say a meal | Şəkil və ya səslə qeyd | 写真か声で記録 | Full-width secondary button, wraps to 2 lines |
| Answered line | 2 of 3 answered | "{answered}/{total} cavablandı" (no suffix on a placeholder) | 「3問中2問に回答」 | ICU plural keys in all three languages |
| Slip reply (G55) | That's okay. Every smoke-free day still counts. | 2 lines | 「大丈夫です。たばこを吸わなかった日は、ちゃんと記録に残っています。」 3 lines | Breaks after 「。」 when it wraps |
| Clear | Clear | Seima (avoid "Sil", which reads as delete) | 取り消す (draft) | Text button, 48 pt |
| Yesterday tag and wording (4.3) | Yesterday · Saturday 28 November; "What did you eat yesterday?" | "Dünən · {date}" (no suffix on the date); questions about +40% | 「昨日・{date}」; 「昨日は何を食べましたか？」 (drafts) | The tag wraps under itself, never truncates the date |
| Water goal (Extras) | Water goal | Gündəlik su (Seima, PR #43) | 水分補給 (Seima, PR #43) | No "goal" word in AZ or JA |

## 11. Snap or say

Opens from Home or from the Food card. One screen with two large buttons, "Take a photo" and "Say it", and a text button "Choose foods instead". Below, a short line: "We'll pick out the foods. You check them."

> **The confirm screen has its own spec: [snap-confirm.md](snap-confirm.md)** (item chips, "Not sure" items, change, remove, add, drinks with the 10 g count, the free-plan counter, offline and error states, 200% text). Where this page and snap-confirm.md disagree, snap-confirm.md wins. Wireframes: [snap-confirm.html](wireframes/snap-confirm.html).

### Photo
1. Camera opens (or "Choose from gallery").
2. "Reading your meal…" for up to 5 seconds, then "Still reading…"; time-out at 15 seconds.
3. **Confirm screen:** see [snap-confirm 3-5](snap-confirm.md#3-confirm-screen-layout).
4. Buttons: "Looks right" (primary) · "Retake photo".
5. The photo is deleted on the server right after reading. Small text: "Photo deleted after reading." (left out when the phone's copy couldn't be deleted, RF-158).

### Voice
1. "Say it" opens a text field with the keyboard ready, under "Tell us what you ate or drank" and the examples: "Lentil soup, bread and a salad" · "A banana, nuts and a glass of milk". (In step 3c the texts name activities too, and the page before it gets a link to add an activity or time with people by hand: [snap-confirm 4.8](snap-confirm.md#48-activities-and-time-with-people-step-3c).) The app shows no microphone button of its own and asks for no microphone permission ([permissions 5](permissions.md#5-voice-no-microphone-permission)).
2. The person taps the keyboard's own dictation (microphone) key and speaks, or just types. The words appear in the field as the phone's dictation writes them; the person can correct them, then sends. Only this text is read by the AI. If dictation is off on the phone, typing works the same and the app shows nothing special.
3. **Confirm screen:** sections Food · Drinks · Activity · Time with people (the last two from step 3c), only those with items ([snap-confirm 3](snap-confirm.md#3-confirm-screen-layout)).
4. No line about audio. "Audio deleted after reading." was removed (RF-06, 6 Dec 2026). The app never records audio. Your phone's own dictation turns speech into text.

### AI rules (shown or enforced)
- Label on the sheet: "AI read this. Check it looks right." ([glossary G48](../process/glossary.md#7-logging-and-ai)), at the top under the title, wraps to 2-3 lines in Azerbaijani, never truncated.
- One primary button, "Looks right". Secondary: "Retake photo" (photo) or "Say it again" (voice).
- Never calories, portion sizes or nutrition advice. Food items show only their food groups (yes or no per group, team decision 29 Nov 2026); drinks show size and drink count ([snap-confirm 5](snap-confirm.md#5-drinks)).
- Never suggests or records a mood from the voice.
- **Free plan counter:** on the 4th AI log of the day, **before** the camera or the "Say it" text field opens, the limit sheet shows ([paywall 3.1](paywall.md#31-limit-sheet-ai-limit-reached)). **Team decision (Kataoka, 29 Nov 2026): a free AI read counts as soon as the server returns a result, even if the user then discards it.** Errors, time-outs, "no food found" and Cancel before the result arrives don't count. Lab report photos never count. The counter is no longer "saved logs only". The exact wording is in [snap-confirm 6](snap-confirm.md#6-free-plan-counter-3-ai-logs-a-day) (Kataoka's PR #41); where they differ, build from that page.
- Errors and offline: [snap-confirm 7](snap-confirm.md#7-states).

## 12. Test cases (for Malik)

1. Open the check-in, close at once: nothing stored; Home still "3 questions", "Start check-in".
2. Tap one food chip, close with ✕: the chip is saved; Home "2 questions left", "Finish check-in"; reopen shows the chip on.
3. Food question 1 answered, question 2 untouched, Done: stored data has good groups for today and **no** limit-food answer (not "No"). Score: limit component unmeasured for the day.
4. Question 2 "Yes" with no chip: line "Tap the ones you had."; the card counts as answered only if question 1 is.
5. "None of these" then "Fish or seafood": "None of these" turns off.
6. Done with nothing answered: sheet stays open; the footer line changes; focus moves to it.
7. Sleep card shown, user never taps it, Done: last night's sleep is unmeasured (usual times not stored).
8. Mood "Very low": Need help does **not** open by itself; the "Need help?" link is visible before and after.
9. Quit mode, "I slipped": reply shown; Home status line and notifications unchanged.
10. Quit date tomorrow: no Smoke-free card; Home row count excludes it.
11. Edit after Done: reopen from the Check-in row; change the mood; toast "Changes saved."; Home still "Done".
12. Clear every answer after Done: Home back to "Start check-in".
13. Check-in at 00:30: all answers saved to the previous date (the day runs 04:00-03:59). Sheet open across 04:00 or 12:00: answers go to the day each card showed when it opened.
14. Airplane mode: all cards save; microphone shows the offline line; Home shows "Offline · will sync"; data syncs when back online.
15. Photo log with vegetables at lunch, then the check-in: Vegetables on with "From the meals you logged"; question 2 still unanswered.
16. Consent off: no Alcohol or Smoke-free card; answers stay on the phone (no sync request).
17. 200% text, AZ, 360 x 800: no truncation; faces as a vertical list; Done always visible; the footer line wraps.
18. Screen reader: no automatic scrolling; focus moves to the next card title after each single-answer card.
19. No red or amber anywhere (automated colour check), and no sensitive words in the toast or on the finished screen.
20. Opened at 08:00 with yesterday's Food unanswered: Food, Alcohol and Smoke-free say "yesterday", carry the "Yesterday · {date}" line and save to yesterday; Mood saves to today. Opened at 08:00 with yesterday's day cards already answered: only Mood (and Sleep) show; Home counts "1 question".
21. Morning user taps Done at 08:00, reopens at 18:00: today's day cards are there, unanswered; Home stays "Done".
22. Quit date is today, opened at 08:00: no "Smoke-free yesterday?" card.

## 13. Localisation

- Food chip icons and examples per language (Azerbaijani: dolma counts as vegetables, plov with white rice is neutral; Japanese: miso soup counts as soy and as very salty food, natto as soy).
- The AI test set includes the top 50 everyday dishes for each launch language ([PRD F4](../product/prd.md)).

## 14. Wireframes

[check-in-and-review.html](wireframes/check-in-and-review.html), section 1: check-in at 390 x 844 and 360 x 800, default and 200% text (C1-C6). They still show the old card title "Drinks today" and chip labels "Fish" and "Sweets"; this page wins. The confirm sheet in section 2 is replaced by [snap-confirm.html](wireframes/snap-confirm.html). The Today card states that come from this page ("2 questions left", "Finish check-in", "Done ›") are drawn in [home-score.html](wireframes/home-score.html).

## 15. Acceptance

- A tester aged 60+ completes a three-card check-in in under 30 seconds on first try.
- No untapped chip or unanswered question is ever stored as "no", "none" or zero (Malik's tests 3, 7 and 16).
- Closing the sheet never loses an answer that was tapped.
- No sensitive words in the toast, on the finished screen or in any notification.
- At 200% text, nothing on the check-in is truncated and Done is always visible.

## Changes for Sulaman

Everything that differs from the version you started from (the 28 Nov text of this page). Strings marked as changed go to Seima for AZ and JA.

**Behaviour**
1. **Autosave on tap.** Save each answer the moment it's tapped, with the check-in's local date. Closing (✕, swipe down, Android back) keeps answers. Previously the spec didn't say; please don't build a "discard on close".
2. **Answer model:** per question, store only what was tapped. No `false` rows for untapped chips. Food question 1 and question 2 are stored separately; an unanswered question 2 is "no answer", not "No". "Yes" on question 2 needs at least one chip to count.
3. **Pre-fill rules:** chips and drink answers from confirmed photo or voice logs count as answers; the sleep card's usual times do **not** (store nothing until "Yes" or changed times). A log without limit groups doesn't answer question 2.
4. **Done is never disabled.** Tapped with nothing answered: the footer line changes to "Answer any question to save it, or close to come back later." and gets focus.
5. **Check-in "done" state** for Home: Done tapped with 1+ answer, or every card answered. Partly answered and closed: "1 question left" / "N questions left" and the primary button "Finish check-in" (`home.today.finishCheckIn`, also day 1). Details in [Home: Today card](home-and-pillars.md#4-today-card).
6. **Footer line** counts every card shown, including Sleep and Smoke-free (ICU plural). Extras don't count.
7. **"Clear" button** on each answered card (new key `checkIn.clear`); clears that card to "not answered".
8. **Edit after Done:** reopen from the Check-in row on Home; extra line "You can change these until tomorrow morning." (morning window: "You can change these until 12:00."); toast "Changes saved." on Done (new keys `checkIn.editHint`, `checkIn.editHintMorning`, `checkIn.changesSaved`). Clearing everything returns Home to "Start check-in".
9. **Which day each card records (section 4.3, new).** The check-in day runs 04:00-03:59 (config `checkIn.dayStartsAt`). Mood and Sleep always record today. Food, Alcohol and Smoke-free are "day cards": opened 04:00-11:59 (config `checkIn.morningUntil`) with yesterday's day cards unanswered, they ask about and save to **yesterday**, with a "Yesterday · {date}" line above the card title; with yesterday's already answered, they are hidden in the morning. From 12:00 they ask about today. Store a `forDate` per answer, not per check-in. Five new keys for the yesterday wording (listed in 4.3).
10. **Auto-scroll:** not after each Food chip (only after question 2); never with a screen reader on (move focus instead).
11. **Card E** only from the quit date on.
12. **Consent off:** hide Alcohol and Smoke-free; keep answers on the phone, not synced.
13. **Offline:** the Alcohol card's microphone shows "Voice needs internet. Tap an answer instead." (new key `checkIn.drinks.voiceOffline`); everything else unchanged.
14. **Large text:** Alcohol answers as a 2 x 2 grid at 150%, a list at 200%; Yes / No pairs stacked at 200%; "Clear" under the title.
15. **AI counter:** the old line "Only saved photo and voice logs count" is gone. A free AI read counts when the server returns a result, even if the user discards it; errors, time-outs, "no food found" and Cancel before the result don't count; lab report photos never count (Kataoka, 29 Nov; snap-confirm 6 in PR #41).

**Header**
16. Sheet header: ✕ (start side), title "Check-in", the date under it.

**Copy (keys in the string inventory)**
17. `checkIn.drinks.title` "Drinks today" → **"Alcohol today"**.
18. `checkIn.food.question` "What did you have today?" → **"What did you eat today?"**
19. `checkIn.food.fish` "Fish" → **"Fish or seafood"**; `checkIn.food.sweets` "Sweets" → **"Sweets or pastries"** (also on the snap-confirm "Counts as" lines, which reuse these labels; I've told Kataoka).
20. `checkIn.food.fromPhotos` → **"From the meals you logged"**.
21. `checkIn.sleep.confirm` → **"Did you sleep from about {start} to {end}?"**; `fellAsleep` / `wokeUp` → "Fell asleep" / "Woke up".
22. `checkIn.mood.affectingQuestion` → **"What's affecting your mood?"**
23. New: `checkIn.food.limitHelper`, `checkIn.food.limitPick`, `checkIn.food.whatCounts` (the "What counts?" expander can come in a later PR), `checkIn.clear`, `checkIn.editHint`, `checkIn.changesSaved`, `checkIn.drinks.voiceOffline`, `checkIn.answered` ("{answered} of {total} answered", plural), `checkIn.nothingAnswered`.
24. Voice example: "Two beers with friends" → "2 beers with friends" (numerals rule).
25. Extras chip `checkIn.extras.water`: English stays "Water goal" (a number target, design foundations 4); take Seima's AZ "Gündəlik su" and JA 「水分補給」 (no "goal" word) from PR #43.

## Open questions

| # | Question | For |
|---|---|---|
| 1 | **Morning rule (section 4.3).** ~~Please confirm scope.~~ **Decided:** the rule is applied per card (Kataoka, team decisions below); the cut-off times (04:00 day start, 12:00 end of the morning window) stay config. Still open: should the weekly reminder text or the onboarding "Morning (8:00)" choice say that morning check-ins cover yesterday's food and drinks? | Seima |
| 2 | **Alcohol on days with no answer.** The weekly total uses the last 7 days (**decided:** today plus the 6 days before, in local time; team decisions below). If a drinker answers on 4 days, are the other 3 left out (and the total scaled), or is the week unmeasured below some number of answered days? Never read as 0 drinks | Dr. Fatima, Hirao |
| 3 | **Healthy oils.** "Healthy" is a claim, and sunflower oil (everyday in Azerbaijan) isn't in scoring 6.2's list (olive, rapeseed, sesame). Keep "Healthy oils" with "What counts?", or rename the chip "Olive or other plant oils" and widen the group? **Answered 2 Jan 2027 (Dr. Fatima), for team builds:** the chip names the oils, "Olive, rapeseed (canola) or sesame oil", and the group stays. Should sunflower oil count? The physician decides | Physician |
| 4 | **Japanese "3 or more" and question 2.** 「杯」 counts glasses, not 10 g drinks; and 「食べましたか」 doesn't fit sugary drinks | Seima |
| 5 | **Food chips renamed** ("Fish or seafood", "Sweets or pastries"). These labels are reused on the snap-confirm "Counts as" lines; please carry them over when you update snap-confirm | Kataoka |

## Team decisions

> **Kataoka, 29 Nov 2026: third round (check-in)**
> - **Onboarding screen 8 answers are day 1's check-in.** Mood (and drinks) answered there are stored as day 1's check-in answers and are not asked again that day (section 4.2; [onboarding T9](onboarding.md#team-decisions)).
> - **A food day needs both answers.** A food day counts only when both food questions are answered; a single answer is saved but not scored, and an unanswered question is never read as "No". *(Answered by Hirao, 31 Dec 2026: this is what scoring spec 4 means by "Both". It replaces "counts for its half".)*
> - **The morning rule applies per card** (section 4.3). Each of Food, Alcohol and Smoke-free looks only at its own answer for yesterday. Closes the scope part of open question 1.
> - **A drink found in a photo or voice log fills that day's Alcohol answer only after the user confirms the log** ("Looks right"); the card answer still wins ([snap-confirm 5.4 and 14](snap-confirm.md#14-team-decisions)).
> - **The 7-day window is today plus the 6 days before, in local time** (each answer's own local date, [scoring spec 2 and 8](../scoring/scoring-spec.md)). Used for drinks, food, steps and the smoke-free slip rule.
> - **Food answers are stored on `checkins`** (`good_groups`, `limit_answer`, `limit_groups`, as built in PRs #44 and #47); `food_days` holds the AI meal results; scoring prefers the check-in answer; `extras` is for non-food Extras only (Gunduz's model, [snap-confirm 14](snap-confirm.md#14-team-decisions)).
