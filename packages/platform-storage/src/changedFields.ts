import { enqueueSyncChange } from './syncOutboxRepository'
import type { SyncedTableSpec } from './syncedTable'
import type { RecordChangeHook, SqlDatabase, SyncOperation, SyncPayload } from './types'

// Tables that send only the fields the person changed: `health_number_settings` (RF-251), `profile` (RF-252), `weekly_answers`
// (RF-321) and `tobacco` (RF-326). Check-ins do too, with their own queueing (RF-312, checkInRepository.ts).
// The sync client has the same list (platform-sync `changedFieldsTables`). A phone that was offline would otherwise send its old values
// of the other fields too, and undo newer ones from another phone. So the last write wins per field. The server keeps, or for
// a new row fills in, what a record doesn't name.

const metadataFields = ['id', 'updatedAt', 'deleted', 'deviceId'] as const

/** What goes to the server: the sync fields, and of the others only those to change. */
export type ChangedFieldsRecord<TRecord extends SyncPayload> = Pick<TRecord, (typeof metadataFields)[number]> & Partial<TRecord>

type RowSpec<TRow extends { id: string; deleted: 0 | 1 }, TRecord extends SyncPayload> = Pick<
  SyncedTableSpec<TRow, TRecord>,
  'table' | 'selectColumns' | 'toSyncRecord'
>

/** The sync fields of the record, and these. */
export const withFields = <TRecord extends SyncPayload>(record: TRecord, fields: ReadonlySet<string>): ChangedFieldsRecord<TRecord> =>
  Object.fromEntries(
    Object.entries(record).filter(([name]) => (metadataFields as readonly string[]).includes(name) || fields.has(name)),
  ) as ChangedFieldsRecord<TRecord>

/** The names in the record that waits in the outbox for this row, or null when nothing waits. */
const waitingFields = async (db: SqlDatabase, table: string, id: string): Promise<ReadonlySet<string> | null> => {
  const entry = await db.getFirst<{ record: string }>('SELECT record FROM sync_outbox WHERE table_name = ? AND record_id = ?', [table, id])
  return entry ? new Set(Object.keys(JSON.parse(entry.record) as Record<string, unknown>)) : null
}

/** Queues these fields of the stored row, with those that already wait, in the caller's transaction. Then calls the hook. */
export const queueChangedFields = async <TRow extends { id: string; deleted: 0 | 1 }, TRecord extends SyncPayload>(
  transaction: SqlDatabase,
  { table, selectColumns, toSyncRecord }: RowSpec<TRow, TRecord>,
  id: string,
  changed: readonly (keyof TRecord & string)[],
  operation: SyncOperation,
  onRecordChanged?: RecordChangeHook,
  originalStamp: string | null = null,
): Promise<void> => {
  const row = await transaction.getFirst<TRow>(`SELECT ${selectColumns} FROM ${table} WHERE id = ?`, [id])
  if (!row) return
  const waiting = await waitingFields(transaction, table, id)
  const record = withFields(toSyncRecord(row), new Set<string>([...changed, ...(waiting ?? [])]))
  await enqueueSyncChange(transaction, table, record, operation, originalStamp)
  await onRecordChanged?.(transaction, { table, record, operation })
}

/** Of each record only what waits, or the whole record when nothing does. */
export const onlyWaitingFields = async <TRecord extends SyncPayload>(
  db: SqlDatabase,
  table: string,
  records: ReadonlyMap<string, TRecord>,
): Promise<Map<string, ChangedFieldsRecord<TRecord>>> => {
  const sent = new Map<string, ChangedFieldsRecord<TRecord>>()
  for (const [id, record] of records) {
    const waiting = await waitingFields(db, table, id)
    sent.set(id, waiting ? withFields(record, waiting) : record)
  }
  return sent
}

/**
 * After the server was restored from a backup (serverRestore.ts) it may have lost the row, and a waiting change alone would
 * then make a new one without the other fields. So the change goes with the whole row. A row the server never had needs
 * nothing: what it doesn't name is still the default.
 */
export const queueWholeRowsAgain = async <TRow extends { id: string; deleted: 0 | 1 }, TRecord extends SyncPayload>(
  db: SqlDatabase,
  { table, selectColumns, toSyncRecord }: RowSpec<TRow, TRecord>,
): Promise<void> => {
  const rows = await db.getAll<TRow>(
    `SELECT ${selectColumns} FROM ${table} WHERE id IN (SELECT record_id FROM sync_outbox WHERE table_name = ? AND operation = 'update')`,
    [table],
  )
  for (const row of rows) {
    await db.run('UPDATE sync_outbox SET record = ? WHERE table_name = ? AND record_id = ?', [JSON.stringify(toSyncRecord(row)), table, row.id])
  }
}
