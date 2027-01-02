import { onlyWaitingFields, queueChangedFields, queueWholeRowsAgain, type ChangedFieldsRecord } from './changedFields'
import { profileFromHealthDetails } from './consts/profileFromHealthKeys'
import { isUuid, randomUuidSql } from './consts/uuid'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { setupCopyStamp } from './knownRestores'
import { markProfileDetailAnswered } from './profileFromHealthMarks'
import { createSyncedTable, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { ProfileInput, ProfileRow, RecordChangeHook, SqlDatabase, WriteOptions } from './types'

/**
 * The profile (architecture 5.1; RF-21, RF-89): one live row, the local copy of the server's `public.profile`. Synced in
 * `edit` mode with natural key `{}` (one live row per user, like `tobacco`). It syncs only under the health-data
 * consent but is a `setting`, not health data: "Delete my health information" keeps the row and sets `wheelchair` back
 * to null (healthErase.ts).
 *
 * Pull before copying, the tobacco rule (architecture 6.3, Hirao's #167 review), so a second phone or a reinstall gets
 * the account's profile back instead of overwriting it with a fresh onboarding:
 * - The onboarding answers (`setupProfile` in `OnboardingRepository.saveState`) are an untouched copy: stored on the phone, not queued,
 *   and marked (`profileCopyPendingKey`). A row stored before profile sync (migration 15) is marked the same way.
 * - A real write (`save`, the weekly review's typical day) on the held copy changes the row but keeps the hold and
 *   queues nothing: its values are kept in `profileCopyEditedKey` as JSON `{ field: value }`, the latest value per field
 *   (Hirao's ruling on #272). So a reinstalled phone never sends its whole copy over the account's profile.
 * - `settleOnboardingCopy` runs after a complete pull of `profile` that held nothing back (RF-111: no `has_more`,
 *   no `held_back`):
 *   - no server row: what the copy answers (edits included) is queued as an insert (`queued`), without the empty answers:
 *     another phone in setup can still reach the server first, and then they would clear its answers (RF-217);
 *   - a server row and edits: only the edited values are applied to the server row, queued as an update under its id,
 *     and the copy is dropped (`merged`; the app should push soon);
 *   - a server row and no edits: the copy is dropped (`dropped`).
 *   Every path drops both keys, in one transaction.
 * - Any other real write (on a row that is not the held copy, or an onboarding answer on a pulled row) is queued at
 *   once, with only the fields it changes and those that still wait (RF-252, changedFields.ts). The last write wins per field.
 */
export const profileSyncTable = 'profile'

/** `sync_state` key: the id of the untouched onboarding copy that waits for the first complete pull of `profile`. */
export const profileCopyPendingKey = 'profile.copyPending'

/**
 * `sync_state` key: JSON `{ field: value }` of the real writes made on the held copy (field names of `ProfileFields`).
 * Always cleared together with `profileCopyPendingKey`.
 */
export const profileCopyEditedKey = 'profile.copyEdited'

export type SettleOnboardingCopyOutcome = 'queued' | 'merged' | 'dropped' | 'none'

/** **null = not answered**, never "no". */
export type ProfileFields = {
  birthYear: number | null
  sex: ProfileRow['sex']
  heightCm: number | null
  wheelchair: boolean | null
  /** A stable id (`desk`, `onFeet`, ...), never translated text. Written by the weekly review. */
  typicalDay: string | null
  region: string | null
  language: string | null
  hideWeight: boolean
}

export type ProfileRecord = ProfileFields & {
  id: string
  updatedAt: string
}

/** The wire record (backend `profile`, camelCase; platform-sync's `ProfileSyncRecord` has the same shape). */
export type ProfileRowSyncRecord = ProfileFields & {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
}

/** What goes to the server while a change waits: the sync fields and the changed ones (RF-252). */
export type ProfileSentRecord = ChangedFieldsRecord<ProfileRowSyncRecord>

export type ProfileRepository = Omit<SyncedTable<ProfileRowSyncRecord>, 'getSyncRecords'> & {
  /** The rows in the wire shape. While a change waits, only what waits. */
  getSyncRecords: (ids: readonly string[]) => Promise<Map<string, ProfileSentRecord>>
  /** The live row, or null when there is none yet. */
  load: () => Promise<ProfileRecord | null>
  /**
   * A real write (an edit in Me): changes only the given fields of the live row, or creates it with `newId` (other
   * fields unanswered). What changed is queued for sync in the same transaction. With `needsHealthConsent` (wheelchair use is among the
   * changes, RF-248): with the health-data consent off nothing is written, and it throws 'healthConsentRequired'.
   *
   * `isFromHealthApp`: "Save" on Profile's card of details found in the health app. Each given detail is then marked as answered
   * in the same transaction (profileFromHealthMarks.ts), and the consent is needed for all of them. With
   * `unlessHealthErasedSince`, after an erase since then nothing is written and it throws 'healthErased'.
   */
  save: (changes: Partial<ProfileFields>, options: WriteOptions & { needsHealthConsent?: boolean; isFromHealthApp?: boolean }) => Promise<void>
  /**
   * After a complete pull of `profile` that held nothing back (RF-111; the app checks): `queued` (no server row, the
   * copy's answers go up as an insert), `merged` (a server row; the edits made on the copy are applied to it and queued as an
   * update: push soon), `dropped` (a server row and no edits; the copy and its outbox entry are gone) or `none` (no held
   * copy).
   */
  settleOnboardingCopy: () => Promise<SettleOnboardingCopyOutcome>
}

const columnOf: Readonly<Record<keyof ProfileFields, string>> = {
  birthYear: 'birth_year',
  sex: 'sex',
  heightCm: 'height_cm',
  wheelchair: 'wheelchair',
  typicalDay: 'typical_day',
  region: 'region',
  language: 'language',
  hideWeight: 'hide_weight',
}

const fieldNames = Object.keys(columnOf) as (keyof ProfileFields)[]

const selectColumns = `id, ${fieldNames.map((field) => columnOf[field]).join(', ')}, updated_at, deleted, device_id`

const flagOrNull = (value: boolean | null) => (value === null ? null : value ? 1 : 0)

const sqlValueOf = <K extends keyof ProfileFields>(field: K, value: ProfileFields[K]) => {
  if (field === 'wheelchair') return flagOrNull(value as boolean | null)
  if (field === 'hideWeight') return value ? 1 : 0
  return value as string | number | null
}

const unanswered: ProfileFields = {
  birthYear: null,
  sex: null,
  heightCm: null,
  wheelchair: null,
  typicalDay: null,
  region: null,
  language: null,
  hideWeight: false,
}

const toFields = (row: ProfileRow): ProfileFields => ({
  birthYear: row.birth_year,
  sex: row.sex,
  heightCm: row.height_cm,
  wheelchair: row.wheelchair === null ? null : row.wheelchair === 1,
  typicalDay: row.typical_day,
  region: row.region,
  language: row.language,
  hideWeight: row.hide_weight === 1,
})

export const toProfileRowSyncRecord = (row: ProfileRow): ProfileRowSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  ...toFields(row),
})

