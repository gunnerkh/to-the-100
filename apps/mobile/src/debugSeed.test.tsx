import { render, screen, waitFor } from '@testing-library/react-native'
import { createHealthNumbersRepository } from '@tothe100/platform-storage'
import { Text as MockText } from 'react-native'
import { historyFromSetup } from './reviewDays'
import SeedHomeRoute from './app/debug/seed-home'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugSeedScreen, HomeScreen } from './components'
import { saveAppSeedHealthWeights, saveAppSeedReadings } from './debugSeedServices'
import {
  appSeedFlags,
  isDebugSeedEnabled,
  isSeedScenarioName,
  seedClockOffsetMs,
  seedHealthWeightsFor,
  seedOnboardingFinishFor,
  seedReadingsFor,
  seedRecordsFor,
  seedScenarios,
  type SeedScenarioName,
} from './debugSeed'
import { createDevClock, withDevClock, type DevClockStorage } from './devClock'
import { storeSyncedHealthYes } from './healthConsentTestHarness'
import { useWeeklyReview } from './hooks'
import { notBuiltTargetTestID } from './notBuiltTarget'
import { parseAnswers } from './onboardingAnswers'
import { openAppCheckInStore, openAppQuitPlanStore, openAppSync } from './onboardingServices'
import { openTestDatabase } from './sync/testDatabase'
import {
  checkInDaysIn,
  emptyLocalState,
  firstReviewDayFor,
  isFirstReview,
  monthlyDueFor,
  otherDaysFor,
  quarterlyDueFor,
  reviewWeekFor,
} from './weeklyReview'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// The seed link (tothe100://debug/seed-home?scenario=...) writes test data, so it must do nothing in a release
// build. Two guards, both checked here: `__DEV__` and the build-time flag EXPO_PUBLIC_E2E_SEED=1.

// The link's scenario; a test may change it.
let mockScenario = 'sixAreas'
jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => <MockText testID="test.redirect">{href}</MockText>,
  useLocalSearchParams: () => ({ scenario: mockScenario }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), push: jest.fn() }),
}))

// The real store opens the encrypted database; in these tests it must never be reached at all.
jest.mock('./onboardingServices', () => ({ appReadingChanges: { notify: jest.fn() }, openAppCheckInStore: jest.fn(), openAppDatabase: jest.fn(), openAppQuitPlanStore: jest.fn(), openAppSync: jest.fn() }))
// Row IDs of the seeded weights: native too.
let mockIds = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `00000000-0000-4000-8000-${String((mockIds += 1)).padStart(12, '0')}` }))
// The dev clock's key-value file is native; the route test must not open it either.
jest.mock('expo-sqlite/kv-store', () => ({
  SQLiteStorage: jest.fn(() => {
    throw new Error('the dev clock storage was opened')
  }),
}))

type DevGlobal = { __DEV__: boolean }
const devGlobal = globalThis as unknown as DevGlobal
const originalDev = devGlobal.__DEV__
const originalFlag = process.env.EXPO_PUBLIC_E2E_SEED

