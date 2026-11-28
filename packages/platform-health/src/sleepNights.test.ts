import { describe, expect, it } from 'vitest'
import { createLocalDayRange } from './localDays'
import { toSleepNights, toSleepSessions, unionMinutes } from './sleepNights'
import type { SleepSegment, SleepSegmentKind } from './types'

const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute)

const segment = (
  start: Date,
  end: Date,
  kind: SleepSegmentKind = 'asleep',
  sourceId = 'com.apple.health.watch',
): SleepSegment => ({ start, end, kind, sourceId })

const range = createLocalDayRange(3, at(5, 12))

describe('unionMinutes', () => {
  it('counts overlapping intervals once', () => {
    const intervals = [
      { start: 0, end: 60 * 60_000 },
      { start: 30 * 60_000, end: 90 * 60_000 },
      { start: 120 * 60_000, end: 150 * 60_000 },
    ]

    expect(unionMinutes(intervals)).toBe(120)
  })

  it('is 0 for no intervals', () => {
    expect(unionMinutes([])).toBe(0)
  })
})

describe('toSleepSessions', () => {
  it('merges phone and watch recording the same night into one session', () => {
    const sessions = toSleepSessions([
      segment(at(3, 23), at(4, 7), 'asleep', 'watch'),
      segment(at(3, 22, 30), at(4, 7, 15), 'inBed', 'iphone'),
    ])

    expect(sessions).toHaveLength(1)
    expect(sessions[0]).toMatchObject({ asleepMinutes: 480, inBedMinutes: 525, sourceIds: ['iphone', 'watch'] })
  })

  it('keeps a night with a short wake-up as one session', () => {
    const sessions = toSleepSessions([
      segment(at(3, 23), at(4, 2)),
      segment(at(4, 2), at(4, 2, 20), 'awake'),
      segment(at(4, 2, 20), at(4, 6)),
    ])

    expect(sessions).toHaveLength(1)
    expect(sessions[0]?.asleepMinutes).toBe(400)
  })

  it('starts a new session after a gap longer than an hour', () => {
    expect(toSleepSessions([segment(at(4, 1), at(4, 6)), segment(at(4, 14), at(4, 14, 40))])).toHaveLength(2)
  })

  it('ignores awake-only data and segments that end before they start', () => {
    expect(toSleepSessions([segment(at(4, 1), at(4, 2), 'awake'), segment(at(4, 6), at(4, 5))])).toEqual([])
  })
})

describe('toSleepNights', () => {
  it('assigns sleep that crosses midnight to the wake-up day', () => {
    const nights = toSleepNights([segment(at(3, 23), at(4, 7))], range)

    expect(nights.map((night) => [night.date, night.sessionCount, night.asleepMinutes])).toEqual([
      ['2026-11-03', 0, 0],
      ['2026-11-04', 1, 480],
      ['2026-11-05', 0, 0],
    ])
  })

  it('adds a nap to the same day as the night before it', () => {
    const nights = toSleepNights([segment(at(3, 23), at(4, 7)), segment(at(4, 14), at(4, 14, 30))], range)

    expect(nights[1]).toMatchObject({ date: '2026-11-04', sessionCount: 2, asleepMinutes: 510 })
  })

  it('counts an in-bed-only night from a phone sleep schedule', () => {
    const nights = toSleepNights([segment(at(4, 23), at(5, 6, 30), 'inBed', 'iphone')], range)

    expect(nights[2]).toEqual({
      date: '2026-11-05',
      sessionCount: 1,
      asleepMinutes: 0,
      inBedMinutes: 450,
      sourceIds: ['iphone'],
    })
  })

  it('drops sessions that end outside the range', () => {
    expect(toSleepNights([segment(at(1, 23), at(2, 7))], range).every((night) => night.sessionCount === 0)).toBe(true)
  })
})
