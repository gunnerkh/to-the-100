import { noAreaAnswers } from './areasToAddTestHarness'
import { noSavedReadings } from './savedReadings'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { HealthDataType, HealthPlatform } from '@tothe100/platform-health'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import type { TFunction } from 'i18next'
import { AccessibilityInfo, AppState, Platform, type AppStateStatus } from 'react-native'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import HomeRoute from './app/(tabs)/index'
import MeRoute from './app/(tabs)/me'
import AreaRoute from './app/area/[pillar]/index'
import ConnectedDataHelpRoute from './app/connected-data/help'
import ConnectedDataRoute from './app/connected-data/index'
import CountryRoute from './app/country'
import HealthConsentRoute from './app/health-consent'
import LanguageRoute from './app/language'
import ScoreInfoRoute from './app/how-score-works'
import ProfileRoute from './app/profile/index'
import WhyScoreMovedRoute from './app/why-score-moved'
import { initialAppLockSnapshot } from './appLock'
import { setUpCheckIn } from './checkInTestHarness'
import { formattersFor } from './components/AreaDetailScreen/areaFormat'
import { NextStepCard } from './components/AreaDetailScreen/NextStepCard'
import { WhatCountsSection } from './components/AreaDetailScreen/WhatCountsSection'
import { createHealthConsentChanges } from './healthConsentChanges'
import { createHealthPhone, type HealthPhone } from './healthPhoneTestHarness'
import { AppLockContext, WeeklyReviewContext, type AppLockContextValue, type WeeklyReviewContextValue } from './hooks'
import { expectEndFlushLink } from './linkTestHarness'
import { emptyProfile, parseAnswers, type HealthConnection } from './onboardingAnswers'

// RF-154 (permissions 7.1): connecting Apple Health or Health Connect after setup. The real routes, gate and store run
// here; the phone's prompt stays open until a test answers it.

// The test renderer has no native views, so here findNodeHandle answers the testID (or the role, for a title): a test
// then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (view: { props?: { testID?: string; accessibilityRole?: string } } | null) => view?.props?.testID ?? view?.props?.accessibilityRole ?? 'view' },
    jest.requireActual('react-native'),
  ),
)

let mockGate: AiConsentGate
jest.mock('./aiConsentServices', () => ({ appAiConsentGate: () => mockGate }))
jest.mock('./exportServices', () => ({ createAppExportMyData: () => jest.fn() }))
jest.mock('./snapServices', () => ({ isAppAiReadingAvailable: () => false }))
jest.mock('./onboardingServices', () => ({ appAccountGate: () => undefined, canSignIn: () => false, isSignedIn: async () => false, openAppSync: async () => null }))

// Profile lists weights and waists, which are read by the weekly review: here there are none.
const ProfileWithNoMeasures = () => (
  <WeeklyReviewContext.Provider value={{ status: 'ready', data: { periodic: [], healthWeights: [] } } as unknown as WeeklyReviewContextValue}>
    <ProfileRoute />
  </WeeklyReviewContext.Provider>
)

const noAppLock: AppLockContextValue = {
  snapshot: initialAppLockSnapshot,
  setEnabled: async () => 'saveError',
  confirmIdentity: async () => true,
  checkScreenLock: async () => undefined,
}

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

// renderRouter turns fake timers on. Long enough for the reads, the writes and the next frame.
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))
const comeBack = async () => {
  await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
  await settle()
}
const press = async (testID: string) => {
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}
const isShown = (testID: string) => screen.queryByTestId(testID) !== null
const lastFocus = async () => {
  await settle()
  return focus.mock.calls.at(-1)?.[0]
}

type Options = {
  at?: string
  platform?: HealthPlatform
  saved?: HealthConnection | null
  consent?: boolean
  phone?: Partial<HealthPhone>
  language?: string
  // Runs before the saved answers are read: a slow or failed start.
  readFirst?: () => Promise<number>
  completedAt?: string | null
  // Profile reads the tobacco row: with the quit plan provider, as in the app.
  hasQuitPlan?: boolean
}

