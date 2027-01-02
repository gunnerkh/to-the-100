import { beforeEach, describe, expect, it, vi } from 'vitest'

const healthKit = vi.hoisted(() => ({
  AuthorizationRequestStatus: { unknown: 0, shouldRequest: 1, unnecessary: 2 },
  CategoryValueSleepAnalysis: { inBed: 0, asleepUnspecified: 1, awake: 2, asleepCore: 3, asleepDeep: 4, asleepREM: 5 },
  isHealthDataAvailableAsync: vi.fn(),
  getRequestStatusForAuthorization: vi.fn(),
  requestAuthorization: vi.fn(),
  queryStatisticsCollectionForQuantity: vi.fn(),
  queryCategorySamples: vi.fn(),
  queryCorrelationSamples: vi.fn(),
  querySources: vi.fn(),
  // As TypeScript compiles the library's numeric enum: also value to name.
  WorkoutActivityType: {
    50: 'traditionalStrengthTraining', 52: 'walking', 53: 'waterFitness', 57: 'yoga', 66: 'pilates', 82: 'swimBikeRun', 83: 'transition', 3000: 'other',
  } as Record<number, string>,
  BiologicalSex: { notSet: 0, female: 1, male: 2, other: 3 },
  WorkoutEventType: { pause: 1, resume: 2, lap: 3, motionPaused: 5, motionResumed: 6 },
  WheelchairUse: { notSet: 0, notUsingWheelchair: 1, usingWheelchair: 2 },
  queryWorkoutSamples: vi.fn(),
  queryQuantitySamples: vi.fn(),
  getDateOfBirthAsync: vi.fn(),
  getBiologicalSexAsync: vi.fn(),
  getWheelchairUseAsync: vi.fn(),
}))

vi.mock('@kingstinct/react-native-healthkit', () => healthKit)

const { createHealthKitAdapter, toHealthKitWorkoutKind, toSleepSegmentKind } = await import('./healthKitAdapter')
const { createLocalDayRange, sleepQueryStart } = await import('./localDays')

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

  // Off for everyone until the physician and counsel have signed (feature plan, 2b, part E).
  it('blood pressure has a reader, but is not asked for', async () => {
    healthKit.getRequestStatusForAuthorization.mockResolvedValue(healthKit.AuthorizationRequestStatus.shouldRequest)

    await createHealthKitAdapter(openAppSettings).requestPermissions()

    const asked = [...healthKit.requestAuthorization.mock.calls, ...healthKit.getRequestStatusForAuthorization.mock.calls]
    expect(asked).toHaveLength(2)
    expect(JSON.stringify(asked)).not.toContain('BloodPressure')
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

  // Apple Health finds the sources itself, so only the start it is given can keep deleted days out (RF-235). It also finds
  // a night that began before the start and ended after it.
  it.each([
    ['without a deletion: sleep from the evening before the first day', null, range.start, sleepQueryStart(range)],
    ['a deletion in the range: both from there', new Date(2026, 10, 2, 12), new Date(2026, 10, 2, 12), new Date(2026, 10, 2, 12)],
    ['a deletion on the day before the range: sleep from there', new Date(2026, 9, 31, 12), range.start, new Date(2026, 9, 31, 12)],
    ['a deletion long before: as without one', new Date(2026, 9, 1), range.start, sleepQueryStart(range)],
  ])('looks for sources from the deletion on: %s', async (_name, since, stepsFrom, sleepFrom) => {
    healthKit.querySources.mockResolvedValue([])

    await createHealthKitAdapter(openAppSettings).readDataSources(range, ['steps', 'sleep'], since)

    expect(healthKit.querySources.mock.calls).toEqual([
      ['HKQuantityTypeIdentifierStepCount', { date: { startDate: stepsFrom, endDate: range.end } }],
      ['HKCategoryTypeIdentifierSleepAnalysis', { date: { startDate: sleepFrom, endDate: range.end } }],
    ])
  })
})

