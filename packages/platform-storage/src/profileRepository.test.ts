import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, localTableClasses } from './healthErase'
import { createOnboardingRepository } from './onboardingRepository'
import { createProfileRepository, profileCopyPendingKey, type ProfileRowSyncRecord } from './profileRepository'
import { runMigrations } from './runMigrations'
import type { ProfileInput, SqlDatabase } from './types'
import { createWeeklyReviewStateRepository } from './weeklyReviewStateRepository'

let db: SqlDatabase
let ids = 0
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

type OutboxRow = { record_id: string; operation: string; record: string }

const outbox = async () =>
  (await db.getAll<OutboxRow>("SELECT record_id, operation, record FROM sync_outbox WHERE table_name = 'profile'")).map((row) => ({
    id: row.record_id,
    operation: row.operation,
    record: JSON.parse(row.record) as ProfileRowSyncRecord,
  }))

const heldCopy = async () => (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey]))?.value ?? null

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('profile sync (RF-89): the onboarding copy waits for the first pull', () => {
  it('stores the onboarding answers as a held copy: not queued, marked', async () => {
    const onRecordChanged = vi.fn(async () => {})
    await createOnboardingRepository(db, { onRecordChanged }).saveProfile(onboardingAnswers, 't1')

    expect(await createProfileRepository(db).load()).toMatchObject({ id: copyId, birthYear: 1968, wheelchair: true, typicalDay: null })
    expect(await outbox()).toEqual([])
    expect(await heldCopy()).toBe(copyId)
    expect(onRecordChanged).not.toHaveBeenCalled()
  })

  it('no server row after the first complete pull: the copy goes up as an insert', async () => {
    await createOnboardingRepository(db).saveProfile(onboardingAnswers, 't1')
    const profile = createProfileRepository(db)

    expect(await profile.settleOnboardingCopy()).toBe('queued')
    expect(await outbox()).toEqual([
      {
        id: copyId,
        operation: 'insert',
        record: expect.objectContaining({ id: copyId, birthYear: 1968, sex: 'female', heightCm: 164.5, wheelchair: true, hideWeight: false }),
      },
    ])
    expect(await heldCopy()).toBeNull()
    expect(await profile.settleOnboardingCopy()).toBe('none')
  })

  it('a server row came with the pull: the account profile wins and the copy is dropped', async () => {
    await createOnboardingRepository(db).saveProfile(onboardingAnswers, 't1')
    const profile = createProfileRepository(db)

    await profile.putSyncRecords([serverRow])
    expect(await profile.settleOnboardingCopy()).toBe('dropped')

    expect(await db.getAll('SELECT id, deleted FROM profile')).toEqual([{ id: serverId, deleted: 0 }])
    expect(await profile.load()).toMatchObject({ id: serverId, heightCm: 165, wheelchair: false, typicalDay: 'desk', hideWeight: true })
    expect(await outbox()).toEqual([])
    expect(await heldCopy()).toBeNull()
  })

  it('a real write on the held copy ends the hold and queues an insert; a later pull does not overwrite it', async () => {
    await createOnboardingRepository(db).saveProfile(onboardingAnswers, 't1')
    const profile = createProfileRepository(db)

    await profile.save({ heightCm: 166 }, options())
    expect(await outbox()).toEqual([{ id: copyId, operation: 'insert', record: expect.objectContaining({ heightCm: 166, birthYear: 1968 }) }])
    expect(await heldCopy()).toBeNull()

    // The pending insert is rekeyed onto the server's row by the next push (architecture 5.3.2, decision 1).
    await profile.putSyncRecords([serverRow])
    expect(await profile.load()).toMatchObject({ id: copyId, heightCm: 166 })
    expect(await profile.settleOnboardingCopy()).toBe('none')
  })

  it('the weekly review typical day is a real write: queued (an insert on the held copy, then updates)', async () => {
    await createOnboardingRepository(db).saveProfile(onboardingAnswers, 't1')
    const onRecordChanged = vi.fn(async () => {})
    const state = createWeeklyReviewStateRepository(db, { onRecordChanged })

    await state.setTypicalDay('onFeet', 't2')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'insert', record: expect.objectContaining({ typicalDay: 'onFeet' }) }])
    expect(await heldCopy()).toBeNull()
    expect(onRecordChanged).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ table: 'profile', operation: 'insert' }))

    await db.run("DELETE FROM sync_outbox WHERE table_name = 'profile'")
    await state.setTypicalDay('desk', 't3')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'update', record: expect.objectContaining({ typicalDay: 'desk', updatedAt: 't3' }) }])
  })

  it('an onboarding answer on a profile pulled from the account is a real write: queued as an update', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([serverRow])
    const onRecordChanged = vi.fn(async () => {})

    await createOnboardingRepository(db, { onRecordChanged }).saveProfile({ ...onboardingAnswers, id: 'local-profile', heightCm: 170 }, 't2')

    expect(await db.getAll('SELECT id FROM profile')).toEqual([{ id: serverId }])
    expect(await outbox()).toEqual([
      { id: serverId, operation: 'update', record: expect.objectContaining({ heightCm: 170, typicalDay: 'desk' }) },
    ])
    expect(await heldCopy()).toBeNull()
    expect(onRecordChanged).toHaveBeenCalledTimes(1)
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
      { id: '0b000000-0000-4000-8000-000000000001', operation: 'insert', record: expect.objectContaining({ deviceId: 'device-1' }) },
    ])
  })

  it('save changes only the given fields of the live row and queues the whole row as an update', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([serverRow])

    await profile.save({ wheelchair: null, hideWeight: false }, options('2026-12-10T10:00:00.000Z'))

    const [entry] = await outbox()
    expect(entry).toEqual({
      id: serverId,
      operation: 'update',
      record: { ...serverRow, wheelchair: null, hideWeight: false, updatedAt: '2026-12-10T10:00:00.000Z', deviceId: 'device-1' },
    })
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
    await profile.save({ heightCm: 170 }, options())

    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: true })

    expect(await outbox()).toEqual([
      { id: serverId, operation: 'update', record: expect.objectContaining({ wheelchair: null, heightCm: 170, typicalDay: 'desk' }) },
    ])
    expect(await profile.load()).toMatchObject({ wheelchair: null, heightCm: 170 })
  })

  it('queues nothing new: the server erase clears the answer and other phones pull it (#249)', async () => {
    const profile = createProfileRepository(db)
    await profile.putSyncRecords([{ ...serverRow, wheelchair: true }])

    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: true })

    expect(await outbox()).toEqual([])
    expect(await profile.load()).toMatchObject({ wheelchair: null })
  })

  it('a held copy stays held, and goes up later without the answer', async () => {
    await createOnboardingRepository(db).saveProfile(onboardingAnswers, 't1')
    await eraseHealthData(db, { at: '2026-12-10T11:00:00.000Z', serverErasePending: false })

    expect(await heldCopy()).toBe(copyId)
    expect(await createProfileRepository(db).settleOnboardingCopy()).toBe('queued')
    expect(await outbox()).toEqual([{ id: copyId, operation: 'insert', record: expect.objectContaining({ wheelchair: null, birthYear: 1968 }) }])
  })
})

describe('migration 15 (profile_sync)', () => {
  const throughVersion14 = migrations.slice(0, 14)

  it('gives the old fixed id a uuid and marks the row as an untouched copy; nothing is queued', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, throughVersion14)
    await old.run("INSERT INTO profile (id, birth_year, wheelchair, updated_at) VALUES ('local-profile', 1960, 1, 't')")

    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 14, applied: ['profile_sync'] })

    const row = await old.getFirst<{ id: string; birth_year: number; wheelchair: number }>('SELECT id, birth_year, wheelchair FROM profile')
    expect(row?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(row).toMatchObject({ birth_year: 1960, wheelchair: 1 })
    expect(await old.getFirst('SELECT value FROM sync_state WHERE key = ?', [profileCopyPendingKey])).toEqual({ value: row?.id })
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
