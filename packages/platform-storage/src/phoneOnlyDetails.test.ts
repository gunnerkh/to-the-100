import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { wholeCheckIn } from '../testing/wholeCheckIn'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { createFoodDayRepository } from './foodDayRepository'
import { countSleepTimesToCompare, hasFoodLogDetails, hasUnsentSleepTimes } from './phoneOnlyDetails'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

const day = '2026-12-01'
let db: SqlDatabase
let ids = 0
const options = () => ({ updatedAt: '2026-12-01T20:00:00.000Z', newId: () => `id-${(ids += 1)}` })

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('what only this phone has', () => {
  it('nothing on a new phone', async () => {
    expect([await hasUnsentSleepTimes(db), await hasFoodLogDetails(db)]).toEqual([false, false])
  })

  it('sleep times: a check-in without them does not count, and a deleted one no longer does', async () => {
    const checkIns = createCheckInRepository(db)
    await checkIns.saveAnswers(day, { mood: 4 }, options())
    expect(await hasUnsentSleepTimes(db)).toBe(false)
    await checkIns.saveAnswers(day, { sleepStart: '23:00' }, options())
    expect(await hasUnsentSleepTimes(db)).toBe(true)
    await checkIns.deleteDay(day, options())
    expect(await hasUnsentSleepTimes(db)).toBe(false)
  })

  it('sleep times: only while the account does not have them (RF-210 part S)', async () => {
    const checkIns = createCheckInRepository(db)
    await checkIns.saveAnswers(day, { sleepStart: '2026-11-30T23:00:00.000Z', sleepEnd: '2026-12-01T07:00:00.000Z' }, options())
    await db.run('DELETE FROM sync_outbox')
    // With nothing waiting it is the whole record.
    const [sent] = (await checkIns.getSyncRecords(await checkIns.listIds())).values()
    await checkIns.putSyncRecords([{ ...wholeCheckIn(sent), updatedAt: '2026-12-01T20:00:01.000000+00:00' }])
    expect(await hasUnsentSleepTimes(db)).toBe(false)
    await checkIns.saveAnswers(day, { sleepStart: null, sleepEnd: null }, options())
    expect(await hasUnsentSleepTimes(db)).toBe(false)
  })

  it('sleep times from before they synced count until the account has them, and once in the sign-out count', async () => {
    const checkIns = createCheckInRepository(db)
    await checkIns.saveAnswers(day, { mood: 4 }, options())
    await db.run("UPDATE checkins SET sleep_start = '2026-11-30T23:00:00.000Z', sleep_end = '2026-12-01T07:00:00.000Z', sleep_sync = 2")
    expect(await hasUnsentSleepTimes(db)).toBe(true)
    // The check-in itself waits: the outbox counts it.
    expect(await countSleepTimesToCompare(db)).toBe(0)
    await db.run('DELETE FROM sync_outbox')
    expect(await countSleepTimesToCompare(db)).toBe(1)
  })

  it('food logs: a log counts also without alcohol; a day that came from the account does not', async () => {
    await db.run("INSERT INTO food_days (id, day, source, updated_at) VALUES ('other', '2026-11-30', 'photo', 't')")
    expect(await hasFoodLogDetails(db)).toBe(false)
    await createFoodDayRepository(db).addLog(day, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 0, source: 'photo' }, options())
    expect(await hasFoodLogDetails(db)).toBe(true)
  })
})
