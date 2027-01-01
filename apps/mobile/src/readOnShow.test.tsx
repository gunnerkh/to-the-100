import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { router, Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { useState, type ReactElement, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, Platform, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { setUpCheckIn } from './checkInTestHarness'
import { AiConsentView, CheckInSheet, HealthConsentView, HomeScreen, PrivacySection, QuitDateScreen, SignOutScreen } from './components'
import { StatusMessage } from './components/OnboardingParts'
import { newNotice, unreadNotice } from './hooks'
import { emptyAnswers, emptyBaseline, emptyTobacco, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, createRouteMap, storeMemoryHealthDecision, type MemoryRepository } from './onboardingTestHarness'

// RF-186: iPhone has no live regions, so VoiceOver said nothing when a short message came up. Each message is read once,
// again when the same thing happens again, and the focus stays where it is. Android keeps its live region alone.

const i18n = createI18n({ language: 'en' })
const texts = {
  setupSave: i18n.t('onboarding.saveError'),
  tickBox: i18n.t('onboarding.consent.tickBoxError'),
  finish: i18n.t('onboarding.save.finishError'),
  checkInSave: i18n.t('checkIn.saveError'),
  save: i18n.t('common.saveError'),
  aiSave: i18n.t('aiConsent.saveError'),
  quitSave: i18n.t('quitPlan.setup.saveError'),
  load: i18n.t('checkIn.loadError'),
  signOutFailed: i18n.t('account.signOut.failed'),
}

let announce: jest.SpyInstance
let focus: jest.SpyInstance
const timesRead = (text: string) => announce.mock.calls.filter(([said]) => said === text).length

beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  // The React Native test setup shares one mock between tests.
  announce.mockClear()
  focus.mockClear()
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

const inApp = (element: ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } }}>
    <I18nextProvider i18n={i18n}>{element}</I18nextProvider>
  </SafeAreaProvider>
)
const settle = () => act(async () => undefined)
const press = async (testID: string) => {
  // `renderRouter` turns fake timers on, and "Connect" in setup ignores taps for a second after a message.
  if ('clock' in setTimeout) await act(async () => void jest.advanceTimersByTime(1000))
  await fireEvent.press(await screen.findByTestId(testID))
  await settle()
}

describe('StatusMessage', () => {
  it('iPhone: read once when it appears, not again when the screen draws again, and the focus stays', async () => {
    const view = await render(inApp(<StatusMessage text="Not saved" />))
    await view.rerender(inApp(<StatusMessage text="Not saved" />))
    expect(announce.mock.calls).toEqual([['Not saved']])
    expect(focus).not.toHaveBeenCalled()
  })

  it('iPhone: read again when it went away and came back, and for each new notice while it stays', async () => {
    const first = newNotice()
    const view = await render(inApp(<StatusMessage text="Not saved" notice={first} />))
    await view.rerender(inApp(<StatusMessage text="Not saved" notice={first} />))
    expect(timesRead('Not saved')).toBe(1)
    await view.rerender(inApp(<StatusMessage text="Not saved" notice={newNotice()} />))
    expect(timesRead('Not saved')).toBe(2)
    await view.rerender(inApp(<></>))
    await view.rerender(inApp(<StatusMessage text="Not saved" />))
    expect(timesRead('Not saved')).toBe(3)
  })

  it('iPhone: a notice that one page read is not read by the next', async () => {
    const notice = newNotice()
    await render(
      inApp(
        <>
          <StatusMessage text="Not saved" notice={notice} />
          <StatusMessage text="Not saved" notice={notice} />
        </>,
      ),
    )
    expect(timesRead('Not saved')).toBe(1)
  })

  it('iPhone: a silent one says nothing', async () => {
    await render(inApp(<StatusMessage isSilent text="Not saved" />))
    expect(announce).not.toHaveBeenCalled()
  })

  it('Android: never announced, and still a polite live region', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const view = await render(inApp(<StatusMessage text="Not saved" notice={newNotice()} testID="message" />))
    await view.rerender(inApp(<StatusMessage text="Not saved" notice={newNotice()} testID="message" />))
    expect(announce).not.toHaveBeenCalled()
    expect(screen.getByTestId('message')).toHaveProp('accessibilityLiveRegion', 'polite')
  })

  it('iPhone: a page under another one waits until it is in front, and then reads it once', async () => {
    let fail: () => void = () => undefined
    const Below = () => {
      const [hasFailed, setHasFailed] = useState(false)
      fail = () => setHasFailed(true)
      return inApp(hasFailed ? <StatusMessage text="Below" /> : <></>)
    }
    await renderRouter({ _layout: () => <Stack />, index: Below, above: () => <Text>Above</Text> }, { initialUrl: '/' })
    await act(async () => router.push('/above'))
    await act(async () => fail())
    expect(screen.getByText('Below', { includeHiddenElements: true })).toBeTruthy()
    expect(announce).not.toHaveBeenCalled()
    await act(async () => router.back())
    expect(timesRead('Below')).toBe(1)
    await act(async () => router.push('/above'))
    await act(async () => router.back())
    expect(timesRead('Below')).toBe(1)
  })

  it('iPhone: a message that is there when a page opens is read once', async () => {
    await renderRouter({ _layout: () => <Stack />, index: () => <Text>First</Text>, next: () => inApp(<StatusMessage text="Offline" />) }, { initialUrl: '/' })
    await act(async () => router.push('/next'))
    expect(timesRead('Offline')).toBe(1)
  })

  it('of two kinds of failure, the one not read yet counts', () => {
    const read = { wasRead: true }
    const unread = newNotice()
    expect(unreadNotice(read, unread)).toBe(unread)
    expect(unreadNotice(null, read)).toBe(read)
    expect(unreadNotice(null, null)).toBeNull()
  })
})

