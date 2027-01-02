import { describe, expect, it } from 'vitest'
import { migrations } from './consts/migrations'
import { runMigrations } from './runMigrations'
import { StorageError } from './StorageError'
import { openMemoryDatabase } from '../testing/testDatabase'
import type { Migration, SqlDatabase } from './types'

const latestVersion = migrations.length

const allTables = ['checkins', 'consents', 'focus', 'focus_days', 'food_days', 'health_daily', 'health_number_settings', 'health_numbers', 'onboarding_state', 'periodic_answers', 'profile', 'recorded_strength_days', 'review_days', 'score_snapshots', 'setup_answers', 'sync_outbox', 'sync_state', 'tobacco', 'user_settings', 'weekly_answers', 'weekly_review_state']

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
  it('creates every table on a fresh database', async () => {
    const db = await openMemoryDatabase()
    const result = await runMigrations(db, migrations)

    expect(result).toEqual({
      fromVersion: 0,
      toVersion: latestVersion,
      applied: ['create_profile', 'create_consents_and_onboarding_state', 'create_checkins', 'create_sync_outbox_and_state', 'create_food_days', 'create_weekly_review', 'queue_unsynced_rows_and_checkin_done_at', 'create_user_settings', 'clear_tombstone_content', 'tombstone_content_nullable', 'create_tobacco', 'mark_tobacco_copy', 'create_focus_days', 'create_health_numbers', 'profile_sync', 'create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'],
    })
    expect(await schemaVersion(db)).toBe(latestVersion)
    expect(await tableNames(db)).toEqual(allTables)
  })

  it('upgrades a version 1 database and keeps the profile answers', async () => {
    const db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, 1))
    await db.run("INSERT INTO profile (id, birth_year, updated_at) VALUES ('p', 1960, '2026-11-28')")

    const result = await runMigrations(db, migrations)

    expect(result).toMatchObject({ fromVersion: 1, applied: ['create_consents_and_onboarding_state', 'create_checkins', 'create_sync_outbox_and_state', 'create_food_days', 'create_weekly_review', 'queue_unsynced_rows_and_checkin_done_at', 'create_user_settings', 'clear_tombstone_content', 'tombstone_content_nullable', 'create_tobacco', 'mark_tobacco_copy', 'create_focus_days', 'create_health_numbers', 'profile_sync', 'create_score_snapshots', 'health_numbers_saved_at_live', 'consents_language', 'food_days_other_phone', 'create_setup_answers_and_review_days', 'checkins_sleep_times_sync', 'outbox_original_stamp', 'consents_order', 'create_health_daily', 'health_numbers_date_set_on', 'setup_answers_alcohol_questions', 'health_numbers_from_health', 'weight_date_was_wrong', 'create_recorded_strength_days', 'checkins_drinks_from_log', 'delete_removed_setup_answers', 'outbox_changes_after_restore'] })
    expect(await db.getFirst('SELECT birth_year FROM profile')).toEqual({ birth_year: 1960 })
  })

  it('is a no-op when already up to date', async () => {
    const db = await openMemoryDatabase()
    await runMigrations(db, migrations)
    const second = await runMigrations(db, migrations)

    expect(second).toEqual({ fromVersion: latestVersion, toVersion: latestVersion, applied: [] })
  })

  it('applies only the pending migrations, in order', async () => {
    const db = await openMemoryDatabase()
    await runMigrations(db, migrations)
    const next: Migration[] = [
      ...migrations,
      { version: latestVersion + 1, name: 'add_a', statements: ['CREATE TABLE a (id TEXT PRIMARY KEY)'] },
      { version: latestVersion + 2, name: 'add_b', statements: ['CREATE TABLE b (id TEXT PRIMARY KEY)'] },
    ]

    const result = await runMigrations(db, next)

    expect(result).toEqual({ fromVersion: latestVersion, toVersion: latestVersion + 2, applied: ['add_a', 'add_b'] })
    expect(await tableNames(db)).toEqual(['a', 'b', ...allTables])
  })

  it('rolls back a failing migration and keeps the last good version', async () => {
    const db = await openMemoryDatabase()
    const broken: Migration[] = [
      ...migrations,
      { version: latestVersion + 1, name: 'broken', statements: ['CREATE TABLE half (id TEXT)', 'NOT VALID SQL'] },
    ]

    await expectStorageError(runMigrations(db, broken), 'migrationFailed')
    expect(await schemaVersion(db)).toBe(latestVersion)
    expect(await tableNames(db)).toEqual(allTables)
  })

  it('refuses to open a database written by a newer app version', async () => {
    const db = await openMemoryDatabase()
    await db.execute('PRAGMA user_version = 50')

    await expectStorageError(runMigrations(db, migrations), 'databaseNewerThanApp')
  })

  it('rejects gaps, duplicates and empty migrations', async () => {
    const db = await openMemoryDatabase()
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
    const db = await openMemoryDatabase()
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
    const db = await openMemoryDatabase()
    await runMigrations(db, migrations)

    await expect(
      db.run("INSERT INTO profile (id, sex, updated_at) VALUES ('p', 'other', '2026-11-28')"),
    ).rejects.toThrow()
    await expect(
      db.run("INSERT INTO profile (id, hide_weight, updated_at) VALUES ('p', 2, '2026-11-28')"),
    ).rejects.toThrow()
  })
})
