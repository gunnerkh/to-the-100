# How to hire and brief two native reviewers (Azerbaijani and Japanese)

| | |
|---|---|
| Owner | Seima (localisation) prepares the material; Kataoka (PM) runs the hiring and the contracts |
| Last updated | 29 November 2026 |
| Status | The founder approved the budget for two reviewers (one AZ, one JA) |
| Related | [Native review batch 1](native-review-batch-1.md) (reviewer brief, section 1), [batch 2](native-review-batch-2.md), [check-in strings](check-in-strings.md) (next batch), [glossary](../process/glossary.md) (workflow, section 17) |

We need one person per language who reads our app text as a 40-70-year-old user would and tells us where it sounds translated, stiff, unclear or judging. One person per language keeps the voice consistent; a backup is welcome but not needed for batches 1 and 2.

---

## 1. What to look for

**Must have**
- **Native speaker** who grew up and was educated in the language and uses it every day now. AZ: modern standard Azerbaijani in Latin script, ideally living in Azerbaijan. JA: living in Japan or recently returned.
- **UX or marketing copy experience**: app, website or consumer product text. Legal, technical or literary translation alone is not enough: we need someone who can make a 2-word button sound natural.
- **Good written English**, because every source string and comment is in English.
- **Can explain a choice in one line** ("'normada' is natural but it's a banned word; 'aralıqda' works").
- **Can use a test build** on their own iPhone or Android phone (for the second, on-screen pass).

