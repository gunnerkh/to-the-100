import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { bindAccount, syncedUserIdKey } from './accountBinding'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { firstFullPullKey } from './firstFullPull'
import { createHealthEraseStore, eraseHealthData, readHealthEraseCount } from './healthErase'
import { createHealthNumbersRepository, type HealthAppReading, type HealthAppReadings, type HealthNumberInput, type HealthNumberRowSyncRecord } from './healthNumbersRepository'
import { runMigrations } from './runMigrations'
import { clearScoreChanges, readScoreChanges } from './scoreChanges'
import { followServerRestore } from './serverRestore'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import { createSyncStateRepository } from './syncStateRepository'
import type { SqlDatabase, SqlParams } from './types'

// Blood pressure from the health app on the phone (architecture 5.3.7, "the storage rule"; 2b, RF-39).

let db: SqlDatabase
let ids = 0
const readings = () => createHealthNumbersRepository(db)
// The phone's own clock, so the days are the same in every time zone.
const time = (day: number, hour: number, minute = 0, second = 0) => new Date(2026, 11, day, hour, minute, second).toISOString()
const dayKey = (day: number) => `2026-12-${String(day).padStart(2, '0')}`
const now = time(27, 12)
const options = (updatedAt = now) => ({ updatedAt, newId: () => `hn-${(ids += 1)}`, deviceId: 'phone-a' })

const measured = (day: number, hour: number, minute = 0, second = 0, systolic = 128): HealthAppReading => ({
  measuredAt: time(day, hour, minute, second),
  measuredOn: dayKey(day),
  systolic,
  diastolic: 82,
})
const readOf = (list: readonly HealthAppReading[], over: Partial<HealthAppReadings> = {}): HealthAppReadings => ({
  readings: list,
  from: new Date(2026, 10, 28).toISOString(),
  to: now,
  isAllowed: true,
  ...over,
})
const settle = (list: readonly HealthAppReading[], over: Partial<HealthAppReadings> = {}, more: { openReadingId?: string; unlessHealthErasedSince?: number; updatedAt?: string } = {}) =>
  readings().settleImported(readOf(list, over), { ...options(), ...more })

const typed = (measuredOn: string, over: Partial<HealthNumberInput> = {}): HealthNumberInput => ({
  numberType: 'blood_pressure',
  value: 135,
  valueSecondary: 85,
  unit: 'mmHg',
  measuredOn,
  inTargetRange: 'yes',
  source: 'manual',
  ...over,
})

const fromServer = (id: string, day: number, hour: number, over: Partial<HealthNumberRowSyncRecord> = {}): HealthNumberRowSyncRecord => ({
  id,
  updatedAt: '2026-12-26T08:00:00.000000+00:00',
  deleted: false,
  deviceId: 'phone-b',
  numberType: 'blood_pressure',
  value: null,
  valueSecondary: null,
  unit: 'mmHg',
  measuredOn: dayKey(day),
  inTargetRange: null,
  source: 'health',
  savedAt: time(day, hour),
  measuredAt: time(day, hour),
  dateSetOn: null,
  ...over,
})
const goneOnServer = (id: string, measuredAt: string | null): HealthNumberRowSyncRecord => ({
  ...fromServer(id, 1, 1),
  deleted: true,
  numberType: null,
  unit: null,
  measuredOn: null,
  source: null,
  savedAt: null,
  measuredAt,
})

const live = async () => (await readings().listImportedReadings()).map(({ id, numbers, inTargetRange }) => [id, numbers?.value ?? null, inTargetRange])
// Without the health agreement, which goes again too after a restore of the server.
const waiting = async () =>
  (await createSyncOutboxRepository(db).peek(100)).filter(({ table }) => table !== 'consents').map(({ operation, record }) => ({ operation, id: record.id, deleted: record.deleted, measuredAt: record.measuredAt }))
