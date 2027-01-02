import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createConsentSyncRepository, healthConsentPurpose, readHealthDecisions, type ConsentSyncRepository } from './consents'
import { migrations } from './consts/migrations'
import { readFirstScoreMark, storeFirstScoreMark } from './firstScoreMark'
import { createOnboardingRepository, type OnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { StorageError } from './StorageError'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import type { ConsentSyncRecord, SqlDatabase } from './types'

let db: SqlDatabase
let consents: OnboardingRepository
let sync: ConsentSyncRepository
let outbox: SyncOutboxRepository
let ids = 0
const newId = () => `new-${(ids += 1)}`

const decision = (id: string, purpose: string, granted: boolean, recordedAt: string, version = purpose === 'aiLogging' ? '1.0-en' : '2026-11-29-eu') => ({
  id,
  purpose,
  version,
  granted,
  recordedAt,
})

const pulled = (overrides: Partial<ConsentSyncRecord>): ConsentSyncRecord => ({
  id: 'p1',
  updatedAt: '2026-11-30T09:00:01.123456+00:00',
  deleted: false,
  deviceId: 'phone-b',
  purpose: 'health_processing',
  item: null,
  consentVersion: '2026-11-29-eu',
  granted: true,
  decidedAt: '2026-11-30T09:00:00.000000+00:00',
  language: null,
  phoneDecidedAt: null,
  madeAfter: null,
  ...overrides,
})

const errorCode = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return error instanceof StorageError ? error.code : 'other'
  }
  return 'none'
}

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  consents = createOnboardingRepository(db)
  sync = createConsentSyncRepository(db)
  outbox = createSyncOutboxRepository(db)
})

describe('every answer to the health agreement', () => {
  const answer = (day: string, granted: boolean, version = '2026-11-29-eu') =>
    consents.recordConsent({ id: `h${day}`, purpose: healthConsentPurpose, version, granted, recordedAt: `${day}T09:00:00.000Z` })
  const fromAccount = (day: string, granted: boolean, overrides: Partial<ConsentSyncRecord> = {}) => pulled({ id: `p${day}`, decidedAt: `${day}T09:00:00.000Z`, granted, ...overrides })
  const known = async () => (await readHealthDecisions(db)).map(({ decidedAt, isOn }) => `${decidedAt.slice(0, 10)} ${isOn ? 'yes' : 'no'}`)

  it('oldest first, with each pause, and none is lost when a text changes', async () => {
    expect(await known()).toEqual([])
    await answer('2026-12-01', true)
    await answer('2026-12-05', false)
    await answer('2026-12-09', true, '2026-12-08-eu')
    await answer('2026-12-12', false, '2026-12-08-eu')
    await answer('2026-12-20', true, '2026-12-08-eu')
    expect(await known()).toEqual(['2026-12-01 yes', '2026-12-05 no', '2026-12-09 yes', '2026-12-12 no', '2026-12-20 yes'])
  })

  it('a download puts the answers of another phone in their place, in any order', async () => {
    await answer('2026-12-01', true)
    await answer('2026-12-20', true)
    await sync.putSyncRecords([fromAccount('2026-12-12', false), fromAccount('2026-12-05', false)])
    await sync.putSyncRecords([fromAccount('2026-12-09', true)])
    expect(await known()).toEqual(['2026-12-01 yes', '2026-12-05 no', '2026-12-09 yes', '2026-12-12 no', '2026-12-20 yes'])
  })

  it('a "yes" whose order is not known does not count, and at the same time the "no" comes last', async () => {
    await sync.putSyncRecords([fromAccount('2026-12-01', true, { orderUnknownWith: 'x' }), fromAccount('2026-12-05', false, { id: 'no' }), fromAccount('2026-12-05', true, { id: 'yes' })])
    expect(await known()).toEqual(['2026-12-01 no', '2026-12-05 yes', '2026-12-05 no'])
  })

  it('leaves out the answers about AI reading', async () => {
    await answer('2026-12-01', true)
    await consents.recordConsent(decision('ai', 'aiLogging', true, '2026-12-02T09:00:00.000Z'))
    expect(await known()).toEqual(['2026-12-01 yes'])
  })
})

