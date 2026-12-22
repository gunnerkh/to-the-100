import type { ReactElement, ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, Platform } from 'react-native'
import { createAccountGate } from './accountGate'
import { AccountGateScreens, AccountSignInScreen, AccountUnreadableView } from './components'
import { AppLockContext, ScreenHoldsContext, useAutoHelpSheet, type AppLockContextValue, type OnboardingServices, type SignInResult } from './hooks'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'

// The test renderer has no native views, so here findNodeHandle answers the testID: a test then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props?: { testID?: string } } | null) => instance?.props?.testID ?? 'view without a testID' },
    jest.requireActual('react-native'),
  ),
)

// RF-126 (other-screens 3, "While someone signs in" and "When the app can't read whose information this is").

const later = <T,>() => {
  let answer: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolve) => {
    answer = resolve
  })
  return { promise, answer: (value: T) => act(async () => answer(value)) }
}

const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

let focus: jest.SpyInstance
let announce: jest.SpyInstance

beforeEach(() => {
  jest.useFakeTimers()
  jest.spyOn(BackHandler, 'addEventListener')
  focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined)
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
  // The React Native test setup shares one mock between tests.
  announce.mockClear()
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

// What Android does with a Back press: the last listener that is still there answers it.
const isAndroidBackIgnored = () => {
  const { calls, results } = (BackHandler.addEventListener as jest.Mock).mock
  const last = calls.length - 1
  return last >= 0 && results[last]?.type === 'return' && calls[last]?.[1]() === true
}

const renderSignIn = async (services: Partial<OnboardingServices>) => {
  const props = { onSignedIn: jest.fn(), onOtherAccount: jest.fn(), onBack: jest.fn() }
  await render(
    <OnboardingTestProviders repository={createMemoryRepository()} services={createFakeServices(services)}>
      <AccountSignInScreen {...props} />
    </OnboardingTestProviders>,
  )
  await screen.findByTestId('account.signIn')
  return props
}

const renderInApp = (element: ReactElement) =>
  render(element, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <OnboardingTestProviders repository={createMemoryRepository()} services={createFakeServices()}>
        {children}
      </OnboardingTestProviders>
    ),
  })

const press = async (testID: string) => fireEvent.press(screen.getByTestId(testID))

const expectBusy = (testIDs: readonly string[]) =>
  testIDs.forEach((testID) => expect(screen.getByTestId(testID)).toHaveProp('accessibilityState', expect.objectContaining({ disabled: true, busy: true })))

