import { deleteCarried } from './carriedColumns'
import type { SqlDatabase } from './types'

export type SyncStateRepository = {
  get: (key: string) => Promise<string | null>
  /** `null` removes the key. */
  set: (key: string, value: string | null) => Promise<void>
  /**
   * Deletes the table's carried local-only values (carriedColumns.ts). Called when a full re-pull completes: every
   * server record has been written by then, so what is left has nothing to land on (RF-114).
   */
  clearCarried: (table: string) => Promise<void>
  /** This install's device id, created on first use. Sent as `device_id`; not linked to the hardware. */
  deviceId: (newId: () => string) => Promise<string>
}

const deviceIdKey = 'deviceId'

const read = async (db: SqlDatabase, key: string) =>
  (await db.getFirst<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]))?.value ?? null

const write = (db: SqlDatabase, key: string, value: string) =>
  db.run('INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value])

// A random uuid (version 4). In SQL, because a consent decision can need the id where no `newId` is at hand.
const randomUuid = `lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' ||
  substr('89ab', abs(random() % 4) + 1, 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`

/** This install's device id inside the caller's transaction, created there when it doesn't exist yet. */
export const deviceIdIn = async (db: SqlDatabase): Promise<string> => {
  await db.run(`INSERT INTO sync_state (key, value) SELECT ?, ${randomUuid} WHERE NOT EXISTS (SELECT 1 FROM sync_state WHERE key = ?)`, [deviceIdKey, deviceIdKey])
  return (await read(db, deviceIdKey)) ?? ''
}

/** Key-value state for sync (cursors, full re-pull state, device id). Stays on the phone. */
export const createSyncStateRepository = (db: SqlDatabase): SyncStateRepository => ({
  get: (key) => read(db, key),
  set: (key, value) => (value === null ? db.run('DELETE FROM sync_state WHERE key = ?', [key]) : write(db, key, value)),
  clearCarried: (table) => deleteCarried(db, [table]),
  deviceId: async (newId) => {
    const existing = await read(db, deviceIdKey)
    if (existing) return existing
    let created = ''
    await db.transaction(async (transaction) => {
      created = (await read(transaction, deviceIdKey)) ?? newId()
      await write(transaction, deviceIdKey, created)
    })
    return created
  },
})
