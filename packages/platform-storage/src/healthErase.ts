import { lastAppOpenDayKey } from './appOpenMark'
import { deleteCarried } from './carriedColumns'
import { firstScoreMarkKey } from './firstScoreMark'
import { healthEmptyLoadsKey } from './consts/healthEmptyLoadsKey'
import { profileFromHealthDetails, profileFromHealthKey } from './consts/profileFromHealthKeys'
import { scoreChangesKey } from './consts/scoreChangesKey'
import { scoreNumberGoneKey } from './consts/scoreNumberGoneKey'
import { dropOrphanedSavedHere, healthWeightSavedAheadKey, healthWeightSavedHereKey } from './healthWeightKey'
import { otherPhoneSeenKey } from './otherPhoneKey'
import { addScoreChangeOfRow, firstDayOfDeletedReading } from './scoreChanges'
import { scoringAnswersKey } from './scoringAnswersKey'
import { reviewDayCopiedKey, reviewDayUnknownKey, setupAnswersCopiedKey, setupAnswerUnknownKey, setupHealthDecisionKey } from './setupAnswersKeys'
import { StorageError } from './StorageError'
import type { SqlDatabase } from './types'

/**
 * "Delete my health information" on the phone (decision 51, F15 plan 5.1 and 5.2; Dr. Fatima's list of 1 Dec 2026).
 *
 * Every local table has a class. A test reads sqlite_master after all migrations and fails when a table has none, so a
 * new table can't be missed by the erase or the export.
 * - `health`: deleted by the erase (live rows and tombstones), with their outbox entries and pull cursors.
 * - `setting`: kept, except the health answers inside it (profile.wheelchair; onboarding answers, below).
 * - `consent`: kept, with its outbox entries, so a withdrawal still reaches the server (E6).
 * - `syncInternal`: kept, except the health tables' entries, cursors and carried values (`carry.<table>.<day>`).
 */
export type LocalTableClass = 'health' | 'setting' | 'consent' | 'syncInternal'

export const localTableClasses: Readonly<Record<string, LocalTableClass>> = {
  checkins: 'health',
  food_days: 'health',
  weekly_answers: 'health',
  periodic_answers: 'health',
  focus: 'health',
  // The counted focus days (architecture 5.3.6, migration 13): erased with focus, exported live only.
  focus_days: 'health',
  weekly_review_state: 'health',
  // The tobacco answer and the quit plan (architecture 6.3, migration 11). Erased in the same transaction that resets
  // onboarding_state.$.tobacco below.
  tobacco: 'health',
  // Health numbers (architecture 5.3.7): the readings, and the "leave blood sugar out" flag with the remembered units.
  // The flag is health data, not a setting: "Delete my health information" removes it (ruling 6 and 9).
  health_numbers: 'health',
  health_number_settings: 'health',
  // The daily score (RF-23, migration 16): erased with the answers it is calculated from, exported live only.
  score_snapshots: 'health',
  // The latest weight from Apple Health or Health Connect (migration 24), exported only while there is a weight.
  health_daily: 'health',
  // Which finished days had recorded strength, this phone only (migration 29, recordedStrengthDaysRepository.ts).
  recorded_strength_days: 'health',
  // The alcohol answer, the main focus (RF-210, migration 20) and the three alcohol questions (migration 26).
  setup_answers: 'health',
  // The weekly review day (RF-210): kept by the erase, as on the server.
  review_days: 'setting',
  profile: 'setting',
  onboarding_state: 'setting',
  // The consent market only (C3). Kept by the erase (F15 5.1, K2).
  user_settings: 'setting',
  consents: 'consent',
  sync_outbox: 'syncInternal',
  sync_state: 'syncInternal',
}

