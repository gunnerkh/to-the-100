import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { wholeCheckIn } from '../testing/wholeCheckIn'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { tombstoneContent, tombstoneNullColumns } from './consts/tombstoneContent'
import { createFocusRepository } from './focusRepository'
import { createFoodDayRepository } from './foodDayRepository'
import { createPeriodicAnswersRepository } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'

// Dr. Fatima, Export privacy check R2: a tombstone keeps only id, its natural key, deleted, updated_at and device_id.

let db: SqlDatabase
let ids = 0
const options = (updatedAt = '2026-11-29T20:00:00.000Z') => ({ updatedAt, newId: () => `id-${(ids += 1)}`, deviceId: 'device-1' })
const deleteOptions = { updatedAt: '2026-11-30T08:00:00.000Z', deviceId: 'device-2' }

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

// A stored row as an export (or anyone reading the table) would see it.
const storedRow = (table: string, id: string) => db.getFirst<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id])

// Every content column holds its empty value. Only the columns the table has: a test that stops at an earlier
// migration (10) runs before later columns exist (focus.counts_from, 13). That every listed column exists at the
// latest version is its own test below.
const expectEmptied = async (table: string, id: string) => {
  const row = await storedRow(table, id)
  expect(row?.deleted).toBe(1)
  const content = tombstoneContent[table] ?? {}
  for (const [column, literal] of Object.entries(content)) {
    if (row && !(column in row)) continue
    const empty = literal === 'NULL' ? null : literal === "'[]'" ? '[]' : Number(literal)
    expect({ column, value: row?.[column] }).toEqual({ column, value: empty })
  }
  return row
}

const outbox = async () => createSyncOutboxRepository(db).peek(100)

describe('a deletion on this phone', () => {
  it('check-in: every answer and the local-only times go; id, day, updated_at and device_id stay', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers(
      '2026-11-29',
      { mood: 2, moodTags: ['lonely'], rested: 3, drinks: 2, smokeFree: false, goodGroups: ['vegetables'], limitAnswer: true, limitGroups: ['sweets'] },
      options(),
    )
    await repository.setDoneAt('2026-11-29', '2026-11-29T21:00:00.000Z', options())
    const { id } = (await db.getFirst<{ id: string }>("SELECT id FROM checkins WHERE day = '2026-11-29'")) ?? { id: '' }
    await db.run("UPDATE checkins SET sleep_start = '23:00', sleep_end = '07:00' WHERE id = ?", [id])

    await repository.deleteDay('2026-11-29', deleteOptions)
    const row = await expectEmptied('checkins', id)
    expect(row).toMatchObject({ id, day: '2026-11-29', updated_at: deleteOptions.updatedAt, device_id: 'device-2' })
    expect(await repository.loadDay('2026-11-29')).toBeNull()
  })

  it('check-in: the delete still syncs, as an update with deleted true, the day and no content', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers('2026-11-29', { mood: 2 }, options())
    const outboxRepository = createSyncOutboxRepository(db)
    await outboxRepository.acknowledge(await outboxRepository.peek(10))
    await repository.deleteDay('2026-11-29', deleteOptions)
    const entries = await outbox()
    const last = entries[entries.length - 1]
    expect(last).toMatchObject({ table: 'checkins', operation: 'update' })
    expect(last?.record).toMatchObject({ deleted: true, day: '2026-11-29' })
    for (const field of ['mood', 'moodTags', 'doneAt']) expect(last?.record).not.toHaveProperty(field)
  })

  it('weekly answers: every answer and completed_at go; the week stays', async () => {
    const repository = createWeeklyAnswersRepository(db)
    await repository.saveAnswers('2026-11-23', { socialDays: 3, callShare: 0.5, strengthDays: 2, sittingHours: 6, tvHours: 2, cigarettes: 40 }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM weekly_answers')) ?? { id: '' }
    await repository.deleteWeek('2026-11-23', deleteOptions)
    expect(await expectEmptied('weekly_answers', id)).toMatchObject({ week_start: '2026-11-23' })
    const entries = await outbox()
    expect(entries[entries.length - 1]?.record).toMatchObject({ deleted: true, weekStart: '2026-11-23', socialDays: null, cigarettes: null })
  })

  it('periodic answer: type, day, value and item answers all go (no natural key: the date is content), pushed as null', async () => {
    const repository = createPeriodicAnswersRepository(db)
    await repository.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 17, itemAnswers: [4, 3, 3, 4, 3] }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM periodic_answers')) ?? { id: '' }
    await repository.deleteAnswer(id, deleteOptions)
    expect(await expectEmptied('periodic_answers', id)).toMatchObject({ answer_type: null, answered_on: null, value: null })
    const entries = await outbox()
    expect(entries[entries.length - 1]).toMatchObject({
      table: 'periodic_answers',
      record: { id, deleted: true, answerType: null, answeredOn: null, value: null, itemAnswers: null },
    })
  })

  it('focus: pillar, action, progress and dismissed pillars go; the week stays; pushed as null', async () => {
    const repository = createFocusRepository(db)
    await repository.saveFocus({ weekStart: '2026-11-30', pillar: 'activity', action: 'walk', progressDays: 3, dismissedPillars: ['sleep'] }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM focus')) ?? { id: '' }
    await repository.deleteFocus('2026-11-30', deleteOptions)
    expect(await expectEmptied('focus', id)).toMatchObject({ week_start: '2026-11-30', pillar: null, action: null })
    const entries = await outbox()
    expect(entries[entries.length - 1]?.record).toMatchObject({
      deleted: true,
      weekStart: '2026-11-30',
      pillar: null,
      action: null,
      dismissedPillars: [],
    })
    // Not sent since RF-23 (plan section 6).
    expect(entries[entries.length - 1]?.record).not.toHaveProperty('progressDays')
    expect(await repository.listFocus('2026-11-01', '2026-12-31')).toEqual([])
  })
})