const setBuild = (isDev: boolean, flag: string | undefined) => {
  devGlobal.__DEV__ = isDev
  if (flag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = flag
}

afterEach(() => {
  mockScenario = 'sixAreas'
  devGlobal.__DEV__ = originalDev
  if (originalFlag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = originalFlag
  jest.mocked(openAppCheckInStore).mockReset()
  jest.mocked(openAppQuitPlanStore).mockReset()
  jest.mocked(openAppSync).mockReset()
})

describe('seed link guard', () => {
  it.each([
    [false, '1', false],
    [false, undefined, false],
    [true, undefined, false],
    [true, '', false],
    [true, 'true', false],
    [true, '1', true],
  ])('__DEV__ %s and EXPO_PUBLIC_E2E_SEED %s: enabled %s', (isDev, seedFlag, expected) => {
    expect(isDebugSeedEnabled({ isDev, seedFlag })).toBe(expected)
  })

  it('reads __DEV__ and the build-time flag', () => {
    setBuild(false, '1')
    expect(appSeedFlags()).toEqual({ isDev: false, seedFlag: '1' })
    setBuild(true, '1')
    expect(appSeedFlags()).toEqual({ isDev: true, seedFlag: '1' })
  })

  it.each([
    ['a release build, even with the flag', false, '1'],
    ['a development build without the flag', true, undefined],
  ])('in %s the link only goes Home and never opens the store', async (_name, isDev, flag) => {
    setBuild(isDev, flag)
    const { Providers, store } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <SeedHomeRoute />
      </Providers>,
    )
    expect(screen.getByTestId('test.redirect')).toHaveTextContent('/')
    expect(screen.queryByTestId('debug.seed')).toBeNull()
    expect(openAppCheckInStore).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
  })

  // The Home and weekly review trend scenarios write check-ins, move onboarding and write score rows (the weekly review
  // ones move the clock too): none of it may happen without the gate. The check-in store (and its score snapshot store) is never opened, and the dev clock's file is never opened either
  // (its mock above throws).
  it.each([
    ['trendUp', false, '1'],
    ['trendUp', true, undefined],
    ['trendDown', false, '1'],
    ['trendDown', true, ''],
    ['trendDownAreas', false, '1'],
    ['trendDownAreas', true, undefined],
    ['trendWaiting', false, '1'],
    ['trendWaiting', true, 'true'],
    ['trendOldConfig', false, '1'],
    ['trendOldConfig', true, undefined],
    ['reviewDayTrendDown', false, '1'],
    ['reviewDayTrendDown', true, undefined],
    ['reviewDayAreaAdded', false, '1'],
    ['reviewDayAreaAdded', true, ''],
    ['healthWeights', false, '1'],
    ['healthWeights', true, undefined],
    ['bloodPressureImported', false, '1'],
    ['bloodPressureImported', true, undefined],
    ['bloodPressureElsewhere', false, '1'],
    ['bloodPressureHighToday', false, '1'],
    ['bloodPressureHighToday', true, undefined],
  ])('%s with __DEV__ %s and EXPO_PUBLIC_E2E_SEED %p only goes Home and writes nothing', async (scenario, isDev, flag) => {
    setBuild(isDev, flag)
    mockScenario = scenario
    expect(isSeedScenarioName(scenario)).toBe(true)
    const snapshotSave = jest.fn()
    const { Providers, store, repository } = setUpCheckIn({ consent: false })
    store.scoreSnapshots = {
      save: snapshotSave,
      rowFor: jest.fn(),
      latestRow: jest.fn(async () => null),
      saveShown: jest.fn(),
      remove: jest.fn(),
      isOwnRow: jest.fn(),
      scoresBetween: jest.fn(),
      requestFirstPull: jest.fn(),
      earliestDay: jest.fn(),
      eraseFloorDay: jest.fn(),
      hasFinishedFirstPull: jest.fn(),
      onFirstPullFinished: jest.fn(),
      pastDaysFloor: jest.fn(),
      noteAnswers: jest.fn(),
      keepStoredChanges: jest.fn(),
      answeredDays: jest.fn(async () => []),
      clearedNights: jest.fn(),
      clearChanges: jest.fn(),
      isBehindSetupCopy: jest.fn(),
      isWeightDeletionWaiting: jest.fn(),
    }
    const answersBefore = repository.state?.answers
    const completedBefore = repository.state?.completedAt
    await render(
      <Providers>
        <SeedHomeRoute />
      </Providers>,
    )
    expect(screen.getByTestId('test.redirect')).toHaveTextContent('/')
    expect(screen.queryByTestId('debug.seed')).toBeNull()
    expect(openAppCheckInStore).not.toHaveBeenCalled()
    expect(openAppQuitPlanStore).not.toHaveBeenCalled()
    expect(openAppSync).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
    expect(snapshotSave).not.toHaveBeenCalled()
    expect(repository.state?.answers).toBe(answersBefore)
    expect(repository.state?.completedAt).toBe(completedBefore)
    expect(repository.consents.filter((consent) => consent.granted)).toEqual([])
  })

  it('in a development build with the flag it shows the seed screen', async () => {
    setBuild(true, '1')
    jest.mocked(openAppCheckInStore).mockReturnValue(new Promise(() => undefined))
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <SeedHomeRoute />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.seed')).toBeTruthy()
    expect(screen.queryByTestId('test.redirect')).toBeNull()
  })
})

describe('seed scenarios', () => {
  // Monday 30 November 2026, 15:00 (the harness clock).
  const now = new Date(2026, 10, 30, 15, 0)

  it('sixAreas: sleep on the last 4 mornings, food on the last 3 days, nothing done', () => {
    const records = seedRecordsFor('sixAreas', '2026-11-30', now)
    expect(records.map((record) => record.day)).toEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'])
    expect(records.map((record) => record.answers.goodGroups !== undefined)).toEqual([false, true, true, true])
    expect(records[0]?.answers.sleepStart).toBe(new Date(2026, 10, 26, 23, 0).toISOString())
    expect(records[0]?.answers.sleepEnd).toBe(new Date(2026, 10, 27, 7, 0).toISOString())
    expect(records.every((record) => record.doneAt === null)).toBe(true)
  })

  it('knows only its own scenario names', () => {
    expect(isSeedScenarioName('sixAreas')).toBe(true)
    expect(isSeedScenarioName('toString')).toBe(false)
    expect(isSeedScenarioName(undefined)).toBe(false)
  })

  it('sixAreas takes Home from no score to the number, through the real check-in state', async () => {
    const { Providers, store } = setUpCheckIn({ consent: false })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="sixAreas" openCheckInStore={async () => store} onFinished={onFinished} />
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(store.records).toHaveLength(4)
    const card = await screen.findByTestId('home.score.state.number')
    expect(card.props.accessibilityLabel).toMatch(/^Your score: ([1-9]|[1-9][0-9]|100) out of 100\. .+ 6 of 11 areas measured\.$/)
  })

  it('checkInDone: today is done on Home', async () => {
    const { Providers, store } = setUpCheckIn({ consent: false })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="checkInDone" openCheckInStore={async () => store} onFinished={onFinished} />
        <HomeScreen onOpen={jest.fn()} />
      </Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalled())
    expect(await screen.findByTestId('home.today.checkInDone')).toBeTruthy()
    expect(screen.getByTestId('home.today.checkInRow').props.accessibilityLabel).toBe('Check-in, done. Change answers')
  })

  it('an unknown scenario writes nothing and says so', async () => {
    const { Providers, store } = setUpCheckIn({ consent: false })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="everything" openCheckInStore={async () => store} onFinished={onFinished} />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.seed.state.unknownScenario')).toBeTruthy()
    expect(screen.getByText('Unknown scenario')).toBeTruthy()
    expect(screen.queryByTestId('debug.seed.state.error')).toBeNull()
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
  })

  // `tobacco: null`: with the quit plan provider, as in the app (it reads nothing before onboarding is finished).
  it.each([
    ['without', undefined],
    ['with', null],
  ] as const)('before onboarding is finished (%s the quit plan provider) it writes nothing and says to finish onboarding first', async (_name, tobacco) => {
    const { Providers, store, repository } = setUpCheckIn({ consent: true, completedAt: null, tobacco })
    const answersBefore = repository.state?.answers
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="sixAreas" openCheckInStore={async () => store} onFinished={onFinished} />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.seed.state.notOnboarded')).toBeTruthy()
    expect(screen.getByText('Finish onboarding first')).toBeTruthy()
    expect(screen.queryByTestId('debug.seed.state.error')).toBeNull()
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
    expect(repository.state?.answers).toBe(answersBefore)
  })

  it('a failed seed logs the cause in a development build and shows the error state', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { Providers, store } = setUpCheckIn({ consent: false })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen
          scenario="sixAreas"
          openCheckInStore={async () => {
            throw new Error('store closed')
          }}
          onFinished={onFinished}
        />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[debug seed] sixAreas failed: '))
    expect(warn.mock.calls.flat().join(' ')).toContain('store closed')
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
    warn.mockRestore()
  })
})

