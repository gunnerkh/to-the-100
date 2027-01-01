import { currentScoringConfig, type ScoringConfig } from './consts/scoringConfig'
import type { WorkoutKind } from './types'

// Active minutes and strength days from the workouts a watch, phone or app recorded (scoring spec 6.1 and 6.4; Dr. Fatima,
// rulings-2026-12-27-active-minutes.md). The health reader has left out recordings that are too long
// (`workoutMaxMinutes`) and joined recordings of the same workout. Here only the time that two workouts still share is
// taken away.

/** Milliseconds since 1970, start before end. */
type TimeSpan = { start: number; end: number }

/** One workout, joined from all its recordings. */
export type WorkoutInput = {
  /** Calendar days from the day it started to today, midnight to midnight as for steps (spec 5). 0 = today. */
  daysAgo: number
  startMs: number
  endMs: number
  /** Without pauses, where the phone knows them. */
  minutes: number
  /** When it was going on, without the pauses. Null: the pauses aren't known. */
  active: readonly TimeSpan[] | null
  kind: WorkoutKind
  /** The strength part, whatever `kind` is. At most `minutes`. */
  strengthMinutes: number
  /**
   * When the strength was. Real times: a part can lie in a pause of `active` or outside the workout, and together they can
   * be more than `strengthMinutes`. Empty: no strength. Null: the pauses of a strength recording aren't known.
   */
  strengthActive: readonly TimeSpan[] | null
  /** As `strengthActive`, but a strength recording whose pauses aren't known is here from start to end. Never null. */
  strengthBounds: readonly TimeSpan[]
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

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

/** Oldest first, overlapping ones joined. */
const joined = (spans: readonly TimeSpan[]): TimeSpan[] => {
  const result: TimeSpan[] = []
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    const last = result.at(-1)
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else result.push({ ...span })
  }
  return result
}

const minutesIn = (spans: readonly TimeSpan[]): number => sum(joined(spans).map(({ start, end }) => end - start)) / minuteMs

/** Minutes of `spans` that lie inside `taken`. Minutes that several of them cover count once. */
const minutesShared = (spans: readonly TimeSpan[], taken: readonly TimeSpan[]): number => {
  const others = joined(taken)
  const sharedMs = joined(spans).flatMap((span) =>
    others.map((other) => Math.max(0, Math.min(span.end, other.end) - Math.max(span.start, other.start))),
  )
  return sum(sharedMs) / minuteMs
}

const wholeTimeOf = ({ startMs, endMs }: WorkoutInput): TimeSpan[] => [{ start: startMs, end: endMs }]

/** Without known pauses, the whole time from start to end. */
const activeTimeOf = (workout: WorkoutInput): readonly TimeSpan[] => workout.active ?? wholeTimeOf(workout)

/** Without known pauses, the whole time of the strength recording, also inside another kind. */
const strengthTimeOf = ({ strengthActive, strengthBounds }: WorkoutInput): readonly TimeSpan[] => strengthActive ?? strengthBounds

/** Minutes of a workout that are neither strength nor already counted in an earlier one. */
const minutesLeft = (workout: WorkoutInput, others: readonly WorkoutInput[], earlier: readonly WorkoutInput[]): number => {
  const taken = [...others.flatMap(strengthTimeOf), ...earlier.flatMap(activeTimeOf)]
  if (workout.active === null || workout.strengthActive === null) {
    // The own strength comes off once, and only its part inside the workout. Then what the others share beyond it.
    const time = activeTimeOf(workout)
    const ownStrength = strengthTimeOf(workout)
    const strengthInside = Math.min(workout.strengthMinutes, minutesShared(time, ownStrength))
    const sharedBeyondStrength = minutesShared(time, [...taken, ...ownStrength]) - minutesShared(time, ownStrength)
    return nonNegative(workout.minutes - strengthInside - sharedBeyondStrength)
  }
  return nonNegative(workout.minutes - minutesShared(workout.active, [...taken, ...workout.strengthActive]))
}

