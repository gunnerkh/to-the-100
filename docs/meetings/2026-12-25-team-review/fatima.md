# Dr. Fatima: health, safety and compliance

Guidance, not legal or medical advice. **(C)** = checked, **(J)** = my judgement.

## My view (J)

The direction is right: a habits score, no diagnosis, no lifespan claim. But we polished privacy details for accounts nobody has, while no outside clinician has looked at the score. I helped cause that: my 23 Dec list treated every test like a public beta.

## Is the score defensible?

**As a habits score, yes. As a measure of someone's health, no.** (J)

- The main areas rest on large published studies, mostly read as abstracts. The exact weights are our own, never tested against outcomes. (C: `longevity_evidence.md`)
- **I found no record of an outside clinician reviewing the evidence or the score.** All 10 open values are unsigned. (C: `advisor-brief.md` 7)
- We label Health numbers "Research: Strong", but our notes say those studies weren't fetched. (C: `scoreInfo.ts`, `longevity_evidence.md`)

## Could it discourage or harm someone aged 40 to 80?

1. **Honest health numbers can lower the score.** Take our spec's example, 68. Add a blood pressure reading, answer "Not sure" or "No", and it becomes **63**. That teaches people not to measure. (C: `calculateScore.ts`, `pillars.ts`; my arithmetic) I suggest the target answer stops costing points. The physician and founder decide.
2. **Low mood and having few people to count on cost points.** (C: `pillars.ts`) For someone grieving or alone, that can hurt. (J)
3. **There is no pregnancy note and no "don't change your medicine" line.** (C: `en.ts`)
4. **Alcohol:** the guard and note are built, but no physician has confirmed them. (C)

## What each stage needs (J)

**(a) Founder alone, own phone**
- A phone-only `team` build: no server, no AI reading.
- Real answers are fine. My "made-up data only" rule was too strict here. The data is encrypted and its key stays on the phone. (C: `openEncryptedDatabase.ts`)
- Don't change medicine or drinking because of the app. In a crisis, call the local emergency number. The data won't move to the store app.
- **Not needed:** advisors, lawyers, licences, 1.0 texts.

**(b) 3 to 5 people, same room, invented answers**
- Adults, on our phone, with one of us present. Health apps not connected. No recording, no names in notes.
- Say first: "This isn't a health check. Please make up every answer. You can stop any time."
- Check beforehand that Need help opens the dialler with the right number. Dial nothing.
- The founder's yes, because decisions 42 and 70 say team only. I lift my 13 Dec "no outside tester" for this setting only.
- **Not needed:** advisors, lawyers, full native review.

**(c) 5 to 10 friendly testers at home**
- Phone-only, one country, one language, no accounts, no AI.
- **Physician, a few hours:** the 10 values, point 1, and the alcohol, medicine, pregnancy and low-weight wording.
- **Mental-health advisor, a few hours:** Need help, that language's self-harm list, point 2.
- **One lawyer there:** the agreement, a short privacy notice, and whether phone-only means we hold no health data. If so, I expect the DPIA (privacy risk assessment), hosting contracts and EU/UK representatives can wait. **(lawyer must confirm)**
- Point 1 settled; medicine and pregnancy lines added.
- Real-phone checks: Need help, delete, screen reader.
- A contact address, and a rule: don't send us health details.
- A narrower release check from Hirao. Today's demands all six countries and all four self-harm lists.

**(d) Public launch**
- The full [compliance 11](../../compliance/compliance.md#11-launch-checklist) list: both advisors' sign-off, a lawyer per open country, privacy paperwork, contracts, licences or our own questions, verified crisis lines, source links, security and accessibility checks.

## Outside review, in order

Physician; mental-health advisor; one lawyer (privacy, and "wellness, not medical device"); a native reader. Other countries only when we open them.

## Too careful, and not careful enough

- **Too careful:** six countries at once, server rules for a phone-only test, invented data for the founder.
- **Not careful enough:** no outside clinician, point 1, Need help never tried on a real phone.

## Stop doing

- Account and two-phone edge cases, until a server exists.
- New legal texts for countries we aren't opening.
- Adding checklist rows without naming the stage.
- Treating my sign-off as clinical. It's a team check, not a licensed clinician's.
