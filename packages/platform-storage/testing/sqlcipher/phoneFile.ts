// An encrypted database file in a temporary folder, as an older app version left it.
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { migrations } from '../../src/consts/migrations'
import { buildKeyPragma, databaseKeyStorageKey } from '../../src/databaseKey'
import { createExpoSqlDatabase } from '../../src/expoSqlDatabase'
import { runMigrations } from '../../src/runMigrations'
import type { SecureKeyStore, SqlDatabase } from '../../src/types'
import { buildSqlCipherDriver } from './buildSqlCipherDriver'
import { fillWithInventedRows, type Row } from './inventedRows'
import { openSqlCipherConnection, type PhoneStop, type SqlCipherConnection } from './sqlCipherConnection'

export const inventedKey = '5a'.repeat(32)

export const keyStoreWith = (key: string): SecureKeyStore => ({
  getItem: async (name) => (name === databaseKeyStorageKey ? key : null),
  setItem: () => Promise.reject(new Error('The key of an existing file must stay')),
  removeItem: () => Promise.reject(new Error('The key of an existing file must stay')),
})

const temporaryFolder = realpathSync(tmpdir())
const folderPrefix = 'encrypted-upgrade-'
const hour = 3_600_000

/** What a stopped test run (Ctrl+C) left behind. Only old folders: a newer one may belong to a run beside this one. */
export const removeLeftFolders = (parent = temporaryFolder, now = Date.now()): void => {
  for (const name of readdirSync(parent).filter((entry) => entry.startsWith(folderPrefix))) {
    const folder = path.join(parent, name)
    // Gone in between: another run removed it.
    const changedAt = statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? now
    if (now - changedAt > hour) rmSync(folder, { recursive: true, force: true })
  }
}

export const makeFolder = (): { file: (name: string) => string; remove: () => void } => {
  const folder = mkdtempSync(path.join(temporaryFolder, folderPrefix))
  return { file: (name) => path.join(folder, name), remove: () => rmSync(folder, { recursive: true, force: true }) }
}

const parts = ['', '-wal', '-shm'] as const

export const removeFile = (file: string): void => parts.forEach((part) => rmSync(file + part, { force: true }))

export const copyFile = (from: string, to: string): void => {
  removeFile(to)
  for (const part of parts) {
    if (existsSync(from + part)) copyFileSync(from + part, to + part)
  }
}

/** The file's bytes and its -wal's, to see that nothing touched them. */
export const bytesOf = (file: string): (string | null)[] =>
  ['', '-wal'].map((part) => (existsSync(file + part) ? readFileSync(file + part).toString('base64') : null))

let driver: string | undefined

export const connectTo = (file: string, stop?: PhoneStop): Promise<SqlCipherConnection> => {
  driver ??= buildSqlCipherDriver()
  return openSqlCipherConnection(driver, file, stop)
}

export type OldFileOptions = {
  version: number
  days: number
  /** `killed`: the app never closed the file, so the last changes are only in the -wal file. */
  ending?: 'closed' | 'killed'
}

/** Makes the file with the settings openEncryptedDatabase uses, up to `version`, and fills it. */
export const makeOldFile = async (file: string, { version, days, ending = 'closed' }: OldFileOptions): Promise<void> => {
  const connection = await connectTo(file)
  const db = createExpoSqlDatabase(connection)
  await db.execute(buildKeyPragma(inventedKey))
  await db.execute('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
  await runMigrations(db, migrations.slice(0, version))
  await fillWithInventedRows(db, version, days)
  await (ending === 'closed' ? db.close() : connection.kill())
}

export type FileContent = { version: number; schema: Row[]; tables: Record<string, Row[]> }

export const readContent = async (db: SqlDatabase): Promise<FileContent> => {
  const schema = await db.getAll<Row>('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name')
  const tables: Record<string, Row[]> = {}
  for (const { type, name } of schema) {
    if (type === 'table') tables[String(name)] = await db.getAll<Row>(`SELECT * FROM ${name} ORDER BY 1, rowid`)
  }
  const version = await db.getFirst<{ user_version: number }>('PRAGMA user_version')
  return { version: version?.user_version ?? 0, schema, tables }
}

/** Works on a file with its own connection, without our open code (which would upgrade it). */
export const withFile = async <Result>(file: string, task: (db: SqlDatabase) => Promise<Result>): Promise<Result> => {
  const db = createExpoSqlDatabase(await connectTo(file))
  await db.execute(buildKeyPragma(inventedKey))
  const result = await task(db)
  await db.close()
  return result
}

export const readFileContent = (file: string): Promise<FileContent> => withFile(file, readContent)

/** What SQLite says about the tables. Empty when they are sound. */
export const problemsIn = async (db: SqlDatabase): Promise<unknown[]> => [
  ...(await db.getAll<{ integrity_check: string }>('PRAGMA integrity_check')).filter((row) => row.integrity_check !== 'ok'),
  ...(await db.getAll('PRAGMA foreign_key_check')),
]

/**
 * What SQLCipher says about each page of a closed file. Only for a closed one: this check reads the file without its
 * -wal, so after a stop halfway through a page it reports a page whose good copy is still in the -wal.
 */
export const damagedPagesIn = (file: string): Promise<unknown[]> => withFile(file, (db) => db.getAll('PRAGMA cipher_integrity_check'))
