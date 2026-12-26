import { act, fireEvent, render as renderView, screen, within } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { BackHandler } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SignOutScreen, type SignOutScreenProps } from './components'
import { colors } from './consts'
import { onlyHereLines, type OnlyHereLine } from './signOutOnlyHere'
import type { SignInMethod, SignOutSync, UnsyncedChanges } from './signOutFlow'

// Other-screens, "Sign out and the account mismatch screen" (Halimat, Dr. Fatima 4 Dec); architecture 5.3.3 decided
// 4 Dec. `signOut` answers platform-sync's `countUnsyncedChanges` (Gunduz, #185).

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const render = (element: ReactElement) => renderView(element, { wrapper: Providers })

type FakeOptions = { changes?: UnsyncedChanges & { healthErasePending?: boolean; heldOnPhone?: boolean }; checkFails?: boolean; wipeFailures?: number }

const fakeSync = ({ changes = { pending: 0, stuck: 0 }, checkFails = false, wipeFailures = 0 }: FakeOptions = {}) => {
  let failuresLeft = wipeFailures
  return {
    signOut: jest.fn(async () => (checkFails ? Promise.reject(new Error('offline')) : { healthErasePending: false, heldOnPhone: false, ...changes })),
    wipe: jest.fn(async () => {
      if (failuresLeft === 0) return
      failuresLeft -= 1
      throw new Error('disk')
    }),
  } satisfies SignOutSync
}

const renderScreen = async (variant: SignOutScreenProps['variant'], sync: SignOutSync, extra: Partial<SignOutScreenProps> = {}) => {
  const props = { onClose: jest.fn(), onWiped: jest.fn(), onSignInEarlier: jest.fn(), ...extra }
  await render(<SignOutScreen variant={variant} openSync={async () => sync} {...props} />)
  return props
}

const pressAndWait = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}

// Android Back: the screen's own listener is the last one added.
const pressAndroidBack = () => {
  const calls = (BackHandler.addEventListener as jest.Mock).mock.calls
  const handler = calls[calls.length - 1]?.[1] as (() => boolean) | undefined
  return handler?.()
}

