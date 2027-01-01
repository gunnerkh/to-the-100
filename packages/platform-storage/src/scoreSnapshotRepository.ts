import { isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, type HealthRepositoryOptions } from './healthSave'
import { isDeletionOnDay, keepStoredScoreChanges, type ScoreChange } from './scoreChanges'
import { setScoreNumberGone } from './scoreNumberGoneMark'
import { createSyncedTable, queueRow, tombstoneRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { RecordChangeHook, SqlDatabase, WriteOptions } from './types'

// The daily score (RF-23, docs/architecture/rf-23-score-snapshots-plan.md; phone migration 16, server `score_snapshots`).
// One live row per check-in day (natural key `day`, edit mode: two phones that save the same day end with one row).
// Read by the Home trend, What changed and Past weekly reviews; written by the writer in RF-23 PR C.

/** The 11 pillar ids, as core-scoring's `PillarId` and the server's `private.pillar_ids()` (drift test in apps/mobile). */
export const scoreSnapshotPillars = [
  'activity',
  'food',
  'smokeFree',
  'fitness',
  'healthNumbers',
  'sleep',
  'familyFriends',
  'alcohol',
  'body',
  'mood',
  'purpose',
] as const

export type ScoreSnapshotPillar = (typeof scoreSnapshotPillars)[number]

/** Measured pillars only, fraction 0-1. An unmeasured pillar is absent, never 0 (scoring spec 8, "Now counted in your score: {area}."). */
export type PillarFractions = Readonly<Partial<Record<ScoreSnapshotPillar, number>>>

/** What the writer passes: core-scoring's `ScoreResult` reduced to what is stored. */
export type ScoreSnapshotInput = {
  /** Null when fewer than 6 pillars are measured ("Building your score"): nothing is stored (Hirao Q1). */
  score: number | null
  measuredCount: number
  configVersion: string
  pillarFractions: PillarFractions
}

/** A live row. */
export type ScoreSnapshotRecord = {
  id: string
  /** The check-in day (04:00 boundary, `checkInDayFor`), "YYYY-MM-DD" (Hirao Q2). */
  day: string
  score: number
  measuredCount: number
  configVersion: string
  pillarFractions: PillarFractions
  updatedAt: string
}

/** The wire record (backend `score_snapshots`, camelCase; platform-sync's `ScoreSnapshotSyncRecord` has the same shape). */
export type ScoreSnapshotRowSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  /** The natural key: kept on a tombstone. */
  day: string
  /** Null only on a tombstone, which keeps no content (architecture 5.3.5). */
  score: number | null
  measuredCount: number | null
  configVersion: string | null
  /** `{}` on a tombstone. */
  pillarFractions: PillarFractions
}

export type SaveScoreSnapshotOptions = WriteOptions & {
  /** Only rewrites the day's live row, looked up in the same transaction: a row that sync just removed isn't made again (`noRow`). */
  onlyExisting?: boolean
}

/**
 * The health agreement doesn't count (RF-250): nothing was written, and whoever scored has to try again after a "yes". Not an
 * error, because the app works out a score by itself and nobody waits for it.
 */
export type RefusedScoreOutcome = 'refused'

/** `stored` and `updated` queued a change; `unchanged`, `noScore` and `noRow` (`onlyExisting`) wrote and queued nothing. */
export type SaveScoreSnapshotOutcome = 'stored' | 'updated' | 'unchanged' | 'noScore' | 'noRow' | RefusedScoreOutcome

/** `removed` queued a tombstone; `kept` left the row, because this phone may not remove it; `noRow`: there was none. */
export type RemoveScoreSnapshotOutcome = 'removed' | 'kept' | 'noRow' | RefusedScoreOutcome