describe('createHealthKitAdapter workouts and weight', () => {
  const maxMinutes = 480
  const from = (bundleIdentifier: string) => ({ source: { name: 'Sam', bundleIdentifier } })

  it('counts a workout from the watch and the phone once, with the minutes without pauses', async () => {
    healthKit.queryWorkoutSamples.mockResolvedValue([
      { startDate: new Date(2026, 10, 2, 8), endDate: new Date(2026, 10, 2, 9), duration: { unit: 's', quantity: 3000 }, workoutActivityType: 52, sourceRevision: from('com.apple.health.watch') },
      { startDate: new Date(2026, 10, 2, 8, 5), endDate: new Date(2026, 10, 2, 8, 55), duration: { unit: 's', quantity: 3000 }, workoutActivityType: 3000, sourceRevision: from('com.example.run') },
    ])

    const workouts = await createHealthKitAdapter(openAppSettings).readWorkouts(range, { maxMinutes })

    expect(healthKit.queryWorkoutSamples).toHaveBeenCalledWith({ limit: 0, ascending: true, filter: { date: { startDate: range.start, endDate: range.end } } })
    expect(workouts).toEqual([
      { date: '2026-11-02', start: new Date(2026, 10, 2, 8), end: new Date(2026, 10, 2, 9), minutes: 50, active: null, kind: 'walking', strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['com.apple.health.watch', 'com.example.run'] },
    ])
  })

  it.each([
    [50, 'strength'],
    [52, 'walking'],
    [53, 'swimming'],
    [57, 'gentle'],
    [66, 'gentle'],
    [82, 'sport'],
    [83, 'other'],
    [3000, 'other'],
    [9999, 'other'],
  ] as const)('activity type %i is %s', (value, kind) => {
    expect(toHealthKitWorkoutKind(value)).toBe(kind)
  })

  it('a triathlon with its parts recorded by another app counts once', async () => {
    const from = (bundleIdentifier: string) => ({ source: { bundleIdentifier, name: bundleIdentifier } })
    const part = (activityType: number, startMinute: number, endMinute: number, bundleIdentifier: string) => ({
      startDate: new Date(2026, 10, 2, 8, startMinute),
      endDate: new Date(2026, 10, 2, 8, endMinute),
      duration: { unit: 's', quantity: (endMinute - startMinute) * 60 },
      workoutActivityType: activityType,
      sourceRevision: from(bundleIdentifier),
    })
    healthKit.queryWorkoutSamples.mockResolvedValue([part(82, 0, 90, 'watch'), part(53, 0, 20, 'app'), part(83, 20, 25, 'app'), part(52, 60, 90, 'app')])

    expect(await createHealthKitAdapter(openAppSettings).readWorkouts(range, { maxMinutes })).toMatchObject([{ minutes: 90, kind: 'sport' }])
  })

  it('never says whether workouts may be read: Apple hides it', async () => {
    expect(await createHealthKitAdapter(openAppSettings).canReadWorkouts()).toBeNull()
  })

  it('never says whether weights may be read: Apple hides it', async () => {
    expect(await createHealthKitAdapter(openAppSettings).canReadWeights()).toBeNull()
  })

  describe('recordings on 2 November, in minutes after 08:00', () => {
    const at = (minute: number) => new Date(2026, 10, 2, 8, minute)
    const sample = (activityType: number, start: number, end: number, app: string, minutes = end - start, events?: { type: number; startDate: Date; endDate: Date }[]) => ({
      startDate: at(start),
      endDate: at(end),
      duration: { unit: 's', quantity: minutes * 60 },
      workoutActivityType: activityType,
      sourceRevision: from(app),
      ...(events ? { events } : {}),
    })
    const event = (type: number, minute: number) => ({ type, startDate: at(minute), endDate: at(minute) })
    const read = async (samples: ReturnType<typeof sample>[], since?: Date) => {
      healthKit.queryWorkoutSamples.mockResolvedValue(samples)
      return createHealthKitAdapter(openAppSettings).readWorkouts(range, { maxMinutes, since })
    }

    it('from the floor on: a deleted recording leaves nothing in the workout that started after it', async () => {
      expect(await read([sample(50, -5, 45, 'gym'), sample(52, 5, 65, 'watch')], at(0))).toEqual([
        { date: '2026-11-02', start: at(5), end: at(65), minutes: 60, active: [{ start: at(5).getTime(), end: at(65).getTime() }], kind: 'walking', strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['watch'] },
      ])
    })

    it('the 8-hour limit is in whole minutes: 20 seconds more still counts, 40 seconds more does not', async () => {
      expect(await read([sample(52, 0, 480, 'watch')])).toHaveLength(1)
      expect(await read([sample(52, 0, 480 + 20 / 60, 'watch')])).toHaveLength(1)
      expect(await read([sample(52, 0, 480 + 40 / 60, 'watch')])).toEqual([])
    })

    it('from the floor on: a longer deleted recording does not take a later workout with it', async () => {
      expect(await read([sample(3000, -30, 65, 'gym'), sample(52, 0, 60, 'watch')], at(0))).toMatchObject([
        { start: at(0), minutes: 60, kind: 'walking', sourceIds: ['watch'] },
      ])
    })

    it.each([
      ['paused by hand', [event(1, 30), event(3, 33), event(2, 36)]],
      ['paused by the watch', [event(5, 30), event(6, 36)]],
      ['paused until the end', [event(1, 34)]],
      ['the app gives no pauses, only fewer minutes', undefined],
    ])('two apps recorded the same weights with the same pause: it stays out (%s)', async (_name, events) => {
      const workouts = await read([sample(3000, 0, 60, 'watch'), sample(50, 20, 40, 'gym', 14, events), sample(50, 20, 40, 'copy', 14, events)])
      expect(workouts).toMatchObject([{ minutes: 60, strengthMinutes: 14 }])
    })

    it('a forgotten recording of more than 8 hours is left out, the walk inside it stays', async () => {
      expect(await read([sample(50, 0, 600, 'watch'), sample(52, 100, 145, 'phone')])).toMatchObject([{ minutes: 45, kind: 'walking', strengthMinutes: 0, sourceIds: ['phone'] }])
    })

    it('a pause is not part of the 8 hours', async () => {
      expect(await read([sample(52, 0, 600, 'watch', 480)])).toMatchObject([{ minutes: 480, active: null }])
    })

    it('two apps recorded different parts of the same weights: together, without the pause', async () => {
      const pause = [event(1, 30), event(2, 36)]
      const workouts = await read([sample(3000, 0, 60, 'watch'), sample(50, 20, 40, 'gym', 14, pause), sample(50, 25, 45, 'copy', 14, pause)])
      expect(workouts).toMatchObject([{ strengthMinutes: 19 }])
    })
  })

  it('asks Apple Health for kilograms and keeps the last weight of a day', async () => {
    healthKit.queryQuantitySamples.mockResolvedValue([
      { startDate: new Date(2026, 10, 2, 7), quantity: 70.5, sourceRevision: from('scale') },
      { startDate: new Date(2026, 10, 2, 20), quantity: 71, sourceRevision: from('scale') },
    ])

    expect(await createHealthKitAdapter(openAppSettings).readWeights(range)).toEqual([
      { date: '2026-11-02', measuredAt: new Date(2026, 10, 2, 20), kilograms: 71, sourceId: 'scale' },
    ])
    expect(healthKit.queryQuantitySamples).toHaveBeenCalledWith('HKQuantityTypeIdentifierBodyMass', expect.objectContaining({ unit: 'kg', limit: 0 }))
  })
})

