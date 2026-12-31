import type { ReactElement, ReactNode } from 'react'
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, Linking, Platform } from 'react-native'
import { appNames } from '@tothe100/core-i18n'
import { createAccountGate } from './accountGate'
import { AccountGateScreens, AccountSignInScreen, AccountUnreadableView, OnboardingStorageErrorView, type NeedHelpServices } from './components'
import { appStoreUrls, colors, startOverTapDelayMs } from './consts'
import { AppLockContext, ScreenHoldsContext, useAutoHelpSheet, type AppLockContextValue, type OnboardingServices, type SignInResult } from './hooks'
import { createSavedCountryMemory } from './needHelp'
import { fakeNeedHelpServices } from './needHelpTestHarness'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'
import { createStartNeedHelp } from './startNeedHelp'
import type { WipeSnapshot } from './wipeState'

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

describe('"{app} can\'t open right now" with a screen reader', () => {
  it('iOS: the title is said when it shows and again after a failed retry; "Loading…" once', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const props = { onTryAgain: jest.fn(), onNeedHelp: jest.fn() }
    const view = await renderInApp(<AccountUnreadableView {...props} isRetrying={false} />)
    const said = () => announce.mock.calls.map(([text]) => text)
    expect(said()).toEqual([`${appNames.en} can't open right now`])
    await view.rerender(<AccountUnreadableView {...props} isRetrying />)
    await pass(2_000)
    expect(said()).toEqual([`${appNames.en} can't open right now`, 'Loading…'])
    focus.mockClear()
    await view.rerender(<AccountUnreadableView {...props} isRetrying={false} />)
    expect(said()).toEqual([`${appNames.en} can't open right now`, 'Loading…', `${appNames.en} can't open right now`])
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

const noWipe = { failedMode: null, isRetrying: false, mayEraseWait: false }

const setUpGate = (needHelp: Partial<NeedHelpServices> = {}, hasAccounts = true, content: () => ReactNode = () => null) => {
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
  const onRetryWipe = jest.fn()
  const onStartOver = jest.fn()
  const onRestart = jest.fn()
  const app = (isLocked = false, wipe: Pick<WipeSnapshot, 'failedMode' | 'isRetrying' | 'mayEraseWait'> = noWipe, isRestartWaiting = false) => (
    <AppLockContext.Provider value={lock(isLocked)}>
      <AccountGateScreens gate={gate} needHelpServices={needHelpServices} startNeedHelp={startNeedHelp} closeOpenScreens={() => false} isRestartWaiting={isRestartWaiting} onRestart={onRestart} wipe={wipe} onRetryWipe={onRetryWipe} onStartOver={onStartOver} hasAccounts={hasAccounts} onClosingChange={jest.fn()}>
        {content}
      </AccountGateScreens>
    </AppLockContext.Provider>
  )
  return { accountState, gate, startNeedHelp, app, onRetryWipe, onStartOver, onRestart }
}
const noAnswer = () => new Promise<never>(() => undefined)

describe('deleting from this phone failed (RF-145)', () => {
  const unreadableTitle = `${appNames.en} can't open right now`
  const texts = {
    deleteAccount: ['Your account is deleted', 'Some of your information is still on this phone. Tap Try again to finish deleting it.'],
    signOut: [unreadableTitle, "Signing out didn't finish. Some of your information is still on this phone. Tap Try again to finish."],
    keepSession: [unreadableTitle, "Some of the earlier account's information is still on this phone. Tap Try again to finish deleting it."],
  } as const
  const lastSentences = ' If you close the app instead, it tries again the next time you open it. Deleting the app also removes this information.'
  const said = () => announce.mock.calls.map(([text]) => text)

  it.each(Object.entries(texts))('%s: its own title and body, read together, with Try again and Need help', async (mode, [title, body]) => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const { app, onRetryWipe } = setUpGate()
    const failed = { failedMode: mode as keyof typeof texts, isRetrying: false, mayEraseWait: false }
    const view = await renderInApp(app())
    await pass(0)
    focus.mockClear()
    await view.rerender(app(false, failed))
    const heading = within(screen.getByTestId('me.wipeFailed.heading'))
    expect(heading.getByTestId('me.wipeFailed.title')).toHaveTextContent(title)
    expect(heading.getByTestId('me.wipeFailed.body')).toHaveTextContent(body + lastSentences)
    const announced = `${title}\n${body}${lastSentences}`
    expect(said()).toEqual([announced])
    expect(focus.mock.calls).toEqual([['me.wipeFailed.heading']])
    expect(screen.getAllByRole('button')).toEqual([screen.getByTestId('me.wipeFailed.tryAgain'), screen.getByTestId('me.wipeFailed.needHelp')])

    await press('me.wipeFailed.tryAgain')
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
    await view.rerender(app(false, { ...failed, isRetrying: true }))
    await press('me.wipeFailed.tryAgain')
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
    await pass(299)
    expect(screen.queryByTestId('me.wipeFailed.loading')).toBeNull()
    await pass(1)
    expect(screen.getByTestId('me.wipeFailed.loading')).toHaveTextContent('Loading…')
    focus.mockClear()
    await view.rerender(app(false, failed))
    expect(said()).toEqual([announced, 'Loading…', announced])
    expect(focus.mock.calls).toEqual([['me.wipeFailed.heading']])
  })

  // RF-183 (Dr. Fatima, 25 Dec 2026): deleting the app could stop a health deletion that still has to be sent.
  it.each(Object.entries(texts))('%s, a health deletion may still wait: the same text without its last sentence, and no reason given', async (mode, [title, body]) => {
    const { app } = setUpGate()
    await renderInApp(app(false, { failedMode: mode as keyof typeof texts, isRetrying: false, mayEraseWait: true }))
    await pass(0)
    expect(screen.getByTestId('me.wipeFailed.title')).toHaveTextContent(title)
    expect(screen.getByTestId('me.wipeFailed.body')).toHaveTextContent(`${body} If you close the app instead, it tries again the next time you open it.`)
  })

  it('comes before "can\'t open right now" and the check, and Android Back leaves the app', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined)
    const { accountState, gate, app } = setUpGate()
    const view = await renderInApp(app())
    await pass(0)
    accountState.mockImplementation(noAnswer)
    await act(async () => void gate.recheck('user-b'))
    await view.rerender(app(false, { failedMode: 'signOut', isRetrying: false, mayEraseWait: false }))
    expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountChecking')).toBeNull()
    await pass(10_000)
    expect(gate.state()).toBe('unreadable')
    expect(screen.getByTestId('me.wipeFailed')).toBeOnTheScreen()
    expect(screen.queryByTestId('me.accountUnreadable')).toBeNull()
    await act(async () => screen.getByTestId('me.accountGate.cover').props.onRequestClose())
    expect(exitApp).toHaveBeenCalledTimes(1)
  })

  it('at the app start the app is mounted only after the reset, also when the account is known before it', async () => {
    const { gate, app, onRestart } = setUpGate()
    const failed = { failedMode: 'deleteAccount', isRetrying: true, mayEraseWait: false } as const
    const view = await renderInApp(app(false, failed))
    await pass(0)
    expect(gate.state()).toBe('open')
    const content = () => screen.queryByTestId('me.accountGate.content', { includeHiddenElements: true })
    expect(content()).toBeNull()
    await view.rerender(app(false, failed, true))
    expect(onRestart.mock.calls).toEqual([[false]])
    expect(content()).toBeNull()
    await view.rerender(app())
    expect(content()).toBeOnTheScreen()
  })

  it.each(['at the app start', 'in the running app'])('app lock comes first, %s; after the unlock focus goes to the title', async (when) => {
    const { app } = setUpGate()
    const failed = { failedMode: 'deleteAccount', isRetrying: false, mayEraseWait: false } as const
    const view = await renderInApp(app(true, when === 'at the app start' ? failed : noWipe))
    await pass(0)
    await view.rerender(app(true, failed))
    expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
    focus.mockClear()
    await view.rerender(app(false, failed))
    expect(focus.mock.calls).toEqual([['me.wipeFailed.heading']])
  })

  it('Need help? closes back to it, with focus on its link, and Try again scrolls while Need help? stays in place', async () => {
    const { app } = setUpGate()
    await renderInApp(app(false, { failedMode: 'signOut', isRetrying: false, mayEraseWait: false }))
    await pass(0)
    const scroll = screen.getByTestId('me.wipeFailed.scroll')
    expect(within(scroll).getByTestId('me.wipeFailed.tryAgain')).toBeOnTheScreen()
    expect(within(scroll).queryByTestId('me.wipeFailed.needHelp')).toBeNull()
    await press('me.wipeFailed.needHelp')
    expect(screen.queryByTestId('me.wipeFailed')).toBeNull()
    focus.mockClear()
    await press('needHelp.close')
    await pass(50)
    expect(focus.mock.calls).toEqual([['me.wipeFailed.needHelp']])
  })
})

