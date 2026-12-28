import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { consentsHaveMorePagesKey, createConsentSyncRepository, latestConsentIn, queueConsentsAgain, storeConsentsReadUpTo, type ConsentSyncRepository } from './consents'
import { migrations } from './consts/migrations'
import { readHealthConsentFacts } from './healthConsentFacts'
import { createOnboardingRepository, type OnboardingRepository } from './onboardingRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import { createSyncStateRepository } from './syncStateRepository'
import type { ConsentSyncRecord, SqlDatabase } from './types'

// Two phones gave different answers: what this phone sends, and what it does with the server's order (RF-226,
// architecture 5.3.13).

const at = (time: string) => `2026-12-27T${time}.000Z`
const position = '2026-12-27T08:00:00.123456Z'

let db: SqlDatabase
let consents: OnboardingRepository
let sync: ConsentSyncRepository
let outbox: SyncOutboxRepository
let ids: number

const newId = () => `c${(ids += 1)}`
const answerHealth = async (granted: boolean, recordedAt: string, deviceId?: string) => {
  await consents.recordHealthDecision({ granted, version: '1.0-eu', market: 'eu', language: 'en', recordedAt, newId, deviceId })
  return (await latestConsentIn(db, 'healthProcessing'))?.id ?? ''
}
const answer = async (purpose: string, granted: boolean, recordedAt: string) => {
  const id = newId()
  await consents.recordConsent({ id, purpose, version: '1.0-en', granted, recordedAt })
  return id
}
const fromServer = (overrides: Partial<ConsentSyncRecord>): ConsentSyncRecord => ({
  id: 'other',
  updatedAt: '2026-12-27T12:00:00.5+00:00',
  deleted: false,
  deviceId: 'phone-b',
  purpose: 'health_processing',
  item: null,
  consentVersion: '1.0-eu',
  granted: false,
  decidedAt: '2026-12-27T12:00:00+00:00',
  language: 'en',
  phoneDecidedAt: null,
  madeAfter: null,
  ...overrides,
})
const waiting = async () => (await outbox.peek(50)).filter(({ table }) => table === 'consents')
const sent = async () => (await waiting()).map(({ record }) => record)
const waitingAnswers = async () => (await sent()).map(({ purpose, granted }) => `${String(purpose)} ${granted === true ? 'yes' : 'no'}`)
const phoneTimes = async () => (await sent()).map(({ phoneDecidedAt }) => phoneDecidedAt)
const sendAll = async () => outbox.acknowledge(await waiting())
const refuse = async (id: string) => outbox.recordRejection((await waiting()).filter((entry) => entry.id === id))
const isHealthOn = async () => (await readHealthConsentFacts(db)).latest?.granted
const isAiOn = async () => (await consents.aiLoggingConsent())?.granted
const timeOf = async (id: string) => (await db.getFirst<{ recorded_at: string }>('SELECT recorded_at FROM consents WHERE id = ?', [id]))?.recorded_at

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  consents = createOnboardingRepository(db)
  sync = createConsentSyncRepository(db)
  outbox = createSyncOutboxRepository(db)
})