/**
 * `sync_state` keys that hold something about the person rather than sync bookkeeping, with their class (`sync_state`
 * itself is `syncInternal`, so it is never exported). The erase deletes the `health` marks in its transaction; every
 * wipe deletes all of them with the database. Add a key here when a new mark is stored; the erase test sets every
 * `health` mark and checks it is gone.
 * - `tobacco.copyPending`, `tobacco.copyEdited`: the id of the tobacco copy that waits for the first complete pull, and
 *   that the person changed it (tobaccoRepository.ts); they go with the row.
 * - `firstScore.seenDay`: the "first score seen" check-in day (RF-100, firstScoreMark.ts).
 * - `profile.copyPending`, `profile.copyEdited`: the held profile copy (profileRepository.ts); kept, its wheelchair
 *   answer removed below.
 * - `profile.fromHealth.<detail>`: the person answered Profile's card about this detail from the health app, never the value or
 *   which answer (profileFromHealthMarks.ts).
 * - `home.lastOpenDay`: the last app-open check-in day (RF-53, appOpenMark.ts); kept, it is not health data.
 * - `scoreSnapshots.healthEmptyLoads`: a count that older versions kept; nothing writes it now.
 * - `scoreSnapshots.numberGone`: the score last had no number (scoreNumberGoneMark.ts); it comes from health answers.
 * - `scoreSnapshots.answers`: the answers the score last used and the day each changed (RF-219, scoringAnswers.ts).
 * - `scoreSnapshots.changes`: the deletions and late readings past scores still have to follow, with their days
 *   (scoreChanges.ts).
 * - `healthWeight.savedHere`: the day and number of the weight this phone copied from its health app (healthWeightRepository.ts).
 * - `healthWeight.savedAhead`: the same for the other copied weight that stays next to it (RF-277, RF-286).
 * - `setupAnswers.copied`: the one-time copy of the setup answers is done (RF-210); kept, so it never runs again.
 * - `setupAnswers.healthDecision`: the health agreement answer the setup answers have followed (setupHealthAnswers.ts); kept,
 *   it says nothing about health.
 * - `setupAnswers.unknown.<question>`: the account's answer is one this app doesn't know; goes with the row.
 * - `reviewDays.copied`, `reviewDays.unknown`: the same for the review day; kept, it is a setting.
 * - `otherPhoneSeen`: another phone uses this account (RF-267, otherPhone.ts); kept, it says nothing about health.
 */
export const syncStateMarkClasses: Readonly<Record<string, Extract<LocalTableClass, 'health' | 'setting'>>> = {
  'tobacco.copyPending': 'health',
  'tobacco.copyEdited': 'health',
  [firstScoreMarkKey]: 'health',
  'profile.copyPending': 'setting',
  'profile.copyEdited': 'setting',
  ...Object.fromEntries(profileFromHealthDetails.map((detail) => [profileFromHealthKey(detail), 'health' as const])),
  [lastAppOpenDayKey]: 'setting',
  [healthEmptyLoadsKey]: 'health',
  [scoreNumberGoneKey]: 'health',
  [scoringAnswersKey]: 'health',
  [scoreChangesKey]: 'health',
  [healthWeightSavedHereKey]: 'health',
  [healthWeightSavedAheadKey]: 'health',
  [setupAnswersCopiedKey]: 'setting',
  [setupHealthDecisionKey]: 'setting',
  [reviewDayCopiedKey]: 'setting',
  [reviewDayUnknownKey]: 'setting',
  [otherPhoneSeenKey]: 'setting',
  [setupAnswerUnknownKey('alcohol')]: 'health',
  [setupAnswerUnknownKey('main_focus')]: 'health',
  [setupAnswerUnknownKey('alcohol_days')]: 'health',
  [setupAnswerUnknownKey('alcohol_usual')]: 'health',
  [setupAnswerUnknownKey('alcohol_most')]: 'health',
}

const healthStateMarks = Object.entries(syncStateMarkClasses)
  .filter(([, markClass]) => markClass === 'health')
  .map(([key]) => key)

/**
 * Product event names that show the person stored health data (server: private.event_names.reveals_health, RF-18).
 * The erase drops them from the outbox, so a queued one is never sent after the erase (the server would refuse it with
 * an old epoch anyway, RF-18 review). The app's names and the server's list are compared in a drift test.
 */
export const healthRevealingEventNames: readonly string[] = [
  'first_score_seen',
  'checkin_completed',
  'weekly_review_completed',
  'focus_day_counted',
  'reading_saved',
]

export const localHealthTables: readonly string[] = Object.entries(localTableClasses)
  .filter(([, tableClass]) => tableClass === 'health')
  .map(([table]) => table)

