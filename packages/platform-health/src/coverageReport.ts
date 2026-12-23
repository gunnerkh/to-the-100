import { coverageDayCount, requiredDataTypes } from './consts'
import { computeSleepCoverage, computeStepsCoverage } from './coverage'
import { createLocalDayRange } from './localDays'
import { isHealthAvailable, resolvePermissionWithData } from './permissionState'
import { toSleepNights } from './sleepNights'
import type { HealthAdapter, HealthCoverageReport, HealthDataSources, HealthDataType, HealthPermissionStatus, SleepSegment } from './types'

export type ReadHealthCoverageReportOptions = {
  timeZone: string
  now?: Date
  dayCount?: number
}

const emptySources: HealthDataSources = { steps: [], sleep: [] }

const readableDataTypes = (adapter: HealthAdapter, permission: HealthPermissionStatus): readonly HealthDataType[] => {
  if (!isHealthAvailable(permission)) return []
  return adapter.platform === 'android' ? permission.grantedDataTypes : requiredDataTypes
}

// Reads permission, daily steps, sleep and sources once, in the foreground, and summarises coverage.
// Not installed / unsupported skip every read, so the report is all "no data" instead of an error. On Android only the
// allowed types are read: a refused one fails, and would take the other with it (RF-155). It is "no data", never 0.
// iPhone never says what is allowed, so everything is asked for there.
export const readHealthCoverageReport = async (
  adapter: HealthAdapter,
  { timeZone, now = new Date(), dayCount = coverageDayCount }: ReadHealthCoverageReportOptions,
): Promise<HealthCoverageReport> => {
  const range = createLocalDayRange(dayCount, now)
  const permission = await adapter.getPermissionStatus()
  const readable = readableDataTypes(adapter, permission)

  const [days, segments, sources] = await Promise.all([
    readable.includes('steps') ? adapter.readDailySteps(range) : range.dateKeys.map((date) => ({ date, steps: null })),
    readable.includes('sleep') ? adapter.readSleepSegments(range) : ([] as SleepSegment[]),
    readable.length > 0 ? adapter.readDataSources(range, readable) : emptySources,
  ])

  const nights = toSleepNights(segments, range)
  const dataTypesWithData: HealthDataType[] = [
    ...(days.some((day) => day.steps !== null) ? (['steps'] as const) : []),
    ...(nights.some((night) => night.sessionCount > 0) ? (['sleep'] as const) : []),
  ]

  return {
    platform: adapter.platform,
    generatedAt: now,
    timeZone,
    range,
    permission: resolvePermissionWithData(adapter.platform, permission, dataTypesWithData),
    days,
    nights,
    stepsCoverage: computeStepsCoverage(days),
    sleepCoverage: computeSleepCoverage(nights),
    sources,
  }
}
