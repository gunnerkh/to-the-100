import { createSyncedTable, queueRow, type SyncedTable, type SyncedTableSpec } from './syncedTable'
import type { SqlDatabase, WriteOptions } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

/**
 * The consent market setting (architecture 13.4, C3; Dr. Fatima, 1 Dec 2026). One live row, the same columns as the
 * server's `public.user_settings`: the market and the sync columns, nothing else, because this table syncs without the
 * health-data consent. Set by the user (onboarding screen 3, later Me → Privacy and data), never derived from
 * location. Kept by "Delete my health information".
 */

/** Must equal the server's `public.consent_markets()` and platform-sync's `consentMarkets` (a test reads the migration). */
export const consentMarketSettings = ['eu', 'uk', 'us', 'jp', 'az', 'ww'] as const

export type ConsentMarketSetting = (typeof consentMarketSettings)[number]

export const isConsentMarketSetting = (value: unknown): value is ConsentMarketSetting =>
  typeof value === 'string' && (consentMarketSettings as readonly string[]).includes(value)

/** The wire record (backend `user_settings`, camelCase; platform-sync maps `consentMarket` to `consent_market`). */
export type UserSettingsSyncRecord = {
  id: string
  updatedAt: string
  deleted: boolean
  deviceId: string | null
  consentMarket: ConsentMarketSetting
}

type UserSettingsRow = {
  id: string
  consent_market: ConsentMarketSetting
  updated_at: string
  deleted: 0 | 1
  device_id: string | null
}

export const userSettingsSyncTable = 'user_settings'

const selectColumns = 'id, consent_market, updated_at, deleted, device_id'

export const toUserSettingsSyncRecord = (row: UserSettingsRow): UserSettingsSyncRecord => ({
  id: row.id,
  updatedAt: row.updated_at,
  deleted: row.deleted === 1,
  deviceId: row.device_id,
  consentMarket: row.consent_market,
})

const spec: SyncedTableSpec<UserSettingsRow, UserSettingsSyncRecord> = {
  table: userSettingsSyncTable,
  selectColumns,
  toSyncRecord: toUserSettingsSyncRecord,
  columns: ['consent_market'],
  values: (record) => [record.consentMarket],
  naturalKey: 'singleRow',
}

export type UserSettingsRepository = SyncedTable<UserSettingsSyncRecord> & {
  /** The stored market, or null when the user has not chosen one yet. */
  getConsentMarket: () => Promise<ConsentMarketSetting | null>
  /**
   * Stores the market (the live row is updated, or one is made) and queues it for sync in the same transaction. The
   * same market again changes nothing and queues nothing.
   */
  setConsentMarket: (market: ConsentMarketSetting, options: WriteOptions) => Promise<void>
}

const liveRow = (db: SqlDatabase) =>
  db.getFirst<Pick<UserSettingsRow, 'id' | 'consent_market'>>('SELECT id, consent_market FROM user_settings WHERE deleted = 0')

/** `setConsentMarket` inside a caller's transaction (the health decision saves its market with it). */
export const setConsentMarketIn = async (
  transaction: SqlDatabase,
  market: ConsentMarketSetting,
  { updatedAt, newId, deviceId }: WriteOptions,
  onRecordChanged?: RepositoryHooks['onRecordChanged'],
): Promise<void> => {
  const existing = await liveRow(transaction)
  if (existing?.consent_market === market) return
  const device = deviceId === undefined ? { sql: '', values: [] } : { sql: ', device_id = ?', values: [deviceId] }
  const id = existing?.id ?? newId()
  if (existing) {
    await transaction.run(`UPDATE user_settings SET consent_market = ?, updated_at = ?${device.sql} WHERE id = ?`, [
      market,
      updatedAt,
      ...device.values,
      id,
    ])
  } else {
    await transaction.run('INSERT INTO user_settings (id, consent_market, updated_at, device_id) VALUES (?, ?, ?, ?)', [
      id,
      market,
      updatedAt,
      deviceId ?? null,
    ])
  }
  await queueRow(transaction, spec, id, existing ? 'update' : 'insert', onRecordChanged)
}

export const createUserSettingsRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): UserSettingsRepository => ({
  ...createSyncedTable(db, spec),

  getConsentMarket: async () => {
    const market = (await liveRow(db))?.consent_market
    return isConsentMarketSetting(market) ? market : null
  },

  setConsentMarket: async (market, options) => {
    if (!isConsentMarketSetting(market)) throw new RangeError(`Unknown consent market: ${String(market)}`)
    await db.transaction(async (transaction) => {
      await setConsentMarketIn(transaction, market, options, onRecordChanged)
    })
  },
})
