import { createSyncedTable, queueRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

/**
 * The tobacco answer and the quit plan (architecture 6.3, migration 11): one live row, the local copy of the server's
 * `public.tobacco`. The quit plan is two fields of it, `status` and `quit_date`; nothing else is stored for a plan (no
 * plan id, no "finished" or "auto-finished" flag, no slip count: Dr. Fatima's ruling 7).
 *
 * | State                                   | status     | quit_date | answered_on            |
 * | No plan                                 | `current`  | null      | the answer's day       |
 * | Plan active                             | `quitting` | the date  | unchanged              |
 * | Finished ("Yes", or the anniversary)     | `former`   | kept      | that day / anniversary |
 * | Stopped, "No", or the anniversary guard | `current`  | null      | unchanged              |
 *
 * Synced (backend `tobacco`, natural key `{}`: one live row per user, like `profile`). Every save is queued in
 * sync_outbox in the same transaction; migration 12 queued the live row stored before sync existed. The app joins the
 * table with platform-sync's `toTobaccoSyncRecord` (apps/mobile src/sync/syncAdapters.ts).
 */
export type TobaccoRowStatus = 'never' | 'former' | 'current' | 'quitting'

export type TobaccoInput = {
  status: TobaccoRowStatus
  /** A check-in day, "YYYY-MM-DD"; only with `quitting` (the plan's quit date) or `former` (a finished plan). */
  quitDate: string | null
  /** The onboarding product ids (`cigarettes`, `vape`, …), never translated text. */
  products: readonly string[]
  smokingAtHome: boolean | null
  /** The check-in day of the last real tobacco answer: only a real answer moves it (ruling 7.4 B). */
  answeredOn: string | null
  /** The onboarding "when did you stop" bucket (`under1`, `1to5`, …) for a former user without a plan. */
  stoppedAgo: string | null
}

export type TobaccoRecord = TobaccoInput & {
  id: string
  updatedAt: string
}

/**
 * The wire record (backend `tobacco`, camelCase; platform-sync's `TobaccoSyncRecord` has the same shape). `products` is
 * a list (stored as JSON text) and `smokingAtHome` a boolean (stored as 0/1). A tombstone has a null status and no
 * content.
 */
export type TobaccoRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  status: TobaccoRowStatus | null
  quitDate: string | null
  products: string[]
  smokingAtHome: boolean | null
  answeredOn: string | null
  stoppedAgo: string | null
}

export const tobaccoSyncTable = 'tobacco'

export type TobaccoRepository = SyncedTable<TobaccoRowSyncRecord> & {
  /** The live row, or null when there is none yet (or after "Delete my health information"). */
  load: () => Promise<TobaccoRecord | null>
  /**
   * Writes the one live row: updates it in place, or creates it with `newId` the first time. Queues it for sync in the
   * same transaction.
   */
  save: (input: TobaccoInput, options: WriteOptions) => Promise<void>
}

type TobaccoRow = {
  id: string
  status: TobaccoRowStatus
  quit_date: string | null
  products: string
  smoking_at_home: 0 | 1 | null
  answered_on: string | null
  stopped_ago: string | null
  updated_at: string
}

// Any stored row, tombstones included (status is null only there).
type StoredTobaccoRow = Omit<TobaccoRow, 'status'> & { status: TobaccoRowStatus | null; deleted: 0 | 1; device_id: string | null }

const selectColumns = 'id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at'
const syncSelectColumns = `${selectColumns}, deleted, device_id`

const parseProducts = (stored: string): string[] => {
  const parsed: unknown = JSON.parse(stored)
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

const toRecord = (row: TobaccoRow): TobaccoRecord => ({
  id: row.id,
  status: row.status,
  quitDate: row.quit_date,
  products: parseProducts(row.products),
  smokingAtHome: row.smoking_at_home === null ? null : row.smoking_at_home === 1,
  answeredOn: row.answered_on,
  stoppedAgo: row.stopped_ago,
  updatedAt: row.updated_at,
})

const smokingAtHomeValue = (value: boolean | null) => (value === null ? null : value ? 1 : 0)

const valuesOf = (input: TobaccoInput) => [
  input.status,
  input.quitDate,
  JSON.stringify(input.products),
  smokingAtHomeValue(input.smokingAtHome),
  input.answeredOn,
  input.stoppedAgo,
]

export const toTobaccoRowSyncRecord = (row: StoredTobaccoRow): TobaccoRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  status: row.status,
  quitDate: row.quit_date,
  products: parseProducts(row.products),
  smokingAtHome: row.smoking_at_home === null ? null : row.smoking_at_home === 1,
  answeredOn: row.answered_on,
  stoppedAgo: row.stopped_ago,
})

const spec: SyncedTableSpec<StoredTobaccoRow, TobaccoRowSyncRecord> = {
  table: tobaccoSyncTable,
  selectColumns: syncSelectColumns,
  toSyncRecord: toTobaccoRowSyncRecord,
  columns: ['status', 'quit_date', 'products', 'smoking_at_home', 'answered_on', 'stopped_ago'],
  values: (record) => [
    record.status,
    record.quitDate,
    JSON.stringify(record.products),
    smokingAtHomeValue(record.smokingAtHome),
    record.answeredOn,
    record.stoppedAgo,
  ],
  naturalKey: 'singleRow',
}

export const createTobaccoRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): TobaccoRepository => ({
  ...createSyncedTable(db, spec),

  load: async () => {
    const row = await db.getFirst<TobaccoRow>(`SELECT ${selectColumns} FROM tobacco WHERE deleted = 0`)
    return row ? toRecord(row) : null
  },

  save: (input, { updatedAt, newId, deviceId }) =>
    db.transaction(async (transaction) => {
      const live = await transaction.getFirst<{ id: string }>('SELECT id FROM tobacco WHERE deleted = 0')
      const device = deviceId === undefined ? null : deviceId
      if (live) {
        const deviceSql = deviceId === undefined ? '' : ', device_id = ?'
        await transaction.run(
          `UPDATE tobacco SET status = ?, quit_date = ?, products = ?, smoking_at_home = ?, answered_on = ?, stopped_ago = ?,
             updated_at = ?${deviceSql} WHERE id = ?`,
          [...valuesOf(input), updatedAt, ...(deviceId === undefined ? [] : [device]), live.id],
        )
        await queueRow(transaction, spec, live.id, 'update', onRecordChanged)
        return
      }
      const id = newId()
      await transaction.run(
        `INSERT INTO tobacco (id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at, device_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, ...valuesOf(input), updatedAt, device],
      )
      await queueRow(transaction, spec, id, 'insert', onRecordChanged)
    }),
})