const spec: SyncedTableSpec<ProfileRow, ProfileRowSyncRecord> = {
  table: profileSyncTable,
  selectColumns,
  toSyncRecord: toProfileRowSyncRecord,
  columns: fieldNames.map((field) => columnOf[field]),
  values: (record) => fieldNames.map((field) => sqlValueOf(field, record[field])),
  naturalKey: 'singleRow',
}

const liveProfileId = async (db: SqlDatabase): Promise<string | null> =>
  (await db.getFirst<{ id: string }>('SELECT id FROM profile WHERE deleted = 0 LIMIT 1'))?.id ?? null

const heldCopyId = async (db: SqlDatabase): Promise<string | null> =>
  (await db.getFirst<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey]))?.value ?? null

// The two keys always go together.
const clearHeldCopy = (db: SqlDatabase) =>
  db.run('DELETE FROM sync_state WHERE key IN (?, ?)', [profileCopyPendingKey, profileCopyEditedKey])

const isProfileField = (name: string): name is keyof ProfileFields => (fieldNames as string[]).includes(name)

const readCopyEdits = async (db: SqlDatabase): Promise<Partial<ProfileFields>> => {
  const stored = (await db.getFirst<{ value: string | null }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyEditedKey]))?.value
  if (!stored) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(stored)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  return Object.fromEntries(Object.entries(parsed).filter(([name]) => isProfileField(name))) as Partial<ProfileFields>
}

const givenFields = (changes: Partial<ProfileFields>) => fieldNames.filter((field) => changes[field] !== undefined)

// "Hide my weight numbers" left off counts as not answered: setup can't tell it from never asked.
const answeredFields = (fields: ProfileFields) => fieldNames.filter((field) => fields[field] !== unanswered[field])

const recordCopyEdits = async (db: SqlDatabase, changes: Partial<ProfileFields>) => {
  const given = Object.fromEntries(givenFields(changes).map((field) => [field, changes[field]]))
  await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    profileCopyEditedKey,
    JSON.stringify({ ...(await readCopyEdits(db)), ...given }),
  ])
}

