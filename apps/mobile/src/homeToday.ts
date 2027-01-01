import { countsSteps } from '@tothe100/core-scoring'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { confirmedHours, nightlyHours } from './checkInScore'
import { noStepDataAfterDays } from './consts'

// The Sleep and Steps rows of Home's Today card (build spec 4.1, H10). An empty tick circle means "not yet
// today", never "missed"; no circle means there is nothing to measure.

export type SleepRow = { kind: 'value'; minutes: number } | { kind: 'confirm' }

export type StepsRow =
  | { kind: 'value'; steps: number; goal: number; reached: boolean }
  // The plain number, without a goal: the wheelchair question has no answer, so steps don't count (scoring spec 6.1).
  | { kind: 'count'; steps: number }
  // Today's data hasn't arrived yet; normal in the morning.
  | { kind: 'notInYet' }
  // No steps for 4 or more days, or no health data at all.
  | { kind: 'noData' }

// Last night is dated by the wake-up day, the check-in day. Health data wins over the check-in confirm.
export const sleepRowFor = (checkInDay: string, answers: CheckInAnswers | null, health: HealthCoverageReport | null): SleepRow => {
  const hours = nightlyHours([checkInDay], [], health)[0] ?? confirmedHours(answers)
  return hours === null ? { kind: 'confirm' } : { kind: 'value', minutes: Math.round(hours * 60) }
}

const recentDays = <Day extends { date: string }>(days: readonly Day[], today: string): Day[] => days.filter((day) => day.date <= today).slice(-noStepDataAfterDays)

const hasRecentSteps = (today: string, health: HealthCoverageReport): boolean => recentDays(health.days, today).some((day) => day.steps !== null)

/** Null: no row. After "Yes" to the wheelchair question, and without an answer while today has no number. */
export const stepsRowFor = (today: string, health: HealthCoverageReport | null, goal: number, wheelchair: boolean | null): StepsRow | null => {
  const steps = health?.days.find((day) => day.date === today)?.steps ?? null
  if (!countsSteps(wheelchair)) return wheelchair === null && steps !== null ? { kind: 'count', steps } : null
  if (!health || !hasRecentSteps(today, health)) return { kind: 'noData' }
  if (steps === null) return { kind: 'notInYet' }
  return { kind: 'value', steps, goal, reached: steps >= goal }
}

/**
 * Whether Home offers to connect the health app or check its settings: no steps for 4 or more days. Where steps don't
 * count, only when no sleep arrives either: missing steps alone are then no reason to look at the settings.
 */
export const isHealthDataMissing = (today: string, health: HealthCoverageReport | null, wheelchair: boolean | null): boolean => {
  if (!health) return true
  if (hasRecentSteps(today, health)) return false
  return countsSteps(wheelchair) || recentDays(health.nights, today).every((night) => night.sessionCount === 0)
}
