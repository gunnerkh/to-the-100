import { createI18n } from '@tothe100/core-i18n'
import { fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { StyleSheet, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { OnboardingFrame } from './components/OnboardingParts'
import { BackButton, TopBar } from './components/TopBar'
import { DeletionFrame } from './components/DeletionParts'
import { SnapFrame } from './components/SnapScreen/SnapFrame'
import { SmallIcon } from './components/SmallIcon'
import { setUpCheckIn } from './checkInTestHarness'
import { colors } from './consts'

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 3, fontScale: mockFontScale }),
}))
beforeEach(() => {
  mockFontScale = 1
})

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const inEnglish = (children: ReactNode) => <I18nextProvider i18n={createI18n({ language: 'en' })}>{children}</I18nextProvider>

describe('the one Back (looks-2026-12-25, notes.md 20)', () => {
  it('while busy it stays, disabled, in the secondary colour, and does nothing', async () => {
    const onBack = jest.fn()
    await render(inEnglish(<BackButton onBack={onBack} isBusy testID="back" />))
    const back = screen.getByTestId('back')
    expect(back).toBeDisabled()
    expect(within(back).getByText('Back')).toHaveStyle({ color: colors.light.secondaryText })
    await fireEvent.press(back)
    expect(onBack).not.toHaveBeenCalled()
  })

  it.each([
    [1, true],
    [1.5, false],
  ])('text at %s: setup, the delete screens and Snap have it, with the word: %s', async (fontScale, showsWord) => {
    mockFontScale = fontScale
    const { Providers } = setUpCheckIn({})
    const onBack = jest.fn()
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <Providers>
          <OnboardingFrame testID="onboarding.test" footer={null} onBack={onBack}>
            {null}
          </OnboardingFrame>
          <DeletionFrame dialog={null} onBack={onBack} backTestID="me.deleteHealth.back" testID="me.deleteHealth">
            {null}
          </DeletionFrame>
          <SnapFrame title="Title" onBack={onBack} onClose={jest.fn()} backTestID="snap.voice.back" testID="snap.voice">
            {null}
          </SnapFrame>
        </Providers>
      </SafeAreaProvider>,
    )
    await screen.findByTestId('onboarding.back')
    for (const testID of ['onboarding.back', 'me.deleteHealth.back', 'snap.voice.back']) {
      const back = screen.getByTestId(testID)
      expect(back.props.accessibilityLabel).toBe('Back')
      expect(within(back).queryByText('Back') !== null).toBe(showsWord)
      await fireEvent.press(back)
    }
    expect(onBack).toHaveBeenCalledTimes(3)
    expect(screen.getByTestId('snap.voice.close')).toBeTruthy()
  })

  it('the delete screens keep it, disabled, while the delete runs', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <DeletionFrame dialog={null} onBack={null} backTestID="me.deleteHealth.back" testID="me.deleteHealth">
          {null}
        </DeletionFrame>
      </SafeAreaProvider>,
    )
    expect(screen.getByTestId('me.deleteHealth.back')).toBeDisabled()
  })
})

// Between Back and the title there is one gap: the marker is in the bar, not a row of its own (notes.md 21).
it('the marker of a page is inside the bar, and the title is right under it', async () => {
  await render(
    <TopBar onBack={jest.fn()} testID="back" markerTestID="page.marker">
      <Text testID="title">Title</Text>
    </TopBar>,
  )
  const bar = screen.getByTestId('back').parent
  expect(screen.getByTestId('page.marker').parent).toBe(bar)
  expect(screen.getByTestId('title').parent).toBe(bar?.parent)
})

it.each([
  [1, 20],
  [1.3, 26],
  [1.5, 30],
  [2, 30],
])('a small icon grows with the text, up to 1.5 times: %s gives %s', async (fontScale, size) => {
  mockFontScale = fontScale
  await render(<SmallIcon name="chevron-forward" size={20} color="black" testID="icon" />)
  expect(StyleSheet.flatten(screen.getByTestId('icon', { includeHiddenElements: true }).props.style).fontSize).toBe(size)
})
