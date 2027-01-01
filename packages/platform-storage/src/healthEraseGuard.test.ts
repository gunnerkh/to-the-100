import { beforeEach, describe, expect, it } from 'vitest'
import { storeHealthYes } from '../testing/storeHealthYes'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { createFocusDaysRepository } from './focusDaysRepository'
import { createHealthEraseStore, eraseHealthData, readHealthEraseCount } from './healthErase'
import { createHealthEraseGuard, isHealthErasedError } from './healthEraseGuard'
import { runMigrations } from './runMigrations'
import { createScoreSnapshotRepository } from './scoreSnapshotRepository'
import type { SqlDatabase } from './types'

let db: SqlDatabase
const at = '2026-12-01T09:00:00.000Z'
const insert = "INSERT INTO sync_state (key, value) VALUES ('cursor.checkins', 'c1')"
const cursor = () => db.getFirst("SELECT value FROM sync_state WHERE key = 'cursor.checkins'")
const erase = () => eraseHealthData(db, { at, serverErasePending: false })

beforeEach(async () => {
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
  await storeHealthYes(db)
})

describe('the guarded database of a sync pass (RF-131)', () => {
  const writes: [string, (guarded: SqlDatabase) => Promise<void>][] = [
    ['run', (guarded) => guarded.run(insert)],
    ['execute', (guarded) => guarded.execute(insert)],
    ['transaction', (guarded) => guarded.transaction((transaction) => transaction.run(insert))],
  ]

  it.each(writes)('%s writes before an erase, and after one throws with nothing written until the next pass begins', async (_name, write) => {
    const guard = createHealthEraseGuard(db)
    await guard.begin()
    await write(guard.db)
    expect(await cursor()).toEqual({ value: 'c1' })
    await erase()
    expect(await write(guard.db).catch(isHealthErasedError)).toBe(true)
    expect(await cursor()).toBeNull()
    await guard.begin()
    await write(guard.db)
    expect(await cursor()).toEqual({ value: 'c1' })
  })

  it('keeps the epoch of the start of the pass', async () => {
    const guard = createHealthEraseGuard(db)
    const store = createHealthEraseStore(db, () => 'request')
    await guard.begin()
    await store.recordServerState({ healthEpoch: 3, healthImportSince: null })
    expect(await guard.healthEpoch()).toBe(0)
    await guard.begin()
    expect(await guard.healthEpoch()).toBe(3)
  })

  it('does not begin while an erase waits for the server, nor write before it began', async () => {
    const guard = createHealthEraseGuard(db)
    await expect(guard.db.run(insert)).rejects.toThrow('begin')
    await createHealthEraseStore(db, () => 'request').erase({ at, serverErasePending: true })
    expect(await guard.begin().catch(isHealthErasedError)).toBe(true)
  })

  it('a pass that only sends may begin while an erase waits, and still writes nothing after one more erase (RF-136)', async () => {
    const guard = createHealthEraseGuard(db, { runsWhileErasePending: true })
    const store = createHealthEraseStore(db, () => 'request')
    await store.erase({ at, serverErasePending: true })
    await guard.begin()
    await guard.db.run(insert)
    expect(await cursor()).toEqual({ value: 'c1' })
    await store.erase({ at, serverErasePending: true })
    expect(await guard.db.run(insert).catch(isHealthErasedError)).toBe(true)
  })

  it('one guard does not see the start of the other', async () => {
    const [first, second] = [createHealthEraseGuard(db), createHealthEraseGuard(db)]
    await first.begin()
    await erase()
    await second.begin()
    await second.db.run(insert)
    await expect(first.db.run('DELETE FROM sync_state')).rejects.toMatchObject({ code: 'healthErased' })
    expect(await cursor()).toEqual({ value: 'c1' })
  })
})

describe('what is worked out from Health data (RF-131)', () => {
  const options = { updatedAt: at, newId: () => 'id-1' }
  const score = { score: 60, measuredCount: 8, configVersion: 'v1', pillarFractions: { activity: 0.5 } }
  const focusDay = { weekStart: '2026-11-30', day: '2026-11-30', action: 'activity.steps', source: 'automatic' as const, markedOn: '2026-11-30' }

  it('a score row and an automatic focus day are not stored after an erase, nor queued', async () => {
    const before = { ...options, unlessHealthErasedSince: await readHealthEraseCount(db) }
    await erase()
    expect(await createScoreSnapshotRepository(db).saveScoreSnapshot('2026-11-30', score, before)).toBe('unchanged')
    expect(await createFocusDaysRepository(db).insertFocusDays([focusDay], before)).toEqual([])
    for (const table of ['score_snapshots', 'focus_days', 'sync_outbox']) expect(await db.getAll(`SELECT * FROM ${table}`)).toEqual([])
  })

  it('with the count from after the erase, both are', async () => {
    await erase()
    const after = { ...options, unlessHealthErasedSince: await readHealthEraseCount(db) }
    expect(await createScoreSnapshotRepository(db).saveScoreSnapshot('2026-11-30', score, after)).toBe('stored')
    expect(await createFocusDaysRepository(db).insertFocusDays([focusDay], after)).toHaveLength(1)
  })
})