const pushed = () => db.run('DELETE FROM sync_outbox')
const row = (id: string) => db.getFirst<Record<string, unknown>>('SELECT * FROM health_numbers WHERE id = ?', [id])
const changes = async () => (await readScoreChanges(db)).map(({ kind, day, isFirstDayGuess }) => `${kind} ${day}${isFirstDayGuess ? ', a guess' : ''}`)
const followed = async () => clearScoreChanges(db, await readScoreChanges(db))
const finishFirstPull = async () => {
  await createSyncStateRepository(db).set(syncedUserIdKey, 'account-1')
  await createSyncStateRepository(db).set(firstFullPullKey, 'account-1')
}

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('what is saved', () => {
  it('the newest reading only, with its numbers on this phone and none in the queue', async () => {
    expect(await settle([measured(20, 8), measured(26, 9, 0, 0, 131), measured(25, 8)])).toEqual({ isChanged: true })
    expect(await readings().listImportedReadings()).toEqual([
      {
        id: 'hn-1', numberType: 'blood_pressure', source: 'health', numbers: { value: 131, valueSecondary: 82 }, measuredOn: dayKey(26), measuredAt: time(26, 9),
        inTargetRange: null, savedAt: now, updatedAt: now,
      },
    ])
    const [entry] = await createSyncOutboxRepository(db).peek(10)
    expect(entry).toMatchObject({ operation: 'insert', record: { source: 'health', value: null, valueSecondary: null, measuredAt: time(26, 9), inTargetRange: null } })
    expect(entry?.record).not.toHaveProperty('dateSetOn')
    expect(JSON.stringify(entry)).not.toContain('131')
    // Nothing new: nothing is written.
    await pushed()
    expect(await settle([measured(26, 9, 0, 0, 131)])).toEqual({ isChanged: false })
    expect(await waiting()).toEqual([])
  })

  it('is not in the list of typed readings', async () => {
    await settle([measured(26, 9)])
    expect(await readings().listReadings()).toEqual([])
    expect(await readings().updateReading('hn-1', typed(dayKey(26)), { updatedAt: now })).toBeNull()
  })

  it('a newer one replaces the one without an answer, and "replaced" sends no time', async () => {
    await settle([measured(20, 8)])
    await pushed()
    await settle([measured(20, 8), measured(26, 9)])
    expect(await live()).toEqual([['hn-2', 128, null]])
    expect(await waiting()).toEqual([
      { operation: 'insert', id: 'hn-2', deleted: false, measuredAt: time(26, 9) },
      { operation: 'update', id: 'hn-1', deleted: true, measuredAt: null },
    ])
    const [, replaced] = await createSyncOutboxRepository(db).peek(10)
    expect(replaced?.record).toHaveProperty('measuredAt', null)
    expect(await row('hn-1')).toMatchObject({ measured_at: null, imported_value: null, imported_value_secondary: null })
  })

  it('an answered one stays, also next to a newer one', async () => {
    await settle([measured(20, 8)])
    await readings().answerImported('hn-1', 'yes', { updatedAt: time(20, 10) })
    await settle([measured(20, 8), measured(26, 9)])
    expect(await live()).toEqual([['hn-2', 128, null], ['hn-1', 128, 'yes']])
  })

  it('one that is older than the latest typed or answered reading is not saved', async () => {
    await readings().insertReading(typed(dayKey(26)), options(time(26, 20)))
    expect(await settle([measured(26, 9)])).toEqual({ isChanged: false })
    // Measured after the typed one was saved.
    expect(await settle([measured(26, 21)])).toEqual({ isChanged: true })
  })

  it('a later typed reading, or one moved to a later date, removes the one without an answer', async () => {
    const { id } = await readings().insertReading(typed(dayKey(10)), options(time(10, 9)))
    await settle([measured(26, 9)])
    // Another number doesn't count.
    await readings().insertReading(typed(dayKey(27), { numberType: 'hba1c', unit: 'percent', value: 5.4, valueSecondary: null }), options())
    expect(await live()).toHaveLength(1)
    await readings().updateReading(id, typed(dayKey(27)), { updatedAt: now })
    expect(await live()).toEqual([])
    await readings().deleteReading(id, { updatedAt: now })
    await settle([measured(26, 9)])
    expect(await live()).toHaveLength(1)
    await readings().insertReading(typed(dayKey(27)), options())
    expect(await live()).toEqual([])
  })

  it.each([[59, 1], [60, 2]])('measured %i seconds apart: %i answered reading(s) or one more', async (seconds, count) => {
    await settle([measured(26, 9)])
    await readings().answerImported('hn-1', 'no', { updatedAt: now })
    await settle([measured(26, 9), measured(26, 9, 0, seconds, 140)])
    expect(await live()).toHaveLength(count)
  })

  it('writes nothing after an erase since the read, or for a time after it', async () => {
    const unlessHealthErasedSince = await readHealthEraseCount(db)
    await eraseHealthData(db, { at: now, serverErasePending: false })
    expect(await settle([measured(26, 9)], {}, { unlessHealthErasedSince })).toEqual({ isChanged: false })
    expect(await settle([measured(27, 13)])).toEqual({ isChanged: false })
    expect(await live()).toEqual([])
  })
})

