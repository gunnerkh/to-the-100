/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import type { SqlParams } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { createAppSync } from './appSync'
import { saveAfter } from './saveAfterTestHelper'
import { openTestDatabase } from './testDatabase'

// MOB-003: an answer saved while a sync pass handles what the server sent is never lost, with the app's real sync and phone
// tables. Mostly the clean-up at the end of a full download (architecture 5.3.2, decision 4), which deletes what the server
// no longer has. Check-ins during a push answer or a stored page: sleepTimesSync.test.ts.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-26T10:00:00.000Z')
const saved = () => ({ updatedAt: now().toISOString(), newId })

const auth: AuthService = {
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

const createAccount = () => {
  const tables = new Map<string, Map<string, Row>>()
  let clock = 0
  let expiredTable: string | null = null
  let beforePull: { table: string; run: () => void } | null = null
  const rowsOf = (table: string) => {
    const rows = tables.get(table) ?? new Map<string, Row>()
    tables.set(table, rows)
    return rows
  }
  const save = (table: string, record: Row): Row => {
    const stored = { ...rowsOf(table).get(record.id), ...record, updated_at: `2026-12-26T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00` }
    rowsOf(table).set(record.id, stored)
    return stored
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    const table = String(args.p_table)
    if (fn === 'sync_push') {
      const records = (args.p_records as unknown as { record: Row }[]).map(({ record }) => record)
      return { data: { accepted: records.map((record) => save(table, record)) }, error: null }
    }
    if (table === expiredTable && args.p_cursor) {
      expiredTable = null
      return { data: { records: [], next_cursor: null, has_more: false, cursor_expired: true }, error: null }
    }
    if (table === beforePull?.table) {
      const { run } = beforePull
      beforePull = null
      run()
    }
    const cursor = String(args.p_cursor ?? '')
    const records = [...rowsOf(table).values()].filter((row) => String(row.updated_at) > cursor)
    return { data: { records, next_cursor: records.at(-1)?.updated_at ?? (cursor || null), has_more: false }, error: null }
  }
  return {
    rpc,
    save,
    live: (table: string) => [...rowsOf(table).values()].filter((row) => row.deleted !== true),
    /** Deleted on another phone, and the marker is gone after 30 days. The next pull of the table is a full download. */
    purge: (table: string) => {
      rowsOf(table).clear()
      expiredTable = table
    },
    expireCursor: (table: string) => {
      expiredTable = table
    },
    onNextPull: (table: string, run: () => void) => {
      beforePull = { table, run }
    },
  }
}

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

const openPhone = async (account: ReturnType<typeof createAccount>) => {
  const db = await openTestDatabase()
  const sync = await createAppSync({
    db,
    backend: { auth, rpc: account.rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
  })
  opened.push(sync)
  return { db, sync }
}

type Phone = Awaited<ReturnType<typeof openPhone>>

type Case = {
  table: string
  before: string
  key: string
  /** One of two answers for the day or week `on`. */
  answer: (phone: Phone, on: string, which: 'first' | 'second') => Promise<unknown>
  /** What the phone shows for it. */
  shown: (phone: Phone, on: string) => Promise<unknown>
  /** The second answer, as shown and as stored in the account. */
  second: { shown: object; stored: object }
  /** The second answer added to the first. */
  both: { shown: object; stored: object }
}

const today = '2026-12-26'
const headStart = { headStartMs: 50 }

const cases: Case[] = [
  {
    table: 'checkins',
    before: '2026-12-25',
    key: 'day',
    answer: ({ sync }, on, which) => sync.checkIns.saveAnswers(on, which === 'first' ? { mood: 4 } : { drinks: 2 }, saved()),
    shown: ({ sync }, on) => sync.checkIns.loadDay(on),
    second: { shown: { drinks: 2 }, stored: { drinks: 2 } },
    both: { shown: { mood: 4, drinks: 2 }, stored: { mood: 4, drinks: 2 } },
  },
  {
    table: 'food_days',
    before: '2026-12-25',
    key: 'day',
    answer: ({ sync }, on, which) =>
      sync.foodDays.addLog(on, { goodGroups: [which === 'first' ? 'fruit' : 'legumes'], limitGroups: [], alcoholGrams: 0, source: 'photo' }, saved()),
    shown: ({ sync }, on) => sync.foodDays.loadDay(on),
    second: { shown: { goodGroups: ['legumes'] }, stored: { good_groups: ['legumes'] } },
    both: { shown: { goodGroups: ['fruit', 'legumes'] }, stored: { good_groups: ['fruit', 'legumes'] } },
  },
  {
    // One of the tables on `createSyncedTable`.
    table: 'weekly_answers',
    before: '2026-12-19',
    key: 'week_start',
    answer: ({ sync }, on, which) => sync.weeklyAnswers.saveAnswers(on, which === 'first' ? { socialDays: 3 } : { tvHours: 2 }, saved()),
    shown: ({ sync }, on) => sync.weeklyAnswers.loadWeek(on),
    second: { shown: { tvHours: 2 }, stored: { tv_hours: 2 } },
    both: { shown: { socialDays: 3, tvHours: 2 }, stored: { social_days: 3, tv_hours: 2 } },
  },
]

const readsWaiting = (table: string) => (sql: string, params: SqlParams) =>
  sql.startsWith('SELECT record_id FROM sync_outbox') && !sql.includes('operation') && params[0] === table
const readsWaitingInserts = (table: string) => (sql: string, params: SqlParams) =>
  sql.startsWith('SELECT record_id FROM sync_outbox') && sql.includes('operation') && params[0] === table
const readsLocalIds = (table: string) => (sql: string) => sql === `SELECT id FROM ${table}`

describe.each(cases)('an answer in $table', ({ table, before, key, answer, shown, second, both }) => {
  const stored = (account: ReturnType<typeof createAccount>, on: string) => account.live(table).filter((row) => row[key] === on)

  it('the first one of its day, saved while the clean-up looks for deleted rows, is kept and sent', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await answer(phone, before, 'first')
    await phone.sync.syncNow()
    account.expireCursor(table)
    const tapped = saveAfter(phone, readsWaitingInserts(table), async () => void (await answer(phone, today, 'second')), headStart)
    await phone.sync.syncNow()
    await tapped()
    expect(await shown(phone, today)).toMatchObject(second.shown)
    await phone.sync.syncNow()
    expect(stored(account, today)).toMatchObject([second.stored])
    expect(await shown(phone, today)).toMatchObject(second.shown)
    expect(await shown(phone, before)).not.toBeNull()
  })

  it('for a day that the clean-up is just deleting, is kept and sent as a new one', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await answer(phone, today, 'first')
    await phone.sync.syncNow()
    account.purge(table)
    const tapped = saveAfter(phone, readsLocalIds(table), async () => void (await answer(phone, today, 'second')), headStart)
    await phone.sync.syncNow()
    await tapped()
    expect(await shown(phone, today)).toMatchObject(second.shown)
    await phone.sync.syncNow()
    expect(stored(account, today)).toMatchObject([second.stored])
    expect(await shown(phone, today)).toMatchObject(second.shown)
  })

  it('saved while a download is stored is kept, on top of what came', async () => {
    const account = createAccount()
    const phone = await openPhone(account)
    await answer(phone, today, 'first')
    await phone.sync.syncNow()
    account.save(table, { id: stored(account, today)[0]!.id, device_id: 'other-phone' })
    let tapped: () => Promise<void> = async () => undefined
    account.onNextPull(table, () => {
      tapped = saveAfter(phone, readsWaiting(table), async () => void (await answer(phone, today, 'second')), headStart)
    })
    await phone.sync.syncNow()
    await tapped()
    expect(await shown(phone, today)).toMatchObject(both.shown)
    await phone.sync.syncNow()
    expect(stored(account, today)).toMatchObject([both.stored])
    expect(await shown(phone, today)).toMatchObject(both.shown)
  })
})
