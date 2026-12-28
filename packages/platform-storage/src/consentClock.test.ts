import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createConsentSyncRepository, healthConsentPurpose, latestConsentIn, type ConsentSyncRepository, type HealthDecisionInput } from './consents'
import { migrations } from './consts/migrations'
import { readHealthConsentFacts } from './healthConsentFacts'
import { createOnboardingRepository, type OnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { ConsentSyncRecord, SqlDatabase } from './types'

// The latest decision counts, whatever the phone's clock said at an earlier one (RF-225).

const clockAhead = '2026-12-30T09:00:00.000Z'
const now = '2026-12-27T09:00:00.000Z'

let db: SqlDatabase
let consents: OnboardingRepository
let sync: ConsentSyncRepository
let ids: number

const newId = () => `c${(ids += 1)}`
const healthAnswer = (granted: boolean, recordedAt: string): HealthDecisionInput => ({
  granted,
  version: '1.0-eu',
  market: 'eu',
  language: 'en',
  recordedAt,
  newId,
})
const decision = (purpose: string, granted: boolean, recordedAt: string) => ({ id: newId(), purpose, version: '1.0-en', granted, recordedAt })
const fromServer = (overrides: Partial<ConsentSyncRecord>): ConsentSyncRecord => ({
  id: 's1',
  updatedAt: '2026-12-27T09:00:00.5+00:00',
  deleted: false,
  deviceId: 'phone-b',
  purpose: 'health_processing',
  item: null,
  consentVersion: '1.0-eu',
  granted: true,
  decidedAt: '2026-12-27T09:00:00.5+00:00',
  language: 'en',
  phoneDecidedAt: null,
  madeAfter: null,
  ...overrides,
})
// The server's copy of the only decision on this phone, a "no", with the time the server gave it.
const ownDenialAt = async (decidedAt: string) => {
  const [id, ...others] = await sync.listIds()
  if (id === undefined || others.length > 0) throw new Error('expected one decision on this phone')
  return fromServer({ id, granted: false, decidedAt, updatedAt: decidedAt })
}
const storedTimes = async () =>
  (await db.getAll<{ granted: number; recorded_at: string }>('SELECT granted, recorded_at FROM consents ORDER BY recorded_at, granted DESC')).map(
    ({ granted, recorded_at }) => `${granted === 1 ? 'yes' : 'no'} ${recorded_at}`,
  )
const isHealthOn = async () => (await readHealthConsentFacts(db)).latest?.granted

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  consents = createOnboardingRepository(db)
  sync = createConsentSyncRepository(db)
})

describe('a decision after one made while the clock was ahead', () => {
  it('counts when health is withdrawn in Settings', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: now, newId })
    expect(await isHealthOn()).toBe(false)
  })

  it('counts when the answer is given on the health text', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    await consents.recordHealthDecision(healthAnswer(false, now))
    expect(await isHealthOn()).toBe(false)
    await consents.recordHealthDecision(healthAnswer(true, now))
    expect(await isHealthOn()).toBe(true)
  })

  it('counts for product improvement', async () => {
    await consents.recordConsent(decision('productImprovement', true, clockAhead))
    await consents.recordConsent(decision('productImprovement', false, now))
    expect((await consents.latestConsent('productImprovement'))?.granted).toBe(false)
  })

  it('counts for AI reading, turned on after the clock was put right', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    await consents.recordConsent(decision('aiLogging', true, now))
    expect((await consents.aiLoggingConsent())?.granted).toBe(true)
  })

  it('reaches the server with the later time', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: now, newId })
    const sent = (await createSyncOutboxRepository(db).peek(20)).filter(({ table }) => table === 'consents').map(({ record }) => record)
    expect(sent).toMatchObject([
      { granted: true, decidedAt: clockAhead },
      { granted: false, decidedAt: '2026-12-30T09:00:00.001Z' },
    ])
  })
})