describe('createHealthKitAdapter blood pressure', () => {
  const systolicType = 'HKQuantityTypeIdentifierBloodPressureSystolic'
  const diastolicType = 'HKQuantityTypeIdentifierBloodPressureDiastolic'
  const half = (quantityType: string, quantity: number, unit = 'mmHg') => ({ quantityType, quantity, unit })
  const pair = (hour: number, ...objects: object[]) => ({
    startDate: new Date(2026, 10, 2, hour),
    objects,
    sourceRevision: { source: { name: 'Sam', bundleIdentifier: 'cuff' } },
  })
  const read = () => createHealthKitAdapter(openAppSettings).readBloodPressure(range)

  it('never says whether it may be read: Apple hides it', async () => {
    expect(await createHealthKitAdapter(openAppSettings).canReadBloodPressure()).toBeNull()
  })

  it('reads both values of a pair together, whatever their order', async () => {
    healthKit.queryCorrelationSamples.mockResolvedValue([pair(7, half(diastolicType, 80), half(systolicType, 125))])

    expect(await read()).toEqual([{ date: '2026-11-02', measuredAt: new Date(2026, 10, 2, 7), systolic: 125, diastolic: 80, sourceId: 'cuff' }])
    expect(healthKit.queryCorrelationSamples).toHaveBeenCalledWith('HKCorrelationTypeIdentifierBloodPressure', {
      limit: 0,
      ascending: true,
      filter: { date: { startDate: range.start, endDate: range.end } },
    })
  })

  it('two apps within a minute, one before the deletion and one after: the one after stays', async () => {
    const deletedAt = new Date(2026, 10, 2, 7)
    const at = (seconds: number, app: string) => ({
      ...pair(7, half(systolicType, 125), half(diastolicType, 80)),
      startDate: new Date(deletedAt.getTime() + seconds * 1000),
      sourceRevision: { source: { name: app, bundleIdentifier: app } },
    })
    healthKit.queryCorrelationSamples.mockResolvedValue([at(-20, 'cuff'), at(20, 'copy')])

    expect(await createHealthKitAdapter(openAppSettings).readBloodPressure(range, deletedAt)).toMatchObject([{ sourceId: 'copy', systolic: 125, diastolic: 80 }])
    expect(await read()).toMatchObject([{ sourceId: 'cuff' }])
  })

  it('turns kPa, a unit Apple Health offers, into mmHg', async () => {
    healthKit.queryCorrelationSamples.mockResolvedValue([pair(7, half(systolicType, 16, 'kPa'), half(diastolicType, 10.7, 'kPa'))])

    expect(await read()).toMatchObject([{ systolic: 120, diastolic: 80 }])
  })

  it('leaves out a pair with only one value', async () => {
    healthKit.queryCorrelationSamples.mockResolvedValue([pair(7, half(systolicType, 120)), pair(8, half(diastolicType, 80)), pair(9)])

    expect(await read()).toEqual([])
  })

  it('an unknown unit, or no permission, rejects: it does not answer "none"', async () => {
    healthKit.queryCorrelationSamples.mockResolvedValueOnce([pair(7, half(systolicType, 163, 'cmAq'), half(diastolicType, 109, 'cmAq'))])
    await expect(read()).rejects.toThrow('Unknown blood pressure unit')
    healthKit.queryCorrelationSamples.mockRejectedValueOnce(new Error('Authorization not determined'))
    await expect(read()).rejects.toThrow('Authorization not determined')
  })
})

