import { beforeEach, describe, expect, it, vi } from 'vitest'

const healthKit = vi.hoisted(() => ({
  AuthorizationRequestStatus: { unknown: 0, shouldRequest: 1, unnecessary: 2 },
  CategoryValueSleepAnalysis: { inBed: 0, asleepUnspecified: 1, awake: 2, asleepCore: 3, asleepDeep: 4, asleepREM: 5 },
  isHealthDataAvailableAsync: vi.fn(),
  getRequestStatusForAuthorization: vi.fn(),
  requestAuthorization: vi.fn(),
  queryStatisticsCollectionForQuantity: vi.fn(),
  queryCategorySamples: vi.fn(),
  querySources: vi.fn(),
}))

vi.mock('@kingstinct/react-native-healthkit', () => healthKit)

const { createHealthKitAdapter, toSleepSegmentKind } = await import('./healthKitAdapter')
const { createLocalDayRange } = await import('./localDays')

const range = createLocalDayRange(3, new Date(2026, 10, 3, 18))
const openAppSettings = vi.fn(async () => undefined)

beforeEach(() => {
  vi.clearAllMocks()
  healthKit.isHealthDataAvailableAsync.mockResolvedValue(true)
  healthKit.getRequestStatusForAuthorization.mockResolvedValue(healthKit.AuthorizationRequestStatus.shouldRequest)
})

describe('createHealthKitAdapter permissions', () => {
  it('is unsupported without asking for status when HealthKit is unavailable', async () => {
    healthKit.isHealthDataAvailableAsync.mockResolvedValue(false)

    expect((await createHealthKitAdapter(openAppSettings).getPermissionStatus()).state).toBe('unsupported')
    expect(healthKit.getRequestStatusForAuthorization).not.toHaveBeenCalled()
  })

  it('asks for read access only, never write access', async () => {
    healthKit.getRequestStatusForAuthorization.mockResolvedValue(healthKit.AuthorizationRequestStatus.unnecessary)

    const status = await createHealthKitAdapter(openAppSettings).requestPermissions()

    expect(healthKit.requestAuthorization).toHaveBeenCalledWith({
      toRead: ['HKQuantityTypeIdentifierStepCount', 'HKCategoryTypeIdentifierSleepAnalysis'],
    })
    expect(healthKit.requestAuthorization.mock.calls[0]?.[0]).not.toHaveProperty('toShare')
    expect(status).toEqual({ state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] })
  })

  it('opens the app settings page, where iOS lists Health access', async () => {
    await createHealthKitAdapter(openAppSettings).openSettings()

    expect(openAppSettings).toHaveBeenCalledTimes(1)
  })

  it('does not show the sheet when HealthKit is unavailable', async () => {
    healthKit.isHealthDataAvailableAsync.mockResolvedValue(false)

    await createHealthKitAdapter(openAppSettings).requestPermissions()

    expect(healthKit.requestAuthorization).not.toHaveBeenCalled()
  })
})

describe('createHealthKitAdapter reads', () => {
  it('reads daily totals from one statistics collection query anchored at local midnight', async () => {
    healthKit.queryStatisticsCollectionForQuantity.mockResolvedValue([
      { startDate: new Date(2026, 10, 1), sumQuantity: { unit: 'count', quantity: 4021.7 }, sources: [] },
      { startDate: new Date(2026, 10, 2), sources: [] },
      { startDate: new Date(2026, 10, 3), sumQuantity: { unit: 'count', quantity: 0 }, sources: [] },
    ])

    const days = await createHealthKitAdapter(openAppSettings).readDailySteps(range)

    expect(healthKit.queryStatisticsCollectionForQuantity).toHaveBeenCalledWith(
      'HKQuantityTypeIdentifierStepCount',
      ['cumulativeSum'],
      range.start,
      { day: 1 },
      { filter: { date: { startDate: range.start, endDate: range.end } }, unit: 'count' },
    )
    expect(days).toEqual([
      { date: '2026-11-01', steps: 4022 },
      { date: '2026-11-02', steps: null },
      { date: '2026-11-03', steps: 0 },
    ])
  })

  it('maps sleep analysis values to asleep, in bed and awake', async () => {
    const source = { name: 'Apple Watch', bundleIdentifier: 'com.apple.health.watch' }
    healthKit.queryCategorySamples.mockResolvedValue([
      { startDate: new Date(2026, 10, 2, 23), endDate: new Date(2026, 10, 3, 7), value: 0, sourceRevision: { source } },
      { startDate: new Date(2026, 10, 2, 23, 10), endDate: new Date(2026, 10, 3, 2), value: 3, sourceRevision: { source } },
    ])

    const segments = await createHealthKitAdapter(openAppSettings).readSleepSegments(range)

    expect(healthKit.queryCategorySamples).toHaveBeenCalledWith('HKCategoryTypeIdentifierSleepAnalysis', {
      limit: 0,
      ascending: true,
      filter: { date: { startDate: new Date(2026, 9, 31), endDate: range.end } },
    })
    expect(segments.map((segment) => [segment.kind, segment.sourceId])).toEqual([
      ['inBed', 'com.apple.health.watch'],
      ['asleep', 'com.apple.health.watch'],
    ])
  })

  it.each([
    [0, 'inBed'],
    [1, 'asleep'],
    [2, 'awake'],
    [3, 'asleep'],
    [4, 'asleep'],
    [5, 'asleep'],
  ] as const)('sleep value %i is %s', (value, kind) => {
    expect(toSleepSegmentKind(value)).toBe(kind)
  })

  it('lists step and sleep sources separately', async () => {
    healthKit.querySources.mockImplementation(async (identifier: string) =>
      identifier === 'HKQuantityTypeIdentifierStepCount'
        ? [
            { name: 'iPhone', bundleIdentifier: 'com.apple.health.phone' },
            { name: 'iPhone', bundleIdentifier: 'com.apple.health.phone' },
          ]
        : [{ name: 'Oura', bundleIdentifier: 'com.ouraring.oura' }],
    )

    expect(await createHealthKitAdapter(openAppSettings).readDataSources(range)).toEqual({
      steps: [{ id: 'com.apple.health.phone', name: 'iPhone', isBuiltInDevice: true }],
      sleep: [{ id: 'com.ouraring.oura', name: 'Oura', isBuiltInDevice: false }],
    })
  })
})
