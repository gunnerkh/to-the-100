import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveSetupProfile } from '../testing/saveSetupProfile'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, localTableClasses } from './healthErase'
import { createOnboardingRepository } from './onboardingRepository'
import { createProfileRepository, profileCopyEditedKey, profileCopyPendingKey, type ProfileRowSyncRecord, type ProfileSentRecord } from './profileRepository'
import { runMigrations } from './runMigrations'
import type { ProfileInput, SqlDatabase } from './types'
import { createWeeklyReviewStateRepository } from './weeklyReviewStateRepository'

let db: SqlDatabase
let ids = 0
let decisions = 0
const decide = (granted: boolean) =>
  createOnboardingRepository(db).recordConsent({
    id: `c${(decisions += 1)}`,
    purpose: 'healthProcessing',
    version: '2026-11-29-eu',
    granted,
    recordedAt: new Date(Date.UTC(2026, 10, 29, 10, 0, decisions)).toISOString(),
  })
const options = (updatedAt = '2026-12-10T09:00:00.000Z') => ({
  updatedAt,
  newId: () => `0b000000-0000-4000-8000-00000000000${(ids += 1)}`,
  deviceId: 'device-1',
})

const copyId = '0a000000-0000-4000-8000-000000000001'
const serverId = 'f2100000-0000-0000-0000-0000000000a1'

const onboardingAnswers: ProfileInput = {
  id: copyId,
  birthYear: 1968,
  sex: 'female',
  heightCm: 164.5,
  wheelchair: true,
  region: 'AZ',
  language: 'az',
  hideWeight: false,
}

const serverRow: ProfileRowSyncRecord = {
  id: serverId,
  updatedAt: '2026-12-09T08:00:00.000Z',
  deleted: false,
  deviceId: 'phone-a',
  birthYear: 1968,
  sex: 'female',
  heightCm: 165,
  wheelchair: false,
  typicalDay: 'desk',
  region: 'AZ',
  language: 'az',
  hideWeight: true,
}

// What goes up for the account's row: the sync fields and only what changed (RF-252).
const sent = (changes: Partial<ProfileRowSyncRecord>) => ({ id: serverId, deleted: false, deviceId: serverRow.deviceId, ...changes })

type OutboxRow = { record_id: string; operation: string; record: string }

const outbox = async () =>
  (await db.getAll<OutboxRow>("SELECT record_id, operation, record FROM sync_outbox WHERE table_name = 'profile'")).map((row) => ({
    id: row.record_id,
    operation: row.operation,
    record: JSON.parse(row.record) as ProfileSentRecord,
  }))

const copyEdits = async () => {
  const stored = (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyEditedKey]))?.value
  return stored === undefined ? null : (JSON.parse(stored) as Record<string, unknown>)
}

const heldCopy = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey]))?.value ?? null

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await decide(true)
})

