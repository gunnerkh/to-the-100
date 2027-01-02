import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { healthConsentPurpose } from './consts'
import { createMemoryNotifier } from '@tothe100/platform-notifications'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, AppState, Platform, StyleSheet, type AppStateStatus } from 'react-native'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import { initialAppLockSnapshot } from './appLock'
import MeRoute from './app/(tabs)/me'
import NotificationsRoute from './app/notifications'
import { setUpCheckIn, type CheckInSetup } from './checkInTestHarness'
import { ReminderSync } from './components'
import { AppLockContext, ReviewDaysContext, type AppLockContextValue } from './hooks'
import { joinCharacters } from './japaneseBreaks'
import type { ReminderPermission } from './notificationServices'
import { parseAnswers, type OnboardingAnswers, type ReviewDay } from './onboardingAnswers'
import { historyFromSetup, withReviewDay, type ReviewDayEntry, type ReviewDays } from './reviewDays'

// Me → Notifications (notifications.md, NT7; its test cases in section 9). The real routes, store and reminder planner
// run here; only the phone's permission and its list of waiting reminders are fakes.

jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? 'view' },
    jest.requireActual('react-native'),
  ),
)

let mockScreen = { fontScale: 1, width: 390, scheme: 'light' as 'light' | 'dark' }
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockScreen.width, height: 844, scale: 3, fontScale: mockScreen.fontScale }),
}))
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScreen.scheme }))

let mockGate: AiConsentGate
jest.mock('./aiConsentServices', () => ({ appAiConsentGate: () => mockGate }))
jest.mock('./exportServices', () => ({ createAppExportMyData: () => jest.fn() }))
jest.mock('./snapServices', () => ({ isAppAiReadingAvailable: () => false }))
jest.mock('./onboardingServices', () => ({ appAccountGate: () => undefined, canSignIn: () => false, isSignedIn: async () => false, openAppSync: async () => null }))

const mockPhone = { permission: 'allowed' as ReminderPermission, answer: 'allowed' as ReminderPermission, asked: 0, settingsOpened: 0 }
jest.mock('./notificationServices', () => ({
  ...jest.requireActual('./notificationServices'),
  appReminderPermission: {
    read: async () => mockPhone.permission,
    request: async () => {
      mockPhone.asked += 1
      mockPhone.permission = mockPhone.answer
    },
    openSettings: async () => {
      mockPhone.settingsOpened += 1
    },
  },
}))

const noAppLock: AppLockContextValue = {
  snapshot: initialAppLockSnapshot,
  setEnabled: async () => 'saveError',
  confirmIdentity: async () => true,
  checkScreenLock: async () => undefined,
}

let appStateListeners = new Set<(state: AppStateStatus) => void>()
let focus: jest.SpyInstance
beforeEach(() => {
  mockScreen = { fontScale: 1, width: 390, scheme: 'light' }
  Object.assign(mockPhone, { permission: 'allowed', answer: 'allowed', asked: 0, settingsOpened: 0 })
  appStateListeners = new Set()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.add(changed)
    return { remove: () => void appStateListeners.delete(changed) }
  })
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockClear().mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

// renderRouter turns fake timers on.
const settle = async () => {
  for (let round = 0; round < 5; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(50)))
}

type Options = CheckInSetup & { at?: string; reminders?: Partial<OnboardingAnswers['reminders']>; checkInTime?: string; reviewDays?: ReviewDays | null; isPaused?: boolean }

