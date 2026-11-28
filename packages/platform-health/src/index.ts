export {
  coverageDayCount,
  healthConnectInstallUrl,
  healthConnectPackageName,
  requiredDataTypes,
  stepsCoverageThreshold,
} from './consts'
export { computeSleepCoverage, computeStepsCoverage, coveragePercent } from './coverage'
export { readHealthCoverageReport } from './coverageReport'
export type { ReadHealthCoverageReportOptions } from './coverageReport'
export { createHealthAdapter } from './createHealthAdapter'
export { toDailySteps } from './dailySteps'
export { healthConnectSource, healthKitSource, uniqueSources } from './dataSources'
export { createHealthConnectAdapter } from './healthConnectAdapter'
export { createHealthKitAdapter } from './healthKitAdapter'
export { bucketStartToLocalDateKey, createLocalDayRange, sleepQueryStart, toLocalDateKey } from './localDays'
export {
  isHealthAvailable,
  mapHealthConnectPermission,
  mapHealthKitPermission,
  resolvePermissionWithData,
} from './permissionState'
export type { HealthConnectSdkStatus, HealthKitRequestStatus } from './permissionState'
export { toSleepNights, toSleepSessions, unionMinutes } from './sleepNights'
export type {
  DailySteps,
  HealthAdapter,
  HealthCoverageReport,
  HealthDataSource,
  HealthDataSources,
  HealthDataType,
  HealthPermissionState,
  HealthPermissionStatus,
  HealthPlatform,
  LocalDateKey,
  LocalDayRange,
  SleepCoverage,
  SleepNight,
  SleepSegment,
  SleepSegmentKind,
  SleepSession,
  StepsBucket,
  StepsCoverage,
} from './types'