describe('the answer', () => {
  it('the first one sets the save time, later ones do not', async () => {
    await settle([measured(20, 8)], {}, { updatedAt: time(20, 9) })
    expect(await readings().answerImported('hn-1', 'not_sure', { updatedAt: time(22, 9) })).toMatchObject({ inTargetRange: 'not_sure', savedAt: time(22, 9) })
    expect(await readings().answerImported('hn-1', 'yes', { updatedAt: time(24, 9) })).toMatchObject({ inTargetRange: 'yes', savedAt: time(22, 9), updatedAt: time(24, 9) })
    expect((await createSyncOutboxRepository(db).peek(10))[0]?.record).toMatchObject({ inTargetRange: 'yes', savedAt: time(22, 9), value: null })
  })

  it('not where the numbers are missing, nor for a deleted or typed reading', async () => {
    await readings().putSyncRecords([fromServer('b-1', 20, 8)])
    const { id } = await readings().insertReading(typed(dayKey(10)), options())
    for (const other of ['b-1', id, 'unknown']) expect(await readings().answerImported(other, 'no', { updatedAt: now })).toBeNull()
    expect(await row('b-1')).toMatchObject({ in_target_range: null })
  })
})

describe('the numbers stay on the phone that read them', () => {
  it('another phone has none until its own health app has the reading; nothing is queued then', async () => {
    await readings().putSyncRecords([fromServer('b-1', 20, 8), fromServer('b-2', 10, 8, { inTargetRange: 'yes' })])
    expect(await live()).toEqual([['b-1', null, null], ['b-2', null, 'yes']])
    expect(await settle([measured(20, 8, 0, 30, 140), measured(20, 8, 0, 10, 131), measured(10, 8, 0, 0, 119)])).toEqual({ isChanged: true })
    expect(await live()).toEqual([['b-1', 131, null], ['b-2', 119, 'yes']])
    expect(await waiting()).toEqual([])
  })

  it('a download or the answer to an upload does not touch them', async () => {
    await settle([measured(20, 8)])
    const [sent] = [...(await readings().getSyncRecords(['hn-1'])).values()]
    await readings().putSyncRecords([{ ...sent!, inTargetRange: 'yes' }])
    expect(await live()).toEqual([['hn-1', 128, 'yes']])
  })

  it('the table refuses them in the synced columns, and on a typed reading', async () => {
    await settle([measured(20, 8)])
    await expect(db.run("UPDATE health_numbers SET value = 128, value_secondary = 82 WHERE id = 'hn-1'")).rejects.toThrow()
    await expect(db.run("UPDATE health_numbers SET measured_at = NULL WHERE id = 'hn-1'")).rejects.toThrow()
    const { id } = await readings().insertReading(typed(dayKey(10)), options())
    await expect(db.run('UPDATE health_numbers SET imported_value = 1, imported_value_secondary = 1 WHERE id = ?', [id])).rejects.toThrow()
    await expect(db.run('UPDATE health_numbers SET in_target_range = NULL WHERE id = ?', [id])).rejects.toThrow()
  })
})

