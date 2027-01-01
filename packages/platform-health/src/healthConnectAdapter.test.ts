import type { RecordResult } from 'react-native-health-connect'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const healthConnect = vi.hoisted(() => ({
  SdkAvailabilityStatus: { SDK_UNAVAILABLE: 1, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2, SDK_AVAILABLE: 3 },
  SleepStageType: { UNKNOWN: 0, AWAKE: 1, SLEEPING: 2, OUT_OF_BED: 3, LIGHT: 4, DEEP: 5, REM: 6 },
  ExerciseType: { OTHER_WORKOUT: 0, PARAGLIDING: 47, STRENGTH_TRAINING: 70, WALKING: 79 },
  ExerciseSegmentType: { PAUSE: 39, WALKING: 63 },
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

const { createHealthConnectAdapter, grantedDataTypesFrom, sleepRecordToSegments, toRecordedWorkout, toSleepStageKind } = await import(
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

  // Off for everyone until the physician and counsel have signed (feature plan, 2b, part E).
  it('blood pressure has a reader, but is not asked for', async () => {
    healthConnect.requestPermission.mockResolvedValue([])

    await createHealthConnectAdapter().requestPermissions()

    expect(healthConnect.requestPermission).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(healthConnect.requestPermission.mock.calls)).not.toContain('BloodPressure')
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

  describe('after a deletion (RF-235)', () => {
    const night = (start: Date, end: Date, dataOrigin: string) => ({ startTime: start.toISOString(), endTime: end.toISOString(), metadata: { dataOrigin } })
    const sleepSourcesSince = async (since: Date | null, ...records: object[]) => {
      healthConnect.aggregateRecord.mockResolvedValue({ COUNT_TOTAL: 0, dataOrigins: [] })
      healthConnect.readRecords.mockResolvedValue({ records })
      return (await createHealthConnectAdapter().readDataSources(range, ['steps', 'sleep'], since)).sleep.map(({ id }) => id)
    }

    it('names an app only for sleep that ended after it, also a night that began before it', async () => {
      const deletedAt = new Date(2026, 10, 2, 3)
      const nights = [
        night(new Date(2026, 10, 1, 22), new Date(2026, 10, 2, 2), 'before'),
        night(new Date(2026, 10, 1, 23), deletedAt, 'until'),
        night(new Date(2026, 10, 1, 22), new Date(2026, 10, 2, 6), 'across'),
        night(new Date(2026, 10, 2, 22), new Date(2026, 10, 3, 6), 'after'),
      ]

      expect(await sleepSourcesSince(deletedAt, ...nights)).toEqual(['across', 'after'])
      expect(await sleepSourcesSince(null, ...nights)).toEqual(['across', 'after', 'before', 'until'])
    })

    it('a deletion on the day before the range: a night that ended before it is not named', async () => {
      expect(await sleepSourcesSince(new Date(2026, 9, 31, 12), night(new Date(2026, 9, 31, 0), new Date(2026, 9, 31, 7), 'before'))).toEqual([])
    })

    it.each([
      ['in the range: from there', new Date(2026, 10, 2, 12), new Date(2026, 10, 2, 12)],
      ['before the range: from the first day', new Date(2026, 9, 31, 12), range.start],
    ])('a deletion %s for steps', async (_name, since, from) => {
      await sleepSourcesSince(since)

      expect(healthConnect.aggregateRecord).toHaveBeenCalledWith({
        recordType: 'Steps',
        timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: range.end.toISOString() },
      })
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

describe('createHealthConnectAdapter workouts and weight', () => {
  type SessionRecord = RecordResult<'ExerciseSession'>
  const maxMinutes = 480

  const session = (startTime: Date, endTime: Date, exerciseType: number, dataOrigin: string, segments?: SessionRecord['segments']): SessionRecord => ({
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    exerciseType,
    title: 'Physio for my knee',
    metadata: { dataOrigin },
    ...(segments ? { segments } : {}),
  })

  /** A time on 2 November, `minute` minutes after 08:00. */
  const at = (minute: number, second = 0) => new Date(2026, 10, 2, 8, minute, second)
  const segment = (segmentType: number, from: Date, to: Date) => ({ segmentType, startTime: from.toISOString(), endTime: to.toISOString(), repetitions: 0 })

  it('counts a workout two apps recorded once, from every page, without its title', async () => {
    healthConnect.readRecords
      .mockResolvedValueOnce({ records: [session(new Date(2026, 10, 2, 8), new Date(2026, 10, 2, 9), 0, 'com.garmin')], pageToken: 'next' })
      .mockResolvedValueOnce({ records: [session(new Date(2026, 10, 2, 8, 5), new Date(2026, 10, 2, 8, 50), 79, 'com.google.android.apps.fitness')] })

    const workouts = await createHealthConnectAdapter().readWorkouts(range, { maxMinutes })

    expect(healthConnect.readRecords.mock.calls[0]).toEqual([
      'ExerciseSession',
      { timeRangeFilter: { operator: 'between', startTime: range.start.toISOString(), endTime: range.end.toISOString() }, ascendingOrder: true, pageSize: 1000 },
    ])
    expect(workouts).toEqual([
      { date: '2026-11-02', start: new Date(2026, 10, 2, 8), end: new Date(2026, 10, 2, 9), minutes: 60, active: [{ start: at(0).getTime(), end: at(60).getTime() }], kind: 'walking', strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['com.garmin', 'com.google.android.apps.fitness'] },
    ])
  })

  it.each([
    [70, 'strength'],
    [79, 'walking'],
    [47, 'other'],
    [0, 'other'],
    [999, 'other'],
  ] as const)('exercise type %i is %s', (type, kind) => {
    expect(toRecordedWorkout(session(new Date(2026, 10, 2, 8), new Date(2026, 10, 2, 9), type, 'a')).kind).toBe(kind)
  })

  it('leaves pauses out of the minutes, overlapping ones once', () => {
    const segments = [segment(63, at(0), at(20)), segment(39, at(20), at(30)), segment(39, at(25), at(35))]

    expect(toRecordedWorkout(session(at(0), at(60), 79, 'a', segments)).minutes).toBe(45)
  })

  it('the 8-hour limit is in whole minutes: 20 seconds more still counts, 40 seconds more does not', async () => {
    const read = async (seconds: number) => {
      healthConnect.readRecords.mockResolvedValueOnce({ records: [session(at(0), at(480, seconds), 79, 'a')] })
      return createHealthConnectAdapter().readWorkouts(range, { maxMinutes })
    }
    expect(await read(0)).toHaveLength(1)
    expect(await read(20)).toHaveLength(1)
    expect(await read(40)).toEqual([])
  })

  it('rounds once, after the pauses are taken out', () => {
    // 60 min 29 s with a pause of 30 s is 59 min 59 s.
    expect(toRecordedWorkout(session(at(0), at(60, 29), 79, 'a', [segment(39, at(20), at(20, 30))])).minutes).toBe(60)
  })

  it('a pause outside the session takes nothing off', () => {
    expect(toRecordedWorkout(session(at(0), at(60), 79, 'a', [segment(39, at(50), at(70)), segment(39, at(80), at(90))])).minutes).toBe(50)
  })

  it('two apps recorded the same weights with the same pause: the pause stays out', async () => {
    const pause = [segment(39, at(30), at(36))]
    healthConnect.readRecords.mockResolvedValue({
      records: [session(at(0), at(60), 0, 'watch'), session(at(20), at(40), 70, 'gym', pause), session(at(20), at(40), 70, 'copy', pause)],
    })

    expect(await createHealthConnectAdapter().readWorkouts(range, { maxMinutes })).toMatchObject([{ minutes: 60, strengthMinutes: 14 }])
  })

  it('from the floor on: a deleted recording leaves nothing in the workout that started after it', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [session(at(-5), at(45), 70, 'gym'), session(at(5), at(65), 79, 'watch')] })

    expect(await createHealthConnectAdapter().readWorkouts(range, { maxMinutes, since: at(0) })).toEqual([
      { date: '2026-11-02', start: at(5), end: at(65), minutes: 60, active: [{ start: at(5).getTime(), end: at(65).getTime() }], kind: 'walking', strengthMinutes: 0, strengthActive: [], strengthBounds: [], sourceIds: ['watch'] },
    ])
  })

  it('from the floor on: a longer deleted recording does not take a later workout with it', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [session(at(-30), at(65), 0, 'gym'), session(at(0), at(60), 79, 'watch')] })

    expect(await createHealthConnectAdapter().readWorkouts(range, { maxMinutes, since: at(0) })).toMatchObject([{ start: at(0), minutes: 60, kind: 'walking', sourceIds: ['watch'] }])
  })

  it('a forgotten recording of more than 8 hours is left out, the run inside it stays', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [session(at(0), at(600), 70, 'watch'), session(at(100), at(145), 79, 'phone')] })

    expect(await createHealthConnectAdapter().readWorkouts(range, { maxMinutes })).toMatchObject([{ minutes: 45, kind: 'walking', strengthMinutes: 0, sourceIds: ['phone'] }])
  })

  it.each([
    ['allowed', [{ accessType: 'read', recordType: 'ExerciseSession' }], true],
    ['only steps, or only writing', [readSteps, { accessType: 'write', recordType: 'ExerciseSession' }], false],
  ])('says whether workouts may be read, without asking: %s', async (_, granted, expected) => {
    healthConnect.getGrantedPermissions.mockResolvedValue(granted)
    expect(await createHealthConnectAdapter().canReadWorkouts()).toBe(expected)
    expect(healthConnect.requestPermission).not.toHaveBeenCalled()
  })

  it('workouts with pages left unread are a failed read, not a short list', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [], pageToken: 'next' })
    await expect(createHealthConnectAdapter().readWorkouts(range, { maxMinutes })).rejects.toThrow('more records than were read')
  })

  it.each([
    ['allowed', [{ accessType: 'read', recordType: 'Weight' }], true],
    ['only steps, or only writing', [readSteps, { accessType: 'write', recordType: 'Weight' }], false],
  ])('says whether weights may be read, without asking: %s', async (_, granted, expected) => {
    healthConnect.getGrantedPermissions.mockResolvedValue(granted)
    expect(await createHealthConnectAdapter().canReadWeights()).toBe(expected)
    expect(healthConnect.requestPermission).not.toHaveBeenCalled()
  })

  it('keeps the last weight of a day in kilograms', async () => {
    healthConnect.readRecords.mockResolvedValue({
      records: [
        { time: new Date(2026, 10, 2, 20).toISOString(), weight: { inKilograms: 71.004999, inPounds: 156.54 }, metadata: { dataOrigin: 'com.withings.wiscale2' } },
        { time: new Date(2026, 10, 2, 7).toISOString(), weight: { inKilograms: 70.5, inPounds: 155.43 }, metadata: {} },
      ],
    })

    expect(await createHealthConnectAdapter().readWeights(range)).toEqual([
      { date: '2026-11-02', measuredAt: new Date(2026, 10, 2, 20), kilograms: 71, sourceId: 'com.withings.wiscale2' },
    ])
  })

  it.each([
    ['allowed', [{ accessType: 'read', recordType: 'BloodPressure' }], true],
    ['only steps, or only writing', [readSteps, { accessType: 'write', recordType: 'BloodPressure' }], false],
  ])('says whether blood pressure may be read, without asking: %s', async (_, granted, expected) => {
    healthConnect.getGrantedPermissions.mockResolvedValue(granted)
    expect(await createHealthConnectAdapter().canReadBloodPressure()).toBe(expected)
    expect(healthConnect.requestPermission).not.toHaveBeenCalled()
  })

  it('blood pressure may not be read without Health Connect', async () => {
    healthConnect.getSdkStatus.mockResolvedValue(healthConnect.SdkAvailabilityStatus.SDK_UNAVAILABLE)
    expect(await createHealthConnectAdapter().canReadBloodPressure()).toBe(false)
    expect(healthConnect.initialize).not.toHaveBeenCalled()
  })

  it('reads blood pressure, every reading of a day, from every page', async () => {
    const record = (hour: number, systolic: number, diastolic: number, metadata: object) => ({
      time: new Date(2026, 10, 2, hour).toISOString(),
      systolic: { inMillimetersOfMercury: systolic },
      diastolic: { inMillimetersOfMercury: diastolic },
      bodyPosition: 2,
      measurementLocation: 1,
      metadata,
    })
    healthConnect.readRecords
      .mockResolvedValueOnce({ records: [record(7, 135, 85, { dataOrigin: 'com.withings.wiscale2' })], pageToken: 'next' })
      .mockResolvedValueOnce({ records: [record(20, 124.6, 79.7, {})] })

    expect(await createHealthConnectAdapter().readBloodPressure(range)).toEqual([
      { date: '2026-11-02', measuredAt: new Date(2026, 10, 2, 7), systolic: 135, diastolic: 85, sourceId: 'com.withings.wiscale2' },
      { date: '2026-11-02', measuredAt: new Date(2026, 10, 2, 20), systolic: 125, diastolic: 80, sourceId: 'unknown' },
    ])
    expect(healthConnect.readRecords.mock.calls[0]?.[0]).toBe('BloodPressure')
  })

  it('blood pressure with pages left unread is a failed read, not a short list', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [], pageToken: 'next' })
    await expect(createHealthConnectAdapter().readBloodPressure(range)).rejects.toThrow('more records than were read')

    // The last page that is read may be the last one there is.
    const pages = healthConnect.readRecords.mock.calls.length
    healthConnect.readRecords.mockReset()
    for (let page = 1; page < pages; page += 1) healthConnect.readRecords.mockResolvedValueOnce({ records: [], pageToken: 'next' })
    healthConnect.readRecords.mockResolvedValueOnce({ records: [] })
    expect(await createHealthConnectAdapter().readBloodPressure(range)).toEqual([])
  })

  it('blood pressure from two apps within a minute, one before the deletion and one after: the one after stays', async () => {
    const deletedAt = new Date(2026, 10, 2, 7)
    const at = (seconds: number, dataOrigin: string) => ({
      time: new Date(deletedAt.getTime() + seconds * 1000).toISOString(),
      systolic: { inMillimetersOfMercury: 125 },
      diastolic: { inMillimetersOfMercury: 80 },
      metadata: { dataOrigin },
    })
    healthConnect.readRecords.mockResolvedValue({ records: [at(-20, 'cuff'), at(20, 'copy')] })

    expect(await createHealthConnectAdapter().readBloodPressure(range, deletedAt)).toMatchObject([{ sourceId: 'copy', systolic: 125, diastolic: 80 }])
    expect(await createHealthConnectAdapter().readBloodPressure(range)).toMatchObject([{ sourceId: 'cuff' }])
  })

  it('without the permission the read rejects, it does not answer "none"', async () => {
    healthConnect.readRecords.mockRejectedValue(new Error('SecurityException'))

    await expect(createHealthConnectAdapter().readWorkouts(range, { maxMinutes })).rejects.toThrow('SecurityException')
    await expect(createHealthConnectAdapter().readWeights(range)).rejects.toThrow('SecurityException')
    await expect(createHealthConnectAdapter().readBloodPressure(range)).rejects.toThrow('SecurityException')
  })
})

