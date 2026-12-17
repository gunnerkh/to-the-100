import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { lastAppOpenDayKey, readLastAppOpenDay, storeLastAppOpenDay } from './appOpenMark'
import { migrations } from './consts/migrations'
import { syncStateMarkClasses } from './healthErase'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

let db: SqlDatabase

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('last app-open day (RF-53)', () => {
  it('is null before the first open, then holds the latest open day only', async () => {
    expect(await readLastAppOpenDay(db)).toBeNull()
    await storeLastAppOpenDay(db, '2026-12-16')
    await storeLastAppOpenDay(db, '2026-12-17')
    expect(await readLastAppOpenDay(db)).toBe('2026-12-17')
  })

  it('stays on the phone: nothing is queued, and it is a setting mark, not health data', async () => {
    await storeLastAppOpenDay(db, '2026-12-17')
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
    expect(syncStateMarkClasses[lastAppOpenDayKey]).toBe('setting')
  })
})
