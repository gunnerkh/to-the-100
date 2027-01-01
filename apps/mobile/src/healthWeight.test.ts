import { calculateScore } from '@tothe100/core-scoring'
import type { DailyWeight, HealthAdapter, LocalDayRange } from '@tothe100/platform-health'
import { createHealthWeightRepository, eraseHealthData, readHealthEraseCount, type HealthWeightRepository, type SqlDatabase } from '@tothe100/platform-storage'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { checkInScoringInputFor } from './checkInScore'
import { createHealthWeightService } from './healthWeight'
import { emptyAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { hasLowWeight } from './setupAnswers'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { weeklyScoringSources } from './weeklyReviewScore'

// The weight from the health app, from the reading to the score (architecture 5.3.4, H4; Dr. Fatima, 27 Dec 2026, section 5).

const now = new Date(2026, 11, 27, 10)
const today = '2026-12-27'
const allowed: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
const closed: HealthImportFloor = { canReadHealth: false, reason: 'offline' }

const weightOn = (date: string, kilograms: number): DailyWeight => ({ date, measuredAt: new Date(`${date}T08:00:00`), kilograms, sourceId: 'scale' })

let db: SqlDatabase
let repository: HealthWeightRepository
const saved = async () => (await repository.load()).weights

const setUp = (platform: 'ios' | 'android' = 'ios') => {
  const phone = { weights: [] as DailyWeight[], isAllowed: (platform === 'ios' ? null : true) as boolean | null, floor: allowed as HealthImportFloor, consent: true }
  const readWeights = jest.fn(async ({ dateKeys }: LocalDayRange) => phone.weights.filter(({ date }) => dateKeys.includes(date)))
  const canReadWeights = jest.fn(async () => phone.isAllowed)
  const adapter: HealthAdapter = { ...createFakeHealthAdapter(platform), canReadWeights, readWeights }
  const { requestPermissions } = adapter
  const readFloor = jest.fn(async () => phone.floor)
  const hasHealthConsent = jest.fn(async () => phone.consent)
  const onChanged = jest.fn()
  let ids = 0
  const service = createHealthWeightService({
    gate: (inner) => inner,
    adapter,
    readFloor,
    hasHealthConsent,
    readHealthEraseCount: () => readHealthEraseCount(db),
    repository,
    now: () => now,
    newId: () => `w-${(ids += 1)}`,
    deviceId: 'phone-a',
    onChanged,
  })
  const { readLatest } = service
  const read = async () => (await readLatest({ arePastDaysSaved: true, mayRead: true })).isChanged
  return { phone, service, readLatest, readFloor, hasHealthConsent, canReadWeights, readWeights, requestPermissions, onChanged, read }
}

beforeEach(async () => {
  db = await openAgreedDatabase()
  repository = createHealthWeightRepository(db)
})

describe('readLatest', () => {
  it('saves the newest weight, tells the app, and never asks for a permission', async () => {
    const { phone, read, onChanged, requestPermissions } = setUp()
    phone.weights = [weightOn('2026-12-01', 72), weightOn('2026-12-20', 71.44)]
    expect(await read()).toBe(true)
    expect(await saved()).toEqual([{ day: '2026-12-20', kg: 71.4 }])
    expect(await read()).toBe(false)
    expect(onChanged).toHaveBeenCalledTimes(1)
    expect(requestPermissions).not.toHaveBeenCalled()
  })

  it('reads nothing with health information off, and saves nothing when it was turned off meanwhile', async () => {
    const { phone, read, readWeights } = setUp()
    phone.weights = [weightOn('2026-12-20', 71)]
    phone.consent = false
    expect(await read()).toBe(false)
    expect(readWeights).not.toHaveBeenCalled()
    phone.consent = true
    readWeights.mockImplementationOnce(async () => {
      phone.consent = false
      return phone.weights
    })
    expect(await read()).toBe(false)
    expect(await saved()).toEqual([])
  })

  it('turned off while the permission is checked: the health app is not asked for a weight', async () => {
    const { phone, read, canReadWeights, readWeights } = setUp()
    phone.weights = [weightOn('2026-12-20', 71)]
    let answer = (_isAllowed: null) => undefined as void
    canReadWeights.mockImplementationOnce(() => new Promise((resolve) => void (answer = resolve)))
    const reading = read()
    while (canReadWeights.mock.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 0))
    phone.consent = false
    answer(null)
    expect(await reading).toBe(false)
    expect(readWeights).not.toHaveBeenCalled()
  })

  it('turned off while the import floor is read, right before the weights: the health app is not asked either', async () => {
    const { phone, read, readFloor, canReadWeights, readWeights } = setUp()
    phone.weights = [weightOn('2026-12-20', 71)]
    canReadWeights.mockImplementationOnce(async () => {
      readFloor.mockImplementationOnce(async () => {
        phone.consent = false
        return phone.floor
      })
      return null
    })
    expect(await read()).toBe(false)
    expect(readWeights).not.toHaveBeenCalled()
  })

  it.each(['the agreement', 'the import floor'] as const)('Android: %s can\'t be read right before the weights: that is no empty health app, so the saved weight stays', async (failing) => {
    const { phone, read, readFloor, hasHealthConsent, canReadWeights, readWeights } = setUp('android')
    phone.weights = [weightOn('2026-12-20', 71)]
    await read()
    readWeights.mockClear()
    canReadWeights.mockImplementationOnce(async () => {
      const check = failing === 'the agreement' ? hasHealthConsent : readFloor
      check.mockRejectedValueOnce(new Error('db'))
      return true
    })
    expect(await read()).toBe(false)
    expect(readWeights).not.toHaveBeenCalled()
    expect(await saved()).toEqual([{ day: '2026-12-20', kg: 71 }])
  })

  it.each(['ios', 'android'] as const)('%s: a closed floor deletes nothing', async (platform) => {
    const { phone, read, readWeights } = setUp(platform)
    phone.weights = [weightOn('2026-12-10', 72), weightOn('2026-12-20', 71)]
    await read()
    phone.floor = closed
    expect(await read()).toBe(false)
    // It closes during the reading.
    phone.floor = allowed
    readWeights.mockImplementationOnce(async () => {
      phone.floor = closed
      return []
    })
    expect(await read()).toBe(false)
    expect(await saved()).toEqual([{ day: '2026-12-20', kg: 71 }])
  })

  it('Android: without the permission nothing is read; a failed reading changes nothing; allowed and empty means deleted', async () => {
    const { phone, read, readWeights } = setUp('android')
    phone.weights = [weightOn('2026-12-20', 71)]
    await read()
    phone.weights = []
    phone.isAllowed = false
    readWeights.mockClear()
    expect(await read()).toBe(false)
    expect(readWeights).not.toHaveBeenCalled()
    phone.isAllowed = true
    readWeights.mockRejectedValueOnce(new Error('SecurityException'))
    expect(await read()).toBe(false)
    expect(await saved()).toHaveLength(1)
    expect(await read()).toBe(true)
    expect(await saved()).toEqual([])
  })

  it('iPhone: an only weight deleted in Apple Health stays; with another one left it goes', async () => {
    const { phone, read, readLatest } = setUp()
    phone.weights = [weightOn('2026-12-20', 71)]
    await read()
    phone.weights = []
    expect(await read()).toBe(false)
    phone.weights = [weightOn('2026-12-05', 73)]
    expect(await readLatest({ arePastDaysSaved: true, mayRead: true })).toEqual({ isChanged: true, goneDays: ['2026-12-20'] })
    expect(await saved()).toEqual([{ day: '2026-12-05', kg: 73 }])
  })

  it('reads as far back as a weight counts on iPhone, and 30 days on Android: an older saved one stays', async () => {
    const ios = setUp()
    await ios.read()
    expect(ios.readWeights.mock.calls[0]![0].dateKeys[0]).toBe('2026-09-28')
    const { phone, read, readWeights } = setUp('android')
    await repository.settleReading({ weights: [{ day: '2026-11-27', kg: 70 }], fromDay: '2026-11-20', toDay: today, isAllowed: true }, { today, arePastDaysSaved: true, updatedAt: 't', newId: () => 'old' })
    phone.weights = []
    expect(await read()).toBe(false)
    expect(readWeights.mock.calls[0]![0].dateKeys).toHaveLength(30)
    expect(await saved()).toEqual([{ day: '2026-11-27', kg: 70 }])
  })

  it('after "Delete my health information" no weight from before it comes back', async () => {
    const { phone, read } = setUp('android')
    phone.weights = [weightOn('2026-12-20', 71), weightOn('2026-12-26', 70)]
    await read()
    const at = new Date(2026, 11, 26, 12).toISOString()
    await eraseHealthData(db, { at, serverErasePending: false })
    phone.floor = { canReadHealth: true, healthImportSince: at }
    expect(await read()).toBe(false)
    expect(await saved()).toEqual([])
  })
})

