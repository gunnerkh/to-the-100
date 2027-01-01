/**
 * @jest-environment node
 */
import type { AuthService } from '@tothe100/platform-auth'
import type { BloodPressureReading } from '@tothe100/platform-health'
import { createSyncOutboxRepository, readHealthEraseCount, readScoreChanges } from '@tothe100/platform-storage'
import type { RpcCaller } from '@tothe100/platform-sync'
import { openAgreedDatabase } from '../healthConsentTestHarness'
import { createHealthBloodPressureService } from '../healthBloodPressure'
import { createFakeHealthAdapter } from '../onboardingTestHarness'
import { noSavedReadingsSafeguards } from '../noSafeguardsTestHarness'
import { createSavedReadingsStore } from '../savedReadings'
import { createAppSync } from './appSync'

// Blood pressure from the health app on two phones with one account (architecture 5.3.7, "the storage rule"). The app's real
// sync, service and phone tables; the server is a stand-in with the rules of 20270118100000_health_numbers_from_health.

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

const time = (day: number, hour: number, minute = 0, second = 0) => new Date(2026, 11, day, hour, minute, second)
const measured = (day: number, hour: number, systolic = 128, second = 0): BloodPressureReading => ({
  date: `2026-12-${String(day).padStart(2, '0')}`,
  measuredAt: time(day, hour, 0, second),
  systolic,
  diastolic: 82,
  sourceId: 'cuff',
})

let clock = time(27, 12)
let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

type Row = Record<string, unknown> & { id: string; deleted: boolean }
type Change = { op: 'insert' | 'update'; record: Row }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isChange = (value: unknown): value is Change =>
  isObject(value) && (value.op === 'insert' || value.op === 'update') && isObject(value.record) && typeof value.record.id === 'string' && typeof value.record.deleted === 'boolean'
const changesIn = (records: unknown): Change[] => {
  if (!Array.isArray(records) || !records.every(isChange)) throw new Error('sync_push: not a list of changes')
  return records
}

const emptied = { number_type: null, value: null, value_secondary: null, unit: null, measured_on: null, in_target_range: null, source: null, saved_at: null, date_set_on: null }

const createServer = () => {
  const rows = new Map<string, { row: Row; position: number }>()
  const received: Row[] = []
  let position = 0
  let erase = { epoch: 0, erased_at: null as string | null }
  const save = (row: Row) => {
    position += 1
    const stored = { ...row, updated_at: new Date(clock.getTime() + position).toISOString() }
    rows.set(row.id, { row: stored, position })
    return stored
  }
  const write = (sent: Row): Row => {
    const known = rows.get(sent.id)?.row
    // `keep_health_number_tombstone`: a delete wins, and only the mark can still come.
    if (known?.deleted) return sent.deleted && !known.measured_at && sent.measured_at ? save({ ...known, measured_at: sent.measured_at }) : known
    const row = { ...known, ...sent }
    if (row.deleted) return save({ ...row, ...emptied })
    // The checks of the table.
    if (row.source === 'health' ? row.value !== null || row.value_secondary !== null || !row.measured_at : row.measured_at) throw new Error('check violation')
    return save(row)
  }
  const push = (changes: readonly Change[]) => {
    const accepted: Row[] = []
    const dropped: string[] = []
    for (const { op, record } of changes) {
      received.push(record)
      if (op === 'update' && !rows.has(record.id)) dropped.push(record.id)
      else accepted.push(write(record))
    }
    return { accepted, rejected: [], dropped }
  }
  const rpc: RpcCaller = async (fn, args) => {
    const answer = (data: unknown) => ({ data: JSON.parse(JSON.stringify(data)) as unknown, error: null })
    if (fn === 'health_consent_floors') return answer([])
    if (fn === 'health_erase_status') return answer([erase])
    if (fn === 'erase_my_health_data') {
      rows.clear()
      erase = { epoch: erase.epoch + 1, erased_at: clock.toISOString() }
      return answer(erase.epoch)
    }
    const isReadings = args.p_table === 'health_numbers'
    if (isReadings && args.p_health_epoch !== erase.epoch) return { data: null, error: { code: 'PT409', message: 'health_erased', details: String(erase.epoch) }, status: 409 }
    if (fn === 'sync_push') {
      const pushed = changesIn(args.p_records)
      return answer(isReadings ? push(pushed) : { accepted: pushed.map(({ record }) => record) })
    }
    const found = isReadings ? [...rows.values()].filter((entry) => entry.position > Number(args.p_cursor ?? 0)).sort((a, b) => a.position - b.position) : []
    return answer({ records: found.map(({ row }) => row), next_cursor: found.at(-1)?.position.toString() ?? args.p_cursor ?? null, has_more: false })
  }
  return { rpc, received, rows: () => [...rows.values()].map(({ row }) => row) }
}