describe('a decision says how far this phone had downloaded', () => {
  const download = (cursor: string) => createSyncStateRepository(db).set('cursor.consents', cursor)
  const morePagesFollow = (follow: boolean) => createSyncStateRepository(db).set(consentsHaveMorePagesKey, follow ? '1' : null)

  it('with the time of the download position as it is, all six decimals', async () => {
    await download(`${position},8a1c3f50-0000-4000-8000-000000000001`)
    await answerHealth(true, at('09:00:00'))
    expect(await sent()).toMatchObject([{ madeAfter: position }])
  })

  it('fixed when the person answers, not when it is sent', async () => {
    await download(`${position},a`)
    await answerHealth(true, at('09:00:00'))
    await download('2026-12-27T10:00:00.000001Z,b')
    expect(await sent()).toMatchObject([{ madeAfter: position }])
    expect([...(await sync.getSyncRecords(await sync.listIds())).values()]).toMatchObject([{ madeAfter: position }])
  })

  it('with nothing when nothing was downloaded', async () => {
    await answerHealth(true, at('09:00:00'))
    expect(await sent()).toMatchObject([{ madeAfter: null }])
  })

  it('on both rows of a withdrawal, on AI reading and on product improvement', async () => {
    await answerHealth(true, at('09:00:00'))
    await answer('aiLogging', true, at('09:01:00'))
    await sendAll()
    await download(`${position},a`)
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: at('10:00:00'), newId })
    await answer('productImprovement', false, at('10:01:00'))
    expect(await sent()).toMatchObject([
      { purpose: 'health_processing', madeAfter: position, phoneDecidedAt: at('10:00:00') },
      { purpose: 'ai_logging', madeAfter: position, phoneDecidedAt: at('10:00:00') },
      { purpose: 'product_improvement', madeAfter: position, phoneDecidedAt: at('10:01:00') },
    ])
  })

  it('with the position read after sign-in, until there is a download position', async () => {
    await storeConsentsReadUpTo(db, `${position},a`)
    await answerHealth(true, at('09:00:00'))
    await download('2026-12-27T10:00:00.000001Z,b')
    await answerHealth(false, at('10:00:00'))
    expect(await sent()).toMatchObject([{ madeAfter: position }, { madeAfter: '2026-12-27T10:00:00.000001Z' }])
  })

  // Rows of one server transaction share their time, and a page can end between them: the next one can be a "no".
  it('with a time before the last one while more pages follow, and the last one again after them', async () => {
    await morePagesFollow(true)
    await download(`${position},a`)
    await answerHealth(true, at('09:00:00'))
    await morePagesFollow(false)
    await answerHealth(false, at('10:00:00'))
    const [between, after] = await sent()
    expect(String(between?.madeAfter) < position).toBe(true)
    expect(Date.parse(String(between?.madeAfter))).toBeGreaterThan(Date.parse(position) - 5)
    expect(after).toMatchObject({ madeAfter: position })
  })

  it('with nothing when more pages follow and the last time can\'t be read', async () => {
    await morePagesFollow(true)
    await download('x,a')
    await answerHealth(true, at('09:00:00'))
    expect(await sent()).toMatchObject([{ madeAfter: null }])
  })
})

describe('a decision carries the clock and the id of this phone', () => {
  it('the clock as it is, when no earlier answer of this phone has a later time', async () => {
    await answerHealth(true, at('09:00:00'))
    await answerHealth(false, at('09:00:01'))
    expect(await phoneTimes()).toEqual([at('09:00:00'), at('09:00:01')])
  })

  it('moved to just after this phone\'s earlier answer when the clock was set back', async () => {
    await answerHealth(true, at('11:00:00'))
    await answerHealth(false, at('09:00:00'))
    expect(await sent()).toMatchObject([
      { decidedAt: at('11:00:00'), phoneDecidedAt: at('11:00:00') },
      { decidedAt: '2026-12-27T11:00:00.001Z', phoneDecidedAt: '2026-12-27T11:00:00.001Z' },
    ])
  })

  it('health and AI reading in one order, product improvement on its own', async () => {
    await answerHealth(true, at('11:00:00'))
    await answer('aiLogging', true, at('09:00:00'))
    await answer('productImprovement', true, at('09:00:00'))
    expect(await phoneTimes()).toEqual([at('11:00:00'), '2026-12-27T11:00:00.001Z', at('09:00:00')])
    await sendAll()
    await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: at('09:00:00'), newId })
    expect(await phoneTimes()).toEqual(['2026-12-27T11:00:00.002Z', '2026-12-27T11:00:00.002Z'])
  })

  it("not moved by another phone's answer, whose clock says nothing about this one", async () => {
    await sync.putSyncRecords([fromServer({ granted: true, phoneDecidedAt: '2026-12-27T12:00:00.000000Z' })])
    await answerHealth(false, at('09:00:00'))
    expect(await phoneTimes()).toEqual([at('09:00:00')])
  })

  it.each([null, 'rubbish', ''])('saves the answer when the earlier time is missing or unreadable (%s)', async (earlier) => {
    const yes = await answerHealth(true, at('11:00:00'))
    await sendAll()
    await db.run('UPDATE consents SET phone_decided_at = ? WHERE id = ?', [earlier, yes])
    await answerHealth(false, at('09:00:00'))
    expect(await phoneTimes()).toEqual([at('09:00:00')])
    expect(await isHealthOn()).toBe(false)
  })

  it('an unreadable time does not hide a readable one', async () => {
    const first = await answerHealth(true, at('10:00:00'))
    await answerHealth(false, at('11:00:00'))
    await sendAll()
    await db.run("UPDATE consents SET phone_decided_at = 'rubbish' WHERE id = ?", [first])
    await answerHealth(true, at('09:00:00'))
    expect(await phoneTimes()).toEqual(['2026-12-27T11:00:00.001Z'])
  })

  it('the id also when the caller has none, and always the same one', async () => {
    await answerHealth(true, at('09:00:00'))
    await answer('aiLogging', true, at('09:01:00'))
    const deviceId = await createSyncStateRepository(db).deviceId(() => 'made later')
    expect(deviceId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect((await sent()).map((record) => record.deviceId)).toEqual([deviceId, deviceId])
  })

  it('the id this phone already has', async () => {
    await createSyncStateRepository(db).deviceId(() => 'phone-a')
    await answerHealth(true, at('09:00:00'))
    expect(await sent()).toMatchObject([{ deviceId: 'phone-a' }])
  })
})

