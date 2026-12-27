// Test helper only: nothing in the app imports this file. The same idea as platform-storage's
// testing/testDatabase.ts, which other packages cannot import (package entry points only).
import { migrations, runMigrations, type Migration, type SqlDatabase, type SqlParams } from '@tothe100/platform-storage'
import initSqlJs from 'sql.js'
import type { Database } from 'sql.js'

const wrap = (database: Database): SqlDatabase => {
  const getAll = async <Row,>(sql: string, params: SqlParams = []): Promise<Row[]> => {
    const statement = database.prepare(sql, [...params])
    const rows: Row[] = []
    while (statement.step()) rows.push(statement.getAsObject() as Row)
    statement.free()
    return rows
  }
  // sql.js runs one statement at a time, so a queue stands in for SQLite's locking: a transaction
  // waits for the one before it, like expo-sqlite's exclusive transactions.
  let queue: Promise<unknown> = Promise.resolve()
  const db: SqlDatabase = {
    execute: async (sql) => {
      database.exec(sql)
    },
    run: async (sql, params = []) => {
      database.run(sql, [...params])
    },
    getAll,
    getFirst: async <Row,>(sql: string, params?: SqlParams) => (await getAll<Row>(sql, params))[0] ?? null,
    transaction: (task) => {
      const next = queue.then(async () => {
        database.exec('BEGIN EXCLUSIVE')
        // A nested transaction joins the open one, as in expoSqlDatabase.
        const scope: SqlDatabase = { ...db, transaction: (nested) => nested(scope) }
        try {
          await task(scope)
          database.exec('COMMIT')
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        }
      })
      queue = next.catch(() => undefined)
      return next
    },
    close: async () => {
      database.close()
    },
  }
  return db
}

let sqlJs: Awaited<ReturnType<typeof initSqlJs>> | undefined

/** An in-memory phone database (not encrypted) with every migration applied, or only the first ones given. */
export const openTestDatabase = async (applied: readonly Migration[] = migrations): Promise<SqlDatabase> => {
  sqlJs ??= await initSqlJs()
  const db = wrap(new sqlJs.Database())
  await runMigrations(db, applied)
  return db
}
