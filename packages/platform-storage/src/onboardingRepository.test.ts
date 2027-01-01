import { beforeEach, describe, expect, it } from 'vitest'
import { migrations } from './consts/migrations'
import { createOnboardingRepository, toConsentSyncRecord } from './onboardingRepository'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import { createSyncStateRepository } from './syncStateRepository'
import type { OnboardingRepository } from './onboardingRepository'
import { createProfileRepository } from './profileRepository'
import { runMigrations } from './runMigrations'
import { saveSetupProfile } from '../testing/saveSetupProfile'
import { openMemoryDatabase } from '../testing/testDatabase'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let repository: OnboardingRepository

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  repository = createOnboardingRepository(db)
})

describe('onboarding state', () => {
  it('is empty before the first save', async () => {
    expect(await repository.loadState()).toBeNull()
  })

  it('keeps one row and returns the latest save', async () => {
    await repository.saveState({ currentStep: 'welcome', answers: '{"a":1}', completedAt: null, updatedAt: 't1' })
    await repository.saveState({ currentStep: 'tobacco', answers: '{"a":2}', completedAt: null, updatedAt: 't2' })

    expect(await repository.loadState()).toEqual({
      currentStep: 'tobacco',
      answers: '{"a":2}',
      completedAt: null,
      updatedAt: 't2',
    })
    expect(await db.getFirst('SELECT count(*) AS rows FROM onboarding_state')).toEqual({ rows: 1 })
  })

  it('stores the completion time', async () => {
    await repository.saveState({ currentStep: 'save', answers: '{}', completedAt: 'done-at', updatedAt: 't' })

    expect((await repository.loadState())?.completedAt).toBe('done-at')
  })
})

const profile = {
  id: '0a000000-0000-4000-8000-000000000001',
  birthYear: 1962,
  sex: 'female' as const,
  heightCm: 164,
  wheelchair: false,
  region: 'AZ',
  language: 'az',
  hideWeight: true,
}

it('a review day that cannot be stored fails the whole save: setup is not finished', async () => {
  let ids = 0
  const newId = () => `0b000000-0000-4000-8000-00000000000${(ids += 1)}`
  const save = () =>
    repository.saveState(
      { currentStep: 'save', answers: '{}', completedAt: 'done-at', updatedAt: '2026-12-26T10:00:00.000Z' },
      { setupProfile: { profile, keepsHealthAnswers: false }, reviewDay: { entry: { fromDay: '2026-12-28', day: 'mon' }, newId } },
    )
  await db.execute("CREATE TRIGGER full BEFORE INSERT ON review_days BEGIN SELECT RAISE(ABORT, 'disk full'); END;")
  await expect(save()).rejects.toThrow('disk full')
  expect(await repository.loadState()).toBeNull()
  expect(await createProfileRepository(db).load()).toBeNull()

  await db.execute('DROP TRIGGER full')
  await save()
  expect((await repository.loadState())?.completedAt).toBe('done-at')
  const waiting = (await createSyncOutboxRepository(db).peek(10)).map(({ table, record }) => ({ table, record }))
  expect(waiting).toContainEqual({ table: 'review_days', record: expect.objectContaining({ fromDay: '2026-12-28', day: 'mon' }) })
})

const healthGrant = (id: string, recordedAt: string) => ({ id, purpose: 'healthProcessing', version: '2026-11-29-eu', granted: true, recordedAt })

