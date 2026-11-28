export type SqlValue = string | number | null | Uint8Array

export type SqlParams = readonly SqlValue[]

// The only database surface the rest of the app sees. Implemented by expo-sqlite on the phone and by sql.js in tests.
export type SqlDatabase = {
  // Runs one or more statements without parameters (DDL, PRAGMA).
  execute: (sql: string) => Promise<void>
  run: (sql: string, params?: SqlParams) => Promise<void>
  getAll: <Row>(sql: string, params?: SqlParams) => Promise<Row[]>
  getFirst: <Row>(sql: string, params?: SqlParams) => Promise<Row | null>
  // Runs the task in one exclusive transaction; any thrown error rolls everything back.
  transaction: (task: (db: SqlDatabase) => Promise<void>) => Promise<void>
  close: () => Promise<void>
}

export type Migration = {
  // Consecutive, starting at 1. Never edit or reorder a migration that has shipped; add a new one.
  version: number
  name: string
  statements: readonly string[]
}

export type MigrationResult = {
  fromVersion: number
  toVersion: number
  applied: readonly string[]
}

export type SecureKeyStore = {
  getItem: (key: string) => Promise<string | null>
  setItem: (key: string, value: string) => Promise<void>
}

export type RandomBytes = (byteCount: number) => Uint8Array

export type StorageErrorCode =
  | 'invalidMigrations'
  | 'databaseNewerThanApp'
  | 'migrationFailed'
  | 'invalidStoredKey'
  | 'encryptionUnavailable'

// Local profile row (architecture doc, section 5.1). Booleans are stored as 0 or 1.
export type ProfileRow = {
  id: string
  birth_year: number | null
  sex: 'female' | 'male' | 'unspecified' | null
  height_cm: number | null
  wheelchair: 0 | 1 | null
  typical_day: string | null
  region: string | null
  language: string | null
  hide_weight: 0 | 1
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}