/** `sync_state` keys of the health erase (F15 5.2 and 5.3). The pull-cursor keys are the app's (`cursor.`, `fullPull.`, `skipped.`). */
export const healthEraseStateKeys = {
  /** The server's health epoch this phone has caught up with; sent with every push and pull. */
  epoch: 'healthEpoch',
  /** Set when this phone erased while signed in and the server erase has not succeeded yet: blocks every sync pass. */
  serverErasePending: 'healthErasePending',
  /** The id of the pending erase, sent with every try: the server runs one id only once (RF-129). */
  eraseRequestId: 'healthEraseRequestId',
  /** Set while the pending erase is one carried over a sign-out: it never erases this newer database (RF-132). */
  eraseCarried: 'healthEraseCarried',
  /** ISO time: Apple Health and Health Connect are read only from here on (decision 53). */
  importSince: 'healthImportSince',
  /** The erase committed but VACUUM did not run yet (app killed): run it on the next start. */
  vacuumPending: 'healthVacuumPending',
  /**
   * How many times this phone's health data was erased, here or following another phone (RF-101). Raised in the
   * erase's own transaction. Unlike `epoch` (the server's, stored only once the server confirms), it moves the moment
   * the erase commits, with or without an account.
   */
  eraseCount: 'healthEraseCount',
  /**
   * Set when this database gets its owner (`bindAccount`), until the account's erase state is stored: the health data here
   * is from before the account, so an earlier erase of the account is taken over, not followed (RF-134).
   */
  takeOverPending: 'healthTakeOverPending',
} as const

/**
 * A daily score reads up to 30 days of Apple Health or Health Connect, its own day included. So scores up to this many
 * days after an erase can hold Health data from before it, or from the erase day, which the import floor skips (RF-134).
 */
const scoreDaysAfterErase = 29

