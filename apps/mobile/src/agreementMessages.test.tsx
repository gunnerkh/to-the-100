import { createI18n } from '@tothe100/core-i18n'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import type { ReactElement } from 'react'
import { I18nextProvider } from 'react-i18next'
import { ScrollView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AiConsentView, HealthConsentView } from './components'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, createRouteMap } from './onboardingTestHarness'

// Halimat, 24 Dec 2026. RF-179: at 200% text "Continue without agreeing" moved to where "Connect" was when a tick took the
// message away, so a second tap could store a "no". RF-180: a failed save gave two messages. Heights are Malik's check.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 375, height: 667, scale: 2, fontScale: mockFontScale }),
}))

type Node = { props: Record<string, unknown>; parent: Node | null }
const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
}
const doNothing = () => undefined
const { scrollToEnd } = Object.getPrototypeOf(ScrollView.prototype) as { scrollToEnd: jest.Mock }
const i18n = createI18n({ language: 'az' })
const inApp = (element: ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } }}>
    <I18nextProvider i18n={i18n}>{element}</I18nextProvider>
  </SafeAreaProvider>
)

const openSetup = async () => {
  const repository = createMemoryRepository({ currentStep: 'consent', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
  await renderRouter(createRouteMap(repository, createFakeServices({ region: 'AZ' }), 'az'), { initialUrl: '/onboarding' })
  await screen.findByTestId('onboarding.consent')
  return repository
}

// Answers what makes the next save fail and shows it.
const agreements = {
  setup: {
    ids: { box: 'onboarding.consent.healthDataCheckbox', agree: 'onboarding.consent.connectHealth', decline: 'onboarding.consent.notNow', message: 'onboarding.consent.tickBoxError', tickText: i18n.t('onboarding.consent.tickBoxError'), saveError: 'onboarding.consent.saveError' },
    open: async () => {
      const repository = await openSetup()
      let fail: () => void = doNothing
      repository.recordHealthDecision = () => new Promise((_resolve, reject) => (fail = () => reject(new Error('disk'))))
      return async () => act(async () => fail())
    },
  },
  'health agreement in Me': {
    ids: { box: 'snap.healthConsent.checkbox', agree: 'snap.healthConsent.agree', decline: 'snap.healthConsent.decline', message: 'snap.healthConsent.tickBoxError', tickText: i18n.t('healthConsent.tickBoxError'), saveError: 'snap.healthConsent.saveError' },
    open: async () => {
      const view = (failedAnswer: 'yes' | null) =>
        inApp(<HealthConsentView market="az" needsAppUpdate={false} reason={null} isSaving={false} failedAnswer={failedAnswer} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />)
      const { rerender } = await render(view(null))
      return async () => rerender(view('yes'))
    },
  },
  'AI agreement in Me': {
    ids: { box: 'snap.aiConsent.checkbox', agree: 'snap.aiConsent.agree', decline: 'snap.aiConsent.decline', message: 'snap.aiConsent.tickBoxError', tickText: i18n.t('aiConsent.tickBoxError'), saveError: 'snap.aiConsent.saveError' },
    open: async () => {
      const view = (hasSaveError: boolean) =>
        inApp(<AiConsentView isChanged={false} usesCheckbox decline="notNow" isSaving={false} hasSaveError={hasSaveError} onAgree={doNothing} onDecline={doNothing} onClose={doNothing} />)
      const { rerender } = await render(view(false))
      return async () => rerender(view(true))
    },
  },
}

// 'message': seen and read. 'room': only its space, not seen, and not read on iPhone or Android.
const tickMessage = ({ message, tickText }: { message: string; tickText: string }) => {
  if (screen.queryByTestId(message)) return 'message'
  const found = screen.queryByText(tickText, { includeHiddenElements: true }) as unknown as Node | null
  if (!found) return 'nothing'
  const around: Node[] = []
  for (let node: Node | null = found; node; node = node.parent) around.push(node)
  const isUnseen = around.some(({ props }) => StyleSheet.flatten(props.style as StyleProp<ViewStyle>)?.opacity === 0)
  const isUnread = around.some(({ props }) => props.accessibilityElementsHidden === true && props.importantForAccessibility === 'no-hide-descendants')
  const isAnnounced = around.some(({ props }) => props.accessibilityRole === 'alert' || props.accessibilityLiveRegion === 'polite')
  return isUnseen && isUnread && !isAnnounced ? 'room' : 'neither'
}

beforeEach(() => {
  mockFontScale = 1
})

describe.each(Object.entries(agreements))('nothing moves on a tick: %s (RF-179)', (_name, { ids, open }) => {
  it.each([1, 2])('at %s text a tick hides "Tick the box" and keeps its space, until the next tap on the button', async (fontScale) => {
    mockFontScale = fontScale
    await open()
    expect(tickMessage(ids)).toBe('nothing')
    await press(ids.agree)
    expect(tickMessage(ids)).toBe('message')
    await press(ids.box)
    expect(tickMessage(ids)).toBe('room')
    await press(ids.box)
    expect(tickMessage(ids)).toBe('room')
    await press(ids.agree)
    expect(tickMessage(ids)).toBe('message')
  })

  it.each(['agree', 'decline'] as const)('a tap on "%s" that can’t be saved: its message takes the space', async (button) => {
    const failToSave = await open()
    await press(ids.agree)
    await press(ids.box)
    await press(ids[button])
    // Still being saved: a second tap must not land on the other button.
    expect(tickMessage(ids)).toBe('room')
    await failToSave()
    expect(tickMessage(ids)).toBe('nothing')
    expect(screen.getByTestId(ids.saveError)).toBeOnTheScreen()
  })

  it('an older save error doesn’t come back on a tick', async () => {
    const failToSave = await open()
    await press(ids.box)
    await press(ids.agree)
    await failToSave()
    await press(ids.box)
    await press(ids.agree)
    expect(screen.queryByTestId(ids.saveError)).toBeNull()
    await press(ids.box)
    expect(tickMessage(ids)).toBe('room')
    expect(screen.queryByTestId(ids.saveError)).toBeNull()
  })
})

describe('the message given again into its kept space, at 200% (RF-179)', () => {
  beforeEach(() => void jest.useFakeTimers())
  afterEach(() => void jest.useRealTimers())

  it.each(['health agreement in Me', 'AI agreement in Me'] as const)('%s: comes into view, though the page keeps its height', async (name) => {
    mockFontScale = 2
    const { ids, open } = agreements[name]
    await open()
    const scroll = screen.getByTestId(name === 'AI agreement in Me' ? 'snap.aiConsent.scroll' : 'snap.healthConsent.scroll')
    await press(ids.agree)
    await act(async () => fireEvent(scroll, 'contentSizeChange', 375, 1000))
    await press(ids.box)
    await press(ids.box)
    scrollToEnd.mockClear()
    await press(ids.agree)
    await act(async () => void jest.advanceTimersByTime(50))
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
    // "Read more" opening later must not scroll.
    await act(async () => fireEvent(scroll, 'contentSizeChange', 375, 1500))
    expect(scrollToEnd).toHaveBeenCalledTimes(1)
  })
})

describe('one message when saving fails in setup (RF-180)', () => {
  const { ids } = agreements.setup
  const generalMessage = i18n.t('onboarding.saveError')
  const failing = async () => Promise.reject(new Error('disk'))

  it.each(['agree', 'decline'] as const)('"%s", also on a second try: only the message under the box', async (button) => {
    const repository = await openSetup()
    let fail: () => void = doNothing
    repository.recordHealthDecision = () => new Promise((_resolve, reject) => (fail = () => reject(new Error('disk'))))
    if (button === 'agree') await press(ids.box)
    for (const _try of [1, 2]) {
      await press(ids[button])
      expect(screen.queryByText(generalMessage)).toBeNull()
      await act(async () => fail())
      expect(screen.getByTestId(ids.saveError)).toBeOnTheScreen()
      expect(screen.queryByText(generalMessage)).toBeNull()
    }
    // Nor beside "Tick the box".
    if (button === 'agree') await press(ids.box)
    await press(ids.agree)
    expect(tickMessage(ids)).toBe('message')
    expect(screen.queryByText(generalMessage)).toBeNull()
  })

  it('an error from the screen before stays until the first tap on a button', async () => {
    const repository = createMemoryRepository({ currentStep: 'mainFocus', answers: serializeAnswers(emptyAnswers), completedAt: null, updatedAt: 't0' })
    await renderRouter(createRouteMap(repository, createFakeServices({ region: 'AZ' }), 'az'), { initialUrl: '/onboarding' })
    await screen.findByTestId('onboarding.focus')
    repository.saveState = failing
    await press('onboarding.focus.continue')
    await screen.findByTestId('onboarding.consent')
    expect(await screen.findByText(generalMessage)).toBeOnTheScreen()
    await press(ids.box)
    expect(screen.getByText(generalMessage)).toBeOnTheScreen()
    await press(ids.box)
    await press(ids.agree)
    expect(screen.queryByText(generalMessage)).toBeNull()
  })

  it.each([false, true])('after leaving with a failed answer, the next page (saving works again: %s)', async (worksAgain) => {
    const repository = await openSetup()
    repository.recordHealthDecision = failing
    if (!worksAgain) repository.saveState = failing
    await press(ids.decline)
    expect(await screen.findByTestId(ids.saveError)).toBeOnTheScreen()
    await press('onboarding.back')
    await act(async () => undefined)
    expect(screen.queryByTestId(ids.box)).toBeNull()
    expect(screen.queryByText(generalMessage) === null).toBe(worksAgain)
  })
})