export type RemoveScoreSnapshotOptions = Omit<WriteOptions, 'newId'> & {
  /** The changes the score was worked out with (`readScoreChanges`, read before its data). Only those still stored count. */
  changes: readonly ScoreChange[]
  /**
   * False when the number can be missing for another reason than the person's data: this phone's first full pull isn't
   * finished, or a type of Health data came back empty. The row then stays.
   */
  canRemove: boolean
}

export type ShownScoreOptions = WriteOptions &
  RemoveScoreSnapshotOptions & {
    /** True while answers the score needs still load. A number is then saved; without one nothing changes, not even the mark. */
    isStillLoading: boolean
  }

/** `unchanged`: the row already had this score, answers still load, or the health data was erased since. */
export type ShownScoreOutcome = Exclude<SaveScoreSnapshotOutcome, 'noScore'> | RemoveScoreSnapshotOutcome

export type ScoreSnapshotRepository = SyncedTable<ScoreSnapshotRowSyncRecord> & {
  /**
   * Stores the day's score: inserts the day's live row, or rewrites it, and queues the change in the same transaction.
   * Writes nothing for a null score (`noScore`) or when the row already holds the same score, measured count, version
   * and fractions (`unchanged`): the score is recalculated on every app open and answer, and each one must not queue a
   * push. With `unlessHealthErasedSince`, also nothing after a health erase: the score was calculated from deleted data
   * (`unchanged`, RF-131). Without a valid health agreement in the same transaction: `refused`. Throws for fractions
   * that are not a known pillar with a number from 0 to 1.
   */
  saveScoreSnapshot: (day: string, input: ScoreSnapshotInput, options: SaveScoreSnapshotOptions) => Promise<SaveScoreSnapshotOutcome>
  /**
   * Today's score as Home shows it: the row and the cold-start mark (scoreNumberGoneMark.ts) in one transaction, so a start
   * never shows a number that is gone. With a number the row is saved (as `saveScoreSnapshot`) and the mark removed. Without
   * one the row is removed (as `removeScoreSnapshot`) and the mark set, also when the row has to stay.
   */
  saveShownScore: (day: string, input: ScoreSnapshotInput, options: ShownScoreOptions) => Promise<ShownScoreOutcome>
  /**
   * Removes the row of a day that no longer has a number: a tombstone, queued in the same transaction. Only when this phone
   * wrote the row last, or a stored deletion covers the day: another phone may have scored it from data that isn't here yet,
   * and nobody would write a past day again. The mark stays as it is. After a health erase: `kept`.
   */
  removeScoreSnapshot: (day: string, options: RemoveScoreSnapshotOptions) => Promise<RemoveScoreSnapshotOutcome>
  /** Live rows with `day` from `fromDay` to `toDay` (inclusive), oldest first. */
  listScoreSnapshots: (fromDay: string, toDay: string) => Promise<ScoreSnapshotRecord[]>
  /** The latest day with a live row, or null: where the 7-day backfill starts (plan section 3). */
  latestSnapshotDay: () => Promise<string | null>
  /**
   * The live row with the latest `day` on or before `onOrBefore`, or null: one indexed read (`score_snapshots_day_live`).
   * Home's stored score on a cold start (RF-119); a row after the day (the clock moved back) is left out.
   */
  latestScoreSnapshot: (onOrBefore: string) => Promise<ScoreSnapshotRecord | null>
  /** The earliest day with a live row, or null: Home's baseline day 1 (Hirao's #423 answer 2; after an erase it starts again). */
  earliestSnapshotDay: () => Promise<string | null>
}

export const scoreSnapshotsSyncTable = 'score_snapshots'

type ScoreSnapshotRow = {
  id: string
  day: string
  score: number | null
  measured_count: number | null
  config_version: string | null
  pillar_fractions: string
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

type LiveScoreSnapshotRow = ScoreSnapshotRow & { score: number; measured_count: number; config_version: string }

const selectColumns = 'id, day, score, measured_count, config_version, pillar_fractions, updated_at, deleted, device_id'

const knownPillars: ReadonlySet<string> = new Set(scoreSnapshotPillars)

const isFraction = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

/** Known pillars with a fraction only, keys sorted: one stored text per content, so "unchanged" is a text compare. */
const canonicalFractions = (fractions: Readonly<Record<string, unknown>>): string =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(fractions)
        .filter(([pillar, value]) => knownPillars.has(pillar) && isFraction(value))
        .sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0)),
    ),
  )