describe('the other ways a row becomes a tombstone', () => {
  it('a tombstone pulled from the server with content is stored empty, and the day is gone', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers('2026-11-29', { mood: 2 }, options())
    await db.run('DELETE FROM sync_outbox')
    const [record] = [...(await repository.getSyncRecords([(await db.getFirst<{ id: string }>('SELECT id FROM checkins'))?.id ?? ''])).values()]
    if (!record) throw new Error('no record')
    await repository.putSyncRecords([{ ...wholeCheckIn(record), mood: 5, deleted: true, updatedAt: '2026-11-30T09:00:00+00:00' }])
    await expectEmptied('checkins', record.id)
    expect(await repository.loadDay('2026-11-29')).toBeNull()
  })

  it('a pulled tombstone for an id this phone never had is stored empty', async () => {
    const weekly = createWeeklyAnswersRepository(db)
    await weekly.putSyncRecords([
      {
        id: 'w-remote',
        weekStart: '2026-11-16',
        socialDays: 4,
        callShare: 1,
        strengthDays: 1,
        sittingHours: 5,
        tvHours: 1,
        cigarettes: 3,
        completedAt: '2026-11-22T19:00:00+00:00',
        updatedAt: '2026-11-30T09:00:00+00:00',
        deleted: true,
        deviceId: 'device-3',
      },
    ])
    await expectEmptied('weekly_answers', 'w-remote')
  })

  it('markDeleted and a rekey tombstone are emptied as well', async () => {
    const focus = createFocusRepository(db)
    await focus.saveFocus({ weekStart: '2026-11-30', pillar: 'sleep', action: 'bed', progressDays: 2, dismissedPillars: [] }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM focus')) ?? { id: '' }
    await focus.markDeleted([id])
    await expectEmptied('focus', id)

    const checkIns = createCheckInRepository(db)
    await checkIns.saveAnswers('2026-11-28', { mood: 3 }, options())
    const local = (await db.getFirst<{ id: string }>("SELECT id FROM checkins WHERE day = '2026-11-28'"))?.id ?? ''
    await db.run('DELETE FROM sync_outbox')
    const [record] = [...(await checkIns.getSyncRecords([local])).values()]
    if (!record) throw new Error('no record')
    // Another phone's live record for the same day replaces this phone's row (synced, nothing waiting).
    await checkIns.putSyncRecords([{ ...wholeCheckIn(record), id: 'c-remote', mood: 4, updatedAt: '2026-11-30T09:00:00+00:00' }])
    await expectEmptied('checkins', local)
    expect(await checkIns.loadDay('2026-11-28')).toMatchObject({ mood: 4 })
  })

  it('a pulled food-day tombstone with a null source is stored, and the day is gone', async () => {
    const foodDays = createFoodDayRepository(db)
    await foodDays.addLog('2026-11-29', { goodGroups: ['fruit'], limitGroups: [], alcoholGrams: 0, source: 'photo' }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM food_days')) ?? { id: '' }
    const pulled = { goodGroups: [], limitGroups: [], source: null, deleted: true, updatedAt: '2026-11-30T09:00:00+00:00', deviceId: 'device-3' }
    await foodDays.putSyncRecords([
      { ...pulled, id, day: '2026-11-29' },
      { ...pulled, id: 'f-remote', day: '2026-11-28' },
    ])
    await expectEmptied('food_days', id)
    await expectEmptied('food_days', 'f-remote')
    expect(await foodDays.loadDay('2026-11-29')).toBeNull()
  })

  it('pulled periodic-answer and focus tombstones with null content are stored', async () => {
    const pulled = { deleted: true, updatedAt: '2026-11-30T09:00:00+00:00', deviceId: null }
    await createPeriodicAnswersRepository(db).putSyncRecords([
      { ...pulled, id: 'p-remote', answerType: null, answeredOn: null, value: null, itemAnswers: null },
    ])
    await createFocusRepository(db).putSyncRecords([
      { ...pulled, id: 'fo-remote', weekStart: '2026-11-30', pillar: null, action: null, progressDays: 0, dismissedPillars: [] },
    ])
    await expectEmptied('periodic_answers', 'p-remote')
    await expectEmptied('focus', 'fo-remote')
  })

  it('a live row with null in a relaxed column is refused by the table itself', async () => {
    const liveInserts = [
      "INSERT INTO food_days (id, day, source, updated_at) VALUES ('x', '2026-11-29', NULL, 't')",
      "INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('x', 'who5', '2026-11-29', NULL, 't')",
      "INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('x', '2026-11-30', 'sleep', NULL, 't')",
    ]
    for (const statement of liveInserts) await expect(db.run(statement)).rejects.toThrow(/CHECK constraint failed/)
    const live = { id: 'p-live', answerType: null, answeredOn: '2026-11-29', value: 3, itemAnswers: null, deleted: false, updatedAt: 't', deviceId: null }
    await expect(createPeriodicAnswersRepository(db).putSyncRecords([live])).rejects.toThrow()
  })

  it('a live row is never touched', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers('2026-11-29', { mood: 2, drinks: 1 }, options())
    expect(await repository.loadDay('2026-11-29')).toMatchObject({ mood: 2, drinks: 1 })
  })
})