// RF-279: the real weight stays next to one that was saved before its own day, up to day 90 after that day.
describe('a weight with a wrong date', () => {
  const add = (day: string, kg: number, isDateWrong: boolean) =>
    db.run('INSERT INTO health_daily (id, day, weight_kg, date_was_wrong, updated_at) VALUES (?, ?, ?, ?, ?)', [day, day, kg, isDateWrong ? 1 : 0, `${day}T09:00:00.000Z`])
  const seed = async (wrongDay: string) => {
    await add(wrongDay, 80, true)
    await add('2026-09-20', 48, false)
  }
  const days = async () => (await saved()).map(({ day }) => day)

  it.each<[string, (phone: ReturnType<typeof setUp>['phone'], readWeights: ReturnType<typeof setUp>['readWeights']) => void]>([
    ['without the permission', (phone) => void (phone.isAllowed = false)],
    ['with a closed floor', (phone) => void (phone.floor = closed)],
    ['when the reading fails', (_phone, readWeights) => void readWeights.mockRejectedValue(new Error('SecurityException'))],
  ])('%s: both on day 90, only the newest on day 91, and nothing is taken for deleted', async (_name, block) => {
    const { phone, read, readLatest, readWeights, onChanged } = setUp('android')
    block(phone, readWeights)
    // Day 90 is today.
    await seed('2026-09-28')
    expect(await read()).toBe(false)
    expect(await days()).toEqual(['2026-09-28', '2026-09-20'])
    await db.run("UPDATE health_daily SET day = '2026-09-27' WHERE day = '2026-09-28'")
    expect(await readLatest({ arePastDaysSaved: true, mayRead: true })).toEqual({ isChanged: true, goneDays: [] })
    expect(await days()).toEqual(['2026-09-27'])
    expect(onChanged).toHaveBeenCalledTimes(1)
  })

  it('the health app was never connected: it is not asked, not even for permission, and the older one still goes', async () => {
    const { phone, readLatest, readFloor, canReadWeights, readWeights } = setUp('android')
    phone.weights = [weightOn(today, 70)]
    await seed('2026-09-27')
    expect(await readLatest({ arePastDaysSaved: true, mayRead: false })).toEqual({ isChanged: true, goneDays: [] })
    expect(await days()).toEqual(['2026-09-27'])
    for (const ask of [readFloor, canReadWeights, readWeights]) expect(ask).not.toHaveBeenCalled()
  })

  it('nothing is cleared with health information off', async () => {
    const { phone, read } = setUp('android')
    phone.consent = false
    await seed('2026-09-27')
    expect(await read()).toBe(false)
    expect(await days()).toHaveLength(2)
  })

  it('the protection stays on after its day has come: the clock was ahead, and the low weight is real', async () => {
    await add(today, 80, true)
    await add('2026-12-26', 48, false)
    const { phone, read } = setUp()
    phone.weights = [weightOn(today, 80), weightOn('2026-12-26', 48)]
    expect(await read()).toBe(false)
    const answers = { ...emptyAnswers, profile: { ...emptyAnswers.profile, birthYear: 1970, heightCm: 170 } }
    expect(hasLowWeight(answers, { periodic: [], healthWeights: await saved(), setupDay: null, now })).toBe(true)
  })
})

