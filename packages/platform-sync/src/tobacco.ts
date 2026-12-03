import type { SyncRecord } from './types'

// The tobacco answer and the quit plan in the sync wire format (architecture 6.3; backend `tobacco`, migrations
// 20261128100300, 20261214100000 and 20261215100000). One live row per user (natural key `{}`), `edit` mode, last write
// wins; a health table, so it syncs only under the health-data consent and goes with "Delete my health information".
// The shape must not change without the backend.

export const tobaccoSyncTable = 'tobacco'

/** `quitting` = a quit plan is active; `former` with a quit date = a finished plan (architecture 6.3). */
export const tobaccoStatuses = ['never', 'former', 'current', 'quitting'] as const

export type TobaccoStatus = (typeof tobaccoStatuses)[number]

/** The onboarding "when did you stop" bucket; the same values as core-scoring `QuitAgoAnswer`. */
export const tobaccoStoppedAgoAnswers = ['under1', '1to5', '5to15', 'over15'] as const

export type TobaccoStoppedAgo = (typeof tobaccoStoppedAgoAnswers)[number]

/**
 * The server keeps at most 10 products (`cardinality(products) <= 10`).
 */
export const tobaccoMaxProducts = 10

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/**
 * One `tobacco` row, camelCase (`toWireRecord` turns it into the server's snake_case). A tombstone keeps no content
 * (architecture 5.3.5): `status` is null only there, and every other field is null or empty.
 */
export type TobaccoSyncRecord = SyncMetadataFields & {
  status: TobaccoStatus | null
  /** "YYYY-MM-DD", a check-in day. Set while `quitting`, kept by a finished plan (`former`), else null. */
  quitDate: string | null
  /** Product ids as the app stores them (cigarettes, vape, ...); the baseline comes from them (architecture 6.3). */
  products: string[]
  smokingAtHome: boolean | null
  /**
   * "YYYY-MM-DD", the check-in day of the latest real tobacco answer; the 13-month re-check runs from it. Only "Yes,
   * keep my quit date", the anniversary end that counts as a "Yes", and a change in Me move it (quit-plan 6.2, 6.3).
   * null on a row written before the column existed (the app's one-time copy fills it).
   */
  answeredOn: string | null
  /** The onboarding "when did you stop" bucket, for a `former` answer without a plan; else null. */
  stoppedAgo: TobaccoStoppedAgo | null
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const dayOrNull = (value: unknown): string | null => (typeof value === 'string' && dayPattern.test(value) ? value : null)

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

const emptyTobaccoContent = (): Omit<TobaccoSyncRecord, keyof SyncMetadataFields> => ({
  status: null,
  quitDate: null,
  products: [],
  smokingAtHome: null,
  answeredOn: null,
  stoppedAgo: null,
})

// A field that is missing or null is "no value"; anything else must be valid.
const isAbsent = (value: unknown): boolean => value === undefined || value === null

/**
 * A pulled (or push-returned) `tobacco` row to the wire record. Returns null, so the row is not stored, for a live row
 * with an unknown status or "when did you stop" bucket (a newer app's), a `quitting` row without a valid quit date
 * (it cannot be scored), or a date that is not "YYYY-MM-DD". A tombstone is returned with no content, whatever it
 * carries. A field the server does not send (an older backend) counts as null. Unknown fields are ignored.
 */
export const toTobaccoSyncRecord = (record: SyncRecord): TobaccoSyncRecord | null => {
  if (record.deleted) return { ...metadata(record), ...emptyTobaccoContent() }
  const fields: Record<string, unknown> = record
  if (!isOneOf(tobaccoStatuses, fields.status)) return null
  const stoppedAgo = isOneOf(tobaccoStoppedAgoAnswers, fields.stoppedAgo) ? fields.stoppedAgo : null
  const quitDate = dayOrNull(fields.quitDate)
  const answeredOn = dayOrNull(fields.answeredOn)
  if (stoppedAgo === null && !isAbsent(fields.stoppedAgo)) return null
  if ((quitDate === null && !isAbsent(fields.quitDate)) || (answeredOn === null && !isAbsent(fields.answeredOn))) return null
  if (fields.status === 'quitting' && !quitDate) return null
  const products = Array.isArray(fields.products)
    ? fields.products.filter((product): product is string => typeof product === 'string').slice(0, tobaccoMaxProducts)
    : []
  return {
    ...metadata(record),
    status: fields.status,
    quitDate,
    products,
    smokingAtHome: typeof fields.smokingAtHome === 'boolean' ? fields.smokingAtHome : null,
    answeredOn,
    stoppedAgo,
  }
}