const openApp = async ({ at = '/me', platform = 'android', saved = null, consent = false, phone: initial, language, readFirst, completedAt, hasQuitPlan = false }: Options = {}) => {
  jest.replaceProperty(Platform, 'OS', platform)
  const phone = createHealthPhone(platform, initial)
  const changes = createHealthConsentChanges()
  const openUrl = jest.fn(async () => undefined)
  const app = setUpCheckIn({
    // Activity and its links are there after "No" to the wheelchair question.
    onboarding: { healthConnection: saved, profile: { ...emptyProfile, wheelchair: false } },
    consent,
    language,
    services: { healthAdapter: phone.adapter, openUrl },
    onHealthConsentChanged: changes.subscribe,
    readHealthEraseCount: readFirst,
    completedAt,
    tobacco: hasQuitPlan ? null : undefined,
  })
  let ids = 0
  mockGate = createAiConsentGate({
    openConsents: async () => app.repository,
    openSync: async () => null,
    newId: () => `new-${(ids += 1)}`,
    now: () => new Date('2026-12-23T10:00:00.000Z'),
    region: 'GB',
    onHealthConsentChanged: changes.notify,
  })
  const Layout = () => (
    <app.Providers>
      <AppLockContext.Provider value={noAppLock}>
        <Stack screenOptions={{ headerShown: false }} />
      </AppLockContext.Provider>
    </app.Providers>
  )
  const view = await renderRouter(
    {
      _layout: Layout,
      index: HomeRoute,
      me: MeRoute,
      'area/[pillar]/index': AreaRoute,
      'health-consent': HealthConsentRoute,
      'connected-data/index': ConnectedDataRoute,
      'connected-data/help': ConnectedDataHelpRoute,
      country: CountryRoute,
      language: LanguageRoute,
      'profile/index': ProfileWithNoMeasures,
      'how-score-works': ScoreInfoRoute,
      'why-score-moved': WhyScoreMovedRoute,
    },
    { initialUrl: at },
  )
  await settle()
  return {
    ...phone,
    openUrl,
    pathname: () => view.getPathname(),
    repository: app.repository,
    savedConnection: () => parseAnswers(app.repository.state?.answers).healthConnection,
    turnOffElsewhere: async () => {
      await act(async () => void (await mockGate.answerHealth({ granted: false, market: 'uk', language: 'en' })))
      await settle()
    },
  }
}

const agree = async () => {
  await press('snap.healthConsent.checkbox')
  await press('snap.healthConsent.agree')
}
const agreeFromMe = async () => {
  await press('me.privacy.healthData')
  await agree()
}
// The step, opened from its row in Me with health information on.
const openStep = async (options: Options = {}) => {
  const app = await openApp({ consent: true, ...options })
  await press('me.connectedData')
  await press('connectedData.connect')
  expect(isShown('me.connectHealth')).toBe(true)
  return app
}
const both: HealthDataType[] = ['steps', 'sleep']

