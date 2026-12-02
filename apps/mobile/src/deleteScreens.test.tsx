import { fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { DeleteAccountScreen, DeleteHealthScreen, PrivacySection } from './components'
import { colors } from './consts'
import { phoneOnlyContext as phoneOnly, type DeleteAccountContext, type DeleteAccountOnServerResult } from './deleteAccountFlow'
import type { ExportMyData } from './exportFlow'

// The export line's link isn't tapped in these tests; exportLine.test.tsx covers it.
const exportNotUsed: ExportMyData = async () => 'shared'

// F15: Me → Privacy and data's two delete rows and their screens (other-screens "Delete my health information";
// other-screens 3 "Delete my account"; Hirao's F15 plan 5 and 6). Cancelling at any step deletes nothing.

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const render = (element: ReactElement) => renderView(element, { wrapper: Providers })

// App lock off: the identity check answers yes without a prompt. appLockGate.test.tsx covers app lock on.
const identityConfirmed = async () => true

describe('Me → Privacy and data: the delete rows', () => {
  it('shows "Delete my health information" then "Delete my account", last, and opens each flow', async () => {
    const onDeleteHealth = jest.fn()
    const onDeleteAccount = jest.fn()
    await render(
      <PrivacySection
        gate={createMemoryAiConsentGate('granted')}
        onTurnOnAiReading={jest.fn()}
        onTurnOnHealthData={jest.fn()}
        reloadKey={0}
        onDeleteHealth={onDeleteHealth}
        onDeleteAccount={onDeleteAccount}
      />,
    )
    await screen.findByTestId('me.privacy.aiReading')
    const health = screen.getByTestId('me.privacy.deleteHealth')
    expect(health).toHaveTextContent('Delete my health information', { exact: false })
    expect(health).toHaveTextContent('Your account and settings stay.', { exact: false })
    expect(screen.getByTestId('me.privacy.deleteAccount')).toHaveTextContent('Delete my account', { exact: false })
    await fireEvent.press(health)
    expect(onDeleteHealth).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('me.privacy.deleteAccount'))
    expect(onDeleteAccount).toHaveBeenCalledTimes(1)
  })
})