describe('a "yes" the server refused, still waiting when the person says "no"', () => {
  it.each(['healthProcessing', 'productImprovement', 'aiLogging'])('is not sent any more (%s)', async (purpose) => {
    if (purpose === 'aiLogging') await answerHealth(true, at('08:00:00'))
    await sendAll()
    const yes = await answer(purpose, true, at('09:00:00'))
    await refuse(yes)
    await answer(purpose, false, at('10:00:00'))
    expect((await sent()).map(({ granted }) => granted)).toEqual([false])
    expect(await sync.listIds()).toContain(yes)
  })

  it('is not sent any more when it was parked', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await outbox.park([{ table: 'consents', id: yes }])
    await answerHealth(false, at('10:00:00'))
    await outbox.unparkAll()
    expect(await waitingAnswers()).toEqual(['health_processing no'])
  })

  it('stays when it was never refused: both answers are recorded, in their order', async () => {
    await answerHealth(true, at('09:00:00'))
    await answerHealth(false, at('10:00:00'))
    expect(await waitingAnswers()).toEqual(['health_processing yes', 'health_processing no'])
  })

  it('stays when the "no" is about something else', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await refuse(yes)
    await answer('productImprovement', false, at('10:00:00'))
    expect(await waitingAnswers()).toEqual(['health_processing yes', 'product_improvement no'])
  })
})

// The server's rule for two answers of one phone (pgTAP 47, test 5), whatever order they arrive in: the "yes" counts only if
// its `phone_decided_at` is later than that of the "no".
describe('two answers of this phone with the clock set back in between, the "yes" stored last on the server', () => {
  const doesYesCount = async () => {
    const records = await sent()
    const [yes, no] = [true, false].map((granted) => records.find((record) => record.granted === granted))
    expect(yes?.deviceId).toBe(no?.deviceId)
    return Date.parse(String(yes?.phoneDecidedAt)) > Date.parse(String(no?.phoneDecidedAt))
  }

  it('"yes", then "no": the "no" counts, also when the "yes" is refused only after it and sent again', async () => {
    const yes = await answerHealth(true, at('11:00:00'))
    await answerHealth(false, at('09:00:00'))
    await refuse(yes)
    expect(await waitingAnswers()).toContain('health_processing yes')
    expect(await doesYesCount()).toBe(false)
  })

  it('"no", then "yes": the "yes" counts', async () => {
    await answerHealth(false, at('11:00:00'))
    await answerHealth(true, at('09:00:00'))
    expect(await doesYesCount()).toBe(true)
  })

  it('a "yes" refused before an app update, which forgets the refusals, then "no": the "no" counts', async () => {
    const yes = await answerHealth(true, at('11:00:00'))
    await refuse(yes)
    await outbox.park([{ table: 'consents', id: yes }])
    await outbox.unparkAll()
    await answerHealth(false, at('09:00:00'))
    expect(await waitingAnswers()).toContain('health_processing yes')
    expect(await doesYesCount()).toBe(false)
  })
})

