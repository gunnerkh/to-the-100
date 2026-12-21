/**
 * @jest-environment node
 */
import { createSyncStateRepository, type SqlDatabase } from '@tothe100/platform-storage'
import { createSyncStoreAdapter } from './syncAdapters'
import { openTestDatabase } from './testDatabase'

let db: SqlDatabase

beforeEach(async () => {
  db = await openTestDatabase()
})

const carryKeys = async () =>
  (await db.getAll<{ key: string }>("SELECT key FROM sync_state WHERE key LIKE 'carry.%' ORDER BY key")).map(({ key }) => key)

describe('createSyncStoreAdapter: carried values (RF-114)', () => {
  it("a completed full re-pull deletes the table's carried values, and only that table's", async () => {
    const store = createSyncStoreAdapter({ tables: {}, state: createSyncStateRepository(db) })
    await db.run(
      `INSERT INTO sync_state (key, value) VALUES ('carry.checkins.2026-11-29', '{}'), ('carry.checkins.2026-11-30', '{}'),
        ('carry.food_days.2026-11-30', '{}')`,
    )

    await store.setFullPull('checkins', { seenIds: ['a'] })
    expect(await carryKeys()).toHaveLength(3)

    await store.setFullPull('checkins', null)
    expect(await store.getFullPull('checkins')).toBeNull()
    expect(await carryKeys()).toEqual(['carry.food_days.2026-11-30'])
  })

  it('keeps the full-pull state when clearing the carried values fails, so the next pass clears again', async () => {
    const state = createSyncStateRepository(db)
    const store = createSyncStoreAdapter({
      tables: {},
      state: { ...state, clearCarried: async () => Promise.reject(new Error('disk full')) },
    })
    await store.setFullPull('checkins', { seenIds: ['a'] })

    await expect(store.setFullPull('checkins', null)).rejects.toThrow('disk full')
    expect(await store.getFullPull('checkins')).toEqual({ seenIds: ['a'] })
  })
})