describe('after "Agree and continue" in Me', () => {
  it('the step opens; the phone asks only after Connect; steps are read without a restart', async () => {
    const app = await openApp()
    await agreeFromMe()

    expect(screen.getByTestId('me.connectHealth.title')).toHaveTextContent('Bring in your steps and sleep')
    expect(screen.getByTestId('me.connectHealth.body')).toHaveTextContent(/from Health Connect for your score/)
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(app.adapter.readDailySteps).not.toHaveBeenCalled()

    await press('me.connectHealth.connect')
    expect(app.adapter.requestPermissions).toHaveBeenCalledTimes(1)
    await app.prompts[0]!.answer(both)
    await settle()

    expect(screen.getByTestId('me.connectHealth.state.connected')).toHaveTextContent(/will show on Home once Health Connect shares them/)
    expect(app.savedConnection()).toBe('connected')
    expect(app.adapter.readDailySteps).toHaveBeenCalled()

    await press('me.connectHealth.done')
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.connectedData')).toBe(true)
    expect(await lastFocus()).toBe('me.privacy.healthData')
  })

  it('"Not now": nothing is read or saved, the row stays, and no second offer', async () => {
    const app = await openApp()
    await agreeFromMe()
    await press('me.connectHealth.notNow')

    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.connectedData')).toBe(true)
    expect(await lastFocus()).toBe('me.privacy.healthData')
    expect(app.savedConnection()).toBeNull()
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(app.repository.consents.at(-1)).toMatchObject({ granted: true })
    await comeBack()
    expect(isShown('me.connectHealth')).toBe(false)
  })

  it('already connected: straight back to Me', async () => {
    await openApp({ saved: 'connected', phone: { allowed: ['steps'] } })
    await agreeFromMe()
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('snap.healthConsent')).toBe(false)
    expect(isShown('me.privacy.healthData.on')).toBe(true)
  })

  it('the phone never says whether it is connected: the saved answer decides after a second', async () => {
    const app = await openApp({ saved: 'connected' })
    jest.mocked(app.adapter.getPermissionStatus).mockReturnValue(new Promise(() => undefined))
    await agreeFromMe()
    expect(isShown('snap.healthConsent')).toBe(true)
    await waitFor(() => expect(isShown('snap.healthConsent')).toBe(false), { timeout: 3000 })
    expect(isShown('me.connectHealth')).toBe(false)
  })

  it('an unsupported phone: no step and no row', async () => {
    await openApp({ phone: { sdk: 'unsupported' } })
    await agreeFromMe()
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.privacy.healthData.on')).toBe(true)
    await press('me.connectedData')
    expect(isShown('connectedData.state.unsupported')).toBe(true)
    expect(isShown('connectedData.connect')).toBe(false)
  })

  it('a "yes" that does not count: no step', async () => {
    await openApp()
    jest.spyOn(mockGate, 'hasHealthConsent').mockResolvedValue(false)
    await agreeFromMe()
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('snap.healthConsent')).toBe(true)
  })

  it('"Continue without agreeing": no step and no row', async () => {
    await openApp()
    await press('me.privacy.healthData')
    await press('snap.healthConsent.decline')
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.connectedData')).toBe(false)
  })
})

describe('back in Me from Connected data', () => {
  it('its row has the focus', async () => {
    await openApp({ consent: true, saved: 'connected', phone: { allowed: ['steps'] } })
    await press('me.connectedData')
    focus.mockClear()
    await press('connectedData.back')
    expect(await lastFocus()).toBe('me.connectedData')
  })

  it('health information was turned off meanwhile, so the row is gone: the health row has the focus', async () => {
    const app = await openApp({ consent: true, saved: 'connected', phone: { allowed: ['steps'] } })
    await press('me.connectedData')
    focus.mockClear()
    await app.turnOffElsewhere()
    expect(app.pathname()).toBe('/me')
    expect(isShown('me.connectedData')).toBe(false)
    expect(await lastFocus()).toBe('me.privacy.healthData')
  })
})

