import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { exportedLocalTables, exportLocalData } from './exportLocalData'
import { createFocusRepository } from './focusRepository'
import { eraseHealthData, localHealthTables, localTableClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import { createScoreSnapshotRepository, type ScoreSnapshotInput, type ScoreSnapshotRowSyncRecord } from './scoreSnapshotRepository'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { RecordChangeHook, SqlDatabase } from './types'

// RF-23 PR B (docs/architecture/rf-23-score-snapshots-plan.md sections 2-4): the phone table, its repository, the
// tombstone rule, and the health class that puts it in the erase and the export.

let db: SqlDatabase
let ids = 0
const day = '2026-12-15'
const at = '2026-12-15T20:00:00.000Z'
const options = (updatedAt = at) => ({ updatedAt, newId: () => `s-${(ids += 1)}`, deviceId: 'phone-a' })

const result = (overrides: Partial<ScoreSnapshotInput> = {}): ScoreSnapshotInput => ({
  score: 64,
  measuredCount: 7,
  configVersion: 'v1',
  pillarFractions: { sleep: 0.75, activity: 0.5, food: 0.6, mood: 0.8, body: 1, purpose: 0.5, smokeFree: 0 },
  ...overrides,
})

const outboxEntries = async () => (await createSyncOutboxRepository(db).peek(100)).filter((entry) => entry.table === 'score_snapshots')

const remote = (overrides: Partial<ScoreSnapshotRowSyncRecord> = {}): ScoreSnapshotRowSyncRecord => ({
  id: 'server-s',
  updatedAt: '2026-12-15T21:00:00.000000+00:00',
  deleted: false,
  deviceId: 'phone-b',
  day,
  score: 70,
  measuredCount: 8,
  configVersion: 'v1',
  pillarFractions: { mood: 0.9, activity: 0.4 },
  ...overrides,
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('score_snapshots table (migration 16)', () => {
  it('is created on a fresh install with the server columns, and on a version 15 database without touching anything else', async () => {
    const columns = await db.getAll<{ name: string }>('PRAGMA table_info(score_snapshots)')
    expect(columns.map(({ name }) => name)).toEqual([
      'id', 'day', 'score', 'measured_count', 'config_version', 'pillar_fractions', 'updated_at', 'deleted', 'device_id',
    ])

    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 15))
    await old.run("INSERT INTO focus (id, week_start, pillar, action, updated_at) VALUES ('f-1', '2026-12-08', 'sleep', 'a', 't')")
    const outboxBefore = await createSyncOutboxRepository(old).peek(100)
    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 15, applied: ['create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })
    expect(await old.getAll('SELECT id FROM score_snapshots')).toEqual([])
    expect(await old.getFirst('SELECT id, progress_days FROM focus')).toEqual({ id: 'f-1', progress_days: 0 })
    expect(await createSyncOutboxRepository(old).peek(100)).toEqual(outboxBefore)
  })

  it('keeps one live row per day; a tombstone frees the day', async () => {
    const insert = (id: string) =>
      db.run(`INSERT INTO score_snapshots (id, day, score, measured_count, config_version, updated_at) VALUES (?, ?, 50, 6, 'v1', 't')`, [id, day])
    await insert('a')
    await expect(insert('b')).rejects.toThrow()
    await db.run("UPDATE score_snapshots SET deleted = 1 WHERE id = 'a'")
    await insert('b')
    expect(await db.getAll('SELECT id, deleted FROM score_snapshots ORDER BY id')).toEqual([
      { id: 'a', deleted: 1 },
      { id: 'b', deleted: 0 },
    ])
  })

  it.each([
    ['a live row without a score (Q1: no row for a day without a number)', { score: null }],
    ['a score above 100', { score: 101 }],
    ['a measured count above 11', { measured_count: 12 }],
    ['a live row without a config version', { config_version: null }],
    ['a config version longer than 16 characters', { config_version: 'v'.repeat(17) }],
    ['fractions that are not a JSON object', { pillar_fractions: '[0.5]' }],
    ['a day that is not a date', { day: '15/12/2026' }],
  ])('refuses %s', async (_, columns) => {
    const row = { id: 'x', day, score: 50, measured_count: 6, config_version: 'v1', pillar_fractions: '{}', updated_at: 't', ...columns }
    const names = Object.keys(row)
    await expect(
      db.run(`INSERT INTO score_snapshots (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`, Object.values(row)),
    ).rejects.toThrow()
  })

  it('empties a tombstone: only id, day and the sync columns stay (architecture 5.3.5)', async () => {
    await createScoreSnapshotRepository(db).saveScoreSnapshot(day, result(), options())
    await db.run('UPDATE score_snapshots SET deleted = 1')
    expect(await db.getFirst('SELECT * FROM score_snapshots')).toEqual({
      id: 's-1', day, score: null, measured_count: null, config_version: null, pillar_fractions: '{}', updated_at: at, deleted: 1,
      device_id: 'phone-a',
    })
    expect(Object.keys(tombstoneContent.score_snapshots ?? {})).toEqual(['score', 'measured_count', 'config_version', 'pillar_fractions'])
  })
})

describe('score snapshot repository', () => {
  it('stores a day and queues the insert in the wire format, measured pillars only', async () => {
    const changes: string[] = []
    const hook: RecordChangeHook = async (_transaction, change) => {
      changes.push(`${change.table}:${change.operation}`)
    }
    const repository = createScoreSnapshotRepository(db, { onRecordChanged: hook })
    expect(await repository.saveScoreSnapshot(day, result(), options())).toBe('stored')

    const [entry] = await outboxEntries()
    expect(entry).toMatchObject({
      operation: 'insert',
      record: {
        id: 's-1', updatedAt: at, deleted: false, deviceId: 'phone-a', day, score: 64, measuredCount: 7, configVersion: 'v1',
        pillarFractions: { activity: 0.5, body: 1, food: 0.6, mood: 0.8, purpose: 0.5, sleep: 0.75, smokeFree: 0 },
      },
    })
    // An unmeasured pillar is absent, never 0 (smokeFree is measured at 0 here).
    expect(Object.keys(entry?.record.pillarFractions as object)).not.toContain('fitness')
    expect(changes).toEqual(['score_snapshots:insert'])
    expect(await repository.listScoreSnapshots(day, day)).toEqual([
      { id: 's-1', day, score: 64, measuredCount: 7, configVersion: 'v1', pillarFractions: result().pillarFractions, updatedAt: at },
    ])
  })

  it('writes and queues nothing when the score has no number (Q1)', async () => {
    const repository = createScoreSnapshotRepository(db)
    expect(await repository.saveScoreSnapshot(day, result({ score: null, measuredCount: 5 }), options())).toBe('noScore')
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([])
    expect(await outboxEntries()).toEqual([])
  })

  it('writes and queues nothing when nothing changed, whatever the order of the fractions', async () => {
    const repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(day, result(), options())
    await createSyncOutboxRepository(db).acknowledge(await outboxEntries())

    const reordered = Object.fromEntries(Object.entries(result().pillarFractions).reverse())
    expect(await repository.saveScoreSnapshot(day, result({ pillarFractions: reordered }), options('2026-12-15T21:00:00.000Z'))).toBe('unchanged')
    expect(await outboxEntries()).toEqual([])
    expect(await db.getFirst('SELECT updated_at FROM score_snapshots')).toEqual({ updated_at: at })
  })

  it.each([
    ['the score', { score: 65 }],
    ['the measured count and fractions', { measuredCount: 8, pillarFractions: { ...result().pillarFractions, fitness: 0.3 } }],
    ['the config version', { configVersion: 'v2' }],
  ])('rewrites the same row and queues an update when %s changes', async (_, change) => {
    const repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(day, result(), options())
    await createSyncOutboxRepository(db).acknowledge(await outboxEntries())
    expect(await repository.saveScoreSnapshot(day, result(change), options('2026-12-15T21:00:00.000Z'))).toBe('updated')
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([{ id: 's-1' }])
    const [entry] = await outboxEntries()
    expect(entry).toMatchObject({ id: 's-1', operation: 'update', record: { updatedAt: '2026-12-15T21:00:00.000Z' } })
  })

  it('refuses fractions with an unknown pillar or a value outside 0-1, and stores nothing', async () => {
    const repository = createScoreSnapshotRepository(db)
    const unknown = { ...result().pillarFractions, stress: 0.5 } as ScoreSnapshotInput['pillarFractions']
    await expect(repository.saveScoreSnapshot(day, result({ pillarFractions: unknown }), options())).rejects.toThrow(RangeError)
    await expect(repository.saveScoreSnapshot(day, result({ pillarFractions: { sleep: 1.2 } }), options())).rejects.toThrow(RangeError)
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([])
    expect(await outboxEntries()).toEqual([])
  })

  it('lists live rows in a range oldest first, and knows the latest day', async () => {
    const repository = createScoreSnapshotRepository(db)
    expect(await repository.latestSnapshotDay()).toBeNull()
    for (const snapshotDay of ['2026-12-14', '2026-12-12', '2026-12-13']) await repository.saveScoreSnapshot(snapshotDay, result(), options())
    await repository.putSyncRecords([remote({ id: 'gone', day: '2026-12-16', deleted: true, score: null, measuredCount: null, configVersion: null, pillarFractions: {} })])
    expect((await repository.listScoreSnapshots('2026-12-13', '2026-12-16')).map((row) => row.day)).toEqual(['2026-12-13', '2026-12-14'])
    expect(await repository.latestSnapshotDay()).toBe('2026-12-14')
  })

  it('gives the latest live row on or before a day in one read, leaving out tombstones (Hirao, #480 review)', async () => {
    const repository = createScoreSnapshotRepository(db)
    expect(await repository.latestScoreSnapshot('2026-12-20')).toBeNull()
    for (const snapshotDay of ['2026-10-01', '2026-12-12', '2026-12-14']) await repository.saveScoreSnapshot(snapshotDay, result(), options())
    await repository.putSyncRecords([remote({ id: 'gone', day: '2026-12-13', deleted: true, score: null, measuredCount: null, configVersion: null, pillarFractions: {} })])
    expect(await repository.latestScoreSnapshot('2026-12-20')).toMatchObject({ day: '2026-12-14' })
    expect(await repository.latestScoreSnapshot('2026-12-14')).toMatchObject({ day: '2026-12-14' })
    // The tombstone on the 13th is skipped.
    expect(await repository.latestScoreSnapshot('2026-12-13')).toMatchObject({ day: '2026-12-12' })
    // No window: a row more than 30 days back still counts.
    expect(await repository.latestScoreSnapshot('2026-12-11')).toMatchObject({ day: '2026-10-01' })
    expect(await repository.latestScoreSnapshot('2026-09-30')).toBeNull()
  })

  it('knows the earliest day with a live row, leaving out tombstones', async () => {
    const repository = createScoreSnapshotRepository(db)
    expect(await repository.earliestSnapshotDay()).toBeNull()
    for (const snapshotDay of ['2026-12-14', '2026-12-12', '2026-12-13']) await repository.saveScoreSnapshot(snapshotDay, result(), options())
    await repository.putSyncRecords([remote({ id: 'gone', day: '2026-12-10', deleted: true, score: null, measuredCount: null, configVersion: null, pillarFractions: {} })])
    expect(await repository.earliestSnapshotDay()).toBe('2026-12-12')
  })

  it("rekeys a pulled row for the same day (natural key {day}): this phone's untouched row becomes a tombstone", async () => {
    const repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(day, result(), options())
    await createSyncOutboxRepository(db).acknowledge(await outboxEntries())

    await repository.putSyncRecords([remote()])
    expect(await db.getAll('SELECT id, deleted, score FROM score_snapshots ORDER BY id')).toEqual([
      { id: 's-1', deleted: 1, score: null },
      { id: 'server-s', deleted: 0, score: 70 },
    ])
    expect(await repository.listScoreSnapshots(day, day)).toMatchObject([{ id: 'server-s', pillarFractions: { activity: 0.4, mood: 0.9 } }])
  })

  it('keeps a row with an unpushed change when another phone pulls the same day; the push is rekeyed on the server', async () => {
    const repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(day, result(), options())
    await repository.putSyncRecords([remote()])
    expect(await db.getAll('SELECT id, deleted FROM score_snapshots')).toEqual([{ id: 's-1', deleted: 0 }])
  })

  it('stores a pulled tombstone with no content, whatever it carries', async () => {
    const repository = createScoreSnapshotRepository(db)
    await repository.putSyncRecords([remote({ deleted: true })])
    expect(await db.getFirst('SELECT score, measured_count, config_version, pillar_fractions, deleted FROM score_snapshots')).toEqual({
      score: null, measured_count: null, config_version: null, pillar_fractions: '{}', deleted: 1,
    })
    expect((await repository.getSyncRecords(['server-s'])).get('server-s')).toMatchObject({ day, score: null, pillarFractions: {} })
  })
})

describe('score snapshots are health data (plan section 4)', () => {
  it('are classed health, so the erase and the export pick them up from the one line', () => {
    expect(localTableClasses.score_snapshots).toBe('health')
    expect(localHealthTables).toContain('score_snapshots')
    expect(exportedLocalTables).toContain('score_snapshots')
  })

  it('are exported live only, and erased with their outbox entries and pull cursors', async () => {
    const repository = createScoreSnapshotRepository(db)
    await repository.saveScoreSnapshot(day, result(), options())
    await repository.putSyncRecords([remote({ id: 'gone', day: '2026-12-10', deleted: true })])
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.score_snapshots', 'c1'), ('fullPull.score_snapshots', '[]')")

    expect((await exportLocalData(db)).score_snapshots?.map((row) => row.id)).toEqual(['s-1'])

    await eraseHealthData(db, { at: '2026-12-15T22:00:00.000Z', serverErasePending: false })
    expect(await db.getAll('SELECT id FROM score_snapshots')).toEqual([])
    expect(await outboxEntries()).toEqual([])
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE '%score_snapshots'")).toEqual([])
  })
})

describe('focus wire record (RF-23 section 6)', () => {
  it('no longer sends progressDays; the local column keeps its default 0', async () => {
    await createFocusRepository(db).saveFocus(
      { weekStart: '2026-12-08', pillar: 'sleep', action: 'sleep.sameBedtime', progressDays: 0, dismissedPillars: [] },
      options(),
    )
    const [entry] = (await createSyncOutboxRepository(db).peek(100)).filter((queued) => queued.table === 'focus')
    expect(entry?.record).toMatchObject({ weekStart: '2026-12-08', pillar: 'sleep' })
    expect(entry?.record).not.toHaveProperty('progressDays')
    expect(await db.getFirst('SELECT progress_days FROM focus')).toEqual({ progress_days: 0 })
  })

  it('stores 0 for a pulled focus record without progressDays', async () => {
    const focus = createFocusRepository(db)
    await focus.putSyncRecords([
      { id: 'server-f', updatedAt: at, deleted: false, deviceId: 'phone-b', weekStart: '2026-12-08', pillar: 'mood', action: 'mood.walk', dismissedPillars: [] },
    ])
    expect(await focus.listFocus('2026-12-08', '2026-12-08')).toMatchObject([{ id: 'server-f', progressDays: 0 }])
  })
})