describe("the server's time counts, earlier or later", () => {
  it('takes a later time, so this phone\'s "no" ends a "yes" from another phone', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    await sendAll()
    const yes = fromServer({ id: 'yes', granted: true, decidedAt: '2026-12-27T10:00:00+00:00' })
    await sync.putSyncRecords([yes, fromServer({ id: no, deviceId: null, decidedAt: '2026-12-27T10:00:00.001+00:00', orderUnknownWith: 'yes' })])
    expect(await timeOf(no)).toBe('2026-12-27T10:00:00.001Z')
    expect(await isHealthOn()).toBe(false)
  })

  it('keeps an unsent answer that was given after that one behind it, and does not change what is sent', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    await sendAll()
    const yes = await answerHealth(true, at('09:30:00'))
    await sync.putSyncRecords([fromServer({ id: no, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect(await isHealthOn()).toBe(true)
    expect(await timeOf(yes)).toBe('2026-12-27T10:00:00.001Z')
    expect(await sent()).toMatchObject([{ id: yes, decidedAt: at('09:30:00'), phoneDecidedAt: at('09:30:00') }])
  })

  it('keeps several unsent answers in their order', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    await sendAll()
    await answerHealth(true, at('09:10:00'))
    const last = await answerHealth(false, at('09:20:00'))
    await sync.putSyncRecords([fromServer({ id: no, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect((await latestConsentIn(db, 'healthProcessing'))?.id).toBe(last)
  })

  it('keeps the last "no" last when only the answers before it have to move', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    await sendAll()
    await answerHealth(true, at('09:10:00'))
    await answerHealth(false, at('09:20:00'))
    await answerHealth(true, at('09:30:00'))
    const last = await answerHealth(false, '2026-12-27T10:00:00.001Z')
    await sync.putSyncRecords([fromServer({ id: no, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect((await latestConsentIn(db, 'healthProcessing'))?.id).toBe(last)
    expect(await isHealthOn()).toBe(false)
  })

  it('does not move an unsent answer that is late enough already', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    await sendAll()
    await answerHealth(true, at('09:10:00'))
    const last = await answerHealth(false, at('11:00:00'))
    await sync.putSyncRecords([fromServer({ id: no, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect(await timeOf(last)).toBe(at('11:00:00'))
  })

  it('leaves an answer alone that the server already placed', async () => {
    const no = await answerHealth(false, at('09:00:00'))
    const yes = await answerHealth(true, at('09:30:00'))
    await sendAll()
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, decidedAt: '2026-12-27T09:30:00+00:00' })])
    await sync.putSyncRecords([fromServer({ id: no, decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect(await timeOf(yes)).toBe(at('09:30:00'))
    expect(await isHealthOn()).toBe(false)
  })
})

describe('a "yes" the server marked "order unknown"', () => {
  it('does not count before the "no" is downloaded', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await sendAll()
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, decidedAt: '2026-12-27T09:00:00+00:00', orderUnknownWith: 'no-elsewhere' })])
    expect(await isHealthOn()).toBe(false)
    expect((await consents.latestConsent('healthProcessing'))?.granted).toBe(false)
    expect(await consents.hasHealthConsent()).toBe(false)
  })

  it('does not bring an older "yes" back either', async () => {
    await sync.putSyncRecords([fromServer({ id: 'old', granted: true, decidedAt: '2026-12-26T09:00:00+00:00' })])
    const yes = await answerHealth(true, at('09:00:00'))
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, decidedAt: '2026-12-27T09:00:00+00:00', orderUnknownWith: 'no-elsewhere' })])
    expect(await isHealthOn()).toBe(false)
  })

  it('keeps the answer as it was given, and the mark', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, orderUnknownWith: 'no-elsewhere' })])
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, orderUnknownWith: undefined })])
    expect(await db.getFirst('SELECT granted, order_unknown_with FROM consents WHERE id = ?', [yes])).toEqual({ granted: 1, order_unknown_with: 'no-elsewhere' })
  })

  it('does not stop the person from answering again', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, decidedAt: '2026-12-27T09:00:00+00:00', orderUnknownWith: 'n' })])
    const again = { version: '1.0-eu', market: 'eu', language: 'en', recordedAt: at('10:00:00'), newId, skipsRepeat: true } as const
    await consents.recordHealthDecision({ ...again, granted: false })
    expect(await db.getAll('SELECT granted FROM consents ORDER BY recorded_at')).toEqual([{ granted: 1 }, { granted: 0 }])
    await consents.recordHealthDecision({ ...again, granted: true })
    expect(await isHealthOn()).toBe(true)
  })

  it('is not sent again after a restore of the server, and a "no" goes with everything it said', async () => {
    const yes = await answerHealth(true, at('09:00:00'))
    await sendAll()
    await sync.putSyncRecords([fromServer({ id: yes, granted: true, decidedAt: '2026-12-27T09:00:00+00:00', orderUnknownWith: 'no' })])
    await sync.putSyncRecords([fromServer({ id: 'no', decidedAt: '2026-12-27T09:00:00.0005+00:00', phoneDecidedAt: '2026-12-01T09:00:00.000000Z', madeAfter: position })])
    await queueConsentsAgain(db)
    expect(await sent()).toMatchObject([{ id: 'no', deviceId: 'phone-b', phoneDecidedAt: '2026-12-01T09:00:00.000000Z', madeAfter: position }])
  })

  it('is never sent with the mark: only the server sets it', async () => {
    await sync.putSyncRecords([fromServer({ id: 'no', orderUnknownWith: 'yes' })])
    await queueConsentsAgain(db)
    expect(Object.keys((await sent())[0] ?? {})).not.toContain('orderUnknownWith')
  })
})

