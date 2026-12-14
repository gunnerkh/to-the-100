import type { SyncRecord } from './types'

// The daily score in the sync wire format (RF-23, docs/architecture/rf-23-score-snapshots-plan.md; backend
// `score_snapshots`, 20261128100300). `edit` mode, natural key `{day}` (20261217100000): two phones that save the same
// check-in day end with one row, last write wins. A health table: it syncs only under the health-data consent and goes
// with "Delete my health information". The shape must not change without the backend.

export const scoreSnapshotsSyncTable = 'score_snapshots'

/** The 11 pillar ids: the server's `private.pillar_ids()` (RF-23 PR A) and core-scoring's `PillarId`. */
export const scorePillarWireIds = [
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

export type ScorePillarWireId = (typeof scorePillarWireIds)[number]

/** The server's `char_length(config_version) between 1 and 16`. */
export const scoreConfigVersionMaxLength = 16

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/**
 * One day's score, camelCase (`toWireRecord` turns it into the server's snake_case). A tombstone keeps only its day
 * (the natural key; architecture 5.3.5): score, measured count and version null, fractions `{}`.
 */
export type ScoreSnapshotSyncRecord = SyncMetadataFields & {
  /** The check-in day, "YYYY-MM-DD". */
  day: string
  /** 0-100. */
  score: number | null
  /** 0-11. */
  measuredCount: number | null
  configVersion: string | null
  /** Measured pillars only, fraction 0-1; an unmeasured pillar is absent, never 0. */
  pillarFractions: Readonly<Partial<Record<ScorePillarWireId, number>>>
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const dayOrNull = (value: unknown): string | null => {
  if (typeof value !== 'string' || !dayPattern.test(value)) return null
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value ? value : null
}

const integerIn = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null

const knownPillars: ReadonlySet<string> = new Set(scorePillarWireIds)

const isFraction = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

/** The fractions, or null when the shape is not the server's (RF-23 PR A `private.valid_pillar_fractions`). */
const fractionsOrNull = (value: unknown): ScoreSnapshotSyncRecord['pillarFractions'] | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const entries = Object.entries(value)
  if (entries.some(([pillar, fraction]) => !knownPillars.has(pillar) || !isFraction(fraction))) return null
  return Object.fromEntries(entries)
}

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

/**
 * A pulled (or push-returned) `score_snapshots` row to the wire record. Returns null, so the row is not stored, for a
 * row without a real day, or a live row the phone's table would refuse: a score outside 0-100, a measured count outside
 * 0-11, a missing or too long version, or fractions with an unknown pillar (a newer app's) or a value outside 0-1. A
 * tombstone is returned with its day and no content, whatever it carries. Unknown fields are ignored.
 */
export const toScoreSnapshotSyncRecord = (record: SyncRecord): ScoreSnapshotSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const day = dayOrNull(fields.day)
  if (day === null) return null
  if (record.deleted) return { ...metadata(record), day, score: null, measuredCount: null, configVersion: null, pillarFractions: {} }
  const score = integerIn(fields.score, 0, 100)
  const measuredCount = integerIn(fields.measuredCount, 0, 11)
  const { configVersion } = fields
  const pillarFractions = fractionsOrNull(fields.pillarFractions)
  if (score === null || measuredCount === null || pillarFractions === null) return null
  if (typeof configVersion !== 'string' || configVersion.length < 1 || configVersion.length > scoreConfigVersionMaxLength) return null
  return { ...metadata(record), day, score, measuredCount, configVersion, pillarFractions }
}