/** The phone's local day of an ISO time, `days` later, as "YYYY-MM-DD": the import floor's day rule. */
export const localDayOf = (iso: string, days = 0): string => {
  const time = new Date(iso)
  const day = new Date(time.getFullYear(), time.getMonth(), time.getDate() + days)
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

// Which rows of a health table the erase deletes, when not all of them: a WHERE clause. The typical day lives in `weekly_review_state` under `typicalDay` when no
// profile row exists (weeklyReviewStateRepository.ts); it is profile data, and `kept.profile` promises it stays
// (Dr. Fatima, #280). Everything else in that table (drafts, the review's local flags) is deleted.
const healthTableEraseFilter: Readonly<Record<string, string>> = {
  weekly_review_state: "key <> 'typicalDay'",
}

const cursorKeys = (table: string) => [`cursor.${table}`, `fullPull.${table}`, `skipped.${table}`]

// The answers of onboarding that are health data (Dr. Fatima, 1 Dec 2026): reasons and "stay healthy for", main focus,
// tobacco, alcohol, baseline answers, the first check-in, weight and wheelchair use. The main focus includes screen 8's
// focus idea (`focusAction`, RF-33): left in place, the weekly review wrote the onboarding focus again on the next start
// (MF-20). Only answers from an older version have its area, `focusPillar` (RF-274). Birth year, sex, height, the
// hide-weight flag, rhythm (check-in time, review day, app lock), the reminder settings and the Health connection choice stay.
const clearOnboardingHealthAnswers = `UPDATE onboarding_state SET answers = json_set(answers,
    '$.reasons', json('[]'),
    '$.reasonOther', '',
    '$.mainFocus', NULL,
    '$.focusPillar', NULL,
    '$.focusAction', NULL,
    '$.tobacco', json('{"status":null,"stoppedAgo":null,"products":[],"perDay":null,"wantsQuitPlan":null,"smokeAtHome":null}'),
    '$.alcohol', NULL,
    '$.drinking', json('{"days":null,"usual":null,"most":null}'),
    '$.baseline', json('{"vegDays":null,"closePeople":null,"strengthDays":null,"bloodPressure":null}'),
    '$.checkIn', json('{"mood":null,"drinksToday":null}'),
    '$.profile.weightKg', NULL,
    '$.profile.wheelchair', NULL),
  updated_at = ?
  WHERE json_valid(answers)`

const laterOf = (first: string | null, second: string): string =>
  first !== null && Date.parse(first) > Date.parse(second) ? first : second

export type EraseHealthDataOptions = {
  /** ISO time of the request. Becomes the Health import floor (kept if a later one is already stored). */
  at: string
  /** True when the phone is bound to an account: the server erase must follow before anything syncs again (E2). */
  serverErasePending: boolean
  /** With `serverErasePending`: this request's id. Without one, `pendingRequest` makes it before the first try. */
  requestId?: string
  /**
   * The server's epoch when this erase follows another phone's: saved in the same transaction. Nothing is erased when
   * this phone has that epoch already: a second erase would delete what was added after the first (RF-131).
   */
  followedEpoch?: number
}

/**
 * Deletes the phone's health data in ONE transaction: all or nothing (E3). Then compacts the file so deleted pages
 * don't stay on disk; if the app is killed before that, or it fails (RF-184), `runPendingVacuum` finishes it on the next start.
 */
export const eraseHealthData = async (db: SqlDatabase, options: EraseHealthDataOptions): Promise<void> => {
  let isFollowed = false
  await db.transaction(async (transaction) => {
    if (options.followedEpoch !== undefined) {
      isFollowed = (await readEpoch(transaction)) >= options.followedEpoch
      if (isFollowed) return
      await writeState(transaction, healthEraseStateKeys.epoch, String(options.followedEpoch))
    }
    for (const table of localHealthTables) {
      const filter = healthTableEraseFilter[table]
      await transaction.run(`DELETE FROM "${table}"${filter ? ` WHERE ${filter}` : ''}`)
    }
    const placeholders = localHealthTables.map(() => '?').join(', ')
    await transaction.run(`DELETE FROM sync_outbox WHERE table_name IN (${placeholders})`, [...localHealthTables])
    const eventPlaceholders = healthRevealingEventNames.map(() => '?').join(', ')
    await transaction.run(
      `DELETE FROM sync_outbox WHERE table_name = 'events' AND json_extract(record, '$.name') IN (${eventPlaceholders})`,
      [...healthRevealingEventNames],
    )
    // The health marks (`syncStateMarkClasses`): the untouched tobacco copy's goes with the row, and the "first score
    // seen" mark like a queued health-revealing event (RF-100).
    const keys = [...localHealthTables.flatMap(cursorKeys), ...healthStateMarks]
    await transaction.run(`DELETE FROM sync_state WHERE key IN (${keys.map(() => '?').join(', ')})`, keys)
    // Values a rekey held for the server's copy of a day (sleep times, alcohol grams, meal-log count; carriedColumns.ts).
    // Left behind if the app stopped before the pull, so they must go with the rest (RF-114).
    await deleteCarried(transaction, localHealthTables)
    // Back to unanswered, never "No": Activity asks again before it scores steps.
    await transaction.run('UPDATE profile SET wheelchair = NULL WHERE wheelchair IS NOT NULL')
    // A profile change still waiting to upload may carry the old answer: it goes up without it (RF-89). Without the field,
    // not with null: null would clear an answer given on another phone after the erase (RF-252). Nothing new is queued: the
    // server's erase clears the answer and stamps the row, so the other phones pull it (#249).
    await transaction.run("UPDATE sync_outbox SET record = json_remove(record, '$.wheelchair') WHERE table_name = 'profile' AND json_valid(record)")
    // The same for an edit made on the held onboarding copy (profile.copyEdited, profileRepository.ts): settling it
    // must not bring the answer back.
    await transaction.run("UPDATE sync_state SET value = json_remove(value, '$.wheelchair') WHERE key = 'profile.copyEdited' AND json_valid(value)")
    await transaction.run(clearOnboardingHealthAnswers, [options.at])

    const write = (key: string, value: string) =>
      transaction.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])
    const stored = await transaction.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEraseStateKeys.importSince])
    await write(healthEraseStateKeys.importSince, laterOf(stored?.value ?? null, options.at))
    if (options.serverErasePending) {
      await write(healthEraseStateKeys.serverErasePending, options.at)
      // A new request never keeps the id of an earlier one: the server may have run that one already (RF-129).
      await transaction.run('DELETE FROM sync_state WHERE key = ?', [healthEraseStateKeys.eraseCarried])
      if (options.requestId === undefined) await transaction.run('DELETE FROM sync_state WHERE key = ?', [healthEraseStateKeys.eraseRequestId])
      else await write(healthEraseStateKeys.eraseRequestId, options.requestId)
    }
    await write(healthEraseStateKeys.vacuumPending, options.at)
    await write(healthEraseStateKeys.eraseCount, String((await readHealthEraseCount(transaction)) + 1))
  })
  if (!isFollowed) await compactNowOrAtNextStart(db)
}

