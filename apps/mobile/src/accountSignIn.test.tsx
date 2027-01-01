import { fireEvent, render, screen } from '@testing-library/react-native'
import { accountRowFor } from './accountRow'
import { AccountSignInScreen } from './components'
import type { OnboardingServices } from './hooks'
import { createFakeHealthAdapter, createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// RF-29 (architecture 5.3.3): sign-in outside onboarding, from Me while signed out, from the mismatch screen's
// "Sign in with the earlier account", and after a lost session. It reuses onboarding's buttons and email form.

const renderSignIn = async (services: Partial<OnboardingServices> = {}) => {
  const fakeServices = createFakeServices(services)
  const onSignedIn = jest.fn()
  const onBack = jest.fn()
  const onOtherAccount = jest.fn()
  await render(
    <OnboardingTestProviders repository={createMemoryRepository()} services={fakeServices}>
      <AccountSignInScreen onSignedIn={onSignedIn} onOtherAccount={onOtherAccount} onBack={onBack} />
    </OnboardingTestProviders>,
  )
  await screen.findByTestId('account.signIn')
  return { services: fakeServices, onSignedIn, onOtherAccount, onBack }
}

const press = async (testId: string) => {
  await fireEvent.press(screen.getByTestId(testId))
}

describe('sign-in outside onboarding (RF-29)', () => {
  it('says what signing in is for, with the onboarding buttons (Google first on Android)', async () => {
    await renderSignIn()
    expect(screen.getByText('Sign in')).toBeOnTheScreen()
    expect(screen.getByText('Sign in to back up your information to your account, so you can also use it on another phone.')).toBeOnTheScreen()
    expect(screen.getByTestId('account.signIn.google')).toBeOnTheScreen()
    expect(screen.getByTestId('account.signIn.apple')).toBeOnTheScreen()
    expect(screen.getByTestId('account.signIn.email')).toBeOnTheScreen()
  })

  it('a provider sign-in that works closes the screen; sync then starts on its own', async () => {
    const signIn = jest.fn(async () => 'signedIn' as const)
    const { onSignedIn } = await renderSignIn({ signIn })
    await press('account.signIn.google')
    expect(signIn).toHaveBeenCalledWith('google')
    expect(onSignedIn).toHaveBeenCalledTimes(1)
  })

  it('cancelled: stays, with nothing said', async () => {
    const { onSignedIn } = await renderSignIn({ signIn: jest.fn(async () => 'cancelled' as const) })
    await press('account.signIn.google')
    expect(onSignedIn).not.toHaveBeenCalled()
    expect(screen.queryByTestId('account.signIn.state.unavailable')).toBeNull()
  })

  it('unavailable: says the information stays on this phone, and does not close', async () => {
    const { onSignedIn } = await renderSignIn({ signIn: jest.fn(async () => 'unavailable' as const) })
    await press('account.signIn.google')
    expect(await screen.findByTestId('account.signIn.state.unavailable')).toHaveTextContent(/ready yet\. Your information stays on this phone\.$/)
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('email: sends a code, signs in and closes', async () => {
    const emailSignIn = { sendCode: jest.fn(async () => 'sent' as const), verifyCode: jest.fn(async () => 'signedIn' as const) }
    const { onSignedIn } = await renderSignIn({ emailSignIn })
    await press('account.signIn.email')
    await fireEvent.changeText(screen.getByTestId('account.signIn.emailForm.address'), 'someone@example.com')
    await press('account.signIn.emailForm.sendCode')
    await fireEvent.changeText(await screen.findByTestId('account.signIn.emailForm.code'), '123456')
    await press('account.signIn.emailForm.verify')
    expect(emailSignIn.verifyCode).toHaveBeenCalledWith('someone@example.com', '123456')
    expect(onSignedIn).toHaveBeenCalledTimes(1)
  })

  it('Back closes without signing in', async () => {
    const { services, onBack, onSignedIn } = await renderSignIn({ healthAdapter: createFakeHealthAdapter('ios') })
    // Apple first on iOS.
    expect(screen.getByTestId('account.signIn.apple')).toHaveTextContent(/Apple/)
    await press('onboarding.back')
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(services.signIn).not.toHaveBeenCalled()
    expect(onSignedIn).not.toHaveBeenCalled()
  })
})

// RF-276. Me, the mismatch screen and a lost session all open this screen.
describe('only the ways to sign in that this build has', () => {
  const buttons = () => screen.queryAllByTestId(/^account\.signIn\.(apple|google|email)$/).map((button) => button.props.testID.replace('account.signIn.', ''))

  it.each([
    ['ios', ['apple', 'google', 'email'], ['apple', 'google', 'email']],
    ['android', ['apple', 'google', 'email'], ['google', 'apple', 'email']],
    ['ios', ['apple', 'email'], ['apple', 'email']],
    ['android', ['google', 'email'], ['google', 'email']],
    ['ios', ['email'], ['email']],
    ['android', ['email'], ['email']],
  ] as const)('on %s with %j: %j', async (platform, ways, shown) => {
    await renderSignIn({ healthAdapter: createFakeHealthAdapter(platform), canSignInWith: (provider) => (ways as readonly string[]).includes(provider) })
    expect(buttons()).toEqual(shown)
    expect(screen.getByText(/^Sign in to back up your information/)).toBeOnTheScreen()
  })

  it('none: says that signing in is not ready, with Back as the way out', async () => {
    const { onBack } = await renderSignIn({ canSignInWith: () => false })
    expect(buttons()).toEqual([])
    expect(screen.getByText("Signing in isn't ready yet. Your information stays on this phone.")).toBeOnTheScreen()
    expect(screen.queryByText(/^Sign in to back up your information/)).toBeNull()
    await press('onboarding.back')
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

describe("Me's account row (RF-29)", () => {
  it('signed in: "Sign out"', () => {
    expect(accountRowFor(true, true)).toBe('signOut')
  })

  it('signed out, or a lost session, in a build with a backend: "Sign in"', () => {
    expect(accountRowFor(false, true)).toBe('signIn')
  })

  it('the phone-only build: no account row', () => {
    expect(accountRowFor(false, false)).toBeNull()
  })

  it('while the session is still being read: nothing, so the row never flips', () => {
    expect(accountRowFor(null, true)).toBeNull()
  })
})
