# Onboarding

| | |
|---|---|
| Goal | First score and one action in under 2 minutes; correct consents; check-in habit started |
| Screens | 9, plus system permission dialogs |
| Related | [PRD F1](../product/prd.md), [scoring spec](../scoring/scoring-spec.md) |

## Rules
- A thin progress bar at the top shows the step (no "Step 3 of 9" text beyond screen 2, to avoid feeling long).
- Every question has a visible "Skip"; skipped items become "Areas to add". Only consent (screen 3) cannot be skipped if the user wants health data used.
- Back is always possible; answers are kept.
- One question per screen except screen 7 (four quick taps).
- No account until screen 9. Data stays on the device until sign-in.

## Screen 1: Welcome and your why
- **Language (team decision T7):** a language button at the top, end side, showing the current language in its own name ("English", "Azərbaycanca", 「日本語」). Tapping it opens a short list of the three languages; the choice applies at once, without restarting the app, and is kept in Me → Language and units. Default before any choice: the phone's language if it is English, Azerbaijani or Japanese, otherwise English. **The in-app choice always wins over the phone's language**, because iOS offers no Azerbaijani system language, so many Azerbaijani users run their phone in Russian, English or Turkish. Button at least 48 x 48 pt, screen reader label "Language: English".
- **Top:** app name and a calm illustration.
- **Title:** "Habits for a longer, healthier life"
- **Body:** "One score out of 100 for the habits research links to living well for longer, and one small step each week."
- **Question:** "What do you want to stay healthy for?" Multi-select chips: See my grandchildren grow up · Stay independent · Travel · More energy · Be there for my family · Something else (opens text or voice).
- **Primary:** "Continue". Secondary text link: "I already have an account" goes straight to sign-in (the same options as screen 9b: Apple, Google, email). After sign-in the user lands on Home with their account's data. Nothing on screens 2-9 is asked (team decision T6).
- **Why:** answers are not scored; they personalise later messages ("For your trips: a 20-minute walk today").

## Screen 2: Main focus
- **Title:** "What would you most like to improve?"
- **Single choice, large answer buttons:** More energy · Better sleep · Less stress · Fitness · Eating well · Quit smoking · Drink less · Not sure yet.
- Sets the first suggested focus (if measured) and the order of Areas to add.

## Screen 3: Your data, your choice
- **Title:** "Your health data stays yours"
- **Three short points with icons:**
  - "We use it only to build your score and suggestions."
  - "Never for ads. Never sold."
  - "You can delete everything at any time."
