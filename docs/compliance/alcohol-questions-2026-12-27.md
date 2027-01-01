# Our three alcohol questions (2f): words and rules, 27 Dec 2026 (Dr. Fatima)

| | |
|---|---|
| Founder | 27 Dec 2026: yes, build our own three questions. The monthly wellbeing questions stay off |
| Status | English signed for **team builds only**. Preview and production builds refuse until the physician (limits and note), the mental-health advisor (tone) and counsel (licence) have signed |
| Replaces | The question wording in [licence requests 6.2](licence-requests.md#62-audit-c) |
| Basis | Read from the specs and the code. Nothing was run |

**This is guidance, not legal or medical advice.**

## 1. The questions: English, signed

Asked only after "Yes" to "Do you drink alcohol?", and only while health information is on.

**Above the questions:** "These answers don't change your score. They help us leave out ideas that may not suit you. You can skip any question."
- **In setup:** on the first of the three pages. If setup opens again on page 2 or 3 after the app was closed, it shows on that page too.
- **In Profile and Areas to add:** on every question page, because each one opens alone.

| # | Question | Answers |
|---|---|---|
| 1 | In a usual week, on how many days do you drink alcohol? | Less than 1 · 1 · 2 · 3 · 4 · 5 · 6 · 7 · Not sure |
| 2 | On a day with alcohol, about how much do you have? | 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure |
| 3 | In the last 4 weeks, what was the most you had in one day? | No alcohol · 1 drink or less · 2 drinks · 3 drinks · 4 or 5 drinks · 6 or more drinks · Not sure |

**With questions 2 and 3, above the answers:** the drink-size line and "See drink sizes" (section 4), then: "If you're between two answers, choose the higher one."

**Why question 3 changed.** The earlier draft asked "did you have a day with 6 (or 4) or more drinks?". That shows a limit, and the number depends on the person's sex. The new question shows no limit, and stays right if the person later corrects their sex in Profile.

**Rules**
- No answer is chosen in advance. "Not sure" looks like any other answer. A skipped question is saved as not answered, never as 0.
- After the last answer the app only goes on. No total, result, label, colour, comparison, praise or "thank you for being honest".
- Never called AUDIT, a test, a screening or "validated".
- The person can change or clear each answer in Profile. A cleared answer counts as not answered. The Profile row still says only "Yes" or "No or rarely", never an amount. No reminder asks for the answers.
- They are never used for the score, "Why my score moved", sharing, notifications or AI.

**Not a copy of AUDIT-C.** Different questions, periods and answers, and no points. AUDIT-C asks how often in ranges from "never" to "four or more times a week", groups amounts as 1 or 2, 3 or 4, 5 or 6, and asks how often someone has six or more. Whether ours are free of licence problems is for **(counsel)**.

## 2. The safety note: wording unchanged

`focusDetail.alcoholCaution`: **"If you drink every day, talk to a doctor before stopping or cutting down suddenly, even for a day."** Plain text, not red, no icon, no window.

**A heavy day** means that answer 2 or answer 3 reaches the limit in [scoring spec 6.8](../scoring/scoring-spec.md): "6 or more" for men; "4 or 5" or "6 or more" for women, "prefer not to say" and no answer about sex. The app never shows this limit or these words **(physician)**.

| Screen | When the note shows |
|---|---|
| **The three questions**, in setup, Profile and Areas to add | **Always, to everyone who sees them,** from the start and before any tap. If the questions come one at a time, on each of them. It never appears because of an answer, so it isn't a result |
| **"Do you drink alcohol?"** in Profile and Areas to add | From the start, when there were drinks on 6 or 7 of today and the 6 days before (as today), **or** the saved answers say 6 or 7 days, or a heavy day |
| **"Do you drink alcohol?"** in setup | Not shown |
| **Alcohol page** | The same condition as the row above. Also always while health information is off (as today). Never only because of "Not sure" or a missing answer |
| **Focus page of "An alcohol-free day"** | Whenever the idea wouldn't be offered now (section 3) |

Nowhere else: not on Home, in the check-in, in notifications or in the weekly review.

## 3. When "An alcohol-free day" may be offered

All of today's conditions stay ([23 Dec, 2](rulings-2026-12-23.md#2-rf-146-an-alcohol-free-day-and-the-safety-note)). The answers can only block the idea, never allow it. It is also blocked when any of these is true:
- question 1 is 6 or 7;
- there is a heavy day;
- any of the three is "Not sure" or not answered. This includes everyone who said "Yes" before these questions existed.

The other two ideas ("Choose a smaller glass", "A glass of water between drinks") don't change. An idea that is already the week's focus stays, as today.

**Change from my ruling of 26 Dec:** an amount in question 2 that reaches the limit now counts as a heavy day, so the note also shows on the Alcohol page. The new answers are exact enough for that, and it is the safer choice.

## 4. Drink sizes in words: English, signed

| Key | English |
|---|---|
| `checkIn.drinks.helper` | 1 drink is about a small beer (250 ml), a small glass of wine (100 ml) or a small shot of spirits (30 ml). |
| `checkIn.drinks.sizesLink` | See drink sizes (unchanged) |
| `checkIn.drinks.oneDrinkTitle` | 1 drink (about 10 g of alcohol) (unchanged) |
| `checkIn.drinks.oneDrinkExamples` | Beer (5%): 250 ml · Wine (12%): 100 ml · Spirits (40%), such as vodka or whisky: 30 ml |
| `checkIn.drinks.containersTitle` | Common sizes (unchanged) |
| `checkIn.drinks.containerCounts` | Can of beer (330 ml): about 1.3 drinks · Large beer (500 ml): about 2 drinks · Glass of wine (150 ml): about 1.4 drinks · Bottle of wine (750 ml): about 7 drinks · Large shot of spirits (50 ml): about 1.6 drinks |
| new, last line | Stronger drinks count for more. A cocktail can be more than 1 drink. |

- Better as one size per line than with dots; Halimat decides.
- Worked out as ml × strength × 0.789 ÷ 10, with the rounding of [snap-confirm 5.1](../design/snap-confirm.md#51-drink-count). The check-in's drinks card uses the same words.
- Azerbaijani and Japanese keep their own local drinks and sizes (glossary G52). Seima adds the new last line, and I check the meaning.
- **AZ and JA approved for meaning (27 Dec 2026):** questions, answers and sizes, in [Seima's file](../localisation/step2-alcohol-strings.md). Decided there: Japanese gets two wine lines, and a 350 ml can of chuhai at 7% shows "about 2", as the app's rounding does. The native review is still needed.

## 5. Saving and deleting

- With a valid health agreement only: on the phone and in the account, with the time they were last saved, in the export, and removed with "Delete my health information" and with the account.
- **The saved time isn't reliably the day the person answered.** The phone first saves its own time. When the answer reaches the account, the account sets the time it arrived, and the phone then takes over that time. So it can be later than the answer, and a wrong phone clock can make the phone's own time wrong. Accepted (27 Dec 2026): the app doesn't use the day, so we don't save it. Never show or describe this time as the day of the answer. If a later rule needs the day, for example answers that run out, it needs its own field first.
- Save the chosen answer, never "heavy day" or any other conclusion. The app works that out when it needs it.
- Changing "Yes" to "No or rarely" deletes the three answers in the same save, everywhere. The person has seen the note on that screen first, and logged drinks still bring it up on the Alcohol page.
- **After a sync:** a phone that was offline can upload its three answers later. So if the alcohol answer isn't "Yes" after a complete sync, the app deletes any of the three answers that are still saved, on the phone and in the account. Only after a complete sync: on a new phone, the "Yes" may not have arrived yet.
- **Known limit, accepted for team builds only (31 Dec 2026, RF-246):** if one phone says "No or rarely" and then "Yes" again while another is offline with unsent answers, those answers can count again and replace newer ones. They never change the score, and the person can change or clear them in Profile. To be solved before anyone outside the team can use accounts: an answer from before the latest "No or rarely" must never count again.
- In the export: the question, the chosen answer and the technical details every saved row has, such as the time it was last saved. Never "heavy day" or any other conclusion.
- When storage is built, [compliance 3.4](compliance.md) gets a row.

## 6. Before anyone outside the team

| Who | What |
|---|---|
| Physician | The heavy-day limits; 6 or 7 days; the note and where it shows; not showing it on the first setup question; deleting the answers after "No or rarely"; **may the answers count without an end date?** Question 3 is about the last 4 weeks, and an old low answer no longer holds the idea back. If they should run out, we save the day of the answer and ask again |
| Mental-health advisor | The tone of the questions and of the line above them |
| Counsel | The licence point. **The health agreement says "to calculate my score", but these answers don't do that:** does it need another purpose line? Is each of the three answers necessary? |
| Native reviewers | All AZ and JA |

Sources: AUDIT-C wording and answers, [AHRQ copy](https://integrationacademy.ahrq.gov/sites/default/files/2020-07/AUDIT-C.pdf) and [UNC record](https://sabi.unc.edu/search/details/543), seen only as a search summary on 27 Dec 2026 **(verify)**; [AUDIT FAQ](https://auditscreen.org/about/faqs/): no permission needed for non-commercial use, commercial use not addressed. The risk of stopping suddenly: sources in [rulings 5.5](self-harm-sheet-rulings-2026-12-04.md#55-sign-off-the-alcohol-safety-note-english-d4-english-rf-14-12-dec-2026).