describe('Delete my health information', () => {
  const renderScreen = async ({ isHealthOn = true, outcomes = ['ok'] as ('ok' | 'fails')[] } = {}) => {
    const deleteHealthData = jest.fn(async () => {
      if (outcomes.shift() === 'fails') throw new Error('disk')
    })
    const onClose = jest.fn()
    await render(<DeleteHealthScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed} deleteHealthData={deleteHealthData} isHealthOn={isHealthOn} onClose={onClose} />)
    return { deleteHealthData, onClose }
  }

  it('step 1 lists what is deleted and what stays, in order, ending with "This can\'t be undone."', async () => {
    await renderScreen()
    expect(screen.getByTestId('me.deleteHealth.title')).toHaveTextContent('Delete your health information?')
    const deleted = screen.getByTestId('me.deleteHealth.deletedList')
    expect(deleted).toHaveTextContent('Your answers from check-ins, weekly reviews and other questions', { exact: false })
    expect(deleted).toHaveTextContent('Your answer about using a wheelchair', { exact: false })
    expect(deleted).toHaveTextContent('Your main focus and what you want to stay healthy for', { exact: false })
    const kept = screen.getByTestId('me.deleteHealth.keptList')
    expect(kept).toHaveTextContent('Your birth year, sex, height and typical day. You can change them in Me.', { exact: false })
    expect(kept).toHaveTextContent('A record of what you agreed to and turned off.', { exact: false })
    expect(screen.getByTestId('me.deleteHealth.undoLine')).toHaveTextContent("This can't be undone.")
    // The health app's name, never the raw placeholder.
    expect(screen.queryByText(/\{healthApp\}/)).toBeNull()
  })

  it('health on: says the score starts again and only data from now on comes back (decision 53)', async () => {
    await renderScreen({ isHealthOn: true })
    expect(screen.getByTestId('me.deleteHealth.restartLine')).toHaveTextContent('from now on', { exact: false })
  })

  it('health off: no restart line', async () => {
    await renderScreen({ isHealthOn: false })
    expect(screen.queryByTestId('me.deleteHealth.restartLine')).toBeNull()
  })

  it('"Cancel" on step 1 goes back and deletes nothing', async () => {
    const { deleteHealthData, onClose } = await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.cancel'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(deleteHealthData).not.toHaveBeenCalled()
  })

  it('Back on step 1 goes back and deletes nothing', async () => {
    const { deleteHealthData, onClose } = await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.back'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(deleteHealthData).not.toHaveBeenCalled()
  })

  it('"Continue" opens step 2; "Keep it" returns to step 1 and deletes nothing', async () => {
    const { deleteHealthData, onClose } = await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    expect(screen.getByTestId('me.deleteHealthConfirm.title')).toHaveTextContent('Delete your health information now?')
    expect(screen.getByTestId('me.deleteHealthConfirm.confirm')).toHaveTextContent('Delete')
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.keep'))
    expect(screen.queryByTestId('me.deleteHealthConfirm')).toBeNull()
    expect(screen.getByTestId('me.deleteHealth.title')).toBeTruthy()
    expect(deleteHealthData).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('"Delete" deletes once and shows done; "Done" goes back', async () => {
    const { deleteHealthData, onClose } = await renderScreen({ isHealthOn: true })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.title')).toHaveTextContent('Your health information is deleted')
    expect(deleteHealthData).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('me.deleteHealth.done.offLine')).toBeNull()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.done.close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('health off: done says the score stays off', async () => {
    await renderScreen({ isHealthOn: false })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.offLine')).toHaveTextContent('Your score stays off. You can turn it back on in Me.')
  })

  it('while deleting, Back is gone and "Deleting…" shows only after a moment', async () => {
    let finish = () => undefined as void
    const deleteHealthData = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    await render(<DeleteHealthScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed} deleteHealthData={deleteHealthData} isHealthOn onClose={jest.fn()} />)
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(screen.getByTestId('me.deleteHealth.state.working')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteHealth.back')).toBeNull()
    expect(screen.queryByText('Deleting your health information…')).toBeNull()
    expect(await screen.findByText('Deleting your health information…')).toBeTruthy()
    finish()
    expect(await screen.findByTestId('me.deleteHealth.state.done')).toBeTruthy()
  })

  it('a failure says nothing was changed; "Try again" deletes straight away, without step 2', async () => {
    const { deleteHealthData } = await renderScreen({ outcomes: ['fails', 'ok'] })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.failed.title')).toHaveTextContent("Your health information wasn't deleted")
    expect(screen.getByTestId('me.deleteHealth.failed.body')).toHaveTextContent('nothing was changed', { exact: false })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.failed.retry'))
    expect(await screen.findByTestId('me.deleteHealth.state.done')).toBeTruthy()
    expect(deleteHealthData).toHaveBeenCalledTimes(2)
  })

  it('"Not now" after a failure goes back without trying again', async () => {
    const { deleteHealthData, onClose } = await renderScreen({ outcomes: ['fails'] })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await fireEvent.press(await screen.findByTestId('me.deleteHealth.failed.notNow'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(deleteHealthData).toHaveBeenCalledTimes(1)
  })
})

describe('Delete my account', () => {
  type RenderOptions = {
    server?: (DeleteAccountOnServerResult | 'throws')[]
    wipe?: ('ok' | 'fails')[]
    context?: DeleteAccountContext
  }

  const renderScreen = async ({ server = ['deleted'], wipe = ['ok'], context = phoneOnly }: RenderOptions = {}) => {
    const deleteAccountOnServer = jest.fn(async () => {
      const outcome = server.shift() ?? 'deleted'
      if (outcome === 'throws') throw new Error('500')
      return outcome
    })
    const wipePhone = jest.fn(async () => {
      if (wipe.shift() === 'fails') throw new Error('disk')
    })
    const onDeleted = jest.fn()
    const onClose = jest.fn()
    await render(
      <DeleteAccountScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed}
        deleteAccountOnServer={deleteAccountOnServer}
        wipePhone={wipePhone}
        loadContext={async () => context}
        onDeleted={onDeleted}
        onClose={onClose}
      />,
    )
    await screen.findByTestId('me.deleteAccount.title')
    return { deleteAccountOnServer, wipePhone, onDeleted, onClose }
  }

  const confirm = async () => {
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteAccountConfirm.confirm'))
  }

  const listText = (testID: string) => screen.getByTestId(testID).children.length

  it('step 1, phone only: title, intro, any-store notice with the link, both lists, undo line, in that order', async () => {
    await renderScreen()
    expect(screen.getByTestId('me.deleteAccount.title')).toHaveTextContent('Delete your account?')
    expect(screen.getByTestId('me.deleteAccount.intro')).toHaveTextContent(
      'This deletes everything To-the-100 has saved on this phone. Afterwards, the app starts again from the welcome screen.',
    )
    expect(screen.getByTestId('me.deleteAccount.storeNotice')).toHaveTextContent(
      "If you have a paid plan, deleting your account doesn't cancel it. To stop paying, cancel it in the store where you bought it, before you delete.",
    )
    // The link names this phone's store (Jest runs as iOS); never a raw "{store}".
    expect(screen.getByTestId('me.deleteAccount.storeLink')).toHaveTextContent('Open subscriptions in App Store')
    const deleted = screen.getByTestId('me.deleteAccount.deletedList')
    expect(deleted).toHaveTextContent('Your health information, score history, check-ins and logs', { exact: false })
    expect(deleted).toHaveTextContent('Your profile and settings, including reminders and app lock', { exact: false })
    expect(listText('me.deleteAccount.deletedList')).toBe(2)
    expect(screen.queryByText('Your account and sign-in')).toBeNull()
    expect(screen.queryByText('Your buddy connections')).toBeNull()
    expect(screen.queryByText('Your family plan membership')).toBeNull()
    expect(screen.getByTestId('me.deleteAccount.healthAppLine')).toHaveTextContent('Everything in Apple Health. We only delete our copy.', { exact: false })
    expect(screen.getByTestId('me.deleteAccount.keptList')).toHaveTextContent('Your paid plan, if you have one, until you cancel it in the store', { exact: false })
    expect(screen.getByTestId('me.deleteAccount.undoLine')).toHaveTextContent("This can't be undone.")
    // The export line is a link to Export my data (W8); the family lines wait for Family.
    expect(screen.getByTestId('me.deleteAccount.exportLine')).toHaveTextContent('To keep a copy, export your data first.')
    expect(screen.queryByTestId('me.deleteAccount.familyLine')).toBeNull()
    // Screen reader order is tree order (other-screens 3): the notice comes before the lists.
    const tree = JSON.stringify(screen.toJSON())
    const positions = ['title', 'intro', 'storeNotice', 'storeLink', 'deletedList', 'keptList', 'undoLine'].map((id) => tree.indexOf(`"me.deleteAccount.${id}"`))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('step 1, signed in: the signed-in intro and up to 4 deleted items; the confirm dialog names servers and backups', async () => {
    await renderScreen({ context: { isSignedIn: true, storePlan: null } })
    expect(screen.getByTestId('me.deleteAccount.intro')).toHaveTextContent('from this phone and from our servers', { exact: false })
    expect(listText('me.deleteAccount.deletedList')).toBe(4)
    expect(screen.getByText('Your account and sign-in')).toBeTruthy()
    expect(screen.getByText('Your buddy connections')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    expect(screen.getByTestId('me.deleteAccountConfirm.body')).toHaveTextContent('from backup copies within 30 days', { exact: false })
  })

  it('a plan from this phone\'s store: the notice names it and the link shows', async () => {
    await renderScreen({ context: { isSignedIn: false, storePlan: { store: 'apple' } } })
    expect(screen.getByTestId('me.deleteAccount.storeNotice')).toHaveTextContent(
      "Deleting your account doesn't cancel your paid plan. To stop paying, cancel it in App Store first.",
    )
    expect(screen.getByTestId('me.deleteAccount.storeLink')).toBeTruthy()
  })

  it('a plan from the other platform\'s store: the notice names that store and the link is hidden', async () => {
    await renderScreen({ context: { isSignedIn: false, storePlan: { store: 'google' } } })
    expect(screen.getByTestId('me.deleteAccount.storeNotice')).toHaveTextContent('cancel it in Google Play first', { exact: false })
    expect(screen.queryByTestId('me.deleteAccount.storeLink')).toBeNull()
  })

  it('a plan whose store isn\'t known: the any-store notice and the link', async () => {
    await renderScreen({ context: { isSignedIn: false, storePlan: { store: null } } })
    expect(screen.getByTestId('me.deleteAccount.storeNotice')).toHaveTextContent('in the store where you bought it', { exact: false })
    expect(screen.getByTestId('me.deleteAccount.storeLink')).toBeTruthy()
  })

  it('Continue is the normal primary button, never the destructive style (W4)', async () => {
    await renderScreen()
    // The app's normal accent fill, the same as every other primary button; the app has no red button at all.
    expect(screen.getByTestId('me.deleteAccount.continue')).toHaveStyle({ backgroundColor: colors.light.accent })
  })

  it('"Cancel" on step 1 goes back and deletes nothing', async () => {
    const { deleteAccountOnServer, wipePhone, onClose } = await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.cancel'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('"Keep account" on step 2 returns to step 1 and deletes nothing', async () => {
    const { deleteAccountOnServer, wipePhone, onClose } = await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    expect(screen.getByTestId('me.deleteAccountConfirm.title')).toHaveTextContent('Delete your account now?')
    expect(screen.getByTestId('me.deleteAccountConfirm.body')).toHaveTextContent("Everything is deleted from this phone straight away. This can't be undone.")
    // Dr. Fatima: the buttons name what they act on.
    expect(screen.getByTestId('me.deleteAccountConfirm.confirm')).toHaveTextContent('Delete account')
    expect(screen.getByTestId('me.deleteAccountConfirm.keep')).toHaveTextContent('Keep account')
    await fireEvent.press(screen.getByTestId('me.deleteAccountConfirm.keep'))
    expect(screen.queryByTestId('me.deleteAccountConfirm')).toBeNull()
    expect(screen.getByTestId('me.deleteAccount.title')).toBeTruthy()
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    expect(wipePhone).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('"Delete", phone only: server, then the phone wipe, then the done state; Done starts the app again', async () => {
    const { deleteAccountOnServer, wipePhone, onDeleted } = await renderScreen({ server: ['noAccount'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.done.title')).toHaveTextContent('Your account is deleted')
    expect(screen.getByTestId('me.deleteAccount.done.body')).toHaveTextContent('Everything To-the-100 saved on this phone has been deleted.')
    expect(screen.queryByTestId('me.deleteAccount.done.planLine')).toBeNull()
    expect(screen.queryByTestId('me.deleteAccount.done.storeLink')).toBeNull()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
    expect(wipePhone).toHaveBeenCalledTimes(1)
    expect(onDeleted).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.done.close'))
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('done, signed in with a plan in this phone\'s store: the signed-in body, the plan line and the link; Back is Done', async () => {
    const { onDeleted } = await renderScreen({ context: { isSignedIn: true, storePlan: { store: 'apple' } } })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.done.body')).toHaveTextContent('Backup copies are deleted within 30 days.', { exact: false })
    expect(screen.getByTestId('me.deleteAccount.done.planLine')).toHaveTextContent('Your paid plan in App Store is still active. To stop paying, cancel it there.')
    expect(screen.getByTestId('me.deleteAccount.done.storeLink')).toHaveTextContent('Open subscriptions in App Store')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.back'))
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('done with a plan from the other platform: the plan line names it, no link', async () => {
    await renderScreen({ context: { isSignedIn: false, storePlan: { store: 'google' } } })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.done.planLine')).toHaveTextContent('Your paid plan in Google Play is still active.', { exact: false })
    expect(screen.queryByTestId('me.deleteAccount.done.storeLink')).toBeNull()
  })

  it('done: the title gets focus and is announced', async () => {
    // React Native's Jest setup already mocks it, so earlier tests' calls are cleared first.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
    await renderScreen()
    await confirm()
    await screen.findByTestId('me.deleteAccount.state.done')
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Your account is deleted'))
    announce.mockRestore()
  })

  it('offline: says so, changes nothing; "Not now" goes back', async () => {
    const { wipePhone, onDeleted, onClose } = await renderScreen({ server: ['offline'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.offline.body')).toHaveTextContent('To delete your account, connect to the internet and try again.', {
      exact: false,
    })
    expect(wipePhone).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.offline.notNow'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('no answer (unknown): its title and body, never "nothing was changed"; "Try again" asks again, wipes, done (A14)', async () => {
    const { deleteAccountOnServer, wipePhone } = await renderScreen({ server: ['unknown', 'deleted'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.state.unknown')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.unknown.title')).toHaveTextContent("We couldn't check if your account was deleted")
    expect(screen.getByTestId('me.deleteAccount.unknown.body')).toHaveTextContent(
      "We didn't hear back from our servers, so your account may already be deleted. Check your internet connection, then tap Try again to finish.",
    )
    expect(screen.queryByText('nothing was changed', { exact: false })).toBeNull()
    expect(wipePhone).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteAccountConfirm')).toBeNull()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(2)
    expect(wipePhone).toHaveBeenCalledTimes(1)
  })

  it('unknown again after Try again (offline or a failure): unknown, announced again, never the offline or failed body', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
    const { onClose, wipePhone } = await renderScreen({ server: ['unknown', 'offline', 'throws'] })
    await confirm()
    await screen.findByTestId('me.deleteAccount.state.unknown')
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(1))
    for (const expectedCalls of [2, 3]) {
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
      expect(await screen.findByTestId('me.deleteAccount.state.unknown')).toBeTruthy()
      await waitFor(() => expect(announce).toHaveBeenCalledTimes(expectedCalls))
      expect(screen.queryByTestId('me.deleteAccount.state.offline')).toBeNull()
      expect(screen.queryByTestId('me.deleteAccount.state.failed')).toBeNull()
      expect(screen.queryByText('nothing was changed', { exact: false })).toBeNull()
    }
    expect(announce).toHaveBeenCalledWith("We couldn't check if your account was deleted")
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.notNow'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(wipePhone).not.toHaveBeenCalled()
    announce.mockRestore()
  })

  it('the Apple sheet closed (cancelled): back to step 1, no message', async () => {
    const { wipePhone } = await renderScreen({ server: ['cancelled'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.title')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteAccountConfirm')).toBeNull()
    expect(wipePhone).not.toHaveBeenCalled()
  })

  it('a server failure keeps the phone data; "Try again" works', async () => {
    const { wipePhone } = await renderScreen({ server: ['throws', 'deleted'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.failed.title')).toHaveTextContent("Your account wasn't deleted")
    expect(wipePhone).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.failed.retry'))
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
  })

  it('a stopped wipe after the account is deleted offers only "Try again", no way back; then done', async () => {
    await renderScreen({ wipe: ['fails', 'ok'] })
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.wipeFailed.title')).toHaveTextContent('Your account is deleted')
    expect(screen.getByTestId('me.deleteAccount.wipeFailed.body')).toHaveTextContent('it finishes the next time you open it', { exact: false })
    expect(screen.queryByTestId('me.deleteAccount.back')).toBeNull()
    expect(screen.queryByTestId('me.deleteAccount.wipeFailed.notNow')).toBeNull()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.wipeFailed.retry'))
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
  })

  it('a context that cannot be read falls back to the phone-only words and the any-store notice', async () => {
    await render(
      <DeleteAccountScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed}
        deleteAccountOnServer={jest.fn()}
        wipePhone={jest.fn()}
        loadContext={async () => Promise.reject(new Error('locked'))}
        onDeleted={jest.fn()}
        onClose={jest.fn()}
      />,
    )
    expect(await screen.findByTestId('me.deleteAccount.intro')).toHaveTextContent('saved on this phone', { exact: false })
    expect(screen.getByTestId('me.deleteAccount.storeNotice')).toHaveTextContent('in the store where you bought it', { exact: false })
  })
})

// The IDs Malik's F15 flows select (PR #111, apps/e2e/src/privacyTestIds.ts), the export line included (W8).
describe('F15 test IDs used by the Maestro flows', () => {
  it('step 1 and step 2 of both flows carry them', async () => {
    await render(<DeleteHealthScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed} deleteHealthData={jest.fn(async () => undefined)} isHealthOn onClose={jest.fn()} />)
    for (const id of ['back', 'title', 'intro', 'deletedList', 'keptList', 'restartLine', 'exportLine', 'undoLine', 'continue', 'cancel']) {
      expect(screen.getByTestId(`me.deleteHealth.${id}`)).toBeTruthy()
    }
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    for (const id of ['title', 'body', 'confirm', 'keep']) expect(screen.getByTestId(`me.deleteHealthConfirm.${id}`)).toBeTruthy()

    await render(
      <DeleteAccountScreen exportMyData={exportNotUsed} confirmIdentity={identityConfirmed} deleteAccountOnServer={jest.fn()} wipePhone={jest.fn()} loadContext={async () => phoneOnly} onDeleted={jest.fn()} onClose={jest.fn()} />,
    )
    await screen.findByTestId('me.deleteAccount.title')
    for (const id of ['back', 'title', 'storeNotice', 'storeLink', 'deletedList', 'keptList', 'healthAppLine', 'continue', 'cancel']) {
      expect(screen.getByTestId(`me.deleteAccount.${id}`)).toBeTruthy()
    }
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    for (const id of ['confirm', 'keep']) expect(screen.getByTestId(`me.deleteAccountConfirm.${id}`)).toBeTruthy()
  })
})