const markHeldCopy = (db: SqlDatabase, id: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [profileCopyPendingKey, id])

const updateFields = (db: SqlDatabase, id: string, changes: Partial<ProfileFields>, updatedAt: string, deviceId?: string | null) => {
  const fields = givenFields(changes)
  const assignments = [...fields.map((field) => `${columnOf[field]} = ?`), 'updated_at = ?', ...(deviceId === undefined ? [] : ['device_id = ?'])]
  return db.run(`UPDATE profile SET ${assignments.join(', ')} WHERE id = ?`, [
    ...fields.map((field) => sqlValueOf(field, changes[field] as ProfileFields[typeof field])),
    updatedAt,
    ...(deviceId === undefined ? [] : [deviceId]),
    id,
  ])
}

const insertRow = (db: SqlDatabase, id: string, fields: ProfileFields, updatedAt: string, deviceId: string | null) =>
  db.run(
    `INSERT INTO profile (id, ${fieldNames.map((field) => columnOf[field]).join(', ')}, updated_at, device_id)
     VALUES (?, ${fieldNames.map(() => '?').join(', ')}, ?, ?)`,
    [id, ...fieldNames.map((field) => sqlValueOf(field, fields[field])), updatedAt, deviceId],
  )

/**
 * A real write of `changes` to the live profile `id`, in the caller's transaction. Only the fields that get another value count
 * (RF-252): a value that is only repeated could be older than the one another phone has sent since. On the held copy nothing is
 * queued: they are merged into `profileCopyEditedKey` and `settleOnboardingCopy` decides. On any other row they are queued as
 * an update. For the other writers in this package (the weekly review's typical day, onboarding), not exported from
 * the package.
 */
export const writeProfile = async (
  transaction: SqlDatabase,
  id: string,
  changes: Partial<ProfileFields>,
  { updatedAt, deviceId, onRecordChanged }: { updatedAt: string; deviceId?: string | null; onRecordChanged?: RecordChangeHook },
) => {
  const held = await heldCopyId(transaction)
  // A mark for a row that is no longer live is stale.
  if (held !== null && held !== id) await clearHeldCopy(transaction)
  const row = await transaction.getFirst<ProfileRow>(`SELECT ${selectColumns} FROM profile WHERE id = ?`, [id])
  if (!row) return
  const stored = toFields(row)
  // Setup finished again changes the copy but not its recorded edits, so a field that has one always takes the new value.
  const edits = held === id ? await readCopyEdits(transaction) : {}
  const changed = givenFields(changes).filter((field) => changes[field] !== stored[field] || edits[field] !== undefined)
  if (changed.length === 0) return
  const changedValues: Partial<ProfileFields> = Object.fromEntries(changed.map((field) => [field, changes[field]]))
  await updateFields(transaction, id, changedValues, updatedAt, deviceId)
  if (held === id) {
    await recordCopyEdits(transaction, changedValues)
    return
  }
  await queueChangedFields(transaction, spec, id, changed, 'update', onRecordChanged)
}

/** After a restore of the server (serverRestore.ts). */
export const queueWholeProfileAgain = (db: SqlDatabase): Promise<void> => queueWholeRowsAgain(db, spec)

const givenOnly = (fields: { [Field in keyof ProfileFields]?: ProfileFields[Field] | null }): Partial<ProfileFields> =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null))

/**
 * The onboarding answers (birth year, sex, height, wheelchair, region, language, hide weight; never the typical day).
 * No live row: a new held copy, not queued. The held copy: updated, still held. Any other live row (pulled from the
 * account, or already queued): a real write, queued. Without `keepsHealthAnswers` (the health-data consent was
 * declined or never given) wheelchair use isn't written: null on the copy, untouched on any other row (RF-248).
 */
export const saveOnboardingProfileIn = async (
  transaction: SqlDatabase,
  { id: givenId, wheelchair: givenWheelchair, ...others }: ProfileInput,
  updatedAt: string,
  { keepsHealthAnswers, onRecordChanged }: { keepsHealthAnswers: boolean; onRecordChanged?: RecordChangeHook },
) => {
  const answers = { ...others, wheelchair: keepsHealthAnswers ? givenWheelchair : null }
  const liveId = await liveProfileId(transaction)
  if (liveId !== null) {
    // On the held copy an onboarding answer is part of the copy, not an edit: not recorded in `profileCopyEditedKey`.
    const isCopy = (await heldCopyId(transaction)) === liveId
    // The account's own row: a question left empty or skipped never clears the account's answer, also one that came just now.
    // Nor does "Hide my weight numbers" left off: setup can't tell it from never asked.
    const given = { ...others, hideWeight: others.hideWeight || null, ...(keepsHealthAnswers ? { wheelchair: givenWheelchair } : {}) }
    if (isCopy) await updateFields(transaction, liveId, answers, updatedAt)
    else await writeProfile(transaction, liveId, givenOnly(given), { updatedAt, onRecordChanged })
    return
  }
  // The server's id is a uuid: an old fixed id (`local-profile`) gets a random one.
  const id = isUuid(givenId) ? givenId : ((await transaction.getFirst<{ id: string }>(`SELECT ${randomUuidSql} AS id`))?.id ?? givenId)
  await insertRow(transaction, id, { ...unanswered, ...answers }, updatedAt, null)
  await markHeldCopy(transaction, id)
}