const opened: { stop: () => void }[] = []
afterEach(() => opened.splice(0).forEach((sync) => sync.stop()))
beforeEach(() => {
  clock = time(27, 12)
})

const openPhone = async (rpc: RpcCaller, healthApp: BloodPressureReading[]) => {
  const db = await openAgreedDatabase()
  const consent = { isGiven: true }
  const hasHealthConsent = async () => consent.isGiven
  const sync = await createAppSync({ db, backend: { auth, rpc }, hasHealthConsent, allowsProductEvents: async () => false, appVersion: '1.0.0', newId, now: () => clock })
  opened.push(sync)
  const service = createHealthBloodPressureService({
    adapter: { ...createFakeHealthAdapter('android'), canReadBloodPressure: async () => true, readBloodPressure: async (_range, since) => healthApp.filter(({ measuredAt }) => !since || measuredAt > since) },
    gate: (inner) => inner,
    readFloor: sync.healthImportFloor,
    hasHealthConsent,
    readHealthEraseCount: () => readHealthEraseCount(db),
    repository: sync.healthNumbers,
    now: () => clock,
    newId,
    deviceId: sync.deviceId,
  })
  const list = () => sync.healthNumbers.listImportedReadings()
  const options = () => ({ updatedAt: clock.toISOString(), newId, deviceId: sync.deviceId })
  return {
    sync,
    db,
    healthApp,
    consent,
    read: () => service.readLatest(),
    list,
    /** Systolic (null: no numbers on this phone) and answer of each saved one. */
    shown: async () => (await list()).map(({ numbers, inTargetRange }) => [numbers?.value ?? null, inTargetRange]),
    answer: async (answer: 'yes' | 'no', index = 0) => sync.healthNumbers.answerImported((await list())[index]!.id, answer, options()),
    remove: async (index = 0) => sync.healthNumbers.deleteReading((await list())[index]!.id, options()),
    waiting: async () => (await createSyncOutboxRepository(db).peek(100)).filter(({ table }) => table === 'health_numbers').length,
    changes: async () => (await readScoreChanges(db)).map(({ kind, day }) => `${kind} ${day}`),
    score: async () => (await createSavedReadingsStore({ readings: sync.healthNumbers, settings: sync.healthNumberSettings }, noSavedReadingsSafeguards).load()).readings,
  }
}
type Phone = Awaited<ReturnType<typeof openPhone>>

/** Passes until nothing moves any more. */
const settle = async (...phones: Phone[]) => {
  for (let round = 0; round < 3; round += 1) for (const { sync } of phones) await sync.syncNow()
}

/** Two phones. Only A's health app has readings, unless B's are given. */
const start = async (a: BloodPressureReading[], b: BloodPressureReading[] = []) => {
  const server = createServer()
  const [phoneA, phoneB] = [await openPhone(server.rpc, [...a]), await openPhone(server.rpc, [...b])]
  await settle(phoneA, phoneB)
  return { server, a: phoneA, b: phoneB }
}

/** Nothing is left to send, on any phone. */
const expectQuiet = async (...phones: Phone[]) => {
  for (const phone of phones) expect(await phone.waiting()).toBe(0)
}

it('the numbers stay on the phone that read them; the answer comes along, and counts from its day on both', async () => {
  const { server, a, b } = await start([measured(20, 8)])
  await a.read()
  await settle(a, b)
  expect(await a.shown()).toEqual([[128, null]])
  expect(await b.shown()).toEqual([[null, null]])
  expect(await b.changes()).toEqual([])

  clock = time(28, 12)
  await a.answer('yes')
  await settle(a, b)
  expect(await b.shown()).toEqual([[null, 'yes']])
  expect(await b.changes()).toEqual(['readingArrived 2026-12-28'])
  expect(await b.score()).toMatchObject([{ inTargetRange: 'yes', savedAt: clock.toISOString(), measuredAt: time(20, 8).toISOString() }])
  // B's own health app gets the reading later.
  b.healthApp.push(measured(20, 8, 128, 20))
  await b.read()
  expect(await b.shown()).toEqual([[128, 'yes']])
  await expectQuiet(a, b)
  for (const row of [...server.received, ...server.rows()]) expect(row).toMatchObject({ value: null, value_secondary: null })
  // As a number of its own: a random id can contain the same digits.
  expect(JSON.stringify(server.received)).not.toMatch(/imported|\b128\b/)
})

