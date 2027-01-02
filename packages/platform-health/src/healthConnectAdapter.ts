import {
  aggregateGroupByPeriod,
  aggregateRecord,
  ExerciseSegmentType,
  ExerciseType,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
  SleepStageType,
} from 'react-native-health-connect'
import type { Permission, ReadRecordsOptions, RecordResult } from 'react-native-health-connect'
import { measuredFrom, toBloodPressureReadings } from './bloodPressure'
import { toDailyWeights, toHeightCm } from './bodyMeasurements'
import { coverageDayCount, healthConnectRecordTypes, healthConnectWorkoutKinds, profileDetails, requiredDataTypes } from './consts'
import { toDailySteps } from './dailySteps'
import { healthConnectSource, uniqueSources } from './dataSources'
import { coveredMs, minuteMs, withoutPauses } from './intervals'
import { bucketStartToLocalDateKey, createLocalDayRange, laterOf, sleepQueryStart } from './localDays'
import { mapHealthConnectPermission } from './permissionState'
import type { HealthConnectSdkStatus } from './permissionState'
import type {
  HealthAdapter,
  HealthDataType,
  HealthPermissionStatus,
  HealthProfileDetail,
  HealthProfileDetails,
  LocalDayRange,
  RecordedWorkout,
  SleepSegment,
  SleepSegmentKind,
  WorkoutKind,
  WorkoutReadOptions,
} from './types'
import { startedFrom, toWorkouts } from './workouts'

// Read-only, and no BackgroundAccessPermission or ReadHealthDataHistory: reads happen only in the foreground.
// Workouts, weight, height and blood pressure have readers but are not asked for yet: the privacy text and the screens come
// first (feature plan, 2a and 2b).
const readPermissions: Permission[] = [
  { accessType: 'read', recordType: healthConnectRecordTypes.steps },
  { accessType: 'read', recordType: healthConnectRecordTypes.sleep },
]

const pageSize = 1000
const maxPages = 20

const toSdkStatus = (status: number): HealthConnectSdkStatus => {
  if (status === SdkAvailabilityStatus.SDK_AVAILABLE) {
    return 'available'
  }
  return status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ? 'providerUpdateRequired' : 'unavailable'
}

const toDataType = (recordType: string): HealthDataType[] => {
  if (recordType === healthConnectRecordTypes.steps) {
    return ['steps']
  }
  return recordType === healthConnectRecordTypes.sleep ? ['sleep'] : []
}

export const grantedDataTypesFrom = (granted: readonly { accessType: string; recordType: string }[]): HealthDataType[] =>
  granted.filter((permission) => permission.accessType === 'read').flatMap((permission) => toDataType(permission.recordType))

// Library constants are read at call time, so importing this package never touches the native module.
export const toSleepStageKind = (stage: number): SleepSegmentKind =>
  stage === SleepStageType.AWAKE || stage === SleepStageType.OUT_OF_BED ? 'awake' : 'asleep'

// A session without stages is one block of sleep; with stages, each stage is its own segment.
export const sleepRecordToSegments = (record: RecordResult<'SleepSession'>): SleepSegment[] => {
  const sourceId = record.metadata?.dataOrigin ?? 'unknown'
  if (!record.stages || record.stages.length === 0) {
    return [{ start: new Date(record.startTime), end: new Date(record.endTime), kind: 'asleep', sourceId }]
  }
  return record.stages.map((stage) => ({
    start: new Date(stage.startTime),
    end: new Date(stage.endTime),
    kind: toSleepStageKind(stage.stage),
    sourceId,
  }))
}

const isKnownExercise = (name: string): name is keyof typeof healthConnectWorkoutKinds => Object.hasOwn(healthConnectWorkoutKinds, name)

// A type newer than our list is 'other'.
const workoutKindByType = (exerciseType: number): WorkoutKind => {
  const name = Object.entries(ExerciseType).find(([, value]) => value === exerciseType)?.[0]
  return name !== undefined && isKnownExercise(name) ? healthConnectWorkoutKinds[name] : 'other'
}

const toInterval = ({ startTime, endTime }: { startTime: string; endTime: string }) => ({ start: Date.parse(startTime), end: Date.parse(endTime) })

