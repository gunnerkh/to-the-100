import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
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
  await storeHealthYes(db)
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

describe('a day logged on another phone (RF-157)', () => {
  const isMarked = async (onDay = day) => (await repository.loadDay(onDay))?.loggedOnOtherPhone
  const acknowledgeAll = async () => outbox.acknowledge(await outbox.peek(10))

  it('a row that is new here is marked, whichever phone it names', async () => {
    await repository.putSyncRecords([remote(), remote({ id: 'own', day: '2026-11-29', deviceId: 'phone-a' }), remote({ id: 'none', day: '2026-11-28', deviceId: null })])
    expect([await isMarked(), await isMarked('2026-11-29'), await isMarked('2026-11-28')]).toEqual([true, true, true])
  })

  it('this phone\'s own row stays unmarked when it comes back, and is marked once it names another phone or none', async () => {
    for (const deviceId of ['phone-b', null]) {
      const onDay = deviceId === null ? '2026-11-29' : day
      await repository.addLog(onDay, lunch, options())
      const id = (await repository.loadDay(onDay))?.id ?? ''
      await acknowledgeAll()
      await repository.putSyncRecords([remote({ id, day: onDay, deviceId: 'phone-a' })])
      expect(await isMarked(onDay)).toBe(false)
      await repository.putSyncRecords([remote({ id, day: onDay, deviceId })])
      expect(await isMarked(onDay)).toBe(true)
    }
  })

  it('the mark stays after a log here and after the row comes back with this phone\'s name', async () => {
    await repository.putSyncRecords([remote()])
    expect(await repository.addLog(day, lunch, options())).toMatchObject({ loggedOnOtherPhone: true, logCount: 1 })
    await acknowledgeAll()
    await repository.putSyncRecords([remote({ deviceId: 'phone-a' })])
    expect(await isMarked()).toBe(true)
  })

  it('a row that waits to be sent is marked when another phone\'s row for the day is left out', async () => {
    await repository.addLog(day, lunch, options())
    await repository.putSyncRecords([remote()])
    expect(await repository.loadDay(day)).toMatchObject({ id: 'f-1', loggedOnOtherPhone: true })
  })

  it('the server\'s row for a day both phones logged is marked, also with this phone\'s name and grams', async () => {
    await repository.addLog(day, beer, options())
    await repository.removeRecords(['f-1'])
    await repository.putSyncRecords([remote({ deviceId: 'phone-a' })])
    expect(await repository.loadDay(day)).toMatchObject({ id: 'server-1', logCount: 1, loggedOnOtherPhone: true })
  })

  it('a row that never named a phone counts as another phone\'s', async () => {
    await repository.addLog(day, lunch, { ...options(), deviceId: undefined })
    await acknowledgeAll()
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: null })])
    expect(await isMarked()).toBe(true)
  })

  it('this phone\'s own row, deleted and then back, counts as new', async () => {
    await repository.addLog(day, lunch, options())
    await acknowledgeAll()
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: 'phone-a', deleted: true })])
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: 'phone-a' })])
    expect(await isMarked()).toBe(true)
  })

  it('a day whose logs wait for the server\'s row is marked when a log comes first', async () => {
    await repository.addLog(day, beer, options())
    await repository.removeRecords(['f-1'])
    expect(await repository.addLog(day, lunch, options())).toMatchObject({ loggedOnOtherPhone: true, logCount: 2 })
  })

  it.each([0, 1])('mergeInto: the kept row gets the mark of a removed row that has it (%s), also when it has logs of its own', async (mark) => {
    await repository.addLog(day, beer, options())
    await repository.addLog('2026-11-29', lunch, options())
    await db.run("UPDATE food_days SET logged_on_other_phone = ? WHERE id = 'f-2'", [mark])
    await repository.removeRecords(['f-2'], { mergeInto: 'f-1' })
    expect(await repository.loadDay(day)).toMatchObject({ id: 'f-1', logCount: 1, loggedOnOtherPhone: mark === 1 })
  })

  it('a deleted row has no mark, and gets one when it comes back', async () => {
    await repository.putSyncRecords([remote()])
    await repository.putSyncRecords([remote({ deleted: true })])
    expect(await db.getFirst('SELECT logged_on_other_phone AS mark FROM food_days')).toEqual({ mark: 0 })
    await repository.putSyncRecords([remote({ deviceId: 'phone-a' })])
    expect(await isMarked()).toBe(true)
  })

  it('the server says that several phones logged the day: marked, also with this phone\'s name on it, and a later "no" does not undo it', async () => {
    await repository.addLog(day, lunch, options())
    await acknowledgeAll()
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: 'phone-a', severalPhones: false })])
    expect(await isMarked()).toBe(false)
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: 'phone-a', severalPhones: true })])
    expect(await isMarked()).toBe(true)
    await repository.putSyncRecords([remote({ id: 'f-1', deviceId: 'phone-a', severalPhones: false })])
    expect(await isMarked()).toBe(true)
  })

  it('a day only the other phone logged is marked, although the server says "no": its grams are not here', async () => {
    await repository.putSyncRecords([remote({ severalPhones: false })])
    expect(await isMarked()).toBe(true)
  })

  it('neither the mark nor the server\'s answer is in the record for the server', async () => {
    await repository.putSyncRecords([remote({ severalPhones: true })])
    expect((await repository.getSyncRecords(['server-1'])).get('server-1')).toEqual(remote())
  })

  it('migration 19 marks the stored days, empties deleted ones and queues nothing', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 18))
    await old.run(
      `INSERT INTO food_days (id, day, source, alcohol_grams, log_count, updated_at, deleted) VALUES
         ('live', '2026-11-30', 'photo', 13, 1, 't', 0), ('gone', '2026-11-29', NULL, 0, 0, 't', 1)`,
    )
    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 18, applied: ['food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })
    expect(await old.getAll('SELECT id, alcohol_grams, log_count, logged_on_other_phone, updated_at FROM food_days ORDER BY id')).toEqual([
      { id: 'gone', alcohol_grams: 0, log_count: 0, logged_on_other_phone: 0, updated_at: 't' },
      { id: 'live', alcohol_grams: 13, log_count: 1, logged_on_other_phone: 1, updated_at: 't' },
    ])
    await old.run("UPDATE food_days SET deleted = 1 WHERE id = 'live'")
    expect(await old.getFirst("SELECT logged_on_other_phone AS mark FROM food_days WHERE id = 'live'")).toEqual({ mark: 0 })
    expect(await createSyncOutboxRepository(old).size()).toBe(0)
  })
})
