import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { renderRouter, screen, within } from 'expo-router/testing-library'
import { Stack } from 'expo-router'
import { Text } from 'react-native'
import TabLayout from './app/(tabs)/_layout'
import { tabLabelMinimumFontScale } from './components'
import { tabs, typography } from './consts'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// RF-109 (17 Dec, iPhone 17 simulator at AX5): tab labels grew with no cap and were cut to "H", "Pr", "Fa", "Me"
// (AZ "A", "İrə", "Ya", "Pr"). Halimat, 18 Dec: labels grow only up to 1.2x (about 17 pt), stay on one line, shrink
// back to fit but never below 14 pt, and are never cut; screen readers and the iOS large-content viewer get the full title.

const tabLabelCap = 1.2

const completed = { currentStep: 'save', answers: '', completedAt: '2026-11-29T10:00:00.000Z', updatedAt: 't' }

const renderTabs = async (language: string) => {
  const repository = createMemoryRepository(completed)
  const services = createFakeServices()
  const RootLayout = () => (
    <OnboardingTestProviders repository={repository} services={services} language={language}>
      <Stack screenOptions={{ headerShown: false }} />
    </OnboardingTestProviders>
  )
  const StandIn = () => <Text>tab content</Text>
  await renderRouter(
    {
      _layout: RootLayout,
      '(tabs)/_layout': TabLayout,
      '(tabs)/index': StandIn,
      '(tabs)/progress': StandIn,
      '(tabs)/family': StandIn,
      '(tabs)/me': StandIn,
    },
    { initialUrl: '/' },
  )
  await screen.findByTestId('tabs.bar.home')
}

describe.each(supportedLanguages)('tab bar labels in %s (RF-109)', (language) => {
  const { t } = createI18n({ language })

  it.each(tabs.map((tab) => [tab.name, tab] as const))('the %s label grows to 1.2x at most, on one line, shrinking only to 14 pt', async (_name, tab) => {
    await renderTabs(language)
    const title = t(tab.titleKey)
    const label = within(screen.getByTestId(tab.buttonTestID)).getByText(title)

    expect(label.props.maxFontSizeMultiplier).toBe(tabLabelCap)
    expect(label.props.numberOfLines).toBe(1)
    expect(label.props.adjustsFontSizeToFit).toBe(true)
    // The whole title is drawn, not a shortened one; no clip mode that would cut it.
    expect(label.props.children).toBe(title)
    expect(label.props.ellipsizeMode).not.toBe('clip')
  })

  it.each(tabs.map((tab) => [tab.name, tab] as const))('the %s button gives screen readers and the large-content viewer the full title', async (_name, tab) => {
    await renderTabs(language)
    const title = t(tab.titleKey)
    const button = screen.getByTestId(tab.buttonTestID)

    expect(button.props.accessibilityLargeContentTitle).toBe(title)
    expect(button.props.accessibilityShowsLargeContentViewer).toBe(true)
    const spoken = button.props['aria-label'] ?? button.props.accessibilityLabel ?? title
    expect(spoken).toContain(title)
  })
})

describe('tabLabelMinimumFontScale (RF-109)', () => {
  // Smallest size the label can shrink to: base size x the capped system scale x the minimum font scale.
  const smallest = (fontScale: number) => typography.tabLabel * Math.min(fontScale, tabLabelCap) * tabLabelMinimumFontScale(fontScale)

  it.each([1, 1.1, 1.2, 1.5, 2, 3.1])('never lets the label shrink below 14 pt at system scale %s', (fontScale) => {
    expect(smallest(fontScale)).toBeGreaterThanOrEqual(14 - 1e-9)
  })

  it('lets a capped label shrink back to exactly 14 pt', () => {
    expect(smallest(3.1)).toBeCloseTo(14)
    expect(smallest(1.2)).toBeCloseTo(14)
  })

  // Below 100% the user asked for smaller text; the label follows it and never shrinks further to fit.
  it('never shrinks a label further when the system text is at 100% or smaller', () => {
    expect(tabLabelMinimumFontScale(0.85)).toBe(1)
    expect(tabLabelMinimumFontScale(1)).toBe(1)
  })
})