describe('an AI "yes" still waiting to be sent when AI reading goes off', () => {
  const waiting = async () =>
    (await createSyncOutboxRepository(db).peek(20)).filter(({ table }) => table === 'consents').map(({ record }) => `${String(record.purpose)} ${String(record.granted)}`)

  beforeEach(async () => {
    await consents.recordHealthDecision(healthAnswer(true, now))
    await consents.recordConsent(decision('aiLogging', true, now))
  })

  it('is not sent any more: refused once, it could arrive after the "no" and count again', async () => {
    await consents.recordConsent(decision('aiLogging', false, now))
    expect(await waiting()).toEqual(['health_processing true', 'ai_logging false'])
  })

  it('is not sent any more when health is withdrawn, also when it was parked', async () => {
    const outbox = createSyncOutboxRepository(db)
    const grant = (await outbox.peek(20)).find(({ record }) => record.purpose === 'ai_logging')
    await outbox.park(grant ? [grant] : [])
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: now, newId })
    await outbox.unparkAll()
    expect(await waiting()).toEqual(['health_processing true', 'health_processing false', 'ai_logging false'])
  })

  it('stays in the history on this phone', async () => {
    await consents.recordConsent(decision('aiLogging', false, now))
    expect(await sync.listIds()).toHaveLength(3)
  })
})

it('keeps the real time of a decision when the clock was right', async () => {
  await consents.recordHealthDecision(healthAnswer(true, now))
  await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: '2026-12-27T10:00:00.000Z', newId })
  expect((await consents.latestConsent('healthProcessing'))?.recordedAt).toBe('2026-12-27T10:00:00.000Z')
})

