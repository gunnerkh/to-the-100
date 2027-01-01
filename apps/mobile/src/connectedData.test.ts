import { requiredDataTypes, type HealthAdapter, type HealthPermissionStatus, type HealthPlatform } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { connectedItems, itemsOn, readConnectedData, type ConnectedItem, type ConnectedItemId } from './connectedData'
import { createFlooredHealthAdapter } from './healthImportFloor'

// Me → Connected data (docs/design/connected-data.md 3): what each row says.

const now = new Date(2026, 11, 27, 10, 0)
const at = (day: string, time = '07:00') => new Date(`${day}T${time}:00`)
const allTypes = ['steps', 'sleep', 'workouts', 'weight', 'height']

type Phone = {
  platform?: HealthPlatform
  // What Health Connect allows; the types the app doesn't ask for yet are in no list of the reader package.
  granted?: readonly string[]
  steps?: Record<string, number>
  // The days a night ended on.
  nights?: readonly string[]
  workouts?: readonly string[]
  weights?: readonly string[]
  profile?: Partial<Awaited<ReturnType<HealthAdapter['readProfileDetails']>>>
  floor?: () => Promise<HealthImportFloor>
  items?: readonly ConnectedItem[]
}

const setUp = ({ platform = 'ios', granted = allTypes, steps = {}, nights = [], workouts = [], weights = [], profile = {}, floor, items = connectedItems }: Phone) => {
  const adapter = {
    platform,
    readDailySteps: jest.fn(async (range) => range.dateKeys.map((date: string) => ({ date, steps: steps[date] ?? null }))),
    readSleepSegments: jest.fn(async () => nights.map((day) => ({ start: at(day, '01:00'), end: at(day), kind: 'asleep', sourceId: 'watch' }))),
    readWorkouts: jest.fn(async () => workouts.map((date) => ({ date, start: at(date), end: at(date, '08:00') }))),
    readWeights: jest.fn(async () => weights.map((date) => ({ date, measuredAt: at(date), kilograms: 72.4, sourceId: 'scale' }))),
    readProfileDetails: jest.fn(async () => ({ birthYear: null, sex: null, heightCm: null, wheelchair: null, ...profile })),
  } as unknown as jest.Mocked<HealthAdapter>
  const permission = { state: 'granted', canRequest: false, grantedDataTypes: granted } as unknown as HealthPermissionStatus
  const read = async () => {
    const rows = await readConnectedData({ adapter: floor ? createFlooredHealthAdapter(adapter, floor, async () => true, () => true) : adapter, permission, now, items, readFloor: floor })
    return Object.fromEntries(rows.map(({ item, status }) => [item.id, status])) as Partial<Record<ConnectedItemId, (typeof rows)[number]['status']>>
  }
  return { adapter, read }
}

const erasedAt = (date: Date) => async (): Promise<HealthImportFloor> => ({ canReadHealth: true, healthImportSince: date.toISOString() })

describe('the items', () => {
  // The other rows are switched on by the pull request that uses their data (rulings of 27 Dec 2026, 3.1), together with
  // their permission and the texts that name them.
  it.each(['ios', 'android'] as const)('%s: only steps and sleep are on', (platform) => {
    expect(itemsOn(platform).map(({ id }) => id)).toEqual(['steps', 'sleep'])
  })

  // Otherwise the row would say "Off in Health Connect", or on iPhone the whole page "couldn't be loaded".
  it.each(['ios', 'android'] as const)('%s: every item that is on is one the app asks for', (platform) => {
    for (const { id } of itemsOn(platform)) expect(requiredDataTypes).toContain(id)
  })

  it.each([
    ['ios', ['steps', 'sleep', 'workouts', 'weight', 'height', 'birthYear', 'sex', 'wheelchair']],
    ['android', ['steps', 'sleep', 'workouts', 'weight', 'height']],
  ] as const)('%s: the order when all are on', (platform, ids) => {
    const all = connectedItems.map((item) => ({ ...item, isOn: true }))
    expect(itemsOn(platform, all).map(({ id }) => id)).toEqual(ids)
  })

  it('an item that is off is never read', async () => {
    const { adapter, read } = setUp({})
    expect(Object.keys(await read())).toEqual(['steps', 'sleep'])
    expect(adapter.readWorkouts).not.toHaveBeenCalled()
    expect(adapter.readWeights).not.toHaveBeenCalled()
    expect(adapter.readProfileDetails).not.toHaveBeenCalled()
  })
})

const everyItem = connectedItems.map((item) => ({ ...item, isOn: true }))