// The button moved from Privacy and data to Connected data (connected-data.md 4).
describe('Connect on Connected data', () => {
  it.each<[string, Options, boolean]>([
    ['never asked', {}, true],
    ['refused in setup', { saved: 'denied' }, true],
    ['Health Connect was missing in setup, installed since', { saved: 'notInstalled' }, true],
    ['Health Connect is missing', { saved: 'notInstalled', phone: { sdk: 'notInstalled' } }, false],
    ['all access removed later', { saved: 'connected' }, true],
    ['only steps allowed', { saved: 'connected', phone: { allowed: ['steps'] } }, false],
    ['asked on iPhone', { saved: 'requested', platform: 'ios' }, false],
    ['not supported', { phone: { sdk: 'unsupported' } }, false],
    ['health information off', { consent: false }, false],
  ])('%s', async (_name, options, isShownThere) => {
    await openApp({ at: '/connected-data', consent: true, ...options })
    expect(isShown('connectedData.connect')).toBe(isShownThere)
  })

  it.each([
    ['android', 'Connect to Health Connect'],
    ['ios', 'Connect Apple Health'],
  ] as const)('%s: its own text', async (platform, label) => {
    await openApp({ at: '/connected-data', consent: true, platform })
    expect(screen.getByTestId('connectedData.connect')).toHaveTextContent(label)
  })

  it('✕: focus goes back to the button', async () => {
    await openStep()
    await press('me.connectHealth.close')
    expect(isShown('me.connectHealth')).toBe(false)
    expect(await lastFocus()).toBe('connectedData.connect')
  })

  it('health information off: the agreement comes first', async () => {
    await openApp({ at: '/health-consent?step=connect' })
    expect(isShown('snap.healthConsent')).toBe(true)
    expect(isShown('me.connectHealth')).toBe(false)
  })
})

describe('the states of the step', () => {
  it('connecting: only Connect is dimmed', async () => {
    const app = await openStep()
    await press('me.connectHealth.connect')

    expect(screen.getByTestId('me.connectHealth.busy')).toHaveTextContent('Loading…')
    expect(screen.getByTestId('me.connectHealth.connect')).toBeDisabled()
    expect(screen.getByTestId('me.connectHealth.notNow')).toBeEnabled()
    expect(screen.getByTestId('me.connectHealth.close')).toBeEnabled()
    await press('me.connectHealth.connect')
    expect(app.adapter.requestPermissions).toHaveBeenCalledTimes(1)
  })

  it.each(['me.connectHealth.notNow', 'me.connectHealth.close'])('the prompt never answers: %s closes, and a late "yes" is saved and opens nothing', async (button) => {
    const app = await openStep()
    await press('me.connectHealth.connect')
    await press(button)
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('connectedData.connect')).toBe(true)

    await app.prompts[0]!.answer(both)
    await settle()
    expect(app.savedConnection()).toBe('connected')
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('connectedData.screen')).toBe(true)
    expect(isShown('connectedData.connect')).toBe(false)
  })

  it('Android, connected: "Open Health Connect" next to "Close"; the result gets focus', async () => {
    const app = await openStep()
    await press('me.connectHealth.connect')
    await app.prompts[0]!.answer(['sleep'])
    await settle()

    expect(focus.mock.calls.at(-1)?.[0]).toBe('me.connectHealth.state.connected')
    await press('me.connectHealth.openHealthConnect')
    expect(app.adapter.openSettings).toHaveBeenCalledTimes(1)
    await comeBack()
    expect(isShown('me.connectHealth.state.connected')).toBe(true)
  })

  it('iPhone, asked: only "Close"', async () => {
    const app = await openStep({ platform: 'ios' })
    await press('me.connectHealth.connect')
    await app.prompts[0]!.answer([])
    await settle()

    expect(screen.getByTestId('me.connectHealth.state.connected')).toHaveTextContent(/open Apple Health and check/)
    expect(isShown('me.connectHealth.openHealthConnect')).toBe(false)
    await press('me.connectHealth.done')
    expect(isShown('connectedData.connect')).toBe(false)
  })

  it('one was already allowed: no prompt, the Connected page at once', async () => {
    const app = await openStep({ phone: { allowed: ['steps'] } })
    await press('me.connectHealth.connect')
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(isShown('me.connectHealth.state.connected')).toBe(true)
  })

  it('Health Connect not installed: Play Store, and the step again once it is installed', async () => {
    const app = await openStep()
    app.phone.sdk = 'notInstalled'
    await press('me.connectHealth.connect')
    expect(screen.getByTestId('me.connectHealth.title')).toHaveTextContent('Install Health Connect to add your steps automatically')
    expect(isShown('me.connectHealth.state.notInstalled')).toBe(true)
    await press('me.connectHealth.openPlayStore')
    expect(app.openUrl).toHaveBeenCalledTimes(1)
    await comeBack()
    expect(isShown('me.connectHealth.state.notInstalled')).toBe(true)

    app.phone.sdk = 'ready'
    await comeBack()
    expect(screen.getByTestId('me.connectHealth.title')).toHaveTextContent('Bring in your steps and sleep')
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
  })

  it('refused, then refused again: "Open Health Connect", and allowing there connects', async () => {
    const app = await openStep()
    await press('me.connectHealth.connect')
    await app.prompts[0]!.answer([])
    await settle()
    expect(screen.getByTestId('me.connectHealth.state.denied')).toHaveTextContent('No problem. You can add things yourself and connect later in Me.')
    await press('me.connectHealth.done')

    await press('connectedData.connect')
    await press('me.connectHealth.connect')
    await app.prompts[1]!.answer([])
    await settle()
    expect(screen.getByTestId('me.connectHealth.title')).toHaveTextContent('Turn on access in Health Connect')
    expect(isShown('me.connectHealth.state.deniedAgain')).toBe(true)

    await press('me.connectHealth.openHealthConnect')
    await comeBack()
    expect(isShown('me.connectHealth.state.deniedAgain')).toBe(true)
    app.phone.allowed = ['steps']
    await comeBack()
    expect(isShown('me.connectHealth.state.connected')).toBe(true)
    expect(app.savedConnection()).toBe('connected')
  })

  it('an error after an earlier refusal: "Refused", not "Refused again"', async () => {
    const app = await openStep({ saved: 'denied' })
    await press('me.connectHealth.connect')
    await app.prompts[0]!.fail()
    await settle()
    expect(isShown('me.connectHealth.state.denied')).toBe(true)
  })

  it('unsupported, found only after the tap: "Close", and the row is gone', async () => {
    const app = await openStep()
    app.phone.sdk = 'unsupported'
    await press('me.connectHealth.connect')
    expect(isShown('me.connectHealth.state.unsupported')).toBe(true)
    await press('me.connectHealth.done')
    expect(isShown('connectedData.connect')).toBe(false)
  })

  it('health information turned off on another phone while the step is open: the phone is not asked, and the step closes', async () => {
    const app = await openStep()
    await app.turnOffElsewhere()
    await press('me.connectHealth.connect')
    expect(app.adapter.requestPermissions).not.toHaveBeenCalled()
    expect(isShown('me.connectHealth')).toBe(false)
  })

  it('turned off while the phone asks: a late "yes" is not saved, and the step closes', async () => {
    const app = await openStep()
    await press('me.connectHealth.connect')
    await app.turnOffElsewhere()
    await app.prompts[0]!.answer(both)
    await settle()
    expect(app.savedConnection()).toBeNull()
    expect(isShown('me.connectHealth')).toBe(false)
  })
})

