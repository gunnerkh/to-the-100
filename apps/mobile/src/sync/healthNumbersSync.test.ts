/**
 * @jest-environment node
 */
import { checkInDayFor } from '@tothe100/core-scoring'
import type { AuthService } from '@tothe100/platform-auth'
import { createSyncOutboxRepository, type HealthNumberInput, type SqlDatabase } from '@tothe100/platform-storage'
import { countUnsyncedChanges, type RpcCaller } from '@tothe100/platform-sync'
import { openAgreedDatabase } from '../healthConsentTestHarness'
import { createAppSync, localOnlyRecordTables, type AppSyncDependencies } from './appSync'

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

// What the server fills in for a new settings row that doesn't name them.
const settingsDefaults = { blood_sugar_left_out: false, blood_sugar_left_out_on: null, glucose_unit: null, hba1c_unit: null, cholesterol_unit: null }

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
  db = await openAgreedDatabase()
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

    db = await openAgreedDatabase()
    const second = fakeServer({ health_numbers: [pushedOf('health_numbers')], health_number_settings: [{ ...settingsDefaults, ...pushedOf('health_number_settings') }] })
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

  it('syncs no readings without the health-data consent: the reading waits in the outbox', async () => {
    const server = fakeServer()
    const sync = await open({ backend: { auth: fakeAuth(), rpc: server.rpc }, hasHealthConsent: async () => false })
    await sync.healthNumbers.insertReading(bloodPressure, options(sync.deviceId))
    await sync.syncNow()
    expect(server.pushes).toEqual([])
    const asked = jest.mocked(server.rpc).mock.calls.map(([, args]) => String(args.p_table))
    expect(asked.filter((table) => table.startsWith('health_number'))).toEqual([])
    expect(await sync.outbox.size()).toBe(1)
  })
})

type SettingsRow = { id: string; updated_at: string; deleted: boolean } & Record<string, unknown>

// The server's one settings row, as sync_push and sync_pull keep it: a record changes only the columns it names, a new row
// takes the defaults for the rest, and a second phone's first row lands on the live one.
const settingsServer = () => {
  let row: SettingsRow | undefined
  let clock = 0
  const stamp = () => `2026-12-05T10:00:${String((clock += 1)).padStart(2, '0')}.000000+00:00`
  const pushed: PushArgs['p_records'] = []
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    if (fn === 'sync_push') {
      const { p_table: table, p_records: changes } = args as unknown as PushArgs
      if (table !== 'health_number_settings') return { data: { accepted: changes.map(({ record }) => ({ ...record, updated_at: serverTime })) }, error: null }
      const result = { accepted: [] as SettingsRow[], rekeyed: [] as { from_id: string; record: SettingsRow }[], dropped: [] as string[] }
      for (const { op, record } of changes) {
        pushed.push({ op, record })
        if (!row && op === 'update') {
          result.dropped.push(record.id)
          continue
        }
        const stored: SettingsRow = { ...settingsDefaults, deleted: false, ...row, ...record, id: row?.id ?? record.id, updated_at: stamp() }
        row = stored
        if (stored.id === record.id) result.accepted.push(stored)
        else result.rekeyed.push({ from_id: record.id, record: stored })
      }
      const { duringPush } = server
      server.duringPush = undefined
      await duringPush?.()
      return { data: result, error: null }
    }
    const isNew = args.p_table === 'health_number_settings' && row !== undefined && row.updated_at > String(args.p_cursor ?? '')
    return { data: { records: isNew ? [row] : [], next_cursor: isNew ? row?.updated_at : (args.p_cursor ?? null), has_more: false }, error: null }
  }
  // `duringPush` runs once, when the server has stored a push and the phone doesn't have the answer yet.
  const server = { rpc, pushed, row: () => row, duringPush: undefined as (() => Promise<unknown>) | undefined }
  return server
}

