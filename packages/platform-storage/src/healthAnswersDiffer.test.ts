import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createConsentSyncRepository } from './consents'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { healthAnswersDifferSeenKey, readHealthAnswersDiffer, storeHealthAnswersDifferSeen } from './healthAnswersDiffer'
import { runMigrations } from './runMigrations'
import type { ConsentSyncRecord, SqlDatabase } from './types'

let db: SqlDatabase

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

type Row = { id: string; granted: boolean; at: string; purpose?: string; mark?: string | null; madeAfter?: string | null; deleted?: boolean }
const add = ({ id, granted, at, purpose = 'healthProcessing', mark = null, madeAfter = null, deleted = false }: Row) =>
  db.run('INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at, order_unknown_with, made_after, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    id, purpose, '0.1-uk', granted ? 1 : 0, `2026-12-27T${at}.000Z`, `2026-12-27T${at}.000Z`, mark, madeAfter, deleted ? 1 : 0,
  ])

describe('readHealthAnswersDiffer', () => {
  it('finds the pair whichever answer has the mark', async () => {
    await add({ id: 'yes', granted: true, at: '09:00:00', mark: 'no' })
    await add({ id: 'no', granted: false, at: '09:00:00' })
    expect(await readHealthAnswersDiffer(db)).toEqual(['yes'])

    await db.run("UPDATE consents SET order_unknown_with = CASE id WHEN 'no' THEN 'yes' END")
    expect(await readHealthAnswersDiffer(db)).toEqual(['no'])
  })

  it('is empty without a mark, and until both answers are on the phone', async () => {
    await add({ id: 'yes', granted: true, at: '09:00:00' })
    await add({ id: 'no', granted: false, at: '10:00:00' })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
    await db.run("UPDATE consents SET order_unknown_with = 'elsewhere' WHERE id = 'no'")
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it.each([true, false])('is empty after a newer answer that knew of the "yes" (granted: %s)', async (granted) => {
    await add({ id: 'yes', granted: true, at: '09:00:00', mark: 'no' })
    await add({ id: 'no', granted: false, at: '09:00:00' })
    await add({ id: 'newer', granted, at: '11:00:00', madeAfter: '2026-12-27T10:00:00.000000Z' })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it('is empty when the mark is about another question', async () => {
    await add({ id: 'ai', granted: true, at: '09:00:00', purpose: 'aiLogging', mark: 'no' })
    await add({ id: 'no', granted: false, at: '10:00:00', mark: 'ai' })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it('comes once for a pair, and again for a second pair with the same "no"', async () => {
    await add({ id: 'yes', granted: true, at: '09:00:00', mark: 'no' })
    await add({ id: 'no', granted: false, at: '09:00:00' })
    await storeHealthAnswersDifferSeen(db, await readHealthAnswersDiffer(db))
    expect(await readHealthAnswersDiffer(db)).toEqual([])

    await add({ id: 'yes2', granted: true, at: '08:59:59', mark: 'no' })
    expect(await readHealthAnswersDiffer(db)).toEqual(['yes2'])
    await storeHealthAnswersDifferSeen(db, ['yes2'])
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it('what was seen is no decision, is not queued and is not in the export', async () => {
    await add({ id: 'yes', granted: true, at: '09:00:00', mark: 'no' })
    await add({ id: 'no', granted: false, at: '09:00:00' })
    const before = await exportLocalData(db)
    await storeHealthAnswersDifferSeen(db, ['yes'])
    expect(await exportLocalData(db)).toEqual(before)
    expect(await db.getAll('SELECT 1 FROM sync_outbox')).toEqual([])
  })

  it('what was seen is stored again when the stored value is not a list of ids', async () => {
    await add({ id: 'yes', granted: true, at: '09:00:00', mark: 'no' })
    await add({ id: 'no', granted: false, at: '09:00:00' })
    await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', [healthAnswersDifferSeenKey, '{"a":1}'])
    await storeHealthAnswersDifferSeen(db, ['yes'])
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })
})

// As the server returns them (pgTAP 47): `at` is the place in the order, `arrived` when it was stored, `clock` the time on the
// phone that gave it.
type Answer = { id: string; phone: string | null; granted: boolean; at: string; arrived: string; clock: string | null; madeAfter?: string | null; mark?: string }
const day = (time: string) => `2026-12-27T${time}`
const toRecord = ({ id, phone, granted, at, arrived, clock, madeAfter = null, mark }: Answer): ConsentSyncRecord => ({
  id,
  updatedAt: `${day(arrived)}+00:00`,
  deleted: false,
  deviceId: phone,
  purpose: 'health_processing',
  item: null,
  consentVersion: '0.1-uk',
  granted,
  decidedAt: `${day(at)}+00:00`,
  language: 'en',
  phoneDecidedAt: clock === null ? null : `${day(clock)}Z`,
  madeAfter: madeAfter === null ? null : `${day(madeAfter)}Z`,
  orderUnknownWith: mark ?? null,
})
const download = (...answers: Answer[]) => createConsentSyncRepository(db).putSyncRecords(answers.map(toRecord))

describe('the "no" that counts and the marked pair', () => {
  // A said "no", B "yes" without knowing it. B's "yes" arrived at 11:00:02.000500.
  const no: Answer = { id: 'no', phone: 'a', granted: false, at: '10:00:00', arrived: '11:00:01', clock: '10:00:00' }
  const yes: Answer = { id: 'yes', phone: 'b', granted: true, at: '09:59:59.999999', arrived: '11:00:02.000500', clock: '10:02:00', mark: 'no' }
  // B's own "no" before that "yes": the latest, but not newer than the "yes".
  const noBefore: Answer = { id: 'before', phone: 'b', granted: false, at: '10:01:00', arrived: '11:00:01.5', clock: '10:01:00' }
  const later: Answer = { id: 'later', phone: 'c', granted: false, at: '12:00:00', arrived: '12:00:01', clock: '12:00:00' }

  it.each<[string, Answer[]]>([
    ['right clocks: B said "no" and then "yes", and A was sent first', [no, noBefore, yes]],
    [
      'B, five hours ahead, turned health off and on again, and A turned it off',
      [
        { id: 'on', phone: 'a', granted: true, at: '09:00:00', arrived: '09:00:01', clock: '09:00:00' },
        no,
        { ...noBefore, at: '11:00:01.4', clock: '15:01:00', madeAfter: '09:00:01' },
        { ...yes, clock: '15:02:00', madeAfter: '09:00:01' },
      ],
    ],
    ['a third phone said "no" without having received the "yes"', [no, yes, later]],
    ['a third phone was one microsecond short of the "yes"', [no, yes, { ...later, madeAfter: '11:00:02.000499' }]],
    ['how far the third phone was can\'t be read', [no, yes, { ...later, madeAfter: 'x' }]],
    ['the newer "no" is from the phone of the "yes", without a time', [no, yes, { ...later, phone: 'b', clock: null }]],
    ['nobody knows which phones they are from', [no, { ...yes, phone: null }, { ...later, phone: null }]],
    ['the "no" is the marked one', [{ ...yes, arrived: '11:00:01', mark: undefined }, { ...no, arrived: '11:00:02', mark: 'yes' }]],
  ])('shows, and after "OK" never again: %s', async (_name, answers) => {
    await download(...answers)
    const found = await readHealthAnswersDiffer(db)
    expect(found).toHaveLength(1)
    await storeHealthAnswersDifferSeen(db, found)
    expect(await readHealthAnswersDiffer(db)).toEqual([])
    await download({ ...later, id: 'another', at: '13:00:00', arrived: '13:00:01' })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it.each<[string, Answer[]]>([
    ['a newer "no" from the phone of the "yes"', [no, yes, { ...later, phone: 'b' }]],
    ['a newer "no" from a phone that had received the "yes"', [no, yes, { ...later, madeAfter: '11:30:00' }]],
    ['the same, to the microsecond', [no, yes, { ...later, madeAfter: '11:00:02.000500' }]],
    ['a new "yes"', [no, yes, { ...later, granted: true }]],
    ['a new "yes", then a "no" that knew neither', [no, yes, { ...later, granted: true }, { ...later, id: 'last', phone: 'd', at: '13:00:00', arrived: '13:00:01' }]],
    ['one phone gave both, and its "yes" arrived late', [{ ...no, phone: 'b', clock: '10:03:00' }, yes]],
  ])('does not show: %s', async (_name, answers) => {
    await download(...answers)
    expect(await readHealthAnswersDiffer(db)).toEqual([])
  })

  it('a new "yes" that was marked too does not hide the first pair', async () => {
    await download(no, yes, { ...yes, id: 'yes2', phone: 'd', at: '10:00:30', mark: 'later' }, later)
    expect(await readHealthAnswersDiffer(db)).toEqual(['yes2', 'yes'])
  })

  it('comes on each of the two phones, "OK" on one leaves the other', async () => {
    await download(no, noBefore, yes)
    await storeHealthAnswersDifferSeen(db, await readHealthAnswersDiffer(db))
    db = await openMemoryDatabase()
    await runMigrations(db, migrations)
    // This phone has its own two answers before the server places them.
    await download({ ...noBefore, arrived: '10:01:00' }, { ...yes, at: '10:02:00', arrived: '10:02:00', mark: undefined })
    expect(await readHealthAnswersDiffer(db)).toEqual([])
    await download(no, noBefore, yes)
    expect(await readHealthAnswersDiffer(db)).toEqual(['yes'])
  })
})
