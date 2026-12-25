import { createI18n, supportedLanguages } from '@tothe100/core-i18n'
import { render } from '@testing-library/react-native'
import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library'
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import { Dimensions, Platform, StyleSheet, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import TabLayout from './app/(tabs)/_layout'
import { fittedTabLabelSize, tabBarHeightFor, TabBarLabel, tabLabelMinimumFontScale, tabLabelTargetSize } from './components'
import { tabs, typography } from './consts'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// RF-109 (17 Dec, iPhone 17 simulator at AX5): tab labels grew with no cap and were cut to "H", "Pr", "Fa", "Me"
// (AZ "A", "İrə", "Ya", "Pr"). Halimat, 18 Dec: labels grow only up to 1.2x (about 17 pt), stay on one line, shrink
// back to fit but never below 14 pt, and are never cut; screen readers and the iOS large-content viewer get the full title.

const tabLabelCap = 1.2

const completed = { currentStep: 'save', answers: '', completedAt: '2026-11-29T10:00:00.000Z', updatedAt: 't' }

const renderTabs = async (language: string, bottomInset = 0) => {
  const repository = createMemoryRepository(completed)
  const services = createFakeServices()
  const RootLayout = () => (
    <OnboardingTestProviders repository={repository} services={services} language={language}>
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 667 }, insets: { top: 20, left: 0, right: 0, bottom: bottomInset } }}>
        <Stack screenOptions={{ headerShown: false }} />
      </SafeAreaProvider>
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
    // Smallest size it can shrink to is 14 pt at the test's system text scale.
    const { fontScale } = Dimensions.get('window')
    expect(label.props.minimumFontScale).toBe(tabLabelMinimumFontScale(fontScale))
    expect(tabLabelTargetSize(fontScale) * label.props.minimumFontScale).toBeCloseTo(14)
    // The whole title is drawn, not a shortened one. React Native has no "no ellipsis" mode (head, middle and
    // tail all add one; clip cuts), so the guarantee is that the label always fits: every title fits at 14 pt
    // in a 360 dp phone's tab (see TabBarLabel.tsx), and shrink-to-fit never goes below 14 pt.
    expect(label.props.children).toBe(title)
    expect(label.props.ellipsizeMode).toBeUndefined()
    expect(title).not.toContain('…')
  })

  it.each(tabs.map((tab) => [tab.name, tab] as const))('the %s button gives screen readers and the large-content viewer the full title', async (_name, tab) => {
    await renderTabs(language)
    const title = t(tab.titleKey)
    const button = screen.getByTestId(tab.buttonTestID)

    expect(button.props.accessibilityLargeContentTitle).toBe(title)
    expect(button.props.accessibilityShowsLargeContentViewer).toBe(true)
    // iOS (the test platform): our translated label, which starts with the full title.
    expect(button.props.accessibilityLabel).toBe(t('tabs.a11y.label', { label: title, position: tabs.indexOf(tab) + 1, count: tabs.length }))
    expect(button.props.accessibilityLabel.startsWith(title)).toBe(true)
  })
})

// The Family screen isn't built. Its route file stays, and must not bring a tab by itself.
it('the tab bar has no Family tab', async () => {
  await renderTabs('en')
  expect(screen.getAllByTestId(/^tabs\.bar\./).map((button) => button.props.testID)).toEqual(['tabs.bar.home', 'tabs.bar.progress', 'tabs.bar.me'])
  expect(screen.queryByText(/family/i)).toBeNull()
  expect(screen.queryByLabelText(/family/i)).toBeNull()
})

// Halimat, 25 Dec: the chosen tab showed only by its colour.
it('the chosen tab has a heavier label and, where one exists, a filled icon', async () => {
  await renderTabs('en')
  const weights = () => tabs.map((tab) => StyleSheet.flatten(within(screen.getByTestId(tab.buttonTestID)).getByText(createI18n({ language: 'en' }).t(tab.titleKey)).props.style).fontWeight)
  expect(weights()).toEqual(['600', '500', '500'])

  await fireEvent.press(screen.getByTestId('tabs.bar.me'))
  expect(weights()).toEqual(['500', '500', '600'])
  expect(tabs.map(({ icon, chosenIcon }) => [icon, chosenIcon])).toEqual([
    ['home-outline', 'home'],
    ['trending-up-outline', 'trending-up-outline'],
    ['person-outline', 'person'],
  ])
})

// 24 Dec, iPhone SE simulator: the bottoms of "g" and "y" were cut by the edge of the screen. The bar is 49 pt plus the
// phone's bottom inset, and the label needs more than 49 pt.
describe('tab bar height (RF-173)', () => {
  const barStyle = () => {
    let node = screen.getByTestId('tabs.bar.home').parent
    while (node && StyleSheet.flatten(node.props.style)?.height === undefined) node = node.parent
    return StyleSheet.flatten(node?.props.style)
  }
  // Above the label: 5 pt padding and the 28 pt icon. The label at its largest: 14 pt x 1.2, in a line of up to 1.5x.
  const labelBottom = 5 + 28 + 14 * tabLabelCap * 1.5

  it.each([0, 4])('with a bottom inset of %s pt the whole label fits above the edge of the screen', async (inset) => {
    await renderTabs('en', inset)
    expect(barStyle().height).toBeGreaterThanOrEqual(labelBottom + 5)
  })

  it.each([
    ['an iPhone with a home bar', 34],
    ['Android gesture navigation', 24],
    ['Android buttons', 48],
  ])('%s keeps the height it had', async (_phone, inset) => {
    await renderTabs('en', inset)
    expect(barStyle().height).toBe(49 + inset)
    expect(barStyle().paddingBottom).toBe(inset)
  })

  it('takes less room at normal text than at large text, and stops growing with the label', () => {
    const heights = [1, 1.2, 3.1].map((fontScale) => tabBarHeightFor({ bottomInset: 0, fontScale }))
    expect(heights).toEqual([59, 64, 64])
  })
})