describe('wheelchair use needs the health-data consent (RF-248)', () => {
  const wheelchair = async () => (await createProfileRepository(db).load())?.wheelchair

  it('setup finished without it: the rest is stored, and an earlier copy loses its wheelchair use', async () => {
    await decide(false)
    expect(await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')).toBe(false)
    expect(await createProfileRepository(db).load()).toMatchObject({ id: copyId, birthYear: 1968, heightCm: 164.5, wheelchair: null })
    await decide(true)
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't2')
    expect(await wheelchair()).toBe(true)
    await decide(false)
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't3')
    expect(await wheelchair()).toBeNull()
  })

  it("setup finished with questions skipped: the account's answers stay on the phone and aren't sent", async () => {
    await createProfileRepository(db).putSyncRecords([serverRow])
    await decide(true)
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, birthYear: null, wheelchair: null }, 't1')
    const kept = { birthYear: serverRow.birthYear, wheelchair: serverRow.wheelchair, heightCm: onboardingAnswers.heightCm }
    expect(await createProfileRepository(db).load()).toMatchObject(kept)
    expect((await outbox()).map(({ record }) => record)).toEqual([sent({ updatedAt: 't1', heightCm: onboardingAnswers.heightCm })])
  })

  it("setup finished without it: the account's wheelchair use stays on the phone and isn't sent", async () => {
    await createProfileRepository(db).putSyncRecords([serverRow])
    await decide(false)
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, heightCm: 170 }, 't1')
    expect(await createProfileRepository(db).load()).toMatchObject({ id: serverId, heightCm: 170, wheelchair: false })
    expect((await outbox()).map(({ record }) => record)).toEqual([sent({ updatedAt: 't1', heightCm: 170 })])
  })

  it('after a "yes" that no longer counts, setup keeps it for the next "yes"; an edit follows the app\'s own rule', async () => {
    expect(await saveSetupProfile(createOnboardingRepository(db, { isHealthConsentOn: async () => false }), onboardingAnswers, 't1')).toBe(true)
    expect(await wheelchair()).toBe(true)
    expect(await outbox()).toEqual([])
    const strict = createProfileRepository(db, { checkHealthAgreement: async () => 'agreementNeeded' })
    await expect(strict.save({ wheelchair: true }, { ...options(), needsHealthConsent: true })).rejects.toMatchObject({ code: 'healthConsentRequired' })
  })

  it('an edit that needs it is refused as a whole without it, and saved with it', async () => {
    await createProfileRepository(db).putSyncRecords([serverRow])
    const profile = createProfileRepository(db)
    await decide(false)
    await expect(profile.save({ heightCm: 171, wheelchair: true }, { ...options(), needsHealthConsent: true })).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(await profile.load()).toMatchObject({ heightCm: 165, wheelchair: false })
    expect(await outbox()).toEqual([])
    await profile.save({ heightCm: 171 }, options())
    await decide(true)
    await profile.save({ wheelchair: true }, { ...options(), needsHealthConsent: true })
    expect(await profile.load()).toMatchObject({ heightCm: 171, wheelchair: true })
  })
})

