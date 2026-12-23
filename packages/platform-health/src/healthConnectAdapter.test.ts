import { beforeEach, describe, expect, it, vi } from 'vitest'

const healthConnect = vi.hoisted(() => ({
  SdkAvailabilityStatus: { SDK_UNAVAILABLE: 1, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2, SDK_AVAILABLE: 3 },
  SleepStageType: { UNKNOWN: 0, AWAKE: 1, SLEEPING: 2, OUT_OF_BED: 3, LIGHT: 4, DEEP: 5, REM: 6 },
  getSdkStatus: vi.fn(),
  initialize: vi.fn(),
  openHealthConnectSettings: vi.fn(),
  getGrantedPermissions: vi.fn(),
  requestPermission: vi.fn(),
  aggregateGroupByPeriod: vi.fn(),
  aggregateRecord: vi.fn(),
  readRecords: vi.fn(),
}))

vi.mock('react-native-health-connect', () => healthConnect)

const { createHealthConnectAdapter, grantedDataTypesFrom, sleepRecordToSegments, toSleepStageKind } = await import(
  './healthConnectAdapter'
)
const { createLocalDayRange } = await import('./localDays')

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))
const readSteps = { accessType: 'read', recordType: 'Steps' }
const readSleep = { accessType: 'read', recordType: 'SleepSession' }

beforeEach(() => {
  vi.clearAllMocks()
  healthConnect.getSdkStatus.mockResolvedValue(healthConnect.SdkAvailabilityStatus.SDK_AVAILABLE)
  healthConnect.initialize.mockResolvedValue(true)
  healthConnect.getGrantedPermissions.mockResolvedValue([])
})

describe('createHealthConnectAdapter permissions', () => {
  it.each([
    [1, 'unsupported'],
    [2, 'notInstalled'],
  ] as const)('maps SDK status %i to %s without initialising', async (sdkStatus, state) => {
    healthConnect.getSdkStatus.mockResolvedValue(sdkStatus)

    expect((await createHealthConnectAdapter().getPermissionStatus()).state).toBe(state)
    expect(healthConnect.initialize).not.toHaveBeenCalled()
  })

  it('is granted when steps and sleep read access are granted', async () => {
    healthConnect.getGrantedPermissions.mockResolvedValue([readSteps, readSleep])

    expect((await createHealthConnectAdapter().getPermissionStatus()).state).toBe('granted')
  })

  it('initialises Health Connect only once', async () => {
    const adapter = createHealthConnectAdapter()

    await adapter.getPermissionStatus()
    await adapter.getPermissionStatus()

    expect(healthConnect.initialize).toHaveBeenCalledTimes(1)
  })

  it('throws and retries initialisation next time when it fails', async () => {
    healthConnect.initialize.mockResolvedValueOnce(false)
    const adapter = createHealthConnectAdapter()

    await expect(adapter.getPermissionStatus()).rejects.toThrow()
    await expect(adapter.getPermissionStatus()).resolves.toMatchObject({ state: 'deniedOrUnknown' })
    expect(healthConnect.initialize).toHaveBeenCalledTimes(2)
  })

  it('tries again after a start that failed with an error, instead of failing until the app restarts', async () => {
    healthConnect.initialize.mockRejectedValueOnce(new Error('Service not available'))
    const adapter = createHealthConnectAdapter()

    await expect(adapter.requestPermissions()).rejects.toThrow('Service not available')
    healthConnect.requestPermission.mockResolvedValue([readSteps, readSleep])
    await expect(adapter.requestPermissions()).resolves.toMatchObject({ state: 'granted' })
    expect(healthConnect.initialize).toHaveBeenCalledTimes(2)
  })

  it('requests read access for steps and sleep only (no write, background or history access)', async () => {
    healthConnect.requestPermission.mockResolvedValue([readSteps])

    const status = await createHealthConnectAdapter().requestPermissions()

    expect(healthConnect.requestPermission).toHaveBeenCalledWith([readSteps, readSleep])
    expect(status).toEqual({ state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: ['steps'] })
  })

  it('does not open the permission sheet when Health Connect is not installed', async () => {
    healthConnect.getSdkStatus.mockResolvedValue(2)

    expect((await createHealthConnectAdapter().requestPermissions()).state).toBe('notInstalled')
    expect(healthConnect.requestPermission).not.toHaveBeenCalled()
  })

  it('opens the Health Connect settings', async () => {
    await createHealthConnectAdapter().openSettings()

    expect(healthConnect.openHealthConnectSettings).toHaveBeenCalledTimes(1)
  })

  it('ignores write permissions and unrelated record types', () => {
    expect(
      grantedDataTypesFrom([
        { accessType: 'write', recordType: 'Steps' },
        { accessType: 'read', recordType: 'HeartRate' },
        readSleep,
      ]),
    ).toEqual(['sleep'])
  })
})

