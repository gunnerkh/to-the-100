import { coverageDayCount } from './consts'
import { computeSleepCoverage, computeStepsCoverage } from './coverage'
import { createLocalDayRange } from './localDays'
import { isHealthAvailable, resolvePermissionWithData } from './permissionState'
import { toSleepNights } from './sleepNights'
import type { HealthAdapter, HealthCoverageReport, HealthDataSources, HealthDataType, SleepSegment } from './types'

export type ReadHealthCoverageReportOptions = {
  timeZone: string
  now?: Date
  dayCount?: number
}

const emptySources: HealthDataSources = { steps: [], sleep: [] }

// Reads permission, daily steps, sleep and sources once, in the foreground, and summarises coverage.
// Not installed / unsupported skip every read, so the report is all "no data" instead of an error.
export const readHealthCoverageReport = async (
  adapter: HealthAdapter,
  { timeZone, now = new Date(), dayCount = coverageDayCount }: ReadHealthCoverageReportOptions,
): Promise<HealthCoverageReport> => {
  const range = createLocalDayRange(dayCount, now)
  const permission = await adapter.getPermissionStatus()
  const canRead = isHealthAvailable(permission)

  const [days, segments, sources] = canRead
    ? await Promise.all([adapter.readDailySteps(range), adapter.readSleepSegments(range), adapter.readDataSources(range)])
    : [range.dateKeys.map((date) => ({ date, steps: null })), [] as SleepSegment[], emptySources]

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
