import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import {
  bindAccount,
  markOtherAccountSeen,
  otherAccountSeenKey,
  readOtherAccountSeen,
  readSyncedProvider,
  readSyncedUserId,
  syncedProviderKey,
} from './accountBinding'
import { migrations } from './consts/migrations'
import { exportLocalData } from './exportLocalData'
import { eraseHealthData } from './healthErase'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'

// The bound owner and its sign-in method (architecture 5.3.3; other-screens 3; Dr. Fatima, 4 Dec 2026, condition 1).

let db: SqlDatabase

const freshDatabase = async () => {
  const database = await openMemoryDatabase()
  await runMigrations(database, migrations)
  return database
}

const syncedRows = () => db.getAll<{ key: string; value: string }>("SELECT key, value FROM sync_state WHERE key LIKE 'synced%' ORDER BY key")

beforeEach(async () => {
  db = await freshDatabase()
})

describe('bindAccount', () => {
  it.each(['apple', 'google', 'email'] as const)('adopting with %s keeps the user id and the method', async (method) => {
    expect(await bindAccount(db, 'user-a', method)).toBe('adopted')
    expect(await readSyncedUserId(db)).toBe('user-a')
    expect(await readSyncedProvider(db)).toBe(method)
  })

  it('stores no method for null, an unknown provider or anything that is not one of the three', async () => {
    for (const method of [null, undefined, 'github', 'someone@example.com', 'Apple', ['apple']]) {
      const database = await freshDatabase()
      expect(await bindAccount(database, 'user-a', method)).toBe('adopted')
      expect(await readSyncedProvider(database)).toBeNull()
      expect(await database.getFirst('SELECT value FROM sync_state WHERE key = ?', [syncedProviderKey])).toBeNull()
    }
  })

  it('never changes the method after adoption: the same user again, or another account', async () => {
    await bindAccount(db, 'user-a', 'apple')
    expect(await bindAccount(db, 'user-a', 'email')).toBe('bound')
    expect(await bindAccount(db, 'user-b', 'google')).toBe('otherAccount')
    expect(await syncedRows()).toEqual([
      { key: 'syncedProvider', value: 'apple' },
      { key: 'syncedUserId', value: 'user-a' },
    ])
  })

  it('a phone bound before the method was kept stays without one (adoption only)', async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES ('syncedUserId', 'user-a')")
    expect(await bindAccount(db, 'user-a', 'google')).toBe('bound')
    expect(await readSyncedProvider(db)).toBeNull()
  })

  it('a stray method without an owner is removed when adopting with no method', async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES ('syncedProvider', 'apple')")
    expect(await bindAccount(db, 'user-a', null)).toBe('adopted')
    expect(await readSyncedProvider(db)).toBeNull()
  })
})

describe('readSyncedProvider', () => {
  it('reads null for a stored value that is not one of the three', async () => {
    await db.run("INSERT INTO sync_state (key, value) VALUES ('syncedProvider', 'someone@example.com')")
    expect(await readSyncedProvider(db)).toBeNull()
  })
})

describe('where the method lives', () => {
  it('is not in the export and is never queued for sync', async () => {
    await bindAccount(db, 'user-a', 'email')
    expect(JSON.stringify(await exportLocalData(db))).not.toContain('syncedProvider')
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  it('"Delete my health information" keeps it: the phone stays bound to the account', async () => {
    await bindAccount(db, 'user-a', 'google')
    await eraseHealthData(db, { at: '2026-12-04T10:00:00.000Z', serverErasePending: true })
    expect(await readSyncedProvider(db)).toBe('google')
    expect(await readSyncedUserId(db)).toBe('user-a')
  })
})

describe('otherAccountSeen (RF-126)', () => {
  it('another account sets it, the owner removes it', async () => {
    await bindAccount(db, 'user-a', 'email')
    expect(await readOtherAccountSeen(db)).toBe(false)
    await bindAccount(db, 'user-b', 'email')
    expect(await readOtherAccountSeen(db)).toBe(true)
    await bindAccount(db, 'user-a', 'email')
    expect(await readOtherAccountSeen(db)).toBe(false)
  })

  it('holds no user id, is not in the export and is never queued for sync', async () => {
    await bindAccount(db, 'user-a', 'email')
    await bindAccount(db, 'user-b', 'email')
    expect(await db.getFirst('SELECT value FROM sync_state WHERE key = ?', [otherAccountSeenKey])).toEqual({ value: '1' })
    expect(JSON.stringify(await exportLocalData(db))).not.toContain('otherAccountSeen')
    expect(await db.getAll('SELECT * FROM sync_outbox')).toEqual([])
  })

  it('"Delete my health information" keeps it: the phone stays closed to the other account', async () => {
    await bindAccount(db, 'user-a', 'email')
    await markOtherAccountSeen(db)
    await eraseHealthData(db, { at: '2026-12-04T10:00:00.000Z', serverErasePending: true })
    expect(await readOtherAccountSeen(db)).toBe(true)
  })
})
