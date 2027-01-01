// Test helper only: nothing in the app imports this file.
import type { Workout, WorkoutKind } from '@tothe100/platform-health'
import { addDays, dateOf } from './checkInAnswers'
import type { WorkoutsRead } from './healthWorkouts'

/** A workout without pauses on a calendar day, from 18:00. */
export const recordedWorkout = (date: string, kind: WorkoutKind, minutes: number): Workout => {
  const start = new Date(dateOf(date).getFullYear(), dateOf(date).getMonth(), dateOf(date).getDate(), 18)
  const end = new Date(start.getTime() + minutes * 60_000)
  const active = [{ start: start.getTime(), end: end.getTime() }]
  const strength = kind === 'strength' ? active : []
  return { date, start, end, minutes, active, kind, strengthMinutes: kind === 'strength' ? minutes : 0, strengthActive: strength, strengthBounds: strength, sourceIds: ['watch'] }
}

/** A reading of 30 calendar days, the last one `lastDay`. The health agreement is older than all of them. */
export const workoutsReadOn = (lastDay: string, workouts: readonly Workout[]): WorkoutsRead => ({ workouts, firstFullDay: addDays(lastDay, -29), lastDay, agreement: { firstYes: addDays(lastDay, -60), pauses: [] } })
