import { getRandomBytes } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { defaultDatabaseDirectory, deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite'
import { migrations } from './consts/migrations'
import { buildKeyPragma, databaseKeyStorageKey, getOrCreateDatabaseKey } from './databaseKey'
import { createExpoSqlDatabase } from './expoSqlDatabase'
import { runMigrations } from './runMigrations'
import { StorageError } from './StorageError'
import type { MigrationResult, SecureKeyStore, SqlDatabase } from './types'

export const defaultDatabaseName = 'tothe100.db'

/** The folder of the database and its `-wal` and `-shm` files, as a `file://` address. iOS: `Documents/SQLite`. */
export const databaseFolderUri = (): string => `file://${encodeURI(String(defaultDatabaseDirectory))}`

// Keychain item is never synced to iCloud or restored to another device; Android uses the Keystore.
const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
}

export const expoSecureKeyStore: SecureKeyStore = {
  getItem: (key) => SecureStore.getItemAsync(key, secureStoreOptions),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, secureStoreOptions),
  removeItem: (key) => SecureStore.deleteItemAsync(key, secureStoreOptions),
}

/**
 * A synchronous read from the same store, for a small value a screen needs on its first frame (the Need help country,
 * need-help.md 11.1). It blocks the JavaScript thread for one keychain read; use it once and keep the value in memory.
 */
export const readSecureItemNow = (key: string): string | null => SecureStore.getItem(key, secureStoreOptions)

export type OpenEncryptedDatabaseOptions = {
  /** Whether the file is on the phone already. Asked only when there is no key, before anything is created (RF-191). */
  databaseExists: (name: string) => boolean
  name?: string
  keyStore?: SecureKeyStore
}

export type OpenedDatabase = {
  db: SqlDatabase
  migration: MigrationResult
}

const assertSqlCipher = async (db: SqlDatabase): Promise<void> => {
  const row = await db.getFirst<{ cipher_version: string }>('PRAGMA cipher_version')
  if (!row?.cipher_version) {
    throw new StorageError(
      'encryptionUnavailable',
      'SQLCipher is not linked; check the expo-sqlite useSQLCipher plugin option and rebuild',
    )
  }
}

type OpenStep = 'setKey' | 'checkCipher' | 'readSchema' | 'configure'

// Names the step that failed, so a development log says where the open stopped. The cause keeps the native error.
const openStep = async <T>(step: OpenStep, task: () => Promise<T>): Promise<T> => {
  try {
    return await task()
  } catch (error) {
    if (error instanceof StorageError) throw error
    throw new StorageError('openFailed', `Opening the database failed at step "${step}"`, { cause: error })
  }
}

// Opens the app database with SQLCipher, verifies the key, and runs pending migrations.
// Fails closed: if encryption is not available the database is closed and an error is thrown. A database without its key
// is `keyMissing`, and nothing is changed.
export const openEncryptedDatabase = async (options: OpenEncryptedDatabaseOptions): Promise<OpenedDatabase> => {
  const name = options.name ?? defaultDatabaseName
  const key = await getOrCreateDatabaseKey(options.keyStore ?? expoSecureKeyStore, getRandomBytes, () => options.databaseExists(name))
  const connection = await openDatabaseAsync(name)
  const db = createExpoSqlDatabase(connection)

  try {
    // The key must be the first statement on a new connection.
    await openStep('setKey', () => db.execute(buildKeyPragma(key)))
    await openStep('checkCipher', () => assertSqlCipher(db))
    // Reading the schema fails here if the key does not match the file.
    await openStep('readSchema', () => db.getFirst('SELECT count(*) AS tables FROM sqlite_master'))
    await openStep('configure', () => db.execute('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;'))
    const migration = await runMigrations(db, migrations)
    return { db, migration }
  } catch (error) {
    await db.close()
    throw error
  }
}

export type DeleteEncryptedDatabaseOptions = {
  name?: string
  keyStore?: SecureKeyStore
  /** The open connection, if there is one: closed first, because expo-sqlite refuses to delete an open database. */
  db?: SqlDatabase | null
}

// Per database name, the connections a delete has not closed yet. One whose close failed stays here for the next try:
// expo-sqlite refuses to delete a file while a connection to it is open, and a new handle would only share that one.
const unclosed = new Map<string, (() => Promise<void>)[]>()

const closeAll = async (closes: (() => Promise<void>)[]): Promise<void> => {
  for (let close = closes[0]; close; close = closes[0]) {
    await close()
    closes.shift()
  }
}

/**
 * Deletes the app database and then its key (sign-out and account deletion, architecture 5.3.3). The file goes first,
 * so a crash in between leaves a key without a file (a fresh database on the next open), never a file without its key.
 * Safe to run again after an interrupted wipe: expo-sqlite throws for a missing file, so the file is opened (which
 * creates an empty one if needed, and reads nothing, so no key is needed) and closed before the delete. The delete also
 * removes the `-wal`, `-shm` and `-journal` files. After a failure at any step, call it again with the same `db`: a
 * connection that is closed already is left alone, and one that failed to close is closed before the file goes (RF-139).
 */
export const deleteEncryptedDatabase = async (options: DeleteEncryptedDatabaseOptions = {}): Promise<void> => {
  const name = options.name ?? defaultDatabaseName
  const closes = unclosed.get(name) ?? []
  unclosed.set(name, closes)
  const { db } = options
  if (db) closes.push(() => db.close())
  await closeAll(closes)
  const handle = await openDatabaseAsync(name)
  closes.push(() => handle.closeAsync())
  await closeAll(closes)
  await deleteDatabaseAsync(name)
  await (options.keyStore ?? expoSecureKeyStore).removeItem(databaseKeyStorageKey)
}