describe('TabBarLabel on Android (RF-109)', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'))

  const fontSizeOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as never).fontSize

  const renderAndroid = async (title: string) => {
    await render(
      <ThemeProvider value={DefaultTheme}>
        <TabBarLabel title={title} color="#000" position="below-icon" isChosen={false} />
      </ThemeProvider>,
    )
    const label = screen.getByText(title)
    const hidden = { includeHiddenElements: true }
    return { label, box: screen.getByTestId('tabBarLabel.box'), measure: screen.getByTestId('tabBarLabel.measure', hidden), measureText: screen.getByTestId('tabBarLabel.measureText', hidden) }
  }

  it('does not use shrink-to-fit, which has no 14 pt floor on Android, and draws the title on one line', async () => {
    const { label } = await renderAndroid('Ana səhifə')
    expect(label.props.adjustsFontSizeToFit).toBeUndefined()
    expect(label.props.numberOfLines).toBe(1)
    expect(label.props.ellipsizeMode).toBeUndefined()
    expect(label.props.children).toBe('Ana səhifə')
  })

  it('shrinks a title that is too wide to fit, but never below 14 pt', async () => {
    const { label, box, measureText } = await renderAndroid('Ana səhifə')
    // First frame, before any measurement: 14 pt, which every title fits, so no ellipsis.
    expect(fontSizeOf(label)).toBe(14)
    // 80 dp of room; 66.3 dp wide at 14 pt (Roboto Medium), so 79.5 dp at 16.8: shrinks to about 16.6.
    await fireEvent(box, 'layout', { nativeEvent: { layout: { width: 80, height: 20, x: 0, y: 0 } } })
    await fireEvent(measureText, 'textLayout', { nativeEvent: { lines: [{ width: 66.3 }] } })
    expect(fontSizeOf(screen.getByText('Ana səhifə'))).toBeCloseTo((14 * 79) / 66.3)
    // A phone with much less room: held at 14 pt.
    await fireEvent(box, 'layout', { nativeEvent: { layout: { width: 50, height: 20, x: 0, y: 0 } } })
    expect(fontSizeOf(screen.getByText('Ana səhifə'))).toBe(14)
  })

  it('beside the icon, keeps the 5 dp gap and fits the label in the room left after it', async () => {
    await render(
      <ThemeProvider value={DefaultTheme}>
        <TabBarLabel title="マイページ" color="#000" position="beside-icon" isChosen={false} />
      </ThemeProvider>,
    )
    await fireEvent(screen.getByTestId('tabBarLabel.box'), 'layout', { nativeEvent: { layout: { width: 80, height: 20, x: 0, y: 0 } } })
    await fireEvent(screen.getByTestId('tabBarLabel.measureText', { includeHiddenElements: true }), 'textLayout', {
      nativeEvent: { lines: [{ width: 69.8 }] },
    })
    const label = screen.getByText('マイページ')
    expect(StyleSheet.flatten(label.props.style).marginStart).toBe(5)
    expect(fontSizeOf(label)).toBeCloseTo((14 * 74) / 69.8)
  })

  it('hides the measuring copy from TalkBack, so the title is read once', async () => {
    const { measure } = await renderAndroid('Yaxınlar')
    expect(measure.props.importantForAccessibility).toBe('no-hide-descendants')
    expect(screen.getAllByText('Yaxınlar')).toHaveLength(1)
  })
})

describe('fittedTabLabelSize (RF-109, Android)', () => {
  const target = tabLabelTargetSize(3.1)

  it('uses the full 1.2x size when the title fits', () => {
    expect(fittedTabLabelSize({ target, available: 80, widthAtBase: 50 })).toBeCloseTo(target)
  })

  it('shrinks to fit when the title is too wide at 1.2x', () => {
    expect(fittedTabLabelSize({ target, available: 80, widthAtBase: 69.8 })).toBeCloseTo((14 * 79) / 69.8)
  })

  it('never goes below 14 pt, even where the title would need less', () => {
    expect(fittedTabLabelSize({ target, available: 40, widthAtBase: 66.3 })).toBe(14)
  })

  it('follows a system text size below 100% without shrinking further', () => {
    const small = tabLabelTargetSize(0.85)
    expect(fittedTabLabelSize({ target: small, available: 40, widthAtBase: 66.3 })).toBeCloseTo(small)
  })

  it('draws at 14 pt until both widths are measured, so the first frame never shows an ellipsis', () => {
    expect(fittedTabLabelSize({ target, available: null, widthAtBase: 66.3 })).toBe(14)
    expect(fittedTabLabelSize({ target, available: 80, widthAtBase: null })).toBe(14)
  })

  it('draws a smaller-than-100% target as is until measured', () => {
    const small = tabLabelTargetSize(0.85)
    expect(fittedTabLabelSize({ target: small, available: null, widthAtBase: null })).toBeCloseTo(small)
  })

  it('takes the 5 dp icon gap out of the room when the label sits beside the icon', () => {
    expect(fittedTabLabelSize({ target, available: 80, widthAtBase: 69.8, gap: 5 })).toBeCloseTo((14 * 74) / 69.8)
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