// Monday 30 Nov 2026, 15:00. Check-in 20:00, review day Sunday.
const openApp = async ({ at = '/notifications', reminders, checkInTime = '20:00', reviewDays = null, isPaused = false, onboarding, ...setup }: Options = {}) => {
  const stored = parseAnswers('{"version":1}')
  const app = setUpCheckIn({
    onboarding: { rhythm: { checkInTime, reviewDay: 'sun', appLock: false }, reminders: { ...stored.reminders, ...reminders }, ...onboarding },
    ...setup,
    ...(isPaused ? { services: { region: 'GB' } } : null),
  })
  if (isPaused) {
    // A "yes" for another country: it waits for a new answer (scorePaused.test.tsx).
    app.repository.market = 'uk'
    app.repository.consents.length = 0
    app.repository.consents.push({ id: 'earlier', purpose: healthConsentPurpose, granted: true, recordedAt: 't0', version: '0.1-eu' })
  }
  mockGate = createAiConsentGate({
    openConsents: async () => app.repository,
    openSync: async () => null,
    newId: () => 'new',
    now: () => new Date('2026-11-30T15:00:00.000Z'),
    region: 'GB',
    onHealthConsentChanged: () => undefined,
  })
  const notifier = createMemoryNotifier()
  const Layout = () => (
    <app.Providers>
      <ReviewDaysContext.Provider value={reviewDays}>
        <AppLockContext.Provider value={noAppLock}>
          <ReminderSync notifier={notifier} timeZone={() => 'Asia/Baku'} />
          <Stack screenOptions={{ headerShown: false }} />
        </AppLockContext.Provider>
      </ReviewDaysContext.Provider>
    </app.Providers>
  )
  await renderRouter({ _layout: Layout, index: () => null, me: MeRoute, notifications: NotificationsRoute, extras: () => null }, { initialUrl: at })
  await settle()
  return {
    app,
    saved: () => parseAnswers(app.repository.state?.answers),
    waiting: (kind: 'checkIn' | 'weeklyReview') => notifier.waiting().filter((reminder) => reminder.kind === kind).map(({ day, time }) => `${day} ${time}`),
  }
}

const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
  await settle()
}
const turn = async (testID: string, isOn: boolean) => {
  await fireEvent(screen.getByTestId(testID), 'valueChange', isOn)
  await settle()
}
const comeBack = async () => {
  await act(async () => appStateListeners.forEach((listener) => listener('active')))
  await settle()
}
const isShown = (testID: string) => screen.queryByTestId(testID) !== null
const id = (name: string) => `me.notifications.${name}`

describe('turning a reminder on and off', () => {
  it('check-in: off cancels it and keeps the time; on again brings back one a day, at that time', async () => {
    const { waiting, saved } = await openApp()
    const before = waiting('checkIn')
    expect(before[0]).toBe('2026-11-30 20:00')
    await turn(id('checkIn.switch'), false)
    expect(waiting('checkIn')).toEqual([])
    expect(waiting('weeklyReview').length).toBeGreaterThan(0)
    expect(screen.getByTestId(id('checkIn.time'))).toHaveTextContent(/20:00/)
    expect(saved()).toMatchObject({ reminders: { checkInReminderOn: false }, rhythm: { checkInTime: '20:00' } })
    await turn(id('checkIn.switch'), true)
    expect(waiting('checkIn')).toEqual(before)
  })

  it('weekly review: the same, and the check-ins stay', async () => {
    const { waiting, saved } = await openApp({ reminders: { weeklyReviewTime: '10:00' } })
    expect(waiting('weeklyReview')[0]).toBe('2026-12-06 10:00')
    await turn(id('review.switch'), false)
    expect(waiting('weeklyReview')).toEqual([])
    expect(waiting('checkIn').length).toBeGreaterThan(0)
    expect(saved().reminders).toMatchObject({ weeklyReviewReminderOn: false, weeklyReviewTime: '10:00' })
    await turn(id('review.switch'), true)
    expect(waiting('weeklyReview')[0]).toBe('2026-12-06 10:00')
  })

  it('"Show details" is stored and changes no reminder', async () => {
    const { waiting, saved } = await openApp()
    const before = [waiting('checkIn'), waiting('weeklyReview')]
    expect(screen.getByTestId(id('details')).props.value).toBe(false)
    await turn(id('details'), true)
    expect(saved().reminders.notificationDetails).toBe(true)
    expect([waiting('checkIn'), waiting('weeklyReview')]).toEqual(before)
  })
})