describe('AI reading after a "no" to health from another phone', () => {
  beforeEach(async () => {
    await answerHealth(true, at('08:00:00'))
    await answer('aiLogging', true, at('11:00:00'))
  })

  it('stays off after a new health "yes", also when that "no" has the earlier time', async () => {
    await sendAll()
    await sync.putSyncRecords([fromServer({ decidedAt: '2026-12-27T10:00:00+00:00' })])
    await answerHealth(true, at('12:00:00'))
    expect(await isHealthOn()).toBe(true)
    expect(await isAiOn()).toBe(false)
  })

  it('stays off when its "yes" was refused, and that "yes" is not sent any more', async () => {
    const [, ai] = await sent()
    await refuse(String(ai?.id))
    await sync.putSyncRecords([fromServer({ decidedAt: '2026-12-27T10:00:00+00:00' })])
    expect(await waitingAnswers()).toEqual(['health_processing yes'])
    await answerHealth(true, at('12:00:00'))
    expect(await isAiOn()).toBe(false)
  })

  it('works again after a new AI "yes"', async () => {
    await sendAll()
    await sync.putSyncRecords([fromServer({ decidedAt: '2026-12-27T10:00:00+00:00' })])
    await answerHealth(true, at('12:00:00'))
    await answer('aiLogging', true, at('12:01:00'))
    expect(await isAiOn()).toBe(true)
  })

  it('stays off when the server marked its "yes", and turning health off writes no "no" for it', async () => {
    const [, ai] = await sent()
    await sendAll()
    await sync.putSyncRecords([fromServer({ id: String(ai?.id), purpose: 'ai_logging', granted: true, decidedAt: '2026-12-27T11:00:00+00:00', orderUnknownWith: 'n' })])
    expect(await isAiOn()).toBe(false)
    expect(await consents.withdrawHealthConsent({ version: '1.0-eu', recordedAt: at('12:00:00'), newId })).toEqual({ aiWithdrawn: false })
  })
})

it('an upgrade keeps every decision and the queue, with nothing guessed about the new fields', async () => {
  const old = await openMemoryDatabase()
  const index = migrations.findIndex(({ name }) => name === 'consents_order')
  expect(index).toBeGreaterThan(0)
  await runMigrations(old, migrations.slice(0, index))
  const queued = JSON.stringify({ id: 'k1', purpose: 'health_processing', granted: false, decidedAt: at('09:00:00') })
  await old.run("INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('k1', 'healthProcessing', '1.0-eu', 0, ?, ?)", [at('09:00:00'), at('09:00:00')])
  await old.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('consents', 'k1', 'insert', ?, 1)", [queued])
  await runMigrations(old, migrations)
  expect(await old.getFirst('SELECT granted, recorded_at, phone_decided_at, made_after, order_unknown_with FROM consents')).toEqual({
    granted: 0,
    recorded_at: at('09:00:00'),
    phone_decided_at: null,
    made_after: null,
    order_unknown_with: null,
  })
  expect(await old.getAll('SELECT record FROM sync_outbox')).toEqual([{ record: queued }])
})
