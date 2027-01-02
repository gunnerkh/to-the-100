import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { exportLocalData } from './exportLocalData'
import { createFocusDaysRepository } from './focusDaysRepository'
import { createFocusRepository } from './focusRepository'
import { eraseHealthData } from './healthErase'
import { runMigrations } from './runMigrations'
import { createSyncOutboxRepository } from './syncOutboxRepository'
import type { FocusDayInput, FocusDayRowSyncRecord, FocusSyncRecord, RecordChangeHook, SqlDatabase } from './types'

// Architecture 5.3.6 (H9): the counted focus days and focus.counts_from on the phone (migration 13).

let db: SqlDatabase
let ids = 0
const at = '2026-12-03T19:00:00.000Z'
const options = (updatedAt = at) => ({ updatedAt, newId: () => `fd-${(ids += 1)}`, deviceId: 'device-1' })
const undoOptions = { updatedAt: '2026-12-03T19:05:00.000Z', deviceId: 'device-1' }
const week = '2026-12-01'
const action = 'activity.walkAfterDinner'

const tap = (day: string, markedOn = day): FocusDayInput => ({ weekStart: week, day, action, source: 'tap', markedOn })
const automatic = (day: string): FocusDayInput => ({ weekStart: week, day, action, source: 'automatic', markedOn: day })

const outbox = () => createSyncOutboxRepository(db).peek(100)
const storedRow = (table: string, id: string) => db.getFirst<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id])