// RF-286: here the protection counts both saved weights, and none that is gone (compliance 6.3). A weight without a yes, typed for
// the same day as the low one or a later one, ends that, even while the low one is still saved.
it.each([
  ['emptied after day 90', async () => '2027-04-06'],
  ['deleted in our app', async () => {
    await repository.deleteWeight('2027-01-04', { updatedAt: '2027-04-05T13:00:00.000Z' })
    return '2027-04-05'
  }],
])('both weights have a wrong date: the protection is on as long as the low one is saved, and off once it is %s', async (_name, end) => {
  const add = (day: string, kg: number) => db.run('INSERT INTO health_daily (id, day, weight_kg, date_was_wrong, updated_at) VALUES (?, ?, ?, 1, ?)', [day, day, kg, `${day}T09:00:00.000Z`])
  await add('2027-01-05', 80)
  await add('2027-01-04', 48)
  const answers = { ...emptyAnswers, profile: { ...emptyAnswers.profile, birthYear: 1970, heightCm: 170 } }
  const periodic = [{ answerType: 'weight' as const, answeredOn: '2026-12-01', value: 80, itemAnswers: null }]
  const on = async (day: string) => {
    await repository.settleReading(null, { today: day, arePastDaysSaved: true, updatedAt: `${day}T12:00:00.000Z`, newId: () => 'none', deviceId: 'phone-a' })
    return { isLow: hasLowWeight(answers, { periodic, healthWeights: await saved(), setupDay: null, now: new Date(`${day}T12:00:00`) }), kept: (await saved()).map(({ kg }) => kg) }
  }
  expect(await on('2027-04-05')).toEqual({ isLow: true, kept: [80, 48] })
  expect(await on(await end())).toEqual({ isLow: false, kept: [80] })
})

