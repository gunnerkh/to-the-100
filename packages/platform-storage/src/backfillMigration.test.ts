import { describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { createCheckInRepository } from './checkInRepository'
import { toConsentSyncRecord } from './consents'
import { migrations } from './consts/migrations'
import { toFocusSyncRecord } from './focusRepository'
import { toPeriodicAnswerSyncRecord } from './periodicAnswersRepository'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { SqlDatabase } from './types'
import { createWeeklyAnswersRepository } from './weeklyAnswersRepository'

// Migration 8 (user_settings) has its own backfill test in userSettingsRepository.test.ts.
const upToMigration7 = migrations.slice(0, 7)

// Migration 7: the one-time local backfill (weekly review rows before #72, consents before #73, decision 44,
// checkins.done_at).

const laterColumns = ['original_stamp', 'server_stamp', 'changes_after']

const atVersion6 = async () => {
  const db = await openMemoryDatabase()
  await runMigrations(db, migrations.slice(0, 6))
  // Today's repositories fill the queue below and write these columns of migrations 22 and 31; a test that runs them drops them first.
  for (const column of laterColumns) await db.run(`ALTER TABLE sync_outbox ADD COLUMN ${column} TEXT`)
  return db
}

const outboxOf = async (db: SqlDatabase) =>
  (await createSyncOutboxRepository(db).peek(100)).map(({ table, id, operation, sequence }) => ({ table, id, operation, sequence }))

const phoneTime = '2026-11-28T20:00:00.000Z'
const serverTime = '2026-11-28T20:00:01.123456+00:00'

// Rows as an app before #72 / #73 left them: saved, never queued.
const seedOldRows = async (db: SqlDatabase) => {
  await db.run(
    `INSERT INTO weekly_answers (id, week_start, social_days, call_share, completed_at, updated_at, device_id)
     VALUES ('w-old', '2026-11-23', 3, 0.5, '2026-11-29T19:00:00.000Z', ?, 'phone-a')`,
    [phoneTime],
  )
  await db.run(
    `INSERT INTO periodic_answers (id, answer_type, answered_on, value, item_answers, updated_at)
     VALUES ('p-old', 'who5', '2026-11-29', 17, '[4,3,3,4,3]', ?)`,
    [phoneTime],
  )
  await db.run(
    `INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at)
     VALUES ('f-old', '2026-11-30', 'activity', 'walk_after_lunch', 2, '["sleep"]', ?)`,
    [phoneTime],
  )
  // A deleted row never reached the server and stays local.
  await db.run(`INSERT INTO focus (id, week_start, pillar, action, updated_at, deleted) VALUES ('f-gone', '2026-11-16', 'sleep', 'x', ?, 1)`, [
    phoneTime,
  ])
  // Already on the server (server time, not waiting): left alone.
  await db.run(`INSERT INTO weekly_answers (id, week_start, updated_at) VALUES ('w-synced', '2026-11-16', ?)`, [serverTime])
  // Consents saved before #73.
  await db.run(
    `INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES
       ('c-product', 'productImprovement', 'v1', 0, '2026-11-28T10:00:00.000Z', '2026-11-28T10:00:00.000Z'),
       ('c-health', 'healthProcessing', '2026-11-29-eu', 1, '2026-11-28T10:00:00.000Z', '2026-11-28T10:00:00.000Z'),
       ('c-other', 'somethingNew', 'v1', 1, '2026-11-28T11:00:00.000Z', '2026-11-28T11:00:00.000Z')`,
  )
}

describe('migration 7 backfill', () => {
  it('queues weekly review rows and consents saved before sync, in the repositories\' wire shape', async () => {
    const db = await atVersion6()
    await seedOldRows(db)

    await runMigrations(db, upToMigration7)

    expect(await outboxOf(db)).toEqual([
      { table: 'weekly_answers', id: 'w-old', operation: 'insert', sequence: 1 },
      { table: 'periodic_answers', id: 'p-old', operation: 'insert', sequence: 2 },
      { table: 'focus', id: 'f-old', operation: 'insert', sequence: 3 },
      // Health data before others of the same time; unknown purposes (no server name) are not queued.
      { table: 'consents', id: 'c-health', operation: 'insert', sequence: 4 },
      { table: 'consents', id: 'c-product', operation: 'insert', sequence: 5 },
    ])

    const records = new Map((await createSyncOutboxRepository(db).peek(100)).map((entry) => [entry.id, entry.record]))
    expect(records.get('w-old')).toEqual((await createWeeklyAnswersRepository(db).getSyncRecords(['w-old'])).get('w-old'))
    // date_was_wrong came with migration 28: the row as stored then, in the repository's wire shape.
    const periodicRow = await db.getFirst<Parameters<typeof toPeriodicAnswerSyncRecord>[0]>("SELECT *, 0 AS date_was_wrong FROM periodic_answers WHERE id = 'p-old'")
    if (!periodicRow) throw new Error('p-old is missing')
    expect(records.get('p-old')).toEqual(toPeriodicAnswerSyncRecord(periodicRow))
    // The focus repository reads focus.counts_from (migration 13), which does not exist at version 7: the backfilled
    // record is compared with the repository's wire shape for the row as stored then.
    const focusRow = await db.getFirst<Parameters<typeof toFocusSyncRecord>[0]>("SELECT *, NULL AS counts_from FROM focus WHERE id = 'f-old'")
    if (!focusRow) throw new Error('f-old is missing')
    const focusAtVersion7 = toFocusSyncRecord(focusRow)
    delete focusAtVersion7.countsFrom
    // Migration 7 is frozen and still queued `progressDays`; the repository stopped sending it in RF-23. The server
    // accepts both (sync_push writes only the keys a record has, and ignores keys with no column).
    expect(records.get('f-old')).toEqual({ ...focusAtVersion7, progressDays: 2 })
    // The language and what orders two phones' answers came later (migration 18, RF-226): the wire shape of the row as stored
    // then has none of them.
    const { language: _language, phoneDecidedAt: _phoneDecidedAt, madeAfter: _madeAfter, ...consentAtVersion7 } = toConsentSyncRecord({
      id: 'c-health',
      purpose: 'healthProcessing',
      version: '2026-11-29-eu',
      granted: true,
      recordedAt: '2026-11-28T10:00:00.000Z',
    })
    expect(records.get('c-health')).toEqual(consentAtVersion7)
    expect(records.get('c-product')).toMatchObject({ purpose: 'product_improvement', granted: false, decidedAt: '2026-11-28T10:00:00.000Z' })

    // The sequence carries on after the backfill.
    // The agreement can't be read from a table this old.
    await createWeeklyAnswersRepository(db, { checkHealthAgreement: async () => null }).saveAnswers('2026-11-30', { tvHours: 2 }, { updatedAt: phoneTime, newId: () => 'w-new' })
    expect((await outboxOf(db)).at(-1)).toMatchObject({ id: 'w-new', sequence: 6 })
  })

  it('does not duplicate rows already queued, and keeps their waiting edits', async () => {
    const db = await atVersion6()
    await seedOldRows(db)
    // Queued by #72/#73 code: one waiting edit for w-old and one for c-health.
    await createSyncOutboxRepository(db).enqueue('weekly_answers', { id: 'w-old', updatedAt: phoneTime, deleted: false, deviceId: null, tvHours: 4 }, 'insert')
    await createSyncOutboxRepository(db).enqueue('consents', { id: 'c-health', updatedAt: phoneTime, deleted: false, deviceId: null }, 'insert')

    await runMigrations(db, upToMigration7)

    const entries = await createSyncOutboxRepository(db).peek(100)
    expect(entries.filter((entry) => entry.id === 'w-old')).toEqual([expect.objectContaining({ sequence: 1, record: expect.objectContaining({ tvHours: 4 }) })])
    expect(entries.filter((entry) => entry.id === 'c-health')).toHaveLength(1)
    expect(new Set(entries.map((entry) => entry.sequence)).size).toBe(entries.length)
  })

  it('turns a waiting update of a never-pulled weekly table into an insert, but not of a pulled one', async () => {
    const db = await atVersion6()
    await seedOldRows(db)
    const outbox = createSyncOutboxRepository(db)
    // A row saved before #72 and edited after it was queued as an update the server would drop.
    await outbox.enqueue('weekly_answers', { id: 'w-old', updatedAt: phoneTime, deleted: false, deviceId: null }, 'update')
    await outbox.enqueue('focus', { id: 'f-old', updatedAt: phoneTime, deleted: false, deviceId: null }, 'update')
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.focus', 'c1')")

    await runMigrations(db, upToMigration7)

    const operations = new Map((await outbox.peek(100)).map((entry) => [entry.id, entry.operation]))
    expect(operations.get('w-old')).toBe('insert')
    expect(operations.get('f-old')).toBe('update')
  })

  it('decision 44: removes a waiting AI grant made without a health-data grant; keeps the others', async () => {
    const db = await atVersion6()
    const outbox = createSyncOutboxRepository(db)
    const consent = async (id: string, purpose: string, granted: 0 | 1, at: string) => {
      await db.run('INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', [id, purpose, '1.0-en', granted, at, at])
      if (purpose === 'aiLogging') await outbox.enqueue('consents', { id, updatedAt: at, deleted: false, deviceId: null, purpose: 'ai_logging' }, 'insert')
    }
    await consent('ai-orphan', 'aiLogging', 1, '2026-11-30T07:00:00.000Z')
    await consent('h', 'healthProcessing', 1, '2026-11-30T08:00:00.000Z')
    await consent('ai-ok', 'aiLogging', 1, '2026-11-30T08:00:00.000Z')
    await consent('ai-no', 'aiLogging', 0, '2026-11-30T06:00:00.000Z')

    await runMigrations(db, upToMigration7)

    expect((await outbox.peek(100)).map((entry) => entry.id).sort()).toEqual(['ai-no', 'ai-ok', 'h'])
    // The row itself stays as history.
    expect(await db.getFirst("SELECT count(*) AS rows FROM consents WHERE id = 'ai-orphan'")).toEqual({ rows: 1 })
  })

  it('decision 9: waiting check-ins get doneAt; done days with nothing waiting are queued', async () => {
    const db = await atVersion6()
    const outbox = createSyncOutboxRepository(db)
    await db.run(
      `INSERT INTO checkins (id, day, mood, done_at, updated_at) VALUES
         ('waiting', '2026-11-27', 3, '2026-11-27T21:00:00.000Z', '2026-11-27T21:00:00.000Z'),
         ('pushed', '2026-11-28', 4, '2026-11-28T21:00:00.000Z', ?),
         ('never', '2026-11-29', 5, '2026-11-29T21:00:00.000Z', '2026-11-29T21:00:00.000Z'),
         ('not-done', '2026-11-26', 2, NULL, ?)`,
      [serverTime, serverTime],
    )
    await outbox.enqueue('checkins', { id: 'waiting', updatedAt: phoneTime, deleted: false, deviceId: null, day: '2026-11-27', mood: 3 }, 'insert')

    await runMigrations(db, upToMigration7)

    const entries = await outbox.peek(100)
    expect(entries.map(({ id, operation }) => ({ id, operation }))).toEqual([
      { id: 'waiting', operation: 'insert' },
      { id: 'pushed', operation: 'update' },
      { id: 'never', operation: 'insert' },
    ])
    expect(entries[0]?.record).toMatchObject({ mood: 3, doneAt: '2026-11-27T21:00:00.000Z' })
    // The repository reads the newest columns. The migrations add these themselves.
    for (const column of laterColumns) await db.run(`ALTER TABLE sync_outbox DROP COLUMN ${column}`)
    await runMigrations(db, migrations)
    const repository = createCheckInRepository(db)
    // Migration 32 puts the mark of a log next to a waiting number.
    expect({ ...entries[1]?.record, drinksFromLog: null, drinksSeen: null }).toEqual((await repository.getSyncRecords(['pushed'])).get('pushed'))
  })

  it('on a fresh database queues nothing', async () => {
    const db = await openMemoryDatabase()
    await runMigrations(db, upToMigration7)

    expect(await outboxOf(db)).toEqual([])
    expect(await db.getFirst("SELECT value FROM sync_state WHERE key = 'outbox.sequence'")).toEqual({ value: '0' })
  })
})