describe('createHealthConnectAdapter reads', () => {
  it('reads daily totals with a one-day period slicer and keeps days without data as null', async () => {
    healthConnect.aggregateGroupByPeriod.mockResolvedValue([
      { startTime: '2026-11-01T00:00', endTime: '2026-11-02T00:00', result: { COUNT_TOTAL: 5230, dataOrigins: ['android'] } },
      { startTime: '2026-11-02T00:00', endTime: '2026-11-03T00:00', result: { COUNT_TOTAL: 0, dataOrigins: [] } },
      { startTime: '2026-11-03T00:00', endTime: '2026-11-03T18:00', result: { COUNT_TOTAL: 0, dataOrigins: ['android'] } },
    ])

    const days = await createHealthConnectAdapter().readDailySteps(range)

    expect(healthConnect.aggregateGroupByPeriod).toHaveBeenCalledWith({
      recordType: 'Steps',
      timeRangeFilter: { operator: 'between', startTime: range.start.toISOString(), endTime: range.end.toISOString() },
      timeRangeSlicer: { period: 'DAYS', length: 1 },
    })
    expect(days).toEqual([
      { date: '2026-11-01', steps: 5230 },
      { date: '2026-11-02', steps: null },
      { date: '2026-11-03', steps: 0 },
    ])
  })

  it('reads every page of sleep sessions', async () => {
    const record = (day: number) => ({
      startTime: new Date(2026, 10, day - 1, 23).toISOString(),
      endTime: new Date(2026, 10, day, 7).toISOString(),
      metadata: { dataOrigin: 'com.sec.android.app.shealth' },
    })
    healthConnect.readRecords
      .mockResolvedValueOnce({ records: [record(2)], pageToken: 'next' })
      .mockResolvedValueOnce({ records: [record(3)] })

    const segments = await createHealthConnectAdapter().readSleepSegments(range)

    expect(healthConnect.readRecords).toHaveBeenCalledTimes(2)
    expect(healthConnect.readRecords.mock.calls[1]?.[1]).toMatchObject({ pageToken: 'next' })
    expect(segments).toHaveLength(2)
  })

  it('lists step sources from the aggregate and sleep sources from the records', async () => {
    healthConnect.aggregateRecord.mockResolvedValue({ COUNT_TOTAL: 9000, dataOrigins: ['com.google.android.apps.fitness'] })
    healthConnect.readRecords.mockResolvedValue({
      records: [
        { startTime: '2026-11-02T22:00:00Z', endTime: '2026-11-03T06:00:00Z', metadata: { dataOrigin: 'com.mi.health' } },
        { startTime: '2026-11-01T22:00:00Z', endTime: '2026-11-02T06:00:00Z', metadata: {} },
      ],
    })

    expect(await createHealthConnectAdapter().readDataSources(range)).toEqual({
      steps: [{ id: 'com.google.android.apps.fitness', name: 'Google Fit', isBuiltInDevice: false }],
      sleep: [{ id: 'com.mi.health', name: 'Mi Fitness', isBuiltInDevice: false }],
    })
  })
})

describe('data sources with only one type allowed (RF-155)', () => {
  it.each(['steps', 'sleep'] as const)('only %s: the other is not read', async (allowed) => {
    healthConnect.aggregateRecord.mockImplementation(async () => {
      if (allowed !== 'steps') throw new Error('SecurityException')
      return { COUNT_TOTAL: 9000, dataOrigins: ['com.google.android.apps.fitness'] }
    })
    healthConnect.readRecords.mockImplementation(async () => {
      if (allowed !== 'sleep') throw new Error('SecurityException')
      return { records: [{ startTime: '2026-11-02T22:00:00Z', endTime: '2026-11-03T06:00:00Z', metadata: { dataOrigin: 'com.mi.health' } }] }
    })

    const sources = await createHealthConnectAdapter().readDataSources(range, [allowed])

    expect(sources.steps).toHaveLength(allowed === 'steps' ? 1 : 0)
    expect(sources.sleep).toHaveLength(allowed === 'sleep' ? 1 : 0)
  })
})

describe('sleepRecordToSegments', () => {
  it('treats a session without stages as one block of sleep', () => {
    const segments = sleepRecordToSegments({
      startTime: '2026-11-02T22:00:00Z',
      endTime: '2026-11-03T06:00:00Z',
      metadata: { dataOrigin: 'com.sec.android.app.shealth' },
    })

    expect(segments).toEqual([
      {
        start: new Date('2026-11-02T22:00:00Z'),
        end: new Date('2026-11-03T06:00:00Z'),
        kind: 'asleep',
        sourceId: 'com.sec.android.app.shealth',
      },
    ])
  })

  it('splits staged sessions and marks awake and out-of-bed stages', () => {
    const segments = sleepRecordToSegments({
      startTime: '2026-11-02T22:00:00Z',
      endTime: '2026-11-03T06:00:00Z',
      stages: [
        { startTime: '2026-11-02T22:00:00Z', endTime: '2026-11-03T02:00:00Z', stage: 4 },
        { startTime: '2026-11-03T02:00:00Z', endTime: '2026-11-03T02:10:00Z', stage: 1 },
        { startTime: '2026-11-03T02:10:00Z', endTime: '2026-11-03T06:00:00Z', stage: 6 },
      ],
    })

    expect(segments.map((segment) => [segment.kind, segment.sourceId])).toEqual([
      ['asleep', 'unknown'],
      ['awake', 'unknown'],
      ['asleep', 'unknown'],
    ])
  })

  it.each([
    [0, 'asleep'],
    [1, 'awake'],
    [2, 'asleep'],
    [3, 'awake'],
    [4, 'asleep'],
    [5, 'asleep'],
    [6, 'asleep'],
  ] as const)('stage %i is %s', (stage, kind) => {
    expect(toSleepStageKind(stage)).toBe(kind)
  })
})
