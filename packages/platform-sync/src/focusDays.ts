import type { SyncRecord } from './types'

// The counted focus days in the sync wire format (architecture 5.3.6, H9; backend `focus_days`, migration
// 20261216100000_focus_days). One row per counted day, `edit` mode, no natural key: two phones that count the same day
// keep two rows and every count uses distinct days. Undo is a tombstone and delete wins. A health table: it syncs only
// under the health-data consent and goes with "Delete my health information". The shape must not change without the
// backend.

export const focusDaysSyncTable = 'focus_days'

export const focusDaySources = ['tap', 'automatic'] as const

export type FocusDaySource = (typeof focusDaySources)[number]

/** The longest focus week in days, as the server's `public.focus_week_max_days()` (H8). */
export const focusWeekMaxDays = 10

/** The server's `char_length(action) between 1 and 64`. */
export const focusActionMaxLength = 64

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/**
 * One `focus_days` row, camelCase (`toWireRecord` turns it into the server's snake_case). A tombstone keeps no content
 * (architecture 5.3.5): every content field is null there, and only there.
 */
export type FocusDaySyncRecord = SyncMetadataFields & {
  /** The focus row's `week_start`, "YYYY-MM-DD". */
  weekStart: string | null
  /** The counted check-in day, from `weekStart` to 9 days after it. */
  day: string | null
  /** The focus library id (never translated text). */
  action: string | null
  source: FocusDaySource | null
  /** The check-in day the row was written: the day itself for `automatic`, the day or the day after for `tap`. */
  markedOn: string | null
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const millisecondsPerDay = 24 * 60 * 60 * 1000

/** Days from `from` to `to` (both "YYYY-MM-DD"), or null when either is not a real calendar date. */
const daysBetween = (from: string, to: string): number | null => {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return null
  if (new Date(start).toISOString().slice(0, 10) !== from || new Date(end).toISOString().slice(0, 10) !== to) return null
  return Math.round((end - start) / millisecondsPerDay)
}

const dayOrNull = (value: unknown): string | null => (typeof value === 'string' && dayPattern.test(value) ? value : null)

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

/**
 * A pulled (or push-returned) `focus_days` row to the wire record. Returns null, so the row is not stored, for a live
 * row the phone's table would refuse: a missing or malformed field, an unknown source (a newer app's), a day outside
 * its focus week, or a `markedOn` the server's checks would refuse. A tombstone is returned with no content, whatever
 * it carries. Unknown fields are ignored.
 */
export const toFocusDaySyncRecord = (record: SyncRecord): FocusDaySyncRecord | null => {
  if (record.deleted) {
    return { ...metadata(record), weekStart: null, day: null, action: null, source: null, markedOn: null }
  }
  const fields: Record<string, unknown> = record
  const weekStart = dayOrNull(fields.weekStart)
  const day = dayOrNull(fields.day)
  const markedOn = dayOrNull(fields.markedOn)
  const { action, source } = fields
  if (weekStart === null || day === null || markedOn === null) return null
  if (typeof action !== 'string' || action.length < 1 || action.length > focusActionMaxLength) return null
  if (!isOneOf(focusDaySources, source)) return null
  const dayInWeek = daysBetween(weekStart, day)
  if (dayInWeek === null || dayInWeek < 0 || dayInWeek >= focusWeekMaxDays) return null
  const markedAfter = daysBetween(day, markedOn)
  if (markedAfter === null || markedAfter < 0 || markedAfter > 1) return null
  if (source === 'automatic' && markedAfter !== 0) return null
  return { ...metadata(record), weekStart, day, action, source, markedOn }
}
