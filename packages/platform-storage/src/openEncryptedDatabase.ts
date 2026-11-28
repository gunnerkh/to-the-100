import { getRandomBytes } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { openDatabaseAsync } from 'expo-sqlite'
import { migrations } from './consts/migrations'
import { buildKeyPragma, getOrCreateDatabaseKey } from './databaseKey'
import { createExpoSqlDatabase } from './expoSqlDatabase'
import { runMigrations } from './runMigrations'
import { StorageError } from './StorageError'
import type { MigrationResult, SecureKeyStore, SqlDatabase } from './types'

export const defaultDatabaseName = 'tothe100.db'

// Keychain item is never synced to iCloud or restored to another device; Android uses the Keystore.
const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
}

export const expoSecureKeyStore: SecureKeyStore = {
  getItem: (key) => SecureStore.getItemAsync(key, secureStoreOptions),
  setItem: (key, value) => SecureStore.setItemAsync(key, value, secureStoreOptions),
}

export type OpenEncryptedDatabaseOptions = {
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

// Opens the app database with SQLCipher, verifies the key, and runs pending migrations.
// Fails closed: if encryption is not available the database is closed and an error is thrown.
export const openEncryptedDatabase = async (options: OpenEncryptedDatabaseOptions = {}): Promise<OpenedDatabase> => {
  const key = await getOrCreateDatabaseKey(options.keyStore ?? expoSecureKeyStore, getRandomBytes)
  const connection = await openDatabaseAsync(options.name ?? defaultDatabaseName)
  const db = createExpoSqlDatabase(connection)

  try {
    // The key must be the first statement on a new connection.
    await db.execute(buildKeyPragma(key))
    await assertSqlCipher(db)
    // Reading the schema fails here if the key does not match the file.
    await db.getFirst('SELECT count(*) AS tables FROM sqlite_master')
    await db.execute('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
    const migration = await runMigrations(db, migrations)
    return { db, migration }
  } catch (error) {
    await db.close()
    throw error
  }
}
