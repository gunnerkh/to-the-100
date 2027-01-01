import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { TobaccoUse } from './inputs'

/**
 * Whether a tobacco answer is too old to count on `day` (scoring spec 5): from the same day of the month, 13 months
 * later. For a day the month lacks, from the first day after it. Both are check-in days, "YYYY-MM-DD".
 */
export const isTobaccoAnswerOld = (answeredOn: string, day: string, config: ScoringConfig = currentScoringConfig): boolean => {
  const [year = 0, month = 0] = answeredOn.split('-').map(Number)
  const months = year * 12 + (month - 1) + config.freshness.tobaccoMonths
  // As text this compares right also for a day the month lacks.
  const oldFrom = `${String(Math.floor(months / 12)).padStart(4, '0')}-${String((months % 12) + 1).padStart(2, '0')}${answeredOn.slice(7)}`
  return day >= oldFrom
}

/**
 * False once "Never" or "I used to" is too old to count: Smoke-free is then not measured. "Yes" keeps counting (Dr. Fatima,
 * 1 Jan 2027): without it the score could go up only because the question wasn't answered. So does an answer of an unknown
 * day. Not for a running quit plan, which never gets old.
 */
export const isTobaccoAnswerCurrent = (
  { use, answeredOn }: { use: TobaccoUse; answeredOn: string | null },
  day: string,
  config: ScoringConfig = currentScoringConfig,
): boolean => use === 'current' || answeredOn === null || !isTobaccoAnswerOld(answeredOn, day, config)
