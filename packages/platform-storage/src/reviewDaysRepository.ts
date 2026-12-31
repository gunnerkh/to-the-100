import { checkInDayFor } from '@tothe100/core-scoring'
import { setupCopyStamp } from './knownRestores'
import { reviewDayCopiedKey, reviewDayUnknownKey } from './setupAnswersKeys'
import { setupDayIn } from './setupDay'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'

export type StoredReviewDayChoice = 'sat' | 'sun' | 'mon'

/** From `fromDay` (a check-in day, "YYYY-MM-DD") on, the weekly review is on `day`. */
export type StoredReviewDay = { fromDay: string; day: StoredReviewDayChoice }

/** The wire record of the weekly review day (RF-210; backend `review_days`). */
export type ReviewDayRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  fromDay: string
  day: StoredReviewDayChoice | null
}

type ReviewDayRow = { id: string; from_day: string; day: StoredReviewDayChoice | null; updated_at: string; deleted: 0 | 1; device_id: string | null }

/**
 * The weekly review day, one live row per change with the day it counts from (RF-210,
 * docs/architecture/rf210-answers-sync.md section 3; migration 20). A setting: "Delete my health information" keeps it.
 *
 * The first row is the day from setup, dated the day setup finished; days before it use it too. It is written by the
 * one-time copy, or with the first change when that comes sooner. With no row the day in `onboarding_state` counts.
 */
export type ReviewDaysRepository = SyncedTable<ReviewDayRowSyncRecord> & {
  /** The live rows, oldest first. Rows too far ahead are the reader's to leave out. */
  load: () => Promise<StoredReviewDay[]>
  /** In one transaction: saves the entry and deletes every row that starts later. Throws when nothing was saved. */
  change: (entry: StoredReviewDay, options: WriteOptions) => Promise<void>
  /**
   * The one-time copy of the setup day, after a complete pull of `review_days` that held nothing back, with a valid
   * health agreement (the app checks both). An account that has a review day keeps its own. `copied`: a row was queued.
   */
  settleReviewDay: (options: WriteOptions) => Promise<'none' | 'copied'>
  /** Setup is finished and its day still waits for the copy. */
  isCopyWaiting: () => Promise<boolean>
  /** The account has a day this app doesn't know (a newer app's): the copy never puts this phone's day over it. */
  markUnknownDay: () => Promise<void>
  hasUnknownDay: () => Promise<boolean>
  /**
   * Removes rows the server refused for good, for example dated by a phone with a wrong clock: the phone must not show a
   * day the account never gets. A row changed again since then stays. Returns whether one was removed.
   */
  removeRefused: (ids: readonly string[]) => Promise<boolean>
}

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

const hasMark = async (db: SqlDatabase, key: string): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM sync_state WHERE key = ?', [key])) !== null

const setMark = (db: SqlDatabase, key: string) =>
  db.run("INSERT INTO sync_state (key, value) VALUES (?, '1') ON CONFLICT (key) DO UPDATE SET value = excluded.value", [key])

const hasLiveRow = async (db: SqlDatabase): Promise<boolean> =>
  (await db.getFirst('SELECT 1 AS found FROM review_days WHERE deleted = 0')) !== null

const reviewDayChoices: readonly string[] = ['sat', 'sun', 'mon'] satisfies readonly StoredReviewDayChoice[]

const isReviewDayChoice = (value: string | null | undefined): value is StoredReviewDayChoice => value != null && reviewDayChoices.includes(value)

const readSetupReviewDay = async (db: SqlDatabase): Promise<{ day: StoredReviewDayChoice; completedAt: string | null }> => {
  const row = await db.getFirst<{ day: string | null; completed_at: string | null }>(
    "SELECT json_extract(answers, '$.rhythm.reviewDay') AS day, completed_at FROM onboarding_state WHERE id = 1 AND json_valid(answers)",
  )
  return { day: isReviewDayChoice(row?.day) ? row.day : 'sun', completedAt: row?.completed_at ?? null }
}

// Never after today: a setup time from a wrong clock would be refused by the server.
const setupFromDay = async (transaction: SqlDatabase, completedAt: string | null, updatedAt: string): Promise<string> => {
  const today = checkInDayFor(new Date(updatedAt))
  const setupDay = completedAt === null ? null : await setupDayIn(transaction, completedAt)
  return setupDay !== null && setupDay < today ? setupDay : today
}

const dayBefore = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

const insertEntry = async (transaction: SqlDatabase, { fromDay, day }: StoredReviewDay, { updatedAt, newId, deviceId }: WriteOptions, originalStamp: string | null = null) => {
  const id = newId()
  await transaction.run('INSERT INTO review_days (id, from_day, day, updated_at, device_id) VALUES (?, ?, ?, ?, ?)', [id, fromDay, day, updatedAt, deviceId ?? null])
  await queueRow(transaction, spec, id, 'insert', undefined, originalStamp)
}

