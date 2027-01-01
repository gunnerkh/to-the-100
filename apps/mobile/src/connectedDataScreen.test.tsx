import { act, fireEvent, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { HealthAdapter, HealthPlatform } from '@tothe100/platform-health'
import type { HealthImportFloor } from '@tothe100/platform-sync'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AccessibilityInfo, AppState, Text, type AppStateStatus } from 'react-native'
import ConnectedDataHelpRoute from './app/connected-data/help'
import ConnectedDataRoute from './app/connected-data/index'
import { setUpCheckIn } from './checkInTestHarness'
import { deletingLineDelayMs, longTitleMaxFontSizeMultiplier } from './consts'
import { ConnectHealthScreen } from './components'
import { createHealthConsentChanges } from './healthConsentChanges'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createHealthPhone, type HealthPhone } from './healthPhoneTestHarness'
import type { HealthConnection } from './onboardingAnswers'
import { joinCharacters } from './japaneseBreaks'

// Me → Connected data (docs/design/connected-data.md). The way in from Me, Home and Activity: connectHealth.test.tsx.

// As in connectHealth.test.tsx: a test sees the testID of what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string } } | null) => view?.props?.testID ?? 'view' },
    jest.requireActual('react-native'),
  ),
)

let appStateListeners = new Set<(state: AppStateStatus) => void>()
let focus: jest.SpyInstance
beforeEach(() => {
  appStateListeners = new Set()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.add(changed)
    return { remove: () => void appStateListeners.delete(changed) }
  })
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
})
afterEach(() => jest.restoreAllMocks())

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))
const comeBack = async () => {
  await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
  await settle()
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const isShown = (testID: string) => screen.queryByTestId(testID) !== null
const lastFocus = () => focus.mock.calls.at(-1)?.[0]
const textOf = (item: string) => screen.getByTestId(`connectedData.item.${item}`)

const openedAt = new Date(2026, 11, 14, 15, 0)

type Options = {
  platform?: HealthPlatform
  saved?: HealthConnection | null
  consent?: boolean
  phone?: Partial<HealthPhone>
  // The days with steps; the nights end on the same days.
  days?: readonly string[]
  language?: string
  floor?: () => Promise<HealthImportFloor>
  // The same for this page only: the check-in, which also reads Health, then has no delete protection and asks nothing.
  pageFloor?: () => Promise<HealthImportFloor>
  // Opened from Me, and not by a link with nothing under it.
  isFromMe?: boolean
  link?: string
}

const openScreen = async ({ platform = 'android', saved = 'connected', consent = true, phone: initial = { allowed: ['steps', 'sleep'] }, days = [], language, floor, pageFloor = floor, isFromMe = false, link = '/connected-data' }: Options = {}) => {
  const phone = createHealthPhone(platform, initial)
  const found = { days }
  const { readDailySteps, readSleepSegments } = phone.adapter
  phone.adapter.readDailySteps = async (range) => (await readDailySteps(range)).map((day) => (found.days.includes(day.date) ? day : { ...day, steps: null }))
  phone.adapter.readSleepSegments = async (range) => (await readSleepSegments(range)).filter(({ end }) => found.days.some((day) => new Date(`${day}T07:00:00`).getTime() === end.getTime()))
  const pageReads = jest.fn()
  const pageAdapter: HealthAdapter = {
    ...phone.adapter,
    readDailySteps: (range) => {
      pageReads('steps')
      return phone.adapter.readDailySteps(range)
    },
    readSleepSegments: (range) => {
      pageReads('sleep')
      return phone.adapter.readSleepSegments(range)
    },
  }
  const changes = createHealthConsentChanges()
  const openUrl = jest.fn(async () => undefined)
  const app = setUpCheckIn({
    now: openedAt,
    onboarding: { healthConnection: platform === 'ios' && saved === 'connected' ? 'requested' : saved },
    consent,
    language,
    services: {
      healthAdapter: floor ? createFlooredHealthAdapter(phone.adapter, floor, async () => true) : phone.adapter,
      healthReader: (isWanted) => (pageFloor ? createFlooredHealthAdapter(pageAdapter, pageFloor, async () => true, isWanted) : pageAdapter),
      healthImportFloor: pageFloor,
      openUrl,
    },
    onHealthConsentChanged: changes.subscribe,
  })
  const Layout = () => (
    <app.Providers>
      <Stack screenOptions={{ headerShown: false }} />
    </app.Providers>
  )
  const view = await renderRouter(
    {
      _layout: Layout,
      me: () => <Text testID="stub.me">me</Text>,
      'health-consent': () => <Text testID="stub.connectStep">step</Text>,
      'connected-data/index': ConnectedDataRoute,
      'connected-data/help': ConnectedDataHelpRoute,
    },
    { initialUrl: isFromMe ? '/me' : link },
  )
  if (isFromMe) await act(async () => router.push('/connected-data'))
  await settle()
  // Another phone's answer, as a sync brings it.
  const answerElsewhere = async (granted: boolean) => {
    const latest = app.repository.consents.at(-1)
    if (!latest) throw new Error('No health agreement')
    app.repository.consents.push({ ...latest, id: `consent-${app.repository.consents.length}`, granted, recordedAt: '2026-12-14T15:01:00.000Z' })
    await act(async () => changes.notify())
    await settle()
  }
  const readCount = () => [phone.adapter.getPermissionStatus, readDailySteps, readSleepSegments].reduce((sum, read) => sum + jest.mocked(read).mock.calls.length, 0)
  return { ...phone, found, openUrl, answerElsewhere, readCount, pageReads, pathname: () => view.getPathname() }
}

describe('the rows', () => {
  it('Android, all allowed: the newest day of each, one element per row, and "Open Health Connect"', async () => {
    const app = await openScreen({ days: ['2026-12-03', '2026-12-13'] })
    expect(screen.getByTestId('connectedData.title')).toHaveTextContent('Connected data')
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: yesterday')
    expect(textOf('steps')).toHaveProp('accessibilityLabel', 'Steps, latest data yesterday')
    expect(textOf('steps')).toHaveProp('accessible', true)
    expect(textOf('sleep')).toHaveTextContent('SleepLatest data: yesterday')
    // Only what the app reads today, and no values.
    for (const item of ['workouts', 'weight', 'height', 'birthYear', 'sex', 'wheelchair']) expect(isShown(`connectedData.item.${item}`)).toBe(false)
    expect(screen.queryByText(/9[,.]?000/)).toBeNull()

    expect(isShown('connectedData.help')).toBe(false)
    await press('connectedData.openHealthConnect')
    expect(app.adapter.openSettings).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['2026-12-14', 'en', 'Latest data: today'],
    ['2026-12-03', 'en', 'Latest data: 3 December'],
    ['2026-12-14', 'az', 'Son məlumat: bu gün'],
    ['2026-12-03', 'ja', '最新のデータ：12月3日'],
  ])('%s in %s: "%s"', async (day, language, line) => {
    await openScreen({ days: [day], language })
    expect(textOf('steps')).toHaveTextContent(new RegExp(`${line}$`))
  })

  it('Android: turned off in Health Connect shows at once on return; the other stays', async () => {
    const app = await openScreen({ days: ['2026-12-14'] })
    expect(isShown('connectedData.item.steps.off')).toBe(false)
    app.phone.allowed = ['sleep']
    await comeBack()
    expect(screen.getByTestId('connectedData.item.steps.off')).toHaveTextContent('Off in Health Connect')
    expect(textOf('steps')).toHaveProp('accessibilityLabel', 'Steps. Off in Health Connect')
    expect(textOf('sleep')).toHaveTextContent('SleepLatest data: today')
  })

  it('iPhone, nothing arrives: "No data found", never "off"', async () => {
    await openScreen({ platform: 'ios' })
    for (const item of ['steps', 'sleep']) {
      expect(textOf(item)).toHaveTextContent(/No data found for the last 30 days\.$/)
      expect(isShown(`connectedData.item.${item}.off`)).toBe(false)
    }
    expect(screen.queryByText(/\b(off|on) in\b/i)).toBeNull()
    expect(isShown('connectedData.openHealthConnect')).toBe(false)
  })

  it('new data shows on return, without a loading state in between', async () => {
    const app = await openScreen({ platform: 'ios' })
    app.found.days = ['2026-12-14']
    await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
    expect(isShown('connectedData.state.loading')).toBe(false)
    await settle()
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  // Dr. Fatima, 27 Dec 2026: the app must not promise that past scores stay.
  it.each([
    ['en', "What's already saved stays, but your recent scores may change."],
    ['az', 'Artıq yadda saxlanılanlar qalır, amma son günlərdəki ballarınız dəyişə bilər.'],
    ['ja', 'すでに保存されているものは残りますが、最近のスコアは変わることがあります。'],
  ])('%s: the first paragraph ends with what happens to recent scores', async (language, sentence) => {
    await openScreen({ language })
    expect(screen.getByText(sentence, { exact: false })).toBeOnTheScreen()
  })

  it('what happens to saved data stands under the list; the arrows are read as words', async () => {
    await openScreen()
    const saved = screen.getByTestId('connectedData.saved')
    expect(saved).toHaveTextContent(/^If you turn an item off.*To delete it, go to Me → Privacy and data → Delete my health information\./)
    expect(screen.getByLabelText(/^To delete it, go to Me, then Privacy and data, then Delete my health information\./)).toBeOnTheScreen()
  })
})

it('health information deleted 5 days ago: "Nothing has arrived yet."', async () => {
  await openScreen({ days: ['2026-12-05'], floor: async () => ({ canReadHealth: true, healthImportSince: new Date(2026, 11, 9, 12, 0).toISOString() }) })
  expect(textOf('steps')).toHaveTextContent('StepsNothing has arrived yet.')
  expect(textOf('sleep')).toHaveTextContent('SleepNothing has arrived yet.')
})

describe('iPhone: the steps in words', () => {
  it('opens from the row, which has the focus again after Back', async () => {
    const app = await openScreen({ platform: 'ios' })
    expect(lastFocus()).toBe('connectedData.title')
    expect(screen.getByTestId('connectedData.help')).toHaveTextContent(/^Choose what Hale can read/)
    await press('connectedData.help')
    expect(app.pathname()).toBe('/connected-data/help')
    expect(screen.getByTestId('connectedData.helpPage.title')).toHaveTextContent('Choose what Hale can read')
    for (const step of ['1. Open the Health app.', '2. Tap your picture or initials at the top.', '3. Tap Apps, then Hale.', '4. Turn items on or off.']) {
      expect(screen.getByLabelText(step)).toBeOnTheScreen()
    }
    focus.mockClear()
    await press('connectedData.helpPage.back')
    expect(app.pathname()).toBe('/connected-data')
    expect(lastFocus()).toBe('connectedData.help')
  })

  it('Japanese: データを選ぶ stays on one line in the row and the title; a screen reader gets the plain text', async () => {
    await openScreen({ platform: 'ios', language: 'ja' })
    const plain = 'ハレが読み込めるデータを選ぶ'
    const drawn = `ハレが読み込める${joinCharacters('データを選ぶ')}`
    expect(screen.getByText(drawn)).toBeOnTheScreen()
    expect(screen.getByTestId('connectedData.help')).toHaveProp('accessibilityLabel', plain)
    await press('connectedData.help')
    expect(screen.getByTestId('connectedData.helpPage.title')).toHaveTextContent(drawn)
    expect(screen.getByTestId('connectedData.helpPage.title')).toHaveProp('accessibilityLabel', plain)
  })

  it('both titles grow to 150% at most: the Japanese one would break inside a word at 200%', async () => {
    await openScreen({ platform: 'ios' })
    expect(screen.getByTestId('connectedData.title')).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
    await press('connectedData.help')
    expect(screen.getByTestId('connectedData.helpPage.title')).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
  })

  it('opened by a link on Android: Connected data instead', async () => {
    const app = await openScreen({ link: '/connected-data/help', days: ['2026-12-14'] })
    expect(app.pathname()).toBe('/connected-data')
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  it('opened by a link on iPhone: the steps, and Back goes to Connected data', async () => {
    const app = await openScreen({ platform: 'ios', link: '/connected-data/help' })
    expect(isShown('connectedData.helpPage.steps')).toBe(true)
    await press('connectedData.helpPage.back')
    expect(app.pathname()).toBe('/connected-data')
  })

  it('opened by a link with health information off: closes to Me', async () => {
    const app = await openScreen({ platform: 'ios', link: '/connected-data/help', consent: false })
    expect(app.pathname()).toBe('/me')
  })
})

describe('the other states', () => {
  it.each<[string, Partial<HealthPhone>]>([
    ['the status', { sdk: 'throws' }],
    ['a reading', { allowed: ['steps', 'sleep'], fails: true }],
  ])('%s fails: no rows, never "No data found"; "Try again" brings the rows', async (_name, phone) => {
    const app = await openScreen({ phone, days: ['2026-12-14'] })
    expect(screen.getByTestId('connectedData.state.error')).toHaveTextContent(/This setting couldn't be loaded\.$/)
    expect(isShown('connectedData.item.steps')).toBe(false)
    expect(screen.queryByText(/No data found/)).toBeNull()

    Object.assign(app.phone, { sdk: 'ready', allowed: ['steps', 'sleep'], fails: false })
    await press('connectedData.tryAgain')
    expect(isShown('connectedData.state.error')).toBe(false)
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
    expect(lastFocus()).toBe('connectedData.title')
  })

  it.each<[string, Partial<HealthPhone>]>([
    ['the status', { sdk: 'throws' }],
    ['a reading', { allowed: ['steps', 'sleep'], fails: true }],
  ])('%s fails again: the message goes while it tries, comes back, and is read again', async (_name, phone) => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    // The preset mocks it already: calls of earlier tests are still there.
    announce.mockClear()
    const app = await openScreen({ platform: 'ios', phone })
    const message = "This setting couldn't be loaded."
    const readOut = () => announce.mock.calls.filter(([text]) => text === message).length
    expect(readOut()).toBe(1)
    let letGo = () => undefined as void
    const { getPermissionStatus } = app.adapter
    app.adapter.getPermissionStatus = async () => {
      await new Promise<void>((resolve) => (letGo = resolve))
      return getPermissionStatus()
    }
    await press('connectedData.tryAgain')
    expect(isShown('connectedData.state.error')).toBe(false)
    await wait(deletingLineDelayMs)
    expect(isShown('connectedData.state.loading')).toBe(true)
    await act(async () => letGo())
    await settle()
    expect(isShown('connectedData.state.loading')).toBe(false)
    expect(isShown('connectedData.state.error')).toBe(true)
    expect(readOut()).toBe(2)
  })

  it('the delete protection holds the reading back: the same', async () => {
    const floor = { current: { canReadHealth: false, reason: 'offline' } as HealthImportFloor }
    await openScreen({ floor: async () => floor.current, days: ['2026-12-14'] })
    expect(isShown('connectedData.state.error')).toBe(true)
    floor.current = { canReadHealth: true, healthImportSince: null }
    await press('connectedData.tryAgain')
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  it('the delete protection could not be read for one item only: the same, not "No data found" for it', async () => {
    const open: HealthImportFloor = { canReadHealth: true, healthImportSince: null }
    const pageFloor = jest.fn(async () => open).mockImplementationOnce(async () => open).mockRejectedValueOnce(new Error('failed'))
    await openScreen({ pageFloor, days: ['2026-12-14'] })
    expect(isShown('connectedData.state.error')).toBe(true)
    expect(screen.queryByText(/No data found/)).toBeNull()
    await press('connectedData.tryAgain')
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  // A date corrected by the server moves the delete protection without a new health erase on this phone.
  it('only the delete protection moved: the older day goes before the new reading is there', async () => {
    const floor = { current: { canReadHealth: true, healthImportSince: null } as HealthImportFloor }
    const app = await openScreen({ floor: async () => floor.current, days: ['2026-12-05'] })
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: 5 December')
    floor.current = { canReadHealth: true, healthImportSince: new Date(2026, 11, 9, 12, 0).toISOString() }
    app.adapter.readDailySteps = () => new Promise(() => undefined)
    await comeBack()
    expect(screen.queryByText(/Latest data/)).toBeNull()
  })

  // Signed in, the server is asked once after the app opens (`healthImportFloor` in appSync.ts); later reads need no internet.
  it('signed in, app just opened offline: "couldn\'t be loaded"; once online, coming back shows the rows, and going offline keeps them', async () => {
    const net = { isOnline: false, isChecked: false }
    const floor = async (): Promise<HealthImportFloor> => {
      if (net.isOnline) net.isChecked = true
      return net.isChecked ? { canReadHealth: true, healthImportSince: null } : { canReadHealth: false, reason: 'offline' }
    }
    await openScreen({ floor, days: ['2026-12-14'] })
    expect(isShown('connectedData.state.error')).toBe(true)
    expect(isShown('connectedData.item.steps')).toBe(false)
    net.isOnline = true
    await comeBack()
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
    net.isOnline = false
    await comeBack()
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  it('the phone has not answered yet: a spinner after the usual delay, no rows', async () => {
    const never = createHealthPhone('android').adapter
    jest.mocked(never.getPermissionStatus).mockReturnValue(new Promise(() => undefined))
    const app = setUpCheckIn({ onboarding: { healthConnection: 'connected' }, services: { healthAdapter: never } })
    await renderRouter({ _layout: () => <app.Providers><Stack /></app.Providers>, 'connected-data/index': ConnectedDataRoute }, { initialUrl: '/connected-data' })
    await settle()
    expect(isShown('connectedData.state.loading')).toBe(false)
    await wait(deletingLineDelayMs)
    expect(isShown('connectedData.state.loading')).toBe(true)
    expect(isShown('connectedData.saved')).toBe(false)
  })

  it('Android, every item turned off later: Connect, with the text about saved data', async () => {
    const app = await openScreen({ phone: { allowed: [] } })
    expect(isShown('connectedData.item.steps')).toBe(false)
    expect(screen.getByTestId('connectedData.state.notConnected')).toHaveTextContent('The app reads your steps and sleep from Health Connect for your score and suggestions. It never changes anything there.')
    expect(isShown('connectedData.saved')).toBe(true)
    await press('connectedData.connect')
    expect(app.pathname()).toBe('/health-consent')
  })

  it('never connected: Connect, without that text', async () => {
    await openScreen({ saved: null, platform: 'ios' })
    expect(screen.getByTestId('connectedData.connect')).toHaveTextContent('Connect Apple Health')
    expect(isShown('connectedData.saved')).toBe(false)
  })

  it('Health Connect missing: the Play Store, and nothing else', async () => {
    const app = await openScreen({ phone: { sdk: 'notInstalled' } })
    expect(screen.getByTestId('connectedData.state.notInstalled')).toHaveTextContent('Install Health Connect to add your steps automatically')
    expect(isShown('connectedData.connect')).toBe(false)
    await press('connectedData.openPlayStore')
    expect(app.openUrl).toHaveBeenCalledTimes(1)
  })

  it('a phone that cannot share health data: the text, no button', async () => {
    await openScreen({ phone: { sdk: 'unsupported' } })
    expect(isShown('connectedData.state.unsupported')).toBe(true)
    expect(isShown('connectedData.connect')).toBe(false)
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('health information off, opened by a link: closes to Me, and nothing was read', async () => {
    const app = await openScreen({ consent: false })
    expect(app.pathname()).toBe('/me')
    expect(app.adapter.getPermissionStatus).not.toHaveBeenCalled()
  })
})

it('the title of the Connect step grows to 150% at most: its long Azerbaijani word would break at 200%', async () => {
  const app = setUpCheckIn({ language: 'az', services: { healthAdapter: createHealthPhone('ios').adapter } })
  await renderRouter({ _layout: () => <app.Providers><Stack /></app.Providers>, index: () => <ConnectHealthScreen onClose={jest.fn()} /> })
  await settle()
  expect(screen.getByTestId('me.connectHealth.title')).toHaveProp('maxFontSizeMultiplier', longTitleMaxFontSizeMultiplier)
})

describe('health information turned off while the page is open', () => {
  it.each(['android', 'ios'] as const)('%s: closes to Me, no row stays, and nothing more is read, also on return', async (platform) => {
    const app = await openScreen({ platform, days: ['2026-12-14'] })
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
    await app.answerElsewhere(false)
    expect(app.pathname()).toBe('/me')
    expect(isShown('connectedData.screen')).toBe(false)
    const reads = app.readCount()
    await comeBack()
    expect(app.readCount()).toBe(reads)
  })

  // The page asks the delete protection first, then again for each item.
  it.each([
    ['first', 1],
    ['second', 2],
  ])('during the %s lookup of the delete protection: Health is not read any more', async (_name, stuckAt) => {
    let lookUps = 0
    let isStuck = true
    const waiting: (() => void)[] = []
    const pageFloor = async (): Promise<HealthImportFloor> => {
      lookUps += 1
      if (isStuck && lookUps >= stuckAt) await new Promise<void>((resolve) => void waiting.push(resolve))
      return { canReadHealth: true, healthImportSince: null }
    }
    const app = await openScreen({ pageFloor, days: ['2026-12-14'] })
    expect(lookUps).toBeGreaterThanOrEqual(stuckAt)
    await app.answerElsewhere(false)
    // From now on every lookup answers at once.
    isStuck = false
    await act(async () => waiting.forEach((resolve) => resolve()))
    await settle()
    expect(app.pageReads).not.toHaveBeenCalled()
  })

  it('during a reading: what comes later is not shown', async () => {
    const app = await openScreen({ days: ['2026-12-14'] })
    let letGo = () => undefined as void
    const { readDailySteps } = app.adapter
    app.adapter.readDailySteps = async (range) => {
      await new Promise<void>((resolve) => (letGo = resolve))
      return readDailySteps(range)
    }
    await comeBack()
    await app.answerElsewhere(false)
    await act(async () => letGo())
    await settle()
    expect(app.pathname()).toBe('/me')
    expect(screen.queryByText(/Latest data/)).toBeNull()
  })

  it.each([
    ['from Me', true],
    ['by a link, with nothing under it', false],
  ])('iPhone, opened %s, with the steps in words on top: both pages close to Me', async (_name, isFromMe) => {
    const app = await openScreen({ platform: 'ios', days: ['2026-12-14'], isFromMe })
    await press('connectedData.help')
    await app.answerElsewhere(false)
    expect(screen.queryByText(/Latest data/, { includeHiddenElements: true })).toBeNull()
    expect(app.pathname()).toBe('/me')
    expect(isShown('connectedData.screen')).toBe(false)
  })

  it('iPhone, Back from the steps in words at the same moment: Me, and never a page without a way out', async () => {
    const app = await openScreen({ platform: 'ios' })
    await press('connectedData.help')
    await act(async () => {
      void fireEvent.press(screen.getByTestId('connectedData.helpPage.back'))
      void app.answerElsewhere(false)
    })
    await settle()
    expect(app.pathname()).toBe('/me')
  })
})

describe('taken away in the settings of the phone, and allowed again', () => {
  it('Android, both: Connect with the text about saved data, then the rows again', async () => {
    const app = await openScreen({ days: ['2026-12-14'] })
    app.phone.allowed = []
    await comeBack()
    expect(isShown('connectedData.state.notConnected')).toBe(true)
    expect(isShown('connectedData.saved')).toBe(true)
    expect(screen.queryByText(/Latest data/)).toBeNull()
    app.phone.allowed = ['steps', 'sleep']
    await comeBack()
    expect(isShown('connectedData.connect')).toBe(false)
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  it('Android, one: its row is off, and it is not read; allowed again, its date is back', async () => {
    const app = await openScreen({ days: ['2026-12-14'] })
    const { readDailySteps } = app.adapter
    const readSteps = jest.fn(readDailySteps)
    app.adapter.readDailySteps = readSteps
    app.phone.allowed = ['sleep']
    await comeBack()
    expect(isShown('connectedData.item.steps.off')).toBe(true)
    expect(readSteps).not.toHaveBeenCalled()
    app.phone.allowed = ['steps', 'sleep']
    await comeBack()
    expect(isShown('connectedData.item.steps.off')).toBe(false)
    expect(textOf('steps')).toHaveTextContent('StepsLatest data: today')
  })

  it('Android, one, while the other is still being read: "Off" at once, and the other keeps its date', async () => {
    const app = await openScreen({ days: ['2026-12-14'] })
    app.adapter.readSleepSegments = () => new Promise(() => undefined)
    app.phone.allowed = ['sleep']
    await comeBack()
    expect(textOf('steps')).toHaveTextContent('StepsOff in Health Connect')
    expect(textOf('sleep')).toHaveTextContent('SleepLatest data: today')
  })

  // Apple answers a refused read with no data, so nothing on the page may say that an item is off.
  it.each(['en', 'az', 'ja'])('iPhone, %s: only what was found; never off, on or refused', async (language) => {
    const { t } = createI18n({ language })
    const app = await openScreen({ platform: 'ios', days: ['2026-12-14'], language })
    app.found.days = []
    await comeBack()
    for (const item of ['steps', 'sleep'] as const) {
      expect(textOf(item)).toHaveProp('accessibilityLabel', `${t(`connectedData.item.${item}`)}. ${t('connectedData.nothingRecent')}`)
      expect(isShown(`connectedData.item.${item}.off`)).toBe(false)
    }
    expect(screen.queryByText(t('connectedData.offInHealthConnect'))).toBeNull()
    expect(screen.queryByText(/Health Connect/)).toBeNull()
    app.found.days = ['2026-12-14']
    await comeBack()
    expect(textOf('steps')).toHaveTextContent(t('connectedData.latest', { date: t('connectedData.today') }), { exact: false })
  })
})

it.each(['android', 'ios'] as const)('%s: the page never opens a prompt, and reads only steps and sleep', async (platform) => {
  const app = await openScreen({ platform, phone: { allowed: ['steps', 'sleep'], fails: true }, days: ['2026-12-14'] })
  await press('connectedData.tryAgain')
  app.phone.fails = false
  await press('connectedData.tryAgain')
  app.phone.allowed = ['sleep']
  await comeBack()
  app.phone.allowed = []
  await comeBack()
  for (const other of [app.adapter.requestPermissions, app.adapter.readWorkouts, app.adapter.readWeights, app.adapter.readProfileDetails]) expect(other).not.toHaveBeenCalled()
})