describe('deleted in our app', () => {
  it('keeps only the time, and the reading never comes back; an older one can', async () => {
    await settle([measured(26, 9)])
    await pushed()
    await readings().deleteReading('hn-1', { updatedAt: now })
    expect(await waiting()).toEqual([{ operation: 'update', id: 'hn-1', deleted: true, measuredAt: time(26, 9) }])
    expect(await row('hn-1')).toEqual({
      id: 'hn-1', number_type: null, value: null, value_secondary: null, unit: null, measured_on: null, in_target_range: null, source: null, saved_at: null, date_set_on: null,
      measured_at: time(26, 9), imported_value: null, imported_value_secondary: null, updated_at: now, deleted: 1, device_id: 'phone-a',
    })
    await settle([measured(26, 9, 0, 59)])
    expect(await live()).toEqual([])
    await settle([measured(26, 9), measured(25, 9)])
    expect((await readings().listImportedReadings()).map(({ measuredAt }) => measuredAt)).toEqual([time(25, 9)])
  })

  it('the same reading saved twice goes with it, answered too', async () => {
    await readings().putSyncRecords([fromServer('b-1', 20, 8, { inTargetRange: 'yes' }), { ...fromServer('b-2', 20, 8, { inTargetRange: 'no' }), measuredAt: time(20, 8, 0, 40) }])
    expect(await live()).toHaveLength(2)
    await readings().deleteReading('b-1', { updatedAt: now })
    expect(await live()).toEqual([])
    expect(await waiting()).toEqual([
      { operation: 'update', id: 'b-1', deleted: true, measuredAt: time(20, 8) },
      { operation: 'update', id: 'b-2', deleted: true, measuredAt: null },
    ])
  })

  it("another phone's mark removes the reading here, answered too, without a read", async () => {
    await settle([measured(20, 8)])
    await readings().answerImported('hn-1', 'yes', { updatedAt: now })
    await readings().putSyncRecords([goneOnServer('b-1', time(20, 8, 0, 30))])
    expect(await live()).toEqual([])
    expect((await waiting()).at(-1)).toMatchObject({ id: 'hn-1', deleted: true, measuredAt: null })
  })

  it("a download without the mark doesn't take this phone's away, and the mark goes on in a new row", async () => {
    await settle([measured(26, 9)])
    await pushed()
    await readings().deleteReading('hn-1', { updatedAt: now })
    // Replaced on another phone first. The queue entry goes then (syncClient `mergePage`).
    await readings().putSyncRecords([goneOnServer('hn-1', null)])
    await db.run("DELETE FROM sync_outbox WHERE record_id = 'hn-1'")
    expect(await row('hn-1')).toMatchObject({ measured_at: time(26, 9) })
    const [entry, ...others] = await waiting()
    expect(others).toEqual([])
    expect(entry).toMatchObject({ operation: 'insert', deleted: true, measuredAt: time(26, 9) })
    expect(entry?.id).not.toBe('hn-1')
    // The same tombstone again adds no other.
    await readings().putSyncRecords([goneOnServer('hn-1', null)])
    expect(await waiting()).toHaveLength(1)
    await settle([measured(26, 9)])
    expect(await live()).toEqual([])
  })

  it('a reading the server no longer has is no deletion here; a mark it no longer has stays', async () => {
    await settle([measured(20, 8)])
    await readings().markDeleted(['hn-1'])
    expect(await row('hn-1')).toMatchObject({ deleted: 1, measured_at: null })
    await settle([measured(20, 8)])
    await readings().deleteReading('hn-2', { updatedAt: now })
    await readings().markDeleted(['hn-2'])
    expect(await row('hn-2')).toMatchObject({ measured_at: time(20, 8) })
  })

  it('a tombstone stored without the time gets it with the next download', async () => {
    await readings().putSyncRecords([goneOnServer('b-1', null)])
    await readings().putSyncRecords([goneOnServer('b-1', time(20, 8))])
    await settle([measured(20, 8)])
    expect(await live()).toEqual([])
  })

  // The marks need no table of their own only while the server keeps them at least as long as the phones read back.
  it('the server keeps a mark as long as a reading can be read', () => {
    const file = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    const kept = /function private\.tombstone_retention\(\)[\s\S]*?interval '(\d+) days'/.exec(file('../../../apps/backend/supabase/migrations/20261202100300_sync_cursor_expiry.sql'))
    const read = /coverageDayCount = (\d+)/.exec(file('../../platform-health/src/consts/health.ts'))
    expect(Number(kept?.[1])).toBeGreaterThanOrEqual(Number(read?.[1]))
  })
})

