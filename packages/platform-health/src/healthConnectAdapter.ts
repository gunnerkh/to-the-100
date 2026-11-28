import {
  aggregateGroupByPeriod,
  aggregateRecord,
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
import { healthConnectRecordTypes } from './consts'
import { toDailySteps } from './dailySteps'
import { healthConnectSource, uniqueSources } from './dataSources'
import { bucketStartToLocalDateKey, sleepQueryStart } from './localDays'
import { mapHealthConnectPermission } from './permissionState'
import type { HealthConnectSdkStatus } from './permissionState'
import type {
  HealthAdapter,
  HealthDataType,
  HealthPermissionStatus,
  LocalDayRange,
  SleepSegment,
  SleepSegmentKind,
} from './types'

// Read-only, and no BackgroundAccessPermission or ReadHealthDataHistory: reads happen only in the foreground.
const readPermissions: Permission[] = [
  { accessType: 'read', recordType: healthConnectRecordTypes.steps },
  { accessType: 'read', recordType: healthConnectRecordTypes.sleep },
]

const sleepPageSize = 1000
const maxSleepPages = 20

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
    if (!(await initialized)) {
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

  const readSleepRecords = async (range: LocalDayRange) => {
    await ensureInitialized()
    const records: RecordResult<'SleepSession'>[] = []
    let pageToken: string | undefined
    for (let page = 0; page < maxSleepPages; page += 1) {
      const result = await readRecords(healthConnectRecordTypes.sleep, {
        timeRangeFilter: between(sleepQueryStart(range), range.end),
        ascendingOrder: true,
        pageSize: sleepPageSize,
        ...(pageToken ? { pageToken } : {}),
      })
      records.push(...result.records)
      pageToken = result.pageToken
      if (!pageToken) {
        break
      }
    }
    return records
  }

  const readSleepSegments = async (range: LocalDayRange) => (await readSleepRecords(range)).flatMap(sleepRecordToSegments)

  const readDataSources = async (range: LocalDayRange) => {
    await ensureInitialized()
    const [stepsAggregate, sleepRecords] = await Promise.all([
      aggregateRecord({ recordType: healthConnectRecordTypes.steps, timeRangeFilter: between(range.start, range.end) }),
      readSleepRecords(range),
    ])
    const sleepOrigins = sleepRecords.flatMap((record) => (record.metadata?.dataOrigin ? [record.metadata.dataOrigin] : []))
    return {
      steps: uniqueSources(stepsAggregate.dataOrigins.map(healthConnectSource)),
      sleep: uniqueSources(sleepOrigins.map(healthConnectSource)),
    }
  }

  return {
    platform: 'android',
    getPermissionStatus,
    requestPermissions,
    readDailySteps,
    readSleepSegments,
    readDataSources,
    openSettings: async () => openHealthConnectSettings(),
  }
}
