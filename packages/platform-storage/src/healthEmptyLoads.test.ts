import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData, syncStateMarkClasses } from './healthErase'
import { clearHealthEmptyLoads, healthEmptyLoadsKey, readHealthEmptyLoads, recordHealthEmptyLoad } from './healthEmptyLoads'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

let db: SqlDatabase

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('the empty-Health load count (RF-113 12)', () => {
  it('counts loads and keeps the earliest and latest day, in any order', async () => {
    expect(await readHealthEmptyLoads(db)).toBeNull()
    expect(await recordHealthEmptyLoad(db, '2026-12-20')).toEqual({ loads: 1, firstDay: '2026-12-20', lastDay: '2026-12-20' })
    expect(await recordHealthEmptyLoad(db, '2026-12-20')).toEqual({ loads: 2, firstDay: '2026-12-20', lastDay: '2026-12-20' })
    expect(await recordHealthEmptyLoad(db, '2026-12-21')).toEqual({ loads: 3, firstDay: '2026-12-20', lastDay: '2026-12-21' })
    // A clock moved back: the earliest day moves, the latest stays.
    expect(await recordHealthEmptyLoad(db, '2026-12-19')).toEqual({ loads: 4, firstDay: '2026-12-19', lastDay: '2026-12-21' })
    expect(await readHealthEmptyLoads(db)).toEqual({ loads: 4, firstDay: '2026-12-19', lastDay: '2026-12-21' })
  })

  it('starts again when cleared, and reads an unreadable value as no count', async () => {
    await recordHealthEmptyLoad(db, '2026-12-20')
    await clearHealthEmptyLoads(db)
    expect(await readHealthEmptyLoads(db)).toBeNull()
    for (const bad of ['not json', '{"loads":"3","firstDay":"2026-12-20","lastDay":"2026-12-21"}', '{"loads":3,"firstDay":"20 Dec"}']) {
      await db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [healthEmptyLoadsKey, bad])
      expect(await readHealthEmptyLoads(db)).toBeNull()
      expect(await recordHealthEmptyLoad(db, '2026-12-21')).toEqual({ loads: 1, firstDay: '2026-12-21', lastDay: '2026-12-21' })
    }
  })

  it('stays on the phone and goes with "Delete my health information"', async () => {
    await recordHealthEmptyLoad(db, '2026-12-20')
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    expect(syncStateMarkClasses[healthEmptyLoadsKey]).toBe('health')
    await eraseHealthData(db, { at: '2026-12-21T09:00:00.000Z', serverErasePending: false })
    expect(await readHealthEmptyLoads(db)).toBeNull()
  })
})