describe('profile sync (RF-89): the onboarding copy waits for the first pull', () => {
  it('stores the onboarding answers as a held copy: not queued, marked', async () => {
    const onRecordChanged = vi.fn(async () => {})
    await saveSetupProfile(createOnboardingRepository(db, { onRecordChanged }), onboardingAnswers, 't1')

    expect(await createProfileRepository(db).load()).toMatchObject({ id: copyId, birthYear: 1968, wheelchair: true, typicalDay: null })
    expect(await outbox()).toEqual([])
    expect(await heldCopy()).toBe(copyId)
    expect(onRecordChanged).not.toHaveBeenCalled()
  })

  it('no server row after the first complete pull: the copy goes up as an insert', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)

    expect(await profile.settleOnboardingCopy()).toBe('queued')
    expect(await outbox()).toEqual([
      {
        id: copyId,
        operation: 'insert',
        record: expect.objectContaining({ id: copyId, birthYear: 1968, sex: 'female', heightCm: 164.5, wheelchair: true }),
      },
    ])
    expect(await heldCopy()).toBeNull()
    expect(await profile.settleOnboardingCopy()).toBe('none')
  })

  it('the copy goes up without what was left empty, but with an answer the person took away again (RF-217)', async () => {
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, sex: null, wheelchair: null }, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ heightCm: null, hideWeight: true }, options())
    await profile.save({ hideWeight: false }, options())
    expect(await profile.settleOnboardingCopy()).toBe('queued')
    const [entry] = await outbox()
    expect(entry?.record).toMatchObject({ birthYear: 1968, heightCm: null, hideWeight: false })
    for (const field of ['sex', 'wheelchair', 'typicalDay']) expect(entry?.record).not.toHaveProperty(field)
  })

  it('a server row came with the pull: the account profile wins and the copy is dropped', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)

    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('dropped')

    expect(await db.getAll('SELECT id, deleted FROM profile')).toEqual([{ id: serverId, deleted: 0 }])
    expect(await profile.load()).toMatchObject({ id: serverId, heightCm: 165, wheelchair: false, typicalDay: 'desk', hideWeight: true })
    expect(await outbox()).toEqual([])
    expect(await heldCopy()).toBeNull()
  })

  it('a real write on the held copy keeps the hold and queues nothing: its values wait in profile.copyEdited', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const onRecordChanged = vi.fn(async () => {})
    const profile = createProfileRepository(db, { onRecordChanged })

    await profile.save({ heightCm: 166 }, options())
    await profile.save({ heightCm: 167, hideWeight: true }, options())

    expect(await profile.load()).toMatchObject({ id: copyId, heightCm: 167, hideWeight: true })
    expect(await outbox()).toEqual([])
    expect(await heldCopy()).toBe(copyId)
    expect(await copyEdits()).toEqual({ heightCm: 167, hideWeight: true })
    expect(onRecordChanged).not.toHaveBeenCalled()
  })

  it('the weekly review typical day: kept on the held copy; queued as an update once the row is synced', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const onRecordChanged = vi.fn(async () => {})
    const state = createWeeklyReviewStateRepository(db, { onRecordChanged })

    await state.setTypicalDay('onFeet', 't2')
    expect(await outbox()).toEqual([])
    expect(await copyEdits()).toEqual({ typicalDay: 'onFeet' })

    // No server row: the copy goes up with the typical day in it, and both keys go.
    expect(await createProfileRepository(db).settleOnboardingCopy()).toBe('queued')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'insert', record: expect.objectContaining({ typicalDay: 'onFeet' }) }])
    expect(await heldCopy()).toBeNull()
    expect(await copyEdits()).toBeNull()

    await db.run("DELETE FROM sync_outbox WHERE table_name = 'profile'")
    await state.setTypicalDay('desk', 't3')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'update', record: expect.objectContaining({ typicalDay: 'desk', updatedAt: 't3' }) }])
    expect(onRecordChanged).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ table: 'profile', operation: 'update' }))
  })

  it('an onboarding answer on a profile pulled from the account is a real write: queued as an update', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([serverRow])
    const onRecordChanged = vi.fn(async () => {})

    await saveSetupProfile(createOnboardingRepository(db, { onRecordChanged }), { ...onboardingAnswers, id: 'local-profile', heightCm: 170 }, 't2')

    expect(await db.getAll('SELECT id FROM profile')).toEqual([{ id: serverId }])
    expect(await outbox()).toEqual([
      { id: serverId, operation: 'update', record: sent({ updatedAt: 't2', heightCm: 170, wheelchair: true }) },
    ])
    expect(await heldCopy()).toBeNull()
    expect(onRecordChanged).toHaveBeenCalledTimes(1)
  })
})

