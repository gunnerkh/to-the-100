import { sleepSessionGapMinutes } from './consts'
import { toLocalDateKey } from './localDays'
import type { LocalDayRange, SleepNight, SleepSegment, SleepSegmentKind, SleepSession } from './types'

type Interval = { start: number; end: number }

const minuteMs = 60_000

const isValidSegment = (segment: SleepSegment) => segment.end.getTime() > segment.start.getTime()

// Total minutes covered by the intervals, counting overlaps once (phone and watch recording the same night).
export const unionMinutes = (intervals: readonly Interval[]): number => {
  const sorted = [...intervals].sort((a, b) => a.start - b.start)
  let totalMs = 0
  let current: Interval | undefined
  for (const interval of sorted) {
    if (current && interval.start <= current.end) {
      current.end = Math.max(current.end, interval.end)
      continue
    }
    if (current) {
      totalMs += current.end - current.start
    }
    current = { ...interval }
  }
  if (current) {
    totalMs += current.end - current.start
  }
  return Math.round(totalMs / minuteMs)
}

const intervalsOfKind = (segments: readonly SleepSegment[], kind: SleepSegmentKind): Interval[] =>
  segments
    .filter((segment) => segment.kind === kind)
    .map((segment) => ({ start: segment.start.getTime(), end: segment.end.getTime() }))

const toSession = (segments: readonly SleepSegment[]): SleepSession => ({
  start: new Date(Math.min(...segments.map((segment) => segment.start.getTime()))),
  end: new Date(Math.max(...segments.map((segment) => segment.end.getTime()))),
  asleepMinutes: unionMinutes(intervalsOfKind(segments, 'asleep')),
  inBedMinutes: unionMinutes(intervalsOfKind(segments, 'inBed')),
  sourceIds: [...new Set(segments.map((segment) => segment.sourceId))].sort(),
})

// Groups asleep and in-bed segments from every source into sessions. Awake segments never start a session.
export const toSleepSessions = (
  segments: readonly SleepSegment[],
  maxGapMinutes: number = sleepSessionGapMinutes,
): SleepSession[] => {
  const sleepSegments = segments
    .filter((segment) => segment.kind !== 'awake' && isValidSegment(segment))
    .sort((a, b) => a.start.getTime() - b.start.getTime())

  const groups: SleepSegment[][] = []
  let groupEnd = Number.NEGATIVE_INFINITY
  for (const segment of sleepSegments) {
    const lastGroup = groups.at(-1)
    if (lastGroup && segment.start.getTime() <= groupEnd + maxGapMinutes * minuteMs) {
      lastGroup.push(segment)
    } else {
      groups.push([segment])
    }
    groupEnd = Math.max(groupEnd, segment.end.getTime())
  }
  return groups.map(toSession)
}

// One entry per day of the range. Each session counts on the local date it ended; naps add to that day.
export const toSleepNights = (segments: readonly SleepSegment[], range: LocalDayRange): SleepNight[] => {
  const sessionsByDate = new Map<string, SleepSession[]>()
  for (const session of toSleepSessions(segments)) {
    const date = toLocalDateKey(session.end)
    sessionsByDate.set(date, [...(sessionsByDate.get(date) ?? []), session])
  }
  return range.dateKeys.map((date) => {
    const sessions = sessionsByDate.get(date) ?? []
    return {
      date,
      sessionCount: sessions.length,
      asleepMinutes: sessions.reduce((sum, session) => sum + session.asleepMinutes, 0),
      inBedMinutes: sessions.reduce((sum, session) => sum + session.inBedMinutes, 0),
      sourceIds: [...new Set(sessions.flatMap((session) => session.sourceIds))].sort(),
    }
  })
}
