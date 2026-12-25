// Upgrades of a real SQLCipher file, opened with the app's own open code (testing/sqlcipher). See also
// encryptedUpgradeStopped.test.ts: the phone stops in the middle of one.
import { existsSync, mkdirSync, readFileSync, utimesSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fillWithInventedRows, inventedColumns, inventedText } from '../testing/sqlcipher/inventedRows'
import { findLosses } from '../testing/sqlcipher/nothingLost'
import {
  bytesOf,
  connectTo,
  copyFile,
  damagedPagesIn,
  inventedKey,
  keyStoreWith,
  makeFolder,
  makeOldFile,
  problemsIn,
  readContent,
  readFileContent,
  removeLeftFolders,
  withFile,
  type FileContent,
} from '../testing/sqlcipher/phoneFile'
import { migrations } from './consts/migrations'
import { openEncryptedDatabase } from './openEncryptedDatabase'

const native = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }))

vi.mock('expo-sqlite', () => ({ openDatabaseAsync: native.openDatabaseAsync, deleteDatabaseAsync: vi.fn() }))
vi.mock('expo-crypto', () => ({ getRandomBytes: (length: number) => new Uint8Array(length).fill(7) }))
vi.mock('./secureStore', () => ({ expoSecureKeyStore: {} }))

const latest = migrations.length
const oldVersions = migrations.slice(0, -1).map(({ version }) => version)
/** More than a year, so tables and the -wal file are many pages long. */
const days = 400

const folder = makeFolder()
let fresh: FileContent

const open = (file: string, key = inventedKey) => openEncryptedDatabase({ name: file, keyStore: keyStoreWith(key), databaseExists: existsSync })

beforeEach(() => {
  native.openDatabaseAsync.mockImplementation((file: string) => connectTo(file))
})

beforeAll(async () => {
  native.openDatabaseAsync.mockImplementation((file: string) => connectTo(file))
  const { db } = await open(folder.file('fresh.db'))
  fresh = await readContent(db)
  await db.close()
}, 120_000)

afterAll(() => folder.remove())

describe('the invented rows', () => {
  it('fill every column of the newest version (a new migration adds its column to inventedRows.ts)', async () => {
    const { db } = await open(folder.file('columns.db'))
    await fillWithInventedRows(db, latest, days)
    const { tables } = await readContent(db)
    const empty = Object.entries(tables).flatMap(([table, rows]) =>
      Object.keys(rows[0] ?? { 'no rows': null }).filter((column) => rows.every((row) => (row[column] ?? null) === null)).map((column) => `${table}.${column}`),
    )
    expect(empty).toEqual([])
    // A column with a default is never empty, so also: each one is named there.
    const names = inventedColumns(latest)
    const unnamed = Object.entries(tables).flatMap(([table, [row = {}]]) =>
      Object.keys(row).filter((column) => !names[table]?.has(column)).map((column) => `${table}.${column}`),
    )
    expect(unnamed).toEqual([])
    await db.close()
  })

  it('have a deleted row in every table that can hold one', async () => {
    const { db } = await open(folder.file('deleted.db'))
    await fillWithInventedRows(db, latest, days)
    const { tables } = await readContent(db)
    const without = Object.entries(tables).filter(([, rows]) => 'deleted' in (rows[0] ?? {}) && !rows.some((row) => row.deleted === 1))
    expect(without.map(([table]) => table)).toEqual([])
    await db.close()
  })
})

describe('folders a stopped run left', () => {
  it('are removed after an hour, not those of a run that is going on', () => {
    const old = folder.file('encrypted-upgrade-old')
    const current = folder.file('encrypted-upgrade-current')
    for (const path of [old, current]) mkdirSync(path)
    const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000)
    utimesSync(old, twoHoursAgo, twoHoursAgo)
    removeLeftFolders(folder.file(''))
    expect([existsSync(old), existsSync(current)]).toEqual([false, true])
  })
})