describe('decision 44: AI logging needs the health-data consent first', () => {
  it('refuses an AI grant without a health-data consent: nothing saved, nothing queued', async () => {
    expect(await consents.hasHealthConsent()).toBe(false)
    expect(await errorCode(consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T09:00:00.000Z')))).toBe('healthConsentRequired')

    expect(await consents.latestConsent('aiLogging')).toBeNull()
    expect(await outbox.size()).toBe(0)
  })

  it('refuses an AI grant after the health-data consent was declined', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', false, '2026-11-30T08:00:00.000Z'))
    expect(await errorCode(consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T09:00:00.000Z')))).toBe('healthConsentRequired')
  })

  it('accepts an AI decline without a health-data consent', async () => {
    await consents.recordConsent(decision('a1', 'aiLogging', false, '2026-11-30T09:00:00.000Z'))
    expect(await consents.latestConsent('aiLogging')).toMatchObject({ granted: false })
  })

  it('accepts health then AI, queued in that order', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T09:00:00.000Z'))
    await consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T09:00:00.000Z'))

    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'a1', granted: true })
    expect((await outbox.peek(10)).map((entry) => entry.record.purpose)).toEqual(['health_processing', 'ai_logging'])
  })

  it('an AI grant saved before decision 44 without a health-data consent never counts, even after health is granted', async () => {
    // Written directly, as an app version before this change could.
    await db.run(
      "INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('old', 'aiLogging', '1.0-en', 1, '2026-11-30T07:00:00.000Z', '2026-11-30T07:00:00.000Z')",
    )
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))

    expect(await consents.latestConsent('aiLogging')).toMatchObject({ id: 'old', granted: true })
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'old', granted: false })
  })
})

describe('withdrawing the health-data consent withdraws AI logging (Dr. Fatima, 30 Nov 2026)', () => {
  beforeEach(async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))
    await consents.recordConsent({ ...decision('a1', 'aiLogging', true, '2026-11-30T08:01:00.000Z', '1.2-az'), language: 'ja' })
    await outbox.discard([
      { table: 'consents', id: 'h1' },
      { table: 'consents', id: 'a1' },
    ])
  })

  it('records health "no" and AI "no" together, with the version and language of the AI text, queued health first', async () => {
    const result = await consents.withdrawHealthConsent({ version: '2026-11-29-az', recordedAt: '2026-11-30T10:00:00.000Z', deviceId: 'phone-a', newId })

    expect(result).toEqual({ aiWithdrawn: true })
    expect(await consents.hasHealthConsent()).toBe(false)
    expect(await consents.latestConsent('aiLogging')).toMatchObject({ id: 'new-2', granted: false, version: '1.2-az', language: 'ja', deviceId: 'phone-a' })
    expect((await outbox.peek(10)).map(({ id, operation, record }) => ({ id, operation, purpose: record.purpose, granted: record.granted }))).toEqual([
      { id: 'new-1', operation: 'insert', purpose: 'health_processing', granted: false },
      { id: 'new-2', operation: 'insert', purpose: 'ai_logging', granted: false },
    ])
    // History is kept.
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 4 })
  })

  it('records only the health "no" when AI logging is already off', async () => {
    await consents.recordConsent(decision('a2', 'aiLogging', false, '2026-11-30T09:00:00.000Z'))
    await outbox.discard([{ table: 'consents', id: 'a2' }])

    expect(await consents.withdrawHealthConsent({ version: 'v', recordedAt: '2026-11-30T10:00:00.000Z', newId })).toEqual({ aiWithdrawn: false })
    expect((await outbox.peek(10)).map((entry) => entry.record.purpose)).toEqual(['health_processing'])
  })

  it('refuses a plain health "no" while AI logging is on, so the cascade cannot be skipped', async () => {
    expect(await errorCode(consents.recordConsent(decision('h2', 'healthProcessing', false, '2026-11-30T10:00:00.000Z')))).toBe('aiWithdrawalRequired')
    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await outbox.size()).toBe(0)
  })

  it('turning health back on does not bring AI logging back', async () => {
    await consents.withdrawHealthConsent({ version: 'v', recordedAt: '2026-11-30T10:00:00.000Z', newId })
    await consents.recordConsent(decision('h3', 'healthProcessing', true, '2026-11-30T11:00:00.000Z'))

    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await consents.aiLoggingConsent()).toMatchObject({ granted: false })
  })

  it('rolls both rows back when one fails', async () => {
    await db.run(
      "INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('taken', 'x', 'v', 1, 't', 't')",
    )
    const ids = ['fresh', 'taken']
    await expect(consents.withdrawHealthConsent({ version: 'v', recordedAt: '2026-11-30T10:00:00.000Z', newId: () => ids.shift() ?? 'x' })).rejects.toThrow()

    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await consents.latestConsent('aiLogging')).toMatchObject({ id: 'a1', granted: true })
    expect(await outbox.size()).toBe(0)
  })
})

