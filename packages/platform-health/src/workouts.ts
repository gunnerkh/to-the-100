import { toLocalDateKey } from './localDays'
import { unionMinutes } from './sleepNights'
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

// Overlapping strength recordings count once. Their own minutes are a limit too, because only those leave pauses out.
const strengthMinutesOf = (recordings: readonly RecordedWorkout[], longest: RecordedWorkout) => {
  const strength = recordings.filter(({ kind }) => kind === 'strength')
  const covered = unionMinutes(strength.map(({ start, end }) => ({ start: start.getTime(), end: end.getTime() })))
  const recorded = strength.reduce((total, { minutes }) => total + minutes, 0)
  return Math.min(covered, recorded, longest.minutes)
}

const toWorkout = (recordings: readonly RecordedWorkout[], longest: RecordedWorkout): Workout => ({
  date: toLocalDateKey(longest.start),
  start: longest.start,
  end: longest.end,
  minutes: longest.minutes,
  kind: kindOf(recordings, longest),
  strengthMinutes: strengthMinutesOf(recordings, longest),
  sourceIds: [...new Set(recordings.map(({ sourceId }) => sourceId))].sort(),
})

// Each workout once, oldest first, on the local day it started. Times and minutes come from its longest recording; minutes
// of several recordings are never added together, except separate strength parts inside one workout (`strengthMinutes`).
export const toWorkouts = (recordings: readonly RecordedWorkout[], range: LocalDayRange): Workout[] => {
  // Longest first, so every group is compared with its longest recording and can't grow from one workout into the next.
  const byLength = recordings
    .filter((recording) => lengthOf(recording) > 0)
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
