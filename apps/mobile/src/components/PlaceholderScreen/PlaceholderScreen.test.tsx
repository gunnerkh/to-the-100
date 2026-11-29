import { render, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { PlaceholderScreen } from './PlaceholderScreen'
import type { PlaceholderScreenProps } from './PlaceholderScreen'

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
}

const renderInLanguage = async (language: string, titleKey: PlaceholderScreenProps['titleKey']) =>
  render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language, includePseudoLocale: true })}>
        <PlaceholderScreen titleKey={titleKey} testID={titleKey} />
      </I18nextProvider>
    </SafeAreaProvider>,
  )

describe('PlaceholderScreen', () => {
  it.each([
    ['en', 'tabs.home', 'Home'],
    ['az', 'tabs.home', 'Ana səhifə'],
    ['ja', 'tabs.home', 'ホーム'],
    ['en', 'tabs.family', 'Family'],
    ['az', 'tabs.family', 'Yaxınlar'],
    ['ja', 'tabs.family', 'つながり'],
  ] as const)('shows the %s title for %s', async (language, titleKey, expected) => {
    await renderInLanguage(language, titleKey)

    expect(screen.getByRole('header', { name: expected })).toBeOnTheScreen()
  })

  it('renders the pseudo-locale without falling back to raw keys', async () => {
    await renderInLanguage('en-XA', 'tabs.progress')

    expect(screen.getByRole('header').props.children).toMatch(/^\[Þŕöğŕéšš~+\]$/)
  })

  // Maestro flows in apps/e2e wait for these IDs (docs/qa/e2e.md).
  it('exposes the screen and title test IDs', async () => {
    await renderInLanguage('en', 'tabs.home')

    expect(screen.getByTestId('tabs.home')).toBeOnTheScreen()
    expect(screen.getByTestId('tabs.home.title')).toHaveTextContent('Home')
  })

  it('allows text to scale to 200%', async () => {
    await renderInLanguage('en', 'tabs.me')

    expect(screen.getByRole('header').props.maxFontSizeMultiplier).toBe(2)
  })
})
