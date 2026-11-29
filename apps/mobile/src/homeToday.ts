import type { HealthCoverageReport } from '@tothe100/platform-health'
import type { CheckInAnswers } from '@tothe100/platform-storage'
import { confirmedHours, nightlyHours } from './checkInScore'
import { noStepDataAfterDays } from './consts'

// The Sleep and Steps rows of Home's Today card (build spec 4.1, H10). An empty tick circle means "not yet
// today", never "missed"; no circle means there is nothing to measure.

export type SleepRow = { kind: 'value'; minutes: number } | { kind: 'confirm' }

export type StepsRow =
  | { kind: 'value'; steps: number; goal: number; reached: boolean }
  // Today's data hasn't arrived yet; normal in the morning.
  | { kind: 'notInYet' }
  // No steps for 4 or more days, or no health data at all.
  | { kind: 'noData' }

// Last night is dated by the wake-up day, the check-in day. Health data wins over the check-in confirm.
export const sleepRowFor = (checkInDay: string, answers: CheckInAnswers | null, health: HealthCoverageReport | null): SleepRow => {
  const hours = nightlyHours([checkInDay], [], health)[0] ?? confirmedHours(answers)
  return hours === null ? { kind: 'confirm' } : { kind: 'value', minutes: Math.round(hours * 60) }
}

export const stepsRowFor = (today: string, health: HealthCoverageReport | null, goal: number): StepsRow => {
  if (!health) return { kind: 'noData' }
  const recent = health.days.filter((day) => day.date <= today).slice(-noStepDataAfterDays)
  if (recent.every((day) => day.steps === null)) return { kind: 'noData' }
  const steps = health.days.find((day) => day.date === today)?.steps ?? null
  if (steps === null) return { kind: 'notInYet' }
  return { kind: 'value', steps, goal, reached: steps >= goal }
}
