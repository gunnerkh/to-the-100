import type { SyncRecord } from './types'

// The profile in the sync wire format (RF-21, RF-89; backend `profile`, migrations 20261128100100 and 20261226100000).
// One live row per user (natural key `{}`), `edit` mode, last write wins. It syncs only under the health-data consent,
// but it is not a health table: "Delete my health information" keeps the row and sets `wheelchair` to null
// (unanswered, never "No"). The server keeps an old phone from bringing the answer back (`keep_erased_wheelchair`,
// pgTAP 29). The shape must not change without the backend.

export const profileSyncTable = 'profile'

export const profileSexes = ['female', 'male', 'unspecified'] as const

export type ProfileSex = (typeof profileSexes)[number]

export const profileLanguages = ['en', 'az', 'ja'] as const

export type ProfileLanguage = (typeof profileLanguages)[number]

/** The server's checks on `profile` (20261128100100). */
export const profileLimits = {
  birthYear: { min: 1900, max: 2100 },
  heightCm: { min: 50, max: 260 },
  typicalDayMaxLength: 32,
  regionMaxLength: 16,
} as const

type SyncMetadataFields = Pick<SyncRecord, 'id' | 'updatedAt' | 'deleted' | 'deviceId'>

/**
 * One `profile` row, camelCase (`toWireRecord` turns it into the server's snake_case). **null = not answered**, never
 * "no". A tombstone keeps no content (architecture 5.3.5): every field null, `hideWeight` false.
 */
export type ProfileSyncRecord = SyncMetadataFields & {
  birthYear: number | null
  sex: ProfileSex | null
  heightCm: number | null
  /** null = unanswered. "Delete my health information" sets it back to null on every phone. */
  wheelchair: boolean | null
  /** A stable id from the weekly review (`desk`, `onFeet`, ...), never translated text. */
  typicalDay: string | null
  region: string | null
  language: ProfileLanguage | null
  hideWeight: boolean
}

const metadata = (record: SyncRecord): SyncMetadataFields => ({
  id: record.id,
  updatedAt: record.updatedAt,
  deleted: record.deleted,
  deviceId: record.deviceId,
})

const emptyProfileContent = (): Omit<ProfileSyncRecord, keyof SyncMetadataFields> => ({
  birthYear: null,
  sex: null,
  heightCm: null,
  wheelchair: null,
  typicalDay: null,
  region: null,
  language: null,
  hideWeight: false,
})

const isAbsent = (value: unknown): value is null | undefined => value === undefined || value === null

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

const isInRange = (value: unknown, { min, max }: { min: number; max: number }): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max

const isShortText = (value: unknown, maxLength: number): value is string => typeof value === 'string' && value.length <= maxLength

// One field: absent is null; a present value must pass `isValid`, else the whole row is unreadable (undefined).
const readField = <T>(value: unknown, isValid: (value: unknown) => value is T): T | null | undefined => {
  if (isAbsent(value)) return null
  return isValid(value) ? value : undefined
}

const isBirthYear = (value: unknown): value is number => Number.isInteger(value) && isInRange(value, profileLimits.birthYear)
const isHeightCm = (value: unknown): value is number => isInRange(value, profileLimits.heightCm)
const isSex = (value: unknown): value is ProfileSex => isOneOf(profileSexes, value)
const isLanguage = (value: unknown): value is ProfileLanguage => isOneOf(profileLanguages, value)
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean'
const isTypicalDay = (value: unknown): value is string => isShortText(value, profileLimits.typicalDayMaxLength)
const isRegion = (value: unknown): value is string => isShortText(value, profileLimits.regionMaxLength)

/**
 * A pulled (or push-returned) `profile` row to the wire record. Returns null, so the row is not stored, for a live row
 * with a value the phone cannot hold: an unknown sex or language (a newer app's), a birth year or height outside the
 * server's range, a typical day or region that is too long, or a field of the wrong type. Storing such a row with the
 * field emptied would let the next push erase the server's value, so the whole row is left out. A field the server does
 * not send counts as null (`hideWeight` as false). A tombstone is returned with no content. Unknown fields are ignored.
 */
export const toProfileSyncRecord = (record: SyncRecord): ProfileSyncRecord | null => {
  if (record.deleted) return { ...metadata(record), ...emptyProfileContent() }
  const fields: Record<string, unknown> = record
  const content = {
    birthYear: readField(fields.birthYear, isBirthYear),
    sex: readField(fields.sex, isSex),
    heightCm: readField(fields.heightCm, isHeightCm),
    wheelchair: readField(fields.wheelchair, isBoolean),
    typicalDay: readField(fields.typicalDay, isTypicalDay),
    region: readField(fields.region, isRegion),
    language: readField(fields.language, isLanguage),
    hideWeight: readField(fields.hideWeight, isBoolean),
  }
  if (Object.values(content).some((value) => value === undefined)) return null
  return {
    ...metadata(record),
    birthYear: content.birthYear ?? null,
    sex: content.sex ?? null,
    heightCm: content.heightCm ?? null,
    wheelchair: content.wheelchair ?? null,
    typicalDay: content.typicalDay ?? null,
    region: content.region ?? null,
    language: content.language ?? null,
    hideWeight: content.hideWeight ?? false,
  }
}
