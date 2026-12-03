import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData, localTableClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import { createTobaccoRepository, type TobaccoInput } from './tobaccoRepository'
import type { SqlDatabase } from './types'

let db: SqlDatabase
let ids = 0
const options = (updatedAt = '2026-12-03T09:00:00.000Z') => ({ updatedAt, newId: () => `t-${(ids += 1)}`, deviceId: 'device-1' })

const smoker: TobaccoInput = {
  status: 'current',
  quitDate: null,
  products: ['cigarettes'],
  smokingAtHome: false,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('tobacco (architecture 6.3, migration 11)', () => {
  it('has no row on a new install', async () => {
    expect(await createTobaccoRepository(db).load()).toBeNull()
  })

  it('stores the answer and reads it back', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    expect(await repository.load()).toEqual({ ...smoker, id: 't-1', updatedAt: '2026-12-03T09:00:00.000Z' })
  })

  it('keeps one live row: a plan updates the same row, and answered_on only moves when the caller moves it', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    await repository.save({ ...smoker, status: 'quitting', quitDate: '2026-12-04' }, options('2026-12-03T10:00:00.000Z'))
    expect(await repository.load()).toMatchObject({ id: 't-1', status: 'quitting', quitDate: '2026-12-04', answeredOn: '2026-11-20' })
    expect((await db.getFirst<{ n: number }>('SELECT count(*) AS n FROM tobacco'))?.n).toBe(1)
  })

  it('refuses a live row without a status, a plan without a quit date, and a date that is not a day', async () => {
    await expect(db.run("INSERT INTO tobacco (id, updated_at) VALUES ('x', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, updated_at) VALUES ('x', 'quitting', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, quit_date, updated_at) VALUES ('x', 'quitting', '4 Dec', 't')")).rejects.toThrow()
    await expect(db.run("INSERT INTO tobacco (id, status, updated_at) VALUES ('x', 'paused', 't')")).rejects.toThrow()
  })

  it('a tombstone keeps no content (5.3.5): status is nullable there and emptied with the rest', async () => {
    const repository = createTobaccoRepository(db)
    await repository.save({ ...smoker, status: 'quitting', quitDate: '2026-12-04' }, options())
    await db.run("UPDATE tobacco SET deleted = 1 WHERE id = 't-1'")
    const row = await db.getFirst<Record<string, unknown>>("SELECT * FROM tobacco WHERE id = 't-1'")
    expect(row).toMatchObject({ status: null, quit_date: null, products: '[]', smoking_at_home: null, answered_on: null, stopped_ago: null })
    expect(Object.keys(tombstoneContent.tobacco ?? {}).sort()).toEqual(
      ['answered_on', 'products', 'quit_date', 'smoking_at_home', 'status', 'stopped_ago'].sort(),
    )
    expect(await repository.load()).toBeNull()
  })

  it('is health data: the erase deletes it, the export has the live row and never a tombstone', async () => {
    expect(localTableClasses.tobacco).toBe('health')
    const repository = createTobaccoRepository(db)
    await repository.save(smoker, options())
    expect((await exportLocalData(db)).tobacco).toEqual([
      expect.objectContaining({ id: 't-1', status: 'current', products: '["cigarettes"]', answered_on: '2026-11-20' }),
    ])

    await db.run("UPDATE tobacco SET deleted = 1 WHERE id = 't-1'")
    expect((await exportLocalData(db)).tobacco).toEqual([])

    await repository.save(smoker, options())
    await eraseHealthData(db, { at: '2026-12-03T11:00:00.000Z', serverErasePending: false })
    expect((await db.getFirst<{ n: number }>('SELECT count(*) AS n FROM tobacco'))?.n).toBe(0)
  })
})
