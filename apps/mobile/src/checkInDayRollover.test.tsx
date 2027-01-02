import { createMemoryNotifier } from '@tothe100/platform-notifications'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState, Pressable, Text, type AppStateStatus } from 'react-native'
import { checkInClockMaxWaitMs, msUntilCheckInChange } from './checkInAnswers'
import { checkInRecord, setUpCheckIn } from './checkInTestHarness'
import { emptyTobacco } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { ReminderSync } from './components'
import { useCheckIn } from './hooks'

// MF-18: the app left open across the check-in day start (04:00, local time) kept yesterday's check-in, so Home said
// "done" while today's sheet said "0 of 5 answered", and the reminders followed the old day.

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

const sendForeground = async () => {
  await act(async () => mockAppStateListeners.forEach((listener) => listener('active')))
}

// Shows what Home reads, and finishes today's check-in with one mood answer.
const Probe = () => {
  const checkIn = useCheckIn()
  return (
    <>
      <Text testID="probe.status">{checkIn.status}</Text>
      <Text testID="probe.day">{checkIn.checkInDay}</Text>
      <Text testID="probe.done">{checkIn.status === 'ready' ? String(checkIn.isDone) : 'loading'}</Text>
      <Text testID="probe.score">{checkIn.score.status === 'ready' ? JSON.stringify(checkIn.score.result) : checkIn.score.status}</Text>
      <Text testID="probe.mood">{String(checkIn.answersFor(checkIn.checkInDay)?.mood ?? 'none')}</Text>
      <Pressable testID="probe.retry" onPress={checkIn.retry} />
      <Pressable testID="probe.answer" onPress={() => checkIn.answer(checkIn.checkInDay, { mood: 5 })} />
      <Pressable
        testID="probe.finish"
        onPress={() => {
          const plan = checkIn.planNow()
          void checkIn.answer(plan.checkInDay, { mood: 4 })
          void checkIn.finish(plan)
        }}
      />
    </>
  )
}

// Monday 30 Nov 2026, 22:00: today's check-in is done. With Health, the app reads Health data on every load.
// With a quit plan the score also depends on the time: Monday is the quit date (no points yet), Tuesday scores as quit.
const setUp = (withReminders = false, withHealth = false, withQuitPlan = false) => {
  const clock = { now: new Date(2026, 10, 30, 22, 0) }
  const notifier = createMemoryNotifier()
  const healthAdapter = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  const { Providers, store } = setUpCheckIn({
    onboarding: {
      rhythm: { checkInTime: '20:00', reviewDay: 'sun', appLock: false },
      ...(withHealth ? { healthConnection: 'connected' as const } : {}),
      ...(withQuitPlan ? { tobacco: { ...emptyTobacco, status: 'yes' as const, products: ['cigarettes' as const], perDay: 10, smokeAtHome: false } } : {}),
    },
    ...(withQuitPlan ? { settings: { quitDate: '2026-11-30', extrasTurnedOn: false } } : {}),
    records: [checkInRecord('2026-11-30', { mood: 3, drinks: 0, doneAt: '2026-11-30T18:00:00.000Z' })],
    services: { now: () => clock.now, ...(withHealth ? { healthAdapter } : {}) },
  })
  const view = (
    <Providers>
      <Probe />
      {withReminders ? <ReminderSync notifier={notifier} timeZone={() => 'Asia/Baku'} /> : null}
    </Providers>
  )
  return { clock, healthAdapter, notifier, store, view }
}

const ids = (notifier: ReturnType<typeof createMemoryNotifier>) => notifier.waiting().map((reminder) => reminder.id)

