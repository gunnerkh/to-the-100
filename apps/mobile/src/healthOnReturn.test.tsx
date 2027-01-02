import { createScoreSnapshotRepository } from '@tothe100/platform-storage'
import { currentScoringConfig } from '@tothe100/core-scoring'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useState, type ReactNode } from 'react'
import { AppState, Pressable, Text, type AppStateStatus } from 'react-native'
import { initialAppLockSnapshot, type AppLockSnapshot } from './appLock'
import { checkInRecord, setUpCheckIn, type CheckInSetup, type MemoryCheckInStore } from './checkInTestHarness'
import { AppLockContext, useCheckIn, useOnboarding } from './hooks'
import { emptyBaseline, emptyProfile, emptyTobacco } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { createScoreSnapshotStore } from './scoreSnapshots'
import { openAgreedDatabase } from './healthConsentTestHarness'
import { workoutsWaitMs, type ReadWorkouts, type WorkoutsRead } from './healthWorkouts'
import { recordedWorkout, workoutsReadOn } from './workoutsTestHarness'

// RF-190: the app reopened on the same day kept the steps it read the first time, so a walk since then did not count.

let mockAppStateListeners: ((state: AppStateStatus) => void)[] = []

beforeEach(() => {
  mockAppStateListeners = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    mockAppStateListeners.push(listener as (state: AppStateStatus) => void)
    return { remove: () => undefined }
  })
})

afterEach(() => {
  jest.restoreAllMocks()
})

const send = async (...states: AppStateStatus[]) => {
  for (const state of states) await act(async () => mockAppStateListeners.forEach((listener) => listener(state)))
}
const comeBack = () => send('inactive', 'background', 'inactive', 'active')
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)))

// Every value the screen was drawn with, so a short loading state would show.
let statuses: string[] = []
let stepsShown: string[] = []

const Probe = () => {
  const checkIn = useCheckIn()
  const { recordHealthConsent } = useOnboarding()
  const steps = String(checkIn.health?.days.at(-1)?.steps ?? 'none')
  const activity = checkIn.score.status === 'ready' ? checkIn.score.result.pillars.find(({ id }) => id === 'activity')?.fraction : null
  stepsShown.push(steps)
  statuses.push(checkIn.status, `score ${checkIn.score.status}`)
  return (
    <>
      <Text testID="probe.status">{checkIn.status}</Text>
      <Text testID="probe.steps">{steps}</Text>
      <Text testID="probe.activity">{String(activity)}</Text>
      <Text testID="probe.mood">{String(checkIn.answersFor(checkIn.checkInDay)?.mood ?? 'none')}</Text>
      <Pressable testID="probe.answer" onPress={() => checkIn.answer(checkIn.checkInDay, { mood: 5 })} />
      <Pressable testID="probe.answerYesterday" onPress={() => checkIn.answer('2026-11-29', { mood: 1, drinks: 9 })} />
      <Pressable testID="probe.answerYesterdayAgain" onPress={() => checkIn.answer('2026-11-29', { mood: 3 })} />
      <Pressable testID="probe.consentOff" onPress={() => void recordHealthConsent(false, 'en')} />
    </>
  )
}

const unlocked: AppLockSnapshot = { ...initialAppLockSnapshot, setting: 'on', isLocked: false }

type SetUp = { readWorkouts?: ReadWorkouts; consent?: boolean; connected?: boolean; checkIn?: CheckInSetup; prepareStore?: (store: MemoryCheckInStore) => void; steps?: number | null }