describe('profile sync (RF-89): Malik\'s gaps on #272', () => {
  it('onboarding saves twice on the held copy: one row, updated, still held, never queued', async () => {
    const onRecordChanged = vi.fn(async () => {})
    const onboarding = createOnboardingRepository(db, { onRecordChanged })
    await saveSetupProfile(onboarding, onboardingAnswers, 't1')
    await saveSetupProfile(onboarding, { ...onboardingAnswers, id: 'local-profile', heightCm: 170, wheelchair: null }, 't2')

    expect(await db.getAll('SELECT id, height_cm, wheelchair, updated_at FROM profile')).toEqual([
      { id: copyId, height_cm: 170, wheelchair: null, updated_at: 't2' },
    ])
    expect(await heldCopy()).toBe(copyId)
    expect(await outbox()).toEqual([])
    expect(onRecordChanged).not.toHaveBeenCalled()
  })

  // Reinstall: the onboarding copy is held and a real write lands on it before the first complete pull. sync_push writes
  // every column present in a record (20261209100000, `v_record ? c`), so the whole copy must never go up over the
  // account's row (Hirao's ruling on #272): only the edited values are applied to the server row.
  it('reinstall, then an edit in Me before the first pull: the account keeps its typical day; only the height goes up', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ heightCm: 170 }, options('2026-12-11T09:00:00.000Z'))

    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('merged')

    expect(await outbox()).toEqual([
      {
        id: serverId,
        operation: 'update',
        record: sent({ heightCm: 170, updatedAt: '2026-12-11T09:00:00.000Z' }),
      },
    ])
    expect(await profile.load()).toMatchObject({ id: serverId, heightCm: 170, typicalDay: 'desk', wheelchair: false, hideWeight: true })
    expect(await db.getAll('SELECT id FROM profile')).toEqual([{ id: serverId }])
    expect(await heldCopy()).toBeNull()
    expect(await copyEdits()).toBeNull()
  })

  it('reinstall, then the weekly review typical day before the first pull: only the typical day goes up', async () => {
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, heightCm: null }, 't1')
    await createWeeklyReviewStateRepository(db).setTypicalDay('onFeet', 't2')
    const profile = createProfileRepository(db)

    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('merged')

    expect(await outbox()).toEqual([{ id: serverId, operation: 'update', record: sent({ typicalDay: 'onFeet', updatedAt: 't2' }) }])
    expect(await profile.load()).toMatchObject({ heightCm: 165, birthYear: 1968, wheelchair: false })
  })

  it('a value repeated on the held copy is no edit: the newer one of another phone stays (RF-252)', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ heightCm: onboardingAnswers.heightCm }, options())
    expect(await copyEdits()).toBeNull()
    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('dropped')
    expect(await profile.load()).toMatchObject({ id: serverId, heightCm: 165 })
    expect(await outbox()).toEqual([])
  })

  it('a value changed on the held copy and changed back is an edit: it goes onto the server row (RF-252)', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ heightCm: 170 }, options())
    await profile.save({ heightCm: onboardingAnswers.heightCm }, options())
    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('merged')
    expect(await outbox()).toEqual([{ id: serverId, operation: 'update', record: sent({ heightCm: 164.5, updatedAt: expect.any(String) }) }])
    expect(await profile.load()).toMatchObject({ id: serverId, heightCm: 164.5 })
  })

  it('setup finished again after an edit on the held copy: the same value saved once more replaces the old edit (RF-252)', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ heightCm: 170 }, options())
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, heightCm: 172 }, 't2')
    await profile.save({ heightCm: 172 }, options())
    expect(await copyEdits()).toEqual({ heightCm: 172 })
  })

  it('a server row and no edits: dropped, both keys go', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('dropped')
    expect(await outbox()).toEqual([])
    expect(await copyEdits()).toBeNull()
  })

  it('save with no live row clears both keys', async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES ('profile.copyPending', 'gone'), ('profile.copyEdited', '{\"heightCm\":170}')")
    await createProfileRepository(db).save({ birthYear: 1970 }, options())
    expect(await heldCopy()).toBeNull()
    expect(await copyEdits()).toBeNull()
  })

  // toProfileSyncRecord (platform-sync) drops a row the phone cannot hold; the app's localSyncTable
  // (apps/mobile src/sync/syncAdapters.ts:175) filters it out before putSyncRecords. Platform packages cannot import
  // each other, so this layer sees an empty write. The client-level case is in platform-sync profile.test.ts.
  it('a pulled row the phone cannot read arrives as an empty write: the local row and the hold are unchanged', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    const profile = createProfileRepository(db)
    const before = await db.getAll('SELECT * FROM profile')

    await profile.putSyncRecords([])

    expect(await db.getAll('SELECT * FROM profile')).toEqual(before)
    expect(await heldCopy()).toBe(copyId)
    expect(await outbox()).toEqual([])
  })
})