describe('after a country change', () => {
  const changeToJapan = async () => {
    await press('me.privacy.country')
    await press('me.country.option.jp')
    await press('me.countryDialog.confirm')
  }

  it('not connected: the step follows the new agreement, and focus goes back to "Your country"', async () => {
    await openApp({ consent: true })
    await changeToJapan()
    await agree()
    expect(isShown('me.connectHealth')).toBe(true)
    await press('me.connectHealth.notNow')
    expect(isShown('me.connectedData')).toBe(true)
    expect(await lastFocus()).toBe('me.privacy.country')
  })

  it('connected: no step', async () => {
    await openApp({ consent: true, saved: 'connected', phone: { allowed: both } })
    await changeToJapan()
    await agree()
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.privacy.country')).toBe(true)
  })

  it('the old "yes" returns without a question: no step, the row shows', async () => {
    await openApp({ consent: true })
    await changeToJapan()
    await press('snap.healthConsent.close')
    await press('me.privacy.country')
    await press('me.country.option.uk')
    expect(isShown('me.connectHealth')).toBe(false)
    expect(isShown('me.connectedData')).toBe(true)
  })
})

describe('the links on Home and Activity', () => {
  it('Home: the Connect text; focus goes back to it, else to the Steps row', async () => {
    const app = await openApp({ at: '/', consent: true })
    expect(screen.getByText('No step data')).toBeOnTheScreen()
    expect(screen.getByTestId('home.today.connectHealth')).toHaveTextContent('Connect to Health Connect')
    expect(isShown('home.today.checkSettings')).toBe(false)

    await press('home.today.connectHealth')
    await press('me.connectHealth.notNow')
    expect(await lastFocus()).toBe('home.today.connectHealth')

    await press('home.today.connectHealth')
    await press('me.connectHealth.connect')
    await app.prompts[0]!.answer(both)
    await settle()
    await press('me.connectHealth.done')
    expect(isShown('home.today.connectHealth')).toBe(false)
    expect(screen.queryByText('No step data')).toBeNull()
    expect(await lastFocus()).toBe('home.today.stepsRow')
  })

  it('Home: "Turn it on" and a "yes" lead to the step too', async () => {
    await openApp({ at: '/' })
    await press('home.score.state.off')
    await agree()
    await press('me.connectHealth.notNow')
    expect(await lastFocus()).toBe('home.today.stepsRow')
  })

  it('Activity: the next step card opens the step, and gets focus back', async () => {
    await openApp({ at: '/area/activity', consent: true })
    expect(isShown('area.detail.nextStep.checkSettings')).toBe(false)
    expect(screen.getByTestId('area.detail.nextStep.connectHealth')).toHaveTextContent('Connect to Health Connect')
    await press('area.detail.nextStep.connectHealth')
    await press('me.connectHealth.close')
    expect(await lastFocus()).toBe('area.detail.nextStep.connectHealth')
  })

  // The part list shows only once another part of the area has a value, so the section stands alone here.
  it.each<[string, Options, string | null]>([
    ['not connected', {}, 'Connect to Health Connect'],
    ['connected', { saved: 'connected', phone: { allowed: ['steps'] } }, 'Check settings'],
    ['unsupported', { phone: { sdk: 'unsupported' } }, null],
  ])('"What counts" under Steps, %s', async (_name, { saved = null, phone: initial }, label) => {
    const app = setUpCheckIn({ onboarding: { healthConnection: saved }, services: { healthAdapter: createHealthPhone('android', initial).adapter } })
    const onOpen = jest.fn()
    const onOpenHealth = jest.fn()
    await render(
      <app.Providers>
        <WhatCountsSection
          pillar="activity"
          state="partial"
          parts={[{ id: 'steps', max: 8, earned: null }]}
          input={null}
          format={formattersFor(((key: string) => key) as TFunction, 'en-GB')}
          smokeAtHome={null}
          measuredDate={() => ''}
          gapContext={{ card: 'none', answers: noAreaAnswers, isWeekAnswered: false, savedLineKey: null, isAreaBuilding: false, isUnread: false }}
          savedReadings={noSavedReadings}
          today="2026-12-02"
          expiredLine={(day) => day}
          readingDate={(day) => day}
          onOpen={onOpen}
          onOpenReadings={onOpen}
          onOpenHealth={onOpenHealth}
          onTryAgain={jest.fn()}
        />
      </app.Providers>,
    )
    if (label === null) {
      await screen.findByTestId('area.detail.part.steps')
      expect(isShown('area.detail.addPart.steps')).toBe(false)
      return
    }
    const link = await screen.findByTestId('area.detail.addPart.steps')
    expect(link).toHaveTextContent(label)
    expectEndFlushLink('area.detail.addPart.steps')
    await fireEvent.press(link)
    expect(onOpenHealth).toHaveBeenCalledWith(label === 'Check settings' ? 'connectedData' : 'connectHealth', expect.anything())
    expect(onOpen).not.toHaveBeenCalled()
  })

  // Steps read earlier still count after access was removed. "Add now" or a connect button beside "You have all 8 points"
  // sounds as if something is still needed; the missing part has its own link under "What counts" (pillar-detail 5).
  it.each<[string, Options]>([
    ['not connected', {}],
    ['connected', { saved: 'connected', phone: { allowed: ['steps'] } }],
    ['unsupported', { phone: { sdk: 'unsupported' } }],
  ])('the next step card with all points has no button or link, %s', async (_name, { saved = null, phone: initial }) => {
    const app = setUpCheckIn({ onboarding: { healthConnection: saved }, services: { healthAdapter: createHealthPhone('android', initial).adapter } })
    await render(
      <app.Providers>
        <NextStepCard step={{ kind: 'allPoints', points: 8 }} pillar="activity" area="Activity" locale="en-GB" onOpen={jest.fn()} onOpenHealth={jest.fn()} onMakeFocus={jest.fn()} />
      </app.Providers>,
    )
    expect(await screen.findByTestId('area.detail.nextStep.allPoints')).toHaveTextContent('You have all 8 points from the parts measured now.')
    expect(screen.queryAllByRole('button')).toEqual([])
    expect(screen.queryAllByRole('link')).toEqual([])
  })

  it('Activity: connected from there, focus goes to the title', async () => {
    await openApp({ at: '/area/activity', consent: true, phone: { allowed: both } })
    await press('area.detail.nextStep.connectHealth')
    await press('me.connectHealth.connect')
    await press('me.connectHealth.done')
    expect(isShown('area.detail.nextStep.connectHealth')).toBe(false)
    expect(await lastFocus()).toBe('area.detail.header')
  })

  it('unsupported phone: "No step data" and no link', async () => {
    for (const at of ['/', '/area/activity']) {
      await openApp({ at, consent: true, phone: { sdk: 'unsupported' } })
      expect(isShown('home.today.connectHealth') || isShown('area.detail.nextStep.connectHealth')).toBe(false)
      expect(isShown('home.today.checkSettings') || isShown('area.detail.nextStep.checkSettings')).toBe(false)
      if (at === '/') expect(screen.getByText('No step data')).toBeOnTheScreen()
      await screen.unmount()
    }
  })

  it.each([
    ['/', 'home.today.checkSettings'],
    ['/area/activity', 'area.detail.nextStep.checkSettings'],
  ])('connected, no steps yet, %s: "Check settings" opens Connected data and has the focus again after Back', async (at, link) => {
    const app = await openApp({ at, consent: true, saved: 'requested', platform: 'ios', phone: { fails: true } })
    expect(isShown('home.today.connectHealth') || isShown('area.detail.nextStep.connectHealth')).toBe(false)
    expect(screen.getByTestId(link)).toHaveTextContent('Check settings')
    await press(link)
    expect(app.pathname()).toBe('/connected-data')
    focus.mockClear()
    await press('connectedData.back')
    expect(app.pathname()).toBe(at)
    expect(await lastFocus()).toBe(link)
  })

  it('from "Why your score moved": the step follows, and focus goes to the title', async () => {
    await openApp({ at: '/why-score-moved' })
    await press('progress.why.turnOn')
    await agree()
    focus.mockClear()
    await press('me.connectHealth.notNow')
    expect(await lastFocus()).toBe('progress.why.title')
  })

  it('from "How your score works": the step follows, focus goes to the title, and no other screen moves focus for it later', async () => {
    await openApp({ at: '/me' })
    await press('tabs.me.howScoreWorks')
    await press('scoreInfo.turnOn')
    await agree()
    await press('me.connectHealth.notNow')
    expect(await lastFocus()).toBe('scoreInfo.screen.title')
    focus.mockClear()
    await press('scoreInfo.back')
    await settle()
    expect(focus).not.toHaveBeenCalledWith('me.privacy.healthData')
    expect(isShown('me.connectedData')).toBe(true)
  })
})

