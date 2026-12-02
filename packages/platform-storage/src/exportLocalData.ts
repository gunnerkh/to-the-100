import { localTableClasses, type LocalTableClass } from './healthErase'
import type { SqlDatabase } from './types'

/** One table's rows as stored: snake_case columns, units as stored (kg, cm, ISO dates), tombstones included. */
export type ExportedRow = Readonly<Record<string, unknown>>

/** The phone's tables for "Export my data" (F15 plan 4, `phone.tables`), by table name. */
export type LocalDataExport = Readonly<Record<string, readonly ExportedRow[]>>

// Health data, settings and consents are the person's; the sync internals (outbox, cursors, the erase state) are not.
const exportedClasses: readonly LocalTableClass[] = ['health', 'setting', 'consent']

export const exportedLocalTables: readonly string[] = Object.entries(localTableClasses)
  .filter(([, tableClass]) => exportedClasses.includes(tableClass))
  .map(([table]) => table)
  .sort()

/**
 * Every user-data table on the phone, rows exactly as stored (F15 plan 4; PD4). Classification comes from
 * `localTableClasses`, whose test fails for a table without a class, so a new table can't be missed here either. Reads
 * in one transaction, so a sync pass can't change the file half way. Allowed with the health consent off (E13).
 */
export const exportLocalData = async (db: SqlDatabase): Promise<LocalDataExport> => {
  const tables: Record<string, readonly ExportedRow[]> = {}
  await db.transaction(async (tx) => {
    for (const table of exportedLocalTables) {
      tables[table] = await tx.getAll<ExportedRow>(`SELECT * FROM "${table}" ORDER BY rowid`)
    }
  })
  return tables
}
