import { combinePillars, levelFor, type PillarId, type ScoreResult } from '@tothe100/core-scoring'
import { scoringAnswerNames, type PillarFractions, type ScoringAnswerChanges, type ScoringAnswerName, type ScoringAnswerValues } from '@tothe100/platform-storage'
import { toScoringInput } from './firstScore'
import type { OnboardingAnswers } from './onboardingAnswers'
import { tobaccoScoringBaseFor, type ScoringQuitPlan, type TobaccoRowValues } from './quitPlan'
import type { ReadingsForScore } from './savedReadings'

// RF-219 (Dr. Fatima): a changed answer counts from the check-in day it is given, also when it corrects a mistake. An
// earlier day that is scored again (late steps or sleep, a late check-in) keeps the areas the answer decides as its row
// has them; the other areas are worked out again. These are the answers with no date of their own to count from; the
// weekly review's have one.

/** The areas each answer decides, as core-scoring's `pillars.ts` reads it. */
export const areasOfAnswer: Readonly<Record<ScoringAnswerName, readonly PillarId[]>> = {
  birthYear: ['activity', 'body'],
  sex: ['alcohol'],
  heightCm: ['body'],
  wheelchair: ['activity'],
  alcohol: ['alcohol'],
  tobacco: ['smokeFree'],
  // Held in the setup answers until their copy: a deleted one leaves no trace of the days it counted.
  setupWeight: ['body'],
  setupClosePeople: ['familyFriends'],
  // "Leave blood sugar out of my score". The readings themselves have a date.
  bloodSugarLeftOut: ['healthNumbers'],
}

export type ScoringAnswerSources = {
  answers: OnboardingAnswers
  quitPlan: ScoringQuitPlan | null
  tobaccoRow: TobaccoRowValues | null
  readings: ReadingsForScore | null
}

// What the score reads of the tobacco answer, so the one-time copy of the setup answer to its row is no change.
const tobaccoValueOf = ({ answers, quitPlan, tobaccoRow }: ScoringAnswerSources) => {
  const base = tobaccoRow ? tobaccoScoringBaseFor(tobaccoRow) : toScoringInput(answers, { now: new Date(0), country: '', health: null }).tobacco
  if (!base) return null
  return [base.status, base.yearsSinceQuit ?? null, base.smokingAtHome, quitPlan?.status ?? null, quitPlan?.quitDate ?? null]
}

/** The answers as text, to compare with the ones the score last used. */
export const scoringAnswerValues = (sources: ScoringAnswerSources): ScoringAnswerValues => {
  const { profile, alcohol, baseline } = sources.answers
  return {
    birthYear: JSON.stringify(profile.birthYear),
    sex: JSON.stringify(profile.sex),
    heightCm: JSON.stringify(profile.heightCm),
    // Older versions noted "No" and not answered both as `false`. "No" has another text, so a new "No" is seen after an update.
    wheelchair: JSON.stringify(profile.wheelchair === false ? 'no' : profile.wheelchair),
    alcohol: JSON.stringify(alcohol),
    tobacco: JSON.stringify(tobaccoValueOf(sources)),
    setupWeight: JSON.stringify(profile.weightKg),
    setupClosePeople: JSON.stringify(baseline.closePeople),
    bloodSugarLeftOut: JSON.stringify(sources.readings?.bloodSugarLeftOut ?? false),
  }
}

/** The areas of `day` that an answer changed after it decides. */
export const areasKeptOn = (day: string, changes: ScoringAnswerChanges): ReadonlySet<PillarId> =>
  new Set(
    scoringAnswerNames.flatMap((name) => {
      const changedOn = changes[name]
      return changedOn !== undefined && changedOn > day ? areasOfAnswer[name] : []
    }),
  )

/** The score with these areas as the day's row has them. An area the row doesn't have wasn't measured, and stays so. */
export const withStoredAreas = (result: ScoreResult, stored: PillarFractions, areas: ReadonlySet<PillarId>): ScoreResult => {
  if (areas.size === 0) return result
  return combinePillars(
    result.pillars.map((pillar) => {
      if (!areas.has(pillar.id)) return pillar
      const fraction = stored[pillar.id] ?? null
      return { ...pillar, measured: fraction !== null, fraction, level: levelFor(fraction) }
    }),
  )
}