// RF-191: the database is there, its key is gone.
describe('the key to what is saved here is gone', () => {
  const keyMissing = { failedMode: 'keyMissing', isRetrying: false, mayEraseWait: false } as const

  it('deletes only after a second step; Cancel and Try again delete nothing', async () => {
    const { app, onRetryWipe, onStartOver } = setUpGate()
    const view = await renderInApp(app(false, keyMissing))
    await pass(0)
    expect(screen.getByTestId('me.keyMissing.title')).toHaveTextContent("What is saved on this phone can't be opened")
    await press('me.keyMissing.tryAgain')
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
    await press('me.keyMissing.startOver')
    expect(screen.getByTestId('me.keyMissing.confirm.title')).toHaveTextContent('Delete what is saved here and start again?')
    await pass(startOverTapDelayMs)
    await press('me.keyMissing.confirm.cancel')
    expect(screen.getByTestId('me.keyMissing.title')).toBeOnTheScreen()
    await press('me.keyMissing.startOver')
    expect(onStartOver).not.toHaveBeenCalled()

    await pass(startOverTapDelayMs)
    await press('me.keyMissing.confirm.delete')
    expect(onStartOver).toHaveBeenCalledTimes(1)
    await view.rerender(app(false, { ...keyMissing, isRetrying: true }))
    await press('me.keyMissing.confirm.delete')
    await press('me.keyMissing.confirm.cancel')
    expect(onStartOver).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('me.keyMissing.confirm.title')).toBeOnTheScreen()
  })

  it('a double tap on "Start again" stays on the second step: Delete and Cancel are there at once, and work after a second, each time', async () => {
    const { app, onStartOver } = setUpGate()
    await renderInApp(app(false, keyMissing))
    await pass(0)
    const deleteButton = () => screen.getByRole('button', { name: 'Delete and start again' })
    await press('me.keyMissing.startOver')
    await fireEvent.press(deleteButton())
    await press('me.keyMissing.confirm.cancel')
    await pass(startOverTapDelayMs - 1)
    await fireEvent.press(deleteButton())
    await press('me.keyMissing.confirm.cancel')
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled()
    expect(deleteButton()).toBeEnabled()
    expect(onStartOver).not.toHaveBeenCalled()
    await pass(1)
    await press('me.keyMissing.confirm.cancel')
    await press('me.keyMissing.startOver')
    await fireEvent.press(deleteButton())
    expect(onStartOver).not.toHaveBeenCalled()
    await pass(startOverTapDelayMs)
    await fireEvent.press(deleteButton())
    expect(onStartOver).toHaveBeenCalledTimes(1)
  })

  it('second step: Cancel comes first and is the filled button; only the title is a header; each paragraph is read by itself', async () => {
    const { app } = setUpGate({}, true)
    await renderInApp(app(false, keyMissing))
    await pass(0)
    await press('me.keyMissing.startOver')
    const [cancel, deleteButton] = within(screen.getByTestId('me.keyMissing.confirm.scroll')).getAllByRole('button')
    expect(cancel).toHaveTextContent('Cancel')
    expect(cancel).toHaveStyle({ backgroundColor: colors.light.accent })
    expect(deleteButton).toHaveTextContent('Delete and start again')
    expect(deleteButton).not.toHaveStyle({ backgroundColor: colors.light.accent })
    expect(screen.getByTestId('me.keyMissing.confirm.heading')).toHaveTextContent('Delete what is saved here and start again?')
    const body = within(screen.getByTestId('me.keyMissing.confirm.body'))
    expect(body.queryByRole('header')).toBeNull()
    expect(body.getByText('This deletes everything the app has saved on this phone.').parent).toHaveProp('accessibilityLiveRegion', 'polite')
    expect(body.getByText(/^If you have an account, .* This can't be undone\.$/)).toBeOnTheScreen()
    expect(body.getByText(/^If you recently asked .* delete it again\.$/)).toBeOnTheScreen()
  })

  it('a screen reader hears each step, the second with what is deleted, and Need help? comes back to the first', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const { app } = setUpGate({}, true)
    await renderInApp(app(false, keyMissing))
    await pass(0)
    await press('me.keyMissing.startOver')
    expect(announce).toHaveBeenLastCalledWith('Delete what is saved here and start again?\nThis deletes everything the app has saved on this phone.')
    expect(focus).toHaveBeenLastCalledWith('me.keyMissing.confirm.heading')
    await press('me.keyMissing.confirm.needHelp')
    await press('needHelp.close')
    await pass(50)
    expect(focus).toHaveBeenLastCalledWith('me.keyMissing.needHelp')
    await press('me.keyMissing.startOver')
    await pass(startOverTapDelayMs)
    await press('me.keyMissing.confirm.cancel')
    expect(focus).toHaveBeenLastCalledWith('me.keyMissing.heading')
  })

  it.each(['at the app start', 'in the running app'])('Android Back on the second step goes back one step, %s; then it leaves the app', async (when) => {
    jest.replaceProperty(Platform, 'OS', 'android')
    const exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined)
    const { app, onStartOver } = setUpGate()
    const isAtStart = when === 'at the app start'
    const view = await renderInApp(app(false, isAtStart ? keyMissing : noWipe))
    await pass(0)
    await view.rerender(app(false, keyMissing))
    // The cover gets Back itself; before the start the phone leaves the app when nobody answers.
    const goBack = () =>
      act(async () => {
        if (isAtStart) return void (isAndroidBackIgnored() || BackHandler.exitApp())
        screen.getByTestId('me.accountGate.cover').props.onRequestClose()
      })
    await press('me.keyMissing.startOver')
    await goBack()
    expect(exitApp).not.toHaveBeenCalled()
    expect(screen.queryByTestId('me.keyMissing.confirm')).toBeNull()
    expect(screen.getByTestId('me.keyMissing.title')).toBeOnTheScreen()
    expect(onStartOver).not.toHaveBeenCalled()
    if (!isAtStart) {
      await goBack()
      expect(exitApp).toHaveBeenCalledTimes(1)
    }
  })

  it.each([true, false])('the second step speaks of an account only in a build that has them: %s', async (hasAccounts) => {
    const { app } = setUpGate({}, hasAccounts)
    await renderInApp(app(false, keyMissing))
    await pass(0)
    await press('me.keyMissing.startOver')
    const body = screen.getByTestId('me.keyMissing.confirm.body')
    if (hasAccounts) expect(body).toHaveTextContent(/If you have an account, .* delete it again\..*If you recently asked to delete your account, .* delete that one too\.$/)
    else expect(body).toHaveTextContent("This deletes everything the app has saved on this phone. This can't be undone.")
  })

  it('a key that can not be read right now never offers a deletion', async () => {
    const { app } = setUpGate()
    await renderInApp(app(false, { ...keyMissing, failedMode: 'unknown' }))
    await pass(0)
    expect(screen.getByTestId('me.accountUnreadable.tryAgain')).toBeOnTheScreen()
    expect(screen.queryByText(/start again/i)).toBeNull()
  })
})

