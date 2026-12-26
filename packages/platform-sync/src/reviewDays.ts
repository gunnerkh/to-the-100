import type { SyncRecord } from './types'

// The weekly review day in the sync wire format (RF-210; backend `review_days`, migration
// 20270106100000_setup_answers_and_review_days). One row per change, `edit` mode, natural key `from_day`: each review week
// uses the latest `fromDay` before it, and for the same `fromDay` the last change wins. A setting, not health data: it
// stays when health information is deleted, but it syncs only under the health-data consent. The shape must not change
// without the backend.

export const reviewDaysSyncTable = 'review_days'

/** The server's `review_days_day_check`. */
export const reviewDayChoices = ['sat', 'sun', 'mon'] as const

export type ReviewDayChoice = (typeof reviewDayChoices)[number]

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/** One `review_days` row. A tombstone keeps its `fromDay` (the natural key) and no day (architecture 5.3.5). */
export type ReviewDaySyncRecord = SyncMetadataFields & {
  /** The check-in day the review day counts from, "YYYY-MM-DD". */
  fromDay: string
  day: ReviewDayChoice | null
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const isCalendarDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !dayPattern.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

const isReviewDayChoice = (value: unknown): value is ReviewDayChoice => (reviewDayChoices as readonly unknown[]).includes(value)

/**
 * A pulled (or push-returned) `review_days` row to the wire record. Returns null, so the row is not stored, for a date
 * that isn't one or a day this app doesn't know (a newer app's). A tombstone is returned without its day. Unknown fields
 * are ignored.
 */
export const toReviewDaySyncRecord = (record: SyncRecord): ReviewDaySyncRecord | null => {
  const { fromDay, day }: Record<string, unknown> = record
  if (!isCalendarDay(fromDay)) return null
  const metadata = { id: record.id, updatedAt: record.updatedAt, deleted: record.deleted, deviceId: record.deviceId }
  if (record.deleted) return { ...metadata, fromDay, day: null }
  return isReviewDayChoice(day) ? { ...metadata, fromDay, day } : null
}
