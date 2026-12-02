import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { exportedLocalTables, exportLocalData } from './exportLocalData'
import { localTableClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

let db: SqlDatabase

const at = '2026-12-02T09:00:00.000Z'

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await db.run(`INSERT INTO profile (id, birth_year, sex, height_cm, wheelchair, hide_weight, updated_at) VALUES ('p1', 1960, 'female', 165, 1, 0, ?)`, [
    at,
  ])
  await db.run(`INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES ('k1', 'health_processing', '0.1-eu', 0, ?, ?)`, [at, at])
  await db.run(`INSERT INTO checkins (id, day, mood, updated_at) VALUES ('c1', '2026-12-01', 4, ?)`, [at])
  await db.run(`INSERT INTO checkins (id, day, mood, updated_at, deleted) VALUES ('c0', '2026-11-30', 2, ?, 1)`, [at])
  await db.run(`INSERT INTO periodic_answers (id, answer_type, answered_on, value, updated_at) VALUES ('pa1', 'weight', '2026-12-01', 70.5, ?)`, [at])
  await db.run('INSERT INTO sync_outbox (table_name, record_id, operation, record, sequence) VALUES (?, ?, ?, ?, ?)', [
    'checkins',
    'c1',
    'insert',
    '{"id":"c1"}',
    1,
  ])
  await db.run(`INSERT INTO sync_state (key, value) VALUES ('deviceId', 'd1')`)
})

describe('exportLocalData (F15 plan 4)', () => {
  it('has every health, setting and consent table, and no sync internals', async () => {
    const tables = await exportLocalData(db)
    const expected = Object.entries(localTableClasses)
      .filter(([, tableClass]) => tableClass !== 'syncInternal')
      .map(([table]) => table)
      .sort()
    expect(Object.keys(tables).sort()).toEqual(expected)
    expect(tables).not.toHaveProperty('sync_outbox')
    expect(tables).not.toHaveProperty('sync_state')
  })

  it('covers every table the migrations create, apart from the sync internals', async () => {
    const created = await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    const userTables = created.map(({ name }) => name).filter((name) => localTableClasses[name] !== 'syncInternal')
    expect([...exportedLocalTables].sort()).toEqual(userTables.sort())
  })

  it('keeps rows as stored: snake_case columns, units and ISO dates, tombstones included', async () => {
    const tables = await exportLocalData(db)
    expect(tables.checkins?.map((row) => [row.id, row.day, row.deleted])).toEqual([
      ['c1', '2026-12-01', 0],
      ['c0', '2026-11-30', 1],
    ])
    expect(tables.periodic_answers?.[0]).toMatchObject({ answer_type: 'weight', value: 70.5, answered_on: '2026-12-01' })
    expect(tables.profile?.[0]).toMatchObject({ birth_year: 1960, height_cm: 165 })
  })

  it('works with the health consent withdrawn (E13): the consent rows are in the file', async () => {
    const tables = await exportLocalData(db)
    expect(tables.consents).toEqual([expect.objectContaining({ id: 'k1', purpose: 'health_processing', granted: 0 })])
  })

  it('answers empty tables, not missing ones, on a new install', async () => {
    const fresh = await openMemoryDatabase()
    await runMigrations(fresh, migrations)
    const tables = await exportLocalData(fresh)
    expect(tables.checkins).toEqual([])
    expect(tables.consents).toEqual([])
  })
})
