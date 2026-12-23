import type { ReactElement, ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, Platform } from 'react-native'
import { createAccountGate } from './accountGate'
import { AccountGateScreens, AccountSignInScreen, AccountUnreadableView, type NeedHelpServices } from './components'
import { AppLockContext, ScreenHoldsContext, useAutoHelpSheet, type AppLockContextValue, type OnboardingServices, type SignInResult } from './hooks'
import { createSavedCountryMemory } from './needHelp'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'
import { createStartNeedHelp } from './startNeedHelp'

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

const lock = (isLocked: boolean): AppLockContextValue => ({
  snapshot: { setting: 'on', hasScreenLock: true, isLocked, isCovered: false, isStillLocked: false, showsTurnedOffNotice: false },
  setEnabled: jest.fn(),
  confirmIdentity: jest.fn(),
  checkScreenLock: jest.fn(),
})

type AccountState = Awaited<ReturnType<Awaited<ReturnType<Parameters<typeof createAccountGate>[0]['openSync']>>['accountState']>>

const setUpGate = (needHelp: Partial<NeedHelpServices> = {}) => {
  const accountState = jest.fn(async (): Promise<AccountState> => ({ state: 'open', isSignedIn: true }))
  const gate = createAccountGate({
    hasBackend: true,
    readUserAtStart: async () => 'user-a',
    readStoredUser: async () => 'user-a',
    openSync: async () => ({ accountBinding: async () => 'bound', accountState, pause: async () => undefined, resume: () => undefined }),
    door: { close: () => undefined, open: () => undefined },
  })
  const startNeedHelp = createStartNeedHelp()
  const needHelpServices = fakeNeedHelpServices(needHelp)
  const app = (isLocked = false) => (
    <AppLockContext.Provider value={lock(isLocked)}>
      <AccountGateScreens gate={gate} needHelpServices={needHelpServices} startNeedHelp={startNeedHelp} closeOpenScreens={() => false} isRestartWaiting={false} onRestart={jest.fn()} onClosingChange={jest.fn()}>
        {() => null}
      </AccountGateScreens>
    </AppLockContext.Provider>
  )
  return { accountState, gate, startNeedHelp, app }
}
const noAnswer = () => new Promise<never>(() => undefined)

describe('app lock comes first', () => {
  it('while the app is locked the unreadable screen over it is not drawn; it is there after the unlock', async () => {
    const { accountState, gate, app } = setUpGate()
    const view = await renderInApp(app(true))
    await pass(0)
    accountState.mockRejectedValue(new Error('database'))
    await act(() => gate.recheck('user-b'))
    expect(gate.state()).toBe('unreadable')
    expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
    await view.rerender(app(false))
    expect(screen.getByTestId('me.accountUnreadable')).toBeOnTheScreen()
  })

  it('the same for the cover of a slow check and its Need help?', async () => {
    const { accountState, gate, app } = setUpGate()
    const view = await renderInApp(app(true))
    await pass(0)
    accountState.mockImplementation(noAnswer)
    await act(async () => void gate.recheck('user-b'))
    await pass(1_000)
    expect(screen.queryByTestId('me.accountChecking.needHelp')).toBeNull()
    await view.rerender(app(false))
    expect(screen.getByTestId('me.accountChecking.needHelp')).toBeOnTheScreen()
  })
})