/**
 * Active minutes of the last `windows.activityDays` full days, 0 when there were none. Today waits until it is over, as for
 * steps. Null (not measured, never 0) when workouts can't be read (`null`) or those days weren't all read. Whether the
 * minutes count is decided with the other Activity parts (`scoreActivity`).
 */
export const activeMinutesFromWorkouts = (
  workouts: readonly WorkoutInput[] | null,
  { fullDaysRead }: WorkoutsReadOptions,
  config: ScoringConfig = currentScoringConfig,
): number | null => {
  const { timesCounted } = config.activity.workouts
  // Not `<`: with NaN that would let an unknown number of days pass.
  if (workouts === null || !(fullDaysRead >= config.windows.activityDays)) return null
  // Shared time goes to strength first, then to the kind that counts more. Workouts of other days take no time from these.
  const ordered = workouts
    .filter(({ daysAgo }) => daysAgo >= 1 && daysAgo <= config.windows.activityDays)
    .sort((a, b) => timesCounted[b.kind] - timesCounted[a.kind] || a.startMs - b.startMs)
  return sum(
    ordered.map((workout, index) => {
      const others = ordered.filter((other) => other !== workout)
      return minutesLeft(workout, others, ordered.slice(0, index)) * timesCounted[workout.kind]
    }),
  )
}

/** Each workout's day and strength minutes. Shared time counts once; where the time is known, it goes first. */
const strengthMinutesEach = (workouts: readonly WorkoutInput[]) => {
  const known = workouts.filter(({ strengthActive }) => strengthActive !== null)
  // Most strength first: a few minutes somewhere in a long recording must not take away a real strength workout.
  const unknown = workouts.filter(({ strengthActive }) => strengthActive === null).sort((a, b) => nonNegative(b.strengthMinutes) - nonNegative(a.strengthMinutes))
  const ordered = [...known, ...unknown]
  return ordered.map((workout, index) => {
    const taken = ordered.slice(0, index).flatMap(strengthTimeOf)
    const minutes = workout.strengthActive ? minutesIn(workout.strengthActive) : nonNegative(workout.strengthMinutes)
    return { daysAgo: workout.daysAgo, minutes: nonNegative(minutes - minutesShared(strengthTimeOf(workout), taken)) }
  })
}

/**
 * The strength days of one review week: how many days ago each was, newest first. `weekAgeDays` is the days from the
 * week's last day to today in calendar days from midnight, as `daysAgo`. It isn't the week's `ageDays`: that counts from the
 * check-in day (04:00), so between 00:00 and 04:00 it is one less. A day needs
 * `fitness.strengthDayMinMinutes` of recorded strength, added together, in whole minutes as in the health reader. The
 * days themselves, so a day that was also logged in the app counts once. Null when workouts can't be read or the week
 * wasn't read to its first day. The person's own answer still wins (`strengthDaysForWeek`).
 */
export const strengthDaysFromWorkouts = (
  workouts: readonly WorkoutInput[] | null,
  { weekAgeDays, fullDaysRead }: WorkoutsReadOptions & { weekAgeDays: number },
  config: ScoringConfig = currentScoringConfig,
): number[] | null => {
  const firstDayAgo = weekAgeDays + daysPerWeek - 1
  if (workouts === null || !(fullDaysRead >= firstDayAgo)) return null
  const minutesByDay = new Map<number, number>()
  for (const { daysAgo, minutes } of strengthMinutesEach(workouts)) {
    minutesByDay.set(daysAgo, (minutesByDay.get(daysAgo) ?? 0) + minutes)
  }
  return [...minutesByDay]
    .filter(([daysAgo, minutes]) => daysAgo >= weekAgeDays && daysAgo <= firstDayAgo && Math.round(minutes) >= config.fitness.strengthDayMinMinutes)
    .map(([daysAgo]) => daysAgo)
    .sort((a, b) => a - b)
}
