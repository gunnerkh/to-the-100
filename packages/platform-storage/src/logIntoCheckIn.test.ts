import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { createFoodDayRepository, type LogCheckIn } from './foodDayRepository'
import { runMigrations } from './runMigrations'
import { readScoreChanges } from './scoreChanges'
import type { SqlDatabase } from './types'

// RF-312 part 3: a confirmed meal log fills in the check-in of its day, in the same transaction. Two phones: the app's
// logNumber.test.ts.

let db: SqlDatabase
let ids = 0
const day = '2026-12-26'
const options = () => ({ updatedAt: '2026-12-26T10:00:00.000Z', newId: () => `new-${(ids += 1)}`, deviceId: 'phone-a' })
const checkIn: LogCheckIn = { fillsDrinks: true, drinksFor: (grams) => Math.round(grams / 10) }
type Meal = { good?: string[]; limit?: string[]; grams?: number }
const log = ({ good = [], limit = [], grams = 0 }: Meal, given: LogCheckIn | undefined = checkIn) =>
  createFoodDayRepository(db).addLog(day, { goodGroups: good, limitGroups: limit, alcoholGrams: grams, source: 'photo' }, { ...options(), checkIn: given })
const stored = () => createCheckInRepository(db).loadDay(day)
const waiting = async () => {
  const entry = await db.getFirst<{ record: string }>("SELECT record FROM sync_outbox WHERE table_name = 'checkins'")
  return entry && (JSON.parse(entry.record) as Record<string, unknown>)
}

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('what a log puts into the day', () => {
  it('its groups join the day\'s, "None of these" gives way, and a limit group is a "Yes", also over "No"', async () => {
    await createCheckInRepository(db).saveAnswers(day, { goodGroups: [], limitAnswer: false }, options())
    await log({ good: ['fruit'], limit: ['verySalty'] })
    await log({ good: ['vegetables', 'fruit'] })
    expect(await stored()).toMatchObject({ goodGroups: ['fruit', 'vegetables'], limitAnswer: true, limitGroups: ['verySalty'] })
  })

  it('without limit groups it leaves that question unanswered, and without groups and drinks it makes no check-in', async () => {
    const food = { ...checkIn, fillsDrinks: false }
    await log({}, food)
    expect(await stored()).toBeNull()
    await log({ good: ['fruit'] }, food)
    expect(await stored()).toMatchObject({ goodGroups: ['fruit'], limitAnswer: null, drinks: null })
  })

  it('the number of the day, rounded over the whole day and never above 50', async () => {
    await log({ grams: 14 })
    await log({ grams: 14 })
    expect(await stored()).toMatchObject({ drinks: 3, drinksFromLog: true })
    await log({ grams: 1500 })
    expect(await stored()).toMatchObject({ drinks: 50, drinksFromLog: true })
  })

  it("only this phone's new drinks go on top of another phone's number from a log", async () => {
    await log({ grams: 20 })
    await db.run('DELETE FROM sync_outbox')
    await db.run('UPDATE checkins SET drinks = 5')
    await log({ grams: 10 })
    expect(await stored()).toMatchObject({ drinks: 6, drinksFromLog: true })
    expect(await waiting()).toMatchObject({ drinks: 6, drinksFromLog: true, drinksSeen: 5 })
  })

  it('a number without a mark stays, and nothing about drinks is sent', async () => {
    await createCheckInRepository(db).saveAnswers(day, { drinks: 1 }, options())
    await db.run('DELETE FROM sync_outbox')
    await log({ good: ['fruit'], grams: 30 })
    expect(await stored()).toMatchObject({ drinks: 1 })
    expect(await waiting()).toEqual({ id: 'new-1', updatedAt: options().updatedAt, deleted: false, deviceId: 'phone-a', day, logGoodGroups: ['fruit'] })
  })

  it('only drinks, on a day with a number the person gave: nothing is sent, and no past score follows', async () => {
    await createCheckInRepository(db).saveAnswers(day, { drinks: 1 }, options())
    await db.run('DELETE FROM sync_outbox')
    await createFoodDayRepository(db).addLog(day, { goodGroups: [], limitGroups: [], alcoholGrams: 30, source: 'photo' }, { ...options(), updatedAt: '2026-12-27T10:00:00.000Z', checkIn })
    expect(await stored()).toMatchObject({ drinks: 1, updatedAt: options().updatedAt })
    expect([await waiting(), await readScoreChanges(db)]).toEqual([null, []])
  })

  it('the past score of the day follows', async () => {
    await createFoodDayRepository(db).addLog(day, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 0, source: 'photo' }, { ...options(), updatedAt: '2026-12-27T10:00:00.000Z', checkIn })
    expect(await readScoreChanges(db)).toMatchObject([{ kind: 'checkInAnswered', day }])
  })

  it('left out, or not for the drinks: the check-in has nothing of them', async () => {
    await createFoodDayRepository(db).addLog(day, { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 20, source: 'photo' }, options())
    expect(await stored()).toBeNull()
    await log({ good: ['fruit'], grams: 20 }, { ...checkIn, fillsDrinks: false })
    expect(await stored()).toMatchObject({ goodGroups: ['fruit'], drinks: null })
  })
})

