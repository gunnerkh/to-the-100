/**
 * @jest-environment node
 */
import { readingDayFor } from '@tothe100/core-scoring'
import type { AuthService } from '@tothe100/platform-auth'
import { migrations, runMigrations, type HealthNumberInput } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { noSavedReadingsSafeguards } from '../noSafeguardsTestHarness'
import { openAgreedDatabase } from '../healthConsentTestHarness'
import { createSavedReadingsStore } from '../savedReadings'
import { createAppSync } from './appSync'
import { openTestDatabase } from './testDatabase'

// RF-238 (architecture 5.3.7): both phones count a reading on the same day, whenever it was uploaded or edited again. The
// app's real sync and phone tables; the server is a stand-in with the rule of 20270115100000_health_numbers_date_set_on.

jest.mock('expo-secure-store', () => ({}))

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

// Local time on 7 December: until 04:00 it is still check-in day 6 December.
const local = (day: number, hour: number) => new Date(2026, 11, day, hour)
const pressure: HealthNumberInput = { numberType: 'blood_pressure', value: 128, valueSecondary: 82, unit: 'mmHg', measuredOn: '2026-12-01', inTargetRange: 'yes', source: 'manual' }

type Row = Record<string, unknown> & { id: string }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isRow = (value: unknown): value is Row => isObject(value) && typeof value.id === 'string'
/** The records of a push. A push of another shape fails the test. */
const pushedRows = (records: unknown): Row[] => {
  const rows = Array.isArray(records) ? records.map((item: unknown) => (isObject(item) ? item.record : undefined)) : [undefined]
  if (!rows.every(isRow)) throw new Error('sync_push: a record without an id')
  return rows
}

const createServer = () => {
  const rows = new Map<string, Row>()
  let clock = local(1, 9)
  const store = (record: Row): Row => {
    const before = rows.get(record.id)
    const row: Row = { date_set_on: null, ...before, ...record, updated_at: clock.toISOString().replace('Z', '+00:00') }
    // An app that doesn't name the day gave the reading another date.
    if (before && !('date_set_on' in record) && before.measured_on !== record.measured_on) row.date_set_on = null
    rows.set(row.id, row)
    return row
  }
  const rpc: RpcCaller = async (fn, args) => {
    if (fn === 'health_consent_floors') return { data: [], error: null }
    if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
    const isReadings = args.p_table === 'health_numbers'
    if (fn === 'sync_push') {
      const records = pushedRows(args.p_records)
      return { data: { accepted: isReadings ? records.map(store) : records }, error: null }
    }
    return { data: { records: isReadings ? [...rows.values()] : [], next_cursor: null, has_more: false }, error: null }
  }
  return {
    rpc,
    rows,
    at: (time: Date) => void (clock = time),
    /** An app from before the column: it names every field but the day. */
    olderApp: (fields: Record<string, unknown>) => {
      const [stored] = rows.values()
      if (!stored) throw new Error('no reading on the server')
      const { date_set_on: _day, ...known } = stored
      store({ ...known, ...fields, id: stored.id })
    },
  }
}

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))

