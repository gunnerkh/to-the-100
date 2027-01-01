import { isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { FocusDayInput, FocusDayRecord, FocusDayRowSyncRecord, FocusDaySource, SqlDatabase, WriteOptions } from './types'

// Every content column is null only on a tombstone (CHECK (deleted = 1 OR ... IS NOT NULL), migration 13).
type FocusDayRow = {
  id: string
  week_start: string | null
  day: string | null
  action: string | null
  source: FocusDaySource | null
  marked_on: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

type LiveFocusDayRow = FocusDayRow & { week_start: string; day: string; action: string; source: FocusDaySource; marked_on: string }

export type FocusDaysRepository = SyncedTable<FocusDayRowSyncRecord> & {
  /**
   * The live counted-day rows of one focus week (`focus.week_start`), oldest day first. Pass them as `days` to
   * core-scoring's `focusDayView`, `markFocusDay`, `focusDaysToUndo` and `automaticFocusDays`. Rows of an earlier
   * action in the same week are included; the core-scoring rule leaves them out of the count.
   */
  listFocusDays: (weekStart: string) => Promise<FocusDayRecord[]>
  /**
   * Stores the rows ("Done today" from `markFocusDay`, or `automaticFocusDays` after a Health import), each with a new
   * id, and queues each insert, all in one transaction: all or none. Returns them as stored:
   * none when `unlessHealthErasedSince` is given and an erase committed since (RF-131). Throws `healthConsentRequired` without a
   * valid health agreement, also then (RF-250). A row outside its week or
   * with a wrong `markedOn` is refused by the table's checks (the same as the server's).
   */
  insertFocusDays: (rows: readonly FocusDayInput[], options: WriteOptions) => Promise<FocusDayRecord[]>
  /** For a day that needs no row: rejects with the reason when the health agreement doesn't count. */
  requireAgreement: () => Promise<void>
  /**
   * Undo: tombstones the rows (`focusDaysToUndo` gives them) and queues each delete in one transaction. Delete wins,
   * so another phone can't bring them back. An unknown or already deleted id is skipped.
   */
  tombstoneFocusDays: (ids: readonly string[], options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

export const focusDaysSyncTable = 'focus_days'

const selectColumns = 'id, week_start, day, action, source, marked_on, updated_at, deleted, device_id'

const toRecord = (row: LiveFocusDayRow): FocusDayRecord => ({
  id: row.id,
  weekStart: row.week_start,
  day: row.day,
  action: row.action,
  source: row.source,
  markedOn: row.marked_on,
  updatedAt: row.updated_at,
})

// The wire record (backend `focus_days`, camelCase; platform-sync's `FocusDaySyncRecord` has the same shape).
export const toFocusDayRowSyncRecord = (row: FocusDayRow): FocusDayRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  weekStart: row.week_start,
  day: row.day,
  action: row.action,
  source: row.source,
  markedOn: row.marked_on,
})

// No natural key: two phones that count the same day keep both rows, and every count uses distinct days (5.3.6).
const spec: SyncedTableSpec<FocusDayRow, FocusDayRowSyncRecord> = {
  table: focusDaysSyncTable,
  selectColumns,
  toSyncRecord: toFocusDayRowSyncRecord,
  columns: ['week_start', 'day', 'action', 'source', 'marked_on'],
  values: (record) => [record.weekStart, record.day, record.action, record.source, record.markedOn],
  naturalKey: null,
}

// Typed reads and writes for `focus_days` (focus detail and the Home card, architecture 5.3.6). Each change is queued
// in sync_outbox in the same transaction.
export const createFocusDaysRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): FocusDaysRepository => ({
  ...createSyncedTable(db, spec),

  listFocusDays: async (weekStart) =>
    (
      await db.getAll<LiveFocusDayRow>(`SELECT ${selectColumns} FROM focus_days WHERE deleted = 0 AND week_start = ? ORDER BY day, updated_at, id`, [
        weekStart,
      ])
    ).map(toRecord),

  requireAgreement: () => requireHealthAgreement(db, checkHealthAgreement),

  insertFocusDays: async (rows, { updatedAt, newId, deviceId, unlessHealthErasedSince }) => {
    if (rows.length === 0) return []
    const stored: FocusDayRecord[] = []
    await db.transaction(async (transaction) => {
      // First: after an erase nothing is thrown, and the page would say "Try again".
      await requireHealthAgreement(transaction, checkHealthAgreement)
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
      for (const row of rows) {
        const id = newId()
        await transaction.run(
          'INSERT INTO focus_days (id, week_start, day, action, source, marked_on, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [id, row.weekStart, row.day, row.action, row.source, row.markedOn, updatedAt, deviceId ?? null],
        )
        await queueRow(transaction, spec, id, 'insert', onRecordChanged)
        stored.push({ id, weekStart: row.weekStart, day: row.day, action: row.action, source: row.source, markedOn: row.markedOn, updatedAt })
      }
    })
    return stored
  },

  tombstoneFocusDays: async (ids, options) => {
    if (ids.length === 0) return
    await db.transaction(async (transaction) => {
      for (const id of new Set(ids)) await tombstoneRow(transaction, spec, id, options, onRecordChanged)
    })
  },
})
