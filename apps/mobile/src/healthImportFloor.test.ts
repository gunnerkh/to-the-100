import { createLocalDayRange, type HealthAdapter } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createFakeHealthAdapter } from './onboardingTestHarness'

const now = new Date(2026, 11, 27, 10)
const range = createLocalDayRange(30, now)
const noDelete: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
const deletedEarlier: HealthImportFloor = { canReadHealth: true, healthImportSince: new Date(2026, 11, 20, 12).toISOString() }

type HealthRead = Extract<keyof HealthAdapter, `read${string}`>

// Every read there is: a new one in `HealthAdapter` doesn't compile until it is here too. `noData`: what it answers without reading.
const reads: Record<HealthRead, { read: (adapter: HealthAdapter) => Promise<unknown>; noData: unknown }> = {
  readDailySteps: { read: (adapter) => adapter.readDailySteps(range), noData: range.dateKeys.map((date) => ({ date, steps: null })) },
  readSleepSegments: { read: (adapter) => adapter.readSleepSegments(range), noData: [] },
  readDataSources: { read: (adapter) => adapter.readDataSources(range), noData: { steps: [], sleep: [] } },
  readWorkouts: { read: (adapter) => adapter.readWorkouts(range, { maxMinutes: 480 }), noData: [] },
  readWeights: { read: (adapter) => adapter.readWeights(range), noData: [] },
  readBloodPressure: { read: (adapter) => adapter.readBloodPressure(range), noData: [] },
  readProfileDetails: { read: (adapter) => adapter.readProfileDetails(), noData: { birthYear: null, sex: null, heightCm: null, wheelchair: null } },
}
const allReads = Object.keys(reads) as HealthRead[]

const setUp = (floor: HealthImportFloor) => {
  const phone = createFakeHealthAdapter('ios')
  const person = { agrees: true }
  const readFloor = jest.fn(async () => floor)
  const hasHealthConsent = jest.fn(async () => person.agrees)
  // The person turns health information off while the floor is looked up.
  const turnOffDuringLookup = () =>
    readFloor.mockImplementationOnce(async () => {
      person.agrees = false
      return floor
    })
  return {
    phone,
    person,
    hasHealthConsent,
    turnOffDuringLookup,
    adapter: createFlooredHealthAdapter(phone, readFloor, hasHealthConsent),
    // As Connected data, the weight and blood pressure use it.
    rejecting: createFlooredHealthAdapter(phone, readFloor, hasHealthConsent, () => true),
  }
}

describe.each([
  ['nothing was deleted', noDelete],
  ['health information was deleted earlier', deletedEarlier],
])('the health agreement is asked for last, right before each read (RF-241); %s', (_case, floor) => {
  it.each(allReads)('%s: turned off during the lookup, the health app is not asked', async (name) => {
    const { phone, adapter, turnOffDuringLookup } = setUp(floor)
    turnOffDuringLookup()
    expect(await reads[name].read(adapter)).toEqual(reads[name].noData)
    expect(phone[name]).not.toHaveBeenCalled()
  })

  it.each(allReads)('%s: the same where "no data" would be wrong: it rejects', async (name) => {
    const { phone, rejecting, turnOffDuringLookup } = setUp(floor)
    turnOffDuringLookup()
    await expect(reads[name].read(rejecting)).rejects.toThrow('Health is held back')
    expect(phone[name]).not.toHaveBeenCalled()
  })

  it.each(allReads)("%s: an agreement that can't be read counts as none", async (name) => {
    const { phone, adapter, rejecting, hasHealthConsent } = setUp(floor)
    hasHealthConsent.mockRejectedValue(new Error('db'))
    expect(await reads[name].read(adapter)).toEqual(reads[name].noData)
    await expect(reads[name].read(rejecting)).rejects.toThrow('db')
    expect(phone[name]).not.toHaveBeenCalled()
  })

  it.each(allReads)('%s: with the agreement it reads', async (name) => {
    const { phone, adapter, rejecting } = setUp(floor)
    await reads[name].read(adapter)
    expect(phone[name]).toHaveBeenCalled()
    jest.mocked(phone[name]).mockClear()
    await reads[name].read(rejecting)
    expect(phone[name]).toHaveBeenCalled()
  })
})