describe.each(['closed', 'killed'] as const)('a file whose app was %s', (ending) => {
  it.each(oldVersions)('upgrades from version %i with nothing lost, and opens again', async (version) => {
    const file = folder.file(`${ending}-${version}.db`)
    await makeOldFile(file, { version, days, ending })
    // Read from a copy: reading would empty the -wal file of a killed app.
    const copy = folder.file(`${ending}-${version}-before.db`)
    copyFile(file, copy)
    const before = await readFileContent(copy)
    expect(before.version).toBe(version)

    const first = await open(file)
    expect(first.migration).toMatchObject({ fromVersion: version, toVersion: latest })
    expect(await problemsIn(first.db)).toEqual([])
    const upgraded = await readContent(first.db)
    expect(upgraded.schema).toEqual(fresh.schema)
    expect(findLosses(before, upgraded)).toEqual([])
    await first.db.close()

    const second = await open(file)
    expect(second.migration.applied).toEqual([])
    expect(await readContent(second.db)).toEqual(upgraded)
    expect(await problemsIn(second.db)).toEqual([])
    await second.db.close()
    expect(await damagedPagesIn(file)).toEqual([])
  })
})

describe('the file', () => {
  it('is encrypted, the -wal file too', async () => {
    const file = folder.file('secret.db')
    await makeOldFile(file, { version: latest, days: 20, ending: 'killed' })
    const closed = folder.file('secret-closed.db')
    await makeOldFile(closed, { version: latest, days: 20 })
    for (const path of [`${file}-wal`, closed]) {
      const bytes = readFileSync(path)
      expect(bytes.length).toBeGreaterThan(4096)
      for (const readable of ['SQLite format 3', 'CREATE TABLE', 'vegetables', inventedText.slice(0, 13)]) expect(bytes.includes(readable)).toBe(false)
    }
  })

  it('from a newer app version is refused and left as it is', async () => {
    const file = folder.file('newer.db')
    await makeOldFile(file, { version: latest, days: 20 })
    await withFile(file, (db) => db.execute(`CREATE TABLE from_the_future (id TEXT) STRICT; PRAGMA user_version = ${latest + 1}`))
    const before = await readFileContent(file)

    await expect(open(file)).rejects.toMatchObject({ code: 'databaseNewerThanApp' })
    expect(await readFileContent(file)).toEqual(before)
  })
})

describe('a wrong key', () => {
  it.each(['closed', 'killed'] as const)('is refused, and the right one still opens and upgrades the file (app %s)', async (ending) => {
    const file = folder.file(`key-${ending}.db`)
    await makeOldFile(file, { version: 9, days: 20, ending })
    const copy = folder.file(`key-${ending}-before.db`)
    copyFile(file, copy)
    const before = await readFileContent(copy)
    const bytes = bytesOf(file)

    await expect(open(file, 'a5'.repeat(32))).rejects.toThrow()
    // After a kill, closing moves the -wal file's pages into the file, as they are (encrypted): checked by content below.
    if (ending === 'closed') expect(bytesOf(file)).toEqual(bytes)

    const { db } = await open(file)
    expect(findLosses(before, await readContent(db))).toEqual([])
    await db.close()
  })
})

describe('foreign keys', () => {
  it('are enforced on the connection the app gets', async () => {
    const { db } = await open(folder.file('foreign-keys.db'))
    await db.execute('CREATE TABLE parent (id TEXT PRIMARY KEY); CREATE TABLE child (parent_id TEXT REFERENCES parent (id))')
    await expect(db.run('INSERT INTO child VALUES (?)', ['missing'])).rejects.toThrow('FOREIGN KEY constraint failed')
    await db.close()
  })

  // Several migrations rebuild a table (copy, DROP TABLE, rename). With foreign keys on, DROP TABLE deletes the old rows
  // first, so a table that points at the rebuilt one could lose rows (ON DELETE CASCADE) or stop the upgrade.
  it('are used by no table yet; the first one needs its own upgrade test here', async () => {
    const { db } = await open(folder.file('no-foreign-keys.db'))
    for (const table of Object.keys(fresh.tables)) {
      expect(await db.getAll(`SELECT * FROM pragma_foreign_key_list('${table}')`)).toEqual([])
    }
    await db.close()
  })
})
