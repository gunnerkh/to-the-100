import { beforeEach, describe, expect, it, vi } from 'vitest'
import { openMemoryConnection, type MemoryConnection } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { databaseKeyStorageKey } from './databaseKey'
import { createExpoSqlDatabase, type SqlConnection } from './expoSqlDatabase'
import { deleteEncryptedDatabase, isDatabaseUnopenable, openEncryptedDatabase } from './openEncryptedDatabase'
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

// MOB-006. The number is only in the text: iOS and Android put it after "Caused by".
const iosError = (cause: string) => new Error(`Calling the 'prepareAsync' function has failed\n→ Caused by: ${cause}`)
const androidError = (cause: string) => new Error(`Call to function 'NativeDatabase.prepareAsync' has been rejected.\n→ Caused by: ${cause}`)

const failAt = (part: string, error: Error) => {
  const getFirstAsync = connection.getFirstAsync
  connection.getFirstAsync = (async (sql: string, params: never) => {
    if (sql.includes(part)) throw error
    return getFirstAsync(sql, params)
  }) as MemoryConnection['getFirstAsync']
}

const damaged = ['Error code 26: file is not a database', 'Error code 11: database disk image is malformed']
const notDamaged = [
  'Error code 13: database or disk is full',
  'Error code 10: disk I/O error',
  'Error code 5: database is locked',
  'Error code 110: unknown error',
  'Error code 267: unknown error',
  'file is not a database',
  'database disk image is malformed',
]
const formats = [['iOS', iosError], ['Android', androidError]] as const
const usableKey = () => memoryKeyStore(new Map([[databaseKeyStorageKey, '5a'.repeat(32)]]))

describe.each(formats)('a schema that can not be read, as %s says it (MOB-006)', (_system, asPhone) => {
  it.each(damaged)('%s: damaged, now and when asked again', async (text) => {
    const nativeError = asPhone(text)
    failAt('sqlite_master', nativeError)
    await expect(openEncryptedDatabase({ keyStore: usableKey(), databaseExists: () => true })).rejects.toMatchObject({ code: 'databaseDamaged', cause: nativeError })
    connection = await openMemoryConnection({ requireKey: true })
    failAt('sqlite_master', nativeError)
    native.openDatabaseAsync.mockResolvedValue(connection)
    expect(await isDatabaseUnopenable({ keyStore: usableKey() })).toBe(true)
  })

  it.each(notDamaged)('%s: never damaged', async (text) => {
    const nativeError = asPhone(text)
    failAt('sqlite_master', nativeError)
    await expect(openEncryptedDatabase({ keyStore: usableKey(), databaseExists: () => true })).rejects.toMatchObject({ code: 'openFailed', cause: nativeError })
    connection = await openMemoryConnection({ requireKey: true })
    failAt('sqlite_master', nativeError)
    native.openDatabaseAsync.mockResolvedValue(connection)
    await expect(isDatabaseUnopenable({ keyStore: usableKey() })).rejects.toMatchObject({ code: 'openFailed' })
  })

  it('the same number at another step is not damage', async () => {
    failAt('cipher_version', asPhone('Error code 26: file is not a database'))
    await expect(openEncryptedDatabase({ keyStore: usableKey(), databaseExists: () => true })).rejects.toMatchObject({ code: 'openFailed' })
  })
})

describe('isDatabaseUnopenable (MOB-006)', () => {
  it('asks on a new connection, changes nothing and closes it', async () => {
    const execAsync = vi.spyOn(connection, 'execAsync')
    const closeAsync = vi.spyOn(connection, 'closeAsync')
    native.openDatabaseAsync.mockClear()
    expect(await isDatabaseUnopenable({ keyStore: usableKey() })).toBe(false)
    expect(native.openDatabaseAsync.mock.calls).toEqual([['tothe100.db', { useNewConnection: true }]])
    expect(execAsync.mock.calls).toEqual([[expect.stringMatching(/^PRAGMA key/)]])
    expect(closeAsync).toHaveBeenCalledTimes(1)
  })

  it('closes the connection after a failure too', async () => {
    const closeAsync = vi.spyOn(connection, 'closeAsync')
    failAt('sqlite_master', iosError('Error code 26: file is not a database'))
    expect(await isDatabaseUnopenable({ keyStore: usableKey() })).toBe(true)
    expect(closeAsync).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['missing', new Map<string, string>()],
    ['in the wrong format', new Map([[databaseKeyStorageKey, 'not-a-key']])],
  ])('a key that is %s: yes, without opening the file or making a key', async (_name, items) => {
    const before = [...items]
    native.openDatabaseAsync.mockClear()
    expect(await isDatabaseUnopenable({ keyStore: memoryKeyStore(items) })).toBe(true)
    expect(native.openDatabaseAsync).not.toHaveBeenCalled()
    expect([...items]).toEqual(before)
  })

  it.each([
    ['the key can not be read', () => ({ ...usableKey(), getItem: () => Promise.reject(new Error('keychain')) })],
    ['the file can not be opened', () => (native.openDatabaseAsync.mockRejectedValue(new Error('no file')), usableKey())],
    ['the connection does not close', () => {
      failAt('sqlite_master', iosError('Error code 26: file is not a database'))
      connection.closeAsync = () => Promise.reject(new Error('busy'))
      return usableKey()
    }],
  ])('%s: no answer, never "yes"', async (_name, prepare) => {
    // Its own name: a connection that stays open is kept for that file.
    await expect(isDatabaseUnopenable({ name: 'no-answer.db', keyStore: prepare() })).rejects.toThrow()
  })

  it('without SQLCipher: no answer, because every encrypted file looks damaged then', async () => {
    const plain = await openMemoryConnection()
    native.openDatabaseAsync.mockResolvedValue(plain)
    await expect(isDatabaseUnopenable({ keyStore: usableKey() })).rejects.toMatchObject({ code: 'encryptionUnavailable' })
  })

  it('a connection that did not close is closed by the next delete, which could not delete the file otherwise', async () => {
    const close = vi.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue(undefined)
    connection.closeAsync = close
    await expect(isDatabaseUnopenable({ name: 'stuck.db', keyStore: usableKey() })).rejects.toThrow('busy')
    native.openDatabaseAsync.mockResolvedValue({ closeAsync: async () => undefined })
    native.deleteDatabaseAsync.mockImplementation(async () => void expect(close).toHaveBeenCalledTimes(2))
    await deleteEncryptedDatabase({ name: 'stuck.db', keyStore: usableKey() })
    expect(close).toHaveBeenCalledTimes(2)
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
