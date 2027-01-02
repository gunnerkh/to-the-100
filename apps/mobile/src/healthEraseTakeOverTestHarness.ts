import type { AuthService } from '@tothe100/platform-auth'
import type { RpcCaller } from '@tothe100/platform-sync'
import { checkInAsStored } from './sync/checkInServerRules'

// Test helper only: nothing in the app imports this file. The account of the RF-134, RF-157 and RF-161 tests: its session on this
// phone and its server, with the real one's rules for an erase and for one day on two phones.

export const createSwitchableAuth = (initial: string | null = null): AuthService & { signIn: (userId: string) => void } => {
  let userId = initial
  return {
    sendEmailCode: async () => 'sent',
    verifyEmailCode: async () => 'signedIn',
    signInWithProvider: async () => 'unavailable',
    hasProvider: () => false,
    current: async () => ({ userId }),
    storedUserId: async () => userId,
    currentSession: async () => (userId ? { userId, accessToken: `token-${userId}` } : null),
    onChange: () => () => undefined,
    signOut: async () => undefined,
    signIn: (next) => {
      userId = next
    },
  }
}

type ServerRow = Record<string, unknown> & { id: string }

// One live row for each day (the server's natural key).
const dayTables = ['checkins', 'food_days']

// What the server gives a new row for the fields the phone leaves out: a profile and a check-in, for example, go up with only
// some of their fields (RF-252, RF-312, RF-321, RF-326). The sleep times aren't here: this server knows them only once a phone sends them.
const defaults: Record<string, Record<string, unknown>> = {
  profile: { birth_year: null, sex: null, height_cm: null, wheelchair: null, typical_day: null, region: null, language: null, hide_weight: false },
  checkins: { mood: null, mood_tags: null, rested: null, drinks: null, smoke_free: null, good_groups: null, limit_answer: null, limit_groups: null, extras: null, done_at: null },
  weekly_answers: { social_days: null, call_share: null, strength_days: null, sitting_hours: null, tv_hours: null, cigarettes: null, completed_at: null },
  tobacco: { quit_date: null, products: [], smoking_at_home: null, answered_on: null, stopped_ago: null },
}

const notHealth = ['user_settings', 'consents', 'events', 'profile']

/** `erasedAt`: when the account last ran "Delete my health information"; null: never. */
export const createAccountServer = ({ erasedAt = null as string | null } = {}) => {
  let epoch = erasedAt === null ? 0 : 3
  let lastErase = erasedAt
  const tables = new Map<string, ServerRow[]>()
  // When each row was last written: a pull brings the rows written after its cursor.
  const writtenAt = new Map<string, number>()
  let writes = 0
  const received: ServerRow[] = []
  const calls: string[] = []
  const failing = new Set<string>()
  const erase = (at: string) => {
    for (const table of tables.keys()) if (!notHealth.includes(table)) tables.set(table, [])
    epoch += 1
    lastErase = at
    return epoch
  }
  const write = (table: string, rows: readonly ServerRow[]) => {
    rows.forEach(({ id }) => writtenAt.set(id, (writes += 1)))
    tables.set(table, [...(tables.get(table) ?? []).filter(({ id }) => !rows.some((row) => row.id === id)), ...rows])
  }
  let answers = 0
  let floors: { market: string; required_major: number }[] = []
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: floors, error: null }
    const table = String(args.p_table)
    const isSync = fn === 'sync_push' || fn === 'sync_pull'
    const name = isSync ? `${fn}:${table}` : fn
    calls.push(name)
    if (failing.has(name)) throw new TypeError('Network request failed')
    if (fn === 'health_erase_status') return { data: [{ epoch, erased_at: lastErase }], error: null }
    if (fn === 'erase_my_health_data') return { data: erase('2026-12-12T09:59:00.000Z'), error: null }
    if (!notHealth.includes(table) && Number(args.p_health_epoch ?? 0) < epoch) {
      return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(epoch) }, status: 409 }
    }
    if (fn === 'sync_push') {
      const pushed: ServerRow[] = (args.p_records as { record: ServerRow }[]).map(({ record }) => ({ ...record, updated_at: '2026-12-12T10:00:01.000000+00:00' }))
      received.push(...pushed.map((record) => ({ ...record, table })))
      // A day another phone already has: the server writes the pushed values, the phone's name included, onto that row.
      const accepted: ServerRow[] = []
      const rekeyed: { from_id: string; record: ServerRow }[] = []
      for (const record of pushed) {
        const sameDay = dayTables.includes(table) ? tables.get(table)?.find((row) => row.day === record.day && row.id !== record.id && !row.deleted) : undefined
        // The row keeps the fields that the phone leaves out.
        const kept = defaults[table] ? { ...defaults[table], ...(sameDay ?? tables.get(table)?.find((row) => row.id === record.id)) } : {}
        const stored = { ...kept, ...(table === 'checkins' ? checkInAsStored(kept, record) : record), ...(sameDay ? { id: sameDay.id } : {}) }
        write(table, [stored])
        if (sameDay) rekeyed.push({ from_id: record.id, record: stored })
        else accepted.push(stored)
      }
      return { data: { accepted, rekeyed }, error: null }
    }
    const seen = Number(String(args.p_cursor ?? 'cursor-0').replace('cursor-', ''))
    const records = (tables.get(table) ?? []).filter(({ id }) => (writtenAt.get(id) ?? 0) > seen)
    return { data: { records, next_cursor: records.length > 0 ? `cursor-${writes}` : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  return {
    rpc,
    calls,
    /** The days of every row a push ever brought, also ones deleted since. */
    receivedDays: (table: string) => received.filter((row) => row.table === table).map((row) => String(row.day)).sort(),
    rows: (table: string): readonly ServerRow[] => tables.get(table) ?? [],
    days: (table: string) => (tables.get(table) ?? []).map((row) => String(row.day)).sort(),
    eraseFromAnotherPhone: erase,
    /** The person's health answer on another phone. */
    answerOnAnotherPhone: (granted: boolean, decidedAt: string, version = '0.1-uk') => {
      const id = `77777777-7777-4777-8777-${String((answers += 1)).padStart(12, '0')}`
      write('consents', [
        { id, purpose: 'health_processing', item: null, consent_version: version, language: 'en', granted, decided_at: decidedAt, updated_at: '2026-12-12T10:00:01.000000+00:00', deleted: false, device_id: 'phone-a' },
      ])
    },
    /** The person's country, changed on another phone. */
    moveOnAnotherPhone: (market: string) => {
      const row = tables.get('user_settings')?.[0] ?? { id: '88888888-8888-4888-8888-888888888888' }
      write('user_settings', [{ ...row, consent_market: market, updated_at: '2026-12-12T10:00:01.000000+00:00', deleted: false, device_id: 'phone-a' }])
    },
    requireTextMajor: (market: string, major: number) => {
      floors = [{ market, required_major: major }]
    },
    healthAnswers: () => (tables.get('consents') ?? []).filter((row) => row.purpose === 'health_processing').map((row) => row.granted),
    /** These calls don't reach the server until `reconnect`. */
    cutOff: (...names: string[]) => names.forEach((name) => failing.add(name)),
    reconnect: () => failing.clear(),
  }
}
