import { beforeEach, describe, expect, it } from 'vitest'
import { openMemoryDatabase } from '../testing/testDatabase'
import { migrations } from './consts/migrations'
import { eraseHealthData } from './healthErase'
import { runMigrations } from './runMigrations'
import type { SqlDatabase } from './types'
import { consentMarketSettings, createUserSettingsRepository, type UserSettingsSyncRecord } from './userSettingsRepository'

let db: SqlDatabase
let ids: number

const at = '2026-12-01T09:00:00.000Z'
const later = '2026-12-02T09:00:00.000Z'
const newId = () => `00000000-0000-4000-8000-00000000000${(ids += 1)}`

const outbox = () =>
  db.getAll<{ table_name: string; record_id: string; operation: string; record: string }>(
    'SELECT table_name, record_id, operation, record FROM sync_outbox ORDER BY sequence',
  )

const record = (overrides: Partial<UserSettingsSyncRecord>): UserSettingsSyncRecord => ({
  id: 'server-1',
  updatedAt: at,
  deleted: false,
  deviceId: 'other-phone',
  consentMarket: 'jp',
  ...overrides,
})

beforeEach(async () => {
  ids = 0
  db = await openMemoryDatabase()
  await runMigrations(db, migrations)
})

describe('user_settings table', () => {
  it('has exactly the server columns (Dr. Fatima: market and sync columns only)', async () => {
    const columns = await db.getAll<{ name: string }>("SELECT name FROM pragma_table_info('user_settings') ORDER BY cid")
    expect(columns.map(({ name }) => name)).toEqual(['id', 'consent_market', 'updated_at', 'deleted', 'device_id'])
  })

  it("lists the same markets as the server's consent_markets()", async () => {
    // node:fs without @types/node in this package (tests run in Node).
    const { readFileSync } = (await import('node:fs' as string)) as { readFileSync: (path: URL, encoding: 'utf8') => string }
    const migration = readFileSync(
      new URL('../../../apps/backend/supabase/migrations/20261208100000_health_consent_versions.sql', import.meta.url),
      'utf8',
    )
    const serverList = /select array\[([^\]]+)\]::text\[\]/.exec(migration)?.[1]
    expect(serverList?.split(',').map((item) => item.trim().replace(/'/g, ''))).toEqual([...consentMarketSettings])
  })

  it('refuses an unknown market and a second live row', async () => {
    await expect(db.run(`INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('a', 'xx', ?)`, [at])).rejects.toThrow()
    await db.run(`INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('a', 'eu', ?)`, [at])
    await expect(db.run(`INSERT INTO user_settings (id, consent_market, updated_at) VALUES ('b', 'jp', ?)`, [at])).rejects.toThrow()
    await db.run(`INSERT INTO user_settings (id, consent_market, updated_at, deleted) VALUES ('c', 'jp', ?, 1)`, [at])
  })
})

describe('createUserSettingsRepository', () => {
  it('stores the market and queues an insert, then an update on change', async () => {
    const repository = createUserSettingsRepository(db)
    expect(await repository.getConsentMarket()).toBeNull()
    await repository.setConsentMarket('eu', { updatedAt: at, newId, deviceId: 'd1' })
    expect(await repository.getConsentMarket()).toBe('eu')
    const [first] = await outbox()
    expect(first).toMatchObject({ table_name: 'user_settings', operation: 'insert' })
    expect(JSON.parse(first?.record ?? '{}')).toEqual({ id: first?.record_id, updatedAt: at, deleted: false, deviceId: 'd1', consentMarket: 'eu' })

    await repository.setConsentMarket('jp', { updatedAt: later, newId })
    expect(await repository.getConsentMarket()).toBe('jp')
    const entries = await outbox()
    expect(entries).toHaveLength(1)
    // A waiting insert stays an insert, with the newest values.
    expect(entries[0]).toMatchObject({ operation: 'insert' })
    expect(JSON.parse(entries[0]?.record ?? '{}')).toMatchObject({ consentMarket: 'jp', updatedAt: later, deviceId: 'd1' })
  })

  it('queues nothing when the same market is set again', async () => {
    const repository = createUserSettingsRepository(db)
    await repository.setConsentMarket('eu', { updatedAt: at, newId })
    await db.run('DELETE FROM sync_outbox')
    await repository.setConsentMarket('eu', { updatedAt: later, newId })
    expect(await outbox()).toEqual([])
  })

  it('refuses a market outside the list', async () => {
    const repository = createUserSettingsRepository(db)
    await expect(repository.setConsentMarket('xx' as never, { updatedAt: at, newId })).rejects.toThrow(RangeError)
  })

  it("calls the change hook in the write's transaction", async () => {
    const changes: string[] = []
    const repository = createUserSettingsRepository(db, {
      onRecordChanged: async (_transaction, change) => {
        changes.push(`${change.table}:${change.operation}`)
      },
    })
    await repository.setConsentMarket('az', { updatedAt: at, newId })
    expect(changes).toEqual(['user_settings:insert'])
  })

  it("a pulled row replaces this phone's synced row (one live row) and is read back", async () => {
    const repository = createUserSettingsRepository(db)
    await repository.setConsentMarket('eu', { updatedAt: at, newId })
    await db.run('DELETE FROM sync_outbox')
    await repository.putSyncRecords([record({})])
    expect(await repository.getConsentMarket()).toBe('jp')
    const local = await repository.getSyncRecords(await repository.listIds())
    expect([...local.values()].filter((row) => !row.deleted).map((row) => row.id)).toEqual(['server-1'])
  })

  it('keeps an unpushed local choice when a pulled row arrives for another id (the push is rekeyed)', async () => {
    const repository = createUserSettingsRepository(db)
    await repository.setConsentMarket('uk', { updatedAt: at, newId })
    await repository.putSyncRecords([record({})])
    expect(await repository.getConsentMarket()).toBe('uk')
    expect(await repository.getSyncRecords(['server-1'])).toEqual(new Map())
  })

  it('removeRecords and markDeleted work by id', async () => {
    const repository = createUserSettingsRepository(db)
    await repository.putSyncRecords([record({})])
    await repository.markDeleted(['server-1'])
    expect(await repository.getConsentMarket()).toBeNull()
    await repository.removeRecords(['server-1'])
    expect(await repository.listIds()).toEqual([])
  })

  it('is kept by "Delete my health information", with its outbox entry (K2)', async () => {
    const repository = createUserSettingsRepository(db)
    await repository.setConsentMarket('eu', { updatedAt: at, newId })
    await eraseHealthData(db, { at: later, serverErasePending: false })
    expect(await repository.getConsentMarket()).toBe('eu')
    expect((await outbox()).map((entry) => entry.table_name)).toEqual(['user_settings'])
  })
})

describe('migration 8 backfill', () => {
  const upgrade = async (consents: readonly { version: string; recordedAt: string; purpose?: string }[]) => {
    db = await openMemoryDatabase()
    await runMigrations(db, migrations.slice(0, 7))
    for (const [index, consent] of consents.entries()) {
      await db.run(
        `INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at, device_id) VALUES (?, ?, ?, 1, ?, ?, 'd1')`,
        [`k${index}`, consent.purpose ?? 'healthProcessing', consent.version, consent.recordedAt, consent.recordedAt],
      )
    }
    await db.run("INSERT INTO sync_state (key, value) VALUES ('outbox.sequence', '41') ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    await runMigrations(db, migrations)
  }

  it("takes the market of the latest health decision's version, once, and queues it after the last sequence", async () => {
    await upgrade([
      { version: '2026-11-29-default', recordedAt: at },
      { version: '0.1-eu', recordedAt: later },
      { version: '0.1-jp', recordedAt: later, purpose: 'aiLogging' },
    ])
    const rows = await db.getAll<{ id: string; consent_market: string; device_id: string }>('SELECT id, consent_market, device_id FROM user_settings')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ consent_market: 'eu', device_id: 'd1' })
    expect(rows[0]?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    const entry = await db.getFirst<{ operation: string; record: string; sequence: number }>(
      "SELECT operation, record, sequence FROM sync_outbox WHERE table_name = 'user_settings'",
    )
    expect(entry).toMatchObject({ operation: 'insert', sequence: 42 })
    expect(JSON.parse(entry?.record ?? '{}')).toMatchObject({ id: rows[0]?.id, deleted: false, consentMarket: 'eu', deviceId: 'd1' })
    expect(await db.getFirst("SELECT value FROM sync_state WHERE key = 'outbox.sequence'")).toEqual({ value: '42' })
  })

  it('maps the old dated "default" versions to ww', async () => {
    await upgrade([{ version: '2026-11-29-default', recordedAt: at }])
    expect(await db.getFirst('SELECT consent_market FROM user_settings')).toEqual({ consent_market: 'ww' })
  })

  it('adds nothing without a health decision or with a version it cannot read', async () => {
    await upgrade([{ version: 'v1', recordedAt: at }])
    expect(await db.getAll('SELECT * FROM user_settings')).toEqual([])
    expect(await db.getAll("SELECT * FROM sync_outbox WHERE table_name = 'user_settings'")).toEqual([])
  })
})
