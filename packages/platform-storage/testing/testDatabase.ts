// Test helper only: lives outside src so it never ships with the package source.
import initSqlJs from 'sql.js'
import type { Database, SqlValue } from 'sql.js'
import { createExpoSqlDatabase, type SqlConnection } from '../src/expoSqlDatabase'
import type { SqlDatabase } from '../src/types'

let sqlJs: Awaited<ReturnType<typeof initSqlJs>> | undefined

const newDatabase = async (): Promise<Database> => {
  sqlJs ??= await initSqlJs()
  return new sqlJs.Database()
}

const keyPragmaPattern = /^\s*PRAGMA key\s*=/i

// SQLCipher's answer to any statement on a connection that has no key yet.
const notADatabase = (): Error => new Error('file is not a database')

// What expo-sqlite's native connection offers, backed by in-memory SQLite (WASM). Not encrypted.
export type MemoryConnection = SqlConnection & {
  // Like expo-sqlite: runs the task on a NEW connection to the same file (see expoSqlDatabase.ts).
  withExclusiveTransactionAsync: (task: (transaction: MemoryConnection) => Promise<void>) => Promise<void>
}

export type MemoryConnectionOptions = {
  // Behave like SQLCipher: every statement fails until `PRAGMA key` has run on this connection (bug A1).
  requireKey?: boolean
}

const connectionOn = (database: Database, requireKey: boolean): MemoryConnection => {
  let hasKey = false
  let isClosed = false

  const guard = (sql: string): boolean => {
    if (keyPragmaPattern.test(sql)) {
      hasKey = true
      return true
    }
    if (requireKey && !hasKey) throw notADatabase()
    return false
  }

  const select = <Row>(sql: string, params: readonly unknown[]): Row[] => {
    if (guard(sql)) return []
    if (requireKey && /^\s*PRAGMA cipher_version\s*$/i.test(sql)) return [{ cipher_version: '4.17.0 community' } as Row]
    const statement = database.prepare(sql, params as SqlValue[])
    const rows: Row[] = []
    while (statement.step()) rows.push(statement.getAsObject() as Row)
    statement.free()
    return rows
  }

  const connection = {
    execAsync: async (sql: string) => {
      if (!guard(sql)) database.exec(sql)
    },
    runAsync: async (sql: string, params: readonly unknown[]) => {
      if (!guard(sql)) database.run(sql, params as SqlValue[])
      return { lastInsertRowId: 0, changes: database.getRowsModified() }
    },
    getAllAsync: async <Row>(sql: string, params: readonly unknown[]) => select<Row>(sql, params),
    getFirstAsync: async <Row>(sql: string, params: readonly unknown[]) => select<Row>(sql, params)[0] ?? null,
    // Like expo-sqlite, which throws on a second close; sql.js would not (RF-139).
    closeAsync: async () => {
      if (isClosed) throw new Error("Calling the 'closeAsync' function has failed")
      database.close()
      isClosed = true
    },
    withExclusiveTransactionAsync: async (task: (transaction: MemoryConnection) => Promise<void>) => {
      const second = connectionOn(database, requireKey)
      await second.execAsync('BEGIN')
      try {
        await task(second)
        await second.execAsync('COMMIT')
      } catch (error) {
        await second.execAsync('ROLLBACK').catch(() => undefined)
        throw error
      }
    },
  }
  // sql.js returns plain objects; the expo types describe the same shapes with overloads.
  return connection as unknown as MemoryConnection
}

export const openMemoryConnection = async (options: MemoryConnectionOptions = {}): Promise<MemoryConnection> =>
  connectionOn(await newDatabase(), options.requireKey ?? false)

// The SqlDatabase the phone uses (createExpoSqlDatabase), on an in-memory connection.
export const openMemoryDatabase = async (): Promise<SqlDatabase> => createExpoSqlDatabase(await openMemoryConnection())