describe('changing a time', () => {
  it('check-in to 22:00, inside quiet hours: only the new time waits, once a day', async () => {
    const { waiting, saved } = await openApp()
    await press(id('checkIn.time'))
    for (let step = 0; step < 4; step += 1) await press(id('checkIn.picker.increase'))
    await press(id('checkIn.time.done'))
    expect(saved().rhythm.checkInTime).toBe('22:00')
    expect(waiting('checkIn')[0]).toBe('2026-11-30 22:00')
    expect(waiting('checkIn').every((reminder) => reminder.endsWith('22:00'))).toBe(true)
    expect(new Set(waiting('checkIn')).size).toBe(waiting('checkIn').length)
    expect(isShown(id('checkIn.time.window'))).toBe(false)
    expect(screen.getByTestId(id('checkIn.time')).props.accessibilityLabel).toBe('Check-in time, 22:00')
  })

  it.each([
    ['increase', '21:00'],
    ['decrease', '08:00'],
  ] as const)('the review time stops outside quiet hours (%s)', async (direction, last) => {
    const { saved, waiting } = await openApp({ reminders: { weeklyReviewTime: last === '21:00' ? '20:30' : '08:30' } })
    await press(id('review.time'))
    for (let step = 0; step < 3; step += 1) await press(id(`review.picker.${direction}`))
    expect(saved().reminders.weeklyReviewTime).toBe(last)
    expect(waiting('weeklyReview')[0]).toBe(`2026-12-06 ${last}`)
    // The button at the end is switched off, the other one is not.
    const isOff = (button: string) => screen.getByTestId(id(`review.picker.${button}`)).props.accessibilityState?.disabled === true
    expect(isOff(direction)).toBe(true)
    expect(isOff(direction === 'increase' ? 'decrease' : 'increase')).toBe(false)
    await press(id(`review.picker.${direction === 'increase' ? 'decrease' : 'increase'}`))
    expect(isOff(direction)).toBe(false)
  })

  it('check-in: one tap to the usual morning or evening time; ticked only at that time, and the window stays open', async () => {
    const { saved, waiting } = await openApp()
    const ticked = () => ['morning', 'evening'].filter((name) => screen.getByTestId(id(`checkIn.time.${name}`)).props.accessibilityState.selected)
    await press(id('checkIn.time'))
    expect(within(screen.getByTestId(id('checkIn.time.evening'))).getByText('Evening (20:00)')).toBeOnTheScreen()
    expect(ticked()).toEqual(['evening'])
    await press(id('checkIn.time.morning'))
    expect(saved().rhythm.checkInTime).toBe('08:00')
    expect(waiting('checkIn')[0]).toBe('2026-12-01 08:00')
    expect(isShown(id('checkIn.time.window'))).toBe(true)
    expect(ticked()).toEqual(['morning'])
    await press(id('checkIn.picker.increase'))
    expect(saved().rhythm.checkInTime).toBe('08:30')
    expect(ticked()).toEqual([])
  })

  it('the review window has no such buttons, and says the last time it offers; quiet hours keep their own', async () => {
    await openApp()
    expect(screen.getByTestId(id('review.timeHelper'))).toHaveTextContent('Any time between 08:00 and 21:00')
    expect(screen.getByTestId(id('quietHours'))).toHaveTextContent(/between 21:30 and 08:00/)
    await press(id('review.time'))
    const window = within(screen.getByTestId(id('review.time.window')))
    expect(window.getByText('Any time between 08:00 and 21:00')).toBeOnTheScreen()
    expect(window.queryAllByRole('radio')).toEqual([])
  })

  it('while off: the time changes and the reminder stays off', async () => {
    const { saved, waiting } = await openApp({ reminders: { checkInReminderOn: false } })
    await press(id('checkIn.time'))
    await press(id('checkIn.picker.decrease'))
    expect(saved()).toMatchObject({ rhythm: { checkInTime: '19:30' }, reminders: { checkInReminderOn: false } })
    expect(waiting('checkIn')).toEqual([])
  })

  it("a change that can't be saved says so", async () => {
    const { app } = await openApp()
    jest.spyOn(app.repository, 'saveState').mockRejectedValue(new Error('disk'))
    await turn(id('checkIn.switch'), false)
    expect(within(screen.getByTestId(id('saveError'))).getByText("That wasn't saved. Try again.")).toBeOnTheScreen()
  })
})