const parseFractions = (text: string): PillarFractions => {
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  return JSON.parse(canonicalFractions(parsed as Record<string, unknown>)) as PillarFractions
}

// Refuses what core-scoring never produces, so a bad row is never stored and pushed (the server's shape check, RF-23
// PR A, would refuse it). Messages carry no values.
const checkFractions = (fractions: PillarFractions) => {
  for (const [pillar, value] of Object.entries(fractions)) {
    if (!knownPillars.has(pillar)) throw new RangeError('score_snapshots: unknown pillar in pillarFractions')
    if (!isFraction(value)) throw new RangeError('score_snapshots: a pillar fraction is not a number from 0 to 1')
  }
}

const toRecord = (row: LiveScoreSnapshotRow): ScoreSnapshotRecord => ({
  id: row.id,
  day: row.day,
  score: row.score,
  measuredCount: row.measured_count,
  configVersion: row.config_version,
  pillarFractions: parseFractions(row.pillar_fractions),
  updatedAt: row.updated_at,
})

export const toScoreSnapshotRowSyncRecord = (row: ScoreSnapshotRow): ScoreSnapshotRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  day: row.day,
  score: row.score,
  measuredCount: row.measured_count,
  configVersion: row.config_version,
  pillarFractions: parseFractions(row.pillar_fractions),
})

const spec: SyncedTableSpec<ScoreSnapshotRow, ScoreSnapshotRowSyncRecord> = {
  table: scoreSnapshotsSyncTable,
  selectColumns,
  toSyncRecord: toScoreSnapshotRowSyncRecord,
  columns: ['day', 'score', 'measured_count', 'config_version', 'pillar_fractions'],
  values: (record) => [record.day, record.score, record.measuredCount, record.configVersion, canonicalFractions(record.pillarFractions)],
  // The server's sync_natural_key `{day}` (20261217100000).
  naturalKey: { column: 'day', value: (record) => record.day },
}

type NumberedInput = ScoreSnapshotInput & { score: number }

const hasNumber = (input: ScoreSnapshotInput): input is NumberedInput => input.score !== null

const liveRowOf = (transaction: SqlDatabase, day: string) =>
  transaction.getFirst<LiveScoreSnapshotRow>(`SELECT ${selectColumns} FROM score_snapshots WHERE day = ? AND deleted = 0`, [day])

const saveRow = async (
  transaction: SqlDatabase,
  day: string,
  input: NumberedInput,
  { updatedAt, newId, deviceId, onlyExisting = false }: SaveScoreSnapshotOptions,
  onRecordChanged: RecordChangeHook | undefined,
): Promise<Exclude<SaveScoreSnapshotOutcome, 'noScore' | RefusedScoreOutcome>> => {
  const fractions = canonicalFractions(input.pillarFractions)
  const existing = await liveRowOf(transaction, day)
  if (
    existing &&
    existing.score === input.score &&
    existing.measured_count === input.measuredCount &&
    existing.config_version === input.configVersion &&
    existing.pillar_fractions === fractions
  ) {
    return 'unchanged'
  }
  const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
  if (existing) {
    await transaction.run(
      `UPDATE score_snapshots SET score = ?, measured_count = ?, config_version = ?, pillar_fractions = ?, updated_at = ?${device.sql} WHERE id = ?`,
      [input.score, input.measuredCount, input.configVersion, fractions, updatedAt, ...device.values, existing.id],
    )
    await queueRow(transaction, spec, existing.id, 'update', onRecordChanged)
    return 'updated'
  }
  if (onlyExisting) return 'noRow'
  const id = newId()
  await transaction.run(
    'INSERT INTO score_snapshots (id, day, score, measured_count, config_version, pillar_fractions, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, day, input.score, input.measuredCount, input.configVersion, fractions, updatedAt, deviceId ?? null],
  )
  await queueRow(transaction, spec, id, 'insert', onRecordChanged)
  return 'stored'
}

