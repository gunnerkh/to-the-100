import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { DeviceEventEmitter, Platform } from 'react-native'
import { AccountSignInScreen } from './components'
import { AppText, OnboardingFrame } from './components/OnboardingParts'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// RF-141: with the keyboard open, the shared screen of onboarding and sign-in ends above it. Jest has no real layout, so
// this checks the space that is left, not what is seen; the simulator shows the rest.

let mockFontScale = 1
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: mockFontScale }),
}))

const screenHeight = 844
const keyboardHeight = 336

const layOut = (testID: string, height = screenHeight) =>
  fireEvent(screen.getByTestId(testID), 'layout', { persist: () => undefined, nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } })

const showKeyboard = () =>
  act(async () => {
    DeviceEventEmitter.emit(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', {
      duration: 0,
      easing: 'keyboard',
      endCoordinates: { screenX: 0, screenY: screenHeight - keyboardHeight, width: 390, height: keyboardHeight },
    })
  })
const hideKeyboard = () =>
  act(async () => {
    DeviceEventEmitter.emit(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', null)
  })

describe.each(['ios', 'android'] as const)('the keyboard on %s', (os) => {
  beforeEach(() => void jest.replaceProperty(Platform, 'OS', os))
  afterEach(() => jest.restoreAllMocks())

  it.each([1, 2])('sign-in with the code field, text size %s: the screen ends above the keyboard and comes back', async (fontScale) => {
    mockFontScale = fontScale
    const emailSignIn = { sendCode: async () => 'sent' as const, verifyCode: async () => 'signedIn' as const }
    await render(
      <OnboardingTestProviders repository={createMemoryRepository()} services={createFakeServices({ emailSignIn })}>
        <AccountSignInScreen onSignedIn={jest.fn()} onOtherAccount={jest.fn()} onBack={jest.fn()} />
      </OnboardingTestProviders>,
    )
    await fireEvent.press(await screen.findByTestId('account.signIn.email'))
    await fireEvent.changeText(screen.getByTestId('account.signIn.emailForm.address'), 'someone@example.com')
    await fireEvent.press(screen.getByTestId('account.signIn.emailForm.sendCode'))
    await screen.findByTestId('account.signIn.emailForm.code')
    await layOut('account.signIn')
    await showKeyboard()
    expect(screen.getByTestId('account.signIn')).toHaveStyle({ paddingBottom: keyboardHeight })
    expect(within(screen.getByTestId('account.signIn')).getByTestId('account.signIn.emailForm.verify')).toBeOnTheScreen()
    await hideKeyboard()
    expect(screen.getByTestId('account.signIn')).toHaveStyle({ paddingBottom: 0 })
  })

  it('a window the phone already made smaller gets no second space', async () => {
    mockFontScale = 1
    await render(
      <OnboardingTestProviders repository={createMemoryRepository()} services={createFakeServices()}>
        <OnboardingFrame testID="frame" footer={<AppText>Footer</AppText>}>
          <AppText>Text</AppText>
        </OnboardingFrame>
      </OnboardingTestProviders>,
    )
    await screen.findByTestId('frame')
    await layOut('frame', screenHeight - keyboardHeight)
    await showKeyboard()
    expect(screen.getByTestId('frame')).toHaveStyle({ paddingBottom: 0 })
  })
})