describe('profile sync (RF-89): edits', () => {
  it('save creates the row with newId when there is none, other fields unanswered, queued as an insert', async () => {
    const profile = createProfileRepository(db)
    await profile.save({ birthYear: 1970 }, options())

    expect(await profile.load()).toEqual({
      id: '0b000000-0000-4000-8000-000000000001',
      updatedAt: '2026-12-10T09:00:00.000Z',
      birthYear: 1970,
      sex: null,
      heightCm: null,
      wheelchair: null,
      typicalDay: null,
      region: null,
      language: null,
      hideWeight: false,
    })
    expect(await outbox()).toEqual([
      { id: '0b000000-0000-4000-8000-000000000001', operation: 'insert', record: { id: '0b000000-0000-4000-8000-000000000001', updatedAt: '2026-12-10T09:00:00.000Z', deleted: false, deviceId: 'device-1', birthYear: 1970 } },
    ])
  })

  it('save changes only the given fields of the live row and queues only those as an update (RF-252)', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([serverRow])

    await profile.save({ wheelchair: null, hideWeight: false }, options('2026-12-10T10:00:00.000Z'))

    const [entry] = await outbox()
    expect(entry).toEqual({
      id: serverId,
      operation: 'update',
      record: sent({ wheelchair: null, hideWeight: false, updatedAt: '2026-12-10T10:00:00.000Z', deviceId: 'device-1' }),
    })
  })

  it('a later change goes with what still waits; repeating a value queues nothing, and leaves what waits (RF-252)', async () => {
    const onRecordChanged = vi.fn(async () => {})
    const profile = createProfileRepository(db, { onRecordChanged })
    await profile.putSyncRecords([serverRow])
    await profile.save({ heightCm: serverRow.heightCm, hideWeight: true }, options('t1'))
    expect(await outbox()).toEqual([])
    expect(onRecordChanged).not.toHaveBeenCalled()
    expect(await profile.load()).toMatchObject({ updatedAt: serverRow.updatedAt })

    await profile.save({ heightCm: 170 }, options('t2'))
    await profile.save({ birthYear: 1970 }, options('t3'))
    await profile.save({ heightCm: 170 }, options('t4'))
    const waiting = sent({ updatedAt: 't3', deviceId: 'device-1', birthYear: 1970, heightCm: 170 })
    expect(await outbox()).toEqual([{ id: serverId, operation: 'update', record: waiting }])
    expect((await profile.getSyncRecords([serverId])).get(serverId)).toEqual(waiting)
    await db.run("DELETE FROM sync_outbox WHERE table_name = 'profile'")
    expect((await profile.getSyncRecords([serverId])).get(serverId)).toMatchObject({ typicalDay: 'desk', heightCm: 170 })
  })

  it('keeps one live row: a pulled row replaces a local row with nothing to upload', async () => {
    const profile = createProfileRepository(db)
    await profile.save({ birthYear: 1970 }, options())
    await db.run("DELETE FROM sync_outbox WHERE table_name = 'profile'")

    await profile.putSyncRecords([serverRow])
    expect((await db.getAll('SELECT id FROM profile WHERE deleted = 0')).length).toBe(1)
    expect(await profile.load()).toMatchObject({ id: serverId })
  })
})