describe("the server's copy", () => {
  it('replaces a time that was ahead, so a "no" from another phone counts here', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    const [own] = await sync.listIds()
    await sync.putSyncRecords([fromServer({ id: own, deviceId: null })])
    await sync.putSyncRecords([fromServer({ id: 'other', granted: false, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect(await isHealthOn()).toBe(false)
  })

  it('makes a stored decision later when the server put it behind one from another phone (RF-226)', async () => {
    await consents.recordHealthDecision(healthAnswer(true, now))
    const [own] = await sync.listIds()
    await sync.putSyncRecords([fromServer({ id: own, decidedAt: '2026-12-29T09:00:00+00:00' })])
    expect((await consents.latestConsent('healthProcessing'))?.recordedAt).toBe('2026-12-29T09:00:00.000Z')
  })

  it('changes only the time of a stored decision', async () => {
    await consents.recordHealthDecision(healthAnswer(true, clockAhead))
    const [own] = await sync.listIds()
    await sync.putSyncRecords([fromServer({ id: own, granted: false, consentVersion: '9.0-jp', language: 'ja' })])
    expect(await consents.latestConsent('healthProcessing')).toMatchObject({
      granted: true,
      version: '1.0-eu',
      language: 'en',
      recordedAt: '2026-12-27T09:00:00.500Z',
    })
  })

  it('drops queued product events when the corrected time puts another phone\'s "no" in force', async () => {
    await consents.recordConsent(decision('productImprovement', true, clockAhead))
    const [own] = await sync.listIds()
    const product = { purpose: 'product_improvement', consentVersion: '1.0-en' }
    await sync.putSyncRecords([fromServer({ ...product, id: 'other', granted: false, decidedAt: '2026-12-27T10:00:00+00:00' })])
    const outbox = createSyncOutboxRepository(db)
    await outbox.enqueue('events', { id: 'e1', updatedAt: now, deleted: false, deviceId: null }, 'insert')
    await sync.putSyncRecords([fromServer({ ...product, id: own })])
    expect((await outbox.peek(20)).filter(({ table }) => table === 'events')).toEqual([])
  })

  it('keeps the order of two decisions in the same millisecond', async () => {
    await sync.putSyncRecords([
      fromServer({ id: 'no', granted: false, decidedAt: '2026-12-27T09:00:00.123456+00:00' }),
      fromServer({ id: 'yes', granted: true, decidedAt: '2026-12-27T09:00:00.1234+00:00' }),
    ])
    expect(await isHealthOn()).toBe(false)
  })
})

describe('a "yes" from another phone and this phone\'s later "no", which the server corrects to 1 ms after it', () => {
  const grant = fromServer({ id: 'other', decidedAt: '2026-12-27T09:00:00.123+00:00', updatedAt: '2026-12-27T09:00:00.1231+00:00' })
  const correctedTime = '2026-12-27T09:00:00.124+00:00'
  const bothStored = ['yes 2026-12-27T09:00:00.123Z', 'no 2026-12-27T09:00:00.124Z']

  beforeEach(() => consents.recordHealthDecision(healthAnswer(false, clockAhead)))

  it('stays "no" when both come in one answer', async () => {
    await sync.putSyncRecords([grant, await ownDenialAt(correctedTime)])
    expect(await storedTimes()).toEqual(bothStored)
    expect(await isHealthOn()).toBe(false)
  })

  it('stays "no" when the "yes" comes after the corrected "no"', async () => {
    await sync.putSyncRecords([await ownDenialAt(correctedTime)])
    await sync.putSyncRecords([grant])
    expect(await storedTimes()).toEqual(bothStored)
    expect(await isHealthOn()).toBe(false)
  })
})

// One phone never gives two decisions the same time, so these come from two phones and nobody knows which was first.
describe('a "yes" and a "no" in the same millisecond', () => {
  const time = '2026-12-27T09:00:00.123+00:00'
  const grant = fromServer({ id: 'yes', decidedAt: time })
  const denial = fromServer({ id: 'no', granted: false, decidedAt: time })

  it.each([
    ['the "yes" comes first', [grant, denial]],
    ['the "no" comes first', [denial, grant]],
  ])('count as "no" when %s', async (_, order) => {
    for (const record of order) await sync.putSyncRecords([record])
    expect(await isHealthOn()).toBe(false)
    expect((await latestConsentIn(db, healthConsentPurpose))?.granted).toBe(false)
  })

  it('do not count over a "yes" one millisecond later', async () => {
    await consents.recordHealthDecision(healthAnswer(false, '2026-12-27T09:00:00.123Z'))
    // The server puts this phone's "no" a microsecond after the "yes" with the same time.
    await sync.putSyncRecords([await ownDenialAt('2026-12-27T09:00:00.123001+00:00')])
    await sync.putSyncRecords([grant, fromServer({ id: 'later', decidedAt: '2026-12-27T09:00:00.124+00:00' })])
    expect(await storedTimes()).toEqual(['yes 2026-12-27T09:00:00.123Z', 'no 2026-12-27T09:00:00.123Z', 'yes 2026-12-27T09:00:00.124Z'])
    expect(await isHealthOn()).toBe(true)
  })
})

describe('AI reading turned on and off before the phone synced, with the clock ahead', () => {
  const seconds = (count: number) => `2026-12-27T09:00:0${count}.5+00:00`
  // What the server stores and gives back: everything still queued, at the moment it arrives. In the sync client's order.
  const syncQueued = async () => {
    const queued = await createSyncOutboxRepository(db).peek(10)
    const stored = await sync.getSyncRecords(queued.map(({ id }) => id))
    const records = [...stored.values()].map((record) => {
      const place = queued.findIndex(({ id }) => id === record.id)
      return { ...record, decidedAt: seconds(place), updatedAt: seconds(place) }
    })
    await createSyncOutboxRepository(db).acknowledge(queued)
    await sync.putSyncRecords(records)
  }
  const aiDecision = () => consents.latestConsent('aiLogging')

  beforeEach(() => consents.recordConsent(decision('healthProcessing', true, '2026-12-27T08:00:00.000Z')))

  it('stays off after the server corrects the time of the "no"', async () => {
    await consents.recordConsent(decision('aiLogging', true, clockAhead))
    await consents.recordConsent(decision('aiLogging', false, clockAhead))
    await syncQueued()
    expect((await aiDecision())?.granted).toBe(false)
  })

  it('stays off when health was withdrawn', async () => {
    await consents.recordConsent(decision('aiLogging', true, clockAhead))
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: clockAhead, newId })
    await syncQueued()
    expect((await aiDecision())?.granted).toBe(false)
    expect(await isHealthOn()).toBe(false)
  })

  it('leaves a decision from another phone at the time the server gave it', async () => {
    await consents.recordConsent(decision('aiLogging', false, clockAhead))
    await sync.putSyncRecords([fromServer({ id: 'other', purpose: 'ai_logging', decidedAt: seconds(9), updatedAt: seconds(9) })])
    await syncQueued()
    expect((await aiDecision())?.id).toBe('other')
  })
})
