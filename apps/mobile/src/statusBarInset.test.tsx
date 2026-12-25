import { render, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { TobaccoInput } from '@tothe100/platform-storage'
import type { ReactElement } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { setUpCheckIn } from './checkInTestHarness'
import {
  AreaDetailScreen,
  FocusDetailScreen,
  HealthDebugScreen,
  HomeScreen,
  PlaceholderScreen,
  ProgressScreen,
  QuitDateScreen,
  QuitPlanScreen,
  ScoreInfoScreen,
  WhyMattersScreen,
} from './components'
import { LockScreen } from './components/AppLockProvider/LockScreen'
import { colors, spacing } from './consts'
import { emptyBaseline, emptyTobacco } from './onboardingAnswers'
import { createFakeHealthAdapter } from './onboardingTestHarness'
import { setUpWeeklyReview } from './weeklyReviewTestHarness'

// MF-22 and design README 2 (Status bar): with Android edge-to-edge the status bar is transparent. The top inset must
// sit on the screen's own wrapper view (the nearest view around the scroll view that paints the background), so
// scrolled content is cut off at the bottom of a solid status-bar strip instead of being drawn over the clock. The
// check stops at that wrapper: a top inset on a provider or harness view further out does not count. Each screen's
// scroll content keeps only its own top padding.
// The harnesses all use a 47 pt top inset (onboardingTestHarness); the plain providers below use the same.
const statusBarHeight = 47

const styleOf = (style: unknown) => StyleSheet.flatten(style as Parameters<typeof StyleSheet.flatten>[0])
const paddingTopOf = (style: unknown) => styleOf(style)?.paddingTop

type RenderedNode = ReturnType<typeof screen.getByTestId>

// The screen's wrapper: the nearest view around the scroll view with a background colour.
const screenWrapperOf = (node: RenderedNode) => {
  for (let current = node.parent; current; current = current.parent) {
    const style = styleOf(current.props.style)
    if (style?.backgroundColor !== undefined) return style
  }
  return null
}

const PlainProviders = ({ children }: { children: ReactElement }) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: statusBarHeight, left: 0, right: 0, bottom: 16 } }}>
    <I18nextProvider i18n={createI18n({ language: 'en' })}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const renderWithCheckIn = async (element: ReactElement, setup: Parameters<typeof setUpCheckIn>[0] = {}) => {
  const { Providers } = setUpCheckIn(setup)
  await render(<Providers>{element}</Providers>)
}