// RF-286: before its day a weight with a wrong date counts for the protection, never for the score.
it('the clock was ahead and is right again: the next reading marks the weight, tells the app, and the protection is on before its day', async () => {
  const { read, onChanged } = setUp()
  await repository.settleReading(
    { weights: [{ day: '2027-03-01', kg: 48 }], fromDay: '2027-02-01', toDay: '2027-03-01', isAllowed: null },
    { today: '2027-03-01', arePastDaysSaved: true, updatedAt: '2027-03-01T09:00:00.000Z', newId: () => 'ahead', deviceId: 'phone-a' },
  )
  expect(await read()).toBe(true)
  expect(onChanged).toHaveBeenCalledTimes(1)
  expect(await saved()).toEqual([{ day: '2027-03-01', kg: 48, dateWasWrong: true }])
  const answers = { ...emptyAnswers, profile: { ...emptyAnswers.profile, birthYear: 1970, heightCm: 170, weightKg: 80 } }
  expect(hasLowWeight(answers, { periodic: [], healthWeights: await saved(), setupDay: '2026-12-01', now })).toBe(true)
  const weekly = weeklyScoringSources({ weeks: [], periodic: [], healthWeights: await saved() }, today, 170)
  const input = checkInScoringInputFor(answers, [], { now, country: '', dateKeys: [today], setupDay: null, health: null, weekly })
  expect(calculateScore(input).pillars.find(({ id }) => id === 'body')?.measured).toBe(false)
  expect(await read()).toBe(false)
})

describe('deleteWeight', () => {
  it('the same day never comes back, and the app is told', async () => {
    const { phone, service, read, onChanged } = setUp()
    phone.weights = [weightOn('2026-12-20', 71)]
    await read()
    expect(await service.deleteWeight('2026-12-20')).toBe(true)
    expect(await service.deleteWeight('2026-12-20')).toBe(false)
    phone.weights = [weightOn('2026-12-20', 69)]
    expect(await read()).toBe(false)
    expect(onChanged).toHaveBeenCalledTimes(2)
  })
})

