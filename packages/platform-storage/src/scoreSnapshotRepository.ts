import { isHealthErasedSince } from './healthErase'
import { createSyncedTable, queueRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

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

/** `stored` and `updated` queued a change; `unchanged` and `noScore` wrote and queued nothing. */
export type SaveScoreSnapshotOutcome = 'stored' | 'updated' | 'unchanged' | 'noScore'

export type ScoreSnapshotRepository = SyncedTable<ScoreSnapshotRowSyncRecord> & {
  /**
   * Stores the day's score: inserts the day's live row, or rewrites it, and queues the change in the same transaction.
   * Writes nothing for a null score (`noScore`) or when the row already holds the same score, measured count, version
   * and fractions (`unchanged`): the score is recalculated on every app open and answer, and each one must not queue a
   * push. With `unlessHealthErasedSince`, also nothing after a health erase: the score was calculated from deleted data
   * (`unchanged`, RF-131). The caller doesn't call it with the health consent off (no score is calculated then). Throws for fractions
   * that are not a known pillar with a number from 0 to 1.
   */
  saveScoreSnapshot: (day: string, input: ScoreSnapshotInput, options: WriteOptions) => Promise<SaveScoreSnapshotOutcome>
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

export const createScoreSnapshotRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): ScoreSnapshotRepository => ({
  ...createSyncedTable(db, spec),

  saveScoreSnapshot: async (day, input, { updatedAt, newId, deviceId, unlessHealthErasedSince }) => {
    if (input.score === null) return 'noScore'
    checkFractions(input.pillarFractions)
    const fractions = canonicalFractions(input.pillarFractions)
    let outcome: SaveScoreSnapshotOutcome = 'unchanged'
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) return
      const existing = await transaction.getFirst<LiveScoreSnapshotRow>(
        `SELECT ${selectColumns} FROM score_snapshots WHERE day = ? AND deleted = 0`,
        [day],
      )
      if (
        existing &&
        existing.score === input.score &&
        existing.measured_count === input.measuredCount &&
        existing.config_version === input.configVersion &&
        existing.pillar_fractions === fractions
      ) {
        return
      }
      const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
      if (existing) {
        await transaction.run(
          `UPDATE score_snapshots SET score = ?, measured_count = ?, config_version = ?, pillar_fractions = ?, updated_at = ?${device.sql} WHERE id = ?`,
          [input.score, input.measuredCount, input.configVersion, fractions, updatedAt, ...device.values, existing.id],
        )
        await queueRow(transaction, spec, existing.id, 'update', onRecordChanged)
        outcome = 'updated'
        return
      }
      const id = newId()
      await transaction.run(
        'INSERT INTO score_snapshots (id, day, score, measured_count, config_version, pillar_fractions, updated_at, device_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [id, day, input.score, input.measuredCount, input.configVersion, fractions, updatedAt, deviceId ?? null],
      )
      await queueRow(transaction, spec, id, 'insert', onRecordChanged)
      outcome = 'stored'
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
