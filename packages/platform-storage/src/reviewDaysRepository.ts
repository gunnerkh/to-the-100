import { createSyncedTable, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase } from './types'

/**
 * The weekly review day, one live row per change with the day it counts from (RF-210; migration 20, backend
 * `review_days`). A setting: "Delete my health information" keeps it. Pulled and exported; nothing on the phone writes
 * or reads it yet: that comes with the reminder settings.
 */
export type ReviewDayRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  /** The check-in day it counts from, "YYYY-MM-DD". */
  fromDay: string
  day: 'sat' | 'sun' | 'mon' | null
}

type ReviewDayRow = { id: string; from_day: string; day: ReviewDayRowSyncRecord['day']; updated_at: string; deleted: 0 | 1; device_id: string | null }

export const reviewDaysSyncTable = 'review_days'

export const toReviewDayRowSyncRecord = (row: ReviewDayRow): ReviewDayRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  fromDay: row.from_day,
  day: row.day,
})

const spec: SyncedTableSpec<ReviewDayRow, ReviewDayRowSyncRecord> = {
  table: reviewDaysSyncTable,
  selectColumns: 'id, from_day, day, updated_at, deleted, device_id',
  toSyncRecord: toReviewDayRowSyncRecord,
  columns: ['from_day', 'day'],
  values: (record) => [record.fromDay, record.day],
  naturalKey: { column: 'from_day', value: (record) => record.fromDay },
}

export type ReviewDaysRepository = SyncedTable<ReviewDayRowSyncRecord>

export const createReviewDaysRepository = (db: SqlDatabase): ReviewDaysRepository => createSyncedTable(db, spec)
