import { asSentAgain, checkInSyncTable, createCheckInRepository, isSleepImportSql, sendSleepTimesAgain, sendWaitingCheckInsAgain } from './checkInRepository'
import { consentSyncTable, queueConsentsAgain } from './consents'
import { createFocusDaysRepository, focusDaysSyncTable } from './focusDaysRepository'
import { createFocusRepository, focusSyncTable } from './focusRepository'
import { createFoodDayRepository, foodDaySyncTable } from './foodDayRepository'
import { createHealthNumberSettingsRepository, healthNumberSettingsSyncTable, queueWholeSettingsAgain } from './healthNumberSettingsRepository'
import { createHealthNumbersRepository, healthNumbersSyncTable } from './healthNumbersRepository'
import { createHealthWeightRepository, healthDailySyncTable } from './healthWeightRepository'
import { readKnownRestores, serverRestoresKey } from './knownRestores'
import { markLiveFoodDays, readOtherPhoneSeen } from './otherPhone'
import { createPeriodicAnswersRepository, periodicAnswersSyncTable } from './periodicAnswersRepository'
import { createProfileRepository, profileCopyPendingKey, profileSyncTable, queueWholeProfileAgain } from './profileRepository'
import { createReviewDaysRepository, reviewDaysSyncTable } from './reviewDaysRepository'
import { createScoreSnapshotRepository, scoreSnapshotsSyncTable } from './scoreSnapshotRepository'
import { fromMicroseconds, isPhoneStamp, toMicroseconds } from './serverInstant'
import { createSetupAnswersRepository, setupAnswersSyncTable } from './setupAnswersRepository'
import { enqueueSyncChange, moveToEndOfQueue } from './syncOutboxRepository'
import { createTobaccoRepository, queueWholeTobaccoAgain, tobaccoCopyPendingKey, tobaccoSyncTable } from './tobaccoRepository'
import type { SqlDatabase, SyncPayload } from './types'
import { createUserSettingsRepository, userSettingsSyncTable } from './userSettingsRepository'
import { createWeeklyAnswersRepository, queueWholeWeeksAgain, weeklyAnswersSyncTable } from './weeklyAnswersRepository'

// After the server was restored from a backup (architecture 5.3.12, section 3): it has lost what was stored after the
// backup, and this phone sends its copy of that again. The server compares the original stamps, so the newest version
// wins whichever phone comes first. Nothing here deletes a row.

/** What the server says when it refuses a phone that doesn't know its latest restore. `since`: send again from here on. */
export type ServerRestore = {
  /** Null: the server doesn't know this phone's restore and has none itself, so it was opened without being prepared. */
  current: string | null
  restores: readonly { id: string; since: string }[]
}

type RecordSource = { getSyncRecords: (ids: readonly string[]) => Promise<ReadonlyMap<string, SyncPayload>> }

// Every local table that syncs, except the consents, which have their own rule. Tests fail when a table is missing.
const editTables: Readonly<Record<string, (db: SqlDatabase) => RecordSource>> = {
  [userSettingsSyncTable]: createUserSettingsRepository,
  [profileSyncTable]: createProfileRepository,
  [foodDaySyncTable]: createFoodDayRepository,
  [checkInSyncTable]: createCheckInRepository,
  [healthNumbersSyncTable]: createHealthNumbersRepository,
  [healthNumberSettingsSyncTable]: createHealthNumberSettingsRepository,
  [weeklyAnswersSyncTable]: createWeeklyAnswersRepository,
  [periodicAnswersSyncTable]: createPeriodicAnswersRepository,
  [tobaccoSyncTable]: createTobaccoRepository,
  [focusSyncTable]: createFocusRepository,
  [focusDaysSyncTable]: createFocusDaysRepository,
  [scoreSnapshotsSyncTable]: createScoreSnapshotRepository,
  [healthDailySyncTable]: createHealthWeightRepository,
  [setupAnswersSyncTable]: createSetupAnswersRepository,
  [reviewDaysSyncTable]: createReviewDaysRepository,
}