// Only the times, the kind and the source are used: never the title, notes, laps or route. Health Connect has pauses only
// as segments. Whether an app that writes none had a pause can't be seen, so its whole length counts.
export const toRecordedWorkout = (record: RecordResult<'ExerciseSession'>): RecordedWorkout => {
  const pauses = (record.segments ?? []).filter(({ segmentType }) => segmentType === ExerciseSegmentType.PAUSE)
  const active = withoutPauses(toInterval(record), pauses.map(toInterval))
  return {
    start: new Date(record.startTime),
    end: new Date(record.endTime),
    minutes: Math.round(coveredMs(active) / minuteMs),
    active,
    kind: workoutKindByType(record.exerciseType),
    sourceId: record.metadata?.dataOrigin ?? 'unknown',
  }
}

const between = (start: Date, end: Date): ReadRecordsOptions['timeRangeFilter'] => ({
  operator: 'between',
  startTime: start.toISOString(),
  endTime: end.toISOString(),
})

export const createHealthConnectAdapter = (): HealthAdapter => {
  let initialized: Promise<boolean> | undefined

  // initialize() must run once before any other call except getSdkStatus.
  const ensureInitialized = async () => {
    initialized ??= initialize()
    // A failed start is not kept, so the next Connect or read tries again.
    const isReady = await initialized.catch((error: unknown) => {
      initialized = undefined
      throw error
    })
    if (!isReady) {
      initialized = undefined
      throw new Error('Health Connect could not be initialised')
    }
  }

  const getPermissionStatus = async (): Promise<HealthPermissionStatus> => {
    const sdkStatus = toSdkStatus(await getSdkStatus())
    if (sdkStatus !== 'available') {
      return mapHealthConnectPermission({ sdkStatus, grantedDataTypes: [] })
    }
    await ensureInitialized()
    return mapHealthConnectPermission({ sdkStatus, grantedDataTypes: grantedDataTypesFrom(await getGrantedPermissions()) })
  }

  const requestPermissions = async (): Promise<HealthPermissionStatus> => {
    const current = await getPermissionStatus()
    if (current.state === 'notInstalled' || current.state === 'unsupported') {
      return current
    }
    const granted = await requestPermission(readPermissions)
    return mapHealthConnectPermission({ sdkStatus: 'available', grantedDataTypes: grantedDataTypesFrom(granted) })
  }

  // Health Connect aggregate with a one-day period slicer: buckets follow local days, and the platform
  // applies the user's data source priority, so two apps writing steps are not added together.
  const readDailySteps = async (range: LocalDayRange) => {
    await ensureInitialized()
    const groups = await aggregateGroupByPeriod({
      recordType: healthConnectRecordTypes.steps,
      timeRangeFilter: between(range.start, range.end),
      timeRangeSlicer: { period: 'DAYS', length: 1 },
    })
    const buckets = groups.map((group) => ({
      date: bucketStartToLocalDateKey(group.startTime),
      // A day with no data comes back as 0 with no data origins; keep that apart from a recorded 0.
      steps: group.result.dataOrigins.length > 0 ? group.result.COUNT_TOTAL : null,
    }))
    return toDailySteps(buckets, range)
  }

  const readAllRecords = async <T extends 'SleepSession' | 'ExerciseSession' | 'Weight' | 'BloodPressure'>(
    recordType: T,
    start: Date,
    end: Date,
    { mustBeComplete = false } = {},
  ) => {
    await ensureInitialized()
    const records: RecordResult<T>[] = []
    let pageToken: string | undefined
    for (let page = 0; page < maxPages; page += 1) {
      const result = await readRecords(recordType, {
        timeRangeFilter: between(start, end),
        ascendingOrder: true,
        pageSize,
        ...(pageToken ? { pageToken } : {}),
      })
      records.push(...result.records)
      pageToken = result.pageToken
      if (!pageToken) {
        break
      }
    }
    if (mustBeComplete && pageToken) {
      throw new Error('Health Connect has more records than were read')
    }
    return records
  }

  const readSleepRecords = (range: LocalDayRange) => readAllRecords(healthConnectRecordTypes.sleep, sleepQueryStart(range), range.end)

  const readSleepSegments = async (range: LocalDayRange) => (await readSleepRecords(range)).flatMap(sleepRecordToSegments)

  const readDataSources = async (range: LocalDayRange, dataTypes: readonly HealthDataType[] = requiredDataTypes, since?: Date | null) => {
    await ensureInitialized()
    const [stepsOrigins, sleepRecords] = await Promise.all([
      dataTypes.includes('steps')
        ? aggregateRecord({ recordType: healthConnectRecordTypes.steps, timeRangeFilter: between(laterOf(range.start, since), range.end) }).then(({ dataOrigins }) => dataOrigins)
        : [],
      dataTypes.includes('sleep') ? readSleepRecords(range) : [],
    ])
    // Sleep that ended after the deletion is still used, also when it began before it.
    const usedSleep = since ? sleepRecords.filter(({ endTime }) => Date.parse(endTime) > since.getTime()) : sleepRecords
    const sleepOrigins = usedSleep.flatMap((record) => (record.metadata?.dataOrigin ? [record.metadata.dataOrigin] : []))
    return {
      steps: uniqueSources(stepsOrigins.map(healthConnectSource)),
      sleep: uniqueSources(sleepOrigins.map(healthConnectSource)),
    }
  }

  const canRead = async (wanted: string) => {
    if (toSdkStatus(await getSdkStatus()) !== 'available') return false
    await ensureInitialized()
    const granted: readonly { accessType: string; recordType: string }[] = await getGrantedPermissions()
    return granted.some(({ accessType, recordType }) => accessType === 'read' && recordType === wanted)
  }

  const canReadWorkouts = () => canRead(healthConnectRecordTypes.workouts)

  // A missing workout counts as deleted in the health app, so a list that leaves some out is a failed read.
  const readWorkouts = async (range: LocalDayRange, { maxMinutes, since }: WorkoutReadOptions) => {
    const records = await readAllRecords(healthConnectRecordTypes.workouts, range.start, range.end, { mustBeComplete: true })
    return toWorkouts(startedFrom(records.map(toRecordedWorkout), since), range, maxMinutes)
  }

  const canReadWeights = () => canRead(healthConnectRecordTypes.weight)

  const readWeights = async (range: LocalDayRange) => {
    const records = await readAllRecords(healthConnectRecordTypes.weight, range.start, range.end)
    const recordings = records.map((record) => ({
      measuredAt: new Date(record.time),
      kilograms: record.weight.inKilograms,
      sourceId: record.metadata?.dataOrigin ?? 'unknown',
    }))
    return toDailyWeights(recordings, range)
  }

  const canReadBloodPressure = () => canRead(healthConnectRecordTypes.bloodPressure)

  // Only the time, the two values and the source are used: never the body position or where on the arm. A saved reading that
  // isn't in the result counts as deleted in the health app, so one that leaves readings out is a failed read.
  const readBloodPressure = async (range: LocalDayRange, since?: Date | null) => {
    const records = await readAllRecords(healthConnectRecordTypes.bloodPressure, range.start, range.end, { mustBeComplete: true })
    const recordings = records.map((record) => ({
      measuredAt: new Date(record.time),
      systolic: record.systolic.inMillimetersOfMercury,
      diastolic: record.diastolic.inMillimetersOfMercury,
      sourceId: record.metadata?.dataOrigin ?? 'unknown',
    }))
    return toBloodPressureReadings(measuredFrom(recordings, since), range)
  }

  // Health Connect has no birth date, sex or wheelchair use: those stay null, and the app asks. The height is searched only
  // in the last 30 days, because older data needs the history permission, which we don't ask for.
  const readProfileDetails = async (details: readonly HealthProfileDetail[] = profileDetails): Promise<HealthProfileDetails> => {
    const noDetails = { birthYear: null, sex: null, heightCm: null, wheelchair: null }
    if (!details.includes('heightCm')) {
      return noDetails
    }
    await ensureInitialized()
    const lastDays = createLocalDayRange(coverageDayCount)
    const { records } = await readRecords(healthConnectRecordTypes.height, {
      timeRangeFilter: between(lastDays.start, lastDays.end),
      ascendingOrder: false,
      pageSize: 1,
    })
    const metres = records[0]?.height.inMeters
    return { ...noDetails, heightCm: toHeightCm(metres === undefined ? undefined : metres * 100) }
  }

  return {
    platform: 'android',
    getPermissionStatus,
    requestPermissions,
    readDailySteps,
    readSleepSegments,
    readDataSources,
    canReadWorkouts,
    readWorkouts,
    canReadWeights,
    readWeights,
    canReadBloodPressure,
    readBloodPressure,
    readProfileDetails,
    openSettings: async () => openHealthConnectSettings(),
  }
}