const saveEntry = async (transaction: SqlDatabase, entry: StoredReviewDay, options: WriteOptions) => {
  const live = await transaction.getFirst<Pick<ReviewDayRow, 'id' | 'day'>>('SELECT id, day FROM review_days WHERE from_day = ? AND deleted = 0', [entry.fromDay])
  if (!live) return insertEntry(transaction, entry, options)
  if (live.day === entry.day) return
  const device = options.deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [options.deviceId] }
  await transaction.run(`UPDATE review_days SET day = ?, updated_at = ?${device.sql} WHERE id = ?`, [entry.day, options.updatedAt, ...device.values, live.id])
  await queueRow(transaction, spec, live.id, 'update')
}

/** `ReviewDaysRepository.change`, in the caller's transaction. */
export const changeReviewDayIn = async (transaction: SqlDatabase, entry: StoredReviewDay, options: WriteOptions) => {
  const rows = await transaction.getAll<{ id: string; from_day: string; day: StoredReviewDayChoice }>('SELECT id, from_day, day FROM review_days WHERE deleted = 0 ORDER BY from_day')
  for (const { id, from_day: fromDay } of rows) if (fromDay > entry.fromDay) await tombstoneRow(transaction, spec, id, options)
  const first = rows[0]
  if (!first || first.from_day >= entry.fromDay) {
    // The weeks before the change keep the day they had: the first row's, unless a wrong clock dated it, or setup's.
    const setup = await readSetupReviewDay(transaction)
    const day = first && first.from_day <= checkInDayFor(new Date(options.updatedAt)) ? first.day : setup.day
    const setupDay = await setupFromDay(transaction, setup.completedAt, options.updatedAt)
    await insertEntry(transaction, { fromDay: setupDay < entry.fromDay ? setupDay : dayBefore(entry.fromDay), day }, options)
  }
  await saveEntry(transaction, entry, options)
}

/**
 * 1 while the only copy of a setup review day other than Sunday is on this phone. A sign-out deletes it, so its check
 * counts it (Dr. Fatima, RF-210 ruling 4.2). Sunday is what everyone starts with, so nothing is lost with it.
 */
export const countHeldReviewDay = async (db: SqlDatabase): Promise<number> => {
  const { day } = await readSetupReviewDay(db)
  return day === 'sun' || (await hasLiveRow(db)) || (await hasMark(db, reviewDayUnknownKey)) ? 0 : 1
}

/** Changes of the review day still waiting to be sent. With the health agreement off they never are. */
export const countWaitingReviewDays = async (db: SqlDatabase): Promise<number> =>
  (await db.getFirst<{ n: number }>("SELECT count(*) AS n FROM sync_outbox WHERE table_name = 'review_days' AND parked = 0"))?.n ?? 0

export const createReviewDaysRepository = (db: SqlDatabase): ReviewDaysRepository => ({
  ...createSyncedTable(db, spec),

  load: async () =>
    (await db.getAll<{ from_day: string; day: StoredReviewDayChoice }>('SELECT from_day, day FROM review_days WHERE deleted = 0 ORDER BY from_day')).map(
      ({ from_day: fromDay, day }) => ({ fromDay, day }),
    ),

  change: (entry, options) => db.transaction((transaction) => changeReviewDayIn(transaction, entry, options)),

  settleReviewDay: async (options) => {
    let outcome: 'none' | 'copied' = 'none'
    await db.transaction(async (transaction) => {
      if (await hasMark(transaction, reviewDayCopiedKey)) return
      const { day, completedAt } = await readSetupReviewDay(transaction)
      if (completedAt === null) return
      if (!(await hasLiveRow(transaction)) && !(await hasMark(transaction, reviewDayUnknownKey))) {
        await insertEntry(transaction, { fromDay: await setupFromDay(transaction, completedAt, options.updatedAt), day }, options, setupCopyStamp)
        outcome = 'copied'
      }
      await setMark(transaction, reviewDayCopiedKey)
    })
    return outcome
  },

  isCopyWaiting: async () => (await readSetupReviewDay(db)).completedAt !== null && !(await hasMark(db, reviewDayCopiedKey)),

  markUnknownDay: () => setMark(db, reviewDayUnknownKey),

  hasUnknownDay: () => hasMark(db, reviewDayUnknownKey),

  removeRefused: async (ids) => {
    let isRemoved = false
    await db.transaction(async (transaction) => {
      for (const id of ids) {
        const parked = await transaction.getFirst("SELECT 1 AS found FROM sync_outbox WHERE table_name = 'review_days' AND record_id = ? AND parked = 1", [id])
        if (!parked) continue
        await transaction.run("DELETE FROM sync_outbox WHERE table_name = 'review_days' AND record_id = ?", [id])
        await transaction.run('DELETE FROM review_days WHERE id = ?', [id])
        isRemoved = true
      }
    })
    return isRemoved
  },
})