describe('what the phone allows', () => {
  it('allowed: no card', async () => {
    await openApp()
    expect(isShown(id('state.allowed'))).toBe(true)
    expect(isShown(id('turnOn')) || isShown(id('openSettings'))).toBe(false)
  })

  it('can ask, and the answer is yes: the card goes and the title has the focus', async () => {
    mockPhone.permission = 'canAsk'
    await openApp()
    expect(within(screen.getByTestId(id('state.canAsk'))).getByText('Reminders need your OK to show on this phone.')).toBeOnTheScreen()
    await press(id('turnOn'))
    expect(mockPhone.asked).toBe(1)
    expect(isShown(id('state.allowed'))).toBe(true)
    expect(isShown(id('turnOn'))).toBe(false)
    expect(focus).toHaveBeenLastCalledWith(id('title'))
  })

  it('can ask, and the answer is no: the card says where the phone keeps it, and its title has the focus', async () => {
    Object.assign(mockPhone, { permission: 'canAsk', answer: 'blocked' })
    await openApp()
    await press(id('turnOn'))
    expect(isShown(id('state.blocked'))).toBe(true)
    expect(focus).toHaveBeenLastCalledWith(id('blockedTitle'))
  })

  it('refused, but the phone can still ask (Android): the card stays, and so does the focus', async () => {
    Object.assign(mockPhone, { permission: 'canAsk', answer: 'canAsk' })
    await openApp()
    await press(id('turnOn'))
    expect(isShown(id('turnOn'))).toBe(true)
    expect(focus).not.toHaveBeenCalled()
    // Turned off for good later, in the phone's settings: that isn't the answer to "Turn on".
    mockPhone.permission = 'blocked'
    await comeBack()
    expect(isShown(id('state.blocked'))).toBe(true)
    expect(focus).not.toHaveBeenCalled()
  })

  it.each([
    ['ios', 'Settings → Apps → Hale → Notifications', 'Settings, then Apps, then Hale, then Notifications'],
    ['android', 'Settings → Apps → Hale → Notifications', 'Settings, then Apps, then Hale, then Notifications'],
  ] as const)('blocked on %s: the way in words, the button, and coming back with it allowed', async (platform, path, spoken) => {
    jest.replaceProperty(Platform, 'OS', platform)
    mockPhone.permission = 'blocked'
    await openApp()
    const card = within(screen.getByTestId(id('state.blocked')))
    expect(card.getByText("Reminders are off in your phone's settings")).toBeOnTheScreen()
    expect(card.getByText(path).props.accessibilityLabel).toBe(spoken)
    expect(isShown(id('checkIn.switch'))).toBe(true)
    await press(id('openSettings'))
    expect(mockPhone.settingsOpened).toBe(1)
    mockPhone.permission = 'allowed'
    await comeBack()
    expect(isShown(id('state.blocked'))).toBe(false)
    expect(isShown(id('state.allowed'))).toBe(true)
  })

  it("nothing is said when the phone can't tell", async () => {
    mockPhone.permission = 'unknown'
    await openApp()
    expect(screen.queryByTestId(/me\.notifications\.state\./)).toBeNull()
  })
})

describe('the score is off', () => {
  it('one line in place of the weekly review; the check-in reminder still works', async () => {
    const { waiting } = await openApp({ consent: false })
    expect(screen.getByTestId(id('review.scoreOff'))).toHaveTextContent('The weekly review is off while your score is off.')
    expect(isShown(id('review.switch')) || isShown(id('review.time')) || isShown(id('review.day'))).toBe(false)
    await turn(id('checkIn.switch'), false)
    expect(waiting('checkIn')).toEqual([])
  })
})

it('the score is paused: its own line, no weekly review reminder, and the check-ins stay', async () => {
  const { waiting } = await openApp({ isPaused: true })
  expect(screen.getByTestId(id('review.scorePaused'))).toHaveTextContent('The weekly review is paused while your score is paused.')
  expect(isShown(id('review.scoreOff')) || isShown(id('review.switch'))).toBe(false)
  expect(waiting('weeklyReview')).toEqual([])
  expect(waiting('checkIn').length).toBeGreaterThan(0)
})