const setUp = async ({ consent = true, connected = true, checkIn = {}, prepareStore, steps = 2000, readWorkouts }: SetUp = {}) => {
  const clock = { now: new Date(2026, 10, 30, 9, 0) }
  const phone: { steps: number | null } = { steps }
  const healthAdapter = createFakeHealthAdapter('ios', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  const readSteps = jest.fn<ReturnType<typeof healthAdapter.readDailySteps>, Parameters<typeof healthAdapter.readDailySteps>>(async (range) =>
    range.dateKeys.map((date) => ({ date, steps: phone.steps })),
  )
  healthAdapter.readDailySteps = readSteps
  const { Providers, store } = setUpCheckIn({
    ...checkIn,
    consent,
    onboarding: { ...checkIn.onboarding, healthConnection: connected ? 'connected' : null },
    services: { now: () => clock.now, healthAdapter, readWorkouts },
  })
  prepareStore?.(store)
  // The lock changes in its own state, as in the app: a rerender of the providers would open the store again.
  let setSnapshot: (snapshot: AppLockSnapshot) => void = () => undefined
  const Lock = ({ children }: { children: ReactNode }) => {
    const [snapshot, set] = useState(unlocked)
    setSnapshot = set
    return (
      <AppLockContext.Provider value={{ snapshot, setEnabled: jest.fn(), confirmIdentity: jest.fn(), checkScreenLock: jest.fn() }}>{children}</AppLockContext.Provider>
    )
  }
  await render(
    <Lock>
      <Providers>
        <Probe />
      </Providers>
    </Lock>,
  )
  // A load waits up to a second for workouts that come late.
  await waitFor(() => expect(screen.getByTestId('probe.status')).toHaveTextContent('ready'), { timeout: workoutsWaitMs + 1000 })
  await settle()
  readSteps.mockClear()
  statuses = []
  stepsShown = []
  return { clock, phone, healthAdapter, readSteps, store, setLock: (snapshot: AppLockSnapshot) => act(async () => setSnapshot(snapshot)) }
}

// Holds the next steps read until the test releases it.
const holdNextRead = (readSteps: Awaited<ReturnType<typeof setUp>>['readSteps'], steps: number) => {
  const held = { release: () => undefined as void }
  readSteps.mockImplementationOnce(
    (range) =>
      new Promise((resolve) => {
        held.release = () => resolve(range.dateKeys.map((date) => ({ date, steps })))
      }),
  )
  return held
}

describe('Health on a return to the app (RF-190)', () => {
  it('reads the new steps on the same day, once, with no loading state', async () => {
    const { clock, phone, readSteps } = await setUp()
    expect(screen.getByTestId('probe.steps')).toHaveTextContent('2000')

    clock.now = new Date(2026, 10, 30, 18, 0)
    phone.steps = 9500
    await comeBack()
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500'))
    await settle()
    expect(readSteps).toHaveBeenCalledTimes(1)
    expect(new Set(statuses)).toEqual(new Set(['ready', 'score ready']))

    phone.steps = 9900
    await comeBack()
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9900'))
    expect(readSteps).toHaveBeenCalledTimes(2)
  })

  it('reads the workouts again too; steps do not wait for them, and a failed reading keeps the ones from before', async () => {
    const readWorkouts = jest.fn<ReturnType<ReadWorkouts>, [Date]>(async () => workoutsReadOn('2026-11-30', []))
    const { phone } = await setUp({ readWorkouts, checkIn: { onboarding: { profile: { ...emptyProfile, birthYear: 1965, sex: 'male', wheelchair: false } } } })
    const activity = () => screen.getByTestId('probe.activity').props.children as string
    const without = Number(activity())

    readWorkouts.mockImplementationOnce(async () => workoutsReadOn('2026-11-30', [recordedWorkout('2026-11-29', 'running', 75)]))
    await comeBack()
    await settle()
    const withRun = Number(activity())
    expect(withRun).toBeGreaterThan(without)

    readWorkouts.mockRejectedValueOnce(new Error('read failed'))
    await comeBack()
    await settle()
    expect(Number(activity())).toBe(withRun)

    readWorkouts.mockReturnValueOnce(new Promise(() => undefined))
    phone.steps = 9500
    await comeBack()
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500'))
  })

  it.each([
    ['newer ones', () => workoutsReadOn('2026-11-30', [recordedWorkout('2026-11-29', 'walking', 75)])],
    ['a newer "not known"', () => null],
  ])('workouts that the first load gets late never replace %s', async (_, newer) => {
    let finish = (_read: WorkoutsRead) => undefined as void
    const late = new Promise<WorkoutsRead>((resolve) => void (finish = resolve))
    const readWorkouts = jest.fn<ReturnType<ReadWorkouts>, [Date]>(async () => newer())
    readWorkouts.mockReturnValueOnce(late)
    await setUp({ readWorkouts, checkIn: { onboarding: { profile: { ...emptyProfile, birthYear: 1965, sex: 'male', wheelchair: false } } } })
    await comeBack()
    await settle()
    expect(readWorkouts).toHaveBeenCalledTimes(2)
    const afterReturn = screen.getByTestId('probe.activity').props.children as string
    await act(async () => finish(workoutsReadOn('2026-11-30', [recordedWorkout('2026-11-29', 'running', 150)])))
    await settle()
    expect(screen.getByTestId('probe.activity').props.children).toBe(afterReturn)
  })

  it('does not read after a Face ID prompt or Control Center (inactive only)', async () => {
    const { readSteps } = await setUp()
    await send('inactive', 'active')
    await settle()
    expect(readSteps).not.toHaveBeenCalled()
  })

  it('waits for app lock, then reads once after the unlock', async () => {
    const { phone, readSteps, setLock } = await setUp()
    await setLock({ ...unlocked, isLocked: true })
    phone.steps = 9500
    await comeBack()
    await settle()
    expect(readSteps).not.toHaveBeenCalled()

    await setLock(unlocked)
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500'))
    await settle()
    expect(readSteps).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the health-data consent is off', { consent: false }],
    ['Health is not connected', { connected: false }],
  ])('does not read when %s', async (_name, options) => {
    const { readSteps } = await setUp(options)
    await comeBack()
    await settle()
    expect(readSteps).not.toHaveBeenCalled()
  })

  it('reads once when the permission changed or a new day began: the full load does it', async () => {
    const { clock, healthAdapter, readSteps } = await setUp()
    ;(healthAdapter.getPermissionStatus as jest.Mock).mockResolvedValue({ state: 'granted', canRequest: false, grantedDataTypes: ['steps'] })
    await comeBack()
    await settle()
    expect(readSteps).toHaveBeenCalledTimes(1)

    clock.now = new Date(2026, 11, 1, 8, 0)
    await comeBack()
    await settle()
    expect(readSteps).toHaveBeenCalledTimes(2)
  })

  it('keeps an answer given while Health is being read', async () => {
    const { readSteps, store } = await setUp()
    const held = holdNextRead(readSteps, 9500)
    await comeBack()
    await waitFor(() => expect(readSteps).toHaveBeenCalledTimes(1))
    await fireEvent.press(screen.getByTestId('probe.answer'))
    await act(async () => held.release())
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500'))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    expect(store.records.find((record) => record.day === '2026-11-30')?.mood).toBe(5)
  })

  it('drops an older read that ends after a newer one', async () => {
    const { phone, readSteps } = await setUp()
    const held = holdNextRead(readSteps, 3000)
    await comeBack()
    await waitFor(() => expect(readSteps).toHaveBeenCalledTimes(1))
    phone.steps = 9500
    await comeBack()
    await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500'))
    await act(async () => held.release())
    await settle()
    expect(screen.getByTestId('probe.steps')).toHaveTextContent('9500')
  })

  it('keeps the steps on screen when the read fails', async () => {
    const { readSteps } = await setUp()
    readSteps.mockRejectedValueOnce(new Error('locked'))
    await comeBack()
    await settle()
    expect(readSteps).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('probe.steps')).toHaveTextContent('2000')
    expect(screen.getByTestId('probe.status')).toHaveTextContent('ready')
  })

  describe('a read still running never shows its steps after', () => {
    it('the consent is turned off', async () => {
      const { readSteps } = await setUp()
      const held = holdNextRead(readSteps, 3333)
      await comeBack()
      await waitFor(() => expect(readSteps).toHaveBeenCalledTimes(1))
      await fireEvent.press(screen.getByTestId('probe.consentOff'))
      await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('none'))
      await act(async () => held.release())
      await settle()
      expect(screen.getByTestId('probe.steps')).toHaveTextContent('none')
      expect(stepsShown).not.toContain('3333')
    })

    it('the health information is deleted', async () => {
      const erased = new Set<() => void>()
      const { phone, readSteps } = await setUp({
        prepareStore: (store) => {
          store.onHealthErased = (listener) => {
            erased.add(listener)
            return () => erased.delete(listener)
          }
        },
      })
      const held = holdNextRead(readSteps, 3333)
      await comeBack()
      await waitFor(() => expect(readSteps).toHaveBeenCalledTimes(1))
      // What the import floor leaves after the deletion.
      phone.steps = null
      await act(async () => erased.forEach((listener) => listener()))
      await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('none'))
      await act(async () => held.release())
      await settle()
      expect(screen.getByTestId('probe.steps')).toHaveTextContent('none')
      expect(stepsShown).not.toContain('3333')
    })

    it('a new day started', async () => {
      const { clock, phone, readSteps } = await setUp()
      const held = holdNextRead(readSteps, 3333)
      await comeBack()
      await waitFor(() => expect(readSteps).toHaveBeenCalledTimes(1))
      clock.now = new Date(2026, 11, 1, 8, 0)
      phone.steps = 100
      await comeBack()
      await waitFor(() => expect(screen.getByTestId('probe.steps')).toHaveTextContent('100'))
      await act(async () => held.release())
      await settle()
      expect(screen.getByTestId('probe.steps')).toHaveTextContent('100')
      expect(stepsShown).not.toContain('3333')
    })
  })

  // RF-223: a past day scored again while Health is connected but empty keeps Activity as its row has it.
  const setUpWriter = async () => {
    const db = await openAgreedDatabase()
    const repository = createScoreSnapshotRepository(db)
    let ids = 0
    // The app was opened yesterday, so it has a row.
    await repository.saveScoreSnapshot(
      '2026-11-29',
      { score: 41, measuredCount: 6, configVersion: currentScoringConfig.version, pillarFractions: { mood: 0.1 } },
      { updatedAt: 't', newId: () => 'yesterday', deviceId: 'phone-a' },
    )
    const { phone } = await setUp({
      steps: 6000,
      checkIn: {
        onboarding: {
          profile: { ...emptyProfile, birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 74, wheelchair: false },
          tobacco: { ...emptyTobacco, status: 'never' },
          baseline: { ...emptyBaseline, closePeople: '3-5', strengthDays: '2+' },
        },
        records: Array.from({ length: 30 }, (_, index) =>
          checkInRecord(`2026-11-${String(index + 1).padStart(2, '0')}`, { mood: 2 + (index % 4), drinks: index % 3, goodGroups: ['vegetables', 'fruit'], limitAnswer: false }),
        ),
      },
      prepareStore: (store) => {
        store.scoreSnapshots = createScoreSnapshotStore(repository, {
          now: () => new Date(2026, 10, 30, 9, 0),
          newId: () => `s-${(ids += 1)}`,
          deviceId: 'phone-a',
        })
      },
    })
    const yesterdayRow = async () => (await repository.listScoreSnapshots('2026-11-29', '2026-11-29'))[0]
    const settleWriter = async () => {
      for (let tick = 0; tick < 6; tick += 1) await settle()
    }
    await settleWriter()
    return { phone, yesterdayRow, settleWriter }
  }

  it('an empty return after a load with data: an answer for yesterday is stored at once and keeps its Activity; steps that come back count', async () => {
    const { phone, yesterdayRow, settleWriter } = await setUpWriter()
    const before = await yesterdayRow()
    expect(before?.pillarFractions.activity).toBeGreaterThan(0)

    phone.steps = null
    await comeBack()
    await fireEvent.press(screen.getByTestId('probe.answerYesterday'))
    await settleWriter()
    expect(screen.getByTestId('probe.steps')).toHaveTextContent('none')
    const answered = await yesterdayRow()
    expect(answered?.pillarFractions.mood).not.toBe(before?.pillarFractions.mood)
    expect(answered?.pillarFractions.activity).toBe(before?.pillarFractions.activity)

    phone.steps = 9500
    await comeBack()
    await fireEvent.press(screen.getByTestId('probe.answerYesterdayAgain'))
    await settleWriter()
    expect((await yesterdayRow())?.pillarFractions.activity).toBeGreaterThan(before!.pillarFractions.activity!)
  })
})
