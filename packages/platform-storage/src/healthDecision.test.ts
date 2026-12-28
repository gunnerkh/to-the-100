import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createConsentSyncRepository, type HealthDecisionInput } from './consents'
import { migrations } from './consts/migrations'
import { eraseHealthData } from './healthErase'
import { readHealthConsentFacts, storeConsentFloors } from './healthConsentFacts'
import { createOnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'
import { createUserSettingsRepository } from './userSettingsRepository'

// RF-127 (architecture 13.4, phone items 2-4).

let db: SqlDatabase
let ids: number

const newId = () => `00000000-0000-4000-8000-00000000000${(ids += 1)}`
const answer = (overrides: Partial<HealthDecisionInput> = {}): HealthDecisionInput => ({
  granted: true,
  version: '0.1-uk',
  market: 'uk',
  language: 'en',
  recordedAt: '2026-12-22T09:00:00.000Z',
  newId,
  ...overrides,
})
const queued = async () => (await createSyncOutboxRepository(db).peek(20)).map(({ table, record }) => ({ table, record }))

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('saveConsentMarket (RF-130)', () => {
  it('saves and queues the country with no answer; the same one again queues nothing', async () => {
    const repository = createOnboardingRepository(db)
    await repository.recordHealthDecision(answer())
    const before = await queued()
    const options = { updatedAt: '2026-12-23T09:00:00.000Z', newId, deviceId: 'd1' }
    await repository.saveConsentMarket('uk', options)
    expect(await queued()).toEqual(before)

    await repository.saveConsentMarket('jp', options)
    expect(await createUserSettingsRepository(db).getConsentMarket()).toBe('jp')
    expect(await repository.latestConsent('healthProcessing')).toMatchObject({ version: '0.1-uk', granted: true })
    expect((await queued()).filter(({ table }) => table === 'user_settings').at(-1)?.record).toMatchObject({ consentMarket: 'jp', deviceId: 'd1' })
  })
})

describe('recordHealthDecision', () => {
  it('saves the market with the answer and its language, and queues both', async () => {
    const repository = createOnboardingRepository(db)
    await repository.recordHealthDecision(answer())

    expect(await createUserSettingsRepository(db).getConsentMarket()).toBe('uk')
    expect(await repository.latestConsent('healthProcessing')).toMatchObject({ granted: true, version: '0.1-uk', language: 'en' })
    expect(await queued()).toEqual([
      { table: 'user_settings', record: expect.objectContaining({ consentMarket: 'uk' }) },
      { table: 'consents', record: expect.objectContaining({ purpose: 'health_processing', consentVersion: '0.1-uk', language: 'en' }) },
    ])
  })

  it('stores neither when the decision cannot be stored', async () => {
    const existing = answer()
    await createOnboardingRepository(db).recordHealthDecision(existing)
    // The same consent id again breaks the insert, after the market was changed in the transaction.
    const clash = { ...answer({ market: 'jp', version: '0.1-jp', language: 'ja' }), newId: () => '00000000-0000-4000-8000-000000000002' }
    await expect(createOnboardingRepository(db).recordHealthDecision(clash)).rejects.toThrow()

    expect(await createUserSettingsRepository(db).getConsentMarket()).toBe('uk')
    expect(await queued()).toHaveLength(2)
  })

  it('a "no" saves the market too, and takes AI logging with it', async () => {
    const repository = createOnboardingRepository(db)
    await repository.recordHealthDecision(answer())
    await repository.recordConsent({ id: 'ai', purpose: 'aiLogging', version: '1.0-en', granted: true, recordedAt: '2026-12-22T09:01:00.000Z' })

    const no = answer({ granted: false, market: 'jp', version: '0.1-jp', language: 'ja', recordedAt: '2026-12-22T09:02:00.000Z' })
    expect(await repository.recordHealthDecision(no)).toEqual({ aiWithdrawn: true })
    expect(await createUserSettingsRepository(db).getConsentMarket()).toBe('jp')
    expect(await repository.latestConsent('healthProcessing')).toMatchObject({ granted: false, version: '0.1-jp', language: 'ja' })
    expect(await repository.latestConsent('aiLogging')).toMatchObject({ granted: false })
  })

  it('skips a repeated answer only when asked to, and never a "yes" that stopped counting', async () => {
    let isOn = true
    const repository = createOnboardingRepository(db, { isHealthConsentOn: async () => isOn })
    const rows = async () => (await db.getFirst<{ rows: number }>('SELECT count(*) AS rows FROM consents'))?.rows
    await repository.recordHealthDecision(answer({ skipsRepeat: true }))
    await repository.recordHealthDecision(answer({ skipsRepeat: true }))
    expect(await rows()).toBe(1)
    await repository.recordHealthDecision(answer({ skipsRepeat: true, version: '1.0-uk' }))
    expect(await rows()).toBe(2)
    isOn = false
    await repository.recordHealthDecision(answer({ skipsRepeat: true, version: '1.0-uk' }))
    expect(await rows()).toBe(3)
  })
})

describe('AI logging follows the version rules given by the app', () => {
  it('a health "yes" that no longer counts refuses an AI grant and pauses the one given before (C7)', async () => {
    let isOn = true
    const repository = createOnboardingRepository(db, { isHealthConsentOn: async () => isOn })
    await repository.recordHealthDecision(answer())
    const ai = { id: 'ai', purpose: 'aiLogging', version: '1.0-en', granted: true, recordedAt: '2026-12-22T09:01:00.000Z' }
    await repository.recordConsent(ai)

    isOn = false
    expect(await repository.hasHealthConsent()).toBe(false)
    expect(await repository.aiLoggingConsent()).toMatchObject({ granted: false })
    await expect(repository.recordConsent({ ...ai, id: 'ai-2' })).rejects.toMatchObject({ code: 'healthConsentRequired' })

    isOn = true
    expect(await repository.aiLoggingConsent()).toMatchObject({ id: 'ai', granted: true })
  })
})

describe('the language of a decision', () => {
  it('migration 18 keeps the rows stored before it, without a language', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.filter(({ version }) => version < 18))
    await old.run(
      `INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('c1', 'healthProcessing', '2026-11-29-eu', 1, 't', 't')`,
    )
    await runMigrations(old, migrations)
    expect(await old.getFirst('SELECT version, granted, language FROM consents')).toEqual({ version: '2026-11-29-eu', granted: 1, language: null })
    await expect(old.run("UPDATE consents SET language = 'fr'")).rejects.toThrow()
  })

  it('is kept from another phone', async () => {
    await createConsentSyncRepository(db).putSyncRecords([
      { id: 'p1', updatedAt: '2026-12-22T09:00:00Z', deleted: false, deviceId: 'b', purpose: 'health_processing', item: null, consentVersion: '1.0-az', granted: true, decidedAt: '2026-12-22T09:00:00Z', language: 'az', phoneDecidedAt: null, madeAfter: null },
    ])
    expect(await createOnboardingRepository(db).latestConsent('healthProcessing')).toMatchObject({ version: '1.0-az', language: 'az' })
  })
})

describe('readHealthConsentFacts', () => {
  it('is empty on a new install', async () => {
    expect(await readHealthConsentFacts(db)).toEqual({ latest: null, market: null, fetchedFloors: {} })
  })

  it('reads the latest decision, the saved market and the last floors; a health erase keeps them', async () => {
    await createOnboardingRepository(db).recordHealthDecision(answer())
    await createOnboardingRepository(db).recordHealthDecision(answer({ granted: false, recordedAt: '2026-12-22T09:05:00.000Z' }))
    expect(await storeConsentFloors(db, { uk: 1, eu: 2 })).toBe(true)
    expect(await storeConsentFloors(db, { uk: 1 })).toBe(false)
    expect(await storeConsentFloors(db, { uk: 0 })).toBe(true)

    const facts = { latest: { granted: false, version: '0.1-uk' }, market: 'uk', fetchedFloors: { uk: 0, eu: 2 } }
    expect(await readHealthConsentFacts(db)).toEqual(facts)
    await eraseHealthData(db, { at: '2026-12-22T10:00:00.000Z', serverErasePending: false })
    expect(await readHealthConsentFacts(db)).toEqual(facts)
  })
})