describe('while someone signs in', () => {
  const buttons = ['account.signIn.apple', 'account.signIn.google', 'account.signIn.email']

  it('Apple and Google: every button and Back ignore taps, and "Loading…" shows after 300 ms', async () => {
    const result = later<SignInResult>()
    const signIn = jest.fn(() => result.promise)
    const { onBack, onSignedIn } = await renderSignIn({ signIn })
    await press('account.signIn.google')
    expectBusy([...buttons, 'onboarding.back'])
    await press('account.signIn.google')
    await press('account.signIn.apple')
    await press('onboarding.back')
    expect(signIn).toHaveBeenCalledTimes(1)
    expect(onBack).not.toHaveBeenCalled()
    expect(isAndroidBackIgnored()).toBe(true)
    await pass(299)
    expect(screen.queryByTestId('account.signIn.busy')).toBeNull()
    await pass(1)
    expect(screen.getByTestId('account.signIn.busy')).toHaveTextContent('Loading…')
    await result.answer('signedIn')
    expect(onSignedIn).toHaveBeenCalledTimes(1)
  })

  it('cancelled: the buttons work again, nothing is said, and focus is back on the button that was tapped', async () => {
    const result = later<SignInResult>()
    await renderSignIn({ signIn: () => result.promise })
    await press('account.signIn.google')
    await pass(400)
    focus.mockClear()
    await result.answer('cancelled')
    await pass(50)
    expect(screen.queryByTestId('account.signIn.busy')).toBeNull()
    expect(screen.queryByTestId('account.signIn.state.unavailable')).toBeNull()
    expect(screen.getByTestId('account.signIn.google')).toBeEnabled()
    expect(focus.mock.calls).toEqual([['account.signIn.google']])
  })

  it("another account's information: only the way to the mismatch screen, not to what comes after a sign-in", async () => {
    const { onOtherAccount, onSignedIn } = await renderSignIn({ signIn: async () => 'otherAccount' })
    await press('account.signIn.google')
    expect(onOtherAccount).toHaveBeenCalledTimes(1)
    expect(onSignedIn).not.toHaveBeenCalled()
  })

  it('email: the same for sending the code and for checking it, with "Loading…" in the form', async () => {
    const sent = later<'sent'>()
    const verified = later<'invalidCode'>()
    const emailSignIn = { sendCode: jest.fn(() => sent.promise), verifyCode: jest.fn(() => verified.promise) }
    const { onBack } = await renderSignIn({ emailSignIn })
    await press('account.signIn.email')
    await fireEvent.changeText(screen.getByTestId('account.signIn.emailForm.address'), 'someone@example.com')
    await press('account.signIn.emailForm.sendCode')
    expectBusy(['account.signIn.emailForm.sendCode', 'onboarding.back'])
    expect(screen.getByTestId('account.signIn.emailForm.address')).toHaveProp('editable', false)
    expect(isAndroidBackIgnored()).toBe(true)
    await pass(300)
    expect(screen.getByTestId('account.signIn.emailForm.busy')).toBeOnTheScreen()
    await sent.answer('sent')
    await fireEvent.changeText(screen.getByTestId('account.signIn.emailForm.code'), '123456')
    await press('account.signIn.emailForm.verify')
    expect(screen.getByTestId('account.signIn.emailForm.code')).toHaveProp('editable', false)
    expectBusy(['account.signIn.emailForm.verify', 'account.signIn.emailForm.resend', 'onboarding.back'])
    await press('onboarding.back')
    expect(onBack).not.toHaveBeenCalled()
    await pass(300)
    expect(screen.getByTestId('account.signIn.emailForm.busy')).toBeOnTheScreen()
    await verified.answer('invalidCode')
    expect(screen.queryByTestId('account.signIn.emailForm.busy')).toBeNull()
    expect(screen.getByTestId('account.signIn.emailForm.error')).toBeOnTheScreen()
    expect(screen.getByTestId('account.signIn.emailForm.verify')).toBeEnabled()
    expect(screen.getByTestId('account.signIn.emailForm.code')).toHaveProp('editable', true)
    await press('onboarding.back')
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

describe('"To-the-100 can\'t open right now" with a screen reader', () => {
  it('iOS: the title is said when it shows and again after a failed retry; "Loading…" once', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const props = { onTryAgain: jest.fn(), onNeedHelp: jest.fn() }
    const view = await renderInApp(<AccountUnreadableView {...props} isRetrying={false} />)
    const said = () => announce.mock.calls.map(([text]) => text)
    expect(said()).toEqual(["To-the-100 can't open right now"])
    await view.rerender(<AccountUnreadableView {...props} isRetrying />)
    await pass(2_000)
    expect(said()).toEqual(["To-the-100 can't open right now", 'Loading…'])
    focus.mockClear()
    await view.rerender(<AccountUnreadableView {...props} isRetrying={false} />)
    expect(said()).toEqual(["To-the-100 can't open right now", 'Loading…', "To-the-100 can't open right now"])
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('no ✕, and Need help? works while a retry runs', async () => {
    const props = { onTryAgain: jest.fn(), onNeedHelp: jest.fn() }
    await renderInApp(<AccountUnreadableView {...props} isRetrying />)
    await press('me.accountUnreadable.tryAgain')
    await press('me.accountUnreadable.needHelp')
    expect(props.onTryAgain).not.toHaveBeenCalled()
    expect(props.onNeedHelp).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})

describe('app lock comes first', () => {
  const lock = (isLocked: boolean): AppLockContextValue => ({
    snapshot: { setting: 'on', hasScreenLock: true, isLocked, isCovered: false, isStillLocked: false, showsTurnedOffNotice: false },
    setEnabled: jest.fn(),
    confirmIdentity: jest.fn(),
    checkScreenLock: jest.fn(),
  })

  it('while the app is locked the unreadable screen over it is not drawn; it is there after the unlock', async () => {
    const accountState = jest.fn(async () => ({ state: 'open' as const, isSignedIn: true }))
    const gate = createAccountGate({
      hasBackend: true,
      readUserAtStart: async () => 'user-a',
      readStoredUser: async () => 'user-a',
      openSync: async () => ({ accountBinding: async () => 'bound', accountState, pause: async () => undefined, resume: () => undefined }),
      door: { close: () => undefined, open: () => undefined },
    })
    const app = (isLocked: boolean) => (
      <AppLockContext.Provider value={lock(isLocked)}>
        <AccountGateScreens gate={gate} needHelpServices={fakeNeedHelpServices()} closeOpenScreens={() => false} isRestartWaiting={false} onRestart={jest.fn()} onClosingChange={jest.fn()}>
          {() => null}
        </AccountGateScreens>
      </AppLockContext.Provider>
    )
    const view = await renderInApp(app(true))
    await pass(0)
    accountState.mockRejectedValue(new Error('database'))
    await act(() => gate.recheck('user-b'))
    expect(gate.state()).toBe('unreadable')
    expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
    await view.rerender(app(false))
    expect(screen.getByTestId('me.accountUnreadable')).toBeOnTheScreen()
  })
})

describe('the self-harm sheet and its hold', () => {
  const setUpSheet = async (isOtherAccount: boolean) => {
    const release = jest.fn()
    const holds = { holdScreens: jest.fn(() => release), isOtherAccount: () => isOtherAccount }
    const { result } = await renderHook(() => useAutoHelpSheet(), {
      wrapper: ({ children }: { children: ReactNode }) => <ScreenHoldsContext.Provider value={holds}>{children}</ScreenHoldsContext.Provider>,
    })
    await act(async () => void result.current.check('I want to kill myself'))
    expect(result.current.isOpen).toBe(true)
    expect(release).not.toHaveBeenCalled()
    await act(async () => result.current.close())
    expect(release).toHaveBeenCalledTimes(1)
    return result
  }

  it('closing it gives the hold back and closes the sheet', async () => {
    expect((await setUpSheet(false)).current.isOpen).toBe(false)
  })

  it('for another account it stays drawn until its screen is gone, so the log never shows', async () => {
    expect((await setUpSheet(true)).current.isOpen).toBe(true)
  })
})
