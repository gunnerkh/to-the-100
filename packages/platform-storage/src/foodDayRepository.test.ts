import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createFoodDayRepository, type FoodDayRepository } from './foodDayRepository'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let repository: FoodDayRepository
let ids = 0
const options = (updatedAt = '2026-11-30T12:00:00.000Z') => ({ updatedAt, newId: () => `f-${(ids += 1)}` })
const day = '2026-11-30'

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
  repository = createFoodDayRepository(db)
})

describe('food day repository', () => {
  it('returns null for a day with no confirmed log', async () => {
    expect(await repository.loadDay(day)).toBeNull()
  })

  it('stores the first confirmed log of the day', async () => {
    const saved = await repository.addLog(
      day,
      { goodGroups: ['beansLentilsSoy', 'vegetables'], limitGroups: [], alcoholGrams: 0, source: 'photo' },
      options(),
    )
    expect(saved).toEqual({
      id: 'f-1',
      day,
      goodGroups: ['beansLentilsSoy', 'vegetables'],
      limitGroups: [],
      source: 'photo',
      alcoholGrams: 0,
      logCount: 1,
      loggedOnOtherPhone: false,
      updatedAt: '2026-11-30T12:00:00.000Z',
    })
  })

  it('joins the groups of a later log and adds its grams, keeping one record per day', async () => {
    await repository.addLog(day, { goodGroups: ['vegetables'], limitGroups: ['sugaryDrinks'], alcoholGrams: 13.02, source: 'photo' }, options())
    const saved = await repository.addLog(
      day,
      { goodGroups: ['vegetables', 'fruit'], limitGroups: [], alcoholGrams: 13.02, source: 'voice' },
      options('2026-11-30T19:00:00.000Z'),
    )
    expect(saved).toMatchObject({
      id: 'f-1',
      goodGroups: ['vegetables', 'fruit'],
      limitGroups: ['sugaryDrinks'],
      source: 'voice',
      logCount: 2,
      updatedAt: '2026-11-30T19:00:00.000Z',
    })
    expect(saved.alcoholGrams).toBeCloseTo(26.04)
    expect(await db.getAll('SELECT id FROM food_days')).toHaveLength(1)
  })

  // The app says "wasn't saved" when this fails, so it may fail only when nothing was stored.
  it('a log that is stored never looks like one that failed: nothing is read after the commit', async () => {
    let isCommitted = false
    const refuseAfterCommit = async <Result>(read: () => Promise<Result>): Promise<Result> => {
      if (isCommitted) throw new Error('The database can not be read')
      return read()
    }
    const failing: SqlDatabase = {
      ...db,
      getFirst: (...args: Parameters<SqlDatabase['getFirst']>) => refuseAfterCommit(() => db.getFirst(...args)) as never,
      getAll: (...args: Parameters<SqlDatabase['getAll']>) => refuseAfterCommit(() => db.getAll(...args)) as never,
      transaction: async (work) => {
        await db.transaction(work)
        isCommitted = true
      },
    }
    const saving = createFoodDayRepository(failing).addLog(day, { goodGroups: ['vegetables'], limitGroups: [], alcoholGrams: 0, source: 'voice' }, options())
    await expect(saving).resolves.toMatchObject({ day, logCount: 1 })
    expect(await repository.loadDay(day)).toMatchObject({ logCount: 1 })
  })

  it('lists days in order and leaves other days alone', async () => {
    await repository.addLog('2026-11-29', { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 0, source: 'voice' }, options())
    await repository.addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: 9.47, source: 'photo' }, options())
    const days = await repository.listDays('2026-11-29', day)
    expect(days.map((record) => record.day)).toEqual(['2026-11-29', day])
    expect(days[0]?.goodGroups).toEqual(['fruit'])
  })

  it('refuses negative or broken grams', async () => {
    await expect(
      repository.addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: -1, source: 'photo' }, options()),
    ).rejects.toThrow()
    await expect(
      repository.addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: Number.NaN, source: 'photo' }, options()),
    ).rejects.toThrow()
    expect(await repository.loadDay(day)).toBeNull()
  })
})
