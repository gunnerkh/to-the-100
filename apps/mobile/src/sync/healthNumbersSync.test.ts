/**
 * @jest-environment node
 */
import { checkInDayFor } from '@tothe100/core-scoring'
import type { AuthService } from '@tothe100/platform-auth'
import { createSyncOutboxRepository, type HealthNumberInput, type SqlDatabase } from '@tothe100/platform-storage'
import { countUnsyncedChanges, type RpcCaller } from '@tothe100/platform-sync'
import { createAppSync, localOnlyRecordTables, type AppSyncDependencies } from './appSync'
import { openTestDatabase } from './testDatabase'

// RF-20 (architecture 5.3.7): health number readings and the settings row reach the server and come back on another
// phone, through the real app sync and the encrypted database's SQL. Before the fix they never left the phone.

jest.mock('expo-secure-store', () => ({}))

let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`
const now = () => new Date('2026-12-05T09:00:00.000Z')
const serverTime = '2026-12-05T09:00:01.000000+00:00'

const fakeAuth = (): AuthService => ({
  sendEmailCode: jest.fn(async () => 'sent' as const),
  verifyEmailCode: jest.fn(async () => 'signedIn' as const),
  signInWithProvider: jest.fn(async () => 'unavailable' as const),
  hasProvider: () => false,
  current: async () => ({ userId: 'user-1' }),
  storedUserId: async () => 'user-1',
  currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
  onChange: () => () => undefined,
  signOut: async () => undefined,
})

type PushArgs = { p_table: string; p_records: { op: string; record: { id: string } & Record<string, unknown> }[] }

// Accepts every push; answers the first pull of a table in `pages` with its rows, every other pull with an empty page.
const fakeServer = (pages: Partial<Record<string, Record<string, unknown>[]>> = {}) => {
  const pushes: PushArgs[] = []
  const pulled: string[] = []
  const waiting = { ...pages }
  const rpc: RpcCaller = jest.fn(async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const push = args as unknown as PushArgs
      pushes.push(push)
      return { data: { accepted: push.p_records.map(({ record }) => ({ ...record, updated_at: serverTime })) }, error: null }
    }
    const table = String(args.p_table)
    pulled.push(table)
    const records = waiting[table] ?? []
    delete waiting[table]
    return { data: { records, next_cursor: records.length > 0 ? `c${pulled.length}` : (args.p_cursor ?? null), has_more: false }, error: null }
  })
  return { rpc, pushes, pulled }
}

const bloodPressure: HealthNumberInput = {
  numberType: 'blood_pressure',
  value: 128,
  valueSecondary: 82,
  unit: 'mmHg',
  measuredOn: '2026-12-01',
  inTargetRange: 'yes',
  source: 'manual',
}

let db: SqlDatabase

beforeEach(async () => {
  ids = 0
  db = await openTestDatabase()
})

const opened: { stop: () => void }[] = []
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
})

const open = async (overrides: Partial<AppSyncDependencies> = {}) => {
  const sync = await createAppSync({
    db,
    backend: { auth: fakeAuth(), rpc: fakeServer().rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now,
    ...overrides,
  })
  opened.push(sync)
  return sync
}

const options = (deviceId: string) => ({ updatedAt: now().toISOString(), newId, deviceId })

describe('health numbers sync (RF-20)', () => {
  it('pushes a reading and the settings in the wire format, and pulls both tables', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc } })
    await sync.healthNumbers.insertReading(bloodPressure, options(sync.deviceId))
    await sync.healthNumberSettings.saveSettings({ bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' }, options(sync.deviceId))

    expect(await sync.syncNow()).toMatchObject({ status: 'complete', pushed: 2 })
    expect(server.pushes.find((push) => push.p_table === 'health_numbers')?.p_records).toEqual([
      {
        op: 'insert',
        record: {
          id: expect.any(String),
          updated_at: '2026-12-05T09:00:00.000Z',
          deleted: false,
          device_id: sync.deviceId,
          number_type: 'blood_pressure',
          value: 128,
          value_secondary: 82,
          unit: 'mmHg',
          measured_on: '2026-12-01',
          in_target_range: 'yes',
          source: 'manual',
          saved_at: '2026-12-05T09:00:00.000Z',
          measured_at: null,
          date_set_on: checkInDayFor(now()),
        },
      },
    ])
    expect(server.pushes.find((push) => push.p_table === 'health_number_settings')?.p_records).toEqual([
      {
        op: 'insert',
        record: {
          id: expect.any(String),
          updated_at: '2026-12-05T09:00:00.000Z',
          deleted: false,
          device_id: sync.deviceId,
          blood_sugar_left_out: true,
          blood_sugar_left_out_on: '2026-12-05',
          glucose_unit: null,
          hba1c_unit: null,
          cholesterol_unit: null,
        },
      },
    ])
    expect(server.pulled).toEqual(expect.arrayContaining(['health_numbers', 'health_number_settings']))
    expect(await sync.outbox.size()).toBe(0)
    expect(await countUnsyncedChanges({ unsyncedCounts: async () => ({ waiting: 0, parked: 0 }) }, { db, tables: localOnlyRecordTables })).toEqual({
      pending: 0,
      stuck: 0,
    })
  })

  it('a reading saved offline is counted by the sign-out warning as pending, not lost silently', async () => {
    const sync = await open({ backend: null })
    await sync.healthNumbers.insertReading(bloodPressure, options(sync.deviceId))
    expect(await countUnsyncedChanges(createSyncOutboxRepository(db), { db, tables: localOnlyRecordTables })).toEqual({ pending: 1, stuck: 0 })
  })

  it('round-trips: what phone A pushed is stored on phone B, and its listeners are told', async () => {
    const first = fakeServer()
    const phoneA = await open({ backend: { auth: fakeAuth(), rpc: first.rpc } })
    await phoneA.healthNumbers.insertReading({ ...bloodPressure, numberType: 'fasting_glucose', value: 97, valueSecondary: null, unit: 'mg/dL', source: 'lab_photo' }, options(phoneA.deviceId))
    await phoneA.healthNumberSettings.saveSettings({ glucoseUnit: 'mg/dL' }, options(phoneA.deviceId))
    await phoneA.syncNow()
    const pushedOf = (table: string) => ({ ...first.pushes.find((push) => push.p_table === table)?.p_records[0]?.record, updated_at: serverTime })

    db = await openTestDatabase()
    const second = fakeServer({ health_numbers: [pushedOf('health_numbers')], health_number_settings: [pushedOf('health_number_settings')] })
    const phoneB = await open({ backend: { auth: fakeAuth(), rpc: second.rpc } })
    const listener = jest.fn()
    phoneB.onTableChanged('health_numbers', listener)
    await phoneB.syncNow()

    expect(listener).toHaveBeenCalled()
    expect(await phoneB.healthNumbers.listReadings()).toEqual([
      {
        id: pushedOf('health_numbers').id,
        numberType: 'fasting_glucose',
        value: 97,
        valueSecondary: null,
        unit: 'mg/dL',
        measuredOn: '2026-12-01',
        inTargetRange: 'yes',
        source: 'lab_photo',
        savedAt: '2026-12-05T09:00:00.000Z',
        dateSetOn: checkInDayFor(now()),
        updatedAt: serverTime,
      },
    ])
    expect(await phoneB.healthNumberSettings.getSettings()).toMatchObject({ glucoseUnit: 'mg/dL', bloodSugarLeftOut: false })
    expect(await phoneB.outbox.size()).toBe(0)
  })

  it('syncs nothing without the health-data consent: the reading waits in the outbox', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await sync.healthNumbers.insertReading(bloodPressure, options(sync.deviceId))
    expect(await sync.syncNow()).toBe('notAllowed')
    // The floors only, which carry nothing of the person.
    expect(jest.mocked(server.rpc).mock.calls.map(([fn]) => fn)).toEqual(['health_consent_floors'])
    expect(await sync.outbox.size()).toBe(1)
  })
})