describe('the check-in day while the app stays open (MF-18)', () => {
  it('after 04:00 the done flag goes false and the day moves on, without a restart', async () => {
    // Only the check-in clock waits this long; every other timer runs as usual.
    const clockTimers: { run: () => void; ms: number }[] = []
    const realSetTimeout = global.setTimeout
    jest.spyOn(global, 'setTimeout').mockImplementation(((run: () => void, ms?: number) => {
      if ((ms ?? 0) < 60_000) return realSetTimeout(run, ms)
      clockTimers.push({ run, ms: ms ?? 0 })
      return 0 as unknown as ReturnType<typeof setTimeout>
    }) as typeof setTimeout)
    const fireClock = async () => {
      const timer = clockTimers.pop()
      if (!timer) throw new Error('No check-in clock timer')
      expect(timer.ms).toBeLessThanOrEqual(checkInClockMaxWaitMs)
      await act(async () => timer.run())
    }
    const { clock, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-11-30')

    // Past midnight the check-in day is still Monday (the day starts at 04:00).
    clock.now = new Date(2026, 11, 1, 1, 0)
    await fireClock()
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-11-30')
    expect(screen.getByTestId('probe.done')).toHaveTextContent('true')

    clock.now = new Date(2026, 11, 1, 4, 0, 1)
    await fireClock()
    await waitFor(() => expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01'))
    expect(screen.getByTestId('probe.done')).toHaveTextContent('false')
  })

  it('coming back to the foreground on a new day moves the day on too', async () => {
    const { clock, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    clock.now = new Date(2026, 11, 1, 8, 30)
    await sendForeground()
    await waitFor(() => expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01'))
    expect(screen.getByTestId('probe.done')).toHaveTextContent('false')
  })

  it('retry() reads the day again, so a reload after the clock moves (the dev seeds) loads the new day', async () => {
    const { clock, store, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    const loadDays = jest.spyOn(store, 'loadDays')

    // No foreground and no clock timer: only the reload.
    clock.now = new Date(2026, 11, 1, 8, 30)
    await fireEvent.press(screen.getByTestId('probe.retry'))
    await waitFor(() => expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01'))
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('false'))
    expect(loadDays).toHaveBeenCalledTimes(1)
    expect(loadDays.mock.calls[0]?.[0]).toContain('2026-12-01')
  })

  it('retry() on the same day loads once, with no second load or loop', async () => {
    const { store, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    const loadDays = jest.spyOn(store, 'loadDays')

    await fireEvent.press(screen.getByTestId('probe.retry'))
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(loadDays).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-11-30')
  })

  // Holds the next loadDays until the test releases it.
  const holdNextRead = (store: ReturnType<typeof setUp>['store']) => {
    const held = { release: () => undefined as void, started: jest.fn() }
    const loadDays = store.loadDays
    store.loadDays = (keys) => {
      store.loadDays = loadDays
      held.started()
      const read = loadDays(keys)
      return new Promise((resolve) => {
        held.release = () => void read.then(resolve)
      })
    }
    return held
  }

  it("retry() after a load error on a new day shows loading, then the new day (Hirao's #427 review)", async () => {
    const { clock, store, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))

    // The next load fails: the error screen is up, and Monday stays the last good day.
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    const loadDays = store.loadDays
    store.loadDays = async () => {
      store.loadDays = loadDays
      throw new Error('disk locked')
    }
    await fireEvent.press(screen.getByTestId('probe.retry'))
    await waitFor(() => expect(screen.getByTestId('probe.status')).toHaveTextContent('error'))

    // Tuesday: retry() moves the day on, and the spinner replaces the error while the read is held.
    clock.now = new Date(2026, 11, 1, 8, 30)
    const held = holdNextRead(store)
    await fireEvent.press(screen.getByTestId('probe.retry'))
    await waitFor(() => expect(held.started).toHaveBeenCalled())
    expect(screen.getByTestId('probe.status')).toHaveTextContent('loading')

    await act(async () => held.release())
    await waitFor(() => expect(screen.getByTestId('probe.status')).toHaveTextContent('ready'))
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01')
    expect(screen.getByTestId('probe.done')).toHaveTextContent('false')
  })

  it('after a good load, a new-day foreground reloads quietly: no loading state while the read is held', async () => {
    const { clock, store, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))

    const held = holdNextRead(store)
    clock.now = new Date(2026, 11, 1, 8, 30)
    await sendForeground()
    await waitFor(() => expect(held.started).toHaveBeenCalled())
    expect(screen.getByTestId('probe.status')).toHaveTextContent('ready')

    await act(async () => held.release())
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('false'))
    expect(screen.getByTestId('probe.status')).toHaveTextContent('ready')
  })

  it("an answer given during the new day's quiet reload stays on screen (Hirao's review, 4)", async () => {
    const { clock, store, view } = setUp()
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))

    // The next read takes what is stored now, before the answer, and the test decides when it returns.
    let releaseRead = () => undefined as void
    const readStarted = jest.fn()
    const loadDays = store.loadDays
    store.loadDays = (keys) => {
      store.loadDays = loadDays
      readStarted()
      const read = loadDays(keys)
      return new Promise((resolve) => {
        releaseRead = () => void read.then(resolve)
      })
    }
    clock.now = new Date(2026, 11, 1, 4, 30)
    await sendForeground()
    await waitFor(() => expect(readStarted).toHaveBeenCalled())
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01')

    await fireEvent.press(screen.getByTestId('probe.answer'))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    await act(async () => releaseRead())

    await waitFor(() => expect(store.records.find((record) => record.day === '2026-12-01')?.mood).toBe(5))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    expect(screen.getByTestId('probe.done')).toHaveTextContent('false')
  })

  it("with Health, an answer given during the new day's Health read stays on screen (Hirao's review, 4)", async () => {
    const { clock, healthAdapter, store, view } = setUp(false, true)
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('true'))
    expect(healthAdapter.getPermissionStatus).toHaveBeenCalled()

    // The next Health read starts now and returns when the test says; the days were read before the answer.
    let releaseHealth = () => undefined as void
    const healthStarted = jest.fn()
    const getPermissionStatus = healthAdapter.getPermissionStatus
    healthAdapter.getPermissionStatus = () => {
      healthAdapter.getPermissionStatus = getPermissionStatus
      healthStarted()
      const read = getPermissionStatus()
      return new Promise((resolve) => {
        releaseHealth = () => void read.then(resolve)
      })
    }
    clock.now = new Date(2026, 11, 1, 4, 30)
    await sendForeground()
    await waitFor(() => expect(healthStarted).toHaveBeenCalled())

    await fireEvent.press(screen.getByTestId('probe.answer'))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    await act(async () => releaseHealth())

    await waitFor(() => expect(store.records.find((record) => record.day === '2026-12-01')?.mood).toBe(5))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    expect(screen.getByTestId('probe.done')).toHaveTextContent('false')
  })

  it("while the new day's read is held, the score stays the one from before 04:00, then moves to the new day (Hirao's review, 5)", async () => {
    const { clock, store, view } = setUp(false, false, true)
    await render(view)
    await waitFor(() => expect(screen.getByTestId('probe.score')).toHaveTextContent(/^\{/))
    const beforeFour = screen.getByTestId('probe.score').props.children as string

    let releaseRead = () => undefined as void
    const readStarted = jest.fn()
    const loadDays = store.loadDays
    store.loadDays = (keys) => {
      store.loadDays = loadDays
      readStarted()
      const read = loadDays(keys)
      return new Promise((resolve) => {
        releaseRead = () => void read.then(resolve)
      })
    }
    clock.now = new Date(2026, 11, 1, 4, 30)
    await sendForeground()
    await waitFor(() => expect(readStarted).toHaveBeenCalled())
    expect(screen.getByTestId('probe.day')).toHaveTextContent('2026-12-01')
    expect(screen.getByTestId('probe.score').props.children).toBe(beforeFour)
    // An answer scores again while the read is held; it still uses Monday's records with Monday's time.
    await fireEvent.press(screen.getByTestId('probe.answer'))
    expect(screen.getByTestId('probe.mood')).toHaveTextContent('5')
    expect(screen.getByTestId('probe.score').props.children).toBe(beforeFour)

    await act(async () => releaseRead())
    await waitFor(() => expect(screen.getByTestId('probe.score').props.children).not.toBe(beforeFour))
    expect(screen.getByTestId('probe.score')).toHaveTextContent(/^\{/)
  })

  it("reminders follow the new day: today's waits, and finishing it moves the reminder to tomorrow", async () => {
    const { clock, notifier, store, view } = setUp(true)
    await render(view)
    await waitFor(() => expect(ids(notifier)).toContain('checkIn:2026-12-01'))
    expect(ids(notifier)).not.toContain('checkIn:2026-11-30')

    // Tuesday morning, the app still in memory.
    clock.now = new Date(2026, 11, 1, 8, 30)
    await sendForeground()
    await waitFor(() => expect(screen.getByTestId('probe.done')).toHaveTextContent('false'))
    expect(ids(notifier)).toContain('checkIn:2026-12-01')

    await fireEvent.press(screen.getByTestId('probe.finish'))
    await waitFor(() => expect(store.records.find((record) => record.day === '2026-12-01')?.doneAt).toBeTruthy())
    await waitFor(() => expect(ids(notifier)).toContain('checkIn:2026-12-02'))
    expect(ids(notifier)).not.toContain('checkIn:2026-12-01')
  })
})

describe('msUntilCheckInChange', () => {
  it('waits for the next 04:00 or 12:00, a second after it, and never more than an hour', () => {
    expect(msUntilCheckInChange(new Date(2026, 10, 30, 3, 59, 0))).toBe(61_000)
    expect(msUntilCheckInChange(new Date(2026, 10, 30, 11, 30, 0))).toBe(30 * 60_000 + 1000)
    expect(msUntilCheckInChange(new Date(2026, 10, 30, 22, 0, 0))).toBe(checkInClockMaxWaitMs)
  })
})
