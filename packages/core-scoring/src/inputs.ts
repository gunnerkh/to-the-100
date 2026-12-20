import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { ScoringInput, TobaccoStatus } from './types'

// Helpers that turn raw answers and device data into ScoringInput, so the windows and answer bands live
// next to the rules that use them (scoring spec sections 5 and 6.3). Callers only map their own types.

const average = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length

const present = (values: readonly (number | null)[]): number[] => values.filter((value): value is number => value !== null)

export type DailyStepsOptions = {
  /** True when the last entry is today. Today is still going, so it is left out of the window. */
  lastDayIsToday: boolean
}

/** Steps input from daily totals, oldest first. Undefined when no day in the window has data. */
export const activityFromDailySteps = (
  dailySteps: readonly (number | null)[],
  { lastDayIsToday }: DailyStepsOptions,
  config: ScoringConfig = currentScoringConfig,
): ScoringInput['activity'] => {
  const completeDays = lastDayIsToday ? dailySteps.slice(0, -1) : dailySteps
  const steps = present(completeDays.slice(-config.windows.activityDays))
  return steps.length === 0 ? undefined : { stepDays: steps.length, avgDailySteps: average(steps) }
}

/**
 * Sleep input from hours asleep per night, oldest first and dated by the wake-up day (so last night counts).
 * Null marks a night with no sleep recorded. Undefined when no night in the window has data.
 */
export const sleepFromNightlyHours = (
  nightlyHours: readonly (number | null)[],
  config: ScoringConfig = currentScoringConfig,
): ScoringInput['sleep'] => {
  const hours = present(nightlyHours.slice(-config.windows.sleepNights))
  const avgHours = average(hours)
  return avgHours === null ? undefined : { nights: hours.length, avgHours }
}

/** How long ago a former smoker stopped, as asked in onboarding. Each answer starts at a quit-year band. */
export type QuitAgoAnswer = 'under1' | '1to5' | '5to15' | 'over15'

const quitAgoOrder: readonly QuitAgoAnswer[] = ['under1', '1to5', '5to15', 'over15']

/** The lower bound in years of the quit-year band an answer belongs to (0, 1, 5 or 15 in config v1). */
export const yearsSinceQuitFor = (answer: QuitAgoAnswer, config: ScoringConfig = currentScoringConfig): number => {
  const starts = config.smokeFree.quitYearBands.map((band) => band.atLeast).sort((a, b) => a - b)
  const start = starts[quitAgoOrder.indexOf(answer)]
  if (start === undefined) throw new Error(`No quit-year band for answer ${answer}`)
  return start
}

export type TobaccoProduct = 'cigarettes' | 'vape' | 'hookah' | 'heated' | 'cigarsPipe'

export type TobaccoUse = 'never' | 'former' | 'current'

/** Scoring status: someone who uses only vapes scores as vape-only; any other product counts as smoking. */
export const tobaccoStatusFor = (use: TobaccoUse, products: readonly TobaccoProduct[]): TobaccoStatus => {
  if (use === 'never') return 'never'
  if (use === 'former') return 'formerSmoker'
  return products.length > 0 && products.every((product) => product === 'vape') ? 'vapeOnly' : 'current'
}