describe('what was found', () => {
  it('the newest day of each; a recorded 0 steps counts as data', async () => {
    const { read } = setUp({
      items: everyItem,
      steps: { '2026-12-20': 4000, '2026-12-27': 0 },
      nights: ['2026-12-03', '2026-12-26'],
      workouts: ['2026-12-10', '2026-12-12'],
      weights: ['2026-12-03'],
      profile: { heightCm: 170, birthYear: 1970, sex: 'female', wheelchair: false },
    })
    expect(await read()).toEqual({
      steps: { kind: 'latest', day: '2026-12-27' },
      sleep: { kind: 'latest', day: '2026-12-26' },
      workouts: { kind: 'latest', day: '2026-12-12' },
      weight: { kind: 'latest', day: '2026-12-03' },
      height: { kind: 'found' },
      birthYear: { kind: 'found' },
      sex: { kind: 'found' },
      // "No" is an answer in the health app too. The row never says which.
      wheelchair: { kind: 'found' },
    })
  })

  it('iPhone, nothing found: it may be off or empty, and "off" is never said', async () => {
    const { read } = setUp({ items: everyItem, granted: [] })
    expect(await read()).toEqual({
      steps: { kind: 'nothingRecent' },
      sleep: { kind: 'nothingRecent' },
      workouts: { kind: 'nothingRecent' },
      weight: { kind: 'nothingRecent' },
      height: { kind: 'nothingYet' },
      birthYear: { kind: 'nothingYet' },
      sex: { kind: 'nothingYet' },
      wheelchair: { kind: 'nothingYet' },
    })
  })

  it('Android: an item that is off says so and is not read; height has 30 days there', async () => {
    const { adapter, read } = setUp({ items: everyItem, platform: 'android', granted: ['sleep', 'weight', 'height'], steps: { '2026-12-27': 5000 }, nights: ['2026-12-27'] })
    expect(await read()).toEqual({
      steps: { kind: 'off' },
      sleep: { kind: 'latest', day: '2026-12-27' },
      workouts: { kind: 'off' },
      weight: { kind: 'nothingRecent' },
      height: { kind: 'nothingRecent' },
    })
    expect(adapter.readDailySteps).not.toHaveBeenCalled()
    expect(adapter.readWorkouts).not.toHaveBeenCalled()
  })

  it('a reading that fails is passed on, never "no data"', async () => {
    const { adapter, read } = setUp({ nights: ['2026-12-27'] })
    adapter.readDailySteps.mockRejectedValue(new Error('failed'))
    await expect(read()).rejects.toThrow()
  })
})

describe('the delete protection changes during the reading', () => {
  const open: HealthImportFloor = { canReadHealth: true, healthImportSince: null }

  // The first lookup and the last one work: only the one for steps doesn't.
  it.each<[string, () => Promise<HealthImportFloor>]>([
    ['fails', () => Promise.reject(new Error('failed'))],
    ['holds back', async () => ({ canReadHealth: false, reason: 'offline' })],
  ])('the lookup for one item %s: rejects, never "no data"', async (_name, lookUpSteps) => {
    const floor = jest.fn(async (): Promise<HealthImportFloor> => open).mockImplementationOnce(async () => open).mockImplementationOnce(lookUpSteps)
    await expect(setUp({ steps: { '2026-12-26': 6000 }, nights: ['2026-12-27'], floor }).read()).rejects.toThrow()
  })

  it('health information is deleted while steps are read: the day from before is not in the answer', async () => {
    let current = open
    const { adapter, read } = setUp({ steps: { '2026-12-10': 6000 }, floor: async () => current })
    const readSteps = adapter.readDailySteps.getMockImplementation()!
    adapter.readDailySteps.mockImplementationOnce(async (range) => {
      current = { canReadHealth: true, healthImportSince: new Date(2026, 11, 22, 9, 0).toISOString() }
      return readSteps(range)
    })
    expect(await read()).toEqual({ steps: { kind: 'nothingYet' }, sleep: { kind: 'nothingYet' } })
  })

  it('it never stands still: rejects, and does not read for ever', async () => {
    let minute = 0
    const { adapter, read } = setUp({ steps: { '2026-12-26': 6000 }, floor: async () => ({ canReadHealth: true, healthImportSince: new Date(2026, 11, 22, 9, (minute += 1)).toISOString() }) })
    await expect(read()).rejects.toThrow()
    expect(adapter.readDailySteps.mock.calls.length).toBeLessThanOrEqual(3)
  })
})

describe('after "Delete my health information"', () => {
  it('5 days ago, older data only: "nothing yet", because we do not read what is before it', async () => {
    const { read } = setUp({ steps: { '2026-12-10': 6000 }, nights: ['2026-12-10'], floor: erasedAt(new Date(2026, 11, 22, 9, 0)) })
    expect(await read()).toEqual({ steps: { kind: 'nothingYet' }, sleep: { kind: 'nothingYet' } })
  })

  it('5 days ago, and new data since', async () => {
    const { read } = setUp({ steps: { '2026-12-26': 6000 }, floor: erasedAt(new Date(2026, 11, 22, 9, 0)) })
    expect(await read()).toEqual({ steps: { kind: 'latest', day: '2026-12-26' }, sleep: { kind: 'nothingYet' } })
  })

  it('before the 30 days that are read: "No data found" is true again', async () => {
    const { read } = setUp({ floor: erasedAt(new Date(2026, 10, 20, 9, 0)) })
    expect(await read()).toEqual({ steps: { kind: 'nothingRecent' }, sleep: { kind: 'nothingRecent' } })
  })

  it('iPhone: wheelchair is not read again; height, birth year and sex are', async () => {
    const profile = { heightCm: 170, birthYear: 1970, sex: 'male', wheelchair: true } as const
    const { read } = setUp({ items: everyItem, profile, floor: erasedAt(new Date(2026, 11, 22, 9, 0)) })
    expect(await read()).toMatchObject({ height: { kind: 'found' }, birthYear: { kind: 'found' }, sex: { kind: 'found' }, wheelchair: { kind: 'nothingYet' } })
  })

  it.each([
    ['held back from the start', [false]],
    // The reader then answers "no data", which would be untrue.
    ['held back while reading', [true, false]],
  ])('%s: rejects', async (_name, answers) => {
    let call = 0
    const floor = async (): Promise<HealthImportFloor> =>
      (answers[Math.min(call++, answers.length - 1)] ?? false) ? { canReadHealth: true, healthImportSince: null } : { canReadHealth: false, reason: 'offline' }
    await expect(setUp({ floor }).read()).rejects.toThrow()
  })
})
