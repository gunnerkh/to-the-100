import { act, fireEvent, render as renderView, screen, waitFor, within } from '@testing-library/react-native'
import { AccessibilityInfo, BackHandler, Linking, StyleSheet } from 'react-native'
import { appNames, createI18n, en, type SupportedLanguage } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { DeleteAccountScreen, DeleteHealthScreen, DeleteHealthScreenLoader, PrivacySection } from './components'
import { colors, radius, spacing, typography } from './consts'
import type { DeleteHealthServer } from './deleteHealthFlow'
import {
  phoneOnlyContext as phoneOnly,
  type DeleteAccountContext,
  type DeleteAccountOnServerResult,
  type KeepAccountOutcome,
  type SignedInAccount,
} from './deleteAccountFlow'
import { appScreenLinks } from './screenLinks'
import type * as WindowTestHarness from './windowTestHarness'
import { watchWindows } from './windowTestHarness'

jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createWatchedAppModal())

// The export line's link isn't tapped in these tests; exportLine.test.tsx covers it.
const openExportNotUsed = () => undefined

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
        exportMyData={jest.fn()}
        onOpenCountry={jest.fn()}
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

const noPhotoLeft = () => true

describe('Delete my health information', () => {
  const renderScreen = async ({
    isHealthOn = true,
    isSignedIn = false,
    outcomes = ['ok'] as ('ok' | 'fails')[],
    server = 'noAccount' as DeleteHealthServer,
    clearPhotoFiles = noPhotoLeft,
    isExportLeft = false,
    mayEraseWait = jest.fn(async () => false),
  } = {}) => {
    const deleteHealthData = jest.fn(async (): Promise<DeleteHealthServer> => {
      if (outcomes.shift() === 'fails') throw new Error('disk')
      return server
    })
    const onClose = jest.fn()
    await render(
      <DeleteHealthScreen
        onOpenExport={openExportNotUsed}
        confirmIdentity={identityConfirmed}
        deleteHealthData={deleteHealthData}
        clearPhotoFiles={clearPhotoFiles}
        clearExportFolder={async () => !isExportLeft}
        mayEraseWait={mayEraseWait}
        isHealthOn={isHealthOn}
        isSignedIn={isSignedIn}
        onClose={onClose}
      />,
    )
    return { deleteHealthData, onClose }
  }

  it('the dialog is closed, not removed, when deleting starts (AppModal)', async () => {
    const windows = watchWindows()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.state.done')).toBeOnTheScreen()
    windows.expectNoneRemovedOpen()
  })

  it('step 1 lists what is deleted and what stays, in order, ending with "This can\'t be undone."', async () => {
    await renderScreen()
    expect(screen.getByTestId('me.deleteHealth.title')).toHaveTextContent('Delete your health information?')
    const deleted = screen.getByTestId('me.deleteHealth.deletedList')
    expect(deleted).toHaveTextContent('Your answers from check-ins, weekly reviews and other questions', { exact: false })
    expect(deleted).toHaveTextContent('Your answer about using a wheelchair', { exact: false })
    expect(deleted).toHaveTextContent('Your main focus and what you want to stay healthy for', { exact: false })
    const kept = screen.getByTestId('me.deleteHealth.keptList')
    expect(kept).toHaveTextContent('Your birth year, sex, height and typical day', { exact: false })
    // MF-03 (Dr. Fatima): Me has no Profile row yet, so the line must not send people there.
    expect(kept).not.toHaveTextContent('You can change them in Me', { exact: false })
    expect(kept).not.toHaveTextContent('typical day.', { exact: false })
    expect(kept).toHaveTextContent('A record of what you agreed to and turned off.', { exact: false })
    // No buddies before Family is on (RF-299).
    expect(within(kept).getByText('Your settings and reminders')).toBeOnTheScreen()
    expect(kept).not.toHaveTextContent(/budd/i)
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

  // RF-35 (Halimat H-08): the live region is Android-only, so on iOS the done and failed titles are announced too.
  it('done: the title is announced', async () => {
    // React Native's Jest setup already mocks it, so earlier tests' calls are cleared first.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
    await renderScreen()
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await screen.findByTestId('me.deleteHealth.state.done')
    await waitFor(() => expect(announce).toHaveBeenCalledWith('Your health information is deleted'))
    expect(announce).toHaveBeenCalledTimes(1)
    announce.mockRestore()
  })

  it('failed: the title is announced, and again when "Try again" fails the same way', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
    await renderScreen({ outcomes: ['fails', 'fails', 'ok'] })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await screen.findByTestId('me.deleteHealth.state.failed')
    await waitFor(() => expect(announce).toHaveBeenCalledWith("Your health information wasn't deleted"))
    expect(announce).toHaveBeenCalledTimes(1)

    await fireEvent.press(screen.getByTestId('me.deleteHealth.failed.retry'))
    expect(await screen.findByTestId('me.deleteHealth.state.failed')).toBeTruthy()
    await waitFor(() => expect(announce).toHaveBeenCalledTimes(2))

    await fireEvent.press(screen.getByTestId('me.deleteHealth.failed.retry'))
    await screen.findByTestId('me.deleteHealth.state.done')
    await waitFor(() => expect(announce).toHaveBeenLastCalledWith('Your health information is deleted'))
    announce.mockRestore()
  })

  it('health off: done says the score stays off', async () => {
    await renderScreen({ isHealthOn: false })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.offLine')).toHaveTextContent('Your score stays off. You can turn it back on in Me.')
  })

  // RF-08 (compliance 3.3 item 8): signed in, the delete also erases the server copy, and the screen says so.
  it('phone only: step 1 and the dialog say "this phone" and nothing about a server or backups', async () => {
    await renderScreen({ isSignedIn: false })
    expect(screen.getByTestId('me.deleteHealth.intro')).toHaveTextContent(
      'This deletes your health information from this phone. Your account stays, so you can keep using the app.',
    )
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    expect(screen.getByTestId('me.deleteHealthConfirm.body')).toHaveTextContent("It's deleted from this phone straight away. This can't be undone.")
    expect(screen.queryByText(/server|backup/i)).toBeNull()
  })

  it('signed in: step 1 names the other phones and our servers, the dialog the 30-day backups', async () => {
    await renderScreen({ isSignedIn: true, server: 'erased' })
    expect(screen.getByTestId('me.deleteHealth.intro')).toHaveTextContent(
      'This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app.',
    )
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    expect(screen.getByTestId('me.deleteHealthConfirm.body')).toHaveTextContent(
      "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone.",
    )
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.title')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteHealth.done.serverPending')).toBeNull()
  })

  it('signed in and offline: done says the server and backup copies go once the app is next open online, doneBody under it', async () => {
    await renderScreen({ isSignedIn: true, server: 'pending' })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.serverPending')).toHaveTextContent(
      "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too.",
    )
    expect(screen.getByTestId('me.deleteHealth.done.title')).toHaveTextContent('Your health information is deleted')
    // doneBody stays, under the offline line.
    expect(screen.getByTestId('me.deleteHealth.state.done')).toHaveTextContent(
      /Your health information is deleted.*backup copies within 30 days after that\..*Your account and settings are still here\./,
    )
  })

  it('while deleting, Back is disabled and "Deleting…" shows only after a moment', async () => {
    let finish = () => undefined as void
    const deleteHealthData = jest.fn(
      () =>
        new Promise<DeleteHealthServer>((resolve) => {
          finish = () => resolve('noAccount')
        }),
    )
    await render(<DeleteHealthScreen onOpenExport={openExportNotUsed} confirmIdentity={identityConfirmed} deleteHealthData={deleteHealthData} clearPhotoFiles={noPhotoLeft} clearExportFolder={async () => true} mayEraseWait={async () => false} isHealthOn isSignedIn={false} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(screen.getByTestId('me.deleteHealth.state.working')).toBeTruthy()
    expect(screen.getByTestId('me.deleteHealth.back')).toBeDisabled()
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

  // RF-158 (Dr. Fatima, 23 Dec 2026): the title stays true, and the photo is not kept quiet.
  it.each(['noAccount', 'pending'] as const)('done, %s: a meal photo that could not be deleted is said right after the title', async (server) => {
    await renderScreen({ clearPhotoFiles: () => false, server })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.photoLeft')).toHaveTextContent(
      en.me.privacy.deleteHealth[server === 'pending' ? 'donePhotoLeftServerPending' : 'donePhotoLeft'],
    )
    expect(screen.getByTestId('me.deleteHealth.done.title')).toBeTruthy()
  })

  // RF-183 (Dr. Fatima and Halimat, 25 Dec 2026).
  it.each([
    [true, false, 'pending'],
    [false, true, 'pending'],
    [true, true, 'pending'],
    [false, false, 'pending'],
    [true, false, 'erased'],
    [false, true, 'erased'],
    [true, true, 'erased'],
    [false, false, 'erased'],
    // Another account's deletion waits on this phone, or the app can't tell.
    [true, true, 'erased', true],
    [true, true, 'noAccount', true],
  ] as [boolean, boolean, DeleteHealthServer, boolean?][])('done, export file left: %s, photo left: %s, server: %s, another deletion waits: %s', async (isExportLeft, isPhotoLeft, server, isOtherWaiting = false) => {
    const texts = en.me.privacy.deleteHealth
    const mayEraseWait = jest.fn(async () => isOtherWaiting)
    await renderScreen({ isExportLeft, clearPhotoFiles: () => !isPhotoLeft, server, mayEraseWait })
    const isShort = server === 'pending' || isOtherWaiting
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await screen.findByTestId('me.deleteHealth.state.done')
    const lines = screen.getAllByTestId(/^me\.deleteHealth\.done\.(title|exportLeft|photoLeft|serverPending|body)$/)
    lines.forEach((line, index) =>
      expect(line).toHaveTextContent(
        [
          texts.doneTitle,
          ...(isExportLeft ? [isShort ? texts.doneExportLeftServerPending : texts.doneExportLeft] : []),
          ...(isPhotoLeft ? [isShort ? texts.donePhotoLeftServerPending : texts.donePhotoLeft] : []),
          ...(server === 'pending' ? [isExportLeft || isPhotoLeft ? texts.doneServerPendingFileLeft : texts.doneServerPending] : []),
          texts.doneBody,
        ][index] ?? 'no more lines',
      ),
    )
    expect(lines).toHaveLength(2 + Number(isExportLeft) + Number(isPhotoLeft) + Number(server === 'pending'))
    // Deleting the app could stop the deletion that still has to be sent.
    if (isShort) expect(screen.queryByText('Deleting the app', { exact: false })).toBeNull()
    // Never next to a line that says a file is still on this phone.
    expect(screen.queryByText('is deleted from this phone.', { exact: false }) !== null).toBe(server === 'pending' && !isExportLeft && !isPhotoLeft)
  })

  it('done, every photo gone: no photo line; the photos go only after the delete worked', async () => {
    const clearPhotoFiles = jest.fn(noPhotoLeft)
    await renderScreen({ clearPhotoFiles, outcomes: ['fails', 'ok'] })
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await fireEvent.press(await screen.findByTestId('me.deleteHealth.failed.retry'))
    expect(await screen.findByTestId('me.deleteHealth.state.done')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteHealth.done.photoLeft')).toBeNull()
    expect(clearPhotoFiles).toHaveBeenCalledTimes(1)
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

// RF-162: when the other phones lose their copy, and what goes straight away. Dr. Fatima's English, Seima's AZ and JA.
describe('Delete my health information, signed in: the texts about other phones and our servers', () => {
  const texts = {
    en: {
      note: "On your other phones, your health information is deleted the next time you open the app there, signed in and with an internet connection. If you're giving a phone away, delete the app from it first.",
      dialog: "It's deleted from this phone and our servers straight away. Backup copies are removed within 30 days. This can't be undone.",
      done: "Your health information is deleted from this phone. It will be deleted from our servers the next time the app is open on this phone, signed in and with an internet connection, and from backup copies within 30 days after that. Health information you add on another phone before it's deleted from our servers will be deleted too.",
    },
    az: {
      note: 'Digər telefonlarınızda sağlamlıq məlumatlarınız tətbiqi həmin telefonda növbəti dəfə açanda silinəcək. Bunun üçün həmin telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Telefonlarınızdan birini başqasına verirsinizsə, əvvəlcə tətbiqi həmin telefondan silin.',
      dialog: 'Məlumatlar bu telefondan və serverlərimizdən dərhal silinəcək. Ehtiyat nüsxələr 30 gün ərzində silinəcək. Bunu geri qaytarmaq mümkün deyil.',
      done: 'Sağlamlıq məlumatlarınız bu telefondan silindi. Növbəti dəfə tətbiq bu telefonda açıq olanda məlumatlar serverlərimizdən silinəcək. Bunun üçün bu telefonda hesabınıza daxil olmuş olmalısınız və telefon internetə qoşulu olmalıdır. Serverlərimizdən silinəndən sonra 30 gün ərzində məlumatlar ehtiyat nüsxələrdən də silinəcək. Serverlərimizdən silinənə qədər başqa telefonda əlavə etdiyiniz sağlamlıq məlumatları da silinəcək.',
    },
    ja: {
      note: 'お使いのほかのスマートフォンでは、ログインした状態で、インターネットにつながっているときに、次にアプリを開くと、健康情報が削除されます。スマートフォンを人に譲る場合は、先に、譲るほうのスマートフォンからアプリを削除してください。',
      dialog: 'このスマートフォンと当社のサーバーから、すぐに削除されます。バックアップからも、30日以内に削除されます。この操作は取り消せません。',
      done: '健康情報をこのスマートフォンから削除しました。次に、このスマートフォンで、ログインした状態でアプリが開いていて、インターネットにつながっているときに、当社のサーバーから削除されます。その後30日以内に、バックアップからも削除されます。当社のサーバーから削除される前に、ほかのスマートフォンで追加した健康情報も削除されます。',
    },
  } as const satisfies Record<SupportedLanguage, unknown>
  const languages = ['en', 'az', 'ja'] as const

  const renderIn = (language: SupportedLanguage, { isSignedIn = true, isHealthOn = true } = {}) =>
    renderView(
      <SafeAreaProvider initialMetrics={safeAreaMetrics}>
        <I18nextProvider i18n={createI18n({ language })}>
          <DeleteHealthScreen
            onOpenExport={openExportNotUsed}
            confirmIdentity={identityConfirmed}
            deleteHealthData={jest.fn(async (): Promise<DeleteHealthServer> => 'pending')}
            clearPhotoFiles={noPhotoLeft} clearExportFolder={async () => true} mayEraseWait={async () => false}
            isHealthOn={isHealthOn}
            isSignedIn={isSignedIn}
            onClose={jest.fn()}
          />
        </I18nextProvider>
      </SafeAreaProvider>,
    )

  it.each(languages)('%s: the note, the dialog and the offline line, word for word', async (language) => {
    await renderIn(language)
    expect(screen.getByTestId('me.deleteHealth.otherPhones')).toHaveTextContent(texts[language].note)
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    expect(screen.getByTestId('me.deleteHealthConfirm.body')).toHaveTextContent(texts[language].dialog)
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteHealth.done.serverPending')).toHaveTextContent(texts[language].done)
  })

  it.each([true, false])('the note shows only when signed in (health on: %s)', async (isHealthOn) => {
    const { unmount } = await renderIn('en', { isHealthOn })
    expect(screen.getByTestId('me.deleteHealth.otherPhones')).toBeTruthy()
    await unmount()
    await renderIn('en', { isHealthOn, isSignedIn: false })
    expect(screen.getByTestId('me.deleteHealth.intro')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteHealth.otherPhones')).toBeNull()
    expect(screen.queryByText(texts.en.note)).toBeNull()
  })

  it('the note comes after the title and the intro, before "What\'s deleted"', async () => {
    await renderIn('en')
    const order = screen
      .getAllByText(/^(Delete your health information\?|This deletes your health information.*|On your other phones.*|What's deleted|What stays)$/)
      .map((line) => String(line.props.children))
    expect(order).toEqual([
      'Delete your health information?',
      expect.stringContaining('This deletes your health information'),
      texts.en.note,
      "What's deleted",
      'What stays',
    ])
  })

  it('the note is one plain element to a screen reader, not announced and not a button', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
    await renderIn('en')
    const note = screen.getByTestId('me.deleteHealth.otherPhones')
    expect(note.props.accessible).toBe(true)
    for (const added of ['accessibilityRole', 'role', 'accessibilityHint', 'accessibilityLabel', 'accessibilityLiveRegion', 'onClick']) {
      expect(note.props[added]).toBeUndefined()
    }
    expect(announce).not.toHaveBeenCalled()
    announce.mockRestore()
  })

  it('the note looks like a note: a quiet block, body text, no fixed height', async () => {
    await renderIn('en')
    const style = StyleSheet.flatten(screen.getByTestId('me.deleteHealth.otherPhones').props.style)
    expect(style).toEqual({
      marginVertical: 8,
      padding: spacing.card,
      borderRadius: radius.answer,
      backgroundColor: colors.light.surface,
    })
    const text = StyleSheet.flatten(screen.getByText(texts.en.note).props.style)
    expect(text).toMatchObject({ fontSize: typography.body, color: colors.light.text })
    expect(text.fontWeight).toBeUndefined()
  })

  // Jest has no layout, so this checks what lets the longest dialog scroll at 200%: text that may grow to 200%, no line
  // limit, and both buttons inside the part that scrolls. The look at 200% is checked by eye.
  it('az at 200%: step 2 scrolls to its buttons', async () => {
    await renderIn('az')
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    const scroll = within(screen.getByTestId('me.deleteHealthConfirm.scroll'))
    const body = scroll.getByTestId('me.deleteHealthConfirm.body')
    expect(body).toHaveTextContent(texts.az.dialog)
    expect(body.props.maxFontSizeMultiplier).toBeGreaterThanOrEqual(2)
    expect(body.props.numberOfLines).toBeUndefined()
    expect(scroll.getByTestId('me.deleteHealthConfirm.confirm')).toBeTruthy()
    expect(scroll.getByTestId('me.deleteHealthConfirm.keep')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('me.deleteHealthConfirm').props.style)).toMatchObject({ flexShrink: 1 })
  })
})

// RF-08 (Malik on #233): the route reads whether there is a server copy before it draws step 1.
describe('Delete my health information: before the server-copy read answers', () => {
  const phoneOnlyIntro = 'This deletes your health information from this phone. Your account stays, so you can keep using the app.'
  const signedInIntro =
    'This deletes your health information from this phone, your other phones and our servers. Your account stays, so you can keep using the app.'

  const renderLoader = async (hasServerCopy: () => Promise<boolean>) => {
    await render(
      <DeleteHealthScreenLoader
        hasServerCopy={hasServerCopy}
        onOpenExport={openExportNotUsed}
        confirmIdentity={identityConfirmed}
        deleteHealthData={jest.fn(async (): Promise<DeleteHealthServer> => 'noAccount')}
        clearPhotoFiles={noPhotoLeft} clearExportFolder={async () => true} mayEraseWait={async () => false}
        isHealthOn
        onClose={jest.fn()}
      />,
    )
  }

  it('draws nothing while the read is pending, then the phone-only words when there is no server copy', async () => {
    let answer: (value: boolean) => void = () => undefined
    await renderLoader(() => new Promise<boolean>((resolve) => (answer = resolve)))
    expect(screen.queryByTestId('me.deleteHealth.title')).toBeNull()
    expect(screen.queryByTestId('me.deleteHealth.intro')).toBeNull()
    await act(async () => answer(false))
    expect(screen.getByTestId('me.deleteHealth.intro')).toHaveTextContent(phoneOnlyIntro)
  })

  it('signed in: the signed-in words', async () => {
    await renderLoader(async () => true)
    expect(await screen.findByTestId('me.deleteHealth.intro')).toHaveTextContent(signedInIntro)
  })

  it('the read fails: the signed-in words, so the servers are never left out', async () => {
    await renderLoader(async () => {
      throw new Error('database locked')
    })
    expect(await screen.findByTestId('me.deleteHealth.intro')).toHaveTextContent(signedInIntro)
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
      <DeleteAccountScreen onOpenExport={openExportNotUsed} confirmIdentity={identityConfirmed}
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

  it('the dialog is closed, not removed, when deleting starts (AppModal)', async () => {
    const windows = watchWindows()
    await renderScreen()
    await confirm()
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeOnTheScreen()
    windows.expectNoneRemovedOpen()
  })

  const listText = (testID: string) => screen.getByTestId(testID).children.length

  it('step 1, phone only: title, intro, any-store notice with the link, both lists, undo line, in that order', async () => {
    await renderScreen()
    expect(screen.getByTestId('me.deleteAccount.title')).toHaveTextContent('Delete your account?')
    expect(screen.getByTestId('me.deleteAccount.intro')).toHaveTextContent(
      `This deletes everything ${appNames.en} has saved on this phone. Afterwards, the app starts again from the welcome screen.`,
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

  it('step 1, signed in: the signed-in intro and 3 deleted items, no buddies before Family is on (RF-299); the confirm dialog names servers and backups', async () => {
    await renderScreen({ context: { isSignedIn: true, storePlan: null } })
    expect(screen.getByTestId('me.deleteAccount.intro')).toHaveTextContent('from this phone and from our servers', { exact: false })
    expect(listText('me.deleteAccount.deletedList')).toBe(3)
    expect(screen.getByText('Your account and sign-in')).toBeTruthy()
    expect(screen.queryByText('Your buddy connections')).toBeNull()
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
    expect(screen.getByTestId('me.deleteAccount.done.body')).toHaveTextContent(`Everything ${appNames.en} saved on this phone has been deleted.`)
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

  it('a wipe that fails after the account is deleted: the screen stays busy with nothing to tap (RF-145)', async () => {
    const { wipePhone, onDeleted } = await renderScreen({ wipe: ['fails'] })
    await confirm()
    await waitFor(() => expect(wipePhone).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('me.deleteAccount.state.working')).toBeTruthy()
    // Only Back, disabled (other-screens, "Working").
    expect(screen.getAllByRole('button').map((button) => button.props.testID)).toEqual(['me.deleteAccount.back'])
    expect(screen.getByTestId('me.deleteAccount.back')).toBeDisabled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('a context that cannot be read falls back to the phone-only words and the any-store notice', async () => {
    await render(
      <DeleteAccountScreen onOpenExport={openExportNotUsed} confirmIdentity={identityConfirmed}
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
    await render(<DeleteHealthScreen onOpenExport={openExportNotUsed} confirmIdentity={identityConfirmed} deleteHealthData={jest.fn(async (): Promise<DeleteHealthServer> => 'noAccount')} clearPhotoFiles={noPhotoLeft} clearExportFolder={async () => true} mayEraseWait={async () => false} isHealthOn isSignedIn={false} onClose={jest.fn()} />)
    for (const id of ['back', 'title', 'intro', 'deletedList', 'keptList', 'restartLine', 'exportLine', 'undoLine', 'continue', 'cancel']) {
      expect(screen.getByTestId(`me.deleteHealth.${id}`)).toBeTruthy()
    }
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    for (const id of ['title', 'body', 'confirm', 'keep']) expect(screen.getByTestId(`me.deleteHealthConfirm.${id}`)).toBeTruthy()

    await render(
      <DeleteAccountScreen onOpenExport={openExportNotUsed} confirmIdentity={identityConfirmed} deleteAccountOnServer={jest.fn()} wipePhone={jest.fn()} loadContext={async () => phoneOnly} onDeleted={jest.fn()} onClose={jest.fn()} />,
    )
    await screen.findByTestId('me.deleteAccount.title')
    for (const id of ['back', 'title', 'storeNotice', 'storeLink', 'deletedList', 'keptList', 'healthAppLine', 'continue', 'cancel']) {
      expect(screen.getByTestId(`me.deleteAccount.${id}`)).toBeTruthy()
    }
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    for (const id of ['confirm', 'keep']) expect(screen.getByTestId(`me.deleteAccountConfirm.${id}`)).toBeTruthy()
  })
})

// Round 22 receipt states (Halimat #148, other-screens 3; architecture 5.4.2). Hosted builds only.
describe('Delete my account: the receipt states', () => {
  const signedInPending: DeleteAccountContext = { isSignedIn: true, storePlan: null, hasPendingDelete: true }

  type ReceiptOptions = {
    sendCode?: () => Promise<'sent'>
    server?: DeleteAccountOnServerResult[]
    context?: DeleteAccountContext
    keep?: KeepAccountOutcome | (() => Promise<KeepAccountOutcome>)
    confirmIdentity?: () => Promise<boolean>
    signedInAccount?: SignedInAccount
    deletionPageUrl?: string | null
    openedFromReminder?: boolean
    settled?: boolean
  }

  const renderReceiptScreen = async ({
    server = ['unknown'],
    context = signedInPending,
    keep = 'kept',
    signedInAccount = 'sameAccount',
    deletionPageUrl = null,
    openedFromReminder = false,
    settled = true,
    sendCode = jest.fn(async () => 'sent' as const),
    confirmIdentity = identityConfirmed,
  }: ReceiptOptions = {}) => {
    const props = {
      deleteAccountOnServer: jest.fn(async () => server.shift() ?? 'deleted'),
      wipePhone: jest.fn(async () => undefined),
      keepAccount: jest.fn(async () => (typeof keep === 'function' ? keep() : keep)),
      isDeletionSettled: jest.fn(async () => settled),
      onKept: jest.fn(),
      onUnknownShown: jest.fn(),
      onDeleted: jest.fn(),
      onClose: jest.fn(),
      signedInAccount: jest.fn(async () => signedInAccount),
    }
    await render(
      <DeleteAccountScreen
        onOpenExport={openExportNotUsed}
        confirmIdentity={confirmIdentity}
        deleteAccountOnServer={props.deleteAccountOnServer}
        wipePhone={props.wipePhone}
        keepAccount={props.keepAccount}
        isDeletionSettled={props.isDeletionSettled}
        loadContext={async () => context}
        onDeleted={props.onDeleted}
        onClose={props.onClose}
        onKept={props.onKept}
        onUnknownShown={props.onUnknownShown}
        openedFromReminder={openedFromReminder}
        signIn={{ emailSignIn: { sendCode, verifyCode: jest.fn(async () => 'signedIn' as const) }, signedInAccount: props.signedInAccount }}
        supportEmail="help@example.test"
        deletionPageUrl={deletionPageUrl}
      />,
    )
    return props
  }

  it('a pending delete opens at unknown with Try again and Keep my account (both outline, equal), Not now a text link', async () => {
    const { onUnknownShown } = await renderReceiptScreen({ openedFromReminder: true })
    expect(await screen.findByTestId('me.deleteAccount.state.unknown')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.unknown.retry')).toHaveTextContent('Try again')
    expect(await screen.findByTestId('me.deleteAccount.unknown.keepAccount')).toHaveTextContent('Keep my account')
    expect(screen.getByTestId('me.deleteAccount.unknown.notNow')).toHaveTextContent('Not now')
    expect(screen.getByTestId('me.deleteAccount.unknown.fromReminder')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteAccount.title')).toBeNull()
    // Each showing counts as the day's reminder (DR-F6).
    expect(onUnknownShown).toHaveBeenCalled()
  })

  it('a young receipt (the first hour): no Keep my account, only Try again and Not now (Hirao, #163)', async () => {
    const { isDeletionSettled } = await renderReceiptScreen({ settled: false })
    await screen.findByTestId('me.deleteAccount.state.unknown')
    await waitFor(() => expect(isDeletionSettled).toHaveBeenCalled())
    expect(screen.queryByTestId('me.deleteAccount.unknown.keepAccount')).toBeNull()
    expect(screen.getByTestId('me.deleteAccount.unknown.retry')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.unknown.notNow')).toBeTruthy()
  })

  it('a settled receipt (older than 1 hour): Keep my account shows', async () => {
    await renderReceiptScreen({ settled: true })
    expect(await screen.findByTestId('me.deleteAccount.unknown.keepAccount')).toBeTruthy()
  })

  it('no reminder marker when opened from Me', async () => {
    await renderReceiptScreen()
    await screen.findByTestId('me.deleteAccount.state.unknown')
    expect(screen.queryByTestId('me.deleteAccount.unknown.fromReminder')).toBeNull()
  })

  it('Keep my account: no dialog, straight back with the toast', async () => {
    const { onKept, deleteAccountOnServer } = await renderReceiptScreen()
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.keepAccount'))
    await waitFor(() => expect(onKept).toHaveBeenCalled())
    expect(screen.queryByTestId('me.deleteAccountConfirm')).toBeNull()
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
  })

  it('Keep my account when the account is already deleted: no toast, and nothing to tap until the root layout goes on (RF-145)', async () => {
    const { onKept, keepAccount } = await renderReceiptScreen({ keep: 'deleted' })
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.keepAccount'))
    await waitFor(() => expect(keepAccount).toHaveBeenCalled())
    expect(onKept).not.toHaveBeenCalled()
    expect(screen.queryByTestId('me.deleteAccount.unknown.offlineLine')).toBeNull()
    for (const id of ['retry', 'keepAccount', 'notNow']) expect(screen.getByTestId(`me.deleteAccount.unknown.${id}`)).toBeDisabled()
  })

  describe('while "Keep my account" waits (RF-148)', () => {
    const waitingButtons = ['me.deleteAccount.unknown.retry', 'me.deleteAccount.unknown.notNow', 'me.deleteAccount.back']

    const tapKeepAndHold = async () => {
      const addListener = jest.spyOn(BackHandler, 'addEventListener')
      let answer = (_outcome: KeepAccountOutcome) => undefined as void
      const props = await renderReceiptScreen({ keep: () => new Promise((resolve) => (answer = resolve)) })
      const keepButton = await screen.findByTestId('me.deleteAccount.unknown.keepAccount')
      expect(appScreenLinks.isBlocked()).toBe(false)
      await fireEvent.press(keepButton)
      const pressAndroidBack = () => act(async () => void addListener.mock.calls.at(-1)?.[1]({} as never))
      return { ...props, pressAndroidBack, answer: (outcome: KeepAccountOutcome) => act(async () => answer(outcome)) }
    }

    it.each(['kept', 'unknown', 'deleted'] as const)('links are blocked until it answers "%s" (RF-140)', async (outcome) => {
      const { answer } = await tapKeepAndHold()
      expect(appScreenLinks.isBlocked()).toBe(true)
      await answer(outcome)
      expect(appScreenLinks.isBlocked()).toBe(false)
    })

    it('Try again, Not now, Back and Android Back do nothing and say they are disabled; after "unknown" they work', async () => {
      const { answer, pressAndroidBack, deleteAccountOnServer, keepAccount, onClose } = await tapKeepAndHold()
      await pressAndroidBack()
      await fireEvent.press(screen.getByTestId('me.deleteAccount.back'))
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.notNow'))
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.keepAccount'))
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
      expect([deleteAccountOnServer.mock.calls.length, onClose.mock.calls.length]).toEqual([0, 0])
      for (const id of [...waitingButtons, 'me.deleteAccount.unknown.keepAccount']) expect(screen.getByTestId(id)).toBeDisabled()
      expect(keepAccount).toHaveBeenCalledTimes(1)

      await answer('unknown')
      for (const id of waitingButtons) expect(screen.getByTestId(id)).toBeEnabled()
      await pressAndroidBack()
      await fireEvent.press(screen.getByTestId('me.deleteAccount.back'))
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.notNow'))
      expect(onClose).toHaveBeenCalledTimes(3)
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
      expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
    })

    it('after "kept", while the screen closes, Try again still deletes nothing', async () => {
      const { answer, deleteAccountOnServer, onKept } = await tapKeepAndHold()
      await answer('kept')
      expect(onKept).toHaveBeenCalledTimes(1)
      await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
      expect(deleteAccountOnServer).not.toHaveBeenCalled()
    })
  })

  it('while a deletion is sent, "Keep my account" can not start, the device check before it included (RF-148)', async () => {
    let confirmed = (_isOwner: boolean) => undefined as void
    let answer = (_result: DeleteAccountOnServerResult) => undefined as void
    const props = await renderReceiptScreen({ confirmIdentity: () => new Promise((resolve) => (confirmed = resolve)) })
    props.deleteAccountOnServer.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const keepButton = await screen.findByTestId('me.deleteAccount.unknown.keepAccount')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
    await fireEvent.press(keepButton)
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.notNow'))
    expect(props.keepAccount).not.toHaveBeenCalled()
    expect(props.onClose).not.toHaveBeenCalled()

    await act(async () => confirmed(true))
    expect(props.deleteAccountOnServer).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('me.deleteAccount.unknown.keepAccount')).toBeNull()
    expect(screen.getByTestId('me.deleteAccount.back')).toBeDisabled()
    await act(async () => answer('unknown'))
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.keepAccount'))
    expect(props.keepAccount).toHaveBeenCalledTimes(1)
  })

  it('the device unlock cancelled after "Try again": the same step with "Keep my account", and nothing is sent (RF-150)', async () => {
    const confirmIdentity = jest.fn(async () => false)
    const { deleteAccountOnServer, keepAccount } = await renderReceiptScreen({ confirmIdentity })
    await screen.findByTestId('me.deleteAccount.unknown.keepAccount')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.retry'))
    await waitFor(() => expect(confirmIdentity).toHaveBeenCalledTimes(1))
    await act(async () => undefined)
    expect(screen.getByTestId('me.deleteAccount.state.unknown')).toBeTruthy()
    expect(screen.queryByTestId('me.deleteAccount.title')).toBeNull()
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.unknown.keepAccount'))
    expect(keepAccount).toHaveBeenCalledTimes(1)
  })

  describe('two quick taps, before the buttons are drawn as disabled (RF-148)', () => {
    const keepId = 'me.deleteAccount.unknown.keepAccount'
    const retryId = 'me.deleteAccount.unknown.retry'

    it.each([
      ['Keep my account, then Try again', keepId, retryId, false, [1, 0]],
      ['Keep my account, then Try again, app lock on', keepId, retryId, true, [1, 0]],
      ['Try again, then Keep my account', retryId, keepId, false, [0, 1]],
      ['Try again, then Keep my account, app lock on', retryId, keepId, true, [0, 1]],
    ] as const)('%s: only the first is sent', async (_name, first, second, isLockOn, sent) => {
      let confirmed = (_isOwner: boolean) => undefined as void
      const { keepAccount, deleteAccountOnServer } = await renderReceiptScreen({
        keep: () => new Promise(() => undefined),
        ...(isLockOn ? { confirmIdentity: () => new Promise<boolean>((resolve) => (confirmed = resolve)) } : {}),
      })
      deleteAccountOnServer.mockImplementation(() => new Promise(() => undefined))
      await screen.findByTestId(keepId)
      const buttons = [first, second].map((id) => screen.getByTestId(id))
      await act(async () => buttons.forEach((button) => void fireEvent.press(button)))
      await act(async () => confirmed(true))
      expect([keepAccount.mock.calls.length, deleteAccountOnServer.mock.calls.length]).toEqual(sent)
    })
  })

  it('Keep my account with no answer: stays at unknown with the offline line', async () => {
    const { onKept } = await renderReceiptScreen({ keep: 'unknown' })
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.keepAccount'))
    expect(await screen.findByTestId('me.deleteAccount.unknown.offlineLine')).toHaveTextContent('No internet connection')
    expect(screen.getByTestId('me.deleteAccount.state.unknown')).toBeTruthy()
    expect(onKept).not.toHaveBeenCalled()
  })

  it('sign-in needed: plain words, Sign in and Not now, no Try again; the same account finishes the delete', async () => {
    const { wipePhone } = await renderReceiptScreen({ server: ['signInNeeded', 'deleted'] })
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.retry'))
    expect(await screen.findByTestId('me.deleteAccount.state.signInNeeded')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.signInNeeded.title')).toHaveTextContent("Your account wasn't deleted")
    expect(screen.getByTestId('me.deleteAccount.signInNeeded.body')).toHaveTextContent('Sign in again to finish deleting your account.')
    expect(screen.queryByTestId('me.deleteAccount.signInNeeded.retry')).toBeNull()
    expect(screen.getByTestId('me.deleteAccount.signInNeeded.notNow')).toBeTruthy()
    for (const word of ['session', 'token', 'expired']) expect(screen.queryByText(new RegExp(word, 'i'))).toBeNull()

    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.signIn'))
    expect(screen.getByTestId('me.deleteAccount.signInNeeded.email')).toBeTruthy()
    await fireEvent.changeText(screen.getByTestId('me.deleteAccount.signInNeeded.email.address'), 'a@example.test')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.email.sendCode'))
    await fireEvent.changeText(await screen.findByTestId('me.deleteAccount.signInNeeded.email.code'), '123456')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.email.verify'))
    expect(await screen.findByTestId('me.deleteAccount.state.done')).toBeTruthy()
    expect(wipePhone).toHaveBeenCalledTimes(1)
  })

  it('sign-in needed: while the code is sent, Back, Cancel and Android Back do nothing (RF-126)', async () => {
    const addListener = jest.spyOn(BackHandler, 'addEventListener')
    await renderReceiptScreen({ server: ['signInNeeded'], sendCode: () => new Promise(() => undefined) })
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.retry'))
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.signInNeeded.signIn'))
    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.email.sendCode'))
    await fireEvent.press(screen.getByTestId('me.deleteAccount.back'))
    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.cancel'))
    await act(async () => void addListener.mock.calls.at(-1)?.[1]({} as never))
    expect(screen.getByTestId('me.deleteAccount.signInNeeded.email')).toBeOnTheScreen()
  })

  it('sign-in needed, cancel the sign-in: back to the same state, nothing changed', async () => {
    const { deleteAccountOnServer } = await renderReceiptScreen({ server: ['signInNeeded'] })
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.unknown.retry'))
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.signInNeeded.signIn'))
    await fireEvent.press(screen.getByTestId('me.deleteAccount.signInNeeded.cancel'))
    expect(screen.getByTestId('me.deleteAccount.state.signInNeeded')).toBeTruthy()
    expect(deleteAccountOnServer).toHaveBeenCalledTimes(1)
  })

  it('the cap: the support address (selectable), Email us opens mail with only address and subject, no Try again', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await renderReceiptScreen({ context: { isSignedIn: true, storePlan: null, hasPendingDelete: false }, server: ['cap'] })
    await screen.findByTestId('me.deleteAccount.title')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteAccountConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteAccount.state.cap')).toBeTruthy()
    expect(screen.getByTestId('me.deleteAccount.cap.title')).toHaveTextContent("Your account wasn't deleted")
    const body = screen.getByTestId('me.deleteAccount.cap.body')
    expect(body).toHaveTextContent(
      "This can't be finished from the app, and nothing was changed. Email us at help@example.test and we'll delete your account for you.",
    )
    expect(body.props.selectable).toBe(true)
    expect(screen.queryByTestId('me.deleteAccount.cap.retry')).toBeNull()
    expect(screen.queryByTestId('me.deleteAccount.cap.openWebDelete')).toBeNull()
    await fireEvent.press(screen.getByTestId('me.deleteAccount.cap.emailUs'))
    expect(openURL).toHaveBeenCalledWith(`mailto:help@example.test?subject=Delete%20my%20${appNames.en}%20account`)
    openURL.mockRestore()
  })

  it('the cap with a deletion page in config: Open the deletion page first, the web body', async () => {
    await renderReceiptScreen({ context: { isSignedIn: true, storePlan: null }, server: ['cap'], deletionPageUrl: 'https://example.test/delete' })
    await screen.findByTestId('me.deleteAccount.title')
    await fireEvent.press(screen.getByTestId('me.deleteAccount.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteAccountConfirm.confirm'))
    expect(await screen.findByTestId('me.deleteAccount.cap.openWebDelete')).toHaveTextContent('Open the deletion page')
    expect(screen.getByTestId('me.deleteAccount.cap.body')).toHaveTextContent('You can delete your account on our website', { exact: false })
  })
})