describe('createHealthKitAdapter profile details', () => {
  beforeEach(() => {
    healthKit.getDateOfBirthAsync.mockResolvedValue(new Date(1968, 0, 1))
    healthKit.getBiologicalSexAsync.mockResolvedValue(1)
    healthKit.getWheelchairUseAsync.mockResolvedValue(1)
    healthKit.queryQuantitySamples.mockResolvedValue([{ quantity: 164.96 }])
  })

  it('gives the birth year only, the sex, the latest height and wheelchair use', async () => {
    expect(await createHealthKitAdapter(openAppSettings).readProfileDetails()).toEqual({ birthYear: 1968, sex: 'female', heightCm: 165, wheelchair: false })
    expect(healthKit.queryQuantitySamples).toHaveBeenCalledWith('HKQuantityTypeIdentifierHeight', { limit: 1, ascending: false, unit: 'cm' })
  })

  it('what is not set, or not allowed, is null: never a guess', async () => {
    healthKit.getDateOfBirthAsync.mockResolvedValue(undefined)
    healthKit.getBiologicalSexAsync.mockResolvedValue(0)
    healthKit.getWheelchairUseAsync.mockResolvedValue(0)
    healthKit.queryQuantitySamples.mockResolvedValue([])

    expect(await createHealthKitAdapter(openAppSettings).readProfileDetails()).toEqual({ birthYear: null, sex: null, heightCm: null, wheelchair: null })
  })

  it.each([
    [2, 'male'],
    [3, null],
  ] as const)('sex %i is %s', async (value, sex) => {
    healthKit.getBiologicalSexAsync.mockResolvedValue(value)
    expect((await createHealthKitAdapter(openAppSettings).readProfileDetails(['sex'])).sex).toBe(sex)
  })

  it('reads only the details asked for', async () => {
    healthKit.getWheelchairUseAsync.mockResolvedValue(2)

    expect(await createHealthKitAdapter(openAppSettings).readProfileDetails(['wheelchair'])).toEqual({ birthYear: null, sex: null, heightCm: null, wheelchair: true })
    for (const read of [healthKit.getDateOfBirthAsync, healthKit.getBiologicalSexAsync, healthKit.queryQuantitySamples]) expect(read).not.toHaveBeenCalled()
  })
})