describe('profile sync (RF-89): Delete my health information', () => {
  it('is a setting, not health data: the row stays', () => {
    expect(localTableClasses.profile).toBe('setting')
  })

  it('a waiting profile change goes up without the wheelchair answer; the other fields and the operation are kept', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([{ ...serverRow, wheelchair: true }])
    await profile.save({ heightCm: 170, wheelchair: false }, options('t1'))

    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: true })

    // Not named, also not as null: that would clear an answer given on another phone after the erase (RF-252).
    expect(await outbox()).toEqual([{ id: serverId, operation: 'update', record: sent({ updatedAt: 't1', deviceId: 'device-1', heightCm: 170 }) }])
    expect(await profile.load()).toMatchObject({ wheelchair: null, heightCm: 170 })
  })

  it('queues nothing new: the server erase clears the answer and other phones pull it (#249)', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([{ ...serverRow, wheelchair: true }])

    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: true })

    expect(await outbox()).toEqual([])
    expect(await profile.load()).toMatchObject({ wheelchair: null })
  })

  it('removes the wheelchair answer from the edits waiting on the held copy; the other edits stay (Hirao, #272)', async () => {
    await saveSetupProfile(createOnboardingRepository(db), { ...onboardingAnswers, wheelchair: null }, 't1')
    const profile = createProfileRepository(db)
    await profile.save({ wheelchair: true, heightCm: 170 }, options())

    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: true })

    expect(await copyEdits()).toEqual({ heightCm: 170 })
    await profile.putSyncRecords([{ ...serverRow, wheelchair: null }])
    expect(await profile.settleOnboardingCopy()).toBe('merged')
    const [entry] = await outbox()
    expect(entry?.record).toEqual(sent({ updatedAt: expect.any(String), heightCm: 170 }))
  })

  it('a held copy stays held, and goes up later without the answer', async () => {
    await saveSetupProfile(createOnboardingRepository(db), onboardingAnswers, 't1')
    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: false })

    expect(await heldCopy()).toBe(copyId)
    expect(await createProfileRepository(db).settleOnboardingCopy()).toBe('queued')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'insert', record: expect.objectContaining({ birthYear: 1968 }) }])
    expect((await outbox())[0]?.record).not.toHaveProperty('wheelchair')
  })
})

describe('migration 15 (profile_sync)', () => {
  const throughVersion14 = migrations.slice(0, 14)

  it('gives the old fixed id a uuid and marks the row as an untouched copy; nothing is queued', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, throughVersion14)
    await old.run("INSERT INTO profile (id, birth_year, wheelchair, updated_at) VALUES ('local-profile', 1960, 1, 't')")

    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 14, applied: ['profile_sync', 'create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })

    const row = await old.getFirst<{ id: string; birth_year: number; wheelchair: number }>('SELECT id, birth_year, wheelchair FROM profile')
    expect(row?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(row).toMatchObject({ birth_year: 1960, wheelchair: 1 })
    expect(await old.getFirst('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey])).toEqual({ value: row?.id })
    expect(await old.getAll("SELECT * FROM sync_outbox WHERE table_name = 'profile'")).toEqual([])
  })

  it('with more than one row: every id that is not a uuid gets its own uuid, the mark goes to the live row', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, throughVersion14)
    await old.run("INSERT INTO profile (id, birth_year, deleted, updated_at) VALUES ('local-profile', 1950, 1, 't')")
    await old.run("INSERT INTO profile (id, birth_year, updated_at) VALUES ('second-local', 1960, 't')")
    await old.run('INSERT INTO profile (id, birth_year, deleted, updated_at) VALUES (?, 1970, 1, ?)', [copyId, 't'])

    await runMigrations(old, migrations)

    const rows = await old.getAll<{ id: string; birth_year: number; deleted: number }>('SELECT id, birth_year, deleted FROM profile ORDER BY birth_year')
    expect(rows.map(({ birth_year, deleted }) => [birth_year, deleted])).toEqual([[1950, 1], [1960, 0], [1970, 1]])
    for (const row of rows) expect(row.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(new Set(rows.map((row) => row.id)).size).toBe(3)
    expect(rows[2]?.id).toBe(copyId)
    expect(await old.getFirst('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey])).toEqual({ value: rows[1]?.id })
    expect(await old.getAll("SELECT * FROM sync_outbox WHERE table_name = 'profile'")).toEqual([])
  })

  it('leaves a uuid id alone, and marks nothing without a profile', async () => {
    const withUuid = await openMemoryDatabase()
    await runMigrations(withUuid, throughVersion14)
    await withUuid.run('INSERT INTO profile (id, updated_at) VALUES (?, ?)', [copyId, 't'])
    await runMigrations(withUuid, migrations)
    expect(await withUuid.getAll('SELECT id FROM profile')).toEqual([{ id: copyId }])

    const empty = await openMemoryDatabase()
    await runMigrations(empty, migrations)
    expect(await empty.getFirst('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey])).toBeNull()
  })
})
