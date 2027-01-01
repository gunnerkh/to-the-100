import { coveredMs, mergeIntervals, minuteMs } from './intervals'
import type { Interval } from './intervals'
import { toLocalDateKey } from './localDays'
import type { LocalDayRange, RecordedWorkout, Workout } from './types'

const lengthOf = ({ start, end }: RecordedWorkout) => end.getTime() - start.getTime()

const overlapOf = (a: RecordedWorkout, b: RecordedWorkout) =>
  Math.min(a.end.getTime(), b.end.getTime()) - Math.max(a.start.getTime(), b.start.getTime())

// Nobody does two workouts at once, so recordings that share at least half of the shorter one are the same workout. The
// source can't decide it: a watch and a phone can write through one app, and one watch workout can come from two apps.
const isSameWorkout = (longest: RecordedWorkout, other: RecordedWorkout) => overlapOf(longest, other) * 2 >= lengthOf(other)

// The kind comes from a recording that covers at least half of the workout. Strength first, then any known kind: a watch
// often says "mixed cardio" or "other" where the person's strength app says strength.
const kindOf = (recordings: readonly RecordedWorkout[], longest: RecordedWorkout) => {
  const candidates = recordings.filter((recording) => overlapOf(longest, recording) * 2 >= lengthOf(longest))
  if (candidates.some(({ kind }) => kind === 'strength')) return 'strength'
  return candidates.find(({ kind }) => kind !== 'other')?.kind ?? longest.kind
}

// Recordings of the same time, oldest first: each group ends before the next begins.
const overlappingGroups = (recordings: readonly RecordedWorkout[]) => {
  const groups: RecordedWorkout[][] = []
  let groupEnd = Number.NEGATIVE_INFINITY
  for (const recording of [...recordings].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (recording.start.getTime() < groupEnd) groups.at(-1)?.push(recording)
    else groups.push([recording])
    groupEnd = Math.max(groupEnd, recording.end.getTime())
  }
  return groups
}

// The parts without pauses are put together, so what two recordings share counts once and a shared pause stays out. A
// recording whose pauses aren't known can't be placed: it counts only if it alone has more than the others together.
const activeMsOf = (group: readonly RecordedWorkout[]) => {
  const known = coveredMs(group.flatMap(({ active }) => active ?? []))
  const unknown = group.filter(({ active }) => active === null).map((recording) => Math.min(recording.minutes * minuteMs, lengthOf(recording)))
  return Math.max(known, ...unknown)
}

const strengthMinutesOf = (recordings: readonly RecordedWorkout[], longest: RecordedWorkout) => {
  const strength = recordings.filter(({ kind }) => kind === 'strength')
  const activeMs = overlappingGroups(strength).reduce((total, group) => total + activeMsOf(group), 0)
  return Math.min(Math.round(activeMs / minuteMs), longest.minutes)
}

const strengthActiveOf = (recordings: readonly RecordedWorkout[]): Interval[] | null => {
  const parts: Interval[] = []
  for (const { kind, active } of recordings) {
    if (kind !== 'strength') continue
    if (active === null) return null
    parts.push(...active)
  }
  return mergeIntervals(parts)
}

const strengthBoundsOf = (recordings: readonly RecordedWorkout[]): Interval[] =>
  mergeIntervals(
    recordings
      .filter(({ kind }) => kind === 'strength')
      .flatMap(({ active, start, end }) => active ?? [{ start: start.getTime(), end: end.getTime() }]),
  )

const toWorkout = (recordings: readonly RecordedWorkout[], longest: RecordedWorkout): Workout => ({
  date: toLocalDateKey(longest.start),
  start: longest.start,
  end: longest.end,
  minutes: longest.minutes,
  active: longest.active,
  kind: kindOf(recordings, longest),
  strengthMinutes: strengthMinutesOf(recordings, longest),
  strengthActive: strengthActiveOf(recordings),
  strengthBounds: strengthBoundsOf(recordings),
  sourceIds: [...new Set(recordings.map(({ sourceId }) => sourceId))].sort(),
})

// Without the recordings that started before `since`. Before `toWorkouts`, never after it: once recordings are one workout,
// the kind, strength minutes and source of a deleted one would stay in it, or it would take a later workout with it.
export const startedFrom = (recordings: readonly RecordedWorkout[], since: Date | null | undefined): readonly RecordedWorkout[] =>
  since ? recordings.filter(({ start }) => start.getTime() >= since.getTime()) : recordings

// Each workout once, oldest first, on the local day it started. Times and minutes come from its longest recording; minutes
// of several recordings are never added together, except separate strength parts inside one workout (`strengthMinutes`).
// A recording of more than `maxMinutes` whole minutes, pauses not counted, was forgotten. It is left out before the others are put
// together, or it would take the real workout inside it along.
export const toWorkouts = (recordings: readonly RecordedWorkout[], range: LocalDayRange, maxMinutes: number): Workout[] => {
  // Longest first, so every group is compared with its longest recording and can't grow from one workout into the next.
  const byLength = recordings
    .filter((recording) => lengthOf(recording) > 0 && recording.minutes <= maxMinutes)
    .sort((a, b) => lengthOf(b) - lengthOf(a) || a.start.getTime() - b.start.getTime() || a.sourceId.localeCompare(b.sourceId))
  const groups: { longest: RecordedWorkout; recordings: RecordedWorkout[] }[] = []
  for (const recording of byLength) {
    const group = groups.find(({ longest }) => isSameWorkout(longest, recording))
    if (group) group.recordings.push(recording)
    else groups.push({ longest: recording, recordings: [recording] })
  }
  return groups
    .map((group) => toWorkout(group.recordings, group.longest))
    .filter(({ date }) => range.dateKeys.includes(date))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}