describe('both or neither', () => {
  it.each(['checkins', 'sync_outbox'])('a failure while %s is written stores no meal and no answer', async (table) => {
    const condition = table === 'checkins' ? '' : "WHEN NEW.table_name = 'checkins'"
    await db.run(`CREATE TRIGGER full_disk BEFORE INSERT ON ${table} ${condition} BEGIN SELECT RAISE(ABORT, 'disk full'); END`)
    await expect(log({ good: ['fruit'], grams: 20 })).rejects.toThrow('disk full')
    for (const name of ['food_days', 'checkins']) expect(await db.getAll(`SELECT * FROM ${name}`)).toEqual([])
    expect(await db.getAll("SELECT * FROM sync_outbox WHERE table_name IN ('food_days', 'checkins')")).toEqual([])
  })

  it('without the health agreement: a log with alcohol stores nothing, and one with 0 g leaves the drinks alone', async () => {
    const repository = createFoodDayRepository(db, { checkHealthAgreement: async () => 'healthOff' })
    const meal = { goodGroups: ['fruit'], limitGroups: [], source: 'photo' as const }
    await expect(repository.addLog(day, { ...meal, alcoholGrams: 10 }, { ...options(), checkIn })).rejects.toMatchObject({ code: 'healthConsentRequired' })
    expect(await stored()).toBeNull()
    await repository.addLog(day, { ...meal, alcoholGrams: 0 }, { ...options(), checkIn })
    expect(await stored()).toMatchObject({ goodGroups: ['fruit'], drinks: null })
  })
})

describe('phone migration 32', () => {
  it('a waiting number gets its mark and then "none" as shown before, one without a mark nothing; the check-ins are downloaded once more, and no row changes', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.filter(({ version }) => version < 32))
    await old.run("INSERT INTO checkins (id, day, drinks, drinks_from_log, updated_at) VALUES ('log', '2026-12-24', 2, 1, 't'), ('own', '2026-12-25', 3, NULL, 't'), ('mood', '2026-12-26', NULL, NULL, 't')")
    const entry = (id: string, record: object, sequence: number) =>
      old.run("INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES ('checkins', ?, 'update', ?, ?)", [id, JSON.stringify({ id, ...record }), sequence])
    await entry('log', { drinks: 2 }, 1)
    await entry('own', { drinks: 3 }, 2)
    await entry('mood', { mood: 4 }, 3)
    await old.run("INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', 'a'), ('cursor.focus', 'b')")
    const rows = await old.getAll('SELECT * FROM checkins ORDER BY id')

    expect(await runMigrations(old, migrations)).toMatchObject({ applied: ['outbox_changes_after_restore'] })

    expect(await old.getAll('SELECT * FROM checkins ORDER BY id')).toEqual(rows)
    const entries = await old.getAll<{ record: string; server_stamp: null; changes_after: null }>('SELECT record, server_stamp, changes_after FROM sync_outbox ORDER BY sequence')
    expect(entries.map(({ record }) => JSON.parse(record) as unknown)).toEqual([
      { id: 'log', drinks: 2, drinksFromLog: true, drinksSeen: -1 },
      { id: 'own', drinks: 3, drinksFromLog: null, drinksSeen: null },
      { id: 'mood', mood: 4 },
    ])
    for (const { server_stamp: stamp, changes_after: changes } of entries) expect([stamp, changes]).toEqual([null, null])
    expect(await old.getAll("SELECT key, value FROM sync_state WHERE key LIKE 'cursor.%' OR key LIKE 'fullPull.%' ORDER BY key")).toEqual([
      { key: 'cursor.focus', value: 'b' },
      { key: 'fullPull.checkins', value: '[]' },
    ])
  })

  it('a phone that never downloaded the check-ins gets no mark of a full download', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.filter(({ version }) => version < 32))
    await runMigrations(old, migrations)
    expect(await old.getAll("SELECT key FROM sync_state WHERE key LIKE 'fullPull.%'")).toEqual([])
  })
})
