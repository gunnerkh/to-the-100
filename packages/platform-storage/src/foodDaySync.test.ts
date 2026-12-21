import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createFoodDayRepository, type FoodDayRepository } from './foodDayRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository, type SyncOutboxRepository } from './syncOutboxRepository'
import type { FoodDaySyncRecord, SqlDatabase } from './types'

let db: SqlDatabase
let repository: FoodDayRepository
let outbox: SyncOutboxRepository
let ids = 0
const options = (updatedAt = '2026-11-30T12:00:00.000Z') => ({ updatedAt, newId: () => `f-${(ids += 1)}`, deviceId: 'phone-a' })
const day = '2026-11-30'
const beer = { goodGroups: [], limitGroups: [], alcoholGrams: 13.02, source: 'voice' as const }
const lunch = { goodGroups: ['vegetables'], limitGroups: ['sugaryDrinks'], alcoholGrams: 0, source: 'photo' as const }

const remote = (overrides: Partial<FoodDaySyncRecord> = {}): FoodDaySyncRecord => ({
  id: 'server-1',
  updatedAt: '2026-11-30T13:00:00.000000+00:00',
  deleted: false,
  deviceId: 'phone-b',
  day,
  goodGroups: ['fruit'],
  limitGroups: [],
  source: 'photo',
  ...overrides,
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  repository = createFoodDayRepository(db)
  outbox = createSyncOutboxRepository(db)
})