it('Azerbaijani: the step has its own text, with the app name filled in', async () => {
  await openStep({ language: 'az' })
  expect(screen.getByTestId('me.connectHealth.title')).toHaveTextContent('Addım və yuxu məlumatlarınızı qoşun')
  expect(screen.getByTestId('me.connectHealth.body')).toHaveTextContent(/Health Connect tətbiqindən/)
})

it('Me → Profile: the row opens the screen, and has the focus again after Back', async () => {
  await openApp({ at: '/me', hasQuitPlan: true })
  await press('tabs.me.profile')
  expect(screen).toHavePathname('/profile')
  focus.mockClear()
  await press('me.profile.back')
  expect(await lastFocus()).toBe('tabs.me.profile')
})

describe('Me → Language and units (step 1, 1c and 1e)', () => {
  it('the row names the language in use, opens the screen, and has the focus again after Back', async () => {
    await openApp({ at: '/me' })
    expect(screen.getByTestId('tabs.me.language')).toHaveTextContent(/^Language and units.*English · kg · cm/)
    await press('tabs.me.language')
    expect(screen).toHavePathname('/language')
    expect(isShown('me.language.title')).toBe(true)
    focus.mockClear()
    await press('me.language.back')
    expect(await lastFocus()).toBe('tabs.me.language')
  })

  it('opened by a link, Back goes to Me', async () => {
    await openApp({ at: '/language' })
    await press('me.language.back')
    await settle()
    expect(screen).toHavePathname('/me')
  })
})

