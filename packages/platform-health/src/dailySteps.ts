import type { DailySteps, LocalDayRange, StepsBucket } from './types'

const isValidCount = (steps: number | null): steps is number => steps !== null && Number.isFinite(steps) && steps >= 0

// One entry per day of the range, oldest first. Buckets come from the platform aggregate queries
// (HKStatisticsCollectionQuery, Health Connect aggregateGroupByPeriod), which already remove phone + watch
// double counting. Two buckets on the same local day (a time zone change) are added, never duplicated.
export const toDailySteps = (buckets: readonly StepsBucket[], range: LocalDayRange): DailySteps[] => {
  const totals = new Map<string, number>()
  for (const bucket of buckets) {
    if (!isValidCount(bucket.steps)) {
      continue
    }
    totals.set(bucket.date, (totals.get(bucket.date) ?? 0) + bucket.steps)
  }
  return range.dateKeys.map((date) => {
    const steps = totals.get(date)
    return { date, steps: steps === undefined ? null : Math.round(steps) }
  })
}
