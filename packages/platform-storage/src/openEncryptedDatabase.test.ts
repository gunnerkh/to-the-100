import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryConnection, type MemoryConnection } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { databaseKeyStorageKey } from './databaseKey'
import { createExpoSqlDatabase, type SqlConnection } from './expoSqlDatabase'
import { deleteEncryptedDatabase, openEncryptedDatabase } from './openEncryptedDatabase'
import { StorageError } from './StorageError'
import type { SecureKeyStore } from './types'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn(), deleteDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync, deleteDatabaseAsync: native.deleteDatabaseAsync }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('./secureStore', () => ({ expoSecureKeyStore: {} }))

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
    const { db, migration } = await openEncryptedDatabase({ keyStore: memoryKeyStore(), databaseExists: () => false })

    expect(migration).toMatchObject({ fromVersion: 0, toVersion: migrations.length })
    expect(await db.getFirst('PRAGMA user_version')).toEqual({ user_version: migrations.length })
    expect(await db.getFirst('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 })
  })

  it('a database without its key is not opened, and nothing is made (RF-191)', async () => {
    const items = new Map<string, string>()
    const databaseExists = vi.fn(() => true)
    native.openDatabaseAsync.mockClear()

    await expect(openEncryptedDatabase({ keyStore: memoryKeyStore(items), databaseExists })).rejects.toMatchObject({ code: 'keyMissing' })
    expect(databaseExists).toHaveBeenCalledWith('tothe100.db')
    expect(native.openDatabaseAsync).not.toHaveBeenCalled()
    expect(items.size).toBe(0)
  })

  it('refuses a database without SQLCipher: closed again, and no table made', async () => {
    // Plain SQLite takes the key without an error and has no cipher version.
    const plain = await openMemoryConnection()
    const execAsync = vi.spyOn(plain, 'execAsync')
    const closeAsync = vi.spyOn(plain, 'closeAsync')
    native.openDatabaseAsync.mockResolvedValue(plain)

    await expect(openEncryptedDatabase({ keyStore: memoryKeyStore(), databaseExists: () => false })).rejects.toMatchObject({
      code: 'encryptionUnavailable',
    })
    expect(execAsync.mock.calls).toEqual([[expect.stringMatching(/^PRAGMA key/)]])
    expect(closeAsync).toHaveBeenCalledTimes(1)
  })

  it('names the step that failed and keeps the native error as the cause', async () => {
    const nativeError = new Error('file is not a database')
    const getFirstAsync = connection.getFirstAsync
    connection.getFirstAsync = (async (sql: string, params: never) => {
      if (sql.includes('sqlite_master')) throw nativeError
      return getFirstAsync(sql, params)
    }) as MemoryConnection['getFirstAsync']

    const opening = openEncryptedDatabase({ keyStore: memoryKeyStore(), databaseExists: () => false })

    await expect(opening).rejects.toBeInstanceOf(StorageError)
    await expect(opening).rejects.toMatchObject({ code: 'openFailed', cause: nativeError })
    await expect(opening).rejects.toThrow('step "readSchema"')
  })
})

describe('deleteEncryptedDatabase', () => {
  it('closes the open connection, deletes the file, then removes the key', async () => {
    const items = new Map<string, string>()
    const { db } = await openEncryptedDatabase({ name: 'app.db', keyStore: memoryKeyStore(items), databaseExists: () => false })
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

  // RF-139. As on a phone: a second close throws, and a file with an open connection can't be deleted.
  const phoneFile = () => {
    const failing = new Set<string>()
    let openCount = 0
    let exists = true
    const mayFail = (step: string) => {
      if (failing.delete(step)) throw new Error(`Failed: ${step}`)
    }
    const connect = (step: string) => {
      openCount += 1
      let isClosed = false
      return {
        closeAsync: async () => {
          if (isClosed) throw new Error("Calling the 'closeAsync' function has failed")
          mayFail(step)
          isClosed = true
          openCount -= 1
        },
      }
    }
    native.openDatabaseAsync.mockImplementation(async () => {
      mayFail('open')
      return connect('close handle')
    })
    native.deleteDatabaseAsync.mockImplementation(async () => {
      if (openCount > 0) throw new Error('Unable to delete database that is currently open')
      mayFail('delete')
      exists = false
    })
    const db = createExpoSqlDatabase(connect('close') as unknown as SqlConnection)
    const items = new Map([[databaseKeyStorageKey, 'key']])
    const keyStore = {
      ...memoryKeyStore(items),
      removeItem: async (key: string) => {
        mayFail('key')
        items.delete(key)
      },
    }
    return { db, keyStore, failing, exists: () => exists, hasKey: () => items.has(databaseKeyStorageKey) }
  }

  it.each(['close', 'open', 'close handle', 'delete', 'key'])('works on the second try after "%s" failed once', async (step) => {
    const { db, keyStore, failing, exists, hasKey } = phoneFile()
    failing.add(step)
    await expect(deleteEncryptedDatabase({ db, keyStore })).rejects.toThrow(`Failed: ${step}`)
    expect({ exists: exists(), hasKey: hasKey() }).toEqual({ exists: step !== 'key', hasKey: true })
    await deleteEncryptedDatabase({ db, keyStore })
    expect({ exists: exists(), hasKey: hasKey() }).toEqual({ exists: false, hasKey: false })
  })

  it('the next try closes a connection that failed to close, also when it is not given again (the app start)', async () => {
    const { db, keyStore, failing, exists } = phoneFile()
    failing.add('close')
    await expect(deleteEncryptedDatabase({ db, keyStore })).rejects.toThrow('Failed: close')
    await deleteEncryptedDatabase({ keyStore })
    expect(exists()).toBe(false)
  })
})