/** This phone's health erase count (`healthEraseStateKeys.eraseCount`): 0 before the first erase. */
export const readHealthEraseCount = async (db: SqlDatabase): Promise<number> => {
  const stored = Number((await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEraseStateKeys.eraseCount]))?.value)
  return Number.isInteger(stored) && stored > 0 ? stored : 0
}

/**
 * For a write that must not outlive an erase (RF-101): call it inside the write's own transaction with the count read
 * before the data the write is based on. True when an erase committed since then, so the write must be skipped. The
 * erase and the write are both exclusive transactions, so the erase is either fully before this check or fully after
 * the write (and then deletes it).
 */
export const isHealthErasedSince = async (transaction: SqlDatabase, healthEraseCount: number | undefined): Promise<boolean> =>
  healthEraseCount !== undefined && (await readHealthEraseCount(transaction)) !== healthEraseCount

/** For a guarded write whose caller must know that nothing was written (`isHealthErasedError`). */
export const healthErasedError = () => new StorageError('healthErased', 'The health data was erased since it was read; nothing was written.')

// Rows of a health table and their queued changes, together. Not tombstones: these rows never left the phone.
const removeUnsentRows = async (transaction: SqlDatabase, table: 'focus_days' | 'score_snapshots' | 'health_daily' | 'health_numbers', where: string, params: readonly string[]) => {
  await transaction.run(`DELETE FROM sync_outbox WHERE table_name = '${table}' AND record_id IN (SELECT id FROM ${table} WHERE ${where})`, [...params])
  await transaction.run(`DELETE FROM ${table} WHERE ${where}`, [...params])
}

/**
 * The account's health erase on a database that never belonged to it before (RF-134; Dr. Fatima, 22 Dec 2026), in one
 * transaction: stores the server's epoch and erase time and clears the mark. What the person entered stays, whatever its
 * date. What was worked out from Health data the import floor no longer allows goes: automatic focus days up to the
 * erase day, weights from the health app and recorded strength days up to that day, blood pressure from there measured before the erase (answered too,
 * and the marks of deleted ones), and daily scores up to 29 days after it (a row doesn't say whether it used Health). The erase count goes up,
 * so a score being worked out now is not stored either.
 *
 * Does nothing without the mark, and while an erase of this phone waits: that one is sent first. True when the account
 * has an erase and it was taken over, so the screens must read again.
 */