describe('a link that starts the app: /health-consent?step=connect (RF-209)', () => {
  const at = '/health-consent?step=connect'

  // Only the start is slow. Resolves what is stored about the agreement before and after it.
  const startSlowly = async (consent: boolean) => {
    let finishRead: (count: number) => void = () => undefined
    const app = await openApp({ at, consent, readFirst: () => new Promise((resolve) => { finishRead = resolve }) })
    const before = [...app.repository.consents]
    expect(isShown('onboarding.loading')).toBe(true)
    expect(isShown('snap.healthConsent.agree')).toBe(false)
    expect(isShown('me.connectHealth')).toBe(false)
    await act(async () => finishRead(0))
    await settle()
    return { app, before }
  }

  it('a slow start with the agreement given: the Connect step, never the agreement, and no decision is written', async () => {
    const { app, before } = await startSlowly(true)
    expect(isShown('me.connectHealth')).toBe(true)
    expect(isShown('snap.healthConsent.agree')).toBe(false)
    expect(app.repository.consents).toEqual(before)
  })

  it('a slow start without the agreement: the agreement, and no decision is written', async () => {
    const { app, before } = await startSlowly(false)
    expect(isShown('snap.healthConsent.agree')).toBe(true)
    expect(isShown('me.connectHealth')).toBe(false)
    expect(app.repository.consents).toEqual(before)
  })

  it('a start that cannot read the answers: the error, then "Try again" opens the Connect step', async () => {
    let attempts = 0
    const readFirst = async () => {
      attempts += 1
      if (attempts === 1) throw new Error('database')
      return 0
    }
    const app = await openApp({ at, consent: true, readFirst })
    const before = [...app.repository.consents]
    expect(isShown('snap.healthConsent.agree')).toBe(false)
    await press('onboarding.storageError.tryAgain')
    expect(isShown('me.connectHealth')).toBe(true)
    expect(app.repository.consents).toEqual(before)
  })

  it('with setup not finished it goes to Home, and no decision is written', async () => {
    const app = await openApp({ at, completedAt: null })
    expect(app.pathname()).toBe('/')
    expect(isShown('snap.healthConsent.agree')).toBe(false)
    expect(isShown('me.connectHealth')).toBe(false)
    // Only the one the test started with.
    expect(app.repository.consents.map(({ id }) => id)).toEqual(['consent'])
  })

  it('"Not now" with nothing under it goes to Home', async () => {
    const app = await openApp({ at, consent: true })
    await press('me.connectHealth.notNow')
    expect(app.pathname()).toBe('/')
  })
})