beforeEach(() => {
  jest.spyOn(BackHandler, 'addEventListener')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('Sign out', () => {
  it('ask: title, body, the settings line and the health app line, in that order', async () => {
    await renderScreen('signOut', fakeSync())
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent('Sign out on this phone?')
    expect(screen.getByTestId('me.signOut.body')).toHaveTextContent('Everything in your account stays on our servers', { exact: false })
    expect(screen.getByTestId('me.signOut.settingsLine')).toHaveTextContent('App lock, your language and unit choices, your Need help country and your reminder settings', { exact: false })
    expect(screen.getByTestId('me.signOut.healthAppLine')).toHaveTextContent(/^Nothing in (Apple Health|Health Connect) changes\.$/)
  })

  it('Cancel, ✕ and Back on ask leave without checking anything', async () => {
    const sync = fakeSync()
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.cancel')
    await pressAndWait('me.signOut.close')
    expect(pressAndroidBack()).toBe(true)
    expect(props.onClose).toHaveBeenCalledTimes(3)
    expect(sync.signOut).not.toHaveBeenCalled()
  })

  it('nothing left: wipes and hands over to the welcome screen', async () => {
    const sync = fakeSync()
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(sync.wipe).toHaveBeenCalledWith('signOut')
    expect(props.onWiped).toHaveBeenCalledTimes(1)
  })

  it('pending only: one change, singular words, Try again, Sign out anyway and Cancel', async () => {
    const sync = fakeSync({ changes: { pending: 1, stuck: 0 } })
    await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent("Some changes aren't in your account yet")
    expect(screen.getByTestId('me.signOut.body')).toHaveTextContent("1 change hasn't reached your account yet.", { exact: false })
    expect(screen.getByTestId('me.signOut.body')).toHaveTextContent('it is deleted from this phone', { exact: false })
    expect(screen.queryByTestId('me.signOut.stuckLine')).toBeNull()
    expect(screen.getByTestId('me.signOut.retry')).toBeTruthy()

    await pressAndWait('me.signOut.retry')
    expect(sync.signOut).toHaveBeenCalledTimes(2)
    await pressAndWait('me.signOut.unsyncedCancel')
    expect(screen.getByTestId('me.signOut.confirm')).toBeTruthy()
  })

  it('stuck only: the stuck title and line, no body, no Try again, Sign out anyway is the primary', async () => {
    const sync = fakeSync({ changes: { pending: 0, stuck: 2 } })
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent("Some changes can't reach your account")
    expect(screen.queryByTestId('me.signOut.body')).toBeNull()
    expect(screen.getByTestId('me.signOut.stuckLine')).toHaveTextContent("2 changes couldn't be saved to your account.", { exact: false })
    expect(screen.queryByTestId('me.signOut.retry')).toBeNull()
    await pressAndWait('me.signOut.anyway')
    expect(props.onWiped).toHaveBeenCalledTimes(1)
  })

  it('both: the body counts pending and the stuck line counts stuck', async () => {
    await renderScreen('signOut', fakeSync({ changes: { pending: 3, stuck: 1 } }))
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent("Some changes aren't in your account yet")
    expect(screen.getByTestId('me.signOut.body')).toHaveTextContent("3 changes haven't reached", { exact: false })
    expect(screen.getByTestId('me.signOut.stuckLine')).toHaveTextContent("1 change couldn't be saved", { exact: false })
    expect(screen.queryByTestId('me.signOut.heldLine')).toBeNull()
  })

  // RF-89 (#273): onboarding copies held because the health-data consent is off. Halimat's placement, Dr. Fatima's line.
  const heldLine =
    "Some of your details are saved only on this phone, because “Health information for your score” is off in Me. If you sign out now, they are deleted from this phone. This can't be undone."

  it('held only: the stuck title, only the held line, no Try again, Sign out anyway is the primary, Cancel stays', async () => {
    const sync = fakeSync({ changes: { pending: 0, stuck: 0, heldOnPhone: true } })
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent("Some changes can't reach your account")
    expect(screen.getByTestId('me.signOut.heldLine')).toHaveTextContent(heldLine)
    expect(screen.queryByTestId('me.signOut.body')).toBeNull()
    expect(screen.queryByTestId('me.signOut.stuckLine')).toBeNull()
    expect(screen.queryByTestId('me.signOut.retry')).toBeNull()
    // The app's normal accent fill (the primary button), never a destructive style.
    expect(screen.getByTestId('me.signOut.anyway')).toHaveStyle({ backgroundColor: colors.light.accent })
    expect(screen.getByTestId('me.signOut.unsyncedCancel')).toBeTruthy()
    await pressAndWait('me.signOut.anyway')
    expect(props.onWiped).toHaveBeenCalledTimes(1)
  })

  it('held plus pending: the body and the held line show, and Try again is the primary', async () => {
    await renderScreen('signOut', fakeSync({ changes: { pending: 2, stuck: 0, heldOnPhone: true } }))
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent("Some changes aren't in your account yet")
    expect(screen.getByTestId('me.signOut.body')).toHaveTextContent("2 changes haven't reached", { exact: false })
    expect(screen.getByTestId('me.signOut.heldLine')).toHaveTextContent(heldLine)
    expect(screen.getByTestId('me.signOut.retry')).toHaveStyle({ backgroundColor: colors.light.accent })
    expect(screen.getByTestId('me.signOut.anyway')).not.toHaveStyle({ backgroundColor: colors.light.accent })
  })

  it('held plus stuck plus pending: body, stuck line, then the held line', async () => {
    await renderScreen('signOut', fakeSync({ changes: { pending: 1, stuck: 1, heldOnPhone: true } }))
    await pressAndWait('me.signOut.confirm')
    expect(screen.getAllByTestId(/^me\.signOut\.(body|stuckLine|heldLine)$/).map((line) => line.props.testID)).toEqual([
      'me.signOut.body',
      'me.signOut.stuckLine',
      'me.signOut.heldLine',
    ])
  })

  it('failed check: the failed line, nothing deleted, Try again checks again, Cancel leaves', async () => {
    const sync = fakeSync({ checkFails: true })
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.failed')).toHaveTextContent('Nothing was deleted from this phone.', { exact: false })
    expect(sync.wipe).not.toHaveBeenCalled()
    await pressAndWait('me.signOut.failedRetry')
    expect(sync.signOut).toHaveBeenCalledTimes(2)
    await pressAndWait('me.signOut.failedCancel')
    expect(props.onClose).toHaveBeenCalledTimes(1)
  })

  it('a wipe that fails: the screen stays busy with nothing to tap, and does not start the app again (RF-145)', async () => {
    const sync = fakeSync({ wipeFailures: 1 })
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')
    expect(sync.wipe).toHaveBeenCalledTimes(1)
    expect(screen.queryAllByRole('button')).toEqual([])
    expect(pressAndroidBack()).toBe(true)
    expect(props.onClose).not.toHaveBeenCalled()
    expect(props.onWiped).not.toHaveBeenCalled()
  })

  it('the checking line waits 300 ms, so a fast pass does not flash', async () => {
    jest.useFakeTimers()
    try {
      const sync = fakeSync()
      sync.signOut.mockImplementation(() => new Promise(() => undefined))
      await renderScreen('signOut', sync)
      await pressAndWait('me.signOut.confirm')
      expect(screen.queryByText('Saving your latest changes to your account…')).toBeNull()
      expect(screen.queryByTestId('me.signOut.close')).toBeNull()
      await act(async () => {
        jest.advanceTimersByTime(300)
      })
      expect(screen.getByText('Saving your latest changes to your account…')).toBeTruthy()
    } finally {
      jest.useRealTimers()
    }
  })
})

describe('This phone has information from another account', () => {
  it('ask: no ✕, Back does nothing, nothing names the account', async () => {
    const props = await renderScreen('accountMismatch', fakeSync())
    expect(screen.getByTestId('me.accountMismatch.title')).toHaveTextContent('This phone has information from another account')
    expect(screen.queryByTestId('me.accountMismatch.close')).toBeNull()
    expect(pressAndroidBack()).toBe(true)
    expect(props.onClose).not.toHaveBeenCalled()
    expect(screen.queryByText(/@/)).toBeNull()
  })

  it.each([
    ['apple', 'The earlier account used Sign in with Apple.'],
    ['google', 'The earlier account used Sign in with Google.'],
    ['email', 'The earlier account used an email address to sign in.'],
  ] as const)('the method hint for %s, on ask only', async (method, text) => {
    await renderScreen('accountMismatch', fakeSync({ changes: { pending: 1, stuck: 0 } }), { readSignInMethod: async () => method })
    expect(await screen.findByTestId('me.accountMismatch.methodHint')).toHaveTextContent(text)
    await pressAndWait('me.accountMismatch.deleteData')
    expect(screen.queryByTestId('me.accountMismatch.methodHint')).toBeNull()
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(screen.queryByTestId('me.accountMismatch.methodHint')).toBeNull()
  })

  it('no stored method (a phone bound before it was kept): no hint line at all', async () => {
    await renderScreen('accountMismatch', fakeSync(), { readSignInMethod: async (): Promise<SignInMethod | null> => null })
    await act(async () => undefined)
    expect(screen.queryByTestId('me.accountMismatch.methodHint')).toBeNull()
  })

  it('a failed read of the method: no hint line', async () => {
    await renderScreen('accountMismatch', fakeSync(), { readSignInMethod: async () => Promise.reject(new Error('locked')) })
    await act(async () => undefined)
    expect(screen.queryByTestId('me.accountMismatch.methodHint')).toBeNull()
  })

  it('confirm delete: ✕, Cancel and Back return to ask', async () => {
    await renderScreen('accountMismatch', fakeSync())
    await pressAndWait('me.accountMismatch.deleteData')
    expect(screen.getByTestId('me.accountMismatch.title')).toHaveTextContent('Delete the information on this phone?')
    await pressAndWait('me.accountMismatch.deleteCancel')
    expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeTruthy()
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.close')
    expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeTruthy()
    await pressAndWait('me.accountMismatch.deleteData')
    await act(async () => {
      pressAndroidBack()
    })
    expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeTruthy()
  })

  it('delete with nothing pending keeps the new session and lands on welcome', async () => {
    const sync = fakeSync()
    const props = await renderScreen('accountMismatch', sync)
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(sync.wipe).toHaveBeenCalledWith('keepSession')
    expect(props.onWiped).toHaveBeenCalledTimes(1)
  })

  it('unsynced: "Sign in with the earlier account" first, no Try again, earlier-account words', async () => {
    const sync = fakeSync({ changes: { pending: 2, stuck: 1 } })
    const props = await renderScreen('accountMismatch', sync)
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(screen.getByTestId('me.accountMismatch.title')).toHaveTextContent("Some changes aren't in the earlier account yet")
    expect(screen.getByTestId('me.accountMismatch.body')).toHaveTextContent("2 changes on this phone haven't reached the earlier account.", { exact: false })
    expect(screen.getByTestId('me.accountMismatch.stuckLine')).toHaveTextContent('saved to the earlier account', { exact: false })
    expect(screen.queryByTestId('me.accountMismatch.retry')).toBeNull()
    expect(screen.queryByText(/sign out/i)).toBeNull()
    await pressAndWait('me.accountMismatch.unsyncedSignIn')
    expect(props.onSignInEarlier).toHaveBeenCalledTimes(1)
    expect(sync.wipe).not.toHaveBeenCalled()
  })

  it('stuck only: the mismatch stuck title, no body, buttons unchanged', async () => {
    await renderScreen('accountMismatch', fakeSync({ changes: { pending: 0, stuck: 1 } }))
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(screen.getByTestId('me.accountMismatch.title')).toHaveTextContent("Some changes can't reach the earlier account")
    expect(screen.queryByTestId('me.accountMismatch.body')).toBeNull()
    expect(screen.getByTestId('me.accountMismatch.stuckLine')).toHaveTextContent("1 change on this phone couldn't", { exact: false })
    expect(screen.getByTestId('me.accountMismatch.unsyncedSignIn')).toBeTruthy()
    expect(screen.getByTestId('me.accountMismatch.anyway')).toBeTruthy()
  })

  it('the words stay as they are after "Sign in with the earlier account", while the new account is signed out (RF-126)', async () => {
    const props = { openSync: async () => fakeSync(), onClose: jest.fn(), onWiped: jest.fn(), onSignInEarlier: jest.fn() }
    const view = await render(<SignOutScreen variant="accountMismatch" {...props} isSignedIn />)
    await pressAndWait('me.accountMismatch.signInEarlier')
    await view.rerender(<SignOutScreen variant="accountMismatch" {...props} isSignedIn={false} />)
    expect(screen.getByTestId('me.accountMismatch.title')).toHaveTextContent('This phone has information from another account')
  })

  it('Need help? is under the title on every step, and hidden while checking and working (RF-126)', async () => {
    let answerCheck: () => void = () => undefined
    const sync = { ...fakeSync(), signOut: () => new Promise<Awaited<ReturnType<SignOutSync['signOut']>>>((resolve) => {
      answerCheck = () => resolve({ pending: 1, stuck: 0, healthErasePending: false, heldOnPhone: false })
    }) }
    const onNeedHelp = jest.fn()
    await renderScreen('accountMismatch', sync, { onNeedHelp })
    const link = () => screen.queryByTestId('me.accountMismatch.needHelp')
    expect(link()).toHaveTextContent('Need help?')
    await pressAndWait('me.accountMismatch.deleteData')
    expect(link()).toBeOnTheScreen()
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(link()).toBeNull()
    await act(async () => answerCheck())
    expect(screen.getByTestId('me.accountMismatch.anyway')).toBeOnTheScreen()
    await pressAndWait('me.accountMismatch.needHelp')
    expect(onNeedHelp).toHaveBeenCalledTimes(1)
  })

  it('never shows the held line (RF-89, #273)', async () => {
    await renderScreen('accountMismatch', fakeSync({ changes: { pending: 0, stuck: 1, heldOnPhone: true } }))
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(screen.getByTestId('me.accountMismatch.stuckLine')).toBeTruthy()
    expect(screen.queryByTestId('me.signOut.heldLine')).toBeNull()
  })

  it('failed check: its own line, nothing deleted, Cancel returns to ask', async () => {
    const sync = fakeSync({ checkFails: true })
    await renderScreen('accountMismatch', sync)
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(screen.getByTestId('me.accountMismatch.failed')).toHaveTextContent("The information on this phone wasn't deleted", { exact: false })
    await pressAndWait('me.accountMismatch.failedCancel')
    expect(screen.getByTestId('me.accountMismatch.signInEarlier')).toBeTruthy()
    expect(sync.wipe).not.toHaveBeenCalled()
  })

  it('a delete that fails: the screen stays busy with nothing to tap (RF-145)', async () => {
    const sync = fakeSync({ wipeFailures: 1 })
    const props = await renderScreen('accountMismatch', sync)
    await pressAndWait('me.accountMismatch.deleteData')
    await pressAndWait('me.accountMismatch.deleteConfirm')
    expect(sync.wipe).toHaveBeenCalledWith('keepSession')
    expect(screen.queryAllByRole('button')).toEqual([])
    expect(props.onWiped).not.toHaveBeenCalled()
  })
})

describe('Sign out with a health delete not yet on the server (F15 E2)', () => {
  it('says the copy is still on the servers and when it goes; Try again, Sign out anyway and Cancel', async () => {
    const sync = fakeSync({ changes: { pending: 0, stuck: 0, healthErasePending: true } })
    const props = await renderScreen('signOut', sync)
    await pressAndWait('me.signOut.confirm')

    expect(screen.getByTestId('me.signOut.title')).toHaveTextContent('Your health information is still in your account')
    const body = screen.getByTestId('me.signOut.erasePending.body')
    expect(body).toHaveTextContent("the delete hasn't reached our servers yet, so they still have a copy", { exact: false })
    expect(body).toHaveTextContent('until you sign in with this account on this phone again', { exact: false })
    // Honest about other phones and reinstalls (Dr. Fatima, #261).
    expect(body).toHaveTextContent('If you sign in on another phone, or after reinstalling the app, the copy may come back there.', { exact: false })
    expect(screen.getByTestId('me.signOut.erasePending.retry')).toHaveTextContent('Try again')
    expect(sync.wipe).not.toHaveBeenCalled()

    // Back and Cancel return to the first step; nothing is deleted.
    await act(async () => void pressAndroidBack())
    expect(screen.getByTestId('me.signOut.confirm')).toBeTruthy()
    await pressAndWait('me.signOut.confirm')
    await pressAndWait('me.signOut.erasePending.cancel')
    expect(screen.getByTestId('me.signOut.confirm')).toBeTruthy()
    expect(props.onClose).not.toHaveBeenCalled()

    await pressAndWait('me.signOut.confirm')
    expect(screen.getByTestId('me.signOut.erasePending.anyway')).toHaveTextContent('Sign out anyway')
    await pressAndWait('me.signOut.erasePending.anyway')
    expect(sync.wipe).toHaveBeenCalledWith('signOut')
    expect(props.onWiped).toHaveBeenCalled()
  })
})

describe('Sign out: "Saved only on this phone" (RF-210; Dr. Fatima, ruling 4.1)', () => {
  const lineIDs: Record<OnlyHereLine, string> = {
    unfinishedReview: 'me.signOut.phoneOnly.review',
    scoreAnswers: 'me.signOut.phoneOnly.score',
    sleepTimes: 'me.signOut.phoneOnly.sleep',
    logDetails: 'me.signOut.phoneOnly.logs',
    setupAnswers: 'me.signOut.phoneOnly.setup',
  }
  const shownLines = () => onlyHereLines.filter((line) => screen.queryByTestId(lineIDs[line]) !== null)
  const open = (readOnlyHere: () => Promise<readonly OnlyHereLine[]>, sync: SignOutSync = fakeSync()) =>
    renderScreen('signOut', sync, { readOnlyHere, onOpenExport: jest.fn() })

  it('no line applies: no card', async () => {
    await open(async () => [])
    expect(screen.queryByTestId('me.signOut.phoneOnly')).toBeNull()
    expect(screen.getByTestId('me.signOut.confirm')).toBeEnabled()
  })

  it.each(onlyHereLines)('%s alone: the heading, the intro, this line and the export link', async (line) => {
    await open(async () => [line])
    expect(shownLines()).toEqual([line])
    expect(screen.getByRole('header', { name: 'Saved only on this phone' })).toBeOnTheScreen()
    expect(screen.getByText("If you sign out now, these are deleted and won't come back:")).toBeOnTheScreen()
    expect(screen.getByTestId('me.signOut.phoneOnly.exportLine')).toHaveTextContent('To keep a copy, export your data first.')
  })

  it('all of them: the card is between the body and the settings line, and the buttons come last, in the scroll', async () => {
    await open(async () => onlyHereLines)
    const tree = JSON.stringify(screen.toJSON())
    const order = ['me.signOut.scroll', 'me.signOut.title', 'me.signOut.body', 'me.signOut.phoneOnly', ...onlyHereLines.map((line) => lineIDs[line]), 'me.signOut.phoneOnly.exportLine', 'me.signOut.settingsLine', 'me.signOut.healthAppLine', 'me.signOut.confirm', 'me.signOut.cancel']
    const places = order.map((testID) => tree.indexOf(`"testID":"${testID}"`))
    expect(places).not.toContain(-1)
    expect(places).toEqual([...places].sort((a, b) => a - b))
    for (const testID of ['me.signOut.title', 'me.signOut.confirm', 'me.signOut.cancel']) {
      expect(within(screen.getByTestId('me.signOut.scroll')).getByTestId(testID)).toBeOnTheScreen()
    }
  })

  it('a list that cannot be read shows every line', async () => {
    await open(async () => Promise.reject(new Error('disk')))
    expect(shownLines()).toEqual([...onlyHereLines])
  })

  it('"Sign out" waits for the list, at most a second, then every line shows', async () => {
    jest.useFakeTimers()
    try {
      const sync = fakeSync()
      await open(() => new Promise<never>(() => undefined), sync)
      expect(screen.getByTestId('me.signOut.confirm')).toBeDisabled()
      expect(screen.getByTestId('me.signOut.cancel')).toBeEnabled()
      await act(async () => jest.advanceTimersByTime(1000))
      expect(shownLines()).toEqual([...onlyHereLines])
      expect(screen.getByTestId('me.signOut.confirm')).toBeEnabled()
      expect(sync.signOut).not.toHaveBeenCalled()
    } finally {
      jest.useRealTimers()
    }
  })

  it('the export link leaves without signing out or deleting anything', async () => {
    const sync = fakeSync()
    const props = await open(async () => ['sleepTimes'], sync)
    await pressAndWait('me.signOut.phoneOnly.exportLine')
    expect(props.onOpenExport).toHaveBeenCalledTimes(1)
    expect(sync.signOut).not.toHaveBeenCalled()
    expect(sync.wipe).not.toHaveBeenCalled()
  })

  it('only on the first step, and never on the account mismatch screen', async () => {
    await open(async () => onlyHereLines, fakeSync({ changes: { pending: 1, stuck: 0 } }))
    await pressAndWait('me.signOut.confirm')
    expect(screen.queryByTestId('me.signOut.phoneOnly')).toBeNull()
    await screen.unmount()
    const readOnlyHere = jest.fn(async () => onlyHereLines)
    await renderScreen('accountMismatch', fakeSync(), { readOnlyHere })
    expect(readOnlyHere).not.toHaveBeenCalled()
    expect(screen.queryByTestId('me.signOut.phoneOnly')).toBeNull()
  })
})