export const takeOverHealthErase = async (db: SqlDatabase, state: { healthEpoch: number; erasedAt: string | null }): Promise<boolean> => {
  let isTakenOver = false
  await db.transaction(async (transaction) => {
    if ((await readState(transaction, healthEraseStateKeys.takeOverPending)) === null) return
    if ((await readState(transaction, healthEraseStateKeys.serverErasePending)) !== null) return
    await transaction.run('DELETE FROM sync_state WHERE key = ?', [healthEraseStateKeys.takeOverPending])
    await writeState(transaction, healthEraseStateKeys.epoch, String(Math.max(await readEpoch(transaction), state.healthEpoch)))
    if (state.erasedAt === null) return
    isTakenOver = true
    await keepLaterImportSince(transaction, state.erasedAt)
    await removeUnsentRows(transaction, 'focus_days', "source = 'automatic' AND day <= ?", [localDayOf(state.erasedAt)])
    await removeUnsentRows(transaction, 'health_daily', 'day <= ?', [localDayOf(state.erasedAt)])
    await dropOrphanedSavedHere(transaction)
    await transaction.run('DELETE FROM recorded_strength_days WHERE day <= ?', [localDayOf(state.erasedAt)])
    // Both sides are `toISOString` times. Only a reading from the health app, or its tombstone, has `measured_at`.
    const erasedAt = new Date(state.erasedAt).toISOString()
    const answered = await transaction.getAll<{ saved_at: string; date_set_on: string | null }>(
      'SELECT saved_at, date_set_on FROM health_numbers WHERE deleted = 0 AND in_target_range IS NOT NULL AND measured_at < ?',
      [erasedAt],
    )
    for (const { saved_at: savedAt, date_set_on: dateSetOn } of answered)
      await addScoreChangeOfRow(transaction, { kind: 'readingDeleted', ...firstDayOfDeletedReading({ savedAt, dateSetOn }) })
    await removeUnsentRows(transaction, 'health_numbers', 'measured_at < ?', [erasedAt])
    await removeUnsentRows(transaction, 'score_snapshots', 'day <= ?', [localDayOf(state.erasedAt, scoreDaysAfterErase)])
    await writeState(transaction, healthEraseStateKeys.vacuumPending, state.erasedAt)
    await writeState(transaction, healthEraseStateKeys.eraseCount, String((await readHealthEraseCount(transaction)) + 1))
  })
  if (isTakenOver) await compactNowOrAtNextStart(db)
  return isTakenOver
}

// RF-184: the rows are gone by now, so a compacting that fails (a full disk) must not make the erase look failed. The flag
// stays, and the next app start tries again.
const compactNowOrAtNextStart = (db: SqlDatabase): Promise<void> => runPendingVacuum(db).catch(() => undefined)

/** Compacts the database after an erase (outside any transaction). Call on app start too. */
export const runPendingVacuum = async (db: SqlDatabase): Promise<void> => {
  const pending = await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [healthEraseStateKeys.vacuumPending])
  if (!pending) return
  await db.run('PRAGMA wal_checkpoint(TRUNCATE)')
  await db.run('VACUUM')
  await db.run('DELETE FROM sync_state WHERE key = ?', [healthEraseStateKeys.vacuumPending])
}

export type HealthEraseState = {
  healthEpoch: number
  serverErasePending: boolean
  /** ISO time or null. */
  healthImportSince: string | null
}

/** The pending erase as it is sent (RF-129, RF-132). The epoch does not move while it waits, so it is the one of the tap. */
export type PendingHealthErase = {
  requestId: string
  knownEpoch: number
  /** ISO time of the tap by this phone's clock; null when it is not known (carried by an app version before RF-132). */
  requestedAt: string | null
  isCarried: boolean
}

const readState = async (db: SqlDatabase, key: string): Promise<string | null> =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null

const writeState = (db: SqlDatabase, key: string, value: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])

/** The nulls: an entry an app version before RF-129 or RF-132 carried. Without the tap time the server erase always runs. */
export type RestoredHealthErase = { at: string; requestId: string | null; requestedAt: string | null; knownEpoch: number | null }

// The pending flag of an erase whose tap time is not known. Set, so still pending; not a time.
const unknownTapTime = ''

const readEpoch = async (db: SqlDatabase): Promise<number> => {
  const epoch = Number(await readState(db, healthEraseStateKeys.epoch))
  return Number.isInteger(epoch) && epoch > 0 ? epoch : 0
}

export const readHealthEraseState = async (db: SqlDatabase): Promise<HealthEraseState> => ({
  healthEpoch: await readEpoch(db),
  serverErasePending: (await readState(db, healthEraseStateKeys.serverErasePending)) !== null,
  healthImportSince: await readState(db, healthEraseStateKeys.importSince),
})

const keepLaterImportSince = async (db: SqlDatabase, at: string): Promise<void> => {
  await writeState(db, healthEraseStateKeys.importSince, laterOf(await readState(db, healthEraseStateKeys.importSince), at))
}

/**
 * The phone side of platform-sync's `HealthEraseLocal`: the erase, and the health-erase state in `sync_state`.
 * Pass it to `deleteHealthData`, `completePendingHealthErase` and `followHealthErase`. `newId` makes the request ids
 * (UUIDs).
 */