describe('deleted in the health app', () => {
  it.each([[true, []], [null, [measured(27, 8)]]])('permission %s: our copy and the answer go, and it may come back', async (isAllowed, left) => {
    await settle([measured(20, 8)])
    await readings().answerImported('hn-1', 'yes', { updatedAt: now })
    await settle(left, { isAllowed })
    expect(await row('hn-1')).toMatchObject({ deleted: 1, measured_at: null })
    await settle([...left, measured(20, 8)], { isAllowed })
    expect((await readings().listImportedReadings()).length).toBe(1)
  })

  it.each<[string, Partial<HealthAppReadings>]>([
    ['the permission is not granted', { isAllowed: false }],
    ['an iPhone reads nothing at all', { isAllowed: null }],
    ['its time is before what was read', { from: time(20, 8, 0, 1) }],
  ])('stays when %s', async (_, over) => {
    await settle([measured(20, 8)])
    expect(await settle([], over)).toEqual({ isChanged: false })
    expect(await live()).toHaveLength(1)
  })

  it('stays on a phone that never had the numbers', async () => {
    await readings().putSyncRecords([fromServer('b-1', 20, 8, { inTargetRange: 'yes' })])
    await settle([])
    expect(await live()).toEqual([['b-1', null, 'yes']])
  })
})

describe('the same reading saved by two phones', () => {
  it('the answered one stays, and gets the numbers', async () => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([fromServer('z-1', 20, 8, { inTargetRange: 'no' })])
    expect(await live()).toEqual([['z-1', 128, 'no']])
  })

  it.each([[20, 'a-1'], [-20, 'hn-1']])('two without an answer: the one measured later stays (%i seconds after this one)', async (seconds, kept) => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([{ ...fromServer('a-1', 20, 8), measuredAt: time(20, 8, 0, seconds) }])
    expect(await live()).toEqual([[kept, 128, null]])
  })

  // The date is the one of the phone that read it. On a flight it differs, and must not change which one stays.
  it.each([['a-1', 'hn-1'], ['z-1', 'z-1']])('at the same moment the higher id stays, whatever the dates (%s came)', async (id, kept) => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([{ ...fromServer(id, 20, 8), measuredOn: dayKey(id === 'a-1' ? 21 : 19) }])
    expect(await live()).toEqual([[kept, 128, null]])
  })

  it('one replaced and the other new in one download: the numbers move to the one that stays (RF-282)', async () => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([goneOnServer('hn-1', null), fromServer('z-1', 20, 8, { inTargetRange: 'yes' })])
    expect(await live()).toEqual([['z-1', 128, 'yes']])
  })

  it('a replaced one gives its numbers to no other reading', async () => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([goneOnServer('hn-1', null), fromServer('z-1', 20, 9)])
    expect(await live()).toEqual([['z-1', null, null]])
  })

  it('deleted here and the other copy new in one download: nothing stays', async () => {
    await settle([measured(20, 8)])
    await readings().putSyncRecords([goneOnServer('hn-1', time(20, 8)), fromServer('z-1', 20, 8)])
    expect(await live()).toEqual([])
    expect(await db.getAll('SELECT id FROM health_numbers WHERE imported_value IS NOT NULL')).toEqual([])
  })

  it.each([
    ['the earliest', [128, null, null]],
    ['the middle one', [null, 128, null]],
    ['the last', [null, null, 128]],
  ])('three copies: the one that stays gets the numbers of %s', async (_name, numbers) => {
    // Written past the rule, as three phones could leave them.
    for (const [index, value] of numbers.entries()) {
      await db.run(
        `INSERT INTO health_numbers (id, number_type, unit, measured_on, measured_at, source, imported_value, imported_value_secondary, saved_at, updated_at)
         VALUES (?, 'blood_pressure', 'mmHg', ?, ?, 'health', ?, ?, ?, ?)`,
        [`copy-${index}`, dayKey(20), time(20, 8, 0, index * 20), value, value === null ? null : 82, now, now],
      )
    }
    await readings().putSyncRecords([])
    expect(await live()).toEqual([['copy-2', 128, null]])
  })

  // a, b and c, 50 seconds apart: a is the same reading as b, and b as c, but not a as c.
  it.each([['a', 'b', 'c'], ['c', 'b', 'a'], ['b', 'c', 'a'], ['b', 'a', 'c']])('phones with only a part of the readings never empty each other (ids %s, %s, %s)', async (...ids) => {
    const all = ids.map((id, index) => ({ ...fromServer(id, 20, 9), measuredAt: time(20, 9, 0, index * 50) }))
    const [first, second, third] = all
    const parts = [[first, third], all, [first, second], [second, third], [first], [third]].map((part) => part.filter((record) => record !== undefined))
    const phones = []
    for (const part of parts) {
      db = await openMemoryDatabase()
      await runMigrations(db, migrations)
      await readings().putSyncRecords(part)
      const kept = (await live()).map(([id]) => id)
      phones.push({ db, dropped: part.filter(({ id }) => !kept.includes(id)).map(({ id }) => id) })
    }
    // Then each gets everything, and what the others dropped.
    const dropped = new Set(phones.flatMap((phone) => phone.dropped))
    for (const phone of phones) {
      db = phone.db
      await readings().putSyncRecords(all.map((record) => (dropped.has(record.id) ? goneOnServer(record.id, null) : record)))
      expect(await live()).toEqual([[third?.id, null, null]])
    }
  })
})

