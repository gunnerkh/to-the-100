import { createI18n } from '@tothe100/core-i18n'
import { computeSleepCoverage, computeStepsCoverage, createLocalDayRange } from '@tothe100/platform-health'
import type { HealthCoverageReport } from '@tothe100/platform-health'
import { buildHealthSummaryText, formatLocalDateTime, nightLine, permissionLabelKey, splitMinutes } from './healthDebugText'

const now = new Date(2026, 10, 30, 9, 5)
const range = createLocalDayRange(30, now)
const days = range.dateKeys.map((date, index) => ({ date, steps: index < 24 ? 4321 : null }))
const nights = range.dateKeys.map((date, index) => ({
  date,
  sessionCount: index % 3 === 0 ? 1 : 0,
  asleepMinutes: index % 3 === 0 ? 425 : 0,
  inBedMinutes: 0,
  sourceIds: [],
}))

const report: HealthCoverageReport = {
  platform: 'ios',
  generatedAt: now,
  timeZone: 'Asia/Baku',
  range,
  permission: { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
  days,
  nights,
  stepsCoverage: computeStepsCoverage(days),
  sleepCoverage: computeSleepCoverage(nights),
  sources: {
    steps: [
      { id: 'com.apple.health.A1', name: "Sam's iPhone", isBuiltInDevice: true },
      { id: 'com.apple.health.B2', name: "Sam's Apple Watch", isBuiltInDevice: true },
    ],
    sleep: [{ id: 'com.ouraring.oura', name: 'Oura', isBuiltInDevice: false }],
  },
}

const meta = { osVersion: 'ios 18.1', appVersion: '0.1.0' }

describe('buildHealthSummaryText', () => {
  const english = createI18n({ language: 'en' })

  it('includes coverage counts, percentages, time zone and versions', () => {
    const text = buildHealthSummaryText(english.t, report, meta)

    expect(text).toContain('Days with any steps: 24 of 30 (80%)')
    expect(text).toContain('Days with 500 steps or more: 24 of 30 (80%)')
    expect(text).toContain('Nights with sleep: 10 of 30 (33%)')
    expect(text).toContain('Time zone: Asia/Baku')
    expect(text).toContain('System version: ios 18.1')
    expect(text).toContain('App version: 0.1.0')
    expect(text).toContain('Connected')
  })

  it('never includes per-day values or device names', () => {
    const text = buildHealthSummaryText(english.t, report, meta)

    expect(text).not.toContain('4321')
    expect(text).not.toContain('4,321')
    expect(text).not.toContain('Sam')
    expect(text).toContain('Steps: Apple device (built-in sensor)')
    expect(text).toContain('Sleep: Oura')
    expect(text).toContain('Per-day values are not included.')
  })

  it.each(['az', 'ja'])('is fully translated in %s', (language) => {
    const text = buildHealthSummaryText(createI18n({ language }).t, report, meta)

    expect(text).not.toMatch(/debugHealth\./)
    expect(text).not.toContain('Days with any steps')
  })

  it('says when no sources were found', () => {
    const text = buildHealthSummaryText(english.t, { ...report, sources: { steps: [], sleep: [] } }, meta)

    expect(text).toContain('Steps: None found')
  })
})

describe('permissionLabelKey', () => {
  it('uses the combined denied-or-unknown wording on iOS only', () => {
    const permission = { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] } as const

    expect(permissionLabelKey('ios', permission)).toBe('debugHealth.state.deniedOrUnknownIos')
    expect(permissionLabelKey('android', permission)).toBe('debugHealth.state.deniedOrUnknownAndroid')
  })
})

describe('nightLine', () => {
  const { t } = createI18n({ language: 'en' })

  it('shows asleep time, falling back to in-bed time for phone-only schedules', () => {
    expect(nightLine(t, { date: '2026-11-30', sessionCount: 1, asleepMinutes: 425, inBedMinutes: 480, sourceIds: [] })).toBe(
      '2026-11-30: 7\u00A0h 5\u00A0min asleep',
    )
    expect(nightLine(t, { date: '2026-11-30', sessionCount: 1, asleepMinutes: 0, inBedMinutes: 480, sourceIds: [] })).toBe(
      '2026-11-30: 8\u00A0h 0\u00A0min in bed',
    )
    expect(nightLine(t, { date: '2026-11-30', sessionCount: 0, asleepMinutes: 0, inBedMinutes: 0, sourceIds: [] })).toBe(
      '2026-11-30: no sleep recorded',
    )
  })
})

describe('formatLocalDateTime and splitMinutes', () => {
  it('formats local time with the UTC offset', () => {
    expect(formatLocalDateTime(now)).toMatch(/^2026-11-30 09:05 UTC[+-]\d{2}:\d{2}$/)
  })

  it('splits minutes into hours and minutes', () => {
    expect(splitMinutes(425)).toEqual({ hours: 7, minutes: 5 })
  })
})
