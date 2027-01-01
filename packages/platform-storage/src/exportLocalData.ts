import { localTableClasses, type LocalTableClass } from './healthErase'
import type { SqlDatabase } from './types'

/** One live row as stored: snake_case columns, units as stored (kg, cm, ISO dates). */
export type ExportedRow = Readonly<Record<string, unknown>>

/** The phone's tables for "Export my data" (F15 plan 4, `phone.tables`), by table name. */
export type LocalDataExport = Readonly<Record<string, readonly ExportedRow[]>>

// Health data, settings and consents are the person's; the sync internals (outbox, cursors, the erase state) are not.
const exportedClasses: readonly LocalTableClass[] = ['health', 'setting', 'consent']

export const exportedLocalTables: readonly string[] = Object.entries(localTableClasses)
  .filter(([, tableClass]) => exportedClasses.includes(tableClass))
  .map(([table]) => table)
  .sort()

// Which live rows, and which columns not, when not all: a day whose weight was replaced or deleted holds nothing of the
// person's, and `weight_deleted` only keeps it from coming back. The server's export leaves out that column too, but not
// the days without a number.
const exportFilters: Readonly<Record<string, { where: string; without: readonly string[] }>> = {
  health_daily: { where: 'weight_kg IS NOT NULL', without: ['weight_deleted'] },
}

// Marks without an answer of their own (compliance 3.4): sleep times were removed (only sync needs it, and the server's export
// leaves it out too), and a log filled in the number of drinks.
const columnsLeftOut = ['sleep_cleared', 'drinks_from_log']

/**
 * Every user-data table on the phone, rows as stored apart from `columnsLeftOut` and `exportFilters` (F15 plan 4; PD4). Classification comes from
 * `localTableClasses`, whose test fails for a table without a class, so a new table can't be missed here either. Reads
 * in one transaction, so a sync pass can't change the file half way. Allowed with the health consent off (E13).
 *
 * Deleted rows are left out (Dr. Fatima, export privacy check R2; architecture 5.3.5): a tombstone is sync bookkeeping,
 * not the person's data. Every table with a `deleted` column is filtered; a table without one exports in full. The
 * column is looked up at export time, so a later migration that adds it is covered without a change here.
 */
export const exportLocalData = async (db: SqlDatabase): Promise<LocalDataExport> => {
  const tables: Record<string, readonly ExportedRow[]> = {}
  await db.transaction(async (tx) => {
    for (const table of exportedLocalTables) {
      const columns = await tx.getAll<{ name: string }>(`PRAGMA table_info("${table}")`)
      const filter = exportFilters[table]
      const leftOut = [...columnsLeftOut, ...(filter?.without ?? [])]
      const exported = columns.filter(({ name }) => !leftOut.includes(name)).map(({ name }) => `"${name}"`)
      const conditions = [...(columns.some(({ name }) => name === 'deleted') ? ['deleted = 0'] : []), ...(filter ? [filter.where] : [])]
      const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : ''
      tables[table] = await tx.getAll<ExportedRow>(`SELECT ${exported.join(', ')} FROM "${table}"${where} ORDER BY rowid`)
    }
  })
  return tables
}
