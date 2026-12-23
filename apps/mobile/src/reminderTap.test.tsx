import { act, render, waitFor } from '@testing-library/react-native'
import type { AccountGateState } from './accountGate'
import { setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { ReminderTapRouter } from './components'
import { openReminderRoute, reminderKindOf, type ReminderKind, type ReminderResponse, type ReminderTaps } from './notificationServices'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

const tap = 'expo.modules.notifications.actions.DEFAULT'
const response = (data: Record<string, unknown> | null, actionIdentifier = tap): ReminderResponse => ({
  actionIdentifier,
  notification: { request: { content: { data } } },
})

// A fake of the expo-notifications tap API: `opened` is the tap that started the app; `tapNow` one while it runs.
const fakeTaps = (opened: ReminderKind | null = null) => {
  let listener: ((kind: ReminderKind) => void) | null = null
  let last = opened
  const taps: ReminderTaps = {
    last: () => last,
    clearLast: jest.fn(() => {
      last = null
    }),
    subscribe: jest.fn((next) => {
      listener = next
      return () => {
        listener = null
      }
    }),
  }
  return { taps, tapNow: (kind: ReminderKind) => act(() => listener?.(kind)) }
}

const renderRouter = async (taps: ReminderTaps, setup: CheckInSetup = {}) => {
  const onOpen = jest.fn()
  const { Providers } = setUpCheckIn(setup)
  await render(
    <Providers>
      <ReminderTapRouter taps={taps} accountState="open" isBlocked={() => false} onOpen={onOpen} />
    </Providers>,
  )
  return onOpen
}

describe('reminderKindOf', () => {
  it('reads the kind of a plain tap on one of our reminders', () => {
    expect(reminderKindOf(response({ kind: 'checkIn' }), tap)).toBe('checkIn')
    expect(reminderKindOf(response({ kind: 'weeklyReview' }), tap)).toBe('weeklyReview')
  })

  it('ignores other notifications, action buttons, a dismiss and no response', () => {
    expect(reminderKindOf(response({ kind: 'buddyCheer' }), tap)).toBeNull()
    expect(reminderKindOf(response(null), tap)).toBeNull()
    expect(reminderKindOf(response({ kind: 'checkIn' }, 'expo.modules.notifications.actions.DISMISS'), tap)).toBeNull()
    expect(reminderKindOf(null, tap)).toBeNull()
  })

  it('uses the module default for a plain tap', () => {
    expect(reminderKindOf(response({ kind: 'checkIn' }))).toBe('checkIn')
  })
})

describe('ReminderTapRouter (NT1, NT2)', () => {
  it('NT1: a tap that started the app opens the check-in once onboarding has loaded, and is cleared', async () => {
    const { taps } = fakeTaps('checkIn')
    const onOpen = await renderRouter(taps)
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('checkIn'))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(taps.clearLast).toHaveBeenCalled()
  })

  it('NT2: a tap while the app runs opens the weekly review', async () => {
    const { taps, tapNow } = fakeTaps()
    const onOpen = await renderRouter(taps)
    await tapNow('weeklyReview')
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('weeklyReview'))
  })

  it('with the health-data consent off the weekly review does not open (the app stays on Home); the check-in does', async () => {
    const { taps, tapNow } = fakeTaps('weeklyReview')
    const onOpen = await renderRouter(taps, { consent: false })
    await tapNow('checkIn')
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('checkIn'))
    expect(onOpen).not.toHaveBeenCalledWith('weeklyReview')
  })

  it('waits while the account gate is not open, and is dropped for another account (RF-126)', async () => {
    const { taps, tapNow } = fakeTaps()
    const onOpen = jest.fn()
    const { Providers } = setUpCheckIn({})
    const router = (accountState: AccountGateState) => (
      <Providers>
        <ReminderTapRouter taps={taps} accountState={accountState} isBlocked={() => false} onOpen={onOpen} />
      </Providers>
    )
    const view = await render(router('rechecking'))
    await tapNow('checkIn')
    await act(async () => undefined)
    expect(onOpen).not.toHaveBeenCalled()
    await view.rerender(router('open'))
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1))
    await view.rerender(router('switching'))
    await tapNow('checkIn')
    await view.rerender(router('otherAccount'))
    await view.rerender(router('open'))
    await act(async () => undefined)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('from the start of a wipe a tap is dropped and forgotten, also by the system (RF-140)', async () => {
    const { taps, tapNow } = fakeTaps()
    const onOpen = jest.fn()
    const { Providers } = setUpCheckIn({})
    const wipe = { isRunning: false }
    await render(
      <Providers>
        <ReminderTapRouter taps={taps} accountState="open" isBlocked={() => wipe.isRunning} onOpen={onOpen} />
      </Providers>,
    )
    await tapNow('checkIn')
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1))
    expect(taps.clearLast).not.toHaveBeenCalled()
    wipe.isRunning = true
    await tapNow('weeklyReview')
    await act(async () => undefined)
    expect(taps.clearLast).toHaveBeenCalledTimes(1)
    wipe.isRunning = false
    await tapNow('checkIn')
    await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(2))
    expect(onOpen).not.toHaveBeenCalledWith('weeklyReview')
  })

  it('before onboarding is finished nothing opens', async () => {
    const { taps } = fakeTaps('checkIn')
    const repository = createMemoryRepository({ currentStep: 'rhythm', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't' })
    const onOpen = jest.fn()
    await render(
      <OnboardingTestProviders repository={repository} services={createFakeServices()}>
        <ReminderTapRouter taps={taps} accountState="open" isBlocked={() => false} onOpen={onOpen} />
      </OnboardingTestProviders>,
    )
    await waitFor(() => expect(taps.clearLast).toHaveBeenCalled())
    await act(async () => undefined)
    expect(onOpen).not.toHaveBeenCalled()
  })
})

describe('openReminderRoute (RF-54)', () => {
  it('a check-in reminder tap while the check-in is on top does not push a second check-in', () => {
    const navigator = { push: jest.fn() }
    openReminderRoute(navigator, '/check-in', 'checkIn')
    expect(navigator.push).not.toHaveBeenCalled()
  })

  it('a weekly review reminder tap while the weekly review is on top does not push it again', () => {
    const navigator = { push: jest.fn() }
    openReminderRoute(navigator, '/weekly-review', 'weeklyReview')
    expect(navigator.push).not.toHaveBeenCalled()
  })

  it('from Home (also where a cold start lands) or another screen the reminder opens as before', () => {
    const navigator = { push: jest.fn() }
    openReminderRoute(navigator, '/', 'checkIn')
    openReminderRoute(navigator, '/check-in', 'weeklyReview')
    openReminderRoute(navigator, '/weekly-review', 'checkIn')
    expect(navigator.push.mock.calls).toEqual([['/check-in'], ['/weekly-review'], ['/check-in']])
  })
})
