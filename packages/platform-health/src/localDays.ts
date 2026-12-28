import type { LocalDateKey, LocalDayRange } from './types'

const pad = (value: number) => String(value).padStart(2, '0')

// Uses the phone's current time zone, so travel moves the day boundary with the user.
export const toLocalDateKey = (date: Date): LocalDateKey =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const hasUtcOffset = (value: string) => /(Z|[+-]\d{2}:?\d{2})$/.test(value)

// Health Connect reports period buckets as local date-times without an offset ("2026-11-01T00:00"),
// HealthKit as Date objects. Both become the local calendar day the bucket starts on.
export const bucketStartToLocalDateKey = (bucketStart: Date | string): LocalDateKey => {
  if (bucketStart instanceof Date) {
    return toLocalDateKey(bucketStart)
  }
  return hasUtcOffset(bucketStart) ? toLocalDateKey(new Date(bucketStart)) : bucketStart.slice(0, 10)
}

const startOfLocalDay = (date: Date, daysBack: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysBack)

// The last `dayCount` local days including today. Built from calendar fields, so DST days stay one day long.
export const createLocalDayRange = (dayCount: number, now: Date = new Date()): LocalDayRange => {
  if (!Number.isInteger(dayCount) || dayCount < 1) {
    throw new RangeError('dayCount must be a positive integer')
  }
  const dateKeys = Array.from({ length: dayCount }, (_, index) =>
    toLocalDateKey(startOfLocalDay(now, dayCount - 1 - index)),
  )
  return { start: startOfLocalDay(now, dayCount - 1), end: now, dateKeys }
}

// Sleep that ends on the first day of the range starts the evening before, so sleep reads start one day earlier.
export const sleepQueryStart = (range: LocalDayRange): Date =>
  new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() - 1)

/** `start`, or `since` when that is later. */
export const laterOf = (start: Date, since: Date | null | undefined): Date => (since && since.getTime() > start.getTime() ? since : start)