describe('two phones change different health number settings (RF-251)', () => {
  const leaveOut = { bloodSugarLeftOut: true, bloodSugarLeftOutOn: '2026-12-05' } as const
  const leftOutRow = { blood_sugar_left_out: true, blood_sugar_left_out_on: '2026-12-05' }
  type Phone = Awaited<ReturnType<typeof open>>
  type Change = Parameters<Phone['healthNumberSettings']['saveSettings']>[0]
  const save = (phone: Phone, change: Change) => phone.healthNumberSettings.saveSettings(change, options(phone.deviceId))

  const twoPhones = async () => {
    const server = settingsServer()
    const openPhone = async () => open({ db: await openAgreedDatabase(), backend: { auth: fakeAuth(), rpc: server.rpc } })
    return { server, a: await openPhone(), b: await openPhone() }
  }
  // Twice: a phone sees the other's last change with its next sync.
  const syncBoth = async (...phones: Phone[]) => {
    for (const phone of [...phones, ...phones]) expect(await phone.syncNow()).toMatchObject({ status: 'complete' })
  }
  const expectBoth = async (phones: Phone[], settings: object) => {
    for (const phone of phones) {
      expect(await phone.healthNumberSettings.getSettings()).toMatchObject(settings)
      expect(await phone.outbox.size()).toBe(0)
    }
  }

  it('A leaves blood sugar out and B changes a unit offline: both stay, when both phones had the row', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, { hba1cUnit: 'percent' })
    await syncBoth(a, b)
    await save(b, { glucoseUnit: 'mg/dL' })
    await save(a, leaveOut)
    await a.syncNow()
    await syncBoth(b, a)
    expect(server.row()).toMatchObject({ ...leftOutRow, glucose_unit: 'mg/dL', hba1c_unit: 'percent' })
    await expectBoth([a, b], { ...leaveOut, glucoseUnit: 'mg/dL', hba1cUnit: 'percent' })
    expect(server.pushed.at(-1)).toEqual({
      op: 'update',
      record: { id: expect.any(String), updated_at: '2026-12-05T09:00:00.000Z', deleted: false, device_id: b.deviceId, glucose_unit: 'mg/dL' },
    })
  })

  it('the same when neither phone had the row: the second one lands on the first', async () => {
    const { server, a, b } = await twoPhones()
    await save(b, { glucoseUnit: 'mg/dL' })
    await save(a, leaveOut)
    await a.syncNow()
    await syncBoth(b, a)
    expect(server.row()).toMatchObject({ ...leftOutRow, glucose_unit: 'mg/dL' })
    await expectBoth([a, b], { ...leaveOut, glucoseUnit: 'mg/dL' })
    expect(await b.healthNumberSettings.listIds()).toEqual([server.row()?.id])
  })

  it('a unit alone makes the first row, and blood sugar counts', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, { glucoseUnit: 'mg/dL' })
    await syncBoth(a, b)
    expect(server.pushed[0]?.record).not.toHaveProperty('blood_sugar_left_out')
    await expectBoth([a, b], { bloodSugarLeftOut: false, bloodSugarLeftOutOn: null, glucoseUnit: 'mg/dL' })
  })

  it('the reverse: A counts it again, and the old "left out" on B does not come back with a unit', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, leaveOut)
    await syncBoth(a, b)
    await save(b, { cholesterolUnit: 'mg/dL' })
    await save(a, { bloodSugarLeftOut: false })
    await a.syncNow()
    await syncBoth(b, a)
    expect(server.row()).toMatchObject({ blood_sugar_left_out: false, blood_sugar_left_out_on: null, cholesterol_unit: 'mg/dL' })
    await expectBoth([a, b], { bloodSugarLeftOut: false, bloodSugarLeftOutOn: null, cholesterolUnit: 'mg/dL' })
  })

  it('B changes the flag and then a unit offline: both arrive, and a newer unit of A stays', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, { hba1cUnit: 'percent' })
    await syncBoth(a, b)
    await save(b, leaveOut)
    await save(b, { glucoseUnit: 'mg/dL' })
    await save(a, { hba1cUnit: 'mmol/mol' })
    await a.syncNow()
    await syncBoth(b, a)
    expect(server.row()).toMatchObject({ ...leftOutRow, glucose_unit: 'mg/dL', hba1c_unit: 'mmol/mol' })
    await expectBoth([a, b], { ...leaveOut, glucoseUnit: 'mg/dL', hba1cUnit: 'mmol/mol' })
  })

  it('B edits again while its first row is being sent and lands on the row of A: nothing of A is lost, on B neither', async () => {
    const { server, a, b } = await twoPhones()
    await save(a, leaveOut)
    await a.syncNow()
    await save(b, { glucoseUnit: 'mg/dL' })
    server.duringPush = () => save(b, { hba1cUnit: 'mmol/mol' })
    await b.syncNow()
    // The second edit still waits, and B already shows what A chose.
    expect(await b.outbox.size()).toBe(1)
    expect(await b.healthNumberSettings.getSettings()).toMatchObject({ ...leaveOut, glucoseUnit: 'mg/dL', hba1cUnit: 'mmol/mol' })
    await syncBoth(b, a)
    expect(server.row()).toMatchObject({ ...leftOutRow, glucose_unit: 'mg/dL', hba1c_unit: 'mmol/mol' })
    await expectBoth([a, b], { ...leaveOut, glucoseUnit: 'mg/dL', hba1cUnit: 'mmol/mol' })
  })

  it('B edits again while its first row is being sent, and no other phone had one: both arrive', async () => {
    const { server, a, b } = await twoPhones()
    await save(b, { glucoseUnit: 'mg/dL' })
    server.duringPush = () => save(b, leaveOut)
    await b.syncNow()
    await syncBoth(b, a)
    expect(server.pushed.map(({ op }) => op)).toEqual(['insert', 'update'])
    await expectBoth([a, b], { ...leaveOut, glucoseUnit: 'mg/dL' })
  })
})