export const createHealthEraseStore = (db: SqlDatabase, newId: () => string) => {
  // The pending erase's id. One from an app version before RF-129 has none yet and gets one here.
  const requestIdOf = async (transaction: SqlDatabase): Promise<string> => {
    const stored = await readState(transaction, healthEraseStateKeys.eraseRequestId)
    if (stored !== null) return stored
    const requestId = newId()
    await writeState(transaction, healthEraseStateKeys.eraseRequestId, requestId)
    return requestId
  }

  return {
    /** Every call is a new request with a new id; only retries of it send the same one. */
    erase: (options: Omit<EraseHealthDataOptions, 'requestId'>) =>
      eraseHealthData(db, options.serverErasePending ? { ...options, requestId: newId() } : options),
    getState: (): Promise<HealthEraseState> => readHealthEraseState(db),
    /** This database got its owner and the account's erase state is not stored yet (RF-134). */
    isTakeOverPending: async (): Promise<boolean> => (await readState(db, healthEraseStateKeys.takeOverPending)) !== null,
    takeOverErase: (state: { healthEpoch: number; erasedAt: string | null }): Promise<boolean> => takeOverHealthErase(db, state),
    /** The pending erase, with its id made if it has none yet; null when nothing is pending. */
    pendingRequest: async (): Promise<PendingHealthErase | null> => {
      let request: PendingHealthErase | null = null
      await db.transaction(async (transaction) => {
        const requestedAt = await readState(transaction, healthEraseStateKeys.serverErasePending)
        if (requestedAt === null) return
        request = {
          requestId: await requestIdOf(transaction),
          knownEpoch: await readEpoch(transaction),
          requestedAt: requestedAt === unknownTapTime ? null : requestedAt,
          isCarried: (await readState(transaction, healthEraseStateKeys.eraseCarried)) !== null,
        }
      })
      return request
    },
    /**
     * Puts an erase from before a sign-out back as pending. Deletes nothing: that database is gone, so whatever this
     * one holds was added after the request, and stays (Dr. Fatima, 22 Dec 2026). An erase already pending here is newer
     * and keeps its own id. `at` is the Health import floor, which can be later than the tap.
     */
    restorePendingErase: async ({ at, requestId, requestedAt, knownEpoch }: RestoredHealthErase): Promise<void> => {
      await db.transaction(async (transaction) => {
        await keepLaterImportSince(transaction, at)
        if ((await readState(transaction, healthEraseStateKeys.serverErasePending)) !== null) return
        await writeState(transaction, healthEraseStateKeys.serverErasePending, requestedAt ?? unknownTapTime)
        await writeState(transaction, healthEraseStateKeys.eraseRequestId, requestId ?? newId())
        await writeState(transaction, healthEraseStateKeys.eraseCarried, '1')
        await writeState(transaction, healthEraseStateKeys.epoch, String(Math.max(await readEpoch(transaction), knownEpoch ?? 0)))
      })
    },
    /**
     * After the server erase, or after learning of another phone's: the epoch (never a lower one) and the import floor.
     * Only the answer to the saved request ends "pending": not the answer to an earlier request, and not another
     * phone's erase, which comes without a `requestId` (RF-129).
     */
    recordServerState: async (state: { healthEpoch: number; healthImportSince: string | null; requestId?: string }): Promise<void> => {
      await db.transaction(async (transaction) => {
        await writeState(transaction, healthEraseStateKeys.epoch, String(Math.max(await readEpoch(transaction), state.healthEpoch)))
        if (state.healthImportSince !== null) await keepLaterImportSince(transaction, state.healthImportSince)
        if (state.requestId === undefined || state.requestId !== (await readState(transaction, healthEraseStateKeys.eraseRequestId))) return
        await transaction.run('DELETE FROM sync_state WHERE key IN (?, ?, ?)', [
          healthEraseStateKeys.serverErasePending,
          healthEraseStateKeys.eraseRequestId,
          healthEraseStateKeys.eraseCarried,
        ])
      })
    },
  }
}

export type HealthEraseStore = ReturnType<typeof createHealthEraseStore>
