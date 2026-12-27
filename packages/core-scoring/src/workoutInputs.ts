import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { WorkoutKind } from './types'
import { isAutomaticStrengthUser, type WeeklyAnswerWeek } from './weeklyInputs'

// Active minutes and strength days from the workouts a watch, phone or app recorded (scoring spec 6.1 and 6.4; Dr. Fatima,
// rulings-2026-12-27-active-minutes.md). The health reader has left out recordings that are too long
// (`workoutMaxMinutes`) and joined recordings of the same workout. Here only the time that two workouts still share is
// taken away.

/** One workout, joined from all its recordings. */
export type WorkoutInput = {
  /** Days from the day it started to today. 0 = today. */
  daysAgo: number
  startMs: number
  endMs: number
  /** Without pauses, where the phone knows them. */
  minutes: number
  kind: WorkoutKind
  /** The strength part of `minutes`, whatever `kind` is. */
  strengthMinutes: number
}

export type WorkoutsReadOptions = {
  /**
   * How many full days before today were read, without a gap. Fewer after "Delete my health information", and at most
   * about 29 in Health Connect.
   */
  fullDaysRead: number
}

const minuteMs = 60_000
const daysPerWeek = 7

const nonNegative = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0)

/** Minutes of a workout that lie inside the others; minutes that several of them cover count once. */
const minutesShared = (workout: WorkoutInput, others: readonly WorkoutInput[]): number => {
  let coveredUntil = workout.startMs
  let sharedMs = 0
  for (const { startMs, endMs } of [...others].sort((a, b) => a.startMs - b.startMs)) {
    const from = Math.max(startMs, coveredUntil)
    const until = Math.min(endMs, workout.endMs)
    if (until <= from) continue
    sharedMs += until - from
    coveredUntil = until
  }
  return sharedMs / minuteMs
}

/** Each workout with the minutes it shares with an earlier one in the list. */
const withShared = (workouts: readonly WorkoutInput[]) =>
  workouts.map((workout, index) => ({ workout, shared: minutesShared(workout, workouts.slice(0, index)) }))

/** Each workout's day and active minutes. Shared time goes to strength first, then to the kind that counts more. */
const activeMinutesEach = (workouts: readonly WorkoutInput[], config: ScoringConfig) => {
  const { timesCounted } = config.activity.workouts
  const rank = ({ kind }: WorkoutInput) => (kind === 'strength' ? Number.POSITIVE_INFINITY : timesCounted[kind])
  const ordered = [...workouts].sort((a, b) => (rank(a) === rank(b) ? a.startMs - b.startMs : rank(b) - rank(a)))
  return withShared(ordered).map(({ workout, shared }) => ({
    daysAgo: workout.daysAgo,
    minutes: nonNegative(workout.minutes - workout.strengthMinutes - shared) * timesCounted[workout.kind],
  }))
}

/**
 * Active minutes of the last `windows.activityDays` full days. Today waits until it is over, as for steps. Null (not
 * measured, never 0) when workouts can't be read (`null`), when those days weren't all read, and without a workout that
 * counts here in the last `activity.workouts.measuredWithinDays` days.
 */
export const activeMinutesFromWorkouts = (
  workouts: readonly WorkoutInput[] | null,
  { fullDaysRead }: WorkoutsReadOptions,
  config: ScoringConfig = currentScoringConfig,
): number | null => {
  if (workouts === null || fullDaysRead < config.windows.activityDays) return null
  const recent = activeMinutesEach(workouts, config).filter(
    ({ daysAgo, minutes }) => minutes > 0 && daysAgo >= 1 && daysAgo <= config.activity.workouts.measuredWithinDays,
  )
  if (recent.length === 0) return null
  return recent.filter(({ daysAgo }) => daysAgo <= config.windows.activityDays).reduce((sum, { minutes }) => sum + minutes, 0)
}

/** Days ago with at least `fitness.strengthDayMinMinutes` of strength, added together. */
const strengthDaysAgo = (workouts: readonly WorkoutInput[], config: ScoringConfig): number[] => {
  const minutesByDay = new Map<number, number>()
  for (const { workout, shared } of withShared(workouts.filter(({ strengthMinutes }) => strengthMinutes > 0))) {
    minutesByDay.set(workout.daysAgo, (minutesByDay.get(workout.daysAgo) ?? 0) + nonNegative(workout.strengthMinutes - shared))
  }
  return [...minutesByDay].filter(([, minutes]) => minutes >= config.fitness.strengthDayMinMinutes).map(([daysAgo]) => daysAgo)
}

/**
 * The recorded half of one review week, by its `ageDays`; the person's own answer still wins (`strengthDaysForWeek`).
 * Nothing when workouts can't be read or the week wasn't read to its first day: its missing days would count as days
 * without strength.
 */
export const strengthWeekFromWorkouts = (
  workouts: readonly WorkoutInput[] | null,
  { weekAgeDays, fullDaysRead }: WorkoutsReadOptions & { weekAgeDays: number },
  config: ScoringConfig = currentScoringConfig,
): Required<Pick<WeeklyAnswerWeek, 'strengthLoggedDays' | 'strengthAutomatic'>> => {
  const firstDayAgo = weekAgeDays + daysPerWeek - 1
  if (workouts === null || fullDaysRead < firstDayAgo) return { strengthLoggedDays: null, strengthAutomatic: false }
  const daysBeforeWeekEnd = strengthDaysAgo(workouts, config)
    .map((daysAgo) => daysAgo - weekAgeDays)
    .filter((days) => days >= 0)
  return {
    strengthLoggedDays: daysBeforeWeekEnd.filter((days) => days < daysPerWeek).length,
    strengthAutomatic: daysBeforeWeekEnd.some((days) => isAutomaticStrengthUser(days, config)),
  }
}