export const resentTables: readonly string[] = [consentSyncTable, ...Object.keys(editTables)]

// Copies of the onboarding answers that wait for the first complete pull, which settles them (architecture 6.3).
const heldCopyKeys = [tobaccoCopyPendingKey, profileCopyPendingKey]

const cursorPrefix = 'cursor.'
const firstId = '00000000-0000-0000-0000-000000000000'
/** For a row without a server stamp: after everything in the backup, before every version with a stamp of its own. */
const gapMicroseconds = 1000
const maxIdsPerRead = 500

// "The person deleted this day's weight" goes without a stamp, so it always counts. The server never takes the mark away (its
// trigger `keep_weight_deleted`), but with a stamp it could lose to an offline change of another phone that came first.
const isDeletedWeight = (table: string, record: SyncPayload): boolean => table === healthDailySyncTable && record.weightDeleted === true

// The same for "the person deleted this blood pressure here", the time a tombstone keeps (trigger `keep_health_number_tombstone`).
const isDeletedReading = (table: string, record: SyncPayload): boolean =>
  table === healthNumbersSyncTable && record.deleted && typeof record.measuredAt === 'string'

const isFinal = (table: string, record: SyncPayload): boolean => isDeletedWeight(table, record) || isDeletedReading(table, record)

type ResentRow = { table: string; id: string; isDeleted: boolean; originalStamp: string }

const rowsToSendAgain = async (db: SqlDatabase, table: string, since: number): Promise<ResentRow[]> => {
  // Sleep times waiting alone (RF-227) are no change of the row: it goes whole, and the server's answer queues them again.
  const rows = await db.getAll<{ id: string; updated_at: string; deleted: 0 | 1 }>(
    `SELECT id, updated_at, deleted FROM "${table}"
     WHERE id NOT IN (SELECT record_id FROM sync_outbox WHERE table_name = ? AND NOT ${isSleepImportSql})
       AND id NOT IN (SELECT value FROM sync_state WHERE key IN (${heldCopyKeys.map(() => '?').join(', ')}))
     ORDER BY updated_at, id`,
    [table, ...heldCopyKeys],
  )
  return rows.flatMap(({ id, updated_at: updatedAt, deleted }) => {
    const row = { table, id, isDeleted: deleted === 1 }
    // The app stopped before it stored the server's copy, so the server's stamp isn't known.
    if (isPhoneStamp(updatedAt)) return [{ ...row, originalStamp: fromMicroseconds(since + gapMicroseconds) }]
    return (toMicroseconds(updatedAt) ?? 0) > since ? [{ ...row, originalStamp: updatedAt }] : []
  })
}

const readRecords = async (db: SqlDatabase, table: string, ids: readonly string[]): Promise<Map<string, SyncPayload>> => {
  const source = editTables[table]?.(db)
  const records = new Map<string, SyncPayload>()
  for (let start = 0; source && start < ids.length; start += maxIdsPerRead) {
    for (const [id, record] of await source.getSyncRecords(ids.slice(start, start + maxIdsPerRead))) records.set(id, record)
  }
  return records
}

const queueRows = async (db: SqlDatabase, rows: readonly ResentRow[]) => {
  for (const table of new Set(rows.map((row) => row.table))) {
    const ofTable = rows.filter((row) => row.table === table)
    const records = await readRecords(db, table, ofTable.map(({ id }) => id))
    for (const { id, originalStamp } of ofTable) {
      const record = records.get(id)
      if (!record) continue
      const resent = table === checkInSyncTable ? asSentAgain(record) : record
      await enqueueSyncChange(db, table, resent, 'insert', isFinal(table, record) ? null : originalStamp)
    }
  }
}

