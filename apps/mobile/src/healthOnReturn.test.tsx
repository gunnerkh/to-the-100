import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useState, type ReactNode } from 'react'
import { AppState, Pressable, Text, type AppStateStatus } from 'react-native'
import { initialAppLockSnapshot, type AppLockSnapshot } from './appLock'
import { setUpCheckIn } from './checkInTestHarness'
import { AppLockContext, useCheckIn } from './hooks'
import { createFakeHealthAdapter } from './onboardingTestHarness'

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

const Probe = () => {
  const checkIn = useCheckIn()
  statuses.push(checkIn.status, `score ${checkIn.score.status}`)
  return (
    <>
      <Text testID="probe.status">{checkIn.status}</Text>
      <Text testID="probe.steps">{String(checkIn.health?.days.at(-1)?.steps ?? 'none')}</Text>
      <Text testID="probe.mood">{String(checkIn.answersFor(checkIn.checkInDay)?.mood ?? 'none')}</Text>
      <Pressable testID="probe.answer" onPress={() => checkIn.answer(checkIn.checkInDay, { mood: 5 })} />
    </>
  )
}

const unlocked: AppLockSnapshot = { ...initialAppLockSnapshot, setting: 'on', isLocked: false }

const setUp = async ({ consent = true, connected = true }: { consent?: boolean; connected?: boolean } = {}) => {
  const clock = { now: new Date(2026, 10, 30, 9, 0) }
  const phone = { steps: 2000 }
  const healthAdapter = createFakeHealthAdapter('ios', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  const readSteps = jest.fn<ReturnType<typeof healthAdapter.readDailySteps>, Parameters<typeof healthAdapter.readDailySteps>>(async (range) =>
    range.dateKeys.map((date) => ({ date, steps: phone.steps })),
  )
  healthAdapter.readDailySteps = readSteps
  const { Providers, store } = setUpCheckIn({
    consent,
    onboarding: { healthConnection: connected ? 'connected' : null },
    services: { now: () => clock.now, healthAdapter },
  })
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
  await waitFor(() => expect(screen.getByTestId('probe.status')).toHaveTextContent('ready'))
  await settle()
  readSteps.mockClear()
  statuses = []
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
})