describe('while the page of a reading without an answer is open (Q-H8)', () => {
  it('a newer one waits until it closes; a deletion does not', async () => {
    await settle([measured(20, 8)])
    const list = [measured(20, 8), measured(26, 9)]
    expect(await settle(list, {}, { openReadingId: 'hn-1' })).toEqual({ isChanged: false })
    expect(await live()).toEqual([['hn-1', 128, null]])
    await settle(list)
    expect(await live()).toEqual([['hn-2', 128, null]])
    await settle([measured(27, 8)], {}, { openReadingId: 'hn-2' })
    expect(await live()).toEqual([])
  })

  it('gone because of another phone: replaced or deleted', async () => {
    const [open] = [{ id: 'hn-1', measuredAt: time(20, 8), measuredOn: dayKey(20) }]
    await settle([measured(20, 8)])
    expect(await readings().whatBecameOf(open!)).toBeNull()
    await readings().putSyncRecords([goneOnServer('hn-1', null)])
    expect(await readings().whatBecameOf(open!)).toBe('deleted')
    await readings().putSyncRecords([fromServer('b-0', 19, 8)])
    expect(await readings().whatBecameOf(open!)).toBe('deleted')
    await readings().putSyncRecords([fromServer('b-1', 26, 9)])
    expect(await readings().whatBecameOf(open!)).toBe('replaced')
    await readings().putSyncRecords([goneOnServer('hn-1', time(20, 8))])
    expect(await readings().whatBecameOf(open!)).toBe('deleted')
    expect(await readings().whatBecameOf({ ...open!, id: 'erased' })).toBe('deleted')
  })
})

