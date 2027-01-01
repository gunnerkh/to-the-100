import {
  activeMinutesFromWorkouts,
  currentScoringConfig,
  strengthDaysFromWorkouts,
  strengthDaysInWeek,
  type ScoringConfig,
  type WorkoutInput,
} from '@tothe100/core-scoring'
import { coverageDayCount, createLocalDayRange, toLocalDateKey, type HealthAdapter, type Workout } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { addDays } from './checkInAnswers'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { daysBetween } from './homeState'
import type { ReviewDayHistory } from './reviewDays'

// Recorded workouts for the score (scoring spec 6.1, 6.4 and 8.1). They stay in memory: never saved or sent.

/** The workouts of a reading that worked. An empty list is a fact: there were none. */
export type WorkoutsRead = {
  workouts: readonly Workout[]
  /** The first calendar day that was read from its midnight on. */
  firstFullDay: string
  /** The calendar day it was read on, which was still going. */
  lastDay: string
}

/** What a score uses of recorded workouts. Where it is left out, they are switched off (`areRecordedWorkoutsOn`). */
export type RecordedWorkouts = {
  /** Null: not known. No access, a failed or unfinished reading, or nothing at all on an iPhone, which never says why. */
  read: WorkoutsRead | null
  /** For the review weeks without any answer. Null: not known. */
  reviewDays: ReviewDayHistory | null
}

/** Null as in `RecordedWorkouts.read`. Rejects when the reading failed. */
export type ReadWorkouts = (now: Date) => Promise<WorkoutsRead | null>

export type WorkoutsReaderDependencies = {
  /** The phone's health app. Read only behind the floor and the agreement, which are added here. */
  adapter: HealthAdapter
  /** Around the adapter with its floor: the account gate in the app. */
  gate: (adapter: HealthAdapter) => HealthAdapter
  readFloor: () => Promise<HealthImportFloor>
  hasHealthConsent: () => Promise<boolean>
}

export const createWorkoutsReader = ({ adapter: phoneAdapter, gate, readFloor, hasHealthConsent }: WorkoutsReaderDependencies): ReadWorkouts => {
  // `isWanted`: what is held back rejects. An empty list would say that there were no workouts.
  const adapter = gate(createFlooredHealthAdapter(phoneAdapter, readFloor, hasHealthConsent, () => true))
  return async (now) => {
    const isAllowed = await adapter.canReadWorkouts()
    if (isAllowed === false) return null
    const range = createLocalDayRange(coverageDayCount, now)
    const workouts = await adapter.readWorkouts(range, { maxMinutes: currentScoringConfig.workoutMaxMinutes })
    if (workouts.length === 0 && isAllowed === null) return null
    // After the reading, which asks the floor itself: a later one only makes fewer days full.
    const floor = await readFloor()
    if (!floor.canReadHealth) return null
    const firstDay = range.dateKeys[0]!
    // Only a part of the floor's own day is read.
    const dayAfterFloor = floor.healthImportSince === null ? firstDay : addDays(toLocalDateKey(new Date(floor.healthImportSince)), 1)
    return { workouts, firstFullDay: dayAfterFloor > firstDay ? dayAfterFloor : firstDay, lastDay: range.dateKeys.at(-1)! }
  }
}

/** How long the first score of a load waits for the workouts, so that it doesn't change a moment later. */
export const workoutsWaitMs = 1000

/** The result of `reading`, or 'late' when it takes longer than `workoutsWaitMs`. */
export const unlessLate = async <Result>(reading: Promise<Result>): Promise<Result | 'late'> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<'late'>((resolve) => {
    timer = setTimeout(() => resolve('late'), workoutsWaitMs)
  })
  try {
    return await Promise.race([reading, late])
  } finally {
    clearTimeout(timer)
  }
}

// Days as the score of `now` counts them: calendar days, as for steps, also between 00:00 and 04:00. The day of the
// reading was still going, so it stays "today" when midnight passes before the next reading.
const inputsAt = ({ workouts, firstFullDay, lastDay }: WorkoutsRead, now: Date) => {
  const nowDay = toLocalDateKey(now)
  const today = nowDay < lastDay ? nowDay : lastDay
  return {
    today,
    fullDaysRead: daysBetween(firstFullDay, today),
    inputs: workouts
      .filter(({ date }) => date <= today)
      .map(({ date, start, end, minutes, active, kind, strengthMinutes, strengthActive, strengthBounds }): WorkoutInput => ({
        daysAgo: daysBetween(date, today),
        startMs: start.getTime(),
        endMs: end.getTime(),
        minutes,
        active,
        kind,
        strengthMinutes,
        strengthActive,
        strengthBounds,
      })),
  }
}

/** Active minutes of the last 7 full days at `now`. Null: not known. */
export const activeMinutesAt = ({ read }: RecordedWorkouts, now: Date, config: ScoringConfig = currentScoringConfig): number | null => {
  if (!read) return null
  const { inputs, fullDaysRead } = inputsAt(read, now)
  return activeMinutesFromWorkouts(inputs, { fullDaysRead }, config)
}

/**
 * The number of recorded strength days in the review week that ends on `weekEnd`, at `now`. Null: one of its days isn't
 * known. The only place the score gets them from. TODO(Sulaman): the next pull request saves the finished days on the
 * phone; then those come from there and only today from the reading.
 */
export const recordedStrengthAt = ({ read }: RecordedWorkouts, now: Date): ((weekEnd: string) => number | null) => {
  if (!read) return () => null
  const { inputs, fullDaysRead, today } = inputsAt(read, now)
  const days = strengthDaysFromWorkouts(inputs, { fullDaysRead })
  return (weekEnd) => strengthDaysInWeek(days, daysBetween(weekEnd, today))?.length ?? null
}