describe('food days for sync', () => {
  it('queues the first log of a day as an insert with only the server columns', async () => {
    await repository.addLog(day, lunch, options())
    const [entry] = await outbox.peek(10)
    expect(entry).toMatchObject({ table: 'food_days', id: 'f-1', operation: 'insert' })
    expect(entry?.record).toEqual({
      id: 'f-1',
      updatedAt: '2026-11-30T12:00:00.000Z',
      deleted: false,
      deviceId: 'phone-a',
      day,
      goodGroups: ['vegetables'],
      limitGroups: ['sugaryDrinks'],
      source: 'photo',
    })
    // Grams and the log count never leave the phone.
    expect(entry?.record).not.toHaveProperty('alcoholGrams')
    expect(entry?.record).not.toHaveProperty('logCount')
  })

  it('a later log of the same day keeps one waiting insert with the joined groups', async () => {
    await repository.addLog(day, lunch, options())
    await repository.addLog(day, { ...lunch, goodGroups: ['fruit'], source: 'voice' }, options('2026-11-30T19:00:00.000Z'))
    const entries = await outbox.peek(10)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ operation: 'insert', record: { goodGroups: ['vegetables', 'fruit'], source: 'voice' } })
  })

  it('a log after the push queues an update', async () => {
    await repository.addLog(day, lunch, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await repository.addLog(day, beer, options('2026-11-30T20:00:00.000Z'))
    expect((await outbox.peek(10))[0]).toMatchObject({ operation: 'update', record: { id: 'f-1' } })
  })

  it('pulled records keep this phone\'s grams and log count, and queue nothing', async () => {
    await repository.addLog(day, beer, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await repository.putSyncRecords([remote({ id: 'f-1', goodGroups: ['fruit'] })])
    expect(await repository.loadDay(day)).toMatchObject({ id: 'f-1', goodGroups: ['fruit'], logCount: 1 })
    expect((await repository.loadDay(day))?.alcoholGrams).toBeCloseTo(13.02)
    expect(await outbox.size()).toBe(0)
  })

  it('a pulled record for a day this phone already has (pushed) replaces it and takes its local columns', async () => {
    await repository.addLog(day, beer, options())
    const [pushed] = await outbox.peek(10)
    if (!pushed) throw new Error('nothing queued')
    await outbox.acknowledge([pushed])
    await repository.putSyncRecords([remote()])
    const live = await repository.loadDay(day)
    expect(live).toMatchObject({ id: 'server-1', goodGroups: ['fruit'], logCount: 1 })
    expect(live?.alcoholGrams).toBeCloseTo(13.02)
    expect((await repository.getSyncRecords(['f-1'])).get('f-1')?.deleted).toBe(true)
  })

  it('a pulled record for a day with unpushed local logs is skipped (the push adopts it on the server)', async () => {
    await repository.addLog(day, lunch, options())
    await repository.putSyncRecords([remote()])
    expect(await repository.loadDay(day)).toMatchObject({ id: 'f-1', goodGroups: ['vegetables'] })
    expect(await repository.listIds()).toEqual(['f-1'])
  })

  it('mergeInto a tombstone: the grams and log count are held and go onto it when the server record revives it (RF-114)', async () => {
    // One live record per day: a removed record with logs can only meet a tombstone target (emptied by the trigger).
    await repository.putSyncRecords([remote({ deleted: true })])
    await repository.addLog(day, beer, options())
    await outbox.discard([{ table: 'food_days', id: 'f-1' }])

    await repository.removeRecords(['f-1'], { mergeInto: 'server-1' })
    await repository.putSyncRecords([remote()])

    const live = await repository.loadDay(day)
    expect(live).toMatchObject({ id: 'server-1', goodGroups: ['fruit'], logCount: 1 })
    expect(live?.alcoholGrams).toBeCloseTo(13.02)
    expect(await repository.listIds()).toEqual(['server-1'])
    expect(await outbox.size()).toBe(0)
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('mergeInto a live record with no logs on this phone gives it an older carry for the day (RF-114)', async () => {
    await repository.addLog(day, beer, options())
    await db.run("UPDATE food_days SET deleted = 1 WHERE id = 'f-1'")
    await repository.putSyncRecords([remote()])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('carry.food_days.2026-11-30', '{\"alcohol_grams\":8,\"log_count\":2}')")

    await repository.removeRecords(['f-1'], { mergeInto: 'server-1' })

    expect(await db.getFirst("SELECT alcohol_grams, log_count FROM food_days WHERE id = 'server-1'")).toEqual({
      alcohol_grams: 8,
      log_count: 2,
    })
    expect(await repository.listIds()).toEqual(['server-1'])
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('reviving a tombstone over a replaced live record with no logs still takes the day\'s carry (RF-114)', async () => {
    await repository.putSyncRecords([remote({ deleted: true })])
    await repository.putSyncRecords([remote({ id: 'old' })])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('carry.food_days.2026-11-30', '{\"alcohol_grams\":8,\"log_count\":2}')")

    await repository.putSyncRecords([remote()])

    expect(await db.getFirst("SELECT alcohol_grams, log_count FROM food_days WHERE id = 'server-1'")).toEqual({
      alcohol_grams: 8,
      log_count: 2,
    })
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'carry.%'")).toEqual([])
  })

  it('mergeInto never replaces the logs of a live record that has some on this phone (RF-114)', async () => {
    await repository.addLog(day, beer, options())
    await db.run("UPDATE food_days SET deleted = 1 WHERE id = 'f-1'")
    await repository.putSyncRecords([remote()])
    await db.run("UPDATE food_days SET alcohol_grams = 26, log_count = 2 WHERE id = 'server-1'")
    await db.run("INSERT INTO sync_state (key, value) VALUES ('carry.food_days.2026-11-30', '{\"alcohol_grams\":8,\"log_count\":1}')")

    await repository.removeRecords(['f-1'], { mergeInto: 'server-1' })

    expect(await db.getFirst("SELECT alcohol_grams, log_count FROM food_days WHERE id = 'server-1'")).toEqual({
      alcohol_grams: 26,
      log_count: 2,
    })
  })

  it('a rekeyed insert carries the local columns to the server\'s record for the day', async () => {
    await repository.addLog(day, beer, options())
    await repository.removeRecords(['f-1'])
    expect(await repository.listIds()).toEqual([])
    await repository.putSyncRecords([remote({ id: 'server-9' })])
    const live = await repository.loadDay(day)
    expect(live).toMatchObject({ id: 'server-9', logCount: 1 })
    expect(live?.alcoholGrams).toBeCloseTo(13.02)
  })

  it('tombstones from the server hide the day without queueing', async () => {
    await repository.putSyncRecords([remote()])
    await repository.putSyncRecords([remote({ deleted: true })])
    expect(await repository.loadDay(day)).toBeNull()
    await repository.putSyncRecords([remote({ id: 'server-2' })])
    await repository.markDeleted(['server-2'])
    expect(await repository.loadDay(day)).toBeNull()
    expect(await outbox.size()).toBe(0)
  })
})