const smoker = {
  tobacco: { ...emptyTobacco, status: 'yes' as const, products: ['cigarettes' as const], perDay: 10, smokeAtHome: false },
  alcohol: 'noOrRarely' as const,
  profile: { birthYear: 1965, sex: 'male' as const, heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
  baseline: emptyBaseline,
}
const quittingRow: TobaccoInput = {
  status: 'quitting',
  quitDate: '2026-11-30',
  products: ['cigarettes'],
  smokingAtHome: false,
  answeredOn: '2026-11-20',
  stoppedAgo: null,
}

type Case = {
  name: string
  scrollTestID: string
  contentPaddingTop: number
  renderScreen: () => Promise<unknown>
}

const cases: Case[] = [
  {
    name: 'Home',
    scrollTestID: 'tabs.home',
    contentPaddingTop: spacing.screenPadding,
    renderScreen: async () => {
      await renderWithCheckIn(<HomeScreen onOpen={jest.fn()} />)
      await screen.findByTestId('home.today')
    },
  },
  {
    name: 'Progress',
    scrollTestID: 'tabs.progress',
    contentPaddingTop: spacing.screenPadding,
    renderScreen: async () => {
      await renderWithCheckIn(<ProgressScreen onOpen={jest.fn()} />)
      await screen.findByTestId('tabs.progress.title')
    },
  },
  {
    name: 'Family and Me (PlaceholderScreen)',
    scrollTestID: 'tabs.family',
    contentPaddingTop: spacing.screenPadding,
    renderScreen: () =>
      render(
        <PlainProviders>
          <PlaceholderScreen titleKey="tabs.family" testID="tabs.family" />
        </PlainProviders>,
      ),
  },
  {
    name: 'Focus detail',
    scrollTestID: 'focus.detail',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      const harness = await setUpWeeklyReview({ now: new Date(2026, 11, 2, 14, 0) })
      await render(
        <harness.Providers>
          <FocusDetailScreen onBack={jest.fn()} onChange={jest.fn()} onChoose={jest.fn()} onClose={jest.fn()} />
        </harness.Providers>,
      )
      await screen.findByTestId('focus.detail')
    },
  },
  {
    name: 'Area detail',
    scrollTestID: 'area.detail',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      await renderWithCheckIn(<AreaDetailScreen pillar="sleep" onOpen={jest.fn()} onBack={jest.fn()} />)
      await screen.findByTestId('area.detail.title')
    },
  },
  {
    name: 'How your score works',
    scrollTestID: 'scoreInfo.screen',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      await renderWithCheckIn(<ScoreInfoScreen onOpen={jest.fn()} onBack={jest.fn()} />)
      await screen.findByTestId('scoreInfo.screen')
    },
  },
  {
    name: 'Why it matters',
    scrollTestID: 'area.why',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      await renderWithCheckIn(<WhyMattersScreen pillar="smokeFree" onOpen={jest.fn()} onBack={jest.fn()} />)
      await screen.findByTestId('area.why.title')
    },
  },
  {
    name: 'Quit plan',
    scrollTestID: 'quit.screen.scroll',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      await renderWithCheckIn(<QuitPlanScreen onBack={jest.fn()} onChangeDate={jest.fn()} onClosed={jest.fn()} />, {
        onboarding: smoker,
        tobacco: quittingRow,
      })
      await screen.findByTestId('quit.screen.hero')
    },
  },
  {
    name: 'Quit date',
    scrollTestID: 'quit.setup.scroll',
    contentPaddingTop: spacing.item,
    renderScreen: async () => {
      await renderWithCheckIn(<QuitDateScreen mode="start" onBack={jest.fn()} onDone={jest.fn()} />, { onboarding: smoker, tobacco: null })
      await screen.findByTestId('quit.setup.title')
    },
  },
  {
    name: 'App lock',
    scrollTestID: 'lock.screen',
    contentPaddingTop: spacing.section,
    renderScreen: () =>
      render(
        <PlainProviders>
          <LockScreen isStillLocked={false} onUnlock={jest.fn()} onNeedHelp={jest.fn()} />
        </PlainProviders>,
      ),
  },
  {
    name: 'Health data check (development only)',
    scrollTestID: 'debugHealth.screen',
    contentPaddingTop: spacing.screenPadding,
    renderScreen: async () => {
      await render(
        <PlainProviders>
          <HealthDebugScreen adapter={createFakeHealthAdapter()} timeZone="Europe/London" meta={{ osVersion: '17', appVersion: '1.0.0' }} />
        </PlainProviders>,
      )
      await screen.findByTestId('debugHealth.screen')
    },
  },
]

describe('status bar stays clear when a screen scrolls (MF-22, design README 2)', () => {
  it.each(cases)('$name keeps the top inset outside its scroll view', async ({ scrollTestID, contentPaddingTop, renderScreen }) => {
    await renderScreen()
    const scroll = screen.getByTestId(scrollTestID)
    expect(paddingTopOf(scroll.props.contentContainerStyle)).toBe(contentPaddingTop)
    const wrapper = screenWrapperOf(scroll)
    expect(wrapper?.paddingTop).toBe(statusBarHeight)
    // The strip under the status bar is the screen's own background, so it reads as solid (light theme in tests).
    expect(wrapper?.backgroundColor).toBe(colors.light.background)
  })
})