describe('migrations 9 and 10: tombstones already stored', () => {
  it('empties existing tombstones once, leaves live rows and the outbox alone', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 8))
    await old.run(
      `INSERT INTO checkins (id, day, mood, drinks, done_at, updated_at, deleted, device_id) VALUES
         ('c-gone', '2026-11-20', 1, 3, '2026-11-20T21:00:00.000Z', 't', 1, 'd'),
         ('c-live', '2026-11-21', 4, 0, NULL, 't', 0, 'd')`,
    )
    await old.run(
      `INSERT INTO food_days (id, day, good_groups, limit_groups, source, alcohol_grams, log_count, updated_at, deleted) VALUES
         ('f-gone', '2026-11-20', '["vegetables"]', '["sweets"]', 'photo', 24, 2, 't', 1)`,
    )
    await old.run(
      `INSERT INTO weekly_answers (id, week_start, social_days, completed_at, updated_at, deleted) VALUES
         ('w-gone', '2026-11-16', 5, '2026-11-22T19:00:00.000Z', 't', 1)`,
    )
    await old.run(
      `INSERT INTO periodic_answers (id, answer_type, answered_on, value, item_answers, updated_at, deleted) VALUES
         ('p-gone', 'who5', '2026-11-22', 9, '[1,2,2,2,2]', 't', 1)`,
    )
    await old.run(
      `INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, deleted) VALUES
         ('fo-gone', '2026-11-23', 'mood', 'call', 4, '["sleep"]', 't', 1)`,
    )
    const before = await createSyncOutboxRepository(old).peek(100)

    expect(await runMigrations(old, migrations)).toMatchObject({ applied: ['clear_tombstone_content', 'tombstone_content_nullable', 'create_tobacco', 'mark_tobacco_copy', 'create_focus_days', 'create_health_numbers', 'profile_sync', 'create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })
    db = old
    await expectEmptied('checkins', 'c-gone')
    await expectEmptied('food_days', 'f-gone')
    await expectEmptied('weekly_answers', 'w-gone')
    await expectEmptied('periodic_answers', 'p-gone')
    await expectEmptied('focus', 'fo-gone')
    expect(await storedRow('checkins', 'c-live')).toMatchObject({ mood: 4, drinks: 0 })
    expect(await createSyncOutboxRepository(old).peek(100)).toEqual(before)
  })

  it('every listed column exists in its table (a renamed column fails here)', async () => {
    for (const [table, content] of Object.entries(tombstoneContent)) {
      const columns = (await db.getAll<{ name: string }>(`PRAGMA table_info(${table})`)).map((column) => column.name)
      for (const column of Object.keys(content)) expect({ table, column, exists: columns.includes(column) }).toEqual({ table, column, exists: true })
      for (const kept of ['id', 'deleted', 'updated_at', 'device_id']) expect(Object.keys(content)).not.toContain(kept)
    }
  })

  it('every relaxed column is emptied to NULL, nullable, and required on a live row', async () => {
    for (const [table, columns] of Object.entries(tombstoneNullColumns)) {
      const info = await db.getAll<{ name: string; notnull: number }>(`PRAGMA table_info(${table})`)
      const sql = (await db.getFirst<{ sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", [table]))?.sql ?? ''
      for (const column of columns) {
        expect({ table, column, empty: tombstoneContent[table]?.[column] }).toEqual({ table, column, empty: 'NULL' })
        expect({ table, column, notnull: info.find((row) => row.name === column)?.notnull }).toEqual({ table, column, notnull: 0 })
        expect(sql).toContain(`CHECK (deleted = 1 OR ${column} IS NOT NULL)`)
      }
    }
  })
})

describe('migration 10: the rebuild', () => {
  type SchemaObject = { type: string; name: string; tbl_name: string; sql: string | null }
  const schema = async (database: SqlDatabase) =>
    database.getAll<SchemaObject>("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name")
  const rebuilt = Object.keys(tombstoneNullColumns)

  const atVersion9 = async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 9))
    await old.run(
      `INSERT INTO food_days (id, day, good_groups, limit_groups, source, alcohol_grams, log_count, updated_at, deleted, device_id) VALUES
         ('f-live', '2026-11-21', '["fruit"]', '[]', 'photo', 12.5, 2, 't1', 0, 'd'),
         ('f-gone', '2026-11-20', '[]', '[]', 'voice', 0, 0, 't2', 1, 'd')`,
    )
    await old.run(
      `INSERT INTO periodic_answers (id, answer_type, answered_on, value, item_answers, updated_at, deleted, device_id) VALUES
         ('p-live', 'weight', '2026-11-22', 72.4, NULL, 't3', 0, 'd'),
         ('p-gone', 'who5', '2026-11-15', 9, NULL, 't4', 1, 'd')`,
    )
    await old.run(
      `INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, deleted, device_id) VALUES
         ('fo-live', '2026-11-30', 'sleep', 'bedBy23', 2, '["food"]', 't5', 0, 'd'),
         ('fo-gone', '2026-11-23', 'mood', 'call', 0, '[]', 't6', 1, 'd')`,
    )
    return old
  }

  const liveRows = async (database: SqlDatabase) => ({
    food: await database.getAll('SELECT * FROM food_days WHERE deleted = 0 ORDER BY id'),
    periodic: await database.getAll('SELECT * FROM periodic_answers WHERE deleted = 0 ORDER BY id'),
    focus: await database.getAll('SELECT * FROM focus WHERE deleted = 0 ORDER BY id'),
  })

  // Up to migration 10 only, so a later migration's new objects (11: tobacco) don't count as a change here.
  const throughVersion10 = migrations.slice(0, 10)

  it('keeps every row, index and trigger; only the three tables and their triggers change', async () => {
    const old = await atVersion9()
    const before = await schema(old)
    const liveBefore = await liveRows(old)

    expect(await runMigrations(old, throughVersion10)).toMatchObject({ fromVersion: 9, applied: ['tombstone_content_nullable'] })
    const after = await schema(old)

    const names = (objects: SchemaObject[]) => objects.map(({ type, name, tbl_name }) => ({ type, name, tbl_name }))
    expect(names(after)).toEqual(names(before))
    const changed = (object: SchemaObject) => (object.type === 'table' || object.type === 'trigger') && rebuilt.includes(object.tbl_name)
    expect(after.filter((object) => !changed(object))).toEqual(before.filter((object) => !changed(object)))
    expect(after.filter((object) => object.type === 'trigger' && rebuilt.includes(object.tbl_name))).toHaveLength(6)
    expect(await liveRows(old)).toEqual(liveBefore)
    for (const table of rebuilt) expect(await old.getAll(`SELECT id FROM ${table}`)).toHaveLength(2)

    db = old
    await expectEmptied('food_days', 'f-gone')
    await expectEmptied('periodic_answers', 'p-gone')
    await expectEmptied('focus', 'fo-gone')
    expect(await storedRow('focus', 'fo-gone')).toMatchObject({ week_start: '2026-11-23', updated_at: 't6', device_id: 'd' })
  })

  it('leaves the outbox alone and runs once', async () => {
    const old = await atVersion9()
    const outboxBefore = await createSyncOutboxRepository(old).peek(100)
    await runMigrations(old, throughVersion10)
    expect(await createSyncOutboxRepository(old).peek(100)).toEqual(outboxBefore)
    expect(await runMigrations(old, throughVersion10)).toEqual({ fromVersion: 10, toVersion: 10, applied: [] })
  })

  it('the rebuilt tables keep their old checks and live-only unique keys', async () => {
    const refused = [
      "INSERT INTO food_days (id, day, source, updated_at) VALUES ('x', '2026-11-29', 'guess', 't')",
      "INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('x', 'weight', '2026-11-29', 19.9, 't')",
      "INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('x', '2026-11-30', 'luck', 'a', 't')",
    ]
    for (const statement of refused) await expect(db.run(statement)).rejects.toThrow(/CHECK/)
    await db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('y', '2026-11-30', 'sleep', 'a', 't')")
    await expect(db.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('z', '2026-11-30', 'food', 'b', 't')")).rejects.toThrow(
      /UNIQUE/,
    )
  })
})
