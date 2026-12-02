import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository } from './checkInRepository'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { createFocusRepository } from './focusRepository'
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
})

// A stored row as an export (or anyone reading the table) would see it.
const storedRow = (table: string, id: string) => db.getFirst<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id])

// Every content column holds its empty value.
const expectEmptied = async (table: string, id: string) => {
  const row = await storedRow(table, id)
  expect(row?.deleted).toBe(1)
  const content = tombstoneContent[table] ?? {}
  for (const [column, literal] of Object.entries(content)) {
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
    expect(last?.record).toMatchObject({ deleted: true, day: '2026-11-29', mood: null, moodTags: null, doneAt: null })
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

  it('periodic answer: the item answers go (value, type and day stay until the server allows them empty)', async () => {
    const repository = createPeriodicAnswersRepository(db)
    await repository.saveAnswer({ answerType: 'who5', answeredOn: '2026-11-29', value: 17, itemAnswers: [4, 3, 3, 4, 3] }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM periodic_answers')) ?? { id: '' }
    await repository.deleteAnswer(id, deleteOptions)
    expect(await expectEmptied('periodic_answers', id)).toMatchObject({ answer_type: 'who5', value: 17 })
  })

  it('focus: progress and dismissed pillars go (pillar and action stay until the server allows them empty)', async () => {
    const repository = createFocusRepository(db)
    await repository.saveFocus({ weekStart: '2026-11-30', pillar: 'activity', action: 'walk', progressDays: 3, dismissedPillars: ['sleep'] }, options())
    const { id } = (await db.getFirst<{ id: string }>('SELECT id FROM focus')) ?? { id: '' }
    await repository.deleteFocus('2026-11-30', deleteOptions)
    expect(await expectEmptied('focus', id)).toMatchObject({ week_start: '2026-11-30' })
  })
})

describe('the other ways a row becomes a tombstone', () => {
  it('a tombstone pulled from the server with content is stored empty, and the day is gone', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers('2026-11-29', { mood: 2 }, options())
    const [record] = [...(await repository.getSyncRecords([(await db.getFirst<{ id: string }>('SELECT id FROM checkins'))?.id ?? ''])).values()]
    if (!record) throw new Error('no record')
    await repository.putSyncRecords([{ ...record, mood: 5, deleted: true, updatedAt: '2026-11-30T09:00:00+00:00' }])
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
    await checkIns.putSyncRecords([{ ...record, id: 'c-remote', mood: 4, updatedAt: '2026-11-30T09:00:00+00:00' }])
    await expectEmptied('checkins', local)
    expect(await checkIns.loadDay('2026-11-28')).toMatchObject({ mood: 4 })
  })

  it('a live row is never touched', async () => {
    const repository = createCheckInRepository(db)
    await repository.saveAnswers('2026-11-29', { mood: 2, drinks: 1 }, options())
    expect(await repository.loadDay('2026-11-29')).toMatchObject({ mood: 2, drinks: 1 })
  })
})

describe('migration 9: tombstones already stored', () => {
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

    expect(await runMigrations(old, migrations)).toMatchObject({ applied: ['clear_tombstone_content'] })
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
})
