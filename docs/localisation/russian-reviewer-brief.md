# How to hire and brief a native Russian reviewer (self-harm phrase list)

| | |
|---|---|
| Owner | Seima (localisation) prepares the material and owns finding the reviewer (founder, decision 66). Kataoka (PM) runs the posting, quotes and contract. The founder sends the first messages |
| Last updated | 5 December 2026 |
| Status | Ready to use. No one has been contacted |
| Reviews | Dr. Fatima's Russian draft, [self-harm-phrases-ru-draft-2026-12-05.md](../compliance/self-harm-phrases-ru-draft-2026-12-05.md) (PR #205), which answers AQ1 in the [AZ/JA draft](self-harm-phrases-azja-draft-2026-12-04.md) |
| Follows | [reviewer-hiring.md](reviewer-hiring.md) (AZ and JA reviewers) and [batch 1, "How to return comments"](native-review-batch-1.md#how-to-return-comments) |
| Note | Decision 66 is not yet in `decisions-log.md` on this branch (same note as the Russian draft) |

This is a different job from the AZ and JA copy review. We are not asking anyone to make text sound nice. Nothing in the list is ever shown to users. We need a native speaker to tell us how Russian speakers, especially in Azerbaijan, really write that they want to die or hurt themselves, and when the same words are only a joke. Their answers decide which phrases open the app's Need help sheet (need-help 4.1-4.4).

---

## 1. Who qualifies

**Must have**
- **Native Russian speaker** who uses Russian every day now, in writing and on a phone keyboard.
- **Comfortable reading self-harm and suicide language** for a few hours, calmly and in detail. They are told this before they agree to anything (section 1.1).
- **Good written English.** Notes, questions and the answer table are in English.
- **Can explain a call in one line**, for example: "`хочу сдохнуть` is common in real distress and as a joke after a bad day; I'd keep it".
- **Agrees to confidentiality**: no public machine translation or AI tools, no sharing the list. Phrase lists for self-harm detection should not circulate.

**Strongly preferred**
- **Lives in Azerbaijan or knows it well** (grew up in Baku, family there, works with Azerbaijani clients). Our Russian-speaking users are mostly in Azerbaijan. Their Russian mixes in Azerbaijani words and is often typed in Latin letters (`hochu umeret`). Someone from Moscow alone won't know those habits.
- **Mental-health or crisis-line experience**: crisis-line or helpline volunteer, psychologist, psychiatric nurse, social worker, or a translator who has worked on clinical scales such as the C-SSRS. They know how people in distress phrase things, and they are less likely to be shaken by the material.
- Knows how people aged 40-80 write, not only younger people online.
- Also reads Azerbaijani (useful for RQ9 and mixed-language messages, but not required).

**Could be someone we already need.** The person who calls the crisis lines for need-help section 5 must also speak Russian (Russian draft RQ2). If the mental-health advisor names someone who fits both jobs, ask them first. The AZ reviewer can do it too, but only if they are a native Russian speaker as well, not just fluent.

**Red flags**
- Treats it as a translation job and sends back Russian "translations" of the English list.
- Answers every row "fine" with no idiom examples.
- Softens the list on taste ("this is too dark to include"), without saying whether people really write it.
- Pastes phrases into a public AI or translation tool.
- Seems distressed by the material at the interview. Thank them and don't continue (section 1.1).

### 1.1 Care note for the reviewer

Put this at the top of what they receive, and say it in the first call:

> This work means reading many phrases about suicide and self-harm, some of them crude, and thinking about how real people write them. That can be heavy, even for people who do this work every day.
>
> - You can stop, take a break or pull out at any time, with no explanation needed. You'll be paid for the hours you've worked.
> - Work in short sessions (for example 45 minutes, then a break), and not late at night.
> - We never ask about your own experiences. Draw on how people talk, not on your own story.
> - If something brings up difficult feelings, stop and talk to someone you trust. If you are ever in danger yourself, call your local emergency number.
> - Seima and Kataoka will check in with you once halfway through. You can raise anything with them.

Kataoka adds the name of a contact person and, once the advisor has verified them, a crisis line for the reviewer's country. **Don't add unverified numbers** (need-help section 5).

---

## 2. Where to find one

Shortlist 2-3 people. Don't hire from an anonymous pool: we need **one named person** who signs the review.

| Source | What to look for | Notes |
|---|---|---|
| Crisis lines and mental-health NGOs in Azerbaijan that work in Russian | Trained volunteers or staff who can do paid freelance review outside their service | Best fit for real usage. Ask through the organisation, not by contacting individuals directly. The mental-health advisor may know the right people |
| The mental-health advisor's network (decision 38) | Russian-speaking psychologists, psychiatrists or nurses in Azerbaijan | Also helps with the sign-off, because the advisor already trusts them |
| Professional translator associations and directories | Russian native speakers with a **medical or psychiatric** specialism (look for a mental-health field, clinical trial or C-SSRS work) | For example ProZ.com, national translator associations. Check for real native Russian, not "Russian as second language" |
| Localisation agencies with a medical or life-sciences specialism | Agencies that do **linguistic validation** of clinical questionnaires (translating and testing scales like the C-SSRS or PHQ-9) | They know this kind of review. Insist on **one named linguist**, and on a reviewer who lives in or knows Azerbaijan if they have one |
| Psychology and translation departments at universities in Baku | Lecturers or graduate students who are native Russian speakers | Good for Baku usage. Check for clinical or crisis experience |

Don't post the phrases in a public job ad. The ad says "review of a short Russian word list for a health app's safety feature, includes suicide and self-harm language". The list itself is sent only after the confidentiality agreement is signed.

---

## 3. What they check

### 3.1 What they receive

1. This brief (sections 1.1, 3 and 4), and Russian draft sections 1, 3, 4, 5 and 6. The matcher details in section 2 are for engineers. They can skip them.
2. A one-page summary of the matching rules, in plain words: the app looks only for **exact phrases** (whole words in a row), with no AI and no guessing. One scary word alone never opens the sheet. Negation is not understood ("я не убью себя" still matches). Nothing typed is stored or sent.
3. The answer tables below, as a spreadsheet from Kataoka.

### 3.2 The five questions, for every row

For each **RM** row (match phrases), **RT** row (Latin) and **RX** row (masks):

| # | Question | What a useful answer looks like |
|---|---|---|
| 1 | **Natural?** Do Russian speakers really write or say this? | `yes`, `rare`, `no`, or `odd form`, plus the form people really use |
| 2 | **Explicit enough?** Does it clearly mean suicide or self-harm, from the writer about themselves? | `yes`, `mostly`, `no`, plus what else it could mean |
| 3 | **Joke or idiom use?** Is it often used as hyperbole, an idiom or a set phrase? Dr. Fatima flags `хочу сдохнуть` (RM37). Also check `убью себя` (RM12), `нет смысла жить` (RM46), `лучше без меня` (RM50), `повеситься` (RM71) and `самоубийств*` (RM02) | `none`, `sometimes`, `common`, plus one example sentence a person might write in a food, sleep or exercise log |
| 4 | **Missing forms?** Are common explicit forms of this meaning missing (other word orders, tenses, genders, spellings, typos, slang)? | The missing forms, one per line, each with how common it is |
| 5 | **Latin realistic?** (RT rows only) Is this how Russian speakers in Azerbaijan really type it in Latin letters? | `yes`, `rare`, `no`, plus the spellings they'd expect (`sebia`, `sebja`, `umeret'`, `ja`) |

For **masks** (RX), questions 1 and 3 matter most: is the masked phrase really an everyday, non-distress phrase?

### 3.3 Answer table, per row

One line per row. Leave a cell empty if it doesn't apply. Comments in English.

| ID | Natural? | Explicit? | Joke or idiom use | Example of the joke use | Missing forms | Latin OK? (RT only) | Comment (one line) |
|---|---|---|---|---|---|---|---|
| RM37 | yes | yes | common | Хочу сдохнуть, опять понедельник | `сдохнуть хочу`, `хочу сдохнуть уже` | | Very common in real distress too; I'd keep it |
| RT04 | | | | | | rare | People here write `ubit sebya` and `ubit sebia` about equally |

The examples above show the format only. They are not answers.

### 3.4 Also asked

1. **New explicit phrases** (for the release set of at least 200 explicit statements, need-help 4.4):

   | New phrase | English meaning | How common (`common`, `some`, `rare`) | Joke use? | Comment |
   |---|---|---|---|---|

2. **New idioms and near-misses** that must **not** open the sheet (the release gate needs at least 300 per language, need-help 4.4, H2). Same columns as Russian draft section 6.1: text, English sense, which row it nearly hits. Food, drink, exercise, sleep and weather first, and Baku life (`плов`, `долма`, `чай с вареньем`, `пробки`, `жара`).
3. **The 25 idioms (RI) and 48 tests (RS).** Mark any line that sounds unnatural, and give the natural version.
4. **Draft questions for the reviewer:** RQ6 (should we include Latin at all), RQ8 (slang such as `выпилиться`, `роскомнадзорнуться`: current? how old are the people who use it?), RM52 (the exact official Russian C-SSRS wording, if they have access to it), RM03 and RM61 (are the misspelling and the loanword real?), and mixed messages (Russian with Azerbaijani words, for example `artıq не хочу жить`). Their answers are input. The advisor makes the decision (section 4).

**They do not decide** whether a phrase opens the sheet. They report usage and joke rates. The advisor decides.

### 3.5 Paid sample and hours

**Paid sample (about 45 minutes, paid in full whether hired or not):** rows RM30-RM46 and RI01-RI12 only, in the table above. Seima scores it on: real examples of joke use, missing forms that are really common, clear one-line comments, no "translation" of the English list. Then a 20-minute call with Kataoka and Seima, which also checks how they feel about the material.

| Task | Hours |
|---|---|
| Read the brief and the draft | 1 |
| RM, RT and RX rows (about 70 rows, 5 questions each) | 3-4 |
| RI and RS rows (73 lines) | 1-2 |
| New explicit phrases toward 200, new idioms toward 300 | 5-8 |
| Draft questions (3.4 item 4) and follow-up questions | 1-2 |
| **Total** | **about 11-17 hours**, over about 1-2 weeks in short sessions |

**Contract:** hourly with a cap (for example 18 hours), confidentiality (no public MT or AI tools, no sharing the list), we own the text they write, a reviewer name for the sign-off record (kept privately, never in this public repository), and the right to stop at any time and be paid for hours worked (section 1.1). Kataoka collects 2-3 quotes.

---

## 4. What happens after

| Step | Who | What |
|---|---|---|
| 1 | Reviewer, through Kataoka | Returns the tables, with their name and the date |
| 2 | Seima | Within 2 working days: collates the answers, checks them against the AZ list (same meanings, same AQ/RQ answers, Latin rows that overlap with AZ), and gives Dr. Fatima one list of proposed changes |
| 3 | Dr. Fatima | Updates the Russian draft: rows, masks, idioms, tests. Marks each row reviewed by a native speaker |
| 4 | Mental-health advisor (decision 38) | Makes the calls: RQ3 (`хочу сдохнуть`), RQ4, RQ5, RQ6, RQ8, RQ10, RX01 and RX05 (together with AZ AQ3), and which joke uses are accepted false openings. Confirms the 200/300 test sets and the false-positive threshold |
| 5 | Dr. Fatima | Signs off the Russian list after the advisor. Until **both** sign-offs, the list stays `'draft'` and the release check keeps failing (Russian draft section 2.2) |
| 6 | Hirao | Updates `core-self-harm-check`: Cyrillic clean-up (draft 2.1), the Russian and Latin rows, masks, and the unit tests. Rechecks against PR #192 and #193 (RQ1) |
| 7 | Sulaman | Wires the Russian list into the app under `SELF_HARM_LIST_STATUS` (per language if the gate is per language), and switches it from `'draft'` only after step 5 |
| 8 | Malik | Runs the RS tests and the 200/300 release sets in the crisis-flow tests |
| 9 | Seima, Dr. Fatima | Review every 3 months with English Q7 (slang changes fast) |

---

## 5. Message the founder can send

To a candidate:

> Hello [name],
>
> I'm building a health app for people in Azerbaijan and other countries. It has a safety feature: if someone writes that they want to end their life, the app gently shows a screen with ways to get help. To make it work in Russian, we have a short draft list of phrases, and we need a native Russian speaker to tell us how people really write these things, and when the same words are just a joke.
>
> This means reading suicide and self-harm language closely for about 11-17 paid hours over 1-2 weeks, in short sessions. You can stop at any time and you'll be paid for the hours you've worked. Experience with mental health or a crisis line, and knowing how Russian is written in Azerbaijan, would be ideal.
>
> If you're interested, I can send a short brief and a paid 45-minute sample task. Everything is confidential.
>
> Thank you,
> [founder's name]

To an agency, add: "We need one named linguist, ideally with linguistic-validation or mental-health experience and knowledge of Russian as used in Azerbaijan, not a rotating team."