describe('consent pull (append-only history)', () => {
  it('adds pulled decisions as history in the phone form, without queueing them', async () => {
    await sync.putSyncRecords([
      pulled({ id: 'p2', purpose: 'ai_logging', consentVersion: '1.0-ja', decidedAt: '2026-11-30T09:05:00.5+00:00' }),
      pulled({ id: 'p1' }),
    ])

    expect(await consents.latestConsent('healthProcessing')).toEqual({
      id: 'p1',
      purpose: 'healthProcessing',
      version: '2026-11-29-eu',
      granted: true,
      recordedAt: '2026-11-30T09:00:00.000Z',
      deviceId: 'phone-b',
      language: null,
      phoneDecidedAt: null,
      madeAfter: null,
      orderUnknownWith: null,
    })
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'p2', granted: true, recordedAt: '2026-11-30T09:05:00.500Z' })
    expect(await outbox.size()).toBe(0)
    expect((await sync.getSyncRecords(['p1'])).get('p1')).toMatchObject({ purpose: 'health_processing', updatedAt: '2026-11-30T09:00:01.123456+00:00' })
  })

  it('a newer decision from another phone wins; an older one is kept as history only', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))
    await consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T08:01:00.000Z'))

    await sync.putSyncRecords([pulled({ id: 'old', purpose: 'ai_logging', granted: false, consentVersion: '1.0-en', decidedAt: '2026-11-30T07:00:00+00:00' })])
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'a1', granted: true })

    await sync.putSyncRecords([pulled({ id: 'newer', purpose: 'ai_logging', granted: false, consentVersion: '1.0-en', decidedAt: '2026-11-30T09:00:00+00:00' })])
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'newer', granted: false })
    expect(await db.getFirst('SELECT count(*) AS rows FROM consents')).toEqual({ rows: 4 })
  })

  it('AI logging stays off after a health "no" and a later "yes" from a phone that didn\'t know the AI grant (RF-152)', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))
    await consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T08:01:00.000Z'))
    await sync.putSyncRecords([
      pulled({ id: 'no', granted: false, decidedAt: '2026-11-30T09:00:00+00:00' }),
      pulled({ id: 'yes', decidedAt: '2026-11-30T10:00:00+00:00' }),
    ])
    expect(await consents.hasHealthConsent()).toBe(true)
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'a1', granted: false })

    await consents.recordConsent(decision('a2', 'aiLogging', true, '2026-11-30T11:00:00.000Z'))
    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'a2', granted: true })
  })

  it('never edits the answer of a row already on the phone: only its place in the order', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))
    await sync.putSyncRecords([pulled({ id: 'h1', granted: false, decidedAt: '2026-11-30T12:00:00+00:00' })])

    expect(await consents.latestConsent('healthProcessing')).toMatchObject({ id: 'h1', granted: true, recordedAt: '2026-11-30T12:00:00.000Z' })
  })

  it('decision 44: a pulled AI grant without a health-data grant at that time is not stored', async () => {
    await sync.putSyncRecords([
      pulled({ id: 'ai-early', purpose: 'ai_logging', consentVersion: '1.0-en', decidedAt: '2026-11-30T08:00:00+00:00' }),
      pulled({ id: 'h-later', decidedAt: '2026-11-30T09:00:00+00:00' }),
    ])

    expect(await sync.listIds()).toEqual(['h-later'])
  })

  it('a health grant and an AI grant made at the same moment are stored health first', async () => {
    await sync.putSyncRecords([
      pulled({ id: 'ai', purpose: 'ai_logging', consentVersion: '1.0-en', decidedAt: '2026-11-30T09:00:00+00:00' }),
      pulled({ id: 'h', decidedAt: '2026-11-30T09:00:00+00:00' }),
    ])

    expect(await consents.aiLoggingConsent()).toMatchObject({ id: 'ai', granted: true })
  })

  it('does not store buddy-sharing rows (item), tombstones or rows without a time', async () => {
    await sync.putSyncRecords([
      pulled({ id: 'buddy', purpose: 'buddy_sharing', item: 'score' }),
      pulled({ id: 'gone', deleted: true }),
      pulled({ id: 'bad', decidedAt: 'not a time' }),
    ])

    expect(await sync.listIds()).toEqual([])
  })

  it('never deletes or removes a decision', async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-11-30T08:00:00.000Z'))
    await sync.markDeleted(['h1'])
    await sync.removeRecords(['h1'])

    expect(await consents.hasHealthConsent()).toBe(true)
  })
})

