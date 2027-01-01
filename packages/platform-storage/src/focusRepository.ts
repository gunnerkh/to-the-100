import { checkLatestHealthAnswer, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { FocusInput, FocusRecord, FocusSyncRecord, RecordChangeHook, SqlDatabase, WriteOptions } from './types'

// pillar and action are null only on a tombstone (CHECK (deleted = 1 OR ... IS NOT NULL), migration 10).
type FocusRow = {
  id: string
  week_start: string
  pillar: string | null
  action: string | null
  progress_days: number
  dismissed_pillars: string
  counts_from: string | null
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

type LiveFocusRow = FocusRow & { pillar: string; action: string }

export type FocusRepository = SyncedTable<FocusSyncRecord> & {
  // Live focus rows with `week_start` from `fromWeekStart` to `toWeekStart` (inclusive), oldest first.
  listFocus: (fromWeekStart: string, toWeekStart: string) => Promise<FocusRecord[]>
  // Writes the focus for its week, replacing that week's live row if there is one. `countsFrom` left out keeps the
  // stored value (null for a new row); "Make it my focus" on a week that already has a focus passes today (5.3.6).
  // Queues the row for sync in the same transaction. Throws `healthErased`, nothing written, after an erase since
  // `unlessHealthErasedSince` (WriteOptions), and `healthConsentRequired` without a valid health agreement (RF-250).
  saveFocus: (focus: FocusInput, options: WriteOptions) => Promise<void>
  // Deletes the week's focus (a tombstone, so other phones learn about it) and queues the delete.
  deleteFocus: (weekStart: string, options: Omit<WriteOptions, 'newId'>) => Promise<void>
}

export const focusSyncTable = 'focus'

const selectColumns = 'id, week_start, pillar, action, progress_days, dismissed_pillars, counts_from, updated_at, deleted, device_id'

const parseList = (value: string): string[] => {
  const parsed: unknown = JSON.parse(value)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: LiveFocusRow): FocusRecord => ({
  id: row.id,
  weekStart: row.week_start,
  pillar: row.pillar,
  action: row.action,
  progressDays: row.progress_days,
  dismissedPillars: parseList(row.dismissed_pillars),
  countsFrom: row.counts_from,
  updatedAt: row.updated_at,
})

// The wire record (backend `focus`, camelCase). `progressDays` is not sent (RF-23): the server is dropping the column,
// and until it does, sync_push writes only the keys a record has, so an insert gets the default 0 and an update keeps it.
export const toFocusSyncRecord = (row: FocusRow): FocusSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  weekStart: row.week_start,
  pillar: row.pillar,
  action: row.action,
  dismissedPillars: parseList(row.dismissed_pillars),
  countsFrom: row.counts_from,
})

const spec: SyncedTableSpec<FocusRow, FocusSyncRecord> = {
  table: focusSyncTable,
  selectColumns,
  toSyncRecord: toFocusSyncRecord,
  columns: ['week_start', 'pillar', 'action', 'progress_days', 'dismissed_pillars', 'counts_from'],
  values: (record) => [
    record.weekStart,
    record.pillar,
    record.action,
    record.progressDays ?? 0,
    JSON.stringify([...new Set(record.dismissedPillars)]),
    record.countsFrom ?? null,
  ],
  naturalKey: { column: 'week_start', value: (record) => record.weekStart },
}

const liveId = async (db: SqlDatabase, weekStart: string) =>
  (await db.getFirst<{ id: string }>('SELECT id FROM focus WHERE week_start = ? AND deleted = 0', [weekStart]))?.id ?? null

// In the caller's transaction, which has checked the health agreement.
export const saveFocusIn = async (
  transaction: SqlDatabase,
  focus: FocusInput,
  { updatedAt, newId, deviceId }: WriteOptions,
  onRecordChanged?: RecordChangeHook,
): Promise<void> => {
  const dismissed = JSON.stringify([...new Set(focus.dismissedPillars)])
  const existing = await liveId(transaction, focus.weekStart)
  const id = existing ?? newId()
  if (existing) {
    const countsFrom = focus.countsFrom === undefined ? { sql: '', values: [] } : { sql: ', counts_from = ?', values: [focus.countsFrom] }
    const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
    await transaction.run(
      `UPDATE focus SET pillar = ?, action = ?, progress_days = ?, dismissed_pillars = ?${countsFrom.sql}, updated_at = ?${device.sql} WHERE id = ?`,
      [focus.pillar, focus.action, focus.progressDays, dismissed, ...countsFrom.values, updatedAt, ...device.values, id],
    )
  } else {
    await transaction.run(
      'INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, counts_from, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, focus.weekStart, focus.pillar, focus.action, focus.progressDays, dismissed, focus.countsFrom ?? null, updatedAt, deviceId ?? null],
    )
  }
  await queueRow(transaction, spec, id, existing ? 'update' : 'insert', onRecordChanged)
}

// Typed reads and writes for `focus` (weekly review step 5 and the focus picker). Each change is queued in
// sync_outbox in the same transaction.
export const createFocusRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): FocusRepository => ({
  ...createSyncedTable(db, spec),

  listFocus: async (fromWeekStart, toWeekStart) =>
    (
      await db.getAll<LiveFocusRow>(`SELECT ${selectColumns} FROM focus WHERE deleted = 0 AND week_start BETWEEN ? AND ? ORDER BY week_start`, [
        fromWeekStart,
        toWeekStart,
      ])
    ).map(toRecord),

  saveFocus: (focus, { unlessHealthErasedSince, ...options }) =>
    saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, (transaction) => saveFocusIn(transaction, focus, options, onRecordChanged)),

  deleteFocus: (weekStart, options) =>
    db.transaction(async (transaction) => {
      const id = await liveId(transaction, weekStart)
      if (id) await tombstoneRow(transaction, spec, id, options, onRecordChanged)
    }),
})