// A stand-in: the stored history and its change are tested in reviewDayChange.test.tsx.
const createReviewDays = (isSaved = true) => {
  const entries: ReviewDayEntry[] = []
  const reviewDays: ReviewDays = {
    status: 'ready',
    retry: jest.fn(),
    history: historyFromSetup('sun'),
    change: async (entry) => {
      if (!isSaved) return false
      entries.push(entry)
      return true
    },
  }
  return { reviewDays, entries }
}

// The texts a screen reader reads in one stop, in order.
const readAsOne = (view: ReturnType<typeof screen.getByTestId>) => {
  expect(view.props.accessible).toBe(true)
  expect(view.props.accessibilityLabel).toBeUndefined()
  return within(view).getAllByText(/./).map((text) => text.props.children)
}

describe('the review day', () => {
  it('until it can be stored: the day in words, and nothing to tap', async () => {
    await openApp()
    expect(screen.getByTestId(id('review.day'))).toHaveTextContent(/Review day.*Sunday/)
    expect(isShown(id('review.day.monday'))).toBe(false)
  })

  it('a tap stores the day and when it starts; the ticked one does nothing', async () => {
    const { reviewDays, entries } = createReviewDays()
    await openApp({ reviewDays })
    expect(screen.getByTestId(id('review.day.sunday')).props.accessibilityState).toEqual({ selected: true })
    await press(id('review.day.sunday'))
    expect(entries).toEqual([])
    await press(id('review.day.monday'))
    // The last review day is Sunday 29 November.
    expect(entries).toEqual([{ fromDay: '2026-12-03', day: 'mon' }])
  })

  it('after a change: the next date in words, and the reminder on that date', async () => {
    const { reviewDays } = createReviewDays()
    const history = withReviewDay(reviewDays.history, { fromDay: '2026-12-03', day: 'mon' })
    const { waiting } = await openApp({ reviewDays: { ...reviewDays, history } })
    expect(screen.getByTestId(id('review.nextOn'))).toHaveTextContent('Your next review is on Monday 7 December.')
    expect(waiting('weeklyReview')[0]).toBe('2026-12-07 18:00')
    expect(screen.getByTestId(id('review.day.monday')).props.accessibilityState).toEqual({ selected: true })
  })

  it("a day that can't be saved says so", async () => {
    await openApp({ reviewDays: createReviewDays(false).reviewDays })
    await press(id('review.day.monday'))
    expect(isShown(id('review.day.saveError'))).toBe(true)
  })

  it('while the days are read: nothing to tap, no day named, and no reminder planned for a guessed day', async () => {
    const { waiting } = await openApp({ reviewDays: { ...createReviewDays().reviewDays, status: 'loading' } })
    expect(readAsOne(screen.getByTestId(id('review.day.loading')))).toEqual(['Review day', 'Loading…'])
    expect(screen.queryByText(/Sunday/)).toBeNull()
    expect(isShown(id('review.day.monday'))).toBe(false)
    expect([waiting('weeklyReview'), waiting('checkIn')]).toEqual([[], []])
  })

  it('days that could not be read: it says so, and "Try again" reads them again', async () => {
    const { reviewDays } = createReviewDays()
    const { waiting } = await openApp({ reviewDays: { ...reviewDays, status: 'error' } })
    // The setting and what is wrong in one stop; "Try again" is a stop of its own.
    expect(within(screen.getByTestId(id('review.day.error'))).getByText('Review day')).toBeOnTheScreen()
    expect(readAsOne(screen.getByTestId(id('review.day.errorText')))).toEqual(['Review day', "This setting couldn't be loaded."])
    expect(screen.queryByText(/Sunday/)).toBeNull()
    await press(id('review.day.tryAgain'))
    expect(reviewDays.retry).toHaveBeenCalledTimes(1)
    expect(waiting('weeklyReview')).toEqual([])
  })

  it.each(['loading', 'error'] as const)('the row in Me says nothing while the day is not known (%s)', async (status) => {
    await openApp({ at: '/me', reviewDays: { ...createReviewDays().reviewDays, status } })
    expect(screen.getByTestId('tabs.me.notifications')).not.toHaveTextContent(/Sunday|Off|20:00/)
  })

  it('a day more than 14 days ahead is not the chosen one', async () => {
    const { reviewDays } = createReviewDays()
    await openApp({ reviewDays: { ...reviewDays, history: withReviewDay(reviewDays.history, { fromDay: '2036-12-03', day: 'mon' }) } })
    expect(screen.getByTestId(id('review.day.sunday')).props.accessibilityState).toEqual({ selected: true })
    expect(isShown(id('review.nextOn'))).toBe(false)
  })

  const layOut = async (room: number, needed: number) => {
    const event = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 48 } } })
    await fireEvent(screen.getByTestId(id('review.day')), 'layout', event(room))
    await fireEvent(screen.getByTestId(id('review.day.measured'), { includeHiddenElements: true }), 'layout', event(needed))
  }
  const direction = () => StyleSheet.flatten(screen.getByTestId(id('review.day.options')).props.style).flexDirection

  it('the three names stand side by side only when they all fit', async () => {
    await openApp({ reviewDays: createReviewDays().reviewDays })
    await layOut(326, 327)
    expect(direction()).toBeUndefined()
    await layOut(366, 347)
    expect(direction()).toBe('row')
  })

  it('from 150% text they stack', async () => {
    mockScreen.fontScale = 1.5
    await openApp({ reviewDays: createReviewDays().reviewDays })
    expect(isShown(id('review.day.measured'))).toBe(false)
    expect(direction()).toBeUndefined()
  })
})

