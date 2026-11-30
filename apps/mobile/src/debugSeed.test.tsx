import { render, screen, waitFor } from '@testing-library/react-native'
import { Text as MockText } from 'react-native'
import SeedHomeRoute from './app/debug/seed-home'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugSeedScreen, HomeScreen } from './components'
import { appSeedFlags, isDebugSeedEnabled, isSeedScenarioName, seedRecordsFor } from './debugSeed'
import { notBuiltTargetTestID } from './notBuiltTarget'
import { openAppCheckInStore } from './onboardingServices'

// The seed link (tothe100://debug/seed-home?scenario=...) writes test data, so it must do nothing in a release
// build. Two guards, both checked here: `__DEV__` and the build-time flag EXPO_PUBLIC_E2E_SEED=1.

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => <MockText testID="test.redirect">{href}</MockText>,
  useLocalSearchParams: () => ({ scenario: 'sixAreas' }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), push: jest.fn() }),
}))

// The real store opens the encrypted database; in these tests it must never be reached at all.
jest.mock('./onboardingServices', () => ({ openAppCheckInStore: jest.fn() }))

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
  devGlobal.__DEV__ = originalDev
  if (originalFlag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = originalFlag
  jest.mocked(openAppCheckInStore).mockReset()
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
    expect(card.props.accessibilityLabel).toMatch(/^To-the-100 score ([1-9]|[1-9][0-9]|100) out of 100\. .+ 6 of 11 areas measured\.$/)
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
    expect(await screen.findByTestId('debug.seed.state.error')).toBeTruthy()
    expect(onFinished).not.toHaveBeenCalled()
    expect(store.records).toEqual([])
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