const insertRaw = (values: string) =>
  db.run(`INSERT INTO focus_days (id, week_start, day, action, source, marked_on, updated_at) VALUES ${values}`)

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('migration 13: focus_days', () => {
  it('accepts a live row inside its week, and an empty tombstone', async () => {
    await insertRaw(`('a', '2026-12-01', '2026-12-01', 'x', 'tap', '2026-12-02', 't')`)
    await insertRaw(`('b', '2026-12-01', '2026-12-10', 'x', 'automatic', '2026-12-10', 't')`)
    await db.run("INSERT INTO focus_days (id, updated_at, deleted) VALUES ('c', 't', 1)")
    expect(await db.getAll('SELECT id FROM focus_days ORDER BY id')).toHaveLength(3)
  })

  it.each([
    ['a missing field on a live row', `('x', '2026-12-01', '2026-12-01', 'x', 'tap', NULL, 't')`],
    ['an unknown source', `('x', '2026-12-01', '2026-12-01', 'x', 'guess', '2026-12-01', 't')`],
    ['a day before the week', `('x', '2026-12-01', '2026-11-30', 'x', 'tap', '2026-11-30', 't')`],
    ['a day 10 days after the week start', `('x', '2026-12-01', '2026-12-11', 'x', 'tap', '2026-12-11', 't')`],
    ['a tap marked two days later', `('x', '2026-12-01', '2026-12-02', 'x', 'tap', '2026-12-04', 't')`],
    ['a tap marked before its day', `('x', '2026-12-01', '2026-12-02', 'x', 'tap', '2026-12-01', 't')`],
    ['an automatic row marked the next day', `('x', '2026-12-01', '2026-12-02', 'x', 'automatic', '2026-12-03', 't')`],
    ['an empty action', `('x', '2026-12-01', '2026-12-02', '', 'tap', '2026-12-02', 't')`],
    ['a date that is not YYYY-MM-DD', `('x', '2026-12-01', '2026-12-2', 'x', 'tap', '2026-12-2', 't')`],
  ])('refuses %s (the same checks as the server)', async (_case, values) => {
    await expect(insertRaw(values)).rejects.toThrow(/CHECK/)
  })

  it('focus.counts_from stays inside the focus week', async () => {
    const focus = (id: string, countsFrom: string) =>
      db.run(`INSERT INTO focus (id, week_start, pillar, action, counts_from, updated_at) VALUES (?, '2026-12-01', 'sleep', 'a', ?, 't')`, [id, countsFrom])
    await focus('ok', '2026-12-10')
    await db.run("DELETE FROM focus WHERE id = 'ok'")
    await expect(focus('early', '2026-11-30')).rejects.toThrow(/CHECK/)
    await expect(focus('late', '2026-12-11')).rejects.toThrow(/CHECK/)
  })

  it('keeps an existing focus row when upgrading from version 12, with counts_from null', async () => {
    const old = await openMemoryDatabase()
    await runMigrations(old, migrations.slice(0, 12))
    await old.run(
      `INSERT INTO focus (id, week_start, pillar, action, progress_days, dismissed_pillars, updated_at, deleted, device_id) VALUES
         ('fo-live', '2026-12-01', 'sleep', 'bedBy23', 2, '["food"]', 't1', 0, 'd')`,
    )
    const outboxBefore = await createSyncOutboxRepository(old).peek(100)
    expect(await runMigrations(old, migrations)).toMatchObject({ fromVersion: 12, applied: ['create_focus_days', 'create_health_numbers', 'profile_sync', 'create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })
    expect(await old.getFirst('SELECT * FROM focus')).toMatchObject({ id: 'fo-live', action: 'bedBy23', progress_days: 2, counts_from: null })
    expect(await createSyncOutboxRepository(old).peek(100)).toEqual(outboxBefore)
  })
})

describe('focus days repository', () => {
  it('inserts rows, returns them with ids, and lists the live rows of one week oldest day first', async () => {
    const repository = createFocusDaysRepository(db)
    const stored = await repository.insertFocusDays([tap('2026-12-03'), automatic('2026-12-02')], options())
    expect(stored).toEqual([
      { id: 'fd-1', weekStart: week, day: '2026-12-03', action, source: 'tap', markedOn: '2026-12-03', updatedAt: at },
      { id: 'fd-2', weekStart: week, day: '2026-12-02', action, source: 'automatic', markedOn: '2026-12-02', updatedAt: at },
    ])
    await repository.insertFocusDays([{ ...tap('2026-12-09'), weekStart: '2026-12-08' }], options())
    expect((await repository.listFocusDays(week)).map((row) => row.id)).toEqual(['fd-2', 'fd-1'])
    expect((await repository.listFocusDays('2026-12-08')).map((row) => row.day)).toEqual(['2026-12-09'])
  })

  it('queues each insert in the wire format (camelCase), in the same transaction', async () => {
    const changes: string[] = []
    const hook: RecordChangeHook = async (_transaction, change) => {
      changes.push(`${change.table}:${change.operation}`)
    }
    await createFocusDaysRepository(db, { onRecordChanged: hook }).insertFocusDays([tap('2026-12-02', '2026-12-03')], options())
    const [entry] = await outbox()
    expect(entry).toMatchObject({ table: 'focus_days', id: 'fd-1', operation: 'insert' })
    expect(entry?.record).toEqual({
      id: 'fd-1',
      updatedAt: at,
      deleted: false,
      deviceId: 'device-1',
      weekStart: week,
      day: '2026-12-02',
      action,
      source: 'tap',
      markedOn: '2026-12-03',
    })
    expect(changes).toEqual(['focus_days:insert'])
  })

  it('stores all rows or none: one refused row leaves no row and nothing queued', async () => {
    const repository = createFocusDaysRepository(db)
    const outsideWeek = { ...tap('2026-12-11') }
    await expect(repository.insertFocusDays([tap('2026-12-02'), outsideWeek], options())).rejects.toThrow()
    expect(await repository.listFocusDays(week)).toEqual([])
    expect(await outbox()).toEqual([])
  })

  it('does nothing for an empty list', async () => {
    expect(await createFocusDaysRepository(db).insertFocusDays([], options())).toEqual([])
    expect(await outbox()).toEqual([])
  })

  it('keeps two rows for the same day (no natural key; the count uses distinct days)', async () => {
    const repository = createFocusDaysRepository(db)
    await repository.insertFocusDays([tap('2026-12-02')], options())
    await repository.insertFocusDays([automatic('2026-12-02')], options())
    expect((await repository.listFocusDays(week)).map((row) => row.source)).toEqual(['tap', 'automatic'])
  })

  it('Undo tombstones the rows, empties their content and queues each delete', async () => {
    const repository = createFocusDaysRepository(db)
    const [first, second] = await repository.insertFocusDays([tap('2026-12-03'), tap('2026-12-03')], options())
    await createSyncOutboxRepository(db).discard([
      { table: 'focus_days', id: first?.id ?? '' },
      { table: 'focus_days', id: second?.id ?? '' },
    ])
    await repository.tombstoneFocusDays([first?.id ?? '', second?.id ?? '', first?.id ?? '', 'unknown'], undoOptions)

    expect(await repository.listFocusDays(week)).toEqual([])
    const row = await storedRow('focus_days', first?.id ?? '')
    expect(row).toMatchObject({ deleted: 1, updated_at: undoOptions.updatedAt, device_id: 'device-1' })
    for (const column of Object.keys(tombstoneContent.focus_days ?? {})) expect({ column, value: row?.[column] }).toEqual({ column, value: null })

    const queued = await outbox()
    expect(queued.map((entry) => [entry.id, entry.operation])).toEqual([
      [first?.id, 'update'],
      [second?.id, 'update'],
    ])
    expect(queued[0]?.record).toMatchObject({ deleted: true, weekStart: null, day: null, action: null, source: null, markedOn: null })
  })

  it('an already deleted row is not tombstoned or queued again', async () => {
    const repository = createFocusDaysRepository(db)
    const [row] = await repository.insertFocusDays([tap('2026-12-03')], options())
    await repository.tombstoneFocusDays([row?.id ?? ''], undoOptions)
    const before = await outbox()
    await repository.tombstoneFocusDays([row?.id ?? ''], { updatedAt: '2026-12-04T08:00:00.000Z', deviceId: 'device-1' })
    expect(await outbox()).toEqual(before)
  })
})

describe('focus days from sync (pull)', () => {
  const pulled = (id: string, fields: Partial<FocusDayRowSyncRecord> = {}): FocusDayRowSyncRecord => ({
    id,
    updatedAt: '2026-12-03T10:00:00.000Z',
    deleted: false,
    deviceId: 'device-2',
    weekStart: week,
    day: '2026-12-02',
    action,
    source: 'tap',
    markedOn: '2026-12-02',
    ...fields,
  })

  it('stores pulled rows and tombstones; a pulled tombstone keeps no content', async () => {
    const repository = createFocusDaysRepository(db)
    await repository.insertFocusDays([tap('2026-12-02')], options())
    await repository.putSyncRecords([
      pulled('remote-1'),
      pulled('remote-2', { deleted: true, weekStart: null, day: null, action: null, source: null, markedOn: null }),
    ])
    // Oldest day first is the contract; rows of the same day come in no promised order.
    expect((await repository.listFocusDays(week)).map((row) => row.id).sort()).toEqual(['fd-1', 'remote-1'])
    expect(await storedRow('focus_days', 'remote-2')).toMatchObject({ deleted: 1, day: null, action: null })
  })

  it("another phone's Undo reaches this phone: the pulled tombstone replaces the live row", async () => {
    const repository = createFocusDaysRepository(db)
    await repository.putSyncRecords([pulled('remote-1')])
    await repository.putSyncRecords([pulled('remote-1', { deleted: true, updatedAt: '2026-12-03T11:00:00.000Z' })])
    expect(await repository.listFocusDays(week)).toEqual([])
    expect(await storedRow('focus_days', 'remote-1')).toMatchObject({ deleted: 1, week_start: null, day: null, marked_on: null })
  })

  it('getSyncRecords reads the rows in the wire format', async () => {
    const repository = createFocusDaysRepository(db)
    await repository.insertFocusDays([automatic('2026-12-04')], options())
    expect((await repository.getSyncRecords(['fd-1'])).get('fd-1')).toMatchObject({ source: 'automatic', markedOn: '2026-12-04', deleted: false })
  })
})

describe('focus.counts_from (K2)', () => {
  const input = { weekStart: week, pillar: 'activity', action, progressDays: 0, dismissedPillars: [] }

  it('a new week gets null; a mid-week change sets it; leaving it out keeps it; null clears it', async () => {
    const focus = createFocusRepository(db)
    await focus.saveFocus(input, options())
    expect((await focus.listFocus(week, week))[0]?.countsFrom).toBeNull()

    await focus.saveFocus({ ...input, action: 'sleep.sameBedtime', pillar: 'sleep', countsFrom: '2026-12-04' }, options())
    expect((await focus.listFocus(week, week))[0]).toMatchObject({ action: 'sleep.sameBedtime', countsFrom: '2026-12-04' })

    await focus.saveFocus({ ...input, action: 'sleep.sameBedtime', pillar: 'sleep', progressDays: 1 }, options())
    expect((await focus.listFocus(week, week))[0]).toMatchObject({ progressDays: 1, countsFrom: '2026-12-04' })

    await focus.saveFocus({ ...input, countsFrom: null }, options())
    expect((await focus.listFocus(week, week))[0]?.countsFrom).toBeNull()
  })

  it('syncs as countsFrom, and a tombstone empties it', async () => {
    const focus = createFocusRepository(db)
    await focus.saveFocus({ ...input, countsFrom: '2026-12-03' }, options())
    expect((await outbox())[0]?.record).toMatchObject({ weekStart: week, countsFrom: '2026-12-03' })
    await focus.deleteFocus(week, undoOptions)
    expect(await db.getFirst('SELECT deleted, counts_from FROM focus')).toEqual({ deleted: 1, counts_from: null })
  })

  it('a pulled focus row stores countsFrom; a record without it (an older wire validator) stores null', async () => {
    const focus = createFocusRepository(db)
    const record = (id: string, extra: Partial<FocusSyncRecord>): FocusSyncRecord => ({
      id,
      updatedAt: '2026-12-03T10:00:00.000Z',
      deleted: false,
      deviceId: 'device-2',
      weekStart: week,
      pillar: 'sleep',
      action: 'sleep.sameBedtime',
      progressDays: 0,
      dismissedPillars: [],
      ...extra,
    })
    await focus.putSyncRecords([record('remote', { countsFrom: '2026-12-05' })])
    expect((await focus.listFocus(week, week))[0]?.countsFrom).toBe('2026-12-05')
    await focus.putSyncRecords([record('remote', { updatedAt: '2026-12-03T11:00:00.000Z' })])
    expect((await focus.listFocus(week, week))[0]?.countsFrom).toBeNull()
  })
})

describe('focus days in the erase and the export', () => {
  it('"Delete my health information" deletes every row, its outbox entries and its cursors', async () => {
    const repository = createFocusDaysRepository(db)
    const [row] = await repository.insertFocusDays([tap('2026-12-02'), tap('2026-12-03')], options())
    await repository.tombstoneFocusDays([row?.id ?? ''], undoOptions)
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.focus_days', 'x'), ('fullPull.focus_days', '[]')")

    await eraseHealthData(db, { at, serverErasePending: false })

    expect(await db.getAll('SELECT id FROM focus_days')).toEqual([])
    expect(await db.getAll("SELECT record_id FROM sync_outbox WHERE table_name = 'focus_days'")).toEqual([])
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE '%focus_days'")).toEqual([])
  })

  it('the phone export has the live rows only, as stored', async () => {
    const repository = createFocusDaysRepository(db)
    const [gone] = await repository.insertFocusDays([tap('2026-12-02'), automatic('2026-12-03')], options())
    await repository.tombstoneFocusDays([gone?.id ?? ''], undoOptions)
    const tables = await exportLocalData(db)
    expect(tables.focus_days).toEqual([
      expect.objectContaining({ id: 'fd-2', week_start: week, day: '2026-12-03', action, source: 'automatic', marked_on: '2026-12-03', deleted: 0 }),
    ])
  })
})

it('without the health agreement a day is refused with the reason, also after an erase; Undo still works (RF-250)', async () => {
  const repository = createFocusDaysRepository(db)
  const row = { weekStart: '2026-12-07', day: '2026-12-08', action: 'sleep.sameBedtime', source: 'tap', markedOn: '2026-12-08' } as const
  const options = { updatedAt: '2026-12-08T10:00:00.000Z', newId: () => 'day-1' }
  await repository.insertFocusDays([row], options)
  await storeHealthYes(db, { granted: false, recordedAt: '2026-12-08T11:00:00.000Z' })
  const refused = { code: 'healthConsentRequired', refusedAs: 'healthOff' }
  await expect(repository.insertFocusDays([{ ...row, day: '2026-12-09', markedOn: '2026-12-09' }], { ...options, newId: () => 'day-2' })).rejects.toMatchObject(refused)
  await expect(repository.insertFocusDays([row], { ...options, unlessHealthErasedSince: -1 })).rejects.toMatchObject(refused)
  await expect(repository.requireAgreement()).rejects.toMatchObject(refused)
  await repository.tombstoneFocusDays(['day-1'], options)
  expect(await repository.listFocusDays('2026-12-07')).toEqual([])
})
