import initSqlJs from 'sql.js'
import type { Database } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { StorageError } from './StorageError'
import type { Migration, SqlDatabase, SqlParams } from './types'

// In-memory SQLite (WASM) behind the same SqlDatabase interface the phone uses. Not encrypted.
const createSqlJsDatabase = (database: Database): SqlDatabase => {
  const getAll = async <Row,>(sql: string, params: SqlParams = []): Promise<Row[]> => {
    const statement = database.prepare(sql, [...params])
    const rows: Row[] = []
    while (statement.step()) rows.push(statement.getAsObject() as Row)
    statement.free()
    return rows
  }
  const db: SqlDatabase = {
    execute: async (sql) => {
      database.exec(sql)
    },
    run: async (sql, params = []) => {
      database.run(sql, [...params])
    },
    getAll,
    getFirst: async <Row,>(sql: string, params?: SqlParams) => (await getAll<Row>(sql, params))[0] ?? null,
    transaction: async (task) => {
      database.exec('BEGIN EXCLUSIVE')
      try {
        await task(db)
        database.exec('COMMIT')
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
    close: async () => {
      database.close()
    },
  }
  return db
}

let SQL: Awaited<ReturnType<typeof initSqlJs>>

beforeAll(async () => {
  SQL = await initSqlJs()
})

const openMemoryDatabase = (): SqlDatabase => createSqlJsDatabase(new SQL.Database())

const schemaVersion = async (db: SqlDatabase): Promise<number> =>
  (await db.getFirst<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0

const tableNames = async (db: SqlDatabase): Promise<string[]> =>
  (await db.getAll<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map(
    (row) => row.name,
  )

const expectStorageError = async (promise: Promise<unknown>, code: StorageError['code']): Promise<void> => {
  await expect(promise).rejects.toBeInstanceOf(StorageError)
  await expect(promise).rejects.toMatchObject({ code })
}

describe('runMigrations', () => {
  it('creates the profile table on a fresh database', async () => {
    const db = openMemoryDatabase()
    const result = await runMigrations(db, migrations)

    expect(result).toEqual({ fromVersion: 0, toVersion: 1, applied: ['create_profile'] })
    expect(await schemaVersion(db)).toBe(1)
    expect(await tableNames(db)).toEqual(['profile'])
  })

  it('is a no-op when already up to date', async () => {
    const db = openMemoryDatabase()
    await runMigrations(db, migrations)
    const second = await runMigrations(db, migrations)

    expect(second).toEqual({ fromVersion: 1, toVersion: 1, applied: [] })
  })

  it('applies only the pending migrations, in order', async () => {
    const db = openMemoryDatabase()
    await runMigrations(db, migrations)
    const next: Migration[] = [
      ...migrations,
      { version: 2, name: 'add_a', statements: ['CREATE TABLE a (id TEXT PRIMARY KEY)'] },
      { version: 3, name: 'add_b', statements: ['CREATE TABLE b (id TEXT PRIMARY KEY)'] },
    ]

    const result = await runMigrations(db, next)

    expect(result).toEqual({ fromVersion: 1, toVersion: 3, applied: ['add_a', 'add_b'] })
    expect(await tableNames(db)).toEqual(['a', 'b', 'profile'])
  })

  it('rolls back a failing migration and keeps the last good version', async () => {
    const db = openMemoryDatabase()
    const broken: Migration[] = [
      ...migrations,
      { version: 2, name: 'broken', statements: ['CREATE TABLE half (id TEXT)', 'NOT VALID SQL'] },
    ]

    await expectStorageError(runMigrations(db, broken), 'migrationFailed')
    expect(await schemaVersion(db)).toBe(1)
    expect(await tableNames(db)).toEqual(['profile'])
  })

  it('refuses to open a database written by a newer app version', async () => {
    const db = openMemoryDatabase()
    await db.execute('PRAGMA user_version = 5')

    await expectStorageError(runMigrations(db, migrations), 'databaseNewerThanApp')
  })

  it('rejects gaps, duplicates and empty migrations', async () => {
    const db = openMemoryDatabase()
    const gap: Migration[] = [{ version: 2, name: 'gap', statements: ['SELECT 1'] }]
    const duplicate: Migration[] = [...migrations, { version: 1, name: 'again', statements: ['SELECT 1'] }]
    const empty: Migration[] = [{ version: 1, name: 'empty', statements: [] }]

    await expectStorageError(runMigrations(db, gap), 'invalidMigrations')
    await expectStorageError(runMigrations(db, duplicate), 'invalidMigrations')
    await expectStorageError(runMigrations(db, empty), 'invalidMigrations')
    expect(await schemaVersion(db)).toBe(0)
  })
})

describe('profile table', () => {
  it('stores a profile with defaults for hide_weight and deleted', async () => {
    const db = openMemoryDatabase()
    await runMigrations(db, migrations)
    await db.run('INSERT INTO profile (id, birth_year, sex, updated_at) VALUES (?, ?, ?, ?)', [
      'profile-1',
      1972,
      'female',
      '2026-11-28T10:00:00Z',
    ])

    const row = await db.getFirst<Record<string, unknown>>('SELECT * FROM profile WHERE id = ?', ['profile-1'])

    expect(row).toMatchObject({ birth_year: 1972, sex: 'female', hide_weight: 0, deleted: 0, height_cm: null })
  })

  it('rejects values outside the allowed set', async () => {
    const db = openMemoryDatabase()
    await runMigrations(db, migrations)

    await expect(
      db.run("INSERT INTO profile (id, sex, updated_at) VALUES ('p', 'other', '2026-11-28')"),
    ).rejects.toThrow()
    await expect(
      db.run("INSERT INTO profile (id, hide_weight, updated_at) VALUES ('p', 2, '2026-11-28')"),
    ).rejects.toThrow()
  })
})
