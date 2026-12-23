import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { DeviceEventEmitter, Platform } from 'react-native'
import { defaultHealthNumberSettings } from '@tothe100/platform-storage'
import { setUpCheckIn } from './checkInTestHarness'
import { AccountSignInScreen, HealthNumberEntryScreen } from './components'
import { DeletionFrame } from './components/DeletionParts'
import { AppText, OnboardingFrame } from './components/OnboardingParts'
import { SnapFrame } from './components/SnapScreen/SnapFrame'
import { ReviewFrame } from './components/WeeklyReviewScreen/ReviewFrame'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// With the keyboard open, every screen with typing ends above it: the shared screen of onboarding and sign-in (RF-141),
// the delete flows, Snap or say, the weekly review and adding a health number (RF-167). Jest has no real layout, so this
// checks the space that is left, not what is seen; the simulator shows the rest.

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

const noop = () => undefined
const reviewFrame = (
  <ReviewFrame
    showProgress={false}
    progress={0}
    progressLabel=""
    stepLine={null}
    isLarge={false}
    onBack={noop}
    onClose={noop}
    footer={{ label: 'Next', onPress: noop, testID: 'next' }}
    saveError={false}
    testID="weeklyReview.weight"
  >
    <AppText>Text</AppText>
  </ReviewFrame>
)
const deletionFrame = (
  <DeletionFrame onBack={noop} backTestID="me.deleteAccount.back" testID="me.deleteAccount">
    <AppText>Text</AppText>
  </DeletionFrame>
)
const snapFrame = (
  <SnapFrame title="Add" onBack={noop} testID="snap.add">
    <AppText>Text</AppText>
  </SnapFrame>
)
const healthNumberServices = {
  loadPreferences: async () => ({ settings: defaultHealthNumberSettings, lastTypes: {} }),
  saveReading: async () => undefined,
  rememberUnit: async () => undefined,
  openDialler: async () => undefined,
}
const healthNumberScreen = <HealthNumberEntryScreen number="bloodPressure" services={healthNumberServices} onClose={noop} onHome={noop} />
const otherScreens: [name: string, testID: string, element: ReactElement][] = [
  ['the delete flows', 'me.deleteAccount', deletionFrame],
  ['Snap or say', 'snap.add', snapFrame],
  ['the weekly review', 'weeklyReview.weight', reviewFrame],
  ['adding a health number', 'healthNumbers.add', healthNumberScreen],
]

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

  it.each(otherScreens)('%s: the screen ends above the keyboard and comes back', async (_name, testID, element) => {
    mockFontScale = 2
    const { Providers } = setUpCheckIn()
    await render(<Providers>{element}</Providers>)
    await screen.findByTestId(testID)
    await layOut(testID)
    await showKeyboard()
    expect(screen.getByTestId(testID)).toHaveStyle({ paddingBottom: keyboardHeight })
    await hideKeyboard()
    expect(screen.getByTestId(testID)).toHaveStyle({ paddingBottom: 0 })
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

it('the delete flows: the first tap on a button works while the keyboard is open (RF-167)', async () => {
  const { Providers } = setUpCheckIn()
  await render(<Providers>{deletionFrame}</Providers>)
  expect((await screen.findByTestId('me.deleteAccount.scroll')).props.keyboardShouldPersistTaps).toBe('handled')
})
