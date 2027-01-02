/**
 * @jest-environment node
 */
// "Export my data" (the `export-data` edge function) against the local Supabase stack, with two accounts: every synced
// table comes back, with the caller's rows only, and a caller without a session gets nothing. Run with
// `pnpm --filter @tothe100/mobile test:export-integration` (needs `supabase start` in apps/backend). Skipped in the normal
// test run. Test values only.
//
// A new synced table fails here until `rowsFor` has a row for it. A renamed column fails too: the function answers 503, or
// the value is missing from the file (sync_push leaves out a column it does not know).
import {
  createAuthService,
  createBackendClient,
  createChunkedSessionStorage,
  createEdgeFunctionCaller,
  sessionAccessToken,
  withRequestTimeout,
} from '@tothe100/platform-auth'
import { syncTables, type SyncTable } from '@tothe100/platform-sync'
import { randomUUID } from 'node:crypto'
import { admin, closeAdmin, createTestUser, describeIfStack, emailCode, memoryKeyStore, realFetch, step } from './sync/simulatedPhonesTestHarness'

// platform-auth's index also exports the Keychain store; this test keeps sessions in memory instead.
jest.mock('expo-secure-store', () => ({}))

const url = process.env.SYNC_TEST_SUPABASE_URL ?? ''
const publishableKey = process.env.SYNC_TEST_PUBLISHABLE_KEY ?? ''

// The first call also starts the function, so it gets longer than a database request.
const functionTimeoutMs = 60_000
const functionFetch = withRequestTimeout(realFetch, { timeoutMs: functionTimeoutMs })

type Row = Record<string, unknown> & { id: string }
// `people_time` is on the server; no phone syncs it yet (step 3c).
type SeededTable = Exclude<SyncTable, 'user_settings'> | 'people_time'

const day = '2026-11-27'
const deletedDay = '2026-11-26'
const weekStart = '2026-11-23'

// One row or more per synced table, in the order they are sent: the consents first, because the server asks for them.
// `user_settings` is written by createTestUser. `n` makes the two accounts' values differ.
const rowsFor = (n: 1 | 2): Record<SeededTable, Row[]> => {
  const row = (values: Record<string, unknown>): Row => ({ id: randomUUID(), device_id: `export-test-${n}`, ...values })
  const decision = { granted: true, decided_at: '2026-11-20T09:00:00+00:00' }
  return {
    consents: [
      row({ ...decision, purpose: 'health_processing', consent_version: '1.0-ww', language: 'en' }),
      row({ ...decision, purpose: 'product_improvement', consent_version: '1.0-en', language: 'en' }),
    ],
    profile: [row({ birth_year: 1960 + n, sex: 'female', height_cm: 160 + n, wheelchair: false, language: 'en' })],
    food_days: [row({ day, good_groups: ['vegetables'], limit_groups: ['sugaryDrinks'], source: 'tap' })],
    checkins: [
      row({ day, mood: 2 + n, drinks: n, smoke_free: true, rested: 4, sleep_start: '2026-11-26T22:00:00+00:00', sleep_end: '2026-11-27T06:00:00+00:00' }),
    ],
    activities: [row({ day, activity_type: 'walk', met: 3.5, minutes: 30 + n, source: 'tap' })],
    people_time: [row({ day, kind: 'family' })],
    extras: [row({ day, extra_type: 'sauna' })],
    health_number_settings: [row({ blood_sugar_left_out: true, blood_sugar_left_out_on: day, glucose_unit: 'mmol/L' })],
    health_numbers: [
      row({ number_type: 'blood_pressure', value: 120 + n, value_secondary: 80 + n, unit: 'mmHg', measured_on: day, in_target_range: 'yes', source: 'manual' }),
    ],
    weekly_answers: [row({ week_start: weekStart, social_days: 2 + n, strength_days: 2, sitting_hours: 6.5 })],
    periodic_answers: [row({ answer_type: 'who5', answered_on: day, value: 10 + n })],
    tobacco: [row({ status: 'former', answered_on: '2026-11-20', stopped_ago: '1to5' })],
    focus: [row({ week_start: weekStart, pillar: 'activity', action: 'walk_after_lunch' })],
    focus_days: [row({ week_start: weekStart, day, action: 'walk_after_lunch', source: 'tap', marked_on: day })],
    score_snapshots: [row({ day, score: 60 + n, measured_count: 7, config_version: 'v1', pillar_fractions: { activity: 0.5 } })],
    health_daily: [row({ day, steps: 6000 + n, weight_kg: 70.5 })],
    setup_answers: [row({ question: 'main_focus', answer: 'sleep' })],
    review_days: [row({ from_day: day, day: 'mon' })],
    events: [row({ name: 'sync_change_parked', occurred_at: '2026-11-27T10:00:00+00:00', app_version: 'test' })],
  }
}

const createAccount = async (n: 1 | 2) => {
  const email = `export-${n}-${randomUUID()}@example.test`
  const userId = await createTestUser(email)
  return { name: `account ${n}`, email, userId, rows: rowsFor(n), deletedCheckInId: randomUUID() }
}
type Account = Awaited<ReturnType<typeof createAccount>>

const signIn = async ({ name, email }: Account) => {
  const client = createBackendClient({
    url,
    publishableKey,
    storage: createChunkedSessionStorage(memoryKeyStore()),
    autoRefreshToken: false,
    fetch: realFetch,
    requestTimeout: { timeoutMs: 10_000 },
  })
  const code = await emailCode(name, email)
  expect(await step(`${name}: sign in`, createAuthService(client.auth).verifyEmailCode(email, code))).toBe('signedIn')
  return { client, call: createEdgeFunctionCaller({ url, publishableKey, accessToken: sessionAccessToken(client.auth), fetch: functionFetch }) }
}
type Session = Awaited<ReturnType<typeof signIn>>

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isRecordList = (value: unknown): value is Record<string, unknown>[] => Array.isArray(value) && value.every(isRecord)

