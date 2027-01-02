import { describe, expect, it, vi } from 'vitest'
import { readHealthCoverageReport } from './coverageReport'
import type { HealthAdapter, HealthPermissionStatus, HealthPlatform, LocalDayRange } from './types'

const now = new Date(2026, 10, 30, 20)

const createFakeAdapter = (
  platform: HealthPlatform,
  permission: HealthPermissionStatus,
  stepsForDay: (index: number) => number | null = () => null,
): HealthAdapter => ({
  platform,
  getPermissionStatus: vi.fn(async () => permission),
  requestPermissions: vi.fn(async () => permission),
  readDailySteps: vi.fn(async (range: LocalDayRange) =>
    range.dateKeys.map((date, index) => ({ date, steps: stepsForDay(index) })),
  ),
  readSleepSegments: vi.fn(async () => [
    { start: new Date(2026, 10, 29, 23), end: new Date(2026, 10, 30, 7), kind: 'asleep' as const, sourceId: 'watch' },
  ]),
  readDataSources: vi.fn(async () => ({
    steps: [{ id: 'com.apple.health.1', name: 'iPhone', isBuiltInDevice: true }],
    sleep: [],
  })),
  readWorkouts: vi.fn(async () => []),
  canReadWorkouts: vi.fn(async () => null),
  canReadWeights: vi.fn(async () => null),
  readWeights: vi.fn(async () => []),
  canReadBloodPressure: vi.fn(async () => null),
  readBloodPressure: vi.fn(async () => []),
  readProfileDetails: vi.fn(async () => ({ birthYear: null, sex: null, heightCm: null, wheelchair: null })),
  openSettings: vi.fn(async () => undefined),
})

describe('readHealthCoverageReport', () => {
  it('reads 30 days and summarises steps and sleep coverage', async () => {
    const adapter = createFakeAdapter(
      'android',
      { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
      (index) => (index % 2 === 0 ? 6000 : 200),
    )

    const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

    expect(report.range.dateKeys).toHaveLength(30)
    expect(report.days).toHaveLength(30)
    expect(report.stepsCoverage).toMatchObject({ totalDays: 30, daysWithSteps: 30, daysAtLeastThreshold: 15 })
    expect(report.sleepCoverage).toEqual({ totalNights: 30, nightsWithSleep: 1, percentWithSleep: 3 })
    expect(report.nights.at(-1)).toMatchObject({ date: '2026-11-30', asleepMinutes: 480 })
    expect(report).toMatchObject({ platform: 'android', timeZone: 'Asia/Baku', generatedAt: now })
  })

  it.each(['notInstalled', 'unsupported'] as const)('does not read anything when Health is %s', async (state) => {
    const adapter = createFakeAdapter('android', { state, canRequest: false, grantedDataTypes: [] })

    const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Tokyo', now })

    expect(adapter.readDailySteps).not.toHaveBeenCalled()
    expect(adapter.readSleepSegments).not.toHaveBeenCalled()
    expect(adapter.readDataSources).not.toHaveBeenCalled()
    expect(report.days.every((day) => day.steps === null)).toBe(true)
    expect(report.stepsCoverage.daysWithSteps).toBe(0)
    expect(report.sources).toEqual({ steps: [], sleep: [] })
    expect(report.permission.state).toBe(state)
  })

  it('shows iOS as granted when data came back', async () => {
    const adapter = createFakeAdapter('ios', { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] }, () => 3000)

    const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

    expect(report.permission).toEqual({ state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  })

  it('keeps iOS denied-or-unknown when nothing came back', async () => {
    const adapter = createFakeAdapter('ios', { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] })
    vi.mocked(adapter.readSleepSegments).mockResolvedValue([])

    const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

    expect(report.permission.state).toBe('deniedOrUnknown')
  })

  describe('Android with only one type allowed (RF-155)', () => {
    const refused = async () => {
      throw new Error('SecurityException')
    }

    it('only steps: steps are read, sleep is no data', async () => {
      const adapter = createFakeAdapter('android', { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: ['steps'] }, () => 6000)
      vi.mocked(adapter.readSleepSegments).mockImplementation(refused)

      const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

      expect(report.stepsCoverage.daysWithSteps).toBe(30)
      expect(report.nights.every((night) => night.sessionCount === 0)).toBe(true)
      expect(adapter.readSleepSegments).not.toHaveBeenCalled()
      expect(adapter.readDataSources).toHaveBeenCalledWith(report.range, ['steps'])
    })

    it('only sleep: sleep is read, steps are no data and never 0', async () => {
      const adapter = createFakeAdapter('android', { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: ['sleep'] })
      vi.mocked(adapter.readDailySteps).mockImplementation(refused)

      const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

      expect(report.sleepCoverage.nightsWithSleep).toBe(1)
      expect(report.days).toHaveLength(30)
      expect(report.days.every((day) => day.steps === null)).toBe(true)
      expect(adapter.readDataSources).toHaveBeenCalledWith(report.range, ['sleep'])
    })

    it('nothing allowed any more: nothing is read', async () => {
      const adapter = createFakeAdapter('android', { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] })

      const report = await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

      expect(report.sleepCoverage.nightsWithSleep).toBe(0)
      expect(adapter.readDailySteps).not.toHaveBeenCalled()
      expect(adapter.readSleepSegments).not.toHaveBeenCalled()
      expect(adapter.readDataSources).not.toHaveBeenCalled()
    })

    it('a real error in the allowed type still fails', async () => {
      const adapter = createFakeAdapter('android', { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: ['steps'] })
      vi.mocked(adapter.readDailySteps).mockRejectedValue(new Error('read failed'))

      await expect(readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })).rejects.toThrow('read failed')
    })
  })

  it('iPhone: everything is asked for, because it never says what is allowed', async () => {
    const adapter = createFakeAdapter('ios', { state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] })

    await readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })

    expect(adapter.readDailySteps).toHaveBeenCalledTimes(1)
    expect(adapter.readSleepSegments).toHaveBeenCalledTimes(1)
    expect(adapter.readDataSources).toHaveBeenCalledTimes(1)
  })

  it('passes read errors to the caller', async () => {
    const adapter = createFakeAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
    vi.mocked(adapter.readDailySteps).mockRejectedValue(new Error('read failed'))

    await expect(readHealthCoverageReport(adapter, { timeZone: 'Asia/Baku', now })).rejects.toThrow('read failed')
  })
})
