import { focusWeekMaxDays } from '@tothe100/core-scoring'
import type {
  FocusSyncRecord as StoredFocusSyncRecord,
  PeriodicAnswerSyncRecord as StoredPeriodicAnswerSyncRecord,
  WeeklyAnswersRepository,
  WeeklyAnswersSyncRecord as StoredWeeklyAnswersSyncRecord,
} from '@tothe100/platform-storage'
import type { SyncRecord } from '@tothe100/platform-sync'
import type { TableSyncRepository } from './tableSync'

// The sync side of the weekly review (docs/design/weekly-review.md, "Build notes for Sulaman"; architecture 5.3.4):
// the wire records of `weekly_answers`, `periodic_answers` and `focus`, and how a pulled record becomes one. The
// platform-storage repositories (migration 6) queue every save and delete in sync_outbox in the same transaction
// and implement TableSyncRepository; createAppSync creates them and pulls the three tables. `weekly_review_state`
// stays on the phone (Build notes, gap 2). The record shapes must not change without the backend (apps/backend
// migrations 20261128100300, 20261205100000, 20261206100000, 20270131100000).
//
// Natural keys for putSyncRecords (the server's sync_rekey): weekly_answers and focus one live row per
// `weekStart`; periodic_answers has none (a new answer is a new row).

export const weeklyAnswersSyncTable = 'weekly_answers'
export const periodicAnswersSyncTable = 'periodic_answers'
export const focusSyncTable = 'focus'

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/** One live row per review week. Every answer is `null` until the user gives it: null is never "no" or 0. */
export type WeeklyAnswersSyncRecord = SyncMetadataFields & {
  /** "YYYY-MM-DD", the review day minus 6. */
  weekStart: string
  /** 0-7. */
  socialDays: number | null
  /** 0, 0.5 or 1 (in person, half and half, by phone or video); null also when socialDays is 0. */
  callShare: number | null
  /** 0-7. */
  strengthDays: number | null
  /** 0-24 in half hours. */
  sittingHours: number | null
  tvHours: number | null
  /** 0-1000. Not a score input. */
  cigarettes: number | null
  /** When "Save my week" was tapped (ISO 8601), so other phones know the review is done (weekly review H5). */
  completedAt: string | null
}

export const periodicAnswerTypes = ['who5', 'purpose', 'close_people', 'groups', 'waist', 'weight'] as const

export type PeriodicAnswerType = (typeof periodicAnswerTypes)[number]

/**
 * One row per complete answer (WHO-5 only when all five statements are answered). No cut-off, no label. A tombstone
 * keeps no content (architecture 5.3.5): `answerType`, `answeredOn` and `value` are null only there.
 */
export type PeriodicAnswerSyncRecord = SyncMetadataFields & {
  answerType: PeriodicAnswerType | null
  /** "YYYY-MM-DD". */
  answeredOn: string | null
  /** WHO-5 raw total 0-25, purpose 1-4, close people 0/1/3/6, groups 0/1, waist in cm, weight in kg 20-400 (H4; converted in code). */
  value: number | null
  /** Item answers in statement order (WHO-5 five of 0-5, purpose two of 1-4); null for single answers. */
  itemAnswers: number[] | null
  /** A weight whose date was certainly wrong (RF-286). Left out when not: that never takes a yes back. */
  dateWasWrong?: true
}

export const focusPillars = [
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

export type FocusPillar = (typeof focusPillars)[number]

/**
 * One live row per focus week (review day + 1). `action` is the focus library id, never translated text. `pillar` and
 * `action` are null only on a tombstone (architecture 5.3.5).
 */
export type FocusSyncRecord = SyncMetadataFields & {
  weekStart: string
  pillar: FocusPillar | null
  action: string | null
  progressDays: number
  dismissedPillars: FocusPillar[]
  /** The first day that counts after a change of focus, "YYYY-MM-DD"; null: the whole week counts. */
  countsFrom: string | null
}

/** The repositories sync writes through. The stored shapes are wider (any pillar text); pulls are checked here. */
export type WeeklySyncRepositories = {
  weeklyAnswers: Omit<TableSyncRepository<StoredWeeklyAnswersSyncRecord>, 'getSyncRecords'> & Pick<WeeklyAnswersRepository, 'getSyncRecords'>
  periodicAnswers: TableSyncRepository<StoredPeriodicAnswerSyncRecord>
  focus: TableSyncRepository<StoredFocusSyncRecord>
}

/** Typed weight bounds, as the backend and local checks (architecture 5.3.4 decision 4). */
const weightKg = { min: 20, max: 400 }

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const dayOrNull = (value: unknown): string | null => (typeof value === 'string' && dayPattern.test(value) ? value : null)
const finiteOrNull = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const stringOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null)

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