**Strongly preferred**
- Ear for how older people talk and want to be addressed. AZ: the **Siz** form without bureaucratic heaviness. JA: polite です/ます without stiff keigo (think a kind pharmacist).
- Health, wellness, pharmacy or insurance content (they'll recognise wording that sounds medical).
- AZ: spots **Turkish forms and Russian calques** (sağlık, mutlu, "100 üzərindən", "onlar" for things). JA: knows the iOS and Android Japanese UI words (ヘルスケア, 設定, 通知).

**Red flags**
- Rewrites everything, or changes nothing.
- Pastes our text into a public machine translation or AI tool (confidential, unreleased product).
- Removes or changes `{placeholders}`, or adds suffixes to them (AZ).
- JA answers full of 「！」 or heavy keigo; AZ answers in the **sen** form.

**Where to look:** translator directories (for example ProZ.com), freelance marketplaces, a small localisation agency that assigns **one named linguist** (not a rotating pool), the Japan Translation Federation member directory, translation and philology departments at universities in Baku, and referrals from people we know in each country. Shortlist 3-4 people per language.

---

## 2. Paid test task (20 strings, about 1.5-2 hours)

Pay the test at the full hourly rate, whether or not we hire the person. Send it **before** they see batch 1 or 2, because those files contain the fixes.

**What they get:** the brief from [batch 1, section 1](native-review-batch-1.md#1-brief-for-the-reviewers), the glossary "Rules that apply to every term" table, and a 20-row table in the batch format (key, English, their language, context, flags). They are told: "This is a draft. Some rows are fine and some have mistakes. Comment as you would on the real job."

**What's in it:** 20 rows from batches 1 and 2, the same rows for both languages. In 6 AZ rows and 5 JA rows, Seima puts back the **old text from before our fixes** (known mistakes). Candidates don't know how many.

| # | Source row | Why it's in the test | Old text used (known mistake) |
|---|---|---|---|
| 1 | B1 105 `checkIn.sleep.rested` | Calque risk in a short question | — |
| 2 | B1 113 `checkIn.food.limitQuestion` | Must not sound like a telling-off | — |
| 3 | B1 115 `checkIn.smokeFree.slippedReply` | HW, no guilt | — |
| 4 | B1 116 `checkIn.done.toast` | Tone of a short goodbye | — |
| 5 | B1 124 `home.score.baseline` | AZ ordinal on a number (ICU `selectordinal`) | — |
| 6 | B1 131 `pillar.healthNumbers.targetRange` | HW; AZ "norma" / JA 基準値 trap | — |
| 7 | B1 143 `needHelp.title` | HW, crisis tone | — |
| 8 | B1 148 `notifications.checkIn.body` | Lock screen, inviting not nagging | — |
| 9 | B1 157 `notifications.plan.freeMonthEnds` | AZ date placeholder | — |
| 10 | B2 25 `checkIn.drinks.title` | Clear that it's alcohol | AZ "Bu gün spirtli içkilər" |
| 11 | B2 28 `checkIn.drinks.helper` | HW, drink sizes | AZ "bir qədəh araq"; JA 「ビール小1缶」 |
| 12 | B2 35 `onboarding.welcome.body` | First impression | AZ "100 üzərindən", "bir kiçik addım"; JA 「研究で健康で長生き」 |
| 13 | B2 45 `onboarding.mainFocus.title` | Everyday vs work words | JA 「改善したい」 |
| 14 | B2 55 `onboarding.consent.pointUse` | Consent clarity | AZ "tövsiyələrinizi" (Do-not-use word) |
| 15 | B2 76 `onboarding.profile.note` | Reserved glossary words | AZ "hədəf"; JA 「目標」 |
| 16 | B2 81 `onboarding.profile.sexNotSay` | Calque and bluntness | AZ "Deməmək üstünlüyü"; JA 「答えない」 |
| 17 | B2 90 `onboarding.tobacco.whyWeAskBody` | HW, back-translation | — |
| 18 | B2 119 `onboarding.baseline.rangeA11yLabel` | AZ suffix on a placeholder | AZ "{from}-dən {to}-dək" |
| 19 | B2 174 `paywall.terms.trialYearly` | Money: what and when you pay | — |
| 20 | B2 201 `settings.plan.paymentProblem` | Must not blame the user | — |

**How we score it** (Seima scores; Dr. Fatima checks the back-translations of rows 3, 6, 7, 11 and 17):

| Points | What |
|---|---|
| 6 | Found the planted mistakes (AZ 1 point each for 6; JA 1.2 each for 5) |
| 5 | Rewrites sound like a person talking, in the right register |
| 3 | Placeholders kept exactly; no suffix on a placeholder (AZ); counters and 「さん」 right (JA) |
| 3 | Back-translations are faithful (no softening or adding) |
| 3 | Comments are short, clear and in the agreed format (section 4) |

**Hire** if the score is 14 or more out of 20 and at least 4 planted mistakes were found, then hold a 20-minute call with Kataoka and Seima on 2-3 of their comments. If two candidates are close, choose the one whose rewrites need fewer of our own edits.

---

## 3. Rough hours for batches 1 and 2

Batch 1 has 158 strings and batch 2 has 311 (469 in total). Many are 1-3 word labels; about 70 are long body or legal text.

| Task | Hours per reviewer |
|---|---|
| Read the brief, the glossary rules and the "Do not use" lists | 2 |
| Batch 1 list review (158 rows, about 25 Pri 3 developer rows that are quick) | 5-7 |
| Batch 2 list review (311 rows, including the paywall terms and permission screens) | 9-12 |
| Glossary terms G01-G90: approve or change each term once | 2-3 |
| English back-translations of the HW rows (about 60) | 1-2 |
| On-screen pass in the test build (onboarding first; LEN rows) | 2-3 |
| Answering our follow-up questions and checking changed strings | 2-3 |
| **Total** | **about 23-32 hours**, over about 2 weeks |

Plus the paid test (1.5-2 hours). The next batch, the [check-in strings](check-in-strings.md) (98 strings), adds about 3-4 hours.

**Contract:** an hourly rate with a cap (for example 32 hours for batches 1 and 2), not a per-word rate, because this is review with comments and per-word pricing doesn't fit 2-word labels. Include confidentiality (no public MT or AI tools, no sharing screenshots), that we own the text they write, payment terms, and the reviewer's name for the glossary record. Kataoka collects 2-3 quotes per language; rates vary a lot by market.

**Dependency:** the on-screen pass needs a test build on their phone, which needs the Apple and Google developer accounts (founder set-up task). Until then they do the list review only.

---

## 4. How they return comments

The full rules are in [batch 1, "How to return comments"](native-review-batch-1.md#how-to-return-comments). In short:

1. **One line per row** in the comment sheet (section 9 of each batch file, or Kataoka's shared spreadsheet with the same columns), by row number:
   - `OK` if it's right as written (rows not listed count as `OK`);
   - `→ new text` plus a short reason;
   - `?` plus a question if the context isn't clear.
2. **HW rows:** a one-line English back-translation of the final wording, for Dr. Fatima.
3. **Glossary terms:** comment once, with the glossary ID (for example "G64: 'həmrah' is better because…"). We change every string that uses it.
4. **Questions while working:** in one shared document. Seima answers within 1 working day. A 30-minute call halfway through batch 2.
5. **Send it back to Seima through Kataoka**, with your name and the date. Seima then marks each term `native-approved` in the glossary, writes the list of locale-file changes for Sulaman, and sends the HW rows to Dr. Fatima.

**Order of work:** batch 1 sections 7-8 and batch 2 sections 4-6 first (check-in, onboarding, paywall, Need help, notifications: the rows marked Pri 1), then the rest.

---

## 5. Steps and owners

| Step | Who | When |
|---|---|---|
| 1. Post the role (sections 1 and 3 above, shortened) and shortlist 3-4 per language | Kataoka | Week of 30 Nov |
| 2. Prepare the two test packs (20 rows with the old text put back) | Seima | Before step 3 |
| 3. Send the paid test; score it | Kataoka sends, Seima scores, Dr. Fatima checks HW back-translations | Within 3 working days of receiving it |
| 4. 20-minute call, then contract | Kataoka, Seima | |
| 5. Send batch 1, batch 2, the glossary and the comment sheet | Kataoka | Day 1 of the contract |
| 6. Merge comments, update the glossary and the list for Sulaman | Seima | Within 2 working days of each return |
