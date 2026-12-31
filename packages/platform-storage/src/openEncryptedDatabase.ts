import { getRandomBytes } from 'expo-crypto'
import { defaultDatabaseDirectory, deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite'
import { migrations } from './consts/migrations'
import { buildKeyPragma, databaseKeyStorageKey, getOrCreateDatabaseKey, readUsableDatabaseKey } from './databaseKey'
import { createExpoSqlDatabase } from './expoSqlDatabase'
import { runMigrations } from './runMigrations'
import { expoSecureKeyStore } from './secureStore'
import { StorageError } from './StorageError'
import type { MigrationResult, SecureKeyStore, SqlDatabase } from './types'

export const defaultDatabaseName = 'tothe100.db'

/** The folder of the database and its `-wal` and `-shm` files, as a `file://` address. iOS: `Documents/SQLite`. */
export const databaseFolderUri = (): string => `file://${encodeURI(String(defaultDatabaseDirectory))}`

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

// expo-sqlite gives every SQLite error the same code; the number is only in the text of a failed query, on both systems.
const damageNumbers: readonly string[] = ['11', '26']
const saysDamaged = (error: unknown): boolean =>
  error instanceof Error && damageNumbers.includes(/Error code (\d+)\b/.exec(error.message)?.[1] ?? '')

type OpenStep = 'setKey' | 'checkCipher' | 'readSchema' | 'configure'

// Names the step that failed, so a development log says where the open stopped. The cause keeps the native error.
const openStep = async <T>(step: OpenStep, task: () => Promise<T>): Promise<T> => {
  try {
    return await task()
  } catch (error) {
    if (error instanceof StorageError) throw error
    // Only here, and never by the words alone: this code leads to the offer to delete (MOB-006).
    if (step === 'readSchema' && saysDamaged(error)) throw new StorageError('databaseDamaged', 'The database can not be read', { cause: error })
    throw new StorageError('openFailed', `Opening the database failed at step "${step}"`, { cause: error })
  }
}

const unlock = async (db: SqlDatabase, key: string): Promise<void> => {
  // The key must be the first statement on a new connection.
  await openStep('setKey', () => db.execute(buildKeyPragma(key)))
  await openStep('checkCipher', () => assertSqlCipher(db))
  // Reading the schema fails here if the key does not match the file.
  await openStep('readSchema', () => db.getFirst('SELECT count(*) AS tables FROM sqlite_master'))
}

// Opens the app database with SQLCipher, verifies the key, and runs pending migrations.
// Fails closed: if encryption is not available the database is closed and an error is thrown. A database without its key
// is `keyMissing`, one that can't be read is `databaseDamaged`, and in both nothing is changed.
export const openEncryptedDatabase = async (options: OpenEncryptedDatabaseOptions): Promise<OpenedDatabase> => {
  const name = options.name ?? defaultDatabaseName
  const key = await getOrCreateDatabaseKey(options.keyStore ?? expoSecureKeyStore, getRandomBytes, () => options.databaseExists(name))
  const connection = await openDatabaseAsync(name)
  const db = createExpoSqlDatabase(connection)

  try {
    await unlock(db, key)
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

export type IsDatabaseUnopenableOptions = { name?: string; keyStore?: SecureKeyStore }

/**
 * Asked just before the person's confirmed "Delete and start again" (RF-191, MOB-006): whether the database really can't be
 * opened. True only when its key is gone or has the wrong format, or when the file can't be read as `databaseDamaged`.
 * Rejects when that can't be told. Makes no key and runs no migration. Always a new connection: SQLCipher can fail once on
 * a sound file, and the old connection then gives the same answer to everything.
 */
export const isDatabaseUnopenable = async (options: IsDatabaseUnopenableOptions = {}): Promise<boolean> => {
  const name = options.name ?? defaultDatabaseName
  const key = await readUsableDatabaseKey(options.keyStore ?? expoSecureKeyStore)
  if (key === null) return true
  const db = createExpoSqlDatabase(await openDatabaseAsync(name, { useNewConnection: true }))
  const closes = unclosed.get(name) ?? []
  unclosed.set(name, closes)
  closes.push(() => db.close())
  try {
    await unlock(db, key)
    return false
  } catch (error) {
    if (error instanceof StorageError && error.code === 'databaseDamaged') return true
    throw error
  } finally {
    await closeAll(closes)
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
