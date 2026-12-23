import type { AuthService } from '@tothe100/platform-auth'
import type { RpcCaller } from '@tothe100/platform-sync'

// Test helper only: nothing in the app imports this file. The account of the RF-134 tests: its session on this phone and
// its server, with the real one's rules for an erase.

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

const notHealth = ['user_settings', 'consents', 'events', 'profile']

/** `erasedAt`: when the account last ran "Delete my health information"; null: never. */
export const createAccountServer = ({ erasedAt = null as string | null } = {}) => {
  let epoch = erasedAt === null ? 0 : 3
  let lastErase = erasedAt
  const tables = new Map<string, ServerRow[]>()
  const received: ServerRow[] = []
  const calls: string[] = []
  const failing = new Set<string>()
  const erase = (at: string) => {
    for (const table of tables.keys()) if (!notHealth.includes(table)) tables.set(table, [])
    epoch += 1
    lastErase = at
    return epoch
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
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
    const rows = tables.get(table) ?? []
    if (fn === 'sync_push') {
      const accepted = (args.p_records as { record: ServerRow }[]).map(({ record }) => ({ ...record, updated_at: '2026-12-12T10:00:01.000000+00:00' }))
      received.push(...accepted.map((record) => ({ ...record, table })))
      tables.set(table, [...rows.filter(({ id }) => !accepted.some((record) => record.id === id)), ...accepted])
      return { data: { accepted }, error: null }
    }
    const records = args.p_cursor === null ? rows : []
    return { data: { records, next_cursor: records.length > 0 ? 'cursor-1' : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  return {
    rpc,
    calls,
    /** The days of every row a push ever brought, also ones deleted since. */
    receivedDays: (table: string) => received.filter((row) => row.table === table).map((row) => String(row.day)).sort(),
    days: (table: string) => (tables.get(table) ?? []).map((row) => String(row.day)).sort(),
    eraseFromAnotherPhone: erase,
    /** These calls don't reach the server until `reconnect`. */
    cutOff: (...names: string[]) => names.forEach((name) => failing.add(name)),
    reconnect: () => failing.clear(),
  }
}