// `checkHealthAgreement`: as for `createOnboardingRepository`; the app always gives it.
export const createProfileRepository = (
  db: SqlDatabase,
  { onRecordChanged, checkHealthAgreement = checkLatestHealthAnswer }: HealthRepositoryOptions = {},
): ProfileRepository => {
  const table = createSyncedTable(db, spec)
  return {
    ...table,

    getSyncRecords: async (ids) => onlyWaitingFields(db, profileSyncTable, await table.getSyncRecords(ids)),

    load: async () => {
      const row = await db.getFirst<ProfileRow>(`SELECT ${selectColumns} FROM profile WHERE deleted = 0 LIMIT 1`)
      return row ? { id: row.id, updatedAt: row.updated_at, ...toFields(row) } : null
    },

    save: (changes, { updatedAt, newId, deviceId, unlessHealthErasedSince, needsHealthConsent = false, isFromHealthApp = false }) =>
      db.transaction(async (transaction) => {
        if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
        if (needsHealthConsent || isFromHealthApp) await requireHealthAgreement(transaction, checkHealthAgreement)
        if (isFromHealthApp) {
          for (const detail of profileFromHealthDetails) if (changes[detail] !== undefined) await markProfileDetailAnswered(transaction, detail)
        }
        const liveId = await liveProfileId(transaction)
        if (liveId !== null) {
          await writeProfile(transaction, liveId, changes, { updatedAt, deviceId, onRecordChanged })
          return
        }
        const id = newId()
        await insertRow(transaction, id, { ...unanswered, ...changes }, updatedAt, deviceId ?? null)
        await clearHeldCopy(transaction)
        await queueChangedFields(transaction, spec, id, givenFields(changes), 'insert', onRecordChanged)
      }),

    settleOnboardingCopy: () => {
      let outcome: SettleOnboardingCopyOutcome = 'none'
      return db
        .transaction(async (transaction) => {
          const copyId = await heldCopyId(transaction)
          const edits = await readCopyEdits(transaction)
          await clearHeldCopy(transaction)
          if (copyId === null) return
          const liveId = await liveProfileId(transaction)
          if (liveId === copyId) {
            // With edits it isn't only a copy any more: it counts as new.
            const stamp = Object.keys(edits).length > 0 ? null : setupCopyStamp
            const copy = await transaction.getFirst<ProfileRow>(`SELECT ${selectColumns} FROM profile WHERE id = ?`, [copyId])
            const answered = copy ? answeredFields(toFields(copy)) : []
            await queueChangedFields(transaction, spec, copyId, [...answered, ...givenFields(edits)], 'insert', onRecordChanged, stamp)
            outcome = 'queued'
            return
          }
          // A server row took the slot (the pull tombstoned the copy) or the copy is gone: nothing of the copy may go up,
          // except the values the person really wrote on it, applied to the server row under its id.
          const copy = await transaction.getFirst<{ updated_at: string }>('SELECT updated_at FROM profile WHERE id = ?', [copyId])
          await transaction.run('DELETE FROM profile WHERE id = ? AND deleted = 1', [copyId])
          await transaction.run("DELETE FROM sync_outbox WHERE table_name = 'profile' AND record_id = ?", [copyId])
          if (liveId !== null && Object.keys(edits).length > 0) {
            // The server stamps the time on push; the local time is provisional and never compared (architecture 5.3).
            const updatedAt = copy?.updated_at ?? (await transaction.getFirst<{ updated_at: string }>('SELECT updated_at FROM profile WHERE id = ?', [liveId]))?.updated_at
            await updateFields(transaction, liveId, edits, updatedAt ?? '')
            await queueChangedFields(transaction, spec, liveId, givenFields(edits), 'update', onRecordChanged)
            outcome = 'merged'
            return
          }
          outcome = 'dropped'
        })
        .then(() => outcome)
    },
  }
}
