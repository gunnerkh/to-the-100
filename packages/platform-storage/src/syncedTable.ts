import { enqueueSyncChange } from './syncOutboxRepository'
import type { RecordChangeHook, SqlDatabase, SqlValue, SyncOperation, SyncPayload } from './types'

// The sync side of a local table whose columns all sync (no local-only columns): the weekly review tables. The
// check-in and food-day repositories keep their own versions because they carry local-only columns.

type SyncRow = { id: string; deleted: 0 | 1 }

export type SyncedTableSpec<TRow extends SyncRow, TRecord extends SyncPayload> = {
  // A fixed table name from this package, never user input.
  table: string
  selectColumns: string
  toSyncRecord: (row: TRow) => TRecord
  // The table's own columns (besides id, updated_at, deleted and device_id) and their values for a record.
  columns: readonly string[]
  values: (record: TRecord) => SqlValue[]
  // The column holding one live row per value (the backend's sync_natural_key), 'singleRow' for a table with one live
  // row in all (natural key '{}' on the server: user_settings), or null when there is none.
  naturalKey: { column: string; value: (record: TRecord) => string } | 'singleRow' | null
  // Columns of a stored row that don't simply take the server's value: the SQL expression for each, in which `excluded.` is the
  // server's row and the table's name this phone's. Left out: every column takes the server's value.
  onUpdate?: Readonly<Record<string, string>>
  // More SQL assignments for a row the server no longer has (`markDeleted`).
  onRemoved?: string
}

export type SyncedTable<TRecord> = {
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, TRecord>>
  putSyncRecords: (records: readonly TRecord[]) => Promise<void>
  markDeleted: (ids: readonly string[]) => Promise<void>
  removeRecords: (ids: readonly string[]) => Promise<void>
  listIds: () => Promise<string[]>
}

const placeholders = (count: number) => Array.from({ length: count }, () => '?').join(', ')

// Queues the stored row in sync_outbox in the caller's transaction, then calls the optional hook.
export const queueRow = async <TRow extends SyncRow, TRecord extends SyncPayload>(
  transaction: SqlDatabase,
  spec: Pick<SyncedTableSpec<TRow, TRecord>, 'table' | 'selectColumns' | 'toSyncRecord'>,
  id: string,
  operation: SyncOperation,
  onRecordChanged?: RecordChangeHook,
  originalStamp: string | null = null,
) => {
  const row = await transaction.getFirst<TRow>(`SELECT ${spec.selectColumns} FROM ${spec.table} WHERE id = ?`, [id])
  if (!row) return
  const record = spec.toSyncRecord(row)
  await enqueueSyncChange(transaction, spec.table, record, operation, originalStamp)
  await onRecordChanged?.(transaction, { table: spec.table, record, operation })
}

// Tombstones a live row (delete wins: it syncs as an update and is never brought back) and queues it. An unknown
// or already deleted id changes and queues nothing. The row's content is emptied by the table's tombstone trigger
// (migration 9, consts/tombstoneContent.ts) inside the UPDATE, so the queued record carries no content either. Returns whether
// there was a live row.
export const tombstoneRow = async <TRow extends SyncRow, TRecord extends SyncPayload>(
  transaction: SqlDatabase,
  spec: Pick<SyncedTableSpec<TRow, TRecord>, 'table' | 'selectColumns' | 'toSyncRecord'>,
  id: string,
  { updatedAt, deviceId }: { updatedAt: string; deviceId?: string | null },
  onRecordChanged?: RecordChangeHook,
): Promise<boolean> => {
  const live = await transaction.getFirst(`SELECT 1 AS live FROM ${spec.table} WHERE id = ? AND deleted = 0`, [id])
  if (!live) return false
  const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
  await transaction.run(`UPDATE ${spec.table} SET deleted = 1, updated_at = ?${device.sql} WHERE id = ?`, [
    updatedAt,
    ...device.values,
    id,
  ])
  await queueRow(transaction, spec, id, 'update', onRecordChanged)
  return true
}

/**
 * Runs around a change from the server, in its transaction, so it can compare the rows before and after `apply` (which it must
 * call once). `stored`: `records` from the server, tombstones too. `removed`: rows the server no longer has, without records. Not
 * for `removeRecords`: in a rekey the row is gone only until the server's record is stored.
 */
export type AroundServerChange<TRecord = SyncPayload> = (
  transaction: SqlDatabase,
  apply: () => Promise<void>,
  change: 'stored' | 'removed',
  records: readonly TRecord[],
) => Promise<void>