describe('past scores', () => {
  it('one without an answer that arrives, is replaced or is deleted marks no day', async () => {
    await finishFirstPull()
    await settle([measured(20, 8)])
    await settle([measured(20, 8), measured(24, 8)])
    await readings().putSyncRecords([fromServer('b-1', 25, 8)])
    await readings().deleteReading('b-1', { updatedAt: now })
    await readings().putSyncRecords([fromServer('b-2', 26, 8)])
    await readings().markDeleted(['b-2'])
    expect(await live()).toEqual([])
    expect(await changes()).toEqual([])
  })

  it('answered here: from the day of the answer, and not again for a correction', async () => {
    await settle([measured(20, 8)], {}, { updatedAt: time(20, 9) })
    await readings().answerImported('hn-1', 'yes', { updatedAt: time(22, 9) })
    expect(await changes()).toEqual([`readingArrived ${dayKey(22)}`])
    await followed()
    await readings().answerImported('hn-1', 'no', { updatedAt: time(24, 9) })
    expect(await changes()).toEqual([])
    await readings().deleteReading('hn-1', { updatedAt: now })
    expect(await changes()).toEqual([`readingDeleted ${dayKey(21)}, a guess`])
  })

  it('answered on another phone, here without an answer before: from the day of the answer', async () => {
    await finishFirstPull()
    await settle([measured(20, 8)])
    await readings().putSyncRecords([fromServer('hn-1', 20, 8, { inTargetRange: 'yes', savedAt: time(23, 9) })])
    expect(await changes()).toEqual([`readingArrived ${dayKey(23)}`])
  })

  it('an answered one gone from the health app: from the day of the answer', async () => {
    await settle([measured(20, 8)])
    await readings().answerImported('hn-1', 'yes', { updatedAt: time(22, 9) })
    await followed()
    await settle([])
    expect(await changes()).toEqual([`readingDeleted ${dayKey(21)}, a guess`])
  })
})

describe('after a flight east (RF-283)', () => {
  const zone = process.env.TZ
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  // Answered at 20:30 on 20 December in London, which is 05:30 on the 21st in Tokyo. The score of the 20th counted it.
  const answeredInLondon = async () => {
    process.env.TZ = 'Europe/London'
    await settle([{ measuredAt: '2026-12-20T08:00:00.000Z', measuredOn: '2026-12-20', systolic: 128, diastolic: 82 }])
    await readings().answerImported('hn-1', 'yes', { updatedAt: '2026-12-20T20:30:00.000Z' })
    await followed()
    process.env.TZ = 'Asia/Tokyo'
  }

  it('a deleted reading is followed from the day that counted it', async () => {
    await answeredInLondon()
    await readings().deleteReading('hn-1', { updatedAt: now })
    expect(await changes()).toEqual(['readingDeleted 2026-12-20, a guess'])
  })

  it('and one an erase taken over from the account removes', async () => {
    await answeredInLondon()
    await bindAccount(db, 'user-1', 'email')
    await createHealthEraseStore(db, () => 'request').takeOverErase({ healthEpoch: 1, erasedAt: '2026-12-22T12:00:00.000400+00:00' })
    expect(await changes()).toEqual(['readingDeleted 2026-12-20, a guess'])
  })
})

describe('export and deletions', () => {
  it('the export has the numbers, the time and the answer, never a mark', async () => {
    await settle([measured(20, 8)])
    await readings().deleteReading('hn-1', { updatedAt: now })
    await settle([measured(26, 9)])
    const { health_numbers: rows } = await exportLocalData(db)
    expect(rows).toHaveLength(1)
    expect(rows?.[0]).toMatchObject({ source: 'health', measured_at: time(26, 9), imported_value: 128, imported_value_secondary: 82, in_target_range: null, value: null })
  })

  it('"Delete my health information" removes readings, numbers and marks', async () => {
    await settle([measured(20, 8)])
    await readings().deleteReading('hn-1', { updatedAt: now })
    await settle([measured(26, 9)])
    await eraseHealthData(db, { at: now, serverErasePending: false })
    expect(await db.getAll('SELECT * FROM health_numbers')).toEqual([])
    expect(await waiting()).toEqual([])
  })

  it('an erase taken over from the account removes those measured before it, answered or marked too; typed ones stay', async () => {
    await readings().insertReading(typed(dayKey(1)), options(time(1, 9)))
    await settle([measured(18, 8)])
    await readings().deleteReading('hn-2', { updatedAt: now })
    await settle([measured(19, 8)])
    await readings().answerImported('hn-3', 'yes', { updatedAt: time(20, 9) })
    await settle([measured(19, 8), measured(20, 12)])
    await followed()
    await bindAccount(db, 'user-1', 'email')
    // As the server writes it.
    const erasedAt = time(20, 12).replace('.000Z', '.000400+00:00')
    await createHealthEraseStore(db, () => 'request').takeOverErase({ healthEpoch: 1, erasedAt })
    expect(await db.getAll('SELECT id FROM health_numbers ORDER BY id')).toEqual([{ id: 'hn-1' }, { id: 'hn-4' }])
    expect((await waiting()).map(({ id }) => id).sort()).toEqual(['hn-1', 'hn-4'])
    expect(await changes()).toEqual([`readingDeleted ${dayKey(19)}, a guess`])
  })
})