// MOB-006: the database is there and doesn't open.
describe('what is saved here can not be opened', () => {
  const failed = (failedMode: WipeSnapshot['failedMode']) => ({ failedMode, isRetrying: false, mayEraseWait: false })
  const setUp = async (failedMode: WipeSnapshot['failedMode']) => {
    const gate = setUpGate()
    const view = await renderInApp(gate.app(false, failed(failedMode)))
    await pass(0)
    return { ...gate, view }
  }
  const buttons = () => screen.getAllByRole('button').map((button) => button.props.testID)

  it('damaged: says so, and deletes only after the second step', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const { onStartOver, onRetryWipe } = await setUp('damaged')
    expect(screen.getByTestId('me.keyMissing.title')).toHaveTextContent("What is saved on this phone can't be opened")
    expect(announce).toHaveBeenLastCalledWith("What is saved on this phone can't be opened")
    expect(screen.getByTestId('me.keyMissing.body')).toHaveTextContent(/^The app can't read it\. .* We'll ask you once more before anything is deleted\.$/)
    expect(screen.queryByText(/key|old phone/)).toBeNull()
    await press('me.keyMissing.tryAgain')
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
    await press('me.keyMissing.startOver')
    expect(screen.getByTestId('me.keyMissing.confirm.title')).toHaveTextContent('Delete what is saved here and start again?')
    await pass(startOverTapDelayMs)
    expect(onStartOver).not.toHaveBeenCalled()
    await press('me.keyMissing.confirm.delete')
    expect(onStartOver).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['needsUpdate', `This version of ${appNames.en} can't open what is saved here`, /^Look for an update to the app\. .* Keep the app installed: /],
    ['phoneFull', "There isn't enough free space on this phone", new RegExp(`^${appNames.en} needs some free space to open\\. .* Keep this app installed: `)],
  ] as const)('%s: only Try again and Need help?, never a deletion; the title is announced', async (mode, title, body) => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const { onRetryWipe } = await setUp(mode)
    expect(screen.getByTestId(`me.${mode}.title`)).toHaveTextContent(title)
    expect(screen.getByTestId(`me.${mode}.body`)).toHaveTextContent(body)
    expect(announce).toHaveBeenLastCalledWith(title)
    expect(focus).toHaveBeenLastCalledWith(`me.${mode}.heading`)
    expect(buttons()).toEqual([`me.${mode}.tryAgain`, `me.${mode}.needHelp`])
    expect(screen.queryByText(/start again/i)).toBeNull()
    await press(`me.${mode}.tryAgain`)
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
    await press(`me.${mode}.needHelp`)
    expect(screen.getByTestId('needHelp.screen')).toBeOnTheScreen()
  })

  it('needsUpdate in a build with a store page: the store is the main button', async () => {
    jest.replaceProperty(appStoreUrls, 'ios', 'https://apps.apple.com/app/id1')
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    const { onRetryWipe } = await setUp('needsUpdate')
    expect(buttons()).toEqual(['me.needsUpdate.openStore', 'me.needsUpdate.tryAgain', 'me.needsUpdate.needHelp'])
    expect(screen.getByTestId('me.needsUpdate.openStore')).toHaveTextContent('Open App Store')
    await press('me.needsUpdate.openStore')
    expect(openURL).toHaveBeenCalledWith('https://apps.apple.com/app/id1')
    await press('me.needsUpdate.tryAgain')
    expect(onRetryWipe).toHaveBeenCalledTimes(1)
  })

  it.each(['damaged', 'needsUpdate', 'phoneFull'] as const)('%s: everything but Need help? scrolls, for 200%% text', async (mode) => {
    await setUp(mode)
    const testID = mode === 'damaged' ? 'me.keyMissing' : `me.${mode}`
    const scroll = within(screen.getByTestId(`${testID}.scroll`))
    for (const part of ['title', 'body', 'tryAgain']) expect(scroll.getByTestId(`${testID}.${part}`)).toBeOnTheScreen()
    expect(scroll.queryByTestId(`${testID}.needHelp`)).toBeNull()
  })

  it.each(['needsUpdate', 'phoneFull', 'unknown'] as const)('from the second step to %s: the offer to delete goes', async (mode) => {
    const { app, view } = await setUp('damaged')
    await press('me.keyMissing.startOver')
    await view.rerender(app(false, failed(mode)))
    expect(screen.queryByText(/start again/i)).toBeNull()
    await view.rerender(app(false, failed('damaged')))
    expect(screen.queryByTestId('me.keyMissing.confirm')).toBeNull()
    expect(screen.getByTestId('me.keyMissing')).toBeOnTheScreen()
  })
})

