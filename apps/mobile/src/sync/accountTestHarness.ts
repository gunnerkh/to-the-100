// Test helper only: two phones of one account with the app's real sync and phone tables, against a simulated server. A test
// that imports this file mocks 'expo-secure-store'. Against the real server: twoDevices.integration.test.ts.
import type { AuthService } from '@tothe100/platform-auth'
import { hasUnsentSleepTimes, type CheckInAnswers } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { openAgreedDatabase } from '../healthConsentTestHarness'
import { createAppSync, type AppSyncDependencies } from './appSync'
import { checkInAsStored } from './checkInServerRules'

let ids = 0
export const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
export const now = () => new Date('2026-12-26T10:00:00.000Z')
export const saved = () => ({ updatedAt: now().toISOString(), newId })

export const day = '2026-12-26'

export const auth: AuthService = {
  sendEmailCode: async () => 'sent',
  verifyEmailCode: async () => 'signedIn',
  signInWithProvider: async () => 'unavailable',
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
}

type Row = Record<string, unknown> & { id: string }
const notHealth = ['user_settings', 'consents', 'events', 'profile', 'review_days']

/** One live row per day, per week, or (tobacco) per account. */
const naturalKeys: Record<string, string | null> = { checkins: 'day', weekly_answers: 'week_start', tobacco: null }

/** The real server's rules that matter here: only the given columns change, one row per day or week, consent and erase refuse. */
export const createAccount = () => {
  const tables: Record<string, Row[]> = {}
  const pushed: Row[] = []
  let clock = 0
  let epoch = 0
  const stamp = () => `2026-12-26T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00`
  const account = {
    agreed: true,
    /** Runs once the server has the change, before the phone hears of it. */
    duringPush: null as { table: string; run: () => Promise<void> } | null,
    beforePull: null as (() => Promise<void>) | null,
    hasSleepColumns: true,
    tables,
    pushed,
    erase: () => {
      for (const table of Object.keys(tables)) if (!notHealth.includes(table)) tables[table] = []
      epoch += 1
    },
    save: (table: string, record: Row) => {
      const rows = tables[table] ?? []
      const key = naturalKeys[table]
      const sameKey = key === undefined ? undefined : rows.find((row) => (key === null || row[key] === record[key]) && !row.deleted)
      const before = rows.find(({ id }) => id === record.id) ?? sameKey
      const columns = table === 'checkins' && account.hasSleepColumns ? { sleep_start: null, sleep_end: null, sleep_cleared: null } : {}
      const { sleep_only_if_empty: isImport, ...sent } = record
      // The trigger of 20270108200000 (RF-227).
      const hadTimes = Boolean(before?.sleep_end || before?.sleep_cleared)
      const kept = isImport && hadTimes ? { sleep_start: before?.sleep_start, sleep_end: before?.sleep_end } : {}
      // sync_push ignores columns the table doesn't have.
      if (!account.hasSleepColumns) for (const column of ['sleep_start', 'sleep_end']) delete (sent as Row)[column]
      const stored: Row = { ...columns, ...before, ...(table === 'checkins' ? checkInAsStored(before, sent) : sent), ...kept, id: before?.id ?? record.id, updated_at: stamp() }
      if (account.hasSleepColumns && table === 'checkins') stored.sleep_cleared = hadTimes && !stored.sleep_end ? true : null
      tables[table] = [...rows.filter(({ id }) => id !== stored.id), stored]
      return stored
    },
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch, erased_at: epoch > 0 ? now().toISOString() : null }], error: null }
    const table = String(args.p_table)
    if (!notHealth.includes(table)) {
      if (!account.agreed) return { data: null, error: { code: 'PT403', message: 'consent_required', details: '' } }
      if (args.p_health_epoch !== epoch) return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) } }
    }
    if (fn === 'sync_push') {
      const accepted: Row[] = []
      const rekeyed: { from_id: string; record: Row }[] = []
      for (const { record } of args.p_records as unknown as { record: Row }[]) {
        if (naturalKeys[table] !== undefined) pushed.push(record)
        const stored = account.save(table, record)
        if (stored.id === record.id) accepted.push(stored)
        else rekeyed.push({ from_id: record.id, record: stored })
      }
      const during = account.duringPush
      if (during?.table === table) {
        account.duringPush = null
        await during.run()
      }
      return { data: { accepted, rekeyed }, error: null }
    }
    if (table === 'checkins') await account.beforePull?.()
    const cursor = String(args.p_cursor ?? '')
    const records = (tables[table] ?? []).filter((row) => String(row.updated_at) > cursor)
    const next = records.map((row) => String(row.updated_at)).sort().at(-1) ?? (cursor || null)
    return { data: { records, next_cursor: next, has_more: false }, error: null }
  }
  return {
    ...account,
    rpc,
    onServer: () => tables.checkins?.[0],
    setAgreed: (agreed: boolean) => (account.agreed = agreed),
    setDuringPush: (run: () => Promise<void>, table = 'checkins') => (account.duringPush = { table, run }),
    setBeforePull: (run: () => Promise<void>) => (account.beforePull = run),
    /** What the rollback file does: a new time on each check-in that has sleep times, then the columns go. */
    rollBack: () => {
      account.hasSleepColumns = false
      for (const row of tables.checkins ?? []) {
        if (row.sleep_end !== null) row.updated_at = stamp()
        delete row.sleep_start
        delete row.sleep_end
        delete row.sleep_cleared
      }
    },
  }
}

export type Account = ReturnType<typeof createAccount>

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

export const openPhone = async (account: Account, { db, ...overrides }: Partial<AppSyncDependencies> = {}) => {
  const database = db ?? (await openAgreedDatabase())
  const sync = await createAppSync({
    db: database,
    backend: { auth, rpc: account.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  return {
    db: database,
    sync,
    save: (answers: Partial<CheckInAnswers>) => sync.checkIns.saveAnswers(day, answers, { ...saved(), deviceId: sync.deviceId }),
    times: async () => {
      const record = await sync.checkIns.loadDay(day)
      return record && { sleepStart: record.sleepStart, sleepEnd: record.sleepEnd }
    },
    /** The sign-out line about sleep times. */
    hasLine: () => hasUnsentSleepTimes(database),
  }
}

export type Phone = Awaited<ReturnType<typeof openPhone>>
