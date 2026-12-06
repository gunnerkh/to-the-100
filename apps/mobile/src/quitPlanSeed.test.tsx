import { checkInDayFor } from '@tothe100/core-scoring'
import { render, screen, waitFor } from '@testing-library/react-native'
import type { TobaccoInput } from '@tothe100/platform-storage'
import { Text as MockText } from 'react-native'
import SeedQuitPlanRoute from './app/debug/seed-quit-plan'
import { setUpCheckIn } from './checkInTestHarness'
import { DebugQuitPlanSeedScreen } from './components'
import { createDevClock } from './devClock'
import { openAppCheckInStore, openAppQuitPlanStore } from './onboardingServices'
import { parseQuitPlanSeed, quitPlanSeedClockOffsetMs, quitPlanSeedRecords, seedTobaccoAnswers, type QuitPlanSeedParams } from './quitPlanSeed'

// The quit-plan seed link (Malik's QF1): development builds with EXPO_PUBLIC_E2E_SEED=1 only.

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => <MockText testID="test.redirect">{href}</MockText>,
  useLocalSearchParams: () => ({ tobacco: 'vape', quitDate: '2026-12-01', today: '2026-11-30', slips: '', yes: '' }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), push: jest.fn() }),
}))
// The real stores open the encrypted database; the route tests must never reach them.
jest.mock('./onboardingServices', () => ({ openAppCheckInStore: jest.fn(), openAppQuitPlanStore: jest.fn(), openAppDatabase: jest.fn() }))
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
  devGlobal.__DEV__ = originalDev
  if (originalFlag === undefined) delete process.env.EXPO_PUBLIC_E2E_SEED
  else process.env.EXPO_PUBLIC_E2E_SEED = originalFlag
  jest.mocked(openAppCheckInStore).mockReset()
  jest.mocked(openAppQuitPlanStore).mockReset()
})

describe('seed-quit-plan route guard', () => {
  it.each([
    ['a release build, even with the flag', false, '1'],
    ['a development build without the flag', true, undefined],
  ])('in %s the link only goes Home and opens no store', async (_name, isDev, flag) => {
    setBuild(isDev, flag)
    const { Providers } = setUpCheckIn({ consent: false })
    await render(
      <Providers>
        <SeedQuitPlanRoute />
      </Providers>,
    )
    expect(screen.getByTestId('test.redirect')).toHaveTextContent('/')
    expect(screen.queryByTestId('debug.seedQuitPlan')).toBeNull()
    expect(openAppCheckInStore).not.toHaveBeenCalled()
    expect(openAppQuitPlanStore).not.toHaveBeenCalled()
  })
})

describe('parseQuitPlanSeed', () => {
  const full: QuitPlanSeedParams = { tobacco: 'heatedTobacco', quitDate: '2027-03-09', today: '2027-03-10', slips: '1,3', yes: '2' }

  it('reads a full seed and a clock-only seed', () => {
    expect(parseQuitPlanSeed(full)).toEqual({ kind: 'plan', tobacco: 'heatedTobacco', quitDate: '2027-03-09', today: '2027-03-10', slips: [1, 3], yes: [2] })
    expect(parseQuitPlanSeed({ ...full, slips: '', yes: '' })).toMatchObject({ slips: [], yes: [] })
    expect(parseQuitPlanSeed({ today: '2027-12-01' })).toEqual({ kind: 'clockOnly', today: '2027-12-01' })
  })

  it.each([
    ['no today', { ...full, today: undefined }],
    ['a date that does not exist', { ...full, quitDate: '2027-02-30' }],
    ['an unknown tobacco answer', { ...full, tobacco: 'cigars' }],
    ['a day list that is not numbers', { ...full, slips: '1,x' }],
    ['a day that is both a slip and a yes', { ...full, slips: '2', yes: '2' }],
    ['a repeated parameter', { ...full, today: ['2027-03-10', '2027-03-11'] }],
    ['tobacco without a quit date', { tobacco: 'vape', today: '2027-03-10' }],
  ])('refuses %s', (_name, params) => {
    expect(parseQuitPlanSeed(params as QuitPlanSeedParams)).toBeNull()
  })
})

