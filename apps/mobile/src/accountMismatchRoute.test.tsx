import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { Stack } from 'expo-router'
import { Text } from 'react-native'
import AccountMismatchRoute from './app/account-mismatch'
import { signOutKeepingData } from './onboardingServices'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// RF-29 (Malik, #256): the mismatch screen's "Sign in with the earlier account" leaves the new account's session,
// keeping the information, and only then puts sign-in in place of the screen.

jest.mock('./onboardingServices', () => ({
  ...jest.requireActual('./onboardingServices'),
  signOutKeepingData: jest.fn(),
  openAppSync: jest.fn(async () => ({ signOut: jest.fn(), wipe: jest.fn() })),
  readEarlierSignInMethod: jest.fn(async () => null),
}))

const signOut = jest.mocked(signOutKeepingData)

const Layout = () => (
  <OnboardingTestProviders repository={createMemoryRepository()} services={createFakeServices()}>
    <Stack screenOptions={{ headerShown: false }} />
  </OnboardingTestProviders>
)

const SignInStandIn = () => <Text testID="signInStandIn">sign in</Text>
const HomeStandIn = () => <Text testID="homeStandIn">home</Text>

const renderMismatch = () =>
  renderRouter(
    { _layout: Layout, index: HomeStandIn, 'account-mismatch': AccountMismatchRoute, 'sign-in': SignInStandIn },
    { initialUrl: '/account-mismatch' },
  )

// A sign-out the test finishes by hand, so it can look at the screen before and after.
const pendingSignOut = (outcome: 'resolve' | 'reject') => {
  let finish: () => void = () => undefined
  signOut.mockImplementationOnce(
    () =>
      new Promise<void>((resolve, reject) => {
        finish = outcome === 'resolve' ? resolve : () => reject(new Error('offline'))
      }),
  )
  return () => act(async () => finish())
}

beforeEach(() => signOut.mockReset())

describe('account mismatch: "Sign in with the earlier account" (RF-29)', () => {
  it('signs out first, then replaces the screen with sign-in', async () => {
    const finish = pendingSignOut('resolve')
    const view = await renderMismatch()
    await fireEvent.press(await screen.findByTestId('me.accountMismatch.signInEarlier'))

    expect(signOut).toHaveBeenCalledTimes(1)
    // Still on the mismatch screen while the sign-out runs.
    expect(screen).toHavePathname('/account-mismatch')
    expect(screen.queryByTestId('signInStandIn')).toBeNull()

    await finish()
    expect(await screen.findByTestId('signInStandIn')).toBeOnTheScreen()
    expect(screen).toHavePathname('/sign-in')
    // Replaced, not pushed: the mismatch screen is no longer in the stack, so Back can't return to it.
    const stack = view.getRouterState()?.routes[0]?.state
    expect(stack?.routes.map((route: { name: string }) => route.name)).toEqual(['sign-in'])
  })

  it('a sign-out that fails (offline) still opens sign-in', async () => {
    const finish = pendingSignOut('reject')
    await renderMismatch()
    await fireEvent.press(await screen.findByTestId('me.accountMismatch.signInEarlier'))
    await finish()
    expect(await screen.findByTestId('signInStandIn')).toBeOnTheScreen()
    expect(screen).toHavePathname('/sign-in')
  })
})
