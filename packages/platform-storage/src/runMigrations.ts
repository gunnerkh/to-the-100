import { StorageError } from './StorageError'
import type { Migration, MigrationResult, SqlDatabase } from './types'

const assertValidMigrations = (migrations: readonly Migration[]): void => {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new StorageError(
        'invalidMigrations',
        `Migration "${migration.name}" has version ${migration.version}, expected ${index + 1}`,
      )
    }
    if (migration.statements.length === 0) {
      throw new StorageError('invalidMigrations', `Migration "${migration.name}" has no statements`)
    }
  })
}

const readSchemaVersion = async (db: SqlDatabase): Promise<number> => {
  const row = await db.getFirst<{ user_version: number }>('PRAGMA user_version')
  return row?.user_version ?? 0
}

const applyMigration = async (db: SqlDatabase, migration: Migration): Promise<void> => {
  try {
    await db.transaction(async (transaction) => {
      for (const statement of migration.statements) {
        await transaction.execute(statement)
      }
      // user_version lives in the database header and is rolled back with the transaction.
      await transaction.execute(`PRAGMA user_version = ${migration.version}`)
    })
  } catch (error) {
    throw new StorageError('migrationFailed', `Migration ${migration.version} "${migration.name}" failed`, {
      cause: error,
    })
  }
}

// Brings the schema up to the latest migration. Each migration runs in its own transaction,
// so a failure leaves the database at the last version that fully succeeded.
export const runMigrations = async (db: SqlDatabase, migrations: readonly Migration[]): Promise<MigrationResult> => {
  assertValidMigrations(migrations)
  const fromVersion = await readSchemaVersion(db)
  const latestVersion = migrations.length

  if (fromVersion > latestVersion) {
    throw new StorageError(
      'databaseNewerThanApp',
      `Database schema ${fromVersion} is newer than this app supports (${latestVersion})`,
    )
  }

  const pending = migrations.slice(fromVersion)
  for (const migration of pending) {
    await applyMigration(db, migration)
  }

  return { fromVersion, toVersion: latestVersion, applied: pending.map((migration) => migration.name) }
}
