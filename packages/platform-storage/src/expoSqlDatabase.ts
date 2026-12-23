import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite'
import type { SqlDatabase, SqlParams } from './types'

const toBindParams = (params: SqlParams = []): SQLiteBindValue[] => [...params]

// The subset of expo-sqlite's connection the adapter uses, so tests can drive it with another SQLite.
export type SqlConnection = Pick<SQLiteDatabase, 'execAsync' | 'runAsync' | 'getAllAsync' | 'getFirstAsync' | 'closeAsync'>

type Statements = Omit<SqlDatabase, 'transaction' | 'close'>

const statementsOn = (connection: SqlConnection): Statements => ({
  execute: (sql) => connection.execAsync(sql),
  run: async (sql, params) => {
    await connection.runAsync(sql, toBindParams(params))
  },
  getAll: (sql, params) => connection.getAllAsync(sql, toBindParams(params)),
  getFirst: (sql, params) => connection.getFirstAsync(sql, toBindParams(params)),
})

const ignore = (): void => undefined

// Adapts one expo-sqlite connection to the SqlDatabase interface.
//
// Transactions run on this same connection. expo-sqlite's withExclusiveTransactionAsync opens a second connection,
// and with SQLCipher that connection has no key, so every statement in it fails with "file is not a database"
// (bug A1: the first migration failed on every fresh install). It would also miss `PRAGMA foreign_keys = ON`.
//
// To keep a transaction exclusive on a shared connection, every call goes through one queue: a statement waits
// while a transaction is open, and the transaction's own statements use the `transaction` object passed to the task.
// Inside a task, use that object, never the outer database: the outer one waits for the task and would never run.
export const createExpoSqlDatabase = (connection: SqlConnection): SqlDatabase => {
  const statements = statementsOn(connection)
  let queue: Promise<void> = Promise.resolve()
  let isClosed = false

  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task)
    queue = result.then(ignore, ignore)
    return result
  }

  // A nested transaction joins the open one: it commits or rolls back with it.
  const transactionScope: SqlDatabase = {
    ...statements,
    transaction: (task) => task(transactionScope),
    close: () => Promise.reject(new Error('Cannot close the database inside a transaction')),
  }

  const runTransaction = async (task: (db: SqlDatabase) => Promise<void>): Promise<void> => {
    await connection.execAsync('BEGIN IMMEDIATE')
    try {
      await task(transactionScope)
      await connection.execAsync('COMMIT')
    } catch (error) {
      // SQLite may already have rolled back (for example after a failed COMMIT); keep the original error.
      await connection.execAsync('ROLLBACK').catch(ignore)
      throw error
    }
  }

  // expo-sqlite throws on a second close. Only a close that worked counts, so one that failed really runs again (RF-139).
  const close = async (): Promise<void> => {
    if (isClosed) return
    await connection.closeAsync()
    isClosed = true
  }

  return {
    execute: (sql) => inTurn(() => statements.execute(sql)),
    run: (sql, params) => inTurn(() => statements.run(sql, params)),
    getAll: (sql, params) => inTurn(() => statements.getAll(sql, params)),
    getFirst: (sql, params) => inTurn(() => statements.getFirst(sql, params)),
    transaction: (task) => inTurn(() => runTransaction(task)),
    close: () => inTurn(close),
  }
}