describe('Need help? while the check is slow (RF-135)', () => {
  const startSlowly = async (needHelp: Partial<NeedHelpServices> = {}) => {
    const setUp = setUpGate(needHelp)
    setUp.accountState.mockImplementation(noAnswer)
    await renderInApp(setUp.app())
    await pass(1_000)
    return setUp
  }
  const said = () => announce.mock.calls.map(([text]) => text)

  it('screen reader: only "Loading…" is said, once; after closing, focus is on the link', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    focus.mockClear()
    await startSlowly()
    expect(said()).toEqual(['Loading…'])
    expect(focus).not.toHaveBeenCalled()
    await press('me.accountChecking.needHelp')
    focus.mockClear()
    await press('needHelp.close')
    await pass(50)
    expect(focus.mock.calls).toEqual([['me.accountChecking.needHelp']])
    expect(said()).toEqual(['Loading…'])
  })

  it('it became "can\'t open right now" meanwhile: focus is on the title; opened again from there, back on the link', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    await startSlowly()
    await press('me.accountChecking.needHelp')
    await pass(10_000)
    focus.mockClear()
    announce.mockClear()
    await press('needHelp.close')
    await pass(50)
    expect(said()).toEqual(["To-the-100 can't open right now"])
    expect(focus.mock.calls).not.toContainEqual(['me.accountUnreadable.needHelp'])
    await press('me.accountUnreadable.needHelp')
    focus.mockClear()
    announce.mockClear()
    await press('needHelp.close')
    await pass(50)
    expect(focus.mock.calls).toEqual([['me.accountUnreadable.needHelp']])
    expect(said()).toEqual([])
  })

  it('app lock after Need help was closed: the unlock does not move focus to the link', async () => {
    const { accountState, gate, app } = setUpGate()
    const view = await renderInApp(app())
    await pass(0)
    accountState.mockImplementation(noAnswer)
    await act(async () => void gate.recheck('user-b'))
    await pass(1_000)
    await press('me.accountChecking.needHelp')
    await press('needHelp.close')
    await pass(50)
    expect(focus).toHaveBeenCalledWith('me.accountChecking.needHelp')
    await view.rerender(app(true))
    focus.mockClear()
    await view.rerender(app(false))
    await pass(50)
    expect(screen.getByTestId('me.accountChecking.needHelp')).toBeOnTheScreen()
    expect(focus).not.toHaveBeenCalledWith('me.accountChecking.needHelp')
  })

  it('the link and "Loading…" have their space from the start, and the link never scrolls', async () => {
    const setUp = setUpGate()
    setUp.accountState.mockImplementation(noAnswer)
    await renderInApp(setUp.app())
    await pass(0)
    const all = { includeHiddenElements: true }
    expect(screen.queryByText('Loading…')).toBeNull()
    expect(screen.queryByText('Need help?')).toBeNull()
    expect(screen.getByText('Loading…', all)).toBeTruthy()
    expect(screen.getByText('Need help?', all)).toBeTruthy()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    await pass(10_000)
    const scroll = screen.getByTestId('me.accountUnreadable.scroll')
    expect(within(scroll).getByTestId('me.accountUnreadable.tryAgain')).toBeOnTheScreen()
    expect(within(scroll).queryByTestId('me.accountUnreadable.needHelp')).toBeNull()
    expect(screen.getByTestId('me.accountUnreadable.needHelp')).toBeOnTheScreen()
  })

  it.each([
    ['the saved country', () => ({ savedCountryNow: () => 'JP' }), '119'],
    ['nothing saved: the phone\'s region', () => ({}), '999'],
    // The limit Dr. Fatima accepted (23 Dec 2026): a first read that never answers blocks all code, so no test covers it.
    [
      'the first read fails and the later read never answers: the phone\'s region',
      () => {
        const memory = createSavedCountryMemory({ getItem: noAnswer, setItem: async () => undefined, removeItem: async () => undefined }, () => {
          throw new Error('secure storage')
        })
        return { savedCountryNow: memory.now, readSavedCountry: memory.read }
      },
      '999',
    ],
  ])('the lines for the right country: %s', async (_name, services, number) => {
    await startSlowly(services())
    await press('me.accountChecking.needHelp')
    // On the first frame; a screen reader waits at most 300 ms for the saved country.
    expect(screen.getByTestId('needHelp.emergency.call', { includeHiddenElements: true })).toHaveTextContent(new RegExp(number))
    await pass(300)
    expect(screen.getByTestId('needHelp.emergency.call')).toHaveTextContent(new RegExp(number))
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