describe('withdrawing the product-improvement consent clears the queued product events (Dr. Fatima, RF-22 review)', () => {
  const event = (id: string, name: string) => ({ id, updatedAt: '2026-12-01T08:00:00.000Z', deleted: false, deviceId: null, name, occurredAt: '2026-12-01T08:00:00.000Z', appVersion: 'test' })

  beforeEach(async () => {
    await consents.recordConsent(decision('h1', 'healthProcessing', true, '2026-12-01T07:00:00.000Z'))
    await consents.recordConsent(decision('pi1', 'productImprovement', true, '2026-12-01T07:00:00.000Z', '2026-12-01-en'))
    await outbox.enqueue('events', event('e1', 'checkin_completed'), 'insert')
    await outbox.enqueue('events', event('e2', 'sync_change_parked'), 'insert')
    await outbox.enqueue('checkins', { id: 'c1', updatedAt: '2026-12-01T08:00:00.000Z', deleted: false, deviceId: null }, 'insert')
  })

  const queuedTables = async () =>
    (await db.getAll<{ table_name: string }>('SELECT table_name FROM sync_outbox ORDER BY rowid')).map((row) => row.table_name)

  it('deletes every queued event in the same transaction as the "no"; other queued changes and the "no" itself stay', async () => {
    await consents.recordConsent(decision('pi2', 'productImprovement', false, '2026-12-01T09:00:00.000Z', '2026-12-01-en'))

    expect(await queuedTables()).toEqual(['consents', 'consents', 'checkins', 'consents'])
    expect(await consents.latestConsent('productImprovement')).toMatchObject({ id: 'pi2', granted: false })
  })

  it('a later "yes" does not bring the deleted events back', async () => {
    await consents.recordConsent(decision('pi2', 'productImprovement', false, '2026-12-01T09:00:00.000Z', '2026-12-01-en'))
    await consents.recordConsent(decision('pi3', 'productImprovement', true, '2026-12-01T10:00:00.000Z', '2026-12-01-en'))

    expect(await queuedTables()).not.toContain('events')
  })

  it('keeps the events when the "no" cannot be stored', async () => {
    await expect(consents.recordConsent(decision('h1', 'productImprovement', false, '2026-12-01T09:00:00.000Z'))).rejects.toThrow()

    expect((await queuedTables()).filter((table) => table === 'events')).toHaveLength(2)
  })

  it('a grant, or a "no" for another purpose, leaves the events queued', async () => {
    await consents.recordConsent(decision('pi2', 'productImprovement', true, '2026-12-01T09:00:00.000Z', '2026-12-01-en'))
    await consents.recordConsent(decision('a1', 'aiLogging', false, '2026-12-01T09:00:00.000Z'))

    expect((await queuedTables()).filter((table) => table === 'events')).toHaveLength(2)
  })

  it('a "no" pulled from another phone clears them too, unless a newer "yes" is in force', async () => {
    await sync.putSyncRecords([pulled({ id: 'p-old-no', purpose: 'product_improvement', consentVersion: '2026-12-01-en', granted: false, decidedAt: '2026-12-01T06:00:00+00:00' })])
    expect((await queuedTables()).filter((table) => table === 'events')).toHaveLength(2)

    await sync.putSyncRecords([pulled({ id: 'p-no', purpose: 'product_improvement', consentVersion: '2026-12-01-en', granted: false, decidedAt: '2026-12-01T09:00:00+00:00' })])
    expect(await queuedTables()).not.toContain('events')
  })

  it('the "first score seen" mark goes with them: a local "no" or a pulled one; a grant keeps it (RF-100)', async () => {
    await storeFirstScoreMark(db, '2026-12-01')
    await consents.recordConsent(decision('pi2', 'productImprovement', true, '2026-12-01T09:00:00.000Z', '2026-12-01-en'))
    expect(await readFirstScoreMark(db)).toBe('2026-12-01')
    await consents.recordConsent(decision('pi3', 'productImprovement', false, '2026-12-01T10:00:00.000Z', '2026-12-01-en'))
    expect(await readFirstScoreMark(db)).toBeNull()

    await consents.recordConsent(decision('pi4', 'productImprovement', true, '2026-12-01T11:00:00.000Z', '2026-12-01-en'))
    await storeFirstScoreMark(db, '2026-12-01')
    await sync.putSyncRecords([pulled({ id: 'p-no', purpose: 'product_improvement', consentVersion: '2026-12-01-en', granted: false, decidedAt: '2026-12-01T12:00:00+00:00' })])
    expect(await readFirstScoreMark(db)).toBeNull()
  })
})

describe('aiConsentFacts (RF-172)', () => {
  const answerHealth = (granted: boolean, market: 'uk' | 'az', recordedAt: string) =>
    consents.recordHealthDecision({ granted, market, version: `1.0-${market}`, language: 'en', recordedAt, newId })

  it('an answer and a country saved at the same moment are never read half', async () => {
    await answerHealth(true, 'uk', '2026-11-30T09:00:00.000Z')
    await consents.recordConsent(decision('a1', 'aiLogging', true, '2026-11-30T09:01:00.000Z', '1.0-uk'))
    const [during] = await Promise.all([consents.aiConsentFacts(), answerHealth(false, 'az', '2026-11-30T09:02:00.000Z')])
    expect([during.latest?.granted, during.kept?.granted, during.health.market]).toEqual([true, true, 'uk'])
    const after = await consents.aiConsentFacts()
    expect([after.latest?.granted, after.kept?.granted, after.health.market]).toEqual([false, false, 'az'])
  })

  it('never asked, no country: nothing', async () => {
    expect(await consents.aiConsentFacts()).toMatchObject({ latest: null, kept: null, health: { latest: null, market: null } })
  })
})
