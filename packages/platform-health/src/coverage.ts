import { stepsCoverageThreshold } from './consts'
import type { DailySteps, SleepCoverage, SleepNight, StepsCoverage } from './types'

// Whole percent, rounded half up. An empty range is 0%, not NaN.
export const coveragePercent = (count: number, total: number): number =>
  total > 0 ? Math.round((Math.min(Math.max(count, 0), total) / total) * 100) : 0

export const computeStepsCoverage = (
  days: readonly DailySteps[],
  threshold: number = stepsCoverageThreshold,
): StepsCoverage => {
  const daysWithSteps = days.filter((day) => day.steps !== null && day.steps > 0).length
  const daysAtLeastThreshold = days.filter((day) => day.steps !== null && day.steps >= threshold).length
  return {
    totalDays: days.length,
    daysWithSteps,
    daysAtLeastThreshold,
    threshold,
    percentWithSteps: coveragePercent(daysWithSteps, days.length),
    percentAtLeastThreshold: coveragePercent(daysAtLeastThreshold, days.length),
  }
}

export const computeSleepCoverage = (nights: readonly SleepNight[]): SleepCoverage => {
  const nightsWithSleep = nights.filter((night) => night.sessionCount > 0).length
  return {
    totalNights: nights.length,
    nightsWithSleep,
    percentWithSleep: coveragePercent(nightsWithSleep, nights.length),
  }
}