it('both phones read the same reading offline: one row is left, with its numbers on both', async () => {
  const { a, b } = await start([measured(20, 8)], [measured(20, 8, 128, 30)])
  await a.read()
  await b.read()
  await settle(a, b)
  expect(await a.shown()).toEqual([[128, null]])
  expect(await b.shown()).toEqual([[128, null]])
  expect((await a.list())[0]?.id).toBe((await b.list())[0]?.id)
  await a.read()
  await b.read()
  await expectQuiet(a, b)
})

it.each(['A', 'B'] as const)('deleted on phone %s: gone on both, and no health app brings it back; an older one comes', async (name) => {
  const { a, b } = await start([measured(18, 8, 119), measured(20, 8)], [measured(18, 8, 119), measured(20, 8)])
  await a.read()
  await settle(a, b)
  await b.read()
  await (name === 'A' ? a : b).remove()
  await settle(a, b)
  expect([await a.shown(), await b.shown()]).toEqual([[], []])
  for (const phone of [a, b]) {
    await phone.read()
    await settle(a, b)
    expect((await phone.list()).map(({ measuredAt }) => measuredAt)).toEqual([time(18, 8).toISOString()])
  }
  for (const phone of [a, b]) expect(await phone.shown()).toEqual([[119, null]])
})

// RF-289: only the phone with the numbers can notice a delete in the health app, so our own Delete has to work without them.
it('deleted on a phone that never had its numbers: gone on both, and the health app that has it does not bring it back', async () => {
  const { a, b } = await start([measured(20, 8)])
  await a.read()
  await a.answer('yes')
  await settle(a, b)
  expect(await b.shown()).toEqual([[null, 'yes']])
  await b.remove()
  await settle(a, b)
  expect([await a.shown(), await b.shown()]).toEqual([[], []])
  await a.read()
  await settle(a, b)
  expect([await a.shown(), await b.shown()]).toEqual([[], []])
})

it('replaced on one phone and deleted on the other, offline: the deletion lasts on both, in either order of sending', async () => {
  for (const isDeleteFirst of [true, false]) {
    const { a, b } = await start([measured(20, 8)], [measured(20, 8)])
    await a.read()
    await settle(a, b)
    await b.read()
    a.healthApp.push(measured(26, 9, 140))
    await a.read()
    await b.remove()
    await settle(...(isDeleteFirst ? [b, a] : [a, b]))
    // The newer one goes too: then the health apps must not bring the older one back.
    await a.remove()
    a.healthApp.pop()
    await settle(a, b)
    for (const phone of [a, b, a]) {
      await phone.read()
      await settle(a, b)
      expect(await phone.shown()).toEqual([])
    }
    await expectQuiet(a, b)
  }
})

it('deleted in the health app of one phone: gone on both, and it may come back as a new one without an answer', async () => {
  const { a, b } = await start([measured(20, 8)])
  await a.read()
  await a.answer('yes')
  await settle(a, b)
  const [reading] = a.healthApp.splice(0)
  await a.read()
  await settle(a, b)
  expect([await a.shown(), await b.shown()]).toEqual([[], []])
  b.healthApp.push(reading!)
  await b.read()
  await settle(a, b)
  expect([await a.shown(), await b.shown()]).toEqual([[[null, null]], [[128, null]]])
})

it('health information off on one phone: it reads nothing, and the readings it has stay', async () => {
  const { a } = await start([measured(20, 8)])
  await a.read()
  a.consent.isGiven = false
  a.healthApp.push(measured(26, 9, 140))
  await a.read()
  expect(await a.shown()).toEqual([[128, null]])
})

it('"Delete my health information" on one phone: nothing from before it is left or comes back on either, marks too', async () => {
  const { server, a, b } = await start([measured(18, 8, 119), measured(20, 8)], [measured(18, 8, 119), measured(20, 8)])
  await a.read()
  await a.remove()
  await a.read()
  await a.answer('yes')
  await settle(a, b)
  await b.read()
  // B is offline with a deletion that waits.
  await b.remove()
  await a.sync.deleteHealthData()
  for (const phone of [a, b, a, b]) {
    await settle(a, b)
    await phone.read()
  }
  await settle(a, b)
  expect(server.rows()).toEqual([])
  for (const { db } of [a, b]) expect(await db.getAll('SELECT id FROM health_numbers')).toEqual([])
  await expectQuiet(a, b)
  // What is measured afterwards is read again.
  clock = time(27, 15)
  a.healthApp.push(measured(27, 14, 122))
  await a.read()
  expect(await a.shown()).toEqual([[122, null]])
})