describe('a health answer of setup (RF-248)', () => {
  const state = { currentStep: 'alcohol', answers: '{"alcohol":"yes"}', completedAt: null, updatedAt: 't' }

  it('is saved with the health-data consent, and refused as a whole without it', async () => {
    await expect(repository.saveState(state, { needsHealthConsent: true })).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(await repository.loadState()).toBeNull()
    await repository.recordConsent(healthGrant('c1', '2026-11-29T10:00:00.000Z'))
    await repository.saveState(state, { needsHealthConsent: true })
    expect(await repository.loadState()).toEqual(state)
  })

  it('follows the app\'s own rule for a consent that counts', async () => {
    await repository.recordConsent(healthGrant('c1', '2026-11-29T10:00:00.000Z'))
    const strict = createOnboardingRepository(db, { checkHealthAgreement: async () => 'agreementNeeded' })
    await expect(strict.saveState(state, { needsHealthConsent: true })).rejects.toMatchObject({ code: 'healthConsentRequired' })
    await strict.saveState(state)
    expect(await strict.loadState()).toEqual(state)
  })

  describe('after a "no", or without an answer', () => {
    const clear = () => '{"alcohol":null}'
    const answers = async () => (await repository.loadState())?.answers
    const decide = (granted: boolean, hour: number) => repository.recordConsent({ ...healthGrant(`c${hour}`, `2026-11-29T${hour}:00:00.000Z`), granted })

    it('the answers of an unfinished setup are cleared; after a "yes", also one that no longer counts, they stay', async () => {
      await repository.clearRefusedSetupAnswers(clear)
      expect(await repository.loadState()).toBeNull()
      await repository.saveState(state)
      await decide(true, 10)
      await createOnboardingRepository(db, { isHealthConsentOn: async () => false }).clearRefusedSetupAnswers(clear)
      expect(await answers()).toBe(state.answers)
      await decide(false, 11)
      await repository.clearRefusedSetupAnswers(clear)
      expect(await repository.loadState()).toEqual({ ...state, answers: clear() })
    })

    describe('which "no" clears', () => {
      const given = (hour: number) => repository.saveState({ ...state, answers: `{"at":${hour}}` }, { needsHealthConsent: true })
      const isCleared = async () => ({ isCleared: await repository.clearRefusedSetupAnswers(clear), answers: await answers() })
      // From another phone: with its own time, also one from before (a decision made here always comes last).
      const learn = (granted: boolean, hour: number) =>
        db.run('INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [
          `learned-${hour}`, 'healthProcessing', '2026-11-29-eu', granted ? 1 : 0, ...Array.from({ length: 2 }, () => `2026-11-29T${String(hour).padStart(2, '0')}:00:00.000Z`),
        ])
      const kept = { isCleared: false, answers: '{"at":10}' }
      const gone = { isCleared: true, answers: clear() }

      it.each([
        ['a "no" from before the "yes" they were given under', [[false, 9]], kept],
        ['a "no" at the same time', [[false, 10], [true, 12]], gone],
        ['a "no" and then a "yes"', [[false, 11], [true, 12]], gone],
        ['another "yes"', [[true, 12]], kept],
      ] as const)('%s', async (_name, decisions, expected) => {
        await decide(true, 10)
        await given(10)
        for (const [granted, hour] of decisions) await learn(granted, hour)
        expect(await repository.keepsSetupHealthAnswers()).toBe(!expected.isCleared)
        expect(await isCleared()).toEqual(expected)
        // Handled now.
        expect(await repository.keepsSetupHealthAnswers()).toBe(true)
        expect(await isCleared()).toEqual({ ...expected, isCleared: false })
      })

      it('a "no" between two "yes" that is learned after answers under both', async () => {
        await decide(true, 10)
        await given(10)
        await decide(true, 12)
        await given(12)
        await learn(false, 11)
        expect(await isCleared()).toEqual(gone)
      })

      it('is not handled when clearing fails, and no health answer is stored before it is', async () => {
        await decide(true, 10)
        await given(10)
        await decide(false, 11)
        await decide(true, 12)
        const failing = () => {
          throw new Error('not cleared')
        }
        await expect(repository.clearRefusedSetupAnswers(failing)).rejects.toThrow('not cleared')
        expect(await repository.keepsSetupHealthAnswers()).toBe(false)
        await expect(given(12)).rejects.toMatchObject({ code: 'healthConsentRequired' })
        expect(await isCleared()).toEqual(gone)
        await given(12)
        expect(await isCleared()).toEqual({ isCleared: false, answers: '{"at":12}' })
      })

      it('a "yes" the server later marked "order unknown" counts as a "no"', async () => {
        await decide(true, 10)
        await given(10)
        await decide(true, 12)
        await db.run("UPDATE consents SET order_unknown_with = 'x' WHERE id = 'c10'")
        expect(await isCleared()).toEqual(gone)
      })
    })

    it('those of a finished setup stay (decision 51)', async () => {
      await repository.saveState({ ...state, completedAt: 't' })
      await repository.clearRefusedSetupAnswers(clear)
      expect(await answers()).toBe(state.answers)
    })

    it('a "no" stored here clears them in the same step, or neither happens', async () => {
      const no = { granted: false, market: 'uk', version: '1.0-uk', language: 'en', recordedAt: '2026-11-29T11:00:00.000Z', newId: () => '00000000-0000-4000-8000-000000000001' } as const
      await repository.saveState(state)
      await decide(true, 10)
      const failing = () => {
        throw new Error('not cleared')
      }
      await expect(repository.recordHealthDecision(no, { clearSetupAnswers: failing })).rejects.toThrow('not cleared')
      expect(await repository.hasHealthConsent()).toBe(true)
      await repository.recordHealthDecision(no, { clearSetupAnswers: clear })
      expect(await repository.hasHealthConsent()).toBe(false)
      expect(await answers()).toBe(clear())
    })

    describe('finishing setup stores the profile and the finished state together, or neither', () => {
      const setupProfile = { profile: { ...profile, wheelchair: false }, keepsHealthAnswers: true }
      const wheelchairs = () => db.getAll('SELECT wheelchair FROM profile')

      it('after a "no" in the meantime: neither', async () => {
        await expect(repository.saveState(state, { setupProfile })).rejects.toMatchObject({ code: 'healthConsentRequired' })
        expect(await repository.loadState()).toBeNull()
        expect(await wheelchairs()).toEqual([])
      })

      it('after a "yes" that no longer counts: both', async () => {
        await decide(true, 10)
        await createOnboardingRepository(db, { isHealthConsentOn: async () => false }).saveState(state, { setupProfile })
        expect(await repository.loadState()).toEqual(state)
        expect(await wheelchairs()).toEqual([{ wheelchair: 0 }])
      })

      it('a failure after the profile takes the profile and its queued upload back too', async () => {
        await decide(true, 10)
        await saveSetupProfile(repository, { ...profile, wheelchair: null }, '2026-11-29T09:00:00.000Z')
        await createProfileRepository(db).settleOnboardingCopy()
        const before = { state: await repository.loadState(), rows: await db.getAll('SELECT * FROM profile'), queue: await db.getAll('SELECT * FROM sync_outbox') }
        const failing = createOnboardingRepository(db, {
          onRecordChanged: () => {
            throw new Error('not saved')
          },
        })
        await expect(failing.saveState(state, { setupProfile })).rejects.toThrow('not saved')
        expect({ state: await repository.loadState(), rows: await db.getAll('SELECT * FROM profile'), queue: await db.getAll('SELECT * FROM sync_outbox') }).toEqual(before)
      })
    })
  })
})