let ids = 0
const openPhone = async (rpc: RpcCaller, db = openAgreedDatabase()) => {
  const sync = await createAppSync({
    db: await db,
    backend: { auth, rpc },
    hasHealthConsent: async () => true,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId: () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`,
    now: () => local(7, 14),
  })
  opened.push(sync)
  return {
    sync,
    /** The days the readings count on, as the score reads them. */
    days: async () => {
      const { readings } = await createSavedReadingsStore({ readings: sync.healthNumbers, settings: sync.healthNumberSettings }, noSavedReadingsSafeguards).load()
      return readings.map(readingDayFor)
    },
  }
}

/** One reading of 1 December on both phones; on A it got the date 7 December at 01:00, uploaded at 14:00. */
const changedAtNight = async () => {
  const server = createServer()
  const [phoneA, phoneB] = [await openPhone(server.rpc), await openPhone(server.rpc)]
  const { id } = await phoneA.sync.healthNumbers.insertReading(pressure, { updatedAt: local(1, 9).toISOString(), newId: () => 'e2380000-0000-4000-8000-000000000001' })
  await phoneA.sync.syncNow()
  await phoneB.sync.syncNow()
  await phoneA.sync.healthNumbers.updateReading(id, { ...pressure, measuredOn: '2026-12-07' }, { updatedAt: local(7, 1).toISOString() })
  server.at(local(7, 14))
  const syncBoth = async () => {
    await phoneA.sync.syncNow()
    await phoneB.sync.syncNow()
    return [await phoneA.days(), await phoneB.days()]
  }
  return { server, phoneA, phoneB, id, syncBoth }
}

describe('a reading that got a new date at 01:00', () => {
  it('uploaded at 14:00: it counts on the day before, on both phones', async () => {
    const { phoneA, syncBoth } = await changedAtNight()
    expect(await phoneA.days()).toEqual(['2026-12-06'])
    expect(await syncBoth()).toEqual([['2026-12-06'], ['2026-12-06']])
  })

  it.each(['A', 'B'] as const)('edited again at 14:00 on phone %s: the same', async (name) => {
    const { phoneA, phoneB, id, syncBoth } = await changedAtNight()
    await syncBoth()
    const phone = name === 'A' ? phoneA : phoneB
    await phone.sync.healthNumbers.updateReading(id, { ...pressure, measuredOn: '2026-12-07', value: 131 }, { updatedAt: local(7, 14).toISOString() })
    await phone.sync.syncNow()
    expect(await syncBoth()).toEqual([['2026-12-06'], ['2026-12-06']])
  })

  it('edited in an older app: the day stays with the same date and goes with another one', async () => {
    const { server, syncBoth } = await changedAtNight()
    await syncBoth()
    server.olderApp({ value: 131 })
    expect(await syncBoth()).toEqual([['2026-12-06'], ['2026-12-06']])
    server.at(local(8, 14))
    server.olderApp({ measured_on: '2026-12-08' })
    expect(await syncBoth()).toEqual([['2026-12-08'], ['2026-12-08']])
  })

  it('edited on a phone that has no day yet: the server keeps its day', async () => {
    const { server, phoneB, id, syncBoth } = await changedAtNight()
    await syncBoth()
    const [stored] = (await phoneB.sync.healthNumbers.getSyncRecords([id])).values()
    await phoneB.sync.healthNumbers.putSyncRecords([{ ...stored!, dateSetOn: null }])
    await phoneB.sync.healthNumbers.updateReading(id, { ...pressure, measuredOn: '2026-12-07', value: 131 }, { updatedAt: local(7, 15).toISOString() })
    await phoneB.sync.syncNow()
    expect(server.rows.get(id)).toMatchObject({ value: 131, date_set_on: '2026-12-06' })
    expect(await syncBoth()).toEqual([['2026-12-06'], ['2026-12-06']])
  })
})

describe('the upgrade downloads the readings once more', () => {
  const isBefore = migrations.findIndex(({ name }) => name === 'health_numbers_date_set_on')
  const [known, deletedElsewhere, waiting] = ['e2380000-0000-4000-8000-000000000011', 'e2380000-0000-4000-8000-000000000012', 'e2380000-0000-4000-8000-000000000013'] as const
  const record = (id: string) => ({
    id, number_type: 'blood_pressure', value: 128, value_secondary: 82, unit: 'mmHg', measured_on: '2026-12-01', in_target_range: 'yes',
    source: 'manual', saved_at: local(1, 9).toISOString(), updated_at: local(1, 9).toISOString(), deleted: false, device_id: null,
  })

  it('after more than 30 days away: a reading deleted elsewhere goes, a new one that still waits stays', async () => {
    const db = await openTestDatabase(migrations.slice(0, isBefore))
    for (const id of [known, deletedElsewhere, waiting]) {
      const fields = Object.entries({ ...record(id), deleted: 0 })
      await db.run(`INSERT INTO health_numbers (${fields.map(([name]) => name).join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`, fields.map(([, value]) => value))
    }
    await db.run("INSERT INTO sync_state (key, value) VALUES ('cursor.health_numbers', 'old')")
    await runMigrations(db, migrations)

    // The server has long removed the deleted reading and its delete mark. It refuses the new one, which then keeps waiting.
    const rpc: RpcCaller = async (fn, args) => {
      if (fn === 'health_consent_floors') return { data: [], error: null }
      if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
      if (fn === 'sync_push') return { data: { accepted: [], rejected: pushedRows(args.p_records).map(({ id }) => ({ id, reason: 'invalid' })) }, error: null }
      return { data: { records: args.p_table === 'health_numbers' ? [{ ...record(known), date_set_on: '2026-12-01' }] : [], next_cursor: null, has_more: false }, error: null }
    }
    const { sync } = await openPhone(rpc, Promise.resolve(db))
    await sync.outbox.enqueue('health_numbers', (await sync.healthNumbers.getSyncRecords([waiting])).get(waiting)!, 'insert')
    await sync.syncNow()

    const readings = await sync.healthNumbers.listReadings()
    expect(readings.map(({ id }) => id).sort()).toEqual([known, waiting])
    expect(readings.find(({ id }) => id === known)).toMatchObject({ dateSetOn: '2026-12-01' })
    expect(await db.getAll("SELECT key FROM sync_state WHERE key = 'fullPull.health_numbers'")).toEqual([])
  })
})
