import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryConnection, type MemoryConnection } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { databaseKeyStorageKey } from './databaseKey'
import { deleteEncryptedDatabase, openEncryptedDatabase } from './openEncryptedDatabase'
import { StorageError } from './StorageError'
import type { SecureKeyStore } from './types'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn(), deleteDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync, deleteDatabaseAsync: native.deleteDatabaseAsync }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 0,
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
}))

const memoryKeyStore = (items = new Map<string, string>()): SecureKeyStore => ({
  getItem: async (key) => items.get(key) ?? null,
  setItem: async (key, value) => {
    items.set(key, value)
  },
  removeItem: async (key) => {
    items.delete(key)
  },
})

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

describe('deleteEncryptedDatabase', () => {
  it('closes the open connection, deletes the file, then removes the key', async () => {
    const items = new Map<string, string>()
    const { db } = await openEncryptedDatabase({ name: 'app.db', keyStore: memoryKeyStore(items) })
    const steps: string[] = []
    const close = db.close
    db.close = async () => {
      steps.push('close')
      await close()
    }
    native.openDatabaseAsync.mockResolvedValue({ closeAsync: async () => void steps.push('closeHandle') })
    native.deleteDatabaseAsync.mockImplementation(async (name: string) => {
      steps.push(`delete ${name}`)
      expect(items.has(databaseKeyStorageKey)).toBe(true)
    })

    await deleteEncryptedDatabase({ name: 'app.db', keyStore: memoryKeyStore(items), db })

    expect(steps).toEqual(['close', 'closeHandle', 'delete app.db'])
    expect(items.has(databaseKeyStorageKey)).toBe(false)
  })

  it('runs again after an interrupted wipe: no open connection, key already gone', async () => {
    native.openDatabaseAsync.mockResolvedValue({ closeAsync: async () => undefined })
    native.deleteDatabaseAsync.mockResolvedValue(undefined)

    await expect(deleteEncryptedDatabase({ keyStore: memoryKeyStore() })).resolves.toBeUndefined()
    expect(native.deleteDatabaseAsync).toHaveBeenCalledWith('tothe100.db')
  })
})
