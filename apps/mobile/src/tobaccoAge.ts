import { currentScoringConfig, isTobaccoAnswerCurrent, isTobaccoAnswerOld, type ScoringConfig } from '@tothe100/core-scoring'
import { tobaccoUseOf } from './firstScore'
import type { OnboardingAnswers } from './onboardingAnswers'
import { rowTobaccoUse, type TobaccoRowValues } from './quitPlan'

// How long the tobacco answer counts (scoring spec 5, RF-285). The rule itself is core-scoring's; here its day.

export type TobaccoAgeSources = {
  answers: OnboardingAnswers
  /** Null before there is a row: the setup answer counts then. */
  tobaccoRow: TobaccoRowValues | null
  /** The day of an answer whose own day isn't known (`setupDayFor`). */
  setupDay: string | null
}

/** Whether the row's answer was given too long ago, whatever the answer. Saved again, it is dated that day (profile 7.2). */
export const isRowAnswerOld = ({ answeredOn }: Pick<TobaccoRowValues, 'answeredOn'>, setupDay: string | null, day: string): boolean => {
  const from = answeredOn ?? setupDay
  return from !== null && isTobaccoAnswerOld(from, day)
}

/** The day of the tobacco answer when it is too old to count on `day`, or null. Never with a quit plan running. */
export const expiredTobaccoDayFor = ({ answers, tobaccoRow, setupDay }: TobaccoAgeSources, day: string, config: ScoringConfig = currentScoringConfig): string | null => {
  const use = tobaccoRow ? rowTobaccoUse[tobaccoRow.status] : tobaccoUseOf(answers.tobacco)
  const answeredOn = tobaccoRow?.answeredOn ?? setupDay
  return use === null || isTobaccoAnswerCurrent({ use, answeredOn }, day, config) ? null : answeredOn
}