// The way the app writes: sync_push as the signed-in person.
const push = async ({ client }: Session, table: string, rows: Row[]) => {
  const { data, error } = await step(`push ${table}`, client.rpc('sync_push', { p_table: table, p_records: rows.map((record) => ({ op: 'insert', record })) }))
  expect({ table, error: error?.code ?? null }).toEqual({ table, error: null })
  const answer: unknown = data
  if (!isRecord(answer) || !isRecordList(answer.accepted) || !isRecordList(answer.rejected)) throw new Error(`sync_push of ${table} gave an answer of another shape`)
  expect({ table, accepted: answer.accepted.length, rejected: answer.rejected.map(({ reason }) => reason) }).toEqual({ table, accepted: rows.length, rejected: [] })
}

const fillAccount = async (session: Session, { rows, deletedCheckInId }: Account) => {
  for (const [table, tableRows] of Object.entries(rows)) await push(session, table, tableRows)
  await push(session, 'checkins', [{ id: deletedCheckInId, day: deletedDay, deleted: true }])
}

// The rest of the file is compared as it is; the tables are read one by one.
type ExportFile = Record<string, unknown> & { tables: Record<string, Record<string, unknown>[]> }
const isExportFile = (value: unknown): value is ExportFile => isRecord(value) && isRecord(value.tables) && Object.values(value.tables).every(isRecordList)

const exportOf = async ({ call }: Session): Promise<ExportFile> => {
  const reply = await step('export', call('export-data', {}), functionTimeoutMs + 5_000)
  expect({ ...reply, body: null }).toEqual({ status: 'answered', httpStatus: 200, body: null })
  if (reply.status !== 'answered' || !isExportFile(reply.body)) throw new Error('The export has another shape')
  return reply.body
}

describeIfStack('Export my data, two accounts on the local stack', () => {
  const accounts: Account[] = []
  const sessions: Session[] = []

  beforeAll(async () => {
    // Accounts are created and deleted here: never on a server that is not this computer.
    expect(['127.0.0.1', 'localhost']).toContain(new URL(url).hostname)
    for (const n of [1, 2] as const) {
      const account = await createAccount(n)
      accounts.push(account)
      const session = await signIn(account)
      sessions.push(session)
      await fillAccount(session, account)
    }
  })

  afterAll(async () => {
    for (const { userId } of accounts) await step('delete the test user', admin().auth.admin.deleteUser(userId))
    await closeAdmin()
  })

  const pair = (own: number) => {
    const [account, other, session] = [accounts[own], accounts[1 - own], sessions[own]]
    if (!account || !other || !session) throw new Error('The two accounts were not set up')
    return { account, other, session }
  }

  it.each([
    ['the first', 0],
    ['the second', 1],
  ])('%s account gets every synced table, with its own values', async (_name, own) => {
    const { account, session } = pair(own)
    const file = await exportOf(session)

    expect(file).toMatchObject({
      format: 'tothe100-server-export',
      userId: account.userId,
      account: { email: account.email },
      healthErase: { erasedAt: null },
    })
    for (const table of [...syncTables, 'people_time'] as const) {
      const exported = file.tables[table] ?? []
      const expected = table === 'user_settings' ? [{ consent_market: 'ww' }] : account.rows[table]
      const byId = (a: Record<string, unknown>, b: Record<string, unknown>) => String(a.id).localeCompare(String(b.id))
      // The table's name is in the comparison, so a failure says which table it is. The deleted check-in is not expected.
      expect({ table, rows: [...exported].sort(byId) }).toEqual({
        table,
        rows: [...expected].sort(byId).map((row) => expect.objectContaining({ ...row, user_id: account.userId, deleted: false, updated_at: expect.any(String) })),
      })
    }
  })

  it.each([
    ['the first', 0],
    ['the second', 1],
  ])('%s account gets nothing of the other one', async (_name, own) => {
    const { account, other, session } = pair(own)
    const file = await exportOf(session)

    // Every table in the file. Those that do not sync are empty here, so only the synced ones are really tested.
    for (const [table, rows] of Object.entries(file.tables)) {
      expect({ table, owners: rows.map((row) => row.user_id) }).toEqual({ table, owners: rows.map(() => account.userId) })
    }
    const text = JSON.stringify(file)
    const otherRowIds = Object.values(other.rows).flatMap((rows) => rows.map((row) => row.id))
    const found = [other.userId, other.email, ...otherRowIds].filter((value) => text.includes(value))
    expect(found).toEqual([])
  })

  it('a caller cannot ask for another account', async () => {
    const { other, session } = pair(0)
    const reply = await step('export of another account', session.call('export-data', { userId: other.userId }), functionTimeoutMs + 5_000)
    expect(reply).toMatchObject({ status: 'answered', httpStatus: 400 })
    expect(JSON.stringify(reply)).not.toContain(other.userId)
  })

  it.each([
    ['no key and no session', () => ({})],
    ['only the public key', () => ({ apikey: publishableKey })],
    ['a session token that is not real', () => ({ apikey: publishableKey, authorization: 'Bearer not-a-session' })],
  ])('not signed in, %s: 401 and no data', async (_name, headers) => {
    const { account } = pair(0)
    const response = await step(
      'export without a session',
      functionFetch(`${url}/functions/v1/export-data`, { method: 'POST', headers: { ...headers(), 'content-type': 'application/json' }, body: '{}' }),
      functionTimeoutMs + 5_000,
    )
    const text = await response.text()
    expect(response.status).toBe(401)
    expect(text).not.toContain('"tables"')
    expect(text).not.toContain(account.userId)
  })
})