describe('the seed data', () => {
  it('writes each tobacco answer: heatedTobacco is vape and heated tobacco (smoker rules)', () => {
    expect(seedTobaccoAnswers('vape')).toMatchObject({ status: 'yes', products: ['vape'], perDay: null })
    expect(seedTobaccoAnswers('cigarettes')).toMatchObject({ status: 'yes', products: ['cigarettes'], perDay: 10 })
    expect(seedTobaccoAnswers('vapeAndCigarettes').products).toEqual(['vape', 'cigarettes'])
    expect(seedTobaccoAnswers('heatedTobacco').products).toEqual(['vape', 'heated'])
  })

  it('answers Smoke-free on days before today, oldest first', () => {
    const seed = parseQuitPlanSeed({ tobacco: 'vape', quitDate: '2027-03-01', today: '2027-03-10', slips: '1,3', yes: '2' })
    if (seed?.kind !== 'plan') throw new Error('expected a plan seed')
    expect(quitPlanSeedRecords(seed)).toEqual([
      { day: '2027-03-07', answers: { smokeFree: false } },
      { day: '2027-03-08', answers: { smokeFree: true } },
      { day: '2027-03-09', answers: { smokeFree: false } },
    ])
  })

  it.each([
    ['forward, in the afternoon', new Date(2026, 10, 30, 15, 0), '2027-03-10'],
    ['forward, before 04:00 (the check-in day is still the evening before)', new Date(2026, 11, 1, 2, 0), '2026-12-01'],
    ['back to an earlier day', new Date(2026, 10, 30, 15, 0), '2026-11-20'],
  ])('moves the clock %s to the check-in day, keeping the time of day', (_name, realNow, today) => {
    const moved = new Date(realNow.getTime() + quitPlanSeedClockOffsetMs(today, realNow))
    expect(checkInDayFor(moved)).toBe(today)
    expect([moved.getHours(), moved.getMinutes()]).toEqual([realNow.getHours(), realNow.getMinutes()])
  })
})

describe('DebugQuitPlanSeedScreen', () => {
  const realNow = new Date(2026, 10, 30, 15, 0)
  const neverRow: TobaccoInput = { status: 'never', quitDate: null, products: [], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null }

  const renderSeed = async (params: QuitPlanSeedParams, tobacco: TobaccoInput | null = neverRow) => {
    const clock = createDevClock({ realNow: () => realNow })
    const harness = setUpCheckIn({ consent: false, tobacco, services: { now: () => clock.now() } })
    const onFinished = jest.fn()
    await render(
      <harness.Providers>
        <DebugQuitPlanSeedScreen
          params={params}
          openCheckInStore={async () => harness.store}
          openQuitPlanStore={async () => {
            if (!harness.quitPlanStore) throw new Error('no quit plan store')
            return harness.quitPlanStore
          }}
          clock={clock}
          onFinished={onFinished}
        />
      </harness.Providers>,
    )
    return { ...harness, clock, onFinished }
  }

  it('writes the answer, the active plan and the Smoke-free days, moves the clock, then hands back', async () => {
    const { quitPlanStore, store, clock, onFinished } = await renderSeed({ tobacco: 'vape', quitDate: '2027-03-09', today: '2027-03-10', slips: '1', yes: '2,3' })
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(checkInDayFor(clock.now())).toBe('2027-03-10')
    expect(quitPlanStore?.row).toMatchObject({ status: 'quitting', quitDate: '2027-03-09', products: ['vape'], answeredOn: '2026-11-20' })
    expect(store.records.map(({ day, smokeFree }) => [day, smokeFree])).toEqual([
      ['2027-03-07', true],
      ['2027-03-08', true],
      ['2027-03-09', false],
    ])
  })

  it('clock only: moves the clock and keeps the data', async () => {
    const plan: TobaccoInput = { ...neverRow, status: 'quitting', quitDate: '2026-11-25', products: ['vape'] }
    const { quitPlanStore, store, clock, onFinished } = await renderSeed({ today: '2026-12-05' }, plan)
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1))
    expect(checkInDayFor(clock.now())).toBe('2026-12-05')
    expect(quitPlanStore?.saves).toEqual([])
    expect(store.records).toEqual([])
  })

  it('a link it cannot read shows the error and changes nothing', async () => {
    const { quitPlanStore, clock, onFinished } = await renderSeed({ tobacco: 'vape', today: '2026-12-05' })
    expect(await screen.findByTestId('debug.seedQuitPlan.state.error')).toBeOnTheScreen()
    expect(onFinished).not.toHaveBeenCalled()
    expect(clock.offsetMs()).toBe(0)
    expect(quitPlanStore?.saves).toEqual([])
  })
})
