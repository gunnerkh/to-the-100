import { checkInDayFor } from '@tothe100/core-scoring'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { syncedUserIdKey } from './accountBinding'
import { firstFullPullKey } from './firstFullPull'
import { eraseHealthData } from './healthErase'
import { createHealthNumbersRepository, type HealthNumberInput, type HealthNumberRowSyncRecord } from './healthNumbersRepository'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, readScoreChanges } from './scoreChanges'
import { createSyncStateRepository } from './syncStateRepository'
import type { SqlDatabase } from './types'

// Deleted and late readings on the list of changes past scores follow (scoreChanges.ts; scoring spec 8.1).

const account = 'account-1'
const saved = '2026-12-20T12:00:00.000Z'
const now = '2026-12-27T12:00:00.000Z'
const savedDay = checkInDayFor(new Date(saved))
const today = checkInDayFor(new Date(now))
// 02:00 on the phone's own clock, whatever its time zone: still the check-in day before.
const atNight = new Date(2026, 11, 21, 2, 0).toISOString()

const reading: HealthNumberInput = {
  numberType: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-12-10',
  inTargetRange: 'yes',
  source: 'manual',
}

const pulled = (id: string, over: Partial<HealthNumberRowSyncRecord> = {}): HealthNumberRowSyncRecord => ({
  ...reading,
  id,
  updatedAt: '2026-12-26T08:00:00.000000+00:00',
  deleted: false,
  deviceId: 'device-2',
  savedAt: '2026-12-20T12:00:00.000000+00:00',
  measuredAt: null,
  dateSetOn: savedDay,
  ...over,
})

const tombstone = (id: string): HealthNumberRowSyncRecord =>
  pulled(id, {
    deleted: true,
    numberType: null,
    value: null,
    valueSecondary: null,
    unit: null,
    measuredOn: null,
    inTargetRange: null,
    source: null,
    savedAt: null,
    dateSetOn: null,
  })

let db: SqlDatabase
let ids = 0
const readings = () => createHealthNumbersRepository(db)
const options = (updatedAt = saved) => ({ updatedAt, newId: () => `hn-${(ids += 1)}`, deviceId: 'device-1' })
const changes = async () => (await readScoreChanges(db)).map(({ kind, day, isFirstDayGuess }) => `${kind} ${day}${isFirstDayGuess ? ', a guess' : ''}`)
const followed = async () => clearScoreChanges(db, await readScoreChanges(db))
/** A reading saved here on 20 December that the past scores have followed. */
const savedHere = async (over: Partial<HealthNumberInput> = {}) => {
  const { id } = await readings().insertReading({ ...reading, ...over }, options())
  await followed()
  return id
}
const finishFirstPull = async (of = account) => createSyncStateRepository(db).set(firstFullPullKey, of)

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  await createSyncStateRepository(db).set(syncedUserIdKey, account)
})