/** Pulled `weekly_answers` row. A row without a valid week is not stored; unknown fields are ignored. */
export const toWeeklyAnswersSyncRecord = (record: SyncRecord): WeeklyAnswersSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const weekStart = dayOrNull(fields.weekStart)
  if (!weekStart) return null
  return {
    ...metadata(record),
    weekStart,
    socialDays: finiteOrNull(fields.socialDays),
    callShare: finiteOrNull(fields.callShare),
    strengthDays: finiteOrNull(fields.strengthDays),
    sittingHours: finiteOrNull(fields.sittingHours),
    tvHours: finiteOrNull(fields.tvHours),
    cigarettes: finiteOrNull(fields.cigarettes),
    completedAt: stringOrNull(fields.completedAt),
  }
}

/**
 * Pulled `periodic_answers` row. Unknown answer types (a newer app's) and values the local table refuses are not
 * stored. A tombstone keeps no content (architecture 5.3.5): it is stored with null type, date, value and items,
 * whatever it carries (never with made-up values).
 */
export const toPeriodicAnswerSyncRecord = (record: SyncRecord): PeriodicAnswerSyncRecord | null => {
  const fields: Record<string, unknown> = record
  if (record.deleted) return { ...metadata(record), answerType: null, answeredOn: null, value: null, itemAnswers: null }
  const answeredOn = dayOrNull(fields.answeredOn)
  const value = finiteOrNull(fields.value)
  if (!isOneOf(periodicAnswerTypes, fields.answerType) || !answeredOn || value === null) return null
  if (fields.answerType === 'weight' && (value < weightKg.min || value > weightKg.max)) return null
  const items = Array.isArray(fields.itemAnswers) ? fields.itemAnswers.filter((item): item is number => finiteOrNull(item) !== null) : null
  const isDateWrong = fields.answerType === 'weight' && fields.dateWasWrong === true
  return { ...metadata(record), answerType: fields.answerType, answeredOn, value, itemAnswers: items, ...(isDateWrong ? { dateWasWrong: true } : {}) }
}

/**
 * Pulled `focus` row. An unknown pillar (a newer app's) is not stored; unknown dismissed pillars are dropped. A
 * tombstone keeps only its week (architecture 5.3.5): no pillar, action, progress or dismissed pillars.
 */
export const toFocusSyncRecord = (record: SyncRecord): FocusSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const weekStart = dayOrNull(fields.weekStart)
  if (!weekStart) return null
  if (record.deleted) return { ...metadata(record), weekStart, pillar: null, action: null, progressDays: 0, dismissedPillars: [], countsFrom: null }
  const action = stringOrNull(fields.action)
  if (!action || !isOneOf(focusPillars, fields.pillar)) return null
  const dismissed = Array.isArray(fields.dismissedPillars)
    ? fields.dismissedPillars.filter((pillar): pillar is FocusPillar => isOneOf(focusPillars, pillar))
    : []
  return {
    ...metadata(record),
    weekStart,
    pillar: fields.pillar,
    action,
    progressDays: Math.min(focusWeekMaxDays, Math.max(0, Math.round(finiteOrNull(fields.progressDays) ?? 0))),
    dismissedPillars: dismissed,
    // The first day that counts after a change of focus (architecture 5.3.6); a server without the column sends nothing.
    countsFrom: dayOrNull(fields.countsFrom),
  }
}