describe('createHealthConnectAdapter profile details', () => {
  it('has only the height, the latest of the last 30 days', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [{ time: '2026-11-02T08:00:00Z', height: { inMeters: 1.6496 } }] })

    expect(await createHealthConnectAdapter().readProfileDetails()).toEqual({ birthYear: null, sex: null, heightCm: 165, wheelchair: null })
    expect(healthConnect.readRecords).toHaveBeenCalledWith('Height', expect.objectContaining({ ascendingOrder: false, pageSize: 1 }))
    const { startTime, endTime } = healthConnect.readRecords.mock.calls[0]![1].timeRangeFilter
    expect(Date.parse(endTime) - Date.parse(startTime)).toBeLessThanOrEqual(30 * 25 * 3_600_000)
  })

  it('no height there: null', async () => {
    healthConnect.readRecords.mockResolvedValue({ records: [] })

    expect((await createHealthConnectAdapter().readProfileDetails()).heightCm).toBeNull()
  })

  it('reads nothing for the details Android does not have', async () => {
    expect(await createHealthConnectAdapter().readProfileDetails(['birthYear', 'sex', 'wheelchair'])).toEqual({ birthYear: null, sex: null, heightCm: null, wheelchair: null })
    expect(healthConnect.readRecords).not.toHaveBeenCalled()
  })
})