describe('a deleted reading', () => {
  it.each(['manual', 'lab_photo'] as const)('deleted here (%s): from the check-in day it was saved', async (source) => {
    const id = await savedHere({ source })
    await readings().deleteReading(id, { updatedAt: now })
    expect(await changes()).toEqual([`readingDeleted ${savedDay}`])
  })

  it('uses the check-in day of the save, not its calendar date', async () => {
    const { id } = await readings().insertReading(reading, options(atNight))
    await followed()
    await readings().deleteReading(id, { updatedAt: now })
    expect(await changes()).toEqual(['readingDeleted 2026-12-20'])
  })

  // Its new date was set later, so nothing says in which time zone it was saved: the day before is scored again too.
  it('with a corrected date: from the day before the save', async () => {
    const id = await savedHere()
    await readings().updateReading(id, { ...reading, measuredOn: '2026-12-22' }, { updatedAt: '2026-12-24T12:00:00.000Z' })
    await readings().deleteReading(id, { updatedAt: now })
    expect(await changes()).toEqual(['readingDeleted 2026-12-19, a guess'])
  })

  it('deleted on another phone: once, also when the tombstone comes again', async () => {
    const id = await savedHere()
    await readings().putSyncRecords([tombstone(id)])
    expect(await changes()).toEqual([`readingDeleted ${savedDay}`])
    await followed()
    await readings().putSyncRecords([tombstone(id)])
    await readings().markDeleted([id])
    await readings().deleteReading(id, { updatedAt: now })
    expect(await changes()).toEqual([])
  })

  it('no longer on the server: the same', async () => {
    const id = await savedHere()
    await readings().markDeleted([id, 'unknown'])
    expect(await changes()).toEqual([`readingDeleted ${savedDay}`])
  })

  it('follows a tombstone before the first full pull too: this phone had the reading in its scores', async () => {
    const id = await savedHere()
    await readings().putSyncRecords([tombstone(id), pulled('other')])
    expect(await changes()).toEqual([`readingDeleted ${savedDay}`])
  })

  it('adds nothing for a reading this phone never had', async () => {
    await finishFirstPull()
    await readings().putSyncRecords([tombstone('other')])
    await readings().deleteReading('unknown', { updatedAt: now })
    expect(await changes()).toEqual([])
  })
})

describe('a new or late reading', () => {
  it('saved here: from the day of the save, so a start two days later still scores it', async () => {
    await readings().insertReading(reading, options())
    expect(await changes()).toEqual([`readingArrived ${savedDay}`])
  })

  it('saved here at night with the new date: the check-in day before', async () => {
    await readings().insertReading({ ...reading, measuredOn: '2026-12-21' }, options(atNight))
    expect(await changes()).toEqual(['readingArrived 2026-12-20'])
  })

  it('from another phone: from the day it was saved there', async () => {
    await finishFirstPull()
    await readings().putSyncRecords([pulled('other')])
    expect(await changes()).toEqual([`readingArrived ${savedDay}`])
  })

  it('from another phone, with a date after the save: from its own day', async () => {
    await finishFirstPull()
    await readings().putSyncRecords([pulled('other', { measuredOn: '2026-12-23', dateSetOn: '2026-12-24' })])
    expect(await changes()).toEqual(['readingArrived 2026-12-23'])
  })

  it('from another phone, given the new date at night: the check-in day of that night', async () => {
    await finishFirstPull()
    await readings().putSyncRecords([pulled('other', { measuredOn: '2026-12-23', dateSetOn: '2026-12-22' })])
    expect(await changes()).toEqual(['readingArrived 2026-12-22'])
  })

  it('adds nothing before the first full pull is done, nor when it was done for another account', async () => {
    const twenty = Array.from({ length: 20 }, (_, index) => pulled(`first-${index}`))
    await readings().putSyncRecords(twenty)
    await finishFirstPull('account-2')
    await readings().putSyncRecords([pulled('next')])
    expect(await changes()).toEqual([])
    expect(await readings().listReadings()).toHaveLength(21)
  })

  it('a repeated full pull adds only what this phone does not have', async () => {
    const id = await savedHere()
    await finishFirstPull()
    await readings().putSyncRecords([pulled('other')])
    await followed()
    await readings().putSyncRecords([pulled(id), pulled('other'), pulled('missed', { savedAt: '2026-12-25T12:00:00.000000+00:00' })])
    expect(await changes()).toEqual(['readingArrived 2026-12-25'])
  })
})

describe('in another time zone', () => {
  const zone = process.env.TZ
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  // 20:30 on 20 December in London is 05:30 on 21 December in Tokyo. The score compares with this phone's end of the day, so
  // the reading counts from the 21st there. The 20th may have been scored with it before the flight, so a deletion starts then.
  it.each([
    ['Europe/London', '2026-12-20'],
    ['Asia/Tokyo', '2026-12-21'],
  ])('a new reading counts from the day of the save on this phone, a deleted one from the earlier day (%s)', async (timeZone, day) => {
    process.env.TZ = timeZone
    await finishFirstPull()
    await readings().putSyncRecords([pulled('other', { savedAt: '2026-12-20T20:30:00.000000+00:00', dateSetOn: '2026-12-20' })])
    await readings().putSyncRecords([tombstone('other')])
    expect(await changes()).toEqual([`readingArrived ${day}`, 'readingDeleted 2026-12-20'])
  })
})

