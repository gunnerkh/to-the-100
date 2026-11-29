// Test helper only: lives outside src so it never ships with the package source.
import initSqlJs from 'sql.js'
import type { Database } from 'sql.js'
import type { SqlDatabase, SqlParams } from '../src/types'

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

let sqlJs: Awaited<ReturnType<typeof initSqlJs>> | undefined

export const openMemoryDatabase = async (): Promise<SqlDatabase> => {
  sqlJs ??= await initSqlJs()
  return createSqlJsDatabase(new sqlJs.Database())
}
