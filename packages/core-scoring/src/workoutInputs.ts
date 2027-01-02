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

/** What takes shared time from another workout. `minutesToTake`: the most it may take from all of them together. */
type Taker = { time: readonly TimeSpan[]; minutesToTake: number }

/** With known pauses, the real shared time. Without them only its own minutes: they lie somewhere between start and end. */
const takerOf = (time: readonly TimeSpan[], hasKnownPauses: boolean, ownMinutes: number): Taker => ({
  time,
  minutesToTake: hasKnownPauses ? Infinity : nonNegative(ownMinutes),
})

const strengthTakerOf = (workout: WorkoutInput): Taker => takerOf(strengthTimeOf(workout), workout.strengthActive !== null, workout.strengthMinutes)

/**
 * What is left of `minutes`, going on during `time`, once the takers took the time they share with it (spec 6.1, "Nothing
 * counts twice"). Lowers `minutesToTake` of the ones without known pauses: what they took here they can't take again.
 */
const minutesAfter = (minutes: number, time: readonly TimeSpan[], takers: readonly Taker[]): number => {
  const known = takers.filter(({ minutesToTake }) => minutesToTake === Infinity).flatMap((taker) => taker.time)
  const sharedWithKnown = minutesShared(time, known)
  const left = nonNegative(minutes) - sharedWithKnown
  // Several without known pauses together never take more than all the time they cover here.
  let canBeTaken = Math.min(left, minutesShared(time, takers.flatMap((taker) => taker.time)) - sharedWithKnown)
  let taken = 0
  for (const taker of takers) {
    if (taker.minutesToTake === Infinity) continue
    const shared = minutesShared(time, [...known, ...taker.time]) - sharedWithKnown
    const takes = nonNegative(Math.min(shared, taker.minutesToTake, canBeTaken))
    taker.minutesToTake -= takes
    canBeTaken -= takes
    taken += takes
  }
  return nonNegative(left - taken)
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
  const takers = ordered.map(strengthTakerOf)
  let total = 0
  for (const workout of ordered) {
    const minutes = minutesAfter(workout.minutes, activeTimeOf(workout), takers)
    total += minutes * timesCounted[workout.kind]
    takers.push(takerOf(activeTimeOf(workout), workout.active !== null, minutes))
  }
  return total
}

/** Each workout's day and strength minutes. Shared time counts once; where the time is known, it goes first. */
const strengthMinutesEach = (workouts: readonly WorkoutInput[]) => {
  const known = workouts.filter(({ strengthActive }) => strengthActive !== null)
  // Most strength first: a few minutes somewhere in a long recording must not take away a real strength workout.
  const unknown = workouts.filter(({ strengthActive }) => strengthActive === null).sort((a, b) => nonNegative(b.strengthMinutes) - nonNegative(a.strengthMinutes))
  const takers: Taker[] = []
  return [...known, ...unknown].map((workout) => {
    const ownMinutes = workout.strengthActive ? minutesIn(workout.strengthActive) : workout.strengthMinutes
    const minutes = minutesAfter(ownMinutes, strengthTimeOf(workout), takers)
    takers.push(strengthTakerOf(workout))
    return { daysAgo: workout.daysAgo, minutes }
  })
}

/** Whether a day had enough recorded strength. Only for days that are known: a missing day couldn't be read. */
export type RecordedStrengthDay = {
  /** In calendar days, as `WorkoutInput.daysAgo`. */
  daysAgo: number
  hasStrength: boolean
}

/**
 * Every day that was read, today as far as it has gone, newest first. A day needs `fitness.strengthDayMinMinutes` of
 * recorded strength, added together, in whole minutes as in the health reader. Null when workouts can't be read.
 */
export const strengthDaysFromWorkouts = (
  workouts: readonly WorkoutInput[] | null,
  { fullDaysRead }: WorkoutsReadOptions,
  config: ScoringConfig = currentScoringConfig,
): RecordedStrengthDay[] | null => {
  if (workouts === null || !Number.isFinite(fullDaysRead) || fullDaysRead < 0) return null
  const minutesByDay = new Map<number, number>()
  for (const { daysAgo, minutes } of strengthMinutesEach(workouts)) {
    minutesByDay.set(daysAgo, (minutesByDay.get(daysAgo) ?? 0) + minutes)
  }
  return Array.from({ length: Math.floor(fullDaysRead) + 1 }, (_, daysAgo) => ({
    daysAgo,
    hasStrength: Math.round(minutesByDay.get(daysAgo) ?? 0) >= config.fitness.strengthDayMinMinutes,
  }))
}

/**
 * The strength days of one review week: how many days ago each was, newest first. `weekAgeDays` is the days from the
 * week's last day to today in calendar days from midnight, as `daysAgo`. It isn't the week's `ageDays`: that counts from the
 * check-in day (04:00), so between 00:00 and 04:00 it is one less. The days themselves, so a day that was also logged in
 * the app counts once. Null when one of the 7 days isn't known. The person's own answer still wins (`strengthDaysForWeek`).
 */
export const strengthDaysInWeek = (days: readonly RecordedStrengthDay[] | null, weekAgeDays: number): number[] | null => {
  const week = (days ?? []).filter(({ daysAgo }) => daysAgo >= weekAgeDays && daysAgo < weekAgeDays + daysPerWeek)
  if (new Set(week.map(({ daysAgo }) => daysAgo)).size < daysPerWeek) return null
  return week
    .filter(({ hasStrength }) => hasStrength)
    .map(({ daysAgo }) => daysAgo)
    .sort((a, b) => a - b)
}