const memoryStorage = (initial: string | null = null): DevClockStorage & { value: string | null } => {
  const storage = {
    value: initial,
    read: () => storage.value,
    write: (value: string | null) => {
      storage.value = value
    },
  }
  return storage
}

describe('dev clock (reviewDay seed)', () => {
  const realNow = new Date(2026, 11, 1, 15, 0)
  const dayMs = 24 * 60 * 60 * 1000

  it('adds the stored offset to the real time, and keeps a new offset for the next launch', () => {
    const storage = memoryStorage(String(2 * dayMs))
    const clock = createDevClock({ storage, realNow: () => realNow })
    expect(clock.now()).toEqual(new Date(2026, 11, 3, 15, 0))
    clock.setOffsetMs(dayMs)
    expect(storage.value).toBe(String(dayMs))
    expect(createDevClock({ storage, realNow: () => realNow }).now()).toEqual(new Date(2026, 11, 2, 15, 0))
    clock.setOffsetMs(0)
    expect(storage.value).toBeNull()
    expect(clock.now()).toEqual(realNow)
  })

  it.each([['garbage'], ['1.5'], ['']])('a stored value %p is no offset', (stored) => {
    expect(createDevClock({ storage: memoryStorage(stored), realNow: () => realNow }).now()).toEqual(realNow)
  })

  it('storage that cannot be read is no offset', () => {
    const storage = { read: () => { throw new Error('locked') }, write: () => undefined }
    expect(createDevClock({ storage, realNow: () => realNow }).offsetMs()).toBe(0)
  })

  it('replaces the services clock only in a development build with the seed flag', () => {
    const services = { now: () => realNow, timeZone: 'Europe/London' }
    const clock = createDevClock({ storage: memoryStorage(String(dayMs)), realNow: () => realNow })
    expect(withDevClock(services, { isDev: false, seedFlag: '1' }, clock)).toBe(services)
    expect(withDevClock(services, { isDev: true, seedFlag: undefined }, clock)).toBe(services)
    const dev = withDevClock(services, { isDev: true, seedFlag: '1' }, clock)
    expect(dev.now()).toEqual(new Date(2026, 11, 2, 15, 0))
    expect(dev.timeZone).toBe('Europe/London')
  })
})