const openSetup = async (step: string, path: string, prepare: (repository: MemoryRepository) => void = () => undefined, services = {}) => {
  const repository = createMemoryRepository({ currentStep: step, answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  prepare(repository)
  await renderRouter(createRouteMap(repository, createFakeServices(services), 'en'), { initialUrl: `/onboarding/${path}` })
  await settle()
  return repository
}
const failing = async () => {
  throw new Error('disk full')
}

describe('setup', () => {
  it('"Connect" without a tick: read at each tap, the focus stays on the button', async () => {
    await openSetup('consent', 'consent')
    await press('onboarding.consent.connectHealth')
    expect(timesRead(texts.tickBox)).toBe(1)
    focus.mockClear()
    await press('onboarding.consent.connectHealth')
    await press('onboarding.consent.connectHealth')
    expect(timesRead(texts.tickBox)).toBe(3)
    expect(focus).not.toHaveBeenCalled()
  })

  it('a "no" that fails twice is read twice, and the general message never', async () => {
    await openSetup('consent', 'consent', (repository) => {
      repository.recordHealthDecision = failing
    })
    await press('onboarding.consent.notNow')
    expect(timesRead(texts.save)).toBe(1)
    await press('onboarding.consent.notNow')
    expect(timesRead(texts.save)).toBe(2)
    expect(timesRead(texts.setupSave)).toBe(0)
  })

  it('a "no" that is saved while the health answers are not removed: read on the next page, which shows it', async () => {
    await openSetup('consent', 'consent', (repository) => {
      repository.saveState = failing
    })
    await press('onboarding.consent.notNow')
    expect(screen.getByText(texts.setupSave)).toBeOnTheScreen()
    expect(timesRead(texts.setupSave)).toBe(1)
  })

  it('an earlier answer fails while the agreement hides that message: read on the page that shows it', async () => {
    let fail: () => void = () => undefined
    const held = new Promise<void>((_resolve, reject) => (fail = () => reject(new Error('disk full'))))
    await openSetup('mainFocus', 'focus', (repository) => {
      repository.saveState = () => held
    })
    await press('onboarding.focus.option.sleep')
    await press('onboarding.focus.continue')
    await press('onboarding.consent.connectHealth')
    await act(async () => fail())
    expect(screen.queryByText(texts.setupSave)).toBeNull()
    expect(timesRead(texts.setupSave)).toBe(0)
    await press('onboarding.back')
    expect(await screen.findByText(texts.setupSave)).toBeOnTheScreen()
    expect(timesRead(texts.setupSave)).toBe(1)
  })

  it('an answer that is not saved: read once, not again on the next pages, and again for the next answer', async () => {
    await openSetup('tobacco', 'tobacco', (repository) => {
      storeMemoryHealthDecision(repository)
      repository.saveState = failing
    })
    await press('onboarding.tobacco.answer.never')
    expect(timesRead(texts.setupSave)).toBe(1)
    await press('onboarding.tobacco.continue')
    await screen.findByTestId('onboarding.alcohol')
    expect(screen.getByText(texts.setupSave)).toBeOnTheScreen()
    expect(timesRead(texts.setupSave)).toBe(1)
    await press('onboarding.alcohol.answer.noOrRarely')
    expect(timesRead(texts.setupSave)).toBe(2)
  })

  it('a new answer that fails together with the page change before it: read again', async () => {
    const repository = await openSetup('tobacco', 'tobacco', (opened) => {
      storeMemoryHealthDecision(opened)
      opened.saveState = failing
    })
    await press('onboarding.tobacco.answer.never')
    expect(timesRead(texts.setupSave)).toBe(1)
    let fail: () => void = () => undefined
    const held = new Promise<void>((_resolve, reject) => (fail = () => reject(new Error('disk full'))))
    repository.saveState = () => held
    await press('onboarding.tobacco.continue')
    await press('onboarding.alcohol.answer.noOrRarely')
    expect(timesRead(texts.setupSave)).toBe(1)
    await act(async () => fail())
    expect(timesRead(texts.setupSave)).toBe(2)
  })

  it.each([
    ['save', true],
    ['save', false],
    ['rhythm', true],
  ] as const)('finishing fails on %s, signed in %s: only its own message, at each tap', async (step, isSignedIn) => {
    await openSetup(
      step,
      step,
      (repository) => {
        repository.saveState = failing
      },
      { isSignedIn: async () => isSignedIn },
    )
    await press(isSignedIn ? `onboarding.${step}.continue` : 'onboarding.save.notNow')
    await waitFor(() => expect(timesRead(texts.finish)).toBe(1))
    await press(isSignedIn ? 'onboarding.finishFailed.tryAgain' : 'onboarding.save.notNow')
    await waitFor(() => expect(timesRead(texts.finish)).toBe(2))
    expect(timesRead(texts.setupSave)).toBe(0)
  })
})

describe('the agreements after setup', () => {
  const nothing = () => undefined
  it.each([
    ['AI reading', 'snap.aiConsent.agree', i18n.t('aiConsent.tickBoxError'), <AiConsentView key="ai" isChanged={false} usesCheckbox decline="notNow" isSaving={false} hasSaveError={false} onAgree={nothing} onDecline={nothing} onClose={nothing} />],
    ['health', 'snap.healthConsent.agree', i18n.t('healthConsent.tickBoxError'), <HealthConsentView key="health" market="uk" needsAppUpdate={false} reason={null} failedAnswer={null} isSaving={false} onAgree={nothing} onDecline={nothing} onClose={nothing} />],
  ])('%s: "Tick the box" is read at each tap', async (_name, button, text, view) => {
    await render(inApp(view))
    await press(button)
    await press(button)
    expect(timesRead(text)).toBe(2)
  })

  it('"Turn off" in Me that fails twice is read twice', async () => {
    const gate = createMemoryAiConsentGate('granted')
    await render(
      inApp(<PrivacySection gate={gate} onTurnOnAiReading={nothing} onTurnOnHealthData={nothing} reloadKey={0} exportMyData={jest.fn()} onOpenCountry={nothing} onDeleteHealth={nothing} onDeleteAccount={nothing} />),
    )
    await press('me.privacy.aiReading')
    gate.failNextDecide()
    await press('me.aiOff.confirm')
    expect(timesRead(texts.aiSave)).toBe(1)
    gate.failNextDecide()
    await press('me.aiOff.confirm')
    expect(timesRead(texts.aiSave)).toBe(2)
  })
})

describe('daily screens', () => {
  const nothing = () => undefined

  it('check-in: each answer that is not saved is read, also while the message is still there', async () => {
    const { store, Providers } = setUpCheckIn()
    await render(<Providers><CheckInSheet onClose={nothing} onFinished={nothing} onNeedHelp={nothing} /></Providers>)
    for (const times of [1, 2]) {
      await screen.findByTestId('checkIn.footer.done')
      store.failNextWrite = true
      await press('checkIn.mood.answer.1')
      await screen.findByTestId('checkIn.footer.saveError')
      await waitFor(() => expect(timesRead(texts.checkInSave)).toBe(times))
    }
  })

  it('quit date: a save that fails twice is read twice', async () => {
    const { quitPlanStore, Providers } = setUpCheckIn({
      onboarding: { tobacco: { ...emptyTobacco, status: 'yes', products: ['cigarettes'], perDay: 10, smokeAtHome: false }, baseline: emptyBaseline },
      tobacco: { status: 'current', quitDate: null, products: ['cigarettes'], smokingAtHome: false, answeredOn: '2026-11-20', stoppedAgo: null },
    })
    await render(<Providers><QuitDateScreen mode="start" onBack={nothing} onDone={nothing} /></Providers>)
    await press('quit.setup.option.today')
    if (quitPlanStore) quitPlanStore.failNextWrite = true
    await press('quit.setup.confirm')
    await screen.findByTestId('quit.setup.error')
    expect(timesRead(texts.quitSave)).toBe(1)
    if (quitPlanStore) quitPlanStore.failNextWrite = true
    await press('quit.setup.tryAgain')
    await waitFor(() => expect(timesRead(texts.quitSave)).toBe(2))
  })

  it('Home that cannot be read: one of the two cards says it', async () => {
    const { store, Providers } = setUpCheckIn()
    store.loadDays = failing
    await render(<Providers><HomeScreen onOpen={nothing} /></Providers>)
    await screen.findByTestId('home.score.state.error')
    expect(screen.getAllByText(texts.load)).toHaveLength(2)
    expect(timesRead(texts.load)).toBe(1)
  })

  it('a failed sign-out is read once', async () => {
    const sync = { signOut: failing, wipe: async () => undefined }
    const Wrapper = ({ children }: { children: ReactNode }) => inApp(<>{children}</>)
    await render(<SignOutScreen variant="signOut" openSync={async () => sync} onClose={nothing} onWiped={nothing} onSignInEarlier={nothing} />, { wrapper: Wrapper })
    await press('me.signOut.confirm')
    expect(await screen.findByTestId('me.signOut.failed')).toBeOnTheScreen()
    expect(timesRead(texts.signOutFailed)).toBe(1)
  })
})