const queueEverythingSince = async (db: SqlDatabase, since: number) => {
  // Before the updates become inserts: only those need the rest of their row (RF-251, RF-252, RF-321, RF-326).
  await queueWholeSettingsAgain(db)
  await queueWholeProfileAgain(db)
  await queueWholeWeeksAgain(db)
  await queueWholeTobaccoAgain(db)
  await sendWaitingCheckInsAgain(db, { since, unknownStamp: fromMicroseconds(since + gapMicroseconds) })
  // An update of a row the server lost would be dropped, and the row deleted here. An insert of one it has is an update.
  // Sleep times alone can't make a row, so they stay an update.
  await db.run(`UPDATE sync_outbox SET operation = 'insert' WHERE operation = 'update' AND NOT ${isSleepImportSql}`)
  const waiting = await db.getAll<{ table_name: string; record_id: string }>(
    'SELECT table_name, record_id FROM sync_outbox WHERE table_name <> ? ORDER BY sequence',
    [consentSyncTable],
  )
  const rows: ResentRow[] = []
  for (const table of Object.keys(editTables)) rows.push(...(await rowsToSendAgain(db, table, since)))
  await sendSleepTimesAgain(db, rows.filter(({ table }) => table === checkInSyncTable).map(({ id }) => id))
  // Deletes first, also before what waits: a new row for a deleted day would land on the server's old one, and the delete
  // would then take both.
  await queueRows(db, rows.filter(({ isDeleted }) => isDeleted))
  for (const { table_name: table, record_id: id } of waiting) await moveToEndOfQueue(db, { table, id })
  await queueRows(db, rows.filter(({ isDeleted }) => !isDeleted))
  await queueConsentsAgain(db)
}

// A position: "<time>,<id>". One this can't read starts over, which only costs a longer download.
const moveCursorsBack = async (db: SqlDatabase, since: number) => {
  const cursors = await db.getAll<{ key: string; value: string }>('SELECT key, value FROM sync_state WHERE substr(key, 1, ?) = ?', [
    cursorPrefix.length,
    cursorPrefix,
  ])
  for (const { key, value } of cursors) {
    const position = toMicroseconds(value.split(',')[0] ?? '')
    if (position === null) await db.run('DELETE FROM sync_state WHERE key = ?', [key])
    else if (position > since) await db.run('UPDATE sync_state SET value = ? WHERE key = ?', [`${fromMicroseconds(since)},${firstId}`, key])
  }
}

/**
 * Follows a restore of the server, in one transaction: queues what the server may have lost, moves the download positions
 * back and saves the restore ids. True when the pass can start again, also when another pass followed it already. False,
 * with nothing changed, when the answer doesn't say what was lost: then refusing is what protects this phone's rows.
 */
export const followServerRestore = async (db: SqlDatabase, { current, restores }: ServerRestore): Promise<boolean> => {
  let isFollowed = false
  await db.transaction(async (transaction) => {
    const known = await readKnownRestores(transaction)
    isFollowed = current !== null && current === known.at(-1)
    if (current === null || isFollowed) return
    const missed = restores.filter(({ id }) => !known.includes(id))
    // The server is back at a restore from before this phone's latest one: it wasn't prepared either.
    if (!missed.some(({ id }) => id === current)) return
    const times = missed.map(({ since }) => toMicroseconds(since)).filter((time) => time !== null)
    if (times.length < missed.length) return
    const since = Math.min(...times)

    await queueEverythingSince(transaction, since)
    await moveCursorsBack(transaction, since)
    // The backup can be from before another phone logged one of these days, and then the server's "no" means nothing (RF-267).
    if (await readOtherPhoneSeen(transaction)) await markLiveFoodDays(transaction)
    const ids = [...known, ...missed.map(({ id }) => id).filter((id) => id !== current), current]
    await transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
      serverRestoresKey,
      JSON.stringify(ids),
    ])
    isFollowed = true
  })
  return isFollowed
}