describe('reviewDay scenario', () => {
  const dayMs = 24 * 60 * 60 * 1000

  // Monday 30 November to Sunday 6 December 2026, 15:00: the clock moves forward to Sunday 6 December.
  it.each([
    [new Date(2026, 10, 30, 15, 0), 6],
    [new Date(2026, 11, 1, 15, 0), 5],
    [new Date(2026, 11, 2, 15, 0), 4],
    [new Date(2026, 11, 3, 15, 0), 3],
    [new Date(2026, 11, 4, 15, 0), 2],
    [new Date(2026, 11, 5, 15, 0), 1],
    [new Date(2026, 11, 6, 15, 0), 0],
    // 02:00 on Monday is still Sunday's check-in day (the day starts at 04:00): no move.
    [new Date(2026, 11, 7, 2, 0), 0],
  ])('from %p the clock moves %p days', (realNow, days) => {
    expect(seedClockOffsetMs('reviewDay', realNow)).toBe(days * dayMs)
  })

  it('keeps the wall-clock time across a daylight saving change', () => {
    // Whatever the test machine's zone: the moved time is the same local time on the Sunday.
    const realNow = new Date(2026, 9, 21, 9, 30)
    const moved = new Date(realNow.getTime() + seedClockOffsetMs('reviewDay', realNow))
    expect([moved.getDay(), moved.getHours(), moved.getMinutes()]).toEqual([0, 9, 30])
  })

  it('other scenarios set the clock back to the real time and keep the onboarding day', () => {
    expect(seedClockOffsetMs('sixAreas', new Date(2026, 11, 1, 15, 0))).toBe(0)
    expect(seedOnboardingFinishFor('sixAreas', '2026-12-06')).toBeNull()
    expect(seedOnboardingFinishFor('reviewDay', '2026-12-06')).toBe(new Date(2026, 10, 30, 12, 0).toISOString())
  })

  it('on a Tuesday: Home offers the first review on the moved Sunday, with other days to fill in', async () => {
    const realNow = new Date(2026, 11, 1, 15, 0)
    const storage = memoryStorage()
    const clock = createDevClock({ storage, realNow: () => realNow })
    // Onboarding finished on the real today, as after a fresh install.
    const harness = await setUpWeeklyReview({ completedAt: realNow.toISOString(), consent: false, services: { now: clock.now } })
    const moveOnboardingFinish = jest.fn(async (completedAt: string) => {
      const state = harness.onboardingRepository.state
      if (!state) throw new Error('no onboarding state')
      harness.onboardingRepository.state = { ...state, completedAt }
    })
    const onFinished = jest.fn()
    await render(
      <harness.Providers>
        <DebugSeedScreen
          scenario="reviewDay"
          openCheckInStore={async () => harness.checkInStore}
          onFinished={onFinished}
          clock={clock}
          moveOnboardingFinish={moveOnboardingFinish}
        />
        <HomeScreen onOpen={jest.fn()} />
      </harness.Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(storage.value).toBe(String(5 * dayMs))
    expect(moveOnboardingFinish).toHaveBeenCalledWith(new Date(2026, 10, 30, 12, 0).toISOString())
    expect(await screen.findByText('Your weekly review is ready · about 1 minute')).toBeTruthy()

    const answers = parseAnswers(harness.onboardingRepository.state?.answers)
    expect(answers.rhythm.reviewDay).toBe('sun')
    expect(answers.alcohol).toBe('yes')
    expect(answers.tobacco.status).toBe('never')
    expect(harness.onboardingRepository.consents.at(-1)?.granted).toBe(true)
    // First review; fewer than 4 check-in days, so "Fill in other days" lists the 6 days before Sunday.
    const week = reviewWeekFor('2026-12-06')
    expect(isFirstReview('2026-12-06', '2026-11-30', historyFromSetup('sun'))).toBe(true)
    expect(harness.checkInStore.records.map((record) => record.day)).toEqual(['2026-12-04', '2026-12-05'])
    expect(checkInDaysIn(week.days, harness.checkInStore.records)).toBe(2)
    expect(
      otherDaysFor({ week, today: '2026-12-06', onboardingDay: '2026-11-30', records: harness.checkInStore.records, isDrinker: true }).map(({ day }) => day),
    ).toEqual(['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01', '2026-11-30'])
    // Nothing answered in the review and no focus yet.
    expect(await harness.repositories.weeklyAnswers.loadWeek(week.weekStart)).toBeNull()
  })

  it('without the dev clock it writes nothing and says so', async () => {
    const { Providers, store } = setUpCheckIn({ consent: false })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="reviewDay" openCheckInStore={async () => store} onFinished={onFinished} />
      </Providers>,
    )
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
  })

  it('a later scenario sets the clock back to the real time', async () => {
    const realNow = new Date(2026, 10, 30, 15, 0)
    const storage = memoryStorage(String(6 * dayMs))
    const clock = createDevClock({ storage, realNow: () => realNow })
    const { Providers, store } = setUpCheckIn({ consent: false, services: { now: clock.now } })
    const onFinished = jest.fn()
    await render(
      <Providers>
        <DebugSeedScreen scenario="sixAreas" openCheckInStore={async () => store} onFinished={onFinished} clock={clock} />
      </Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(storage.value).toBeNull()
    expect(store.records.map((record) => record.day)).toEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'])
  })
})

// MT-WR-08: the monthly weight question needs a user past the first review whose last weight is over 28 days old.
describe('monthlyReviewDue scenarios', () => {
  const dayMs = 24 * 60 * 60 * 1000

  const seed = async (scenario: 'monthlyReviewDue' | 'monthlyReviewDueHideWeight') => {
    // A Tuesday; the clock moves to Sunday 6 December and onboarding to 1 November (35 days before).
    const realNow = new Date(2026, 11, 1, 15, 0)
    const storage = memoryStorage()
    const clock = createDevClock({ storage, realNow: () => realNow })
    const harness = await setUpWeeklyReview({ completedAt: realNow.toISOString(), consent: false, services: { now: clock.now } })
    const moveOnboardingFinish = jest.fn(async (completedAt: string) => {
      const state = harness.onboardingRepository.state
      if (!state) throw new Error('no onboarding state')
      harness.onboardingRepository.state = { ...state, completedAt }
    })
    const onFinished = jest.fn()
    await render(
      <harness.Providers>
        <DebugSeedScreen
          scenario={scenario}
          openCheckInStore={async () => harness.checkInStore}
          onFinished={onFinished}
          clock={clock}
          moveOnboardingFinish={moveOnboardingFinish}
        />
      </harness.Providers>,
    )
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(storage.value).toBe(String(5 * dayMs))
    expect(moveOnboardingFinish).toHaveBeenCalledWith(new Date(2026, 10, 1, 12, 0).toISOString())
    return harness
  }

  it('monthlyReviewDue: past the first review, the weight question due, nothing quarterly, no "Fill in other days"', async () => {
    const harness = await seed('monthlyReviewDue')
    const answers = parseAnswers(harness.onboardingRepository.state?.answers)
    expect(answers.rhythm.reviewDay).toBe('sun')
    expect(answers.profile).toMatchObject({ weightKg: 75, hideWeight: false })
    expect(harness.onboardingRepository.consents.at(-1)?.granted).toBe(true)
    const reviewDay = '2026-12-06'
    const onboardingDay = '2026-11-01'
    expect(isFirstReview(reviewDay, onboardingDay, historyFromSetup('sun'))).toBe(false)
    const periodic = await harness.repositories.periodicAnswers.listAnswers('2020-01-01')
    const monthly = monthlyDueFor({
      isFirstReview: false,
      reviewDay,
      today: reviewDay,
      language: 'en',
      periodic,
      state: emptyLocalState,
      onboardingWeightDay: onboardingDay,
      hasSmartScale: false,
    })
    // Weight only: WHO-5 is off until the licence (WR5).
    expect(monthly).toEqual({ who5: false, weight: true })
    const quarterly = quarterlyDueFor({
      reviewDay,
      today: reviewDay,
      firstReviewDay: firstReviewDayFor(onboardingDay, historyFromSetup('sun')),
      periodic,
      state: emptyLocalState,
      onboardingClosePeopleDay: onboardingDay,
    })
    expect(Object.values(quarterly).some(Boolean)).toBe(false)
    const week = reviewWeekFor(reviewDay)
    expect(harness.checkInStore.records.map((record) => record.day)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(checkInDaysIn(week.days, harness.checkInStore.records)).toBe(5)
  })

  it('monthlyReviewDueHideWeight: the same, with "Hide my weight" on (Persona C)', async () => {
    const harness = await seed('monthlyReviewDueHideWeight')
    expect(parseAnswers(harness.onboardingRepository.state?.answers).profile).toMatchObject({ weightKg: 75, hideWeight: true })
    expect(harness.checkInStore.records).toHaveLength(5)
  })

  it('are seed scenario names like the others', () => {
    expect(isSeedScenarioName('monthlyReviewDue')).toBe(true)
    expect(isSeedScenarioName('monthlyReviewDueHideWeight')).toBe(true)
  })
})

// 2i: Profile's list with two weights from the health app, which no build may read yet (profile-weights-health-app.yaml).
describe('healthWeights scenario', () => {
  const saved = [
    { day: '2026-11-28', kg: 74.6 },
    { day: '2026-11-25', kg: 75.2 },
  ]
  // What Profile's list reads: the weekly review's data, without a restart after the seed.
  const SavedWeights = () => <MockText testID="test.weights">{JSON.stringify(useWeeklyReview().data.healthWeights)}</MockText>

  const seed = async (saveHealthWeights?: typeof saveAppSeedHealthWeights) => {
    // Sunday 29 November 2026. The seed's own writer, on the tables of the test database.
    const harness = await setUpWeeklyReview({ consent: false })
    // The seed stores the "yes" through the onboarding store, which is another one here.
    await storeSyncedHealthYes(harness.db)
    jest.mocked(openAppSync).mockResolvedValue({ healthWeights: harness.repositories.healthWeights, deviceId: 'phone-a' } as unknown as Awaited<ReturnType<typeof openAppSync>>)
    const onFinished = jest.fn()
    await render(
      <harness.Providers>
        <DebugSeedScreen scenario="healthWeights" openCheckInStore={async () => harness.checkInStore} onFinished={onFinished} saveHealthWeights={saveHealthWeights} />
        <SavedWeights />
      </harness.Providers>,
    )
    return { ...harness, onFinished }
  }

  it('two weights next to each other, none from setup, and a drinker without the three answers', async () => {
    const { onFinished, repositories, onboardingRepository } = await seed(saveAppSeedHealthWeights)
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(await repositories.healthWeights.load()).toEqual({ weights: saved, replacedDays: [], deletedDays: [] })
    expect(screen.getByTestId('test.weights')).toHaveTextContent(JSON.stringify(saved))
    const answers = parseAnswers(onboardingRepository.state?.answers)
    expect(answers.profile).toMatchObject({ heightCm: 175, weightKg: null, hideWeight: false })
    expect(answers).toMatchObject({ alcohol: 'yes', drinking: { days: null, usual: null, most: null } })
    expect(onboardingRepository.consents.at(-1)?.granted).toBe(true)
  })

  it('one deleted here stays deleted when the link is opened again', async () => {
    const { onFinished, repositories } = await seed(saveAppSeedHealthWeights)
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    await repositories.healthWeights.deleteWeight('2026-11-28', { updatedAt: 't' })
    await saveAppSeedHealthWeights(seedHealthWeightsFor('healthWeights', '2026-11-29'), '2026-11-29')
    expect((await repositories.healthWeights.load()).weights).toEqual([saved[1]])
  })

  it('without its writer it writes nothing and says so', async () => {
    const { onFinished, repositories } = await seed()
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(onFinished).not.toHaveBeenCalled()
    expect((await repositories.healthWeights.load()).weights).toEqual([])
  })

  it('no other scenario writes weights from the health app', () => {
    const names = Object.keys(seedScenarios) as SeedScenarioName[]
    expect(names.filter((name) => seedHealthWeightsFor(name, '2026-11-29').length > 0)).toEqual(['healthWeights'])
  })
})

// 2b: the pictures of a blood pressure from the health app, which nothing imports yet (health-numbers 6.1 and 7.1).
describe('blood pressure scenarios', () => {
  const now = new Date(2026, 11, 27, 12)
  beforeEach(() => jest.useFakeTimers({ now, doNotFake: ['setImmediate', 'setTimeout', 'nextTick', 'queueMicrotask'] }))
  afterEach(() => jest.useRealTimers())

  const open = async () => {
    const db = await openTestDatabase()
    await storeSyncedHealthYes(db)
    const readings = createHealthNumbersRepository(db)
    jest.mocked(openAppSync).mockResolvedValue({ healthNumbers: readings, deviceId: 'phone-a' } as unknown as Awaited<ReturnType<typeof openAppSync>>)
    const imported = async () => (await readings.listImportedReadings()).map(({ measuredAt, numbers, inTargetRange }) => [new Date(measuredAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }), numbers?.value ?? null, inTargetRange])
    const typed = async () => (await readings.listReadings()).map(({ measuredOn, value }) => [measuredOn, value])
    const deletesToSend = async () =>
      (await db.getAll<{ record: string }>("SELECT record FROM sync_outbox WHERE table_name = 'health_numbers'"))
        .map(({ record }) => JSON.parse(record) as { deleted: boolean; measuredAt: string | null })
        .filter(({ deleted }) => deleted)
        .map(({ measuredAt }) => measuredAt)
    return { deletesToSend, readings, imported, typed, seed: (name: SeedScenarioName) => saveAppSeedReadings(seedReadingsFor(name, '2026-12-27')) }
  }

  it('each writes its own, and takes away only what an earlier link wrote', async () => {
    const { readings, imported, typed, seed } = await open()
    await readings.insertReading({ numberType: 'blood_pressure', value: 120, valueSecondary: 80, unit: 'mmHg', measuredOn: '2026-10-01', inTargetRange: 'yes', source: 'manual' }, { updatedAt: '2026-10-01T10:00:00.000Z', newId: () => 'own' })
    await seed('bloodPressureImported')
    expect(await imported()).toEqual([
      ['27/12/2026, 08:40', 131, null],
      ['19/12/2026, 07:55', 127, 'yes'],
    ])
    expect(await typed()).toEqual([
      ['2026-12-03', 128],
      ['2026-10-01', 120],
    ])
    await seed('bloodPressureElsewhere')
    expect(await imported()).toEqual([
      ['27/12/2026, 08:40', null, null],
      ['19/12/2026, 07:55', null, 'yes'],
    ])
    await seed('bloodPressureAfterTyped')
    expect(await imported()).toEqual([['27/12/2026, 08:40', 131, null]])
    expect(await typed()).toHaveLength(2)
    await seed('bloodPressureHighToday')
    expect(await imported()).toEqual([['27/12/2026, 08:40', 190, null]])
    await seed('bloodPressureFirst')
    expect(await imported()).toEqual([['27/12/2026, 08:40', 131, null]])
    expect(await typed()).toEqual([['2026-10-01', 120]])
  })

  it('the readings of the link before go on the other phone too, and the same time can be written again', async () => {
    const { deletesToSend, imported, seed } = await open()
    await seed('bloodPressureImported')
    expect(await deletesToSend()).toEqual([])
    await seed('bloodPressureFirst')
    // Typed, answered and not answered: each without the time that would stop another import.
    expect(await deletesToSend()).toEqual([null, null, null])
    expect(await imported()).toEqual([['27/12/2026, 08:40', 131, null]])
  })

  it.each([
    ['from today, not answered', 'bloodPressureFirst', 0, ['27/12/2026, 08:40', 131, null]],
    ['answered, from 8 days ago', 'bloodPressureImported', 1, ['19/12/2026, 07:55', 127, 'yes']],
  ] as const)('a reading deleted by hand is written again by the next link: %s', async (_name, scenario, position, expected) => {
    const { readings, imported, seed } = await open()
    await seed(scenario)
    const id = (await readings.listImportedReadings())[position]?.id
    if (id === undefined) throw new Error('No reading')
    expect(await readings.deleteReading(id, { updatedAt: '2026-12-27T12:00:00.000Z' })).toBe(true)
    await seed(scenario)
    expect((await imported())[position]).toEqual(expected)
  })

  it('no other scenario writes readings', () => {
    const names = Object.keys(seedScenarios) as SeedScenarioName[]
    expect(names.filter((name) => seedReadingsFor(name, '2026-12-27').length > 0)).toEqual(['bloodPressureImported', 'bloodPressureAfterTyped', 'bloodPressureElsewhere', 'bloodPressureFirst', 'bloodPressureHighToday'])
  })
})

describe('not built stub target', () => {
  it.each([
    ['areasToAdd', 'home.notBuilt.target.areasToAdd'],
    ['howScoreWorks', 'home.notBuilt.target.howScoreWorks'],
    ['area.sleep', 'home.notBuilt.target.area.sleep'],
    ['area.smokeFree', 'home.notBuilt.target.area.smokeFree'],
  ])('%s gives %s', (target, testID) => {
    expect(notBuiltTargetTestID(target)).toBe(testID)
  })

  it.each([undefined, '', 'area.', 'Areas to add', 'area.sleep.extra', '../x'])('%s gives no target element', (target) => {
    expect(notBuiltTargetTestID(target)).toBeUndefined()
  })
})