// The five functions the app's sync store needs (apps/mobile src/sync/tableSync.ts, TableSyncRepository). They queue nothing,
// with three exceptions: the mark of a deleted weight (`keepMarks`, healthWeightRepository.ts), this phone's older sleep
// times for a night the account has none for (`queueSleepImport`, checkInRepository.ts), and blood pressure from the health
// app (`followServerChange`, healthNumbersRepository.ts).
export const createSyncedTable = <TRow extends SyncRow, TRecord extends SyncPayload>(
  db: SqlDatabase,
  spec: SyncedTableSpec<TRow, TRecord>,
  aroundServerChange?: AroundServerChange<TRecord>,
): SyncedTable<TRecord> => {
  const { table, selectColumns, toSyncRecord, columns, values, naturalKey, onUpdate = {}, onRemoved } = spec

  const isPending = async (transaction: SqlDatabase, id: string) =>
    (await transaction.getFirst('SELECT 1 AS pending FROM sync_outbox WHERE table_name = ? AND record_id = ?', [table, id])) !== null

  const upsert = (transaction: SqlDatabase, record: TRecord) =>
    transaction.run(
      `INSERT INTO ${table} (id, ${columns.join(', ')}, updated_at, deleted, device_id)
       VALUES (?, ${placeholders(columns.length)}, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET ${columns.map((column) => `${column} = ${onUpdate[column] ?? `excluded.${column}`}`).join(', ')},
         updated_at = excluded.updated_at, deleted = excluded.deleted, device_id = excluded.device_id`,
      [record.id, ...values(record), record.updatedAt, record.deleted ? 1 : 0, record.deviceId],
    )

  // A live record whose key already has another live local row: skip it if that row has unpushed changes (the
  // next push is rekeyed onto the server's row), otherwise the local row becomes a tombstone.
  const putOne = async (transaction: SqlDatabase, record: TRecord) => {
    if (naturalKey && !record.deleted) {
      const other =
        naturalKey === 'singleRow'
          ? await transaction.getFirst<{ id: string }>(`SELECT id FROM ${table} WHERE deleted = 0 AND id <> ?`, [record.id])
          : await transaction.getFirst<{ id: string }>(`SELECT id FROM ${table} WHERE ${naturalKey.column} = ? AND deleted = 0 AND id <> ?`, [
              naturalKey.value(record),
              record.id,
            ])
      if (other) {
        if (await isPending(transaction, other.id)) return
        await transaction.run(`UPDATE ${table} SET deleted = 1 WHERE id = ?`, [other.id])
      }
    }
    await upsert(transaction, record)
  }

  return {
    getSyncRecords: async (ids) => {
      if (ids.length === 0) return new Map()
      const rows = await db.getAll<TRow>(`SELECT ${selectColumns} FROM ${table} WHERE id IN (${placeholders(ids.length)})`, [...ids])
      return new Map(rows.map((row) => [row.id, toSyncRecord(row)]))
    },

    putSyncRecords: (records) =>
      db.transaction(async (transaction) => {
        // Tombstones first, so a week deleted and answered again on another phone frees its slot.
        const ordered = [...records.filter((record) => record.deleted), ...records.filter((record) => !record.deleted)]
        const apply = async () => {
          for (const record of ordered) await putOne(transaction, record)
        }
        await (aroundServerChange ? aroundServerChange(transaction, apply, 'stored', ordered) : apply())
      }),

    markDeleted: async (ids) => {
      if (ids.length === 0) return
      const markRows = (target: SqlDatabase) =>
        target.run(`UPDATE ${table} SET deleted = 1${onRemoved === undefined ? '' : `, ${onRemoved}`} WHERE id IN (${placeholders(ids.length)})`, [...ids])
      if (!aroundServerChange) return void (await markRows(db))
      await db.transaction((transaction) => aroundServerChange(transaction, () => markRows(transaction), 'removed', []))
    },

    // Nothing to carry over: every column syncs, and the server's record arrives with the next pull.
    removeRecords: async (ids) => {
      if (ids.length === 0) return
      await db.run(`DELETE FROM ${table} WHERE id IN (${placeholders(ids.length)})`, [...ids])
    },

    listIds: async () => (await db.getAll<{ id: string }>(`SELECT id FROM ${table}`)).map((row) => row.id),
  }
}
