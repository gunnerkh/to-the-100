import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { profileFromHealthDetails, profileFromHealthKey } from './consts/profileFromHealthKeys'
import { eraseHealthData, readHealthEraseCount } from './healthErase'
import { checkLatestHealthAnswer, healthSaveRefusalOf } from './healthSave'
import { createOnboardingRepository } from './onboardingRepository'
import { noteProfileDetailNotSaved, readAnsweredProfileDetails } from './profileFromHealthMarks'
import { createProfileRepository } from './profileRepository'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

// Profile's card of details found in the health app (docs/design/profile.md 10): a value and its mark, or neither.

let db: SqlDatabase
let decisions = 0
const decide = (granted: boolean) =>
  createOnboardingRepository(db).recordConsent({
    id: `c${(decisions += 1)}`,
    purpose: 'healthProcessing',
    version: '2026-11-29-eu',
    granted,
    recordedAt: new Date(Date.UTC(2026, 10, 29, 10, 0, decisions)).toISOString(),
  })

const fromCard = async (unlessHealthErasedSince?: number) => ({
  updatedAt: '2027-01-02T09:00:00.000Z',
  newId: () => '0b000000-0000-4000-8000-000000000001',
  isFromHealthApp: true,
  unlessHealthErasedSince: unlessHealthErasedSince ?? (await readHealthEraseCount(db)),
})
const guard = async (unlessHealthErasedSince?: number) => ({
  checkHealthAgreement: checkLatestHealthAnswer,
  unlessHealthErasedSince: unlessHealthErasedSince ?? (await readHealthEraseCount(db)),
})
const marks = () => db.getAll<{ key: string; value: string }>("SELECT key, value FROM sync_state WHERE key LIKE 'profile.fromHealth.%' ORDER BY key")
const profile = () => createProfileRepository(db).load()
const waiting = () => db.getAll<{ record: string }>('SELECT record FROM sync_outbox WHERE table_name = ?', ['profile'])

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await decide(true)
  await createProfileRepository(db).save({ birthYear: 1962, heightCm: 164 }, { updatedAt: '2026-12-01T09:00:00.000Z', newId: () => '0b000000-0000-4000-8000-000000000000' })
  await db.run('DELETE FROM sync_outbox')
})

describe('"Save"', () => {
  it('stores the value, its change for the account and the mark, which has no value', async () => {
    await createProfileRepository(db).save({ heightCm: 168 }, await fromCard())
    expect(await profile()).toMatchObject({ birthYear: 1962, heightCm: 168 })
    expect(await marks()).toEqual([{ key: 'profile.fromHealth.heightCm', value: 'answered' }])
    expect(await readAnsweredProfileDetails(db)).toEqual(['heightCm'])
    expect(await waiting()).toHaveLength(1)
  })

  it('a failed save leaves no mark', async () => {
    await db.execute("CREATE TRIGGER stop BEFORE UPDATE ON profile BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await expect(createProfileRepository(db).save({ heightCm: 168 }, await fromCard())).rejects.toThrow('disk full')
    expect(await marks()).toEqual([])
  })

  it('a mark that fails takes the value with it', async () => {
    await db.execute("CREATE TRIGGER stop BEFORE INSERT ON sync_state WHEN NEW.key LIKE 'profile.fromHealth.%' BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    await expect(createProfileRepository(db).save({ heightCm: 168 }, await fromCard())).rejects.toThrow('disk full')
    expect(await profile()).toMatchObject({ heightCm: 164 })
    expect(await waiting()).toEqual([])
  })

  it('needs the health agreement for every detail, not only for wheelchair use', async () => {
    await decide(false)
    const refused = await createProfileRepository(db).save({ heightCm: 168 }, await fromCard()).catch((error: unknown) => error)
    expect(healthSaveRefusalOf(refused)).toBe('healthOff')
    expect(await profile()).toMatchObject({ heightCm: 164 })
    expect(await marks()).toEqual([])
  })

  it('after an erase since the card was read: neither the value nor the mark', async () => {
    const before = await readHealthEraseCount(db)
    await eraseHealthData(db, { at: '2027-01-02T08:00:00.000Z', serverErasePending: false })
    await expect(createProfileRepository(db).save({ wheelchair: true }, await fromCard(before))).rejects.toMatchObject({ code: 'healthErased' })
    expect(await profile()).toMatchObject({ wheelchair: null })
    expect(await marks()).toEqual([])
  })

  it('an answer that was typed leaves no mark', async () => {
    await createProfileRepository(db).save({ heightCm: 168 }, { ...(await fromCard()), isFromHealthApp: false })
    expect(await marks()).toEqual([])
  })
})

describe('"Don\'t save"', () => {
  it('leaves the same mark as "Save", and nothing else', async () => {
    await noteProfileDetailNotSaved(db, 'heightCm', await guard())
    expect(await marks()).toEqual([{ key: 'profile.fromHealth.heightCm', value: 'answered' }])
    expect(await profile()).toMatchObject({ heightCm: 164 })
    expect(await waiting()).toEqual([])
  })

  it('leaves no mark after an erase, and none without the agreement', async () => {
    const before = await readHealthEraseCount(db)
    await eraseHealthData(db, { at: '2027-01-02T08:00:00.000Z', serverErasePending: false })
    await expect(noteProfileDetailNotSaved(db, 'heightCm', await guard(before))).rejects.toMatchObject({ code: 'healthErased' })
    await decide(false)
    await expect(noteProfileDetailNotSaved(db, 'heightCm', await guard())).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(await marks()).toEqual([])
  })
})

it('"Delete my health information" removes all four marks', async () => {
  for (const detail of profileFromHealthDetails) await noteProfileDetailNotSaved(db, detail, await guard())
  expect(await readAnsweredProfileDetails(db)).toEqual(['birthYear', 'sex', 'heightCm', 'wheelchair'])
  await eraseHealthData(db, { at: '2027-01-02T08:00:00.000Z', serverErasePending: false })
  expect(await marks()).toEqual([])
})

it('turning health information off keeps the marks', async () => {
  await noteProfileDetailNotSaved(db, 'sex', await guard())
  await decide(false)
  expect(await readAnsweredProfileDetails(db)).toEqual(['sex'])
  expect(profileFromHealthKey('sex')).toBe('profile.fromHealth.sex')
})