describe('after the server was restored (5.3.12)', () => {
  it('a mark goes without its stamp, a replaced one and a live one with theirs', async () => {
    const stamp = (second: number) => `2026-12-26T08:00:0${second}.000001+00:00`
    await readings().putSyncRecords([
      { ...goneOnServer('mark', time(20, 8)), updatedAt: stamp(1) },
      { ...goneOnServer('replaced', null), updatedAt: stamp(2) },
      { ...fromServer('live', 26, 9), updatedAt: stamp(3) },
    ])
    expect(await followServerRestore(db, { current: 'r1', restores: [{ id: 'r1', since: '2026-12-25T00:00:00.000000+00:00' }] })).toBe(true)
    const queued = (await createSyncOutboxRepository(db).peek(10)).filter(({ table }) => table !== 'consents').map(({ id, operation, originalStamp, record }) => [id, operation, originalStamp, record.measuredAt])
    expect(queued).toEqual([
      ['mark', 'insert', null, time(20, 8)],
      ['replaced', 'insert', stamp(2), null],
      ['live', 'insert', stamp(3), time(26, 9)],
    ])
  })
})

describe('the migration', () => {
  const isBefore = migrations.findIndex(({ name }) => name === 'health_numbers_from_health')

  it('keeps every row and all that waits, and downloads the readings once more', async () => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, isBefore))
    const columns = 'id, number_type, value, value_secondary, unit, measured_on, in_target_range, source, saved_at, updated_at, deleted, device_id, date_set_on'
    const insert = (values: SqlParams) => db.run(`INSERT INTO health_numbers (${columns}) VALUES (${values.map(() => '?').join(', ')})`, values)
    await insert(['n-1', 'blood_pressure', 128, 82, 'mmHg', dayKey(1), 'yes', 'manual', time(1, 9), time(1, 9), 0, 'phone-a', dayKey(1)])
    await insert(['n-2', 'hba1c', 5.4, null, 'percent', dayKey(2), 'not_sure', 'lab_photo', time(2, 9), time(2, 9), 0, null, null])
    await insert(['n-3', null, null, null, null, null, null, null, null, time(3, 9), 1, 'phone-b', null])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.health_numbers', 'a'), ('fullPull.health_numbers', '[\"n-1\"]'), ('cursor.focus', 'b')")
    await db.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('health_numbers', 'n-1', 'update', '{\"id\":\"n-1\"}', 1)")
    const select = `SELECT ${columns} FROM health_numbers ORDER BY id`
    const queue = 'SELECT table_name, record_id, operation, record, sequence FROM sync_outbox'
    const before = [await db.getAll(select), await db.getAll(queue)]

    expect(await runMigrations(db, migrations)).toMatchObject({ applied: ['health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })

    expect([await db.getAll(select), await db.getAll(queue)]).toEqual(before)
    expect(await db.getAll('SELECT measured_at, imported_value FROM health_numbers WHERE measured_at IS NOT NULL OR imported_value IS NOT NULL')).toEqual([])
    expect(await db.getAll('SELECT key, value FROM sync_state WHERE key <> \'outbox.sequence\' ORDER BY key')).toEqual([{ key: 'cursor.focus', value: 'b' }, { key: 'fullPull.health_numbers', value: '[]' }])
  })

  it('a phone that never synced gets no download mark', async () => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, isBefore))
    await runMigrations(db, migrations)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE '%health_numbers'")).toEqual([])
  })

  it('back: an older app refuses the newer database and changes nothing', async () => {
    await settle([measured(20, 8)])
    await expect(runMigrations(db, migrations.slice(0, isBefore))).rejects.toMatchObject({ code: 'databaseNewerThanApp' })
    expect(await live()).toHaveLength(1)
  })
})
