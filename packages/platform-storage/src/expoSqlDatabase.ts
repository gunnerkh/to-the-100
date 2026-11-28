import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite'
import type { SqlDatabase, SqlParams } from './types'

const toBindParams = (params: SqlParams = []): SQLiteBindValue[] => [...params]

// Adapts an expo-sqlite connection to the SqlDatabase interface.
export const createExpoSqlDatabase = (connection: SQLiteDatabase): SqlDatabase => ({
  execute: (sql) => connection.execAsync(sql),
  run: async (sql, params) => {
    await connection.runAsync(sql, toBindParams(params))
  },
  getAll: (sql, params) => connection.getAllAsync(sql, toBindParams(params)),
  getFirst: (sql, params) => connection.getFirstAsync(sql, toBindParams(params)),
  transaction: (task) =>
    connection.withExclusiveTransactionAsync((transaction) => task(createExpoSqlDatabase(transaction))),
  close: () => connection.closeAsync(),
})