describe('what adds nothing', () => {
  it('a correction here or on another phone, with a new answer or a new date', async () => {
    const id = await savedHere()
    await finishFirstPull()
    await readings().updateReading(id, { ...reading, measuredOn: '2026-12-22', inTargetRange: 'no' }, { updatedAt: now })
    await readings().putSyncRecords([pulled(id, { measuredOn: '2026-12-11', dateSetOn: today, inTargetRange: 'not_sure' })])
    expect(await changes()).toEqual([])
  })

  it("the server's answer to this phone's own save", async () => {
    const id = await savedHere()
    await finishFirstPull()
    await readings().putSyncRecords([pulled(id)])
    expect(await changes()).toEqual([])
  })

  it('a row taken out for a rekey', async () => {
    const id = await savedHere()
    await readings().removeRecords([id])
    expect(await changes()).toEqual([])
  })

  it('a stored date nobody can read: the sync goes on', async () => {
    await finishFirstPull()
    await readings().putSyncRecords([pulled('odd', { savedAt: 'soon', dateSetOn: null }), pulled('other')])
    expect(await changes()).toEqual([`readingArrived ${savedDay}`])
    await followed()
    await readings().putSyncRecords([tombstone('odd')])
    expect(await changes()).toEqual([])
    expect((await readings().listReadings()).map(({ id }) => id)).toEqual(['other'])
  })
})

describe('together with the change', () => {
  it('a reading deleted and entered again arrives in one pull: both are listed', async () => {
    const id = await savedHere()
    await finishFirstPull()
    await readings().putSyncRecords([pulled('again', { savedAt: '2026-12-25T12:00:00.000000+00:00' }), tombstone(id)])
    expect((await changes()).sort()).toEqual(['readingArrived 2026-12-25', `readingDeleted ${savedDay}`])
    expect((await readings().listReadings()).map((row) => row.id)).toEqual(['again'])
  })

  it('a change that fails lists nothing', async () => {
    const id = await savedHere()
    await finishFirstPull()
    const failing = createHealthNumbersRepository(db, {
      onRecordChanged: async () => {
        throw new Error('stop')
      },
    })
    await expect(failing.insertReading(reading, options())).rejects.toThrow('stop')
    await expect(failing.deleteReading(id, { updatedAt: now })).rejects.toThrow('stop')
    await expect(readings().putSyncRecords([tombstone(id), pulled('bad', { unit: 'percent' })])).rejects.toThrow()
    expect(await changes()).toEqual([])
    expect((await readings().listReadings()).map((row) => row.id)).toEqual([id])
  })

  it.each(['insert', 'delete', 'pull'] as const)('a list that cannot be written undoes the %s', async (change) => {
    const id = await savedHere()
    await finishFirstPull()
    await db.execute("CREATE TRIGGER no_list BEFORE INSERT ON sync_state WHEN NEW.key = 'scoreSnapshots.changes' BEGIN SELECT RAISE(ABORT, 'full'); END")
    const make = {
      insert: () => readings().insertReading(reading, options()),
      delete: () => readings().deleteReading(id, { updatedAt: now }),
      pull: () => readings().putSyncRecords([tombstone(id), pulled('other')]),
    }
    await expect(make[change]()).rejects.toThrow('full')
    expect((await readings().listReadings()).map((row) => row.id)).toEqual([id])
  })

  it('"Delete my health information" removes the list with the readings', async () => {
    await readings().insertReading(reading, options())
    await eraseHealthData(db, { at: now, serverErasePending: false })
    expect(await changes()).toEqual([])
  })
})