describe('the row in Me', () => {
  const row = () => screen.getByTestId('tabs.me.notifications')

  it.each<[string, Options, string]>([
    ['both on', {}, 'Check-in at 20:00 · Review on Sunday'],
    ['only the check-in', { reminders: { weeklyReviewReminderOn: false } }, 'Check-in at 20:00'],
    ['only the review', { reminders: { checkInReminderOn: false } }, 'Review on Sunday'],
    ['both off', { reminders: { checkInReminderOn: false, weeklyReviewReminderOn: false } }, 'Reminders are off'],
    ['the score off', { consent: false }, 'Check-in at 20:00'],
    ['the score paused', { isPaused: true }, 'Check-in at 20:00'],
    ['the score off and the check-in off', { consent: false, reminders: { checkInReminderOn: false } }, 'Reminders are off'],
    ['Japanese', { language: 'ja' }, 'チェック：20:00・ふりかえり：日曜日'],
  ])('%s', async (_name, options, text) => {
    await openApp({ at: '/me', ...options })
    expect(within(row()).getByText(text)).toBeOnTheScreen()
  })

  it.each(['blocked', 'canAsk'] as const)("reminders can't come (%s)", async (permission) => {
    mockPhone.permission = permission
    await openApp({ at: '/me' })
    expect(within(row()).getByText('Reminders are off')).toBeOnTheScreen()
  })

  it("the permission can't be read: the settings", async () => {
    mockPhone.permission = 'unknown'
    await openApp({ at: '/me' })
    expect(within(row()).getByText('Check-in at 20:00 · Review on Sunday')).toBeOnTheScreen()
  })

  // The weekday of the next review, not the day that counts today (notifications.md, NT7 1).
  const toMonday: ReviewDayEntry = { fromDay: '2026-12-03', day: 'mon' }
  const toSaturday: ReviewDayEntry = { fromDay: '2027-01-01', day: 'sat' }
  it.each<[string, ReviewDay, ReviewDayEntry | null, string, string]>([
    ['last review Sunday 29 November, changed on Monday 30: next is Monday 7 December', 'sun', toMonday, '2026-11-30', 'Monday'],
    ['changed on Sunday 27 December (weekly review 2): the review of Monday 28 stays', 'mon', toSaturday, '2026-12-27', 'Monday'],
    ['the same change, on Monday 28', 'mon', toSaturday, '2026-12-28', 'Monday'],
    ['the same change, on 29 December: next is Saturday 2 January', 'mon', toSaturday, '2026-12-29', 'Saturday'],
    ['the same change, on 30 December', 'mon', toSaturday, '2026-12-30', 'Saturday'],
    ['the same change, on 31 December', 'mon', toSaturday, '2026-12-31', 'Saturday'],
    ['no change', 'mon', null, '2026-12-29', 'Monday'],
  ])('the review day: %s', async (_name, setupDay, entry, today, weekday) => {
    const before = historyFromSetup(setupDay)
    const history = entry ? withReviewDay(before, entry) : before
    await openApp({ at: '/me', now: new Date(`${today}T15:00:00`), reviewDays: { ...createReviewDays().reviewDays, history } })
    expect(within(row()).getByText(`Check-in at 20:00 · Review on ${weekday}`)).toBeOnTheScreen()
  })

  it('opens the screen; after Back it has the focus and says what changed', async () => {
    await openApp({ at: '/me' })
    await press('tabs.me.notifications')
    expect(screen).toHavePathname('/notifications')
    await turn(id('review.switch'), false)
    focus.mockClear()
    await press(id('back'))
    expect(screen).toHavePathname('/me')
    expect(focus).toHaveBeenLastCalledWith('tabs.me.notifications')
    expect(within(row()).getByText('Check-in at 20:00')).toBeOnTheScreen()
  })

  it('Extras is the row after it; after Back it has the focus', async () => {
    await openApp({ at: '/me' })
    const rows = screen.getAllByTestId(/^tabs\.me\./).map((node) => node.props.testID as string)
    expect(rows[rows.indexOf('tabs.me.notifications') + 1]).toBe('tabs.me.extras')
    await press('tabs.me.extras')
    expect(screen).toHavePathname('/extras')
    focus.mockClear()
    await act(async () => router.back())
    await settle()
    expect(focus).toHaveBeenLastCalledWith('tabs.me.extras')
  })

  it('opened by a link, Back goes to Me', async () => {
    await openApp()
    await press(id('back'))
    expect(screen).toHavePathname('/me')
  })

  it('a link before setup is finished goes to the start', async () => {
    await openApp({ completedAt: null })
    expect(screen).toHavePathname('/')
  })
})

