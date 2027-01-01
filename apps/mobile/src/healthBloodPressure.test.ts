import { copiedReadingMaxGapMs, type BloodPressureReading, type HealthAdapter, type LocalDayRange } from '@tothe100/platform-health'
import { createHealthNumbersRepository, eraseHealthData, readHealthEraseCount, sameImportedReadingMs, type HealthNumbersRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { createHealthBloodPressureService } from './healthBloodPressure'
import { createFakeHealthAdapter } from './onboardingTestHarness'

// Blood pressure from the health app, from the read to the saved reading (architecture 5.3.7, "the storage rule").

const now = new Date(2026, 11, 27, 10)
const allowed: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
const closed: HealthImportFloor = { canReadHealth: false, reason: 'offline' }

const measured = (day: number, hour: number, systolic = 128): BloodPressureReading => ({
  date: `2026-12-${String(day).padStart(2, '0')}`,
  measuredAt: new Date(2026, 11, day, hour),
  systolic,
  diastolic: 82,
  sourceId: 'cuff',
})

let db: SqlDatabase
let repository: HealthNumbersRepository
const saved = async () => (await repository.listImportedReadings()).map(({ numbers }) => numbers?.value)

const setUp = (platform: 'ios' | 'android' = 'ios') => {
  const phone = { readings: [] as BloodPressureReading[], isAllowed: (platform === 'ios' ? null : true) as boolean | null, floor: allowed as HealthImportFloor, consent: true }
  const readBloodPressure = jest.fn(async (_range: LocalDayRange, _since?: Date | null) => phone.readings)
  const canReadBloodPressure = jest.fn(async () => phone.isAllowed)
  const adapter: HealthAdapter = { ...createFakeHealthAdapter(platform), canReadBloodPressure, readBloodPressure }
  const { requestPermissions } = adapter
  const readFloor = jest.fn(async () => phone.floor)
  const hasHealthConsent = jest.fn(async () => phone.consent)
  const onChanged = jest.fn()
  let ids = 0
  const { readLatest } = createHealthBloodPressureService({
    gate: (inner) => inner,
    adapter,
    readFloor,
    hasHealthConsent,
    readHealthEraseCount: () => readHealthEraseCount(db),
    repository,
    now: () => now,
    newId: () => `b-${(ids += 1)}`,
    deviceId: 'phone-a',
    onChanged,
  })
  const read = async (options?: { openReadingId?: string }) => (await readLatest(options)).isChanged
  return { phone, readFloor, hasHealthConsent, canReadBloodPressure, readBloodPressure, requestPermissions, onChanged, read }
}

beforeEach(async () => {
  db = await openAgreedDatabase()
  repository = createHealthNumbersRepository(db)
})

it('reads the last 30 days, saves the newest, tells the app, and never asks for a permission', async () => {
  const { phone, read, readBloodPressure, onChanged, requestPermissions } = setUp()
  phone.readings = [measured(20, 8), measured(26, 9, 131)]
  expect(await read()).toBe(true)
  expect(await saved()).toEqual([131])
  expect(readBloodPressure.mock.calls[0]![0]).toMatchObject({ start: new Date(2026, 10, 28), end: now })
  expect(await read()).toBe(false)
  expect(onChanged).toHaveBeenCalledTimes(1)
  expect(requestPermissions).not.toHaveBeenCalled()
})

it('reads nothing with health information off, and saves nothing when it was turned off meanwhile', async () => {
  const { phone, read, readBloodPressure, canReadBloodPressure } = setUp()
  phone.readings = [measured(26, 9)]
  phone.consent = false
  expect(await read()).toBe(false)
  phone.consent = true
  canReadBloodPressure.mockImplementationOnce(async () => {
    phone.consent = false
    return null
  })
  expect(await read()).toBe(false)
  expect(readBloodPressure).not.toHaveBeenCalled()
  phone.consent = true
  readBloodPressure.mockImplementationOnce(async () => {
    phone.consent = false
    return phone.readings
  })
  expect(await read()).toBe(false)
  expect(await saved()).toEqual([])
})

it.each(['the agreement', 'the import floor'] as const)("Android: %s can't be read right before the readings: that is no empty health app, so the saved one stays", async (failing) => {
  const { phone, read, readFloor, hasHealthConsent, canReadBloodPressure, readBloodPressure } = setUp('android')
  phone.readings = [measured(26, 9)]
  await read()
  readBloodPressure.mockClear()
  canReadBloodPressure.mockImplementationOnce(async () => {
    const check = failing === 'the agreement' ? hasHealthConsent : readFloor
    check.mockRejectedValueOnce(new Error('db'))
    return true
  })
  expect(await read()).toBe(false)
  expect(readBloodPressure).not.toHaveBeenCalled()
  expect(await saved()).toEqual([128])
})

it.each(['ios', 'android'] as const)('%s: a closed floor, or a read that fails, deletes nothing', async (platform) => {
  const { phone, read, readBloodPressure } = setUp(platform)
  phone.readings = [measured(26, 9)]
  await read()
  phone.floor = closed
  expect(await read()).toBe(false)
  phone.floor = allowed
  readBloodPressure.mockImplementationOnce(async () => {
    phone.floor = closed
    return []
  })
  expect(await read()).toBe(false)
  phone.floor = allowed
  readBloodPressure.mockRejectedValueOnce(new Error('health app'))
  expect(await read()).toBe(false)
  expect(await saved()).toEqual([128])
})

it('Android: gone from the health app goes here too, but not without the permission', async () => {
  const { phone, read } = setUp('android')
  phone.readings = [measured(26, 9)]
  await read()
  phone.readings = []
  phone.isAllowed = false
  expect(await read()).toBe(false)
  phone.isAllowed = true
  expect(await read()).toBe(true)
  expect(await saved()).toEqual([])
})

it('nothing measured before "Delete my health information" comes back, also the same day; a saved one from before it is not taken for deleted', async () => {
  const { phone, read, readBloodPressure } = setUp('android')
  phone.readings = [measured(26, 9)]
  await read()
  phone.floor = { canReadHealth: true, healthImportSince: new Date(2026, 11, 26, 12).toISOString() }
  expect(await read()).toBe(false)
  expect(readBloodPressure.mock.calls.at(-1)![1]).toEqual(new Date(2026, 11, 26, 12))
  expect(await saved()).toEqual([128])
  await eraseHealthData(db, { at: new Date(2026, 11, 26, 12).toISOString(), serverErasePending: false })
  expect(await read()).toBe(false)
  phone.readings = [measured(26, 9), measured(26, 13, 140)]
  expect(await read()).toBe(true)
  expect(await saved()).toEqual([140])
})

it('an erase while the health app is read: nothing is saved', async () => {
  const { phone, read, readBloodPressure } = setUp()
  readBloodPressure.mockImplementationOnce(async () => {
    await eraseHealthData(db, { at: now.toISOString(), serverErasePending: false })
    return [measured(26, 9)]
  })
  expect(await read()).toBe(false)
  expect(await saved()).toEqual([])
  expect(phone.consent).toBe(true)
})

it('a newer one waits while the page of the saved one is open', async () => {
  const { phone, read } = setUp()
  phone.readings = [measured(20, 8)]
  await read()
  phone.readings = [measured(20, 8), measured(26, 9, 131)]
  expect(await read({ openReadingId: 'b-1' })).toBe(false)
  expect(await read()).toBe(true)
  expect(await saved()).toEqual([131])
})

it('the storage and the health adapter mean the same by "the same reading"', () => {
  expect(sameImportedReadingMs).toBe(copiedReadingMaxGapMs)
})