describe('consents', () => {
  it('returns null when the user was never asked', async () => {
    expect(await repository.latestConsent('healthProcessing')).toBeNull()
  })

  it('keeps every decision and returns the latest one', async () => {
    await repository.recordConsent({ id: 'c1', purpose: 'healthProcessing', version: 'v1-eu', granted: true, recordedAt: '2026-11-29T10:00:00.000Z' })
    await repository.recordConsent({ id: 'c2', purpose: 'healthProcessing', version: 'v1-eu', granted: false, recordedAt: '2026-11-29T10:05:00.000Z' })
    await repository.recordConsent({ id: 'c3', purpose: 'other', version: 'v1', granted: true, recordedAt: '2026-11-29T10:06:00.000Z' })

    expect(await repository.latestConsent('healthProcessing')).toEqual({
      id: 'c2',
      purpose: 'healthProcessing',
      version: 'v1-eu',
      granted: false,
      recordedAt: '2026-11-29T10:05:00.000Z',
      deviceId: await createSyncStateRepository(db).deviceId(() => 'not used'),
      language: null,
      phoneDecidedAt: '2026-11-29T10:05:00.000Z',
      madeAfter: null,
      orderUnknownWith: null,
    })
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 3 })
  })

  it('queues each decision for the server as an insert into consents, in the wire shape', async () => {
    await repository.recordConsent(healthGrant('h1', '2026-11-30T08:00:00.000Z'))
    await repository.recordConsent({
      id: 'c1',
      purpose: 'aiLogging',
      version: '1.0-az',
      granted: true,
      recordedAt: '2026-11-30T09:00:00.000Z',
      deviceId: 'phone-1',
    })
    await repository.recordConsent({ id: 'c2', purpose: 'productImprovement', version: '1.0-az', granted: false, recordedAt: '2026-11-30T09:05:00.000Z' })

    const outbox = (await createSyncOutboxRepository(db).peek(10)).slice(1)
    expect(outbox.map(({ table, id, operation }) => ({ table, id, operation }))).toEqual([
      { table: 'consents', id: 'c1', operation: 'insert' },
      { table: 'consents', id: 'c2', operation: 'insert' },
    ])
    expect(outbox[0]?.record).toEqual({
      id: 'c1',
      updatedAt: '2026-11-30T09:00:00.000Z',
      deleted: false,
      deviceId: 'phone-1',
      purpose: 'ai_logging',
      item: null,
      consentVersion: '1.0-az',
      granted: true,
      decidedAt: '2026-11-30T09:00:00.000Z',
      language: null,
      phoneDecidedAt: '2026-11-30T09:00:00.000Z',
      madeAfter: null,
    })
    expect(outbox[1]?.record).toMatchObject({ granted: false, deviceId: await createSyncStateRepository(db).deviceId(() => 'not used') })
    expect(await db.getFirst('SELECT device_id FROM consents WHERE id = ?', ['c1'])).toEqual({ device_id: 'phone-1' })
  })

  it('maps every camelCase purpose to the server name', () => {
    const base = { id: 'x', version: 'v', granted: true, recordedAt: 't' }
    expect(toConsentSyncRecord({ ...base, purpose: 'healthProcessing' }).purpose).toBe('health_processing')
    expect(toConsentSyncRecord({ ...base, purpose: 'productImprovement' }).purpose).toBe('product_improvement')
    expect(toConsentSyncRecord({ ...base, purpose: 'account' }).purpose).toBe('account')
  })

  it('stores neither the row nor the outbox entry when the write fails', async () => {
    await repository.recordConsent({ id: 'dup', purpose: 'aiLogging', version: '1.0-en', granted: false, recordedAt: 't1' })
    await expect(
      repository.recordConsent({ id: 'dup', purpose: 'aiLogging', version: '1.0-en', granted: false, recordedAt: 't2' }),
    ).rejects.toThrow()

    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 1 })
    expect((await createSyncOutboxRepository(db).peek(10)).map((entry) => entry.record.granted)).toEqual([false])
  })

  it('rejects a consent row without a version', async () => {
    await expect(
      db.run("INSERT INTO consents (id, purpose, granted, recorded_at, updated_at) VALUES ('x', 'p', 1, 't', 't')"),
    ).rejects.toThrow()
  })
})

describe('profile', () => {
  it('inserts, then updates the same row', async () => {
    await repository.recordConsent(healthGrant('c1', '2026-11-29T10:00:00.000Z'))
    await saveSetupProfile(repository, profile, 't1')
    await saveSetupProfile(repository, { ...profile, birthYear: 1963, wheelchair: null }, 't2')

    expect(await db.getAll('SELECT id, birth_year, sex, height_cm, wheelchair, hide_weight, updated_at FROM profile')).toEqual([
      { id: profile.id, birth_year: 1963, sex: 'female', height_cm: 164, wheelchair: null, hide_weight: 1, updated_at: 't2' },
    ])
  })

  it('gives the old fixed id a uuid the server can take (RF-89), and keeps one row', async () => {
    await saveSetupProfile(repository, { ...profile, id: 'local-profile' }, 't1')
    await saveSetupProfile(repository, { ...profile, id: 'local-profile', heightCm: 165 }, 't2')

    const rows = await db.getAll<{ id: string; height_cm: number }>('SELECT id, height_cm FROM profile')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(rows[0]?.height_cm).toBe(165)
  })
})