it('Japanese: お知らせ stays in one piece on both switches, and a screen reader gets the plain label', async () => {
  await openApp({ language: 'ja' })
  for (const [name, start] of [
    ['checkIn.switch', 'チェックの'],
    ['review.switch', '週のふりかえりの'],
  ] as const) {
    const drawn = screen.getByText(`${start}${joinCharacters('お知らせ')}`, { normalizer: (text) => text })
    expect(drawn.props.accessibilityLabel).toBe(`${start}お知らせ`)
    expect(screen.getByTestId(id(name)).props.accessibilityLabel).toBe(`${start}お知らせ`)
  }
})

describe.each(['en', 'az', 'ja'])('195%% text in %s', (language) => {
  it.each([
    [390, 'light'],
    [360, 'dark'],
  ] as const)('%s wide, %s: no text is cut, in each state', async (width, scheme) => {
    mockScreen = { fontScale: 1.95, width, scheme }
    mockPhone.permission = 'blocked'
    await openApp({ language, reviewDays: createReviewDays().reviewDays })
    await press(id('review.time'))
    const texts = screen.getAllByText(/./, { includeHiddenElements: true })
    expect(texts.length).toBeGreaterThan(15)
    texts.forEach((text) => {
      expect(text.props.numberOfLines).toBeUndefined()
      expect(StyleSheet.flatten(text.props.style).height).toBeUndefined()
    })
  })
})

it('Azerbaijani: a day on a button starts with a capital letter', async () => {
  await openApp({ language: 'az', reviewDays: createReviewDays().reviewDays })
  expect(within(screen.getByTestId(id('review.day.monday'))).getByText('Bazar ertəsi')).toBeOnTheScreen()
  expect(within(screen.getByTestId(id('review.day.saturday'))).getByText('Şənbə')).toBeOnTheScreen()
})

it.each([
  ['az', 'Settings (Ayarlar), sonra Apps (Tətbiqlər), sonra Hale, sonra Notifications (Bildirişlər)'],
  ['ja', '設定、次に、アプリ、次に、Hale、次に、通知'],
])('%s: the arrows in the spoken path are read as "then"', async (language, spoken) => {
  mockPhone.permission = 'blocked'
  await openApp({ language })
  expect(within(screen.getByTestId(id('state.blocked'))).getByText(/→/).props.accessibilityLabel).toBe(spoken)
})
