import { checkInDayFor, quitPlanEndingFor } from '@tothe100/core-scoring'
import { onlyWaitingFields, queueChangedFields, queueWholeRowsAgain, type ChangedFieldsRecord } from './changedFields'
import { checkLatestHealthAnswer, requireHealthAgreement, saveHealthInformation, type HealthRepositoryOptions } from './healthSave'
import { setupCopyStamp } from './knownRestores'
import { createSyncedTable, queueRow, type AroundServerChange, type SyncedTable, type SyncedTableSpec } from './syncedTable'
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
 * Synced (backend `tobacco`, natural key `{}`: one live row per user, like `profile`). The app joins the table with
 * platform-sync's `toTobaccoSyncRecord` (apps/mobile src/sync/syncAdapters.ts).
 *
 * Pull before copying (Hirao, #167 review): the one-time copy of the onboarding answer never overwrites a server row.
 * - `saveOnboardingCopy` stores the copy on the phone only, not queued, and marks it (`tobaccoCopyPendingKey`).
 * - `settleOnboardingCopy` runs after a complete pull of `tobacco` that held nothing back (RF-111: no `has_more`, no
 *   `held_back`): if a live row came from the server, the copy is dropped (with any outbox entry); if nothing came, the
 *   copy is queued as an insert. Either way the mark goes.
 * - `save` is a real write (a quit date set or moved, Stop, "Yes", the anniversary end, a change in Me): queued at
 *   once, last write wins. A real write on the marked copy waits with it (`tobaccoCopyEditedKey`, RF-220). When the pull
 *   brings the account's answer, a plan running on this phone wins, then a plan running in the account, whole, then the
 *   changed answer.
 * An update sends only what changed (RF-326, `changedFieldsOf`).
 * Migration 12 marks the live row stored before sync the same way, so the first pull decides for it too.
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

/** What goes to the server while a change waits: the sync fields and the changed answers (RF-326). */
export type TobaccoSentRecord = ChangedFieldsRecord<TobaccoRowSyncRecord>

export const tobaccoSyncTable = 'tobacco'

// `save`, `edit` and `saveOnboardingCopy` store health information: without a valid agreement they store nothing and throw
// `healthConsentRequired` (healthSave.ts).
export type TobaccoRepository = Omit<SyncedTable<TobaccoRowSyncRecord>, 'getSyncRecords'> & {
  /** The rows in the wire shape. While a change waits, only what waits (as for `health_number_settings`, RF-251). */
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, TobaccoSentRecord>>
  /** The live row, or null when there is none yet (or after "Delete my health information"). */
  load: () => Promise<TobaccoRecord | null>
  /**
   * Writes the one live row: updates it in place, or creates it with `newId` the first time. Queues what changed for sync in
   * the same transaction. Every field of `input` that differs from the row counts as changed: a change made on a screen uses `edit`.
   */
  save: (input: TobaccoInput, options: WriteOptions) => Promise<void>
  /**
   * A change in Me: `change` gets the live row as it is inside the write's own transaction, so a row pulled from another
   * phone while a screen was open is never replaced by what that screen showed. Null from `change`, or no live row:
   * nothing is written, and the answer is false. Otherwise true, also when nothing differs: the row then stays as it is.
   * `phoneAnswer`: asked after `change`, this phone's own copy of the answer as JSON (`$.tobacco` of the setup answers; only it
   * has the number a day), stored in the same transaction. Null: it stays as it is.
   */
  edit: (
    change: (current: TobaccoRecord) => TobaccoInput | null,
    options: Omit<WriteOptions, 'newId'> & { phoneAnswer?: () => string | null },
  ) => Promise<boolean>
  /**
   * Stops a running plan: the quit date goes, everything else stays (the app's `withoutPlan`). Works without the health
   * agreement too. False, and nothing is written, when the live row has no running plan (any more).
   */
  stopPlan: (options: Omit<WriteOptions, 'newId'>) => Promise<boolean>
  /** Rejects as a refused save would, when the agreement doesn't count now. Writes nothing. */
  requireAgreement: () => Promise<void>
  /**
   * The one-time copy of the onboarding answer: stored only when there is no live row, not queued, and marked as an
   * untouched copy until `settleOnboardingCopy`. Returns false (and stores nothing) when a live row exists, or when
   * the stored onboarding answer's tobacco status is empty (cleared by a health erase, MF-20).
   * `phoneAnswer`: a first answer given after setup, as JSON (`$.tobacco` of the setup answers). It is stored with its copy
   * in the same transaction: both or neither (RF-213).
   */
  saveOnboardingCopy: (input: TobaccoInput, options: WriteOptions & { phoneAnswer?: string }) => Promise<boolean>
  /**
   * After a complete pull of `tobacco` that held nothing back (RF-111; the app checks): `queued` (no server row, the
   * copy goes up as an insert), `merged` (the changed copy took the place of the server's answer and waits as an update),
   * `dropped` (a server row is the answer; the copy and its outbox entry are gone) or `none` (no copy waits).
   */
  settleOnboardingCopy: () => Promise<'queued' | 'merged' | 'dropped' | 'none'>
}

/** `sync_state` key: the id of the onboarding copy that waits for the first complete pull. */
export const tobaccoCopyPendingKey = 'tobacco.copyPending'

/** `sync_state` key: the same id, once the person changed that copy (RF-220). The answer itself is in the row. */
export const tobaccoCopyEditedKey = 'tobacco.copyEdited'

/** `now`: the time by which a quit plan still runs. */
export type TobaccoRepositoryOptions = HealthRepositoryOptions & { now?: () => Date }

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

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * The fields to send for a change (RF-326). The plan goes as a whole, with the products it was made for: next to another phone's
 * emptied products, someone who only vapes would count as smoking (Dr. Fatima, 2 Jan 2027). Products changed alone go
 * without the plan, so they never stop one just made on another phone.
 */
const changedFieldsOf = (before: TobaccoInput, after: TobaccoInput): (keyof TobaccoInput)[] => {
  const isChanged = (field: keyof TobaccoInput) => !sameValue(before[field], after[field])
  const plan = (['status', 'quitDate', 'stoppedAgo'] as const).some(isChanged) ? (['status', 'quitDate', 'stoppedAgo', 'products'] as const) : []
  return [...new Set([...plan, ...(['products', 'answeredOn', 'smokingAtHome'] as const).filter(isChanged)])]
}

/** After a restore of the server (serverRestore.ts). */
export const queueWholeTobaccoAgain = (db: SqlDatabase): Promise<void> => queueWholeRowsAgain(db, spec)

const readMark = async (db: SqlDatabase, key: string): Promise<string | null> =>
  (await db.getFirst<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null

const setMark = (db: SqlDatabase, key: string, id: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, id])

const pendingCopyId = (db: SqlDatabase) => readMark(db, tobaccoCopyPendingKey)

const clearPendingCopy = (db: SqlDatabase) => db.run('DELETE FROM sync_state WHERE key IN (?, ?)', [tobaccoCopyPendingKey, tobaccoCopyEditedKey])

const storePhoneAnswer = (db: SqlDatabase, phoneAnswer: string) =>
  db.run("UPDATE onboarding_state SET answers = json_set(answers, '$.tobacco', json(?)) WHERE json_valid(answers)", [phoneAnswer])

const insertRow = (db: SqlDatabase, id: string, input: TobaccoInput, { updatedAt, deviceId }: Omit<WriteOptions, 'newId'>) =>
  db.run(
    `INSERT INTO tobacco (id, status, quit_date, products, smoking_at_home, answered_on, stopped_ago, updated_at, device_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ...valuesOf(input), updatedAt, deviceId ?? null],
  )

const writeLiveRow = (db: SqlDatabase, id: string, input: TobaccoInput, { updatedAt, deviceId }: Omit<WriteOptions, 'newId'>) => {
  const deviceSql = deviceId === undefined ? '' : ', device_id = ?'
  return db.run(
    `UPDATE tobacco SET status = ?, quit_date = ?, products = ?, smoking_at_home = ?, answered_on = ?, stopped_ago = ?,
       updated_at = ?${deviceSql} WHERE id = ?`,
    [...valuesOf(input), updatedAt, ...(deviceId === undefined ? [] : [deviceId]), id],
  )
}

/**
 * Writes and queues what changed. Nothing changed: the row keeps its time. With this phone's time and no change waiting, a phone
 * clock that is ahead would make the merge refuse later answers from the server.
 */
const writeChange = async (
  transaction: SqlDatabase,
  before: TobaccoRecord,
  after: TobaccoInput,
  options: Omit<WriteOptions, 'newId'>,
  onRecordChanged: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const changed = changedFieldsOf(before, after)
  if (changed.length === 0) return
  await writeLiveRow(transaction, before.id, after, options)
  await queueChangedFields(transaction, spec, before.id, changed, 'update', onRecordChanged)
}

// A real write on the live row; what changed is queued in the same transaction.
const updateLiveRow = async (
  transaction: SqlDatabase,
  current: TobaccoRecord,
  input: TobaccoInput,
  options: Omit<WriteOptions, 'newId'>,
  onRecordChanged: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const { id } = current
  // Not sent before the first complete pull: it could replace a quit plan this phone has not seen (RF-220).
  if ((await pendingCopyId(transaction)) === id) {
    await writeLiveRow(transaction, id, input, options)
    await setMark(transaction, tobaccoCopyEditedKey, id)
    return
  }
  await clearPendingCopy(transaction)
  await writeChange(transaction, current, input, options, onRecordChanged)
}

const loadLiveRow = async (db: SqlDatabase): Promise<TobaccoRecord | null> => {
  const row = await db.getFirst<TobaccoRow>(`SELECT ${selectColumns} FROM tobacco WHERE deleted = 0`)
  return row ? toRecord(row) : null
}

/** A plan ends a year after its quit date, also when no phone has stored that yet. */
const isPlanRunning = ({ status, quitDate }: TobaccoInput, today: string): boolean =>
  status === 'quitting' && quitDate !== null && !quitPlanEndingFor({ quitDate, checkInDay: today, checkInDays: [] }).ended

const loadChangedCopy = async (db: SqlDatabase): Promise<(TobaccoRecord & { deviceId?: string }) | null> => {
  const id = await readMark(db, tobaccoCopyEditedKey)
  const row = id === null ? null : await db.getFirst<TobaccoRow & { device_id: string | null }>(`SELECT ${selectColumns}, device_id FROM tobacco WHERE id = ? AND deleted = 0`, [id])
  return row ? { ...toRecord(row), ...(row.device_id === null ? {} : { deviceId: row.device_id }) } : null
}

/**
 * The account's answer takes the place of this phone's copy. In the same transaction, so no screen shows the wrong one in
 * between, a changed copy is put back over it, unless only the account has a running plan (RF-220; Kataoka, 1 Jan 2027).
 */
const keepChangedCopy =
  ({ onRecordChanged, now = () => new Date() }: TobaccoRepositoryOptions): AroundServerChange<TobaccoRowSyncRecord> =>
  async (transaction, apply) => {
    const copy = await loadChangedCopy(transaction)
    await apply()
    const account = copy && (await loadLiveRow(transaction))
    if (!account || account.id === copy.id) return
    await transaction.run('DELETE FROM sync_state WHERE key = ?', [tobaccoCopyEditedKey])
    const today = checkInDayFor(now())
    if (isPlanRunning(account, today) && !isPlanRunning(copy, today)) return
    await writeChange(transaction, account, copy, copy, onRecordChanged)
  }

const createSyncedTobacco = (db: SqlDatabase, options: TobaccoRepositoryOptions) => {
  const table = createSyncedTable(db, spec, keepChangedCopy(options))
  return {
    ...table,
    getSyncRecords: async (ids: readonly string[]) => onlyWaitingFields(db, tobaccoSyncTable, await table.getSyncRecords(ids)),
    // A full pull doesn't have a copy that was never sent. A changed one stays; an untouched one is made again.
    markDeleted: async (ids: readonly string[]) => {
      const copyId = (await loadChangedCopy(db))?.id
      await table.markDeleted(ids.filter((id) => id !== copyId))
    },
  }
}

export const createTobaccoRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer, now }: TobaccoRepositoryOptions = {},
): TobaccoRepository => ({
  ...createSyncedTobacco(db, { onRecordChanged, now }),

  load: () => loadLiveRow(db),

  save: (input, { updatedAt, newId, deviceId, unlessHealthErasedSince }) =>
    saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, async (transaction) => {
      const live = await loadLiveRow(transaction)
      if (live) {
        await updateLiveRow(transaction, live, input, { updatedAt, deviceId }, onRecordChanged)
        return
      }
      const id = newId()
      await insertRow(transaction, id, input, { updatedAt, deviceId })
      await clearPendingCopy(transaction)
      await queueRow(transaction, spec, id, 'insert', onRecordChanged)
    }),

  edit: (change, options) => {
    let isWritten = false
    return saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince: options.unlessHealthErasedSince }, async (transaction) => {
      const current = await loadLiveRow(transaction)
      if (!current) return
      const next = change(current)
      const phoneAnswer = options.phoneAnswer?.() ?? null
      if (phoneAnswer !== null) await storePhoneAnswer(transaction, phoneAnswer)
      if (!next) return
      await updateLiveRow(transaction, current, next, options, onRecordChanged)
      isWritten = true
    }).then(() => isWritten)
  },

  stopPlan: async (options) => {
    let isStopped = false
    await db.transaction(async (transaction) => {
      const current = await loadLiveRow(transaction)
      if (current?.status !== 'quitting') return
      await updateLiveRow(transaction, current, { ...current, status: 'current', quitDate: null }, options, onRecordChanged)
      isStopped = true
    })
    return isStopped
  },

  requireAgreement: () => requireHealthAgreement(db, checkHealthAgreement),

  saveOnboardingCopy: (input, { updatedAt, newId, deviceId, unlessHealthErasedSince, phoneAnswer }) => {
    let saved = false
    return saveHealthInformation(db, { checkHealthAgreement, unlessHealthErasedSince }, async (transaction) => {
      if (await transaction.getFirst('SELECT 1 AS live FROM tobacco WHERE deleted = 0')) return
      if (phoneAnswer !== undefined) await storePhoneAnswer(transaction, phoneAnswer)
      // MF-20: a copy of an onboarding answer that is no longer stored (a health erase cleared it) is never made. The
      // app may still hold the old answer in memory for a moment after the erase; checked here, in the same
      // transaction, the stored answer decides. Without an onboarding row (tests of this table alone) nothing changes.
      const cleared = await transaction.getFirst(
        "SELECT 1 AS cleared FROM onboarding_state WHERE json_valid(answers) AND json_extract(answers, '$.tobacco.status') IS NULL",
      )
      if (cleared) return
      const id = newId()
      await insertRow(transaction, id, input, { updatedAt, deviceId })
      await setMark(transaction, tobaccoCopyPendingKey, id)
      saved = true
    }).then(() => saved)
  },

  settleOnboardingCopy: () => {
    let outcome: 'queued' | 'merged' | 'dropped' | 'none' = 'none'
    return db
      .transaction(async (transaction) => {
        const copyId = await pendingCopyId(transaction)
        if (copyId === null) return
        const isChanged = (await readMark(transaction, tobaccoCopyEditedKey)) === copyId
        await clearPendingCopy(transaction)
        const live = await transaction.getFirst<{ id: string }>('SELECT id FROM tobacco WHERE deleted = 0')
        if (live?.id === copyId) {
          await queueRow(transaction, spec, copyId, 'insert', onRecordChanged, isChanged ? null : setupCopyStamp)
          outcome = 'queued'
          return
        }
        // A server row took the slot (the pull tombstoned the copy) or the copy is gone: nothing of it may go up.
        await transaction.run('DELETE FROM tobacco WHERE id = ? AND deleted = 1', [copyId])
        await transaction.run("DELETE FROM sync_outbox WHERE table_name = 'tobacco' AND record_id = ?", [copyId])
        // Put over the account's answer by `keepChangedCopy`, and not sent yet.
        const isWaiting = live && (await transaction.getFirst("SELECT 1 AS waiting FROM sync_outbox WHERE table_name = 'tobacco' AND record_id = ? AND parked = 0", [live.id]))
        outcome = isWaiting ? 'merged' : 'dropped'
      })
      .then(() => outcome)
  },
})
