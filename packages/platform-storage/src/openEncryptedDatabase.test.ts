import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryConnection, type MemoryConnection } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { openEncryptedDatabase } from './openEncryptedDatabase'
import { StorageError } from './StorageError'
import type { SecureKeyStore } from './types'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 0,
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
}))

const memoryKeyStore = (): SecureKeyStore => {
  const items = new Map<string, string>()
  return {
    getItem: async (key) => items.get(key) ?? null,
    setItem: async (key, value) => {
      items.set(key, value)
    },
  }
}

let connection: MemoryConnection

beforeEach(async () => {
  connection = await openMemoryConnection({ requireKey: true })
  native.openDatabaseAsync.mockResolvedValue(connection)
})

describe('openEncryptedDatabase', () => {
  it('opens a fresh SQLCipher database and runs every migration (bug A1)', async () => {
    const { db, migration } = await openEncryptedDatabase({ keyStore: memoryKeyStore() })

    expect(migration).toMatchObject({ fromVersion: 0, toVersion: migrations.length })
    expect(await db.getFirst('PRAGMA user_version')).toEqual({ user_version: migrations.length })
    expect(await db.getFirst('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 })
  })

  it('names the step that failed and keeps the native error as the cause', async () => {
    const nativeError = new Error('file is not a database')
    const getFirstAsync = connection.getFirstAsync
    connection.getFirstAsync = (async (sql: string, params: never) => {
      if (sql.includes('sqlite_master')) throw nativeError
      return getFirstAsync(sql, params)
    }) as MemoryConnection['getFirstAsync']

    const opening = openEncryptedDatabase({ keyStore: memoryKeyStore() })

    await expect(opening).rejects.toBeInstanceOf(StorageError)
    await expect(opening).rejects.toMatchObject({ code: 'openFailed', cause: nativeError })
    await expect(opening).rejects.toThrow('step "readSchema"')
  })
})
