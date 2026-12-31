# Our three alcohol questions (2f)

| | |
|---|---|
| Status | **Pictures approved by the founder** on 27 Dec 2026 (decision 98); spec by Halimat. Team builds only until the physician, the mental-health advisor and counsel have signed |
| Words and rules | [Dr. Fatima, 27 Dec 2026](../compliance/alcohol-questions-2026-12-27.md). She decides the words and when the safety note shows. This page says where things stand on the screen. If they disagree, her page wins |
| Pictures | [alcohol-1.html](step2-2026-12-27/alcohol-1.html) (1 to 5), [alcohol-2.html](step2-2026-12-27/alcohol-2.html) (6 to 10), light and dark. [alcohol-fit-check.html](step2-2026-12-27/alcohol-fit-check.html): length test for the team, 360 wide |
| Related | [Onboarding 6](onboarding.md#screen-6-alcohol), [Profile 7.4](profile.md#74-alcohol), [area detail D2](pillar-detail.md#3-area-detail-layout), [focus detail C2](focus-detail.md#4-layout), [check-in card C](daily-check-in.md#card-c-alcohol-drinkers-only) |

## 1. Where the questions are

| Place | How |
|---|---|
| **Setup, screen 6** | "Yes", then "Continue": the three questions, one page each. "No or rarely", or Skip on the first page: straight to screen 7, as today |
| **Me → Profile → Alcohol** | Three rows under "Yes" (3) |
| **`/add/alcohol`** (Areas to add) | "Yes" saves, and the same screen then shows the three rows, all "—". Back closes. "No or rarely" saves and closes, as today |

- Someone who said "Yes" before the questions existed finds them in Profile. Nothing on Home and no reminder asks for them.
- Only while health information is on. Without the health agreement setup doesn't show screen 6 at all.

## 2. A question page in setup

From top to bottom:

1. Back · Skip, and the progress bar. The bar stays at step 6 for all three.
2. The question, as the title.
3. The line that starts "These answers don't change your score.": **on the first page, and on page 2 or 3 if setup reopens there** after the app was closed (Dr. Fatima, 27 Dec 2026). So it is always on the first of these pages the person sees in a visit. After setup reopens, it can show again when the person goes Back. That is fine.
4. **The safety note**, secondary text, on all three pages. It is there when the page opens and always **above the answers**, so nobody reaches an answer without passing it, also at large text.
5. **Questions 2 and 3:** the drink-size line, "See drink sizes" (opens in place), and "If you're between two answers, choose the higher one."
6. The answers.
7. "Continue", pinned below 150% text.

**Answers**

| Question | Below 150% text | From 150% |
|---|---|---|
| 1, nine answers | "Less than 1" over the full width; the numbers in four columns, 1 · 2 · 3 · 4 / 5 · 6 · 7; "Not sure" over the full width | One column |
| 2, six answers | Two columns | One column |
| 3, seven answers | Two columns; "Not sure" alone in the last row | One column |

- Why columns on question 1: nine answers in one list are about 530 pt high, and the last ones would be below the screen. This way they are about 230 pt. Only numbers are in narrow buttons; the two answers with words have the full width, because "Əmin deyiləm" doesn't fit in a third of a 360 pt screen. The order is the same at every text size and for the screen reader.
- Every answer is at least 52 pt high and has its circle from the start, so nothing moves when it is ticked. Long answers wrap to two lines; the answers in one row are then equally high. Words are never shortened.
- **Nothing leaves its button.** Questions 2 and 3 go to one column as soon as one word doesn't fit in half the width. In Japanese at 360 wide that is already the next text size above normal ("わかりません").
- Japanese answers break only between words: 「1ドリンク / 以下」, 「4〜5 / ドリンク」, never inside ドリンク (fixed by hand, like the other Japanese lines).
- **The three titles in Japanese** break only between words too, on the pages and in the rows of section 3: 「ふだんの / 1週間で、」, never 「飲 / む」 (Halimat, 28 Dec 2026). For drawing only: screen readers get the plain text.
- **The three titles grow to 150% at most,** in all three languages, like the other long titles (`longTitleMaxFontSizeMultiplier`; Halimat, 28 Dec 2026). Otherwise 「過去4週間で、」 wouldn't fit on one line at the largest text.
- **Narrow phones:** on question 3 in Azerbaijani and Japanese at 360 x 800, "Not sure" is partly under the bottom bar and needs a small scroll. That is fine: the bar with Continue is always there, the half-visible button shows that there is more, and the safety note stays above the answers.
- Nothing is chosen in advance. "Not sure" looks like the others.
- **Continue** goes on with or without an answer. **Skip** goes to the next question and saves this one as not answered. Back keeps the answers.
- After the third page: screen 7. No result, no total, no thanks.

## 3. Changing and removing

**Profile → Alcohol**, with "Yes" saved: under the two answers, and under the safety note when it applies, a card with three rows. Each row is the full question with the saved answer under it, or "—". A tap opens that question.

- The question page has Back and no Skip. It shows the line, the safety note and the drink sizes as in setup, and the saved answer ticked. A tap on an answer saves and closes, as for Sex.
- **"Clear"** (`common.clear`) under the answers, only when one is saved: it clears at once, closes, and the row shows "—". A cleared answer counts as not answered, so "An alcohol-free day" isn't offered (Dr. Fatima). No window: it is one tap to answer again.
- **"Yes" chosen now:** saves and stays on the page, and the three rows appear. Before, it closed.
- **"No or rarely":** saves and closes, as today, and **deletes the three answers** in the same save (Dr. Fatima, section 5). The safety note was already on the page if it applied. Known limit with a second phone that is offline: RF-246 (Dr. Fatima, section 5).
- **The three answers count only while the alcohol answer is "Yes".** With any other answer, or none, the app ignores them everywhere: no rows, no safety note and no blocked idea because of them. This matters with two phones: one that was offline can still send its three answers after the other phone saved "No or rarely" (Hirao, 27 Dec 2026). **So they don't stay saved either:** if the alcohol answer isn't "Yes" after a complete pull, the app deletes any of the three that are still saved, and the delete goes to the account and the other phones.
- "Delete my health information" removes them too.
- The Alcohol row in Profile still says only "Yes" or "No or rarely".
- Not saved: "That wasn't saved. Try again." (`common.saveError`), and the old answer stays.

## 4. The safety note on the other pages

| Page | Where on the page |
|---|---|
| Alcohol page | Under "Your next step", as today |
| Focus page of "An alcohol-free day" | Under the name of the idea, as today |
| "Do you drink alcohol?" in Profile and `/add/alcohol` | Under the two answers, as today; above the three rows |

When it shows is in [her table](../compliance/alcohol-questions-2026-12-27.md#2-the-safety-note-wording-unchanged). The page never says which answer brought it up. No colour, icon or window. In picture 6 it comes from the saved answers: the page shows only 5 days with an answer, so the logged drinks alone wouldn't bring it up.

## 5. Drink sizes

One size per line, in place of the two lines with dots: the drink at the start, the amount at the end. First "1 drink (about 10 g of alcohol)" with three lines, then "Common sizes" with five (Japanese: five and seven), then the line about stronger drinks. If both sides don't fit on one line, the end goes under the start. From 150% text always. A number and its "ml" stay together (no-break space).

- The same list in the check-in, the weekly review's "Any days we missed?" and questions 2 and 3: one component.
- **How the lists are stored** (Halimat, 27 Dec 2026): each list stays **one text**, under the keys it has today, `oneDrinkExamples` and `containerCounts`. One size per line, with "|" between drink and amount: "Beer (5%) | 250 ml". The app splits the text and never shows the "|". So English and Azerbaijani can have 3 and 5 lines and Japanese 5 and 7, no text is empty, and the drinks stay in the text files, where the checks and reviewers see them. A test for each language: every line has exactly one "|" and words on both sides. The number of lines is free. Dr. Fatima's words don't change; Azerbaijani and Japanese keep their own drinks ([Seima](../localisation/step2-alcohol-strings.md#3-drink-sizes)).
- **The order stays, with no extra space, also when the screen ends exactly between two lines** (Halimat, 27 Dec 2026): the length test shows the open list alone, but in the app it opens lower on the page, so the edge falls elsewhere, and people scroll past the whole list to reach the answers.
- The screen reader reads each size as one element, without the "|": "Beer (5%), 250 ml".
- Pictures of the sizes come in step 3 (3e).

## 6. Large text and screen reader

- From 150%: one column, "Continue" scrolls with the page. Everything wraps.
- Order: Back, Skip, question, line, **safety note**, sizes, answers, Continue. In Profile's "Do you drink alcohol?" the note is read with the question, before the answers, as today.
- Answers are one group: "3, radio button, 4 of 9". On question 1 the numbers have no unit, so the group's name is the question.
- Row in Profile: question, answer, button. Not answered: "{question}, not added yet, button" (`profile.rowEmptyA11y`).

**Test IDs.** Setup: `onboarding.alcohol.days`, `.usual`, `.most`, each with `.continue`, `.skip`, `.caution`, `.sizes`, `.answer.<value>`. Profile: `me.alcohol.days`, `.usual`, `.most` for the rows; the pages `me.alcohol.days.screen` and so on, with `.answer.<value>`, `.caution`, `.sizes`, `.clear`. Areas to add: the same with `area.add.alcoholDays`, `area.add.alcoholUsual` and `area.add.alcoholMost`, so `area.add.alcoholDays.answer.2` (Halimat, 28 Dec 2026: at most five parts). Values: `lessThan1`, `1` to `7`, `notSure`; `none`, `upTo1`, `2`, `3`, `4to5`, `6plus`, `notSure`. The reserved `.auditC` in `docs/qa/e2e.md` goes.

## 7. Decided

**One page for each question, as drawn** (founder, 27 Dec 2026, decision 98). One thing at a time, and each fits on a normal screen at the usual text size. The trade-off: the safety note is there three times in a row.

Decided 27 Dec 2026 (Dr. Fatima): she approved the pictures; the "These answers don't change your score…" line as in section 2, and on each page in Profile; a cleared answer counts as not answered.

## 8. Tests (Malik)

1. Setup, "Yes": three pages, nothing ticked, the note above the answers on each. Skip on all three: screen 7, three times "—" in Profile.
2. "No or rarely", or Skip on "Do you drink alcohol?": no questions.
3. Any answers: the score, its text and the first step are the same as without them, except that "An alcohol-free day" is never offered because of them.
4. Profile: change, Clear, then "No or rarely". The three answers are gone from the phone, the account and the export. The same when another phone sends its answers later (test 7). Not when "Yes" is chosen again before the other phone sends them (RF-246).
5. 6 or 7 days, or a heavy day (for each answer about sex): the note on the Alcohol page and in Profile before the first tap. "Not sure" alone: not on those two; on the focus page of "An alcohol-free day" it shows.
6. EN, AZ and JA at 100%, the next size up, 145% and 200% on 360 x 800: no word cut, broken or outside its button, the note above the first answer. Close the app on page 2 and on page 3: setup reopens there with the "These answers…" line. At 100% on an iPhone 17 every answer of question 1 is visible without scrolling.
7. Two phones: phone B is offline and has 6 days saved. Phone A saves "No or rarely". B comes online: on both phones no rows and no safety note because of the three answers. After both have synced, the three answers are gone from both phones, the account and the export. A "Yes" on phone A before B comes online is the known limit RF-246: B's answers count again.
8. Preview and production builds refuse until the physician, the mental-health advisor, counsel and both native reviewers have signed, and RF-246 is fixed.
