import {
  AuthorizationRequestStatus,
  BiologicalSex,
  CategoryValueSleepAnalysis,
  getBiologicalSexAsync,
  getDateOfBirthAsync,
  getRequestStatusForAuthorization,
  getWheelchairUseAsync,
  isHealthDataAvailableAsync,
  queryCategorySamples,
  queryCorrelationSamples,
  queryQuantitySamples,
  querySources,
  queryStatisticsCollectionForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
  WheelchairUse,
  WorkoutActivityType,
  WorkoutEventType,
} from '@kingstinct/react-native-healthkit'
import type { WorkoutSample } from '@kingstinct/react-native-healthkit'
import { measuredFrom, toBloodPressureReadings, toMmHg } from './bloodPressure'
import { toDailyWeights, toHeightCm } from './bodyMeasurements'
import { healthKitIdentifiers, healthKitWorkoutKinds, profileDetails } from './consts'
import { toDailySteps } from './dailySteps'
import { healthKitSource, uniqueSources } from './dataSources'
import { coveredMs, minuteMs, withoutPauses } from './intervals'
import type { Interval } from './intervals'
import { bucketStartToLocalDateKey, laterOf, sleepQueryStart } from './localDays'
import { mapHealthKitPermission } from './permissionState'
import type { HealthKitRequestStatus } from './permissionState'
import type {
  HealthAdapter,
  HealthDataType,
  HealthPermissionStatus,
  HealthProfileDetail,
  HealthProfileDetails,
  LocalDayRange,
  SleepSegment,
  SleepSegmentKind,
  WorkoutKind,
  WorkoutReadOptions,
} from './types'
import { startedFrom, toWorkouts } from './workouts'

// Read-only: nothing in toShare, so iOS never asks for write access. Workouts, weight, blood pressure and the profile details
// have readers but are not asked for yet: the privacy text and the screens come first (feature plan, 2a and 2b).
const authorizationRequest = {
  toRead: [healthKitIdentifiers.steps, healthKitIdentifiers.sleep],
} as const

// limit 0 means "all samples" in @kingstinct/react-native-healthkit.
const allSamples = 0

const toRequestStatus = (status: AuthorizationRequestStatus): HealthKitRequestStatus => {
  if (status === AuthorizationRequestStatus.shouldRequest) {
    return 'shouldRequest'
  }
  return status === AuthorizationRequestStatus.unnecessary ? 'alreadyRequested' : 'unknown'
}

export const toSleepSegmentKind = (value: number): SleepSegmentKind => {
  if (value === CategoryValueSleepAnalysis.inBed) {
    return 'inBed'
  }
  return value === CategoryValueSleepAnalysis.awake ? 'awake' : 'asleep'
}

const getPermissionStatus = async (): Promise<HealthPermissionStatus> => {
  const isHealthDataAvailable = await isHealthDataAvailableAsync()
  if (!isHealthDataAvailable) {
    return mapHealthKitPermission({ isHealthDataAvailable, requestStatus: 'unknown' })
  }
  const status = await getRequestStatusForAuthorization(authorizationRequest)
  return mapHealthKitPermission({ isHealthDataAvailable, requestStatus: toRequestStatus(status) })
}

const requestPermissions = async (): Promise<HealthPermissionStatus> => {
  if (await isHealthDataAvailableAsync()) {
    await requestAuthorization(authorizationRequest)
  }
  return getPermissionStatus()
}

// HKStatisticsCollectionQuery with one-day intervals anchored at local midnight. Apple merges phone and
// watch samples, so the totals match the Health app instead of adding both devices.
const readDailySteps = async (range: LocalDayRange) => {
  const statistics = await queryStatisticsCollectionForQuantity(
    healthKitIdentifiers.steps,
    ['cumulativeSum'],
    range.start,
    { day: 1 },
    { filter: { date: { startDate: range.start, endDate: range.end } }, unit: 'count' },
  )
  const buckets = statistics.flatMap((interval) =>
    interval.startDate ? [{ date: bucketStartToLocalDateKey(interval.startDate), steps: interval.sumQuantity?.quantity ?? null }] : [],
  )
  return toDailySteps(buckets, range)
}

const readSleepSegments = async (range: LocalDayRange): Promise<SleepSegment[]> => {
  const samples = await queryCategorySamples(healthKitIdentifiers.sleep, {
    limit: allSamples,
    ascending: true,
    filter: { date: { startDate: sleepQueryStart(range), endDate: range.end } },
  })
  return samples.map((sample) => ({
    start: sample.startDate,
    end: sample.endDate,
    kind: toSleepSegmentKind(sample.value),
    sourceId: sample.sourceRevision.source.bundleIdentifier,
  }))
}

const readDataSources = async (range: LocalDayRange, _dataTypes?: readonly HealthDataType[], since?: Date | null) => {
  const filterFrom = (start: Date) => ({ date: { startDate: laterOf(start, since), endDate: range.end } })
  const [stepSources, sleepSources] = await Promise.all([
    querySources(healthKitIdentifiers.steps, filterFrom(range.start)),
    querySources(healthKitIdentifiers.sleep, filterFrom(sleepQueryStart(range))),
  ])
  return {
    steps: uniqueSources(stepSources.map(healthKitSource)),
    sleep: uniqueSources(sleepSources.map(healthKitSource)),
  }
}

// An activity type newer than the library is 'other'.
export const toHealthKitWorkoutKind = (activityType: number): WorkoutKind => {
  const name = WorkoutActivityType[activityType] as keyof typeof WorkoutActivityType | undefined
  return name === undefined ? 'other' : healthKitWorkoutKinds[name]
}