const removeRow = async (
  transaction: SqlDatabase,
  day: string,
  { updatedAt, deviceId, changes, canRemove }: RemoveScoreSnapshotOptions,
  onRecordChanged: RecordChangeHook | undefined,
): Promise<RemoveScoreSnapshotOutcome> => {
  const row = await liveRowOf(transaction, day)
  if (!row) return 'noRow'
  if (!canRemove) return 'kept'
  // A row without a device could be anyone's.
  const isOwn = row.device_id !== null && row.device_id === deviceId
  if (!isOwn && !isDeletionOnDay(await keepStoredScoreChanges(transaction, changes), day)) return 'kept'
  await tombstoneRow(transaction, spec, row.id, { updatedAt, deviceId }, onRecordChanged)
  return 'removed'
}

export const createScoreSnapshotRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): ScoreSnapshotRepository => ({
  ...createSyncedTable(db, spec),

  saveScoreSnapshot: async (day, input, options) => {
    if (!hasNumber(input)) return 'noScore'
    checkFractions(input.pillarFractions)
    let outcome: SaveScoreSnapshotOutcome = 'unchanged'
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) return
      if ((await checkHealthAgreement(transaction)) !== null) {
        outcome = 'refused'
        return
      }
      outcome = await saveRow(transaction, day, input, options, onRecordChanged)
    })
    return outcome
  },

  saveShownScore: async (day, input, options) => {
    checkFractions(input.pillarFractions)
    let outcome: ShownScoreOutcome = 'unchanged'
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) return
      if ((await checkHealthAgreement(transaction)) !== null) {
        outcome = 'refused'
        return
      }
      if (hasNumber(input)) outcome = await saveRow(transaction, day, input, options, onRecordChanged)
      else if (!options.isStillLoading) outcome = await removeRow(transaction, day, options, onRecordChanged)
      if (!options.isStillLoading) await setScoreNumberGone(transaction, !hasNumber(input))
    })
    return outcome
  },

  removeScoreSnapshot: async (day, options) => {
    let outcome: RemoveScoreSnapshotOutcome = 'kept'
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, options.unlessHealthErasedSince)) return
      if ((await checkHealthAgreement(transaction)) !== null) {
        outcome = 'refused'
        return
      }
      outcome = await removeRow(transaction, day, options, onRecordChanged)
    })
    return outcome
  },

  listScoreSnapshots: async (fromDay, toDay) =>
    (
      await db.getAll<LiveScoreSnapshotRow>(
        `SELECT ${selectColumns} FROM score_snapshots WHERE deleted = 0 AND day BETWEEN ? AND ? ORDER BY day`,
        [fromDay, toDay],
      )
    ).map(toRecord),

  latestSnapshotDay: async () =>
    (await db.getFirst<{ day: string | null }>('SELECT max(day) AS day FROM score_snapshots WHERE deleted = 0'))?.day ?? null,

  latestScoreSnapshot: async (onOrBefore) => {
    const row = await db.getFirst<LiveScoreSnapshotRow>(
      `SELECT ${selectColumns} FROM score_snapshots WHERE deleted = 0 AND day <= ? ORDER BY day DESC LIMIT 1`,
      [onOrBefore],
    )
    return row ? toRecord(row) : null
  },

  earliestSnapshotDay: async () =>
    (await db.getFirst<{ day: string | null }>('SELECT min(day) AS day FROM score_snapshots WHERE deleted = 0'))?.day ?? null,
})
