import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createCheckInRepository } from './checkInRepository'
import { exportLocalData } from './exportLocalData'
import { createFoodDayRepository, type FoodDayRepository } from './foodDayRepository'
import { eraseHealthData } from './healthErase'
import { hasRowFromOtherPhone, markOtherPhoneSeen, otherPhoneSeenKey, readOtherPhoneSeen } from './otherPhone'
import { runMigrations } from './runMigrations'
import type { FoodDaySyncRecord, SqlDatabase } from './types'

// RF-267 (Dr. Fatima, 31 Dec 2026): "another phone uses this account", and what it means for the days with a meal log.

let db: SqlDatabase
let foodDays: FoodDayRepository
let ids = 0
const options = { updatedAt: '2026-11-30T12:00:00.000Z', newId: () => `f-${(ids += 1)}`, deviceId: 'phone-a' }
const lunch = { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' as const }
const marksOf = async () => (await foodDays.listDays('2026-11-01', '2026-11-30')).map(({ day, loggedOnOtherPhone }) => [day, loggedOnOtherPhone])

// This phone's own row as the server answers it: its name is on it.
const own = (id: string, day: string): FoodDaySyncRecord => ({
  id, updatedAt: '2026-11-30T13:00:00.000000+00:00', deleted: false, deviceId: 'phone-a', day, goodGroups: ['vegetables'], limitGroups: [], source: 'photo',
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  // Without a name, or it would be a row of another phone.
  await db.run('UPDATE consents SET device_id = NULL')
  foodDays = createFoodDayRepository(db)
})

describe('another phone uses this account', () => {
  it('is not known at first; once seen it stays, and only the first time says so', async () => {
    expect(await readOtherPhoneSeen(db)).toBe(false)
    expect(await markOtherPhoneSeen(db)).toBe(true)
    expect(await readOtherPhoneSeen(db)).toBe(true)
    expect(await markOtherPhoneSeen(db)).toBe(false)
  })

  it('marks every live food day once: before, nobody watched for the other phone', async () => {
    await foodDays.addLog('2026-11-28', lunch, options)
    await foodDays.addLog('2026-11-29', lunch, options)
    await foodDays.markDeleted(['f-2'])
    await markOtherPhoneSeen(db)
    expect(await marksOf()).toEqual([['2026-11-28', true]])
    expect(await db.getFirst('SELECT logged_on_other_phone AS mark FROM food_days WHERE id = ?', ['f-2'])).toEqual({ mark: 0 })
    // A meal logged here afterwards is this phone's own until the server answers.
    await foodDays.addLog('2026-11-30', lunch, options)
    await markOtherPhoneSeen(db)
    expect(await marksOf()).toEqual([['2026-11-28', true], ['2026-11-30', false]])
  })

  it('afterwards marks each food day that comes from the server, also with this phone\'s own name on it', async () => {
    await foodDays.addLog('2026-11-30', lunch, options)
    await foodDays.putSyncRecords([own('f-1', '2026-11-30')])
    expect(await marksOf()).toEqual([['2026-11-30', false]])
    await markOtherPhoneSeen(db)
    await foodDays.addLog('2026-11-29', lunch, options)
    await foodDays.putSyncRecords([own('f-2', '2026-11-29')])
    expect(await marksOf()).toEqual([['2026-11-29', true], ['2026-11-30', true]])
  })

  it('a server that says who logged marks only the days several phones logged', async () => {
    await markOtherPhoneSeen(db)
    for (const [day, severalPhones] of [['2026-11-28', false], ['2026-11-29', true], ['2026-11-30', undefined]] as const) {
      const { id } = await foodDays.addLog(day, lunch, options)
      await foodDays.putSyncRecords([{ ...own(id, day), ...(severalPhones === undefined ? {} : { severalPhones }) }])
    }
    expect(await marksOf()).toEqual([['2026-11-28', false], ['2026-11-29', true], ['2026-11-30', true]])
  })

  it('stays after "Delete my health information", and is not in the export', async () => {
    await markOtherPhoneSeen(db)
    expect(JSON.stringify(await exportLocalData(db))).not.toContain(otherPhoneSeenKey)
    await eraseHealthData(db, { at: '2026-11-30T14:00:00.000Z', serverErasePending: false })
    expect(await readOtherPhoneSeen(db)).toBe(true)
  })
})

describe('a row another phone wrote', () => {
  it('is found in any table; this phone\'s own rows and rows without a name are not', async () => {
    expect(await hasRowFromOtherPhone(db, 'phone-a')).toBe(false)
    await foodDays.addLog('2026-11-30', lunch, options)
    await foodDays.addLog('2026-11-29', lunch, { ...options, deviceId: null })
    expect(await hasRowFromOtherPhone(db, 'phone-a')).toBe(false)
    await createCheckInRepository(db).saveAnswers('2026-11-30', { drinks: 0 }, { ...options, deviceId: 'phone-b' })
    expect(await hasRowFromOtherPhone(db, 'phone-a')).toBe(true)
  })

  it('also when only a health agreement answer names it', async () => {
    await db.run(
      `INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at, device_id) VALUES ('c-1', 'healthProcessing', '0.1-uk', 1, 't', 't', 'phone-b')`,
    )
    expect(await hasRowFromOtherPhone(db, 'phone-a')).toBe(true)
  })
})