const isPause = (type: WorkoutEventType) => type === WorkoutEventType.pause || type === WorkoutEventType.motionPaused
const isResume = (type: WorkoutEventType) => type === WorkoutEventType.resume || type === WorkoutEventType.motionResumed

// Each pause runs until the next resume, or to the end.
const pausesOf = ({ events, endDate }: Pick<WorkoutSample, 'events' | 'endDate'>): Interval[] => {
  const pauses: Interval[] = []
  let pausedAt: number | undefined
  for (const { type, startDate } of [...(events ?? [])].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())) {
    if (isPause(type)) pausedAt ??= startDate.getTime()
    if (isResume(type) && pausedAt !== undefined) {
      pauses.push({ start: pausedAt, end: startDate.getTime() })
      pausedAt = undefined
    }
  }
  return pausedAt === undefined ? pauses : [...pauses, { start: pausedAt, end: endDate.getTime() }]
}

// Apple Health always gives the minutes without pauses, but the pauses themselves only if the app wrote them. If the two
// differ by a minute or more, the pauses aren't known.
const activeOf = (sample: Pick<WorkoutSample, 'events' | 'startDate' | 'endDate' | 'duration'>): Interval[] | null => {
  const active = withoutPauses({ start: sample.startDate.getTime(), end: sample.endDate.getTime() }, pausesOf(sample))
  return Math.abs(coveredMs(active) - sample.duration.quantity * 1000) < minuteMs ? active : null
}

// Only the times, the kind and the source are used: never the route, energy, distance or metadata.
const readWorkouts = async (range: LocalDayRange, { maxMinutes, since }: WorkoutReadOptions) => {
  const samples = await queryWorkoutSamples({
    limit: allSamples,
    ascending: true,
    filter: { date: { startDate: range.start, endDate: range.end } },
  })
  const recordings = samples.map((sample) => ({
    start: sample.startDate,
    end: sample.endDate,
    minutes: Math.round(sample.duration.quantity / 60),
    active: activeOf(sample),
    kind: toHealthKitWorkoutKind(sample.workoutActivityType),
    sourceId: sample.sourceRevision.source.bundleIdentifier,
  }))
  return toWorkouts(startedFrom(recordings, since), range, maxMinutes)
}

const readWeights = async (range: LocalDayRange) => {
  const samples = await queryQuantitySamples(healthKitIdentifiers.weight, {
    limit: allSamples,
    ascending: true,
    filter: { date: { startDate: range.start, endDate: range.end } },
    unit: 'kg',
  })
  const recordings = samples.map((sample) => ({
    measuredAt: sample.startDate,
    kilograms: sample.quantity,
    sourceId: sample.sourceRevision.source.bundleIdentifier,
  }))
  return toDailyWeights(recordings, range)
}

// Apple Health keeps a reading as a pair of two samples. A pair without both (only one of them allowed) is left out.
const readBloodPressure = async (range: LocalDayRange, since?: Date | null) => {
  const pairs = await queryCorrelationSamples(healthKitIdentifiers.bloodPressure, {
    limit: allSamples,
    ascending: true,
    filter: { date: { startDate: range.start, endDate: range.end } },
  })
  const recordings = pairs.flatMap((pair) => {
    const valueOf = (identifier: string) => {
      const sample = pair.objects.find((object) => 'quantityType' in object && object.quantityType === identifier)
      return sample && 'quantity' in sample ? toMmHg(sample.quantity, sample.unit) : undefined
    }
    const systolic = valueOf(healthKitIdentifiers.systolic)
    const diastolic = valueOf(healthKitIdentifiers.diastolic)
    if (systolic === undefined || diastolic === undefined) return []
    return [{ measuredAt: pair.startDate, systolic, diastolic, sourceId: pair.sourceRevision.source.bundleIdentifier }]
  })
  return toBloodPressureReadings(measuredFrom(recordings, since), range)
}

// Only the year leaves this function: the app never needs the day.
const readBirthYear = async () => (await getDateOfBirthAsync())?.getFullYear() ?? null

const readSex = async (): Promise<HealthProfileDetails['sex']> => {
  const sex = await getBiologicalSexAsync()
  if (sex === BiologicalSex.female) {
    return 'female'
  }
  return sex === BiologicalSex.male ? 'male' : null
}

const readHeightCm = async () => {
  const [latest] = await queryQuantitySamples(healthKitIdentifiers.height, { limit: 1, ascending: false, unit: 'cm' })
  return toHeightCm(latest?.quantity)
}

const readWheelchair = async () => {
  const use = await getWheelchairUseAsync()
  if (use === WheelchairUse.usingWheelchair) {
    return true
  }
  return use === WheelchairUse.notUsingWheelchair ? false : null
}

const readProfileDetails = async (details: readonly HealthProfileDetail[] = profileDetails): Promise<HealthProfileDetails> => {
  const [birthYear, sex, heightCm, wheelchair] = await Promise.all([
    details.includes('birthYear') ? readBirthYear() : null,
    details.includes('sex') ? readSex() : null,
    details.includes('heightCm') ? readHeightCm() : null,
    details.includes('wheelchair') ? readWheelchair() : null,
  ])
  return { birthYear, sex, heightCm, wheelchair }
}

export const createHealthKitAdapter = (openAppSettings: () => Promise<void>): HealthAdapter => ({
  platform: 'ios',
  getPermissionStatus,
  requestPermissions,
  readDailySteps,
  readSleepSegments,
  readDataSources,
  canReadWorkouts: async () => null,
  readWorkouts,
  canReadWeights: async () => null,
  readWeights,
  canReadBloodPressure: async () => null,
  readBloodPressure,
  readProfileDetails,
  openSettings: openAppSettings,
})