- **Consent block** (separate from terms): checkbox "I agree that To-the-100 may process my health information to calculate my score" with "Read more" (layered explanation: what data, where stored, how long, rights). Japan: APPI wording; EU: GDPR Art. 9 wording.
- **Primary:** "Connect Apple Health" (iOS) / "Connect Health Connect" (Android). Secondary: "Not now".
- **What counts as consent (team decision T4):** only the box ticked **and** the primary button tapped (the "agree" action). A ticked box followed by "Not now" is **not** consent: it is saved as "declined" and nothing from Health is read. The primary button is never disabled; tapping it unticked shows "Tick the box to connect Health." (wireframes recommendation 9).
- Then the system permission screen, requesting only: steps, workouts, exercise minutes, sleep, weight, height, date of birth, sex, wheelchair use, blood pressure, mindful minutes, VO2 max, State of Mind, alcohol (iOS).
- **States:**
  - Health Connect not installed (Android 13 and lower): "Install Health Connect to bring in your steps" with a Play Store button and "Skip".
  - Permission denied: "No problem. You can add things by hand, and connect later in Me."
  - No consent: the app still works for check-ins, but nothing from Health is read; show "You can turn this on later in Me". Screens 5 (tobacco), 6 (alcohol) and 7 (quick baseline) are **not shown**; the flow goes from screen 4 to screen 8 (team decision T3), which then shows its no-consent version (T8). They are asked once, straight after the user gives consent later (Me → Privacy and data), each with its usual Skip.
  - Not supported on this phone (Android without Health Connect, for example Huawei without Google services): founder decision 28, not supported in v1. Wording in [permissions 3.1](permissions.md#31-before-asking-is-health-connect-there); the user continues and adds steps and sleep by hand.
  - Every other permission state (Health Connect needs an update, cancelled twice, the Health Connect rationale screen, iOS read permissions that can't be checked): [permissions.md](permissions.md#3-health-connect-android).

## Screen 4: Confirm your profile
- Pre-filled from Health: birth year, sex, height, weight, wheelchair use. Missing fields show empty with a stepper or picker.
- Sex options: Female · Male · Prefer not to say ("We'll use averages for targets").
- Toggle: "Hide weight numbers from me" (default off).
- Short note: "We use these to set fair targets for your age."
- **Primary:** "Looks right".
- **Birth year skipped or left empty (team decision T5):** the app never guesses an age. Age-dependent targets use the general adult ranges in the scoring spec until the user adds a birth year in Me.

## Screen 5: Tobacco
- **Title:** "Do you use tobacco or nicotine?" with "Why we ask".
- **"Why we ask" text (founder decision 35, Dr. Fatima's wording):** "Not using tobacco or nicotine is one of the habits linked to a longer, healthier life. Your answer sets your Smoke-free area and is never shared with your buddies or family." (`onboarding.tobacco.whyWeAskBody`; AZ and JA by Seima, re-checked by Dr. Fatima.)
- **Answers:** Never · I used to · Yes.
- "I used to" → follow-up on the same screen: "When did you stop?" Less than 1 year · 1-5 years · 5-15 years · More than 15 years.
- "Yes" → follow-up: "Which ones?" (multi): Cigarettes · Vape · Hookah · Heated tobacco · Cigars or pipe; then "Roughly how many a day?" stepper. Then a gentle offer: "Want to try a quit plan later? We can help." (Yes, later / No).
- Extra question for everyone: "Does anyone smoke inside your home?" Yes · No.

## Screen 6: Alcohol
- **Title:** "Do you drink alcohol?" with "Why we ask".
- **"Why we ask" text (founder decision 35, Dr. Fatima's wording):** "Drinking little or no alcohol is one of the habits linked to a longer, healthier life. Your answer sets your Alcohol area and is never shared with your buddies or family." (`onboarding.alcohol.whyWeAskBody`; AZ and JA by Seima, re-checked by Dr. Fatima. No MHLW 40/20 g figures, decision 31.)
- **Answers:** No or rarely · Yes.
- "Yes" → three AUDIT-C questions, one at a time on the same screen, with local drink pictures explaining one drink.
- "No or rarely" → no follow-up and no questions about why.

## Screen 7: Quick baseline
- **Title:** "Four quick questions"
- Each with a "Not sure" option:
  1. "On how many days a week do you eat vegetables?" 0-2 · 3-5 · 6-7
  2. "How many people could you count on if you had a problem?" 0 · 1-2 · 3-5 · 6+ (Dr. Fatima F4, the same wording as the weekly review)
  3. "How many days a week do you do strength exercise?" 0 · 1 · 2+
  4. "Do you know your blood pressure from the last year?" Yes · Roughly · No
- Answers seed Food, Family and friends, Fitness and Health numbers as described in the scoring spec. "No" or "Not sure" becomes an item in Areas to add.

## Screen 8: First check-in and first score
- **Part 1 (same screen):** "How do you feel today?" five labelled faces; drinkers also see the drinks question.
- **Part 2 (after tapping Continue):** the first score reveal.
  - Score ring with the number, or "Building your score · X of 11 areas measured" if fewer than 6.
  - "What we know so far": 2-3 lines ("Smoke-free: Great · Sleep: Good · Activity: from your steps").
  - "Your first step this week": one action from the weakest measured area, with "Make it my focus".
- Reduced motion: no counting animation.
- **Day 1's check-in (team decision T9):** the mood and drinks answered in Part 1 are saved as day 1's check-in answers, with the date they were given. They are not asked again that day; Home shows only the cards still unanswered ([daily check-in 4.2](daily-check-in.md#42-when-the-check-in-is-done)).
- **Without health-data consent (team decision T8):** Part 1 is skipped: **no mood question** and no drinks question (both are health data). Part 2 shows no ring, no number and no "X of 11":
  - Title: "Turn on health information to see your score"
  - Body: "Your score needs your OK to use your health information. You can give it now, or later in Me."
  - Primary: "Turn on health information" (opens the screen 3 consent block; consent needs the agree action, T4). After consent the user goes through screens 5-7, then the normal screen 8.
  - Secondary: "Not now" goes to screen 9. It is a real secondary button, fully visible and the same size as the primary (same height and width, at least 48 pt, text at full contrast), with only a secondary style to tell them apart. It is never faint text or a small link (Dr. Fatima: declining must be as easy as agreeing).
  - No "What we know so far" and no first step (nothing is measured). Strings for Seima; health wording check by Dr. Fatima.

## Screen 9: Your rhythm and save your score
- "When should we check in?" Morning (8:00) · Evening (20:00) · Pick a time.
- "Weekly review day" Sat · Sun · Mon (default from local weekend).
  - Under the day buttons, secondary text: "We'll remind you at {time} that day. You can change this in Me." (`onboarding.rhythm.reviewDayHelper`, **new**; `{time}` is the default 18:00 in the locale's time format). It tells people about the second reminder before the permission line below. Dr. Fatima asked for it (PR #245 review); Seima does AZ and JA.
- "Lock the app?" toggle (Face ID / fingerprint / PIN).
- Then the system notification permission, with the line above it: "Only the reminders you choose. The text stays neutral, with nothing personal on your lock screen." (`onboarding.rhythm.notificationsPrimer`; Dr. Fatima's approved line, team decision T-RS7, RF-10, 6 Dec 2026. It replaces "At most 1 gentle reminder a day…", which wasn't true: on review day the check-in and the weekly review reminders can both come. The scheduling doesn't change.)
- **Save your score:** Continue with Apple · Continue with Google · Use email. Small text under the buttons: the storage line **for the user's market** (team decision T-RS8, RF-09, 6 Dec 2026; Dr. Fatima's [ruling 2.2](../compliance/review-sprint-rulings-2026-12-06.md#22-rf-09-storage-line-for-the-azerbaijan-market)):

  | Market | Line | Key |
  |---|---|---|
  | Azerbaijan (`az`) | "Your data is encrypted." (signed by Dr. Fatima) | `onboarding.save.storageNoteAz` (**new**) |
  | Every other market | "Your data is stored in the EU and encrypted." (unchanged) | `onboarding.save.storageNote` (exists) |

  - **Choose by market, not by app language.** Use the same market the consent screen uses (`consentMarketFor(region)`, as in `ConsentStep`). Someone in Azerbaijan who reads the app in English or Japanese sees "Your data is encrypted." in that language, so the key needs EN, AZ and JA text.
  - The Azerbaijan line names no place until counsel answers. Then it names the real place, and Dr. Fatima signs the new line (counsel, founder decision 30).
  - "Stored in the EU" stays only while it is true for that market. Hirao confirms where each market's data is held, and that encryption holds on the phone and the server, before the first external build. If a market's data is not in the EU, that market gets its own line too.
  - Same size, place and style for both lines. Nothing else on the screen changes.
  - Seima writes the AZ and JA text (for AZ, the current line without the place, for example "Məlumatlarınız şifrələnmiş şəkildə saxlanılır."); Dr. Fatima checks it. Test ID (**new**, the line has none today): `onboarding.save.storage` on whichever line shows (not the key's name: a test ID may not equal a translation key, e2e 3). Malik's check: Azerbaijan market with the app in English shows "Your data is encrypted."; any other market shows the EU line.
- After sign-in: land on Home. **No free-month offer or paywall appears after sign-in** (founder decision 26). The store's 1-month trial is offered only where the paywall opens ([paywall 3](paywall.md#3-when-the-paywall-appears)).

## Later in the app (not onboarding)
- "Your typical day" (sitting, on feet, physical work, shift or night, not working): asked in the first weekly review (step 2). The first review is skipped if the review day is onboarding day 1 or 2 ([weekly review](weekly-review.md#first-review-and-baseline-days)).
- Invite a buddy: suggested on Home's Family card after day 3.

## Metrics (own database, neutral event names)
Drop-off per screen; time to first score; share completing screen 3 consent; share connecting Health; share finishing the first check-in.

## Team decisions

> **Kataoka, 29 Nov 2026: onboarding settlements** (applied to PR #29 by Sulaman; the founder did not overrule them).
> - **T1. Founder decisions that touch onboarding:** no free-month offer after sign-in (26); phones without Health Connect get the "not supported" message and continue by hand (28).
> - **T2. Family tab name:** AZ "Yaxınlar", JA 「家族」 (resolves native review batch 1, row 4, and glossary G37). Shown in onboarding only if a screen names the tab.
> - **T3. Consent declined:** tobacco, alcohol and quick baseline (screens 5-7) are not asked until after health-data consent. Without consent there is no score, so asking these first would collect sensitive answers we can't use.
> - **T4. Consent needs the agree action:** ticked box + primary button = consent. Ticked box + "Not now" = declined. One clear action for one clear consent (GDPR Art. 9, APPI).
> - **T5. Skipped birth year:** no guessed age; general adult ranges until the user adds it.
> - **T6. "I already have an account":** goes straight to sign-in.
> - ~~Still open: what screen 8 shows without consent, and whether the mood question is asked.~~ Decided in T8 below.

> **Kataoka, 29 Nov 2026: second round**
> - **T7. In-app language first:** the language the user picks in the app wins over the phone's language; the choice is offered on screen 1 and kept in Me → Language and units. iOS has no Azerbaijani system language, so following the phone alone would lock many Azerbaijani users out of Azerbaijani. Sulaman: `apps/mobile/src/i18n.ts` reads the saved choice before the device language; Malik: the language flows in `docs/qa/e2e.md` switch language in the app.
> - **T8. Screen 8 without consent:** no mood or drinks question, and "Turn on health information to see your score" with "Turn on health information" and "Not now" instead of the reveal. Mood and drinks are health data, and without consent there is no score to show them in. Closes the open point from the first round (Halimat, Dr. Fatima).

> **Founder decision 35, 29 Nov 2026: "Why we ask" texts.** Dr. Fatima's English wording for tobacco and alcohol (screens 5 and 6 above, [crisis and paywall review 6.3](../compliance/crisis-and-paywall-review.md)) replaces the texts in the app now. Order: Seima puts the English into `en.ts` and localises AZ and JA (native review batch 2 rows 90 and 110), then Dr. Fatima re-checks AZ and JA before the native reviewers see them.

> **Kataoka, 29 Nov 2026: third round**
> - **T9. Screen 8 answers are day 1's check-in.** Mood (and drinks for drinkers) from screen 8 count as day 1's check-in answers; we don't ask the same question twice on the first day. Home's Today card on day 1 then shows "1 question left" (or the number still unanswered) and "Finish check-in", as [daily check-in 4.2](daily-check-in.md#42-when-the-check-in-is-done) already says.
