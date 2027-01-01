import type { SyncRecord } from './types'

// A day's weight from Apple Health or Health Connect in the sync wire format (backend `health_daily`, migration
// 20270113100000_health_weight_deleted). Health data, `edit` mode, natural key `day`. The phone has only the weight columns,
// so it names only those: sync_push leaves the others as they are. The shape must not change without the backend.

export const healthDailySyncTable = 'health_daily'

/** The server's check on `weight_kg`. */
const weightKgRange = { min: 20, max: 400 }

/** One `health_daily` row. A tombstone keeps its day (the natural key) and nothing else (architecture 5.3.5). */
export type HealthDailySyncRecord = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'> & {
  /** The calendar day, "YYYY-MM-DD". */
  day: string
  /** Null: no weight that day, it was replaced by a newer one, or it was deleted. */
  weightKg: number | null
  /** The person deleted this day's weight. The server keeps it: no weight comes back for that day. */
  weightDeleted: boolean
  /** The day's date was certainly wrong (migration 20270131100000). Left out when not: that never takes a yes back. */
  dateWasWrong?: true
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const isCalendarDay = (value: unknown): value is string => {
  if (typeof value !== 'string' || !dayPattern.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

const isWeight = (value: unknown): value is number => typeof value === 'number' && value >= weightKgRange.min && value <= weightKgRange.max

/**
 * A pulled (or push-returned) `health_daily` row to the wire record. Returns null, so the row is not stored, for a date
 * that isn't one or a weight out of range. A deleted weight, and a tombstone, never carry a number. Other fields of the
 * row (steps and so on) are ignored.
 */
export const toHealthDailySyncRecord = (record: SyncRecord): HealthDailySyncRecord | null => {
  const { day, weightKg, weightDeleted, dateWasWrong }: Record<string, unknown> = record
  if (!isCalendarDay(day)) return null
  const metadata = { id: record.id, updatedAt: record.updatedAt, deleted: record.deleted, deviceId: record.deviceId }
  if (record.deleted) return { ...metadata, day, weightKg: null, weightDeleted: false }
  if (weightDeleted === true) return { ...metadata, day, weightKg: null, weightDeleted: true }
  // It stays on a day whose number was replaced: the same weight can be copied again.
  const mark = dateWasWrong === true ? ({ dateWasWrong: true } as const) : {}
  if (weightKg === null || weightKg === undefined) return { ...metadata, day, weightKg: null, weightDeleted: false, ...mark }
  return isWeight(weightKg) ? { ...metadata, day, weightKg, weightDeleted: false, ...mark } : null
}
