import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { tombstoneContent } from './consts/tombstoneContent'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData, localTableClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

let db: SqlDatabase

const insertReading = (columns: Record<string, string | number | null>) => {
  const row = {
    id: 'n-1',
    number_type: 'blood_pressure',
    value: 128,
    value_secondary: 82,
    unit: 'mmHg',
    measured_on: '2026-12-01',
    in_target_range: 'yes',
    source: 'manual',
    saved_at: '2026-12-05T09:00:00.000Z',
    updated_at: '2026-12-05T09:00:00.000Z',
    ...columns,
  }
  const names = Object.keys(row)
  return db.run(
    `INSERT INTO health_numbers (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
    Object.values(row),
  )
}

const insertSettings = (id: string, leftOut: number, leftOutOn: string | null) =>
  db.run(
    `INSERT INTO health_number_settings (id, blood_sugar_left_out, blood_sugar_left_out_on, glucose_unit, updated_at)
     VALUES (?, ?, ?, 'mg/dL', '2026-12-05T09:00:00.000Z')`,
    [id, leftOut, leftOutOn],
  )

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('health_numbers on the phone (architecture 5.3.7)', () => {
  it('stores a reading as entered, typed or from a lab photo', async () => {
    await insertReading({})
    await insertReading({
      id: 'n-2', number_type: 'fasting_glucose', value: 97, value_secondary: null, unit: 'mg/dL', source: 'lab_photo',
    })
    expect(await db.getAll('SELECT id, value, unit, source FROM health_numbers ORDER BY id')).toEqual([
      { id: 'n-1', value: 128, unit: 'mmHg', source: 'manual' },
      { id: 'n-2', value: 97, unit: 'mg/dL', source: 'lab_photo' },
    ])
  })

  it('has no photo or file column (decision 67)', async () => {
    const columns = await db.getAll<{ name: string }>('PRAGMA table_info(health_numbers)')
    expect(columns.map(({ name }) => name)).toEqual([
      'id', 'number_type', 'value', 'value_secondary', 'unit', 'measured_on', 'in_target_range', 'source', 'saved_at',
      'date_set_on', 'measured_at', 'imported_value', 'imported_value_secondary', 'updated_at', 'deleted', 'device_id',
    ])
  })

  it.each([
    ['a source other than manual or lab_photo', { source: 'voice' }],
    ['a unit that does not belong to the type', { unit: 'mg/dL' }],
    ['a diastolic value not below the systolic one', { value: 90, value_secondary: 90 }],
    ['blood pressure without a diastolic value', { value_secondary: null }],
    ['a second value on a lab type', { number_type: 'hba1c', unit: 'percent', value: 6.1 }],
    ['a live reading without the target answer', { in_target_range: null }],
    ['a live reading without a date', { measured_on: null }],
    ['a live reading without its save time (RF-72)', { saved_at: null }],
    ['a date-set day that is not a day (RF-238)', { date_set_on: 'today' }],
  ])('refuses %s', async (_, columns) => {
    await expect(insertReading(columns)).rejects.toThrow()
  })

  it('empties a deleted reading (tombstones keep nothing, 5.3.5)', async () => {
    await insertReading({ date_set_on: '2026-12-04' })
    await db.run("UPDATE health_numbers SET deleted = 1 WHERE id = 'n-1'")
    expect(await db.getFirst("SELECT * FROM health_numbers WHERE id = 'n-1'")).toMatchObject({
      number_type: null, value: null, value_secondary: null, unit: null, measured_on: null, in_target_range: null,
      source: null, saved_at: null, date_set_on: null, deleted: 1,
    })
    expect(Object.keys(tombstoneContent.health_numbers ?? {})).toHaveLength(11)
  })
})

describe('RF-72: a live reading keeps its save time (migration 17)', () => {
  it('stores a tombstone without a save time', async () => {
    await insertReading({ id: 'n-2', deleted: 1, number_type: null, value: null, value_secondary: null, unit: null,
      measured_on: null, in_target_range: null, source: null, saved_at: null })
    expect(await db.getFirst("SELECT saved_at, deleted FROM health_numbers WHERE id = 'n-2'")).toEqual({ saved_at: null, deleted: 1 })
  })

  it('upgrades a version 16 table: a live row without a save time gets its updated_at, and the triggers and index return', async () => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, 16))
    await insertReading({ saved_at: null, updated_at: '2026-12-04T08:00:00.000Z' })
    await insertReading({ id: 'n-2' })
    await runMigrations(db, migrations)

    expect(await db.getAll('SELECT id, saved_at FROM health_numbers ORDER BY id')).toEqual([
      { id: 'n-1', saved_at: '2026-12-04T08:00:00.000Z' },
      { id: 'n-2', saved_at: '2026-12-05T09:00:00.000Z' },
    ])
    await expect(insertReading({ id: 'n-3', saved_at: null })).rejects.toThrow()
    await db.run("UPDATE health_numbers SET deleted = 1 WHERE id = 'n-1'")
    expect(await db.getFirst("SELECT value, saved_at FROM health_numbers WHERE id = 'n-1'")).toEqual({ value: null, saved_at: null })
    expect(await db.getAll("SELECT name FROM sqlite_master WHERE tbl_name = 'health_numbers' AND type IN ('index', 'trigger') AND name NOT LIKE 'sqlite_%' ORDER BY name"))
      .toEqual([
        { name: 'health_numbers_tombstone_clear_insert' },
        { name: 'health_numbers_tombstone_clear_update' },
        { name: 'health_numbers_type_day_live' },
      ])
  })
})

describe('RF-238: the check-in day a date was set on', () => {
  const isBefore = migrations.findIndex(({ name }) => name === 'health_numbers_date_set_on')

  it('upgrades a phone with readings: they stay as they are, without a day, and are downloaded once more', async () => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, isBefore))
    await insertReading({})
    await insertReading({ id: 'n-2', deleted: 1, number_type: null, value: null, value_secondary: null, unit: null,
      measured_on: null, in_target_range: null, source: null, saved_at: null })
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.health_numbers', 'a'), ('cursor.checkins', 'b')")
    const before = await db.getAll<Record<string, unknown>>('SELECT * FROM health_numbers ORDER BY id')

    await runMigrations(db, migrations)

    expect(await db.getAll('SELECT * FROM health_numbers ORDER BY id')).toEqual(
      before.map((row) => ({ ...row, date_set_on: null, measured_at: null, imported_value: null, imported_value_secondary: null })),
    )
    expect(await db.getAll("SELECT key FROM sync_state WHERE key LIKE 'cursor.%'")).toEqual([{ key: 'cursor.checkins' }])
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  // Without the mark, that download can't remove a reading the server no longer has (syncClient `reconcile`).
  it.each([
    ['a phone that has synced marks the download as complete', [['cursor.health_numbers', 'a']], '[]'],
    ['one that was in a complete download starts it again', [['cursor.health_numbers', 'a'], ['fullPull.health_numbers', '["n-1"]']], '[]'],
    ['one before the first page of it goes on', [['fullPull.health_numbers', '[]']], '[]'],
    ['one that has never synced gets no mark', [['cursor.checkins', 'b']], undefined],
  ])('%s', async (_name, state, mark) => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, isBefore))
    for (const entry of state) await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?)', entry)

    await runMigrations(db, migrations)

    expect(await db.getAll("SELECT key, value FROM sync_state WHERE key LIKE '%.health_numbers'")).toEqual(
      mark === undefined ? [] : [{ key: 'fullPull.health_numbers', value: mark }],
    )
  })
})

describe('health_number_settings on the phone (HN8, ruling 9)', () => {
  it('keeps one live row with the flag and its date', async () => {
    await insertSettings('s-1', 1, '2026-12-05')
    await expect(insertSettings('s-2', 0, null)).rejects.toThrow()
    await db.run("UPDATE health_number_settings SET deleted = 1 WHERE id = 's-1'")
    await insertSettings('s-2', 0, null)
    expect(await db.getFirst("SELECT * FROM health_number_settings WHERE id = 's-1'")).toMatchObject({
      blood_sugar_left_out: null, blood_sugar_left_out_on: null, glucose_unit: null, deleted: 1,
    })
  })

  it('needs the date exactly when blood sugar is left out', async () => {
    await expect(insertSettings('s-1', 1, null)).rejects.toThrow()
    await expect(insertSettings('s-1', 0, '2026-12-05')).rejects.toThrow()
  })
})

describe('health numbers are health data', () => {
  it('are erased by Delete my health information and exported live only', async () => {
    expect(localTableClasses.health_numbers).toBe('health')
    expect(localTableClasses.health_number_settings).toBe('health')
    await insertReading({})
    await insertReading({ id: 'n-2', deleted: 1, number_type: null, value: null, value_secondary: null, unit: null,
      measured_on: null, in_target_range: null, source: null, saved_at: null })
    await insertSettings('s-1', 1, '2026-12-05')

    const exported = await exportLocalData(db)
    expect(exported.health_numbers?.map((row) => row.id)).toEqual(['n-1'])
    expect(exported.health_number_settings).toHaveLength(1)

    await eraseHealthData(db, { at: '2026-12-05T11:00:00.000Z', serverErasePending: false })
    expect(await db.getAll('SELECT id FROM health_numbers')).toEqual([])
    expect(await db.getAll('SELECT id FROM health_number_settings')).toEqual([])
  })
})
