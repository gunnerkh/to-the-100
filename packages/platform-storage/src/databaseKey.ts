import { StorageError } from './StorageError'
import type { RandomBytes, SecureKeyStore } from './types'

export const databaseKeyStorageKey = 'tothe100.database-key.v1'

const keyByteLength = 32

const hexKeyPattern = /^[0-9a-f]{64}$/

const toHex = (bytes: Uint8Array): string => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

// Returns the 256-bit database key as 64 lowercase hex characters, creating and storing it on first launch.
// A stored key in the wrong format is an error, never silently replaced: a new key would lock the user out of their data.
// The same for a missing key when a database is already there (RF-191): a new key could never open it. A store that can't
// be read right now (phone locked, keychain busy) rejects, and that error goes on as it is.
export const getOrCreateDatabaseKey = async (store: SecureKeyStore, randomBytes: RandomBytes, databaseExists: () => boolean): Promise<string> => {
  const storedKey = await store.getItem(databaseKeyStorageKey)
  if (storedKey !== null) {
    if (!hexKeyPattern.test(storedKey)) {
      throw new StorageError('invalidStoredKey', 'The stored database key has an unexpected format')
    }
    return storedKey
  }
  if (databaseExists()) throw new StorageError('keyMissing', 'There is a database, but no key for it')

  const bytes = randomBytes(keyByteLength)
  if (bytes.length !== keyByteLength) {
    throw new StorageError('randomSourceFailed', 'Random source returned the wrong number of bytes')
  }
  const newKey = toHex(bytes)
  await store.setItem(databaseKeyStorageKey, newKey)
  return newKey
}

/**
 * The stored key, or null when it is gone or has the wrong format, so no database can ever be opened with it. Rejects when
 * that can't be told right now, so the answer is never a guess (RF-191). Makes no key.
 */
export const readUsableDatabaseKey = async (store: SecureKeyStore): Promise<string | null> => {
  const storedKey = await store.getItem(databaseKeyStorageKey)
  return storedKey !== null && hexKeyPattern.test(storedKey) ? storedKey : null
}

// SQLCipher raw-key syntax: the hex key is used directly, without passphrase derivation.
export const buildKeyPragma = (hexKey: string): string => {
  if (!hexKeyPattern.test(hexKey)) {
    throw new StorageError('invalidStoredKey', 'Database key must be 64 lowercase hex characters')
  }
  return `PRAGMA key = "x'${hexKey}'"`
}
