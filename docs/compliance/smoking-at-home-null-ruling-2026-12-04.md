# Ruling: "Does anyone smoke inside your home?" not answered (4 Dec 2026)

Dr. Fatima, clinical and compliance advisor. Founder agreed, 4 Dec 2026. Guidance, not legal or medical advice.

Open question from rounds 22-23: when the tobacco row has `smoking_at_home` = null (the person skipped the question, or a tombstoned or older row has no answer), what does scoring and wording do?

## 1. Ruling

1. **Scoring.** Null means "not answered", and it scores the same as "No": no home deduction (scoring spec 6.3, minus 2). Smoke-free status points are unchanged. The tobacco status alone decides whether Smoke-free is measured; the home answer never makes it unmeasured.
2. **Not stored as "No".** Null stays null in storage, sync and export. The app must not turn a skipped answer into `false` anywhere it is saved, so the person is never later shown "Your answer: no one smokes inside your home" for something they did not say. Treating null as "no deduction" happens only at the point of scoring.
3. **Wording.** With null, the area detail shows no home line at all (pillar-detail 11, F8), and the focus idea "Talk with the people you live with about smoking outside" is not offered. No prompt that implies a risk ("You may be exposed to smoke") and no nudge that suggests the score is lower because of the skip. If the team later wants to invite an answer, the only approved wording is neutral: "You can add whether anyone smokes inside your home in Me" (needs Halimat's copy pass and Seima's translations before use).
4. **Hookah and heated tobacco count** as smoking inside the home for this question (answers native-review batch 2, row 108): hookah smoke indoors is secondhand smoke too. The AZ wording with "və ya qəlyan" is approved.

## 2. Health reasoning

- **Secondhand smoke matters, which is why the question exists.** There is no risk-free level of secondhand smoke exposure (US Surgeon General, 2006; WHO). Life's Essential 8 lowers its nicotine score for living with an indoor smoker (Lloyd-Jones et al., Circulation 2022), which is where our minus 2 comes from (research report, Smoke-free section).
- **A skipped question is not evidence of exposure.** Deducting points for a missing answer would penalise someone for privacy or for not knowing (for example, a shared flat), and would turn a skip into a health claim we cannot support. That conflicts with our principles: wellness, not diagnosis, and data minimisation (compliance.md). Optional questions must stay truly optional.
- **Not over-claiming the other way.** Scoring null as "no deduction" is the neutral default, not a statement that the home is smoke-free. That is why point 2 and point 3 matter: the app never says or stores "no one smokes" unless the person said it.
- **Bounded effect.** The deduction is at most 2 of 13 Smoke-free points, so the neutral default can over-state Smoke-free by at most 2 points for someone who skipped. This is acceptable and in line with how other unanswered inputs are handled (unmeasured, never guessed).

## 3. Does the current code match? Yes

Checked 4 Dec 2026:

- `apps/mobile/src/firstScore.ts` and `apps/mobile/src/quitPlan.ts` (`tobaccoScoringBaseFor`): `smokingAtHome: ... === true`, so null scores as no deduction. Quit-mode inputs in `apps/mobile/src/checkInScore.ts` take it from that base.
- `packages/core-scoring/src/pillars.ts`: deduction only when `tobacco.smokingAtHome` is true. The engine type is `boolean`; null never reaches it from the app.
- `apps/mobile/src/quitPlan.ts` (onboarding to row): stores `smokeAtHome` as given, so null stays null. Backend column `smoking_at_home boolean` is nullable; tombstones write null.
- `apps/mobile/src/components/AreaDetailScreen/WhatCountsSection.tsx`: home line only when `smokeAtHome !== null`.
- `apps/mobile/src/areaDetail.ts`: focus idea only when `smokeAtHome === true`.

**No code change needed.** Recommended test cover (Malik, with Hirao for core-scoring and Sulaman for apps/mobile): one test each that a never-smoker with null scores Smoke-free 13, sees no home line and gets no home focus idea, and that a synced row with null stays null after a full re-pull. If any of these already exist, nothing to add.

## 4. Spec

Pointer added to scoring spec 6.3 under the home deduction.