describe('what it is used for', () => {
  const person = { ...emptyAnswers, profile: { ...emptyAnswers.profile, birthYear: 1970, heightCm: 170 } }
  const typed = (answeredOn: string, value: number) => ({ id: 'p', answerType: 'weight' as const, answeredOn, value, itemAnswers: null, updatedAt: 't' })
  const bodyOn = (day: string, healthWeights: { day: string; kg: number }[], periodic: ReturnType<typeof typed>[] = []) => {
    const weekly = weeklyScoringSources({ weeks: [], periodic, healthWeights }, day, 170)
    const input = checkInScoringInputFor(person, [], { now, country: '', dateKeys: [day], setupDay: null, health: null, weekly })
    return calculateScore(input).pillars.find(({ id }) => id === 'body')?.measured
  }

  it('gives Body for 90 days, and on a past day only from its own day on', () => {
    const weights = [{ day: '2026-09-28', kg: 65 }]
    expect(bodyOn('2026-12-27', weights)).toBe(true)
    expect(bodyOn('2026-12-28', weights)).toBe(false)
    expect(bodyOn('2026-09-27', weights)).toBe(false)
  })

  it('missed past days keep Body: the older weight goes only after they were saved', async () => {
    const { phone, readLatest } = setUp()
    phone.weights = [weightOn('2026-12-10', 65)]
    await readLatest({ arePastDaysSaved: true, mayRead: true })
    phone.weights = [weightOn('2026-12-10', 65), weightOn('2026-12-27', 64)]
    await readLatest({ arePastDaysSaved: false, mayRead: true })
    expect(bodyOn('2026-12-24', await saved())).toBe(true)
    await readLatest({ arePastDaysSaved: true, mayRead: true })
    expect(bodyOn('2026-12-24', await saved())).toBe(false)
    expect(bodyOn(today, await saved())).toBe(true)
  })

  // RF-277: the clock was ahead when the scale's first weight was copied, and is right again.
  it('the low-weight protection switches on after the real lower weight arrives, next to a weight of a later day', async () => {
    const { phone, readLatest } = setUp()
    await repository.settleReading(
      { weights: [{ day: '2027-03-01', kg: 80 }], fromDay: '2027-02-01', toDay: '2027-03-01', isAllowed: null },
      { today: '2027-03-01', arePastDaysSaved: true, updatedAt: '2027-03-01T09:00:00.000Z', newId: () => 'ahead', deviceId: 'phone-a' },
    )
    const isLow = async () => hasLowWeight({ ...person, profile: { ...person.profile, weightKg: 80 } }, { periodic: [], healthWeights: await saved(), setupDay: '2026-12-01', now })
    expect(await isLow()).toBe(false)
    phone.weights = [weightOn(today, 48)]
    await readLatest({ arePastDaysSaved: true, mayRead: true })
    expect(await isLow()).toBe(true)
    expect(bodyOn(today, await saved())).toBe(true)
  })

  it('the low-weight protection reads it, however old; the newest day wins, and typed wins on the same day', () => {
    const isLow = (healthWeights: { day: string; kg: number }[], periodic: ReturnType<typeof typed>[] = [], setupDay: string | null = null, setupKg: number | null = null) =>
      hasLowWeight({ ...person, profile: { ...person.profile, weightKg: setupKg } }, { periodic, healthWeights, setupDay, now })
    const low = { day: '2025-01-10', kg: 48 }
    expect(isLow([low])).toBe(true)
    expect(isLow([low], [typed('2025-01-09', 68)])).toBe(true)
    expect(isLow([low], [typed('2025-01-10', 68)])).toBe(false)
    expect(isLow([low], [], '2025-01-10', 68)).toBe(false)
    expect(isLow([low], [], '2025-01-09', 68)).toBe(true)
    expect(isLow([low], [], null, 68)).toBe(true)
    expect(isLow([{ day: '2025-01-10', kg: 68 }], [typed('2025-01-10', 48)], '2025-01-10', 68)).toBe(true)
  })
})