// The general error view, when the database stops opening while something lies over it (MOB-006).
describe('the general error view under a cover says nothing, and speaks once the cover is gone', () => {
  it.each(['the check', 'can not open right now', 'app lock'] as const)('%s', async (cover) => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    const shown = { isOn: false }
    const { accountState, gate, app } = setUpGate({}, true, () => (shown.isOn ? <OnboardingStorageErrorView /> : null))
    const title = "What is saved on this phone can't be opened right now"
    const said = () => announce.mock.calls.filter(([text]) => text === title)
    const view = await renderInApp(app())
    await pass(0)
    const checked = later<AccountState>()
    if (cover === 'the check') accountState.mockImplementation(() => checked.promise)
    if (cover === 'can not open right now') accountState.mockRejectedValue(new Error('database'))
    if (cover !== 'app lock') await act(async () => void gate.recheck('user-b'))
    await pass(0)
    if (cover !== 'app lock') expect(gate.state()).toBe(cover === 'the check' ? 'rechecking' : 'unreadable')
    shown.isOn = true
    await view.rerender(app(cover === 'app lock'))
    expect(screen.getByTestId('onboarding.storageError', { includeHiddenElements: true })).toBeTruthy()
    expect(said()).toHaveLength(0)

    accountState.mockImplementation(async () => ({ state: 'open', isSignedIn: true }))
    await checked.answer({ state: 'open', isSignedIn: true })
    if (cover === 'can not open right now') await act(async () => void gate.recheck('user-a'))
    await pass(0)
    await view.rerender(app())
    expect(said()).toHaveLength(1)
  })
})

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
    expect(said()).toEqual([`${appNames.en} can't open right now`])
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
