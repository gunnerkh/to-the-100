import { appNames, createI18n } from '@tothe100/core-i18n'
import { act, fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import { useState, type ReactElement, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Pressable, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { createFakeAppLock, type FakeAppLock } from './appLockTestHarness'
import { AppLockProvider, DeleteAccountScreen, DeleteHealthScreen, PrivacySection, type NeedHelpServices } from './components'
import type { DeleteHealthData, DeleteHealthServer } from './deleteHealthFlow'
import { phoneOnlyContext } from './deleteAccountFlow'
import { useAppLock } from './hooks'
import { appLockSettingKey } from './sync'

// The export line's link isn't tapped in these tests; exportLine.test.tsx covers it.
const openExportNotUsed = () => undefined

// F15 app lock on screen (other-screens "App lock"; story PD5): the overlay, the toggle in Me and the delete gate.

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const needHelpServices: NeedHelpServices = {
  region: 'GB',
  platform: 'ios',
  now: () => new Date(2026, 11, 2, 12, 0),
  openUrl: jest.fn(async () => undefined),
  canMakeCalls: jest.fn(async () => true),
  savedCountryNow: () => undefined,
  readSavedCountry: jest.fn(async () => null),
  saveCountry: jest.fn(async () => undefined),
  share: jest.fn(async () => undefined),
  copyText: jest.fn(async () => undefined),
}

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

// A screen with unsaved state, like a half-filled check-in.
const HalfDoneCheckIn = () => {
  const [taps, setTaps] = useState(0)
  return (
    <Pressable onPress={() => setTaps((value) => value + 1)} testID="checkIn.answer">
      <Text testID="checkIn.taps">{`taps ${taps}`}</Text>
    </Pressable>
  )
}

const renderWithLock = async (fake: FakeAppLock, child: ReactElement = <HalfDoneCheckIn />, generation = 0) => {
  const view = (gen: number) => (
    <AppLockProvider services={fake.services} needHelpServices={needHelpServices} generation={gen}>
      {child}
    </AppLockProvider>
  )
  const result = await renderView(view(generation), { wrapper: Providers })
  return { rerenderWithGeneration: (gen: number) => result.rerender(view(gen)) }
}

describe('the lock screen', () => {
  it('off: the app shows straight away, no lock, no prompt', async () => {
    const fake = createFakeAppLock()
    await renderWithLock(fake)
    await waitFor(() => expect(screen.queryByTestId('lock.loading')).toBeNull())
    expect(screen.getByTestId('checkIn.taps')).toBeTruthy()
    expect(screen.queryByTestId('lock.screen')).toBeNull()
    expect(fake.prompts).toEqual([])
  })

  it('cold start with app lock on: locked, the prompt opens once by itself; cancel shows "Still locked", Unlock works', async () => {
    const fake = createFakeAppLock({ isOn: true })
    fake.outcomes.push('cancelled')
    await renderWithLock(fake)
    await screen.findByTestId('lock.stillLocked')
    expect(screen.getByTestId('lock.title')).toHaveTextContent(`${appNames.en} is locked`)
    expect(screen.getByTestId('lock.logo')).toHaveProp('accessibilityLabel', appNames.en)
    expect(screen.queryByText(appNames.en)).toBeNull()
    expect(screen.getByTestId('lock.stillLocked')).toHaveTextContent('Still locked. Tap Unlock to try again.')
    expect(screen.getByTestId('lock.unlock')).toHaveTextContent('Unlock')
    expect(fake.prompts).toEqual(['Unlock'])
    await fireEvent.press(screen.getByTestId('lock.unlock'))
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    expect(fake.prompts).toHaveLength(2)
  })

  it('keeps the screen under it: a half-done answer is still there after unlocking', async () => {
    const fake = createFakeAppLock({ isOn: true })
    await renderWithLock(fake)
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    await fireEvent.press(screen.getByTestId('checkIn.answer'))
    expect(screen.getByTestId('checkIn.taps')).toHaveTextContent('taps 1')

    fake.outcomes.push('cancelled')
    await act(async () => {
      fake.sendAppState('background')
      fake.advance(60_000)
      fake.sendAppState('active')
    })
    await screen.findByTestId('lock.stillLocked')
    await fireEvent.press(screen.getByTestId('lock.unlock'))
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    expect(screen.getByTestId('checkIn.taps')).toHaveTextContent('taps 1')
  })

  it('hides what is underneath from the screen reader while locked or covered (L3)', async () => {
    const fake = createFakeAppLock({ isOn: true })
    fake.outcomes.push('cancelled')
    await renderWithLock(fake)
    await screen.findByTestId('lock.stillLocked')
    const content = () => screen.getByTestId('lock.content', { includeHiddenElements: true })
    expect(content().props.importantForAccessibility).toBe('no-hide-descendants')
    expect(content().props.accessibilityElementsHidden).toBe(true)
    expect(screen.queryByTestId('checkIn.taps', { includeHiddenElements: false })).toBeNull()

    await fireEvent.press(screen.getByTestId('lock.unlock'))
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    expect(content().props.importantForAccessibility).toBe('auto')
    expect(screen.getByTestId('checkIn.taps', { includeHiddenElements: false })).toBeTruthy()

    await act(async () => fake.sendAppState('inactive'))
    expect(content().props.importantForAccessibility).toBe('no-hide-descendants')
  })

  it('away under a minute: no lock', async () => {
    const fake = createFakeAppLock({ isOn: true })
    await renderWithLock(fake)
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    await act(async () => {
      fake.sendAppState('background')
      fake.advance(59_000)
      fake.sendAppState('active')
    })
    expect(screen.queryByTestId('lock.screen')).toBeNull()
    expect(fake.prompts).toHaveLength(1)
  })

  it('shows the cover with the logo only while the app is not in front', async () => {
    const fake = createFakeAppLock({ isOn: true })
    await renderWithLock(fake)
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    await act(async () => fake.sendAppState('inactive'))
    expect(screen.getByTestId('lock.cover')).toHaveTextContent('')
    expect(screen.getByTestId('lock.cover.logo')).toHaveProp('accessibilityLabel', appNames.en)
    expect(fake.protection).toContain(true)
  })

  it('Need help? opens while locked, without unlocking, and closing it returns to the lock screen', async () => {
    const fake = createFakeAppLock({ isOn: true })
    fake.outcomes.push('cancelled')
    await renderWithLock(fake)
    await screen.findByTestId('lock.stillLocked')
    await fireEvent.press(screen.getByTestId('lock.needHelp'))
    await screen.findByTestId('needHelp.close')
    expect(screen.queryByTestId('lock.unlock')).toBeNull()
    expect(fake.prompts).toHaveLength(1)
    // The share sheet would open under the lock (RF-133).
    await fireEvent.press(screen.getByTestId('needHelp.trust.message'))
    expect(needHelpServices.openUrl).toHaveBeenCalledWith(expect.stringMatching(/^sms:&body=/))
    expect(needHelpServices.share).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('needHelp.close'))
    expect(screen.getByTestId('lock.unlock')).toBeTruthy()
  })

  it('turns itself off with the one-time notice when the phone has no screen lock', async () => {
    const fake = createFakeAppLock({ isOn: true, hasScreenLock: false })
    await renderWithLock(fake)
    await screen.findByTestId('lock.turnedOff')
    expect(screen.getByTestId('lock.turnedOff')).toHaveTextContent('App lock is off because this phone has no screen lock now.', { exact: false })
    expect(fake.secure.has(appLockSettingKey)).toBe(false)
    await fireEvent.press(screen.getByTestId('lock.turnedOff.ok'))
    expect(screen.queryByTestId('lock.turnedOff')).toBeNull()
    expect(screen.queryByTestId('lock.screen')).toBeNull()
  })

  it('reads the setting again after resetAppServices: a wiped phone is not locked and asks for nothing (5.4.2)', async () => {
    const fake = createFakeAppLock({ isOn: true })
    fake.outcomes.push('cancelled')
    const { rerenderWithGeneration } = await renderWithLock(fake)
    await screen.findByTestId('lock.stillLocked')
    // The wipe removes the setting, then the root layout's generation changes.
    fake.secure.delete(appLockSettingKey)
    await rerenderWithGeneration(1)
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    expect(fake.prompts).toHaveLength(1)
  })
})

describe('Me → Privacy and data: the app lock row', () => {
  const renderRow = async (fake: FakeAppLock) =>
    renderWithLock(
      fake,
      <PrivacySection
        gate={createMemoryAiConsentGate('granted')}
        onTurnOnAiReading={jest.fn()}
        onTurnOnHealthData={jest.fn()}
        reloadKey={0}
        exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()}
        onDeleteAccount={jest.fn()}
      />,
    )

  it('turns on after the phone authentication, and off again the same way', async () => {
    const fake = createFakeAppLock()
    await renderRow(fake)
    await screen.findByTestId('me.privacy.appLock.off')
    expect(screen.getByTestId('me.privacy.appLock')).toHaveTextContent('Asks for your phone', { exact: false })
    await fireEvent.press(screen.getByTestId('me.privacy.appLock'))
    await screen.findByTestId('me.privacy.appLock.on')
    expect(fake.secure.get(appLockSettingKey)).toBe('on')
    await fireEvent.press(screen.getByTestId('me.privacy.appLock'))
    await screen.findByTestId('me.privacy.appLock.off')
    expect(fake.prompts).toEqual(['App lock', 'App lock'])
  })

  it('a cancelled prompt leaves it unchanged', async () => {
    const fake = createFakeAppLock()
    fake.outcomes.push('cancelled')
    await renderRow(fake)
    await screen.findByTestId('me.privacy.appLock.off')
    await fireEvent.press(screen.getByTestId('me.privacy.appLock'))
    await waitFor(() => expect(fake.prompts).toHaveLength(1))
    expect(screen.getByTestId('me.privacy.appLock.off')).toBeTruthy()
    expect(fake.secure.has(appLockSettingKey)).toBe(false)
  })

  it('a setting that could not be stored: stays off and says "That wasn\'t saved. Try again." (RF-60)', async () => {
    const fake = createFakeAppLock()
    fake.services.store.setItem = async () => {
      throw new Error('keychain locked')
    }
    await renderRow(fake)
    await screen.findByTestId('me.privacy.appLock.off')
    await fireEvent.press(screen.getByTestId('me.privacy.appLock'))
    expect(await screen.findByTestId('me.privacy.appLock.saveError')).toHaveTextContent(/That wasn't saved\. Try again\./)
    expect(screen.getByTestId('me.privacy.appLock.off')).toBeTruthy()
    expect(fake.secure.has(appLockSettingKey)).toBe(false)
  })

  it('no screen lock on the phone: stays off and says to set one up', async () => {
    const fake = createFakeAppLock({ hasScreenLock: false })
    await renderRow(fake)
    await screen.findByTestId('me.privacy.appLock.needsScreenLock')
    expect(screen.getByTestId('me.privacy.appLock.needsScreenLock')).toHaveTextContent('To use app lock, first set up a screen lock on your phone.')
    await fireEvent.press(screen.getByTestId('me.privacy.appLock'))
    expect(screen.getByTestId('me.privacy.appLock.off')).toBeTruthy()
    expect(fake.prompts).toEqual([])
  })
})

describe('both deletes ask for the phone authentication first when app lock is on (B3, A12)', () => {
  // The routes pass `useAppLock().confirmIdentity`; this does the same inside the provider.
  const HealthRoute = ({ deleteHealthData }: { deleteHealthData: DeleteHealthData }) => {
    const { confirmIdentity } = useAppLock()
    return <DeleteHealthScreen onOpenExport={openExportNotUsed} deleteHealthData={deleteHealthData} clearPhotoFiles={() => true} clearExportFolder={async () => true} mayEraseWait={async () => false} confirmIdentity={confirmIdentity} isHealthOn isSignedIn={false} onClose={jest.fn()} />
  }
  const AccountRoute = ({ deleteAccountOnServer }: { deleteAccountOnServer: () => Promise<'noAccount'> }) => {
    const { confirmIdentity } = useAppLock()
    return (
      <DeleteAccountScreen onOpenExport={openExportNotUsed}
        deleteAccountOnServer={deleteAccountOnServer}
        wipePhone={jest.fn(async () => undefined)}
        confirmIdentity={confirmIdentity}
        loadContext={async () => phoneOnlyContext}
        onDeleted={jest.fn()}
        onClose={jest.fn()}
      />
    )
  }

  const unlockFirst = async (fake: FakeAppLock) => {
    await waitFor(() => expect(screen.queryByTestId('lock.screen')).toBeNull())
    expect(fake.prompts).toEqual(['Unlock'])
  }

  it('health: a cancelled prompt deletes nothing and goes back to step 1; the next try asks again', async () => {
    const fake = createFakeAppLock({ isOn: true })
    const deleteHealthData = jest.fn(async (): Promise<DeleteHealthServer> => 'noAccount')
    await renderWithLock(fake, <HealthRoute deleteHealthData={deleteHealthData} />)
    await unlockFirst(fake)
    fake.outcomes.push('cancelled')
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await waitFor(() => expect(screen.queryByTestId('me.deleteHealthConfirm')).toBeNull())
    expect(deleteHealthData).not.toHaveBeenCalled()
    expect(fake.prompts).toEqual(['Unlock', 'Delete your health information now?'])
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await screen.findByTestId('me.deleteHealth.state.done')
    expect(deleteHealthData).toHaveBeenCalledTimes(1)
  })

  it('account: a cancelled prompt sends nothing to the server', async () => {
    const fake = createFakeAppLock({ isOn: true })
    const deleteAccountOnServer = jest.fn(async () => 'noAccount' as const)
    await renderWithLock(fake, <AccountRoute deleteAccountOnServer={deleteAccountOnServer} />)
    await unlockFirst(fake)
    fake.outcomes.push('cancelled')
    await fireEvent.press(await screen.findByTestId('me.deleteAccount.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteAccountConfirm.confirm'))
    await waitFor(() => expect(fake.prompts).toHaveLength(2))
    expect(deleteAccountOnServer).not.toHaveBeenCalled()
    expect(fake.prompts[1]).toBe('Delete your account now?')
  })

  it('app lock off: no prompt before deleting', async () => {
    const fake = createFakeAppLock()
    const deleteHealthData = jest.fn(async (): Promise<DeleteHealthServer> => 'noAccount')
    await renderWithLock(fake, <HealthRoute deleteHealthData={deleteHealthData} />)
    await waitFor(() => expect(screen.queryByTestId('lock.loading')).toBeNull())
    await fireEvent.press(screen.getByTestId('me.deleteHealth.continue'))
    await fireEvent.press(screen.getByTestId('me.deleteHealthConfirm.confirm'))
    await screen.findByTestId('me.deleteHealth.state.done')
    expect(fake.prompts).toEqual([])
  })
})
