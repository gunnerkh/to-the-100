import type { SyncRecord } from '@tothe100/platform-sync'
import type { TableSyncRepository } from './tableSync'

// The sync side of the weekly review (docs/design/weekly-review.md, "Build notes for Sulaman"): the wire records of
// `weekly_answers`, `periodic_answers` and `focus`, and how a pulled record becomes one. The local tables and their
// repositories are platform-storage migration 6 (Sulaman, in parallel). Contract for those repositories:
//
//   createWeeklyAnswersRepository(db): TableSyncRepository<WeeklyAnswersSyncRecord> & { ...screen functions }
//   createPeriodicAnswersRepository(db): TableSyncRepository<PeriodicAnswerSyncRecord> & { ... }
//   createFocusRepository(db): TableSyncRepository<FocusSyncRecord> & { ... }
//
// Each queues its writes with enqueueSyncChange in the same transaction, using the table names below, and passes
// itself to createAppSync({ weekly: { weeklyAnswers, periodicAnswers, focus } }); a table is pulled only once its
// repository is passed. The record types may move to platform-storage with the repositories; their shape must not
// change without the backend (apps/backend migrations 20261128100300, 20261205100000).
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

export const periodicAnswerTypes = ['who5', 'purpose', 'close_people', 'groups', 'waist'] as const

export type PeriodicAnswerType = (typeof periodicAnswerTypes)[number]

/** One row per complete answer (WHO-5 only when all five statements are answered). No cut-off, no label. */
export type PeriodicAnswerSyncRecord = SyncMetadataFields & {
  answerType: PeriodicAnswerType
  /** "YYYY-MM-DD". */
  answeredOn: string
  /** WHO-5 raw total 0-25, purpose 1-4, close people 0/1/3/6, groups 0/1, waist in cm (converted in code). */
  value: number
  /** Item answers in statement order (WHO-5 five of 0-5, purpose two of 1-4); null for single answers. */
  itemAnswers: number[] | null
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

/** One live row per focus week (review day + 1). `action` is the focus library id, never translated text. */
export type FocusSyncRecord = SyncMetadataFields & {
  weekStart: string
  pillar: FocusPillar
  action: string
  progressDays: number
  dismissedPillars: FocusPillar[]
}

export type WeeklySyncRepositories = {
  weeklyAnswers?: TableSyncRepository<WeeklyAnswersSyncRecord>
  periodicAnswers?: TableSyncRepository<PeriodicAnswerSyncRecord>
  focus?: TableSyncRepository<FocusSyncRecord>
}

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

/** Pulled `periodic_answers` row. Unknown answer types (a newer app's) are not stored. */
export const toPeriodicAnswerSyncRecord = (record: SyncRecord): PeriodicAnswerSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const answeredOn = dayOrNull(fields.answeredOn)
  const value = finiteOrNull(fields.value)
  if (!isOneOf(periodicAnswerTypes, fields.answerType) || !answeredOn || value === null) return null
  const items = Array.isArray(fields.itemAnswers) ? fields.itemAnswers.filter((item): item is number => finiteOrNull(item) !== null) : null
  return { ...metadata(record), answerType: fields.answerType, answeredOn, value, itemAnswers: items }
}

/** Pulled `focus` row. An unknown pillar (a newer app's) is not stored; unknown dismissed pillars are dropped. */
export const toFocusSyncRecord = (record: SyncRecord): FocusSyncRecord | null => {
  const fields: Record<string, unknown> = record
  const weekStart = dayOrNull(fields.weekStart)
  const action = stringOrNull(fields.action)
  if (!weekStart || !action || !isOneOf(focusPillars, fields.pillar)) return null
  const dismissed = Array.isArray(fields.dismissedPillars)
    ? fields.dismissedPillars.filter((pillar): pillar is FocusPillar => isOneOf(focusPillars, pillar))
    : []
  return {
    ...metadata(record),
    weekStart,
    pillar: fields.pillar,
    action,
    progressDays: finiteOrNull(fields.progressDays) ?? 0,
    dismissedPillars: dismissed,
  }
}
