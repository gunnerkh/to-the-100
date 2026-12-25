import { render, screen } from '@testing-library/react-native'
import * as ReactNative from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DeletionFrame } from './components/DeletionParts'
import { PrimaryButton, SecondaryButton, TextLink } from './components/OnboardingParts'
import { colors, type ColorScheme } from './consts'

const setScheme = (scheme: ColorScheme) => jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme)

afterEach(() => jest.restoreAllMocks())

describe('busy buttons (Morning Garden)', () => {
  it.each(['light', 'dark'] as const)('keep their place, take quiet colours and are never faded, in %s', async (scheme) => {
    setScheme(scheme)
    const theme = colors[scheme]
    await render(
      <>
        <PrimaryButton label="First" onPress={jest.fn()} isBusy testID="first" />
        <SecondaryButton label="Second" onPress={jest.fn()} isBusy testID="second" />
        <TextLink label="Link" onPress={jest.fn()} isBusy testID="link" />
      </>,
    )
    for (const testID of ['first', 'second']) {
      expect(screen.getByTestId(testID)).toHaveStyle({ minHeight: 56, backgroundColor: theme.surface, borderColor: theme.border })
      expect(screen.getByTestId(testID)).not.toHaveStyle({ opacity: 0.4 })
    }
    for (const label of ['First', 'Second', 'Link']) expect(screen.getByText(label)).toHaveStyle({ color: theme.secondaryText })
    expect(screen.getByTestId('link')).toHaveStyle({ opacity: 1 })
  })

  it.each(['light', 'dark'] as const)('the back arrow of the delete screens does the same, in %s', async (scheme) => {
    setScheme(scheme)
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>
        <DeletionFrame dialog={null} onBack={jest.fn()} isBusy backTestID="me.deleteHealth.back" testID="me.deleteHealth">
          {null}
        </DeletionFrame>
      </SafeAreaProvider>,
    )
    const back = screen.getByTestId('me.deleteHealth.back')
    expect(back).toHaveStyle({ opacity: 1 })
    expect(back.children[0]).toHaveStyle({ color: colors[scheme].secondaryText })
  })

  it('follow the phone: outlined and filled buttons in dark', async () => {
    setScheme('dark')
    await render(
      <>
        <PrimaryButton label="First" onPress={jest.fn()} testID="first" />
        <SecondaryButton label="Second" onPress={jest.fn()} testID="second" />
      </>,
    )
    expect(screen.getByTestId('first')).toHaveStyle({ backgroundColor: colors.dark.accent })
    expect(screen.getByTestId('second')).toHaveStyle({ backgroundColor: colors.dark.card, borderColor: colors.dark.accent })
  })
})
