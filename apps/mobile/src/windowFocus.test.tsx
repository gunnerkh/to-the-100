import { act, fireEvent, render as renderView, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { defaultHealthNumberSettings } from '@tothe100/platform-storage'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo, Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import type { AiConsentGate } from './aiConsent'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { createFakeAppLock } from './appLockTestHarness'
import { setUpCheckIn } from './checkInTestHarness'
import { AppLockProvider, CountryScreen, DeleteAccountScreen, DeleteHealthScreen, HealthNumberEntryScreen, PrivacySection, type NeedHelpServices } from './components'
import { phoneOnlyContext } from './deleteAccountFlow'
import type * as WindowTestHarness from './windowTestHarness'

// RF-204 (looks-2026-12-25, notes.md 38): after a window closes, VoiceOver is on the control that opened it, unless the
// confirm led to another screen or a working state, whose own rule then holds. iOS only; Android does it by itself.
jest.mock('./components/AppModal', () => jest.requireActual<typeof WindowTestHarness>('./windowTestHarness').createDismissingAppModal())
// The test renderer has no native views, so here findNodeHandle answers the testID: a test then sees what got focus.
jest.mock('react-native', () =>
  Object.setPrototypeOf(
    { findNodeHandle: (instance: { props?: { testID?: string } } | null) => instance?.props?.testID ?? 'view without a testID' },
    jest.requireActual('react-native'),
  ),
)

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })
const render = (element: ReactElement) =>
  renderView(element, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <SafeAreaProvider initialMetrics={metrics}>
        <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
      </SafeAreaProvider>
    ),
  })
const nothing = () => undefined
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))
const type = async (testID: string, text: string) => fireEvent.changeText(await screen.findByTestId(testID), text)

// What got focus from this tap until the window has closed, in order.
const focusAfter = async (testID: string) => {
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(nothing)
  focus.mockClear()
  await press(testID)
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 60))))
  return focus.mock.calls.map(([target]) => target)
}

afterEach(() => jest.restoreAllMocks())

describe('the delete screens', () => {
  const openHealth = async (confirmIdentity = async () => true) => {
    await render(
      <DeleteHealthScreen
        deleteHealthData={async () => 'noAccount'}
        clearPhotoFiles={() => true}
        clearExportFolder={async () => true}
        mayEraseWait={async () => false}
        confirmIdentity={confirmIdentity}
        isHealthOn
        isSignedIn={false}
        onClose={nothing}
        onOpenExport={nothing}
      />,
    )
    await press('me.deleteHealth.continue')
  }
  const openAccount = async () => {
    await render(
      <DeleteAccountScreen
        deleteAccountOnServer={async () => 'noAccount'}
        wipePhone={async () => undefined}
        confirmIdentity={async () => true}
        loadContext={async () => phoneOnlyContext}
        onDeleted={nothing}
        onClose={nothing}
        onOpenExport={nothing}
      />,
    )
    await press('me.deleteAccount.continue')
  }

  it('"Keep it" goes back to "Continue"', async () => {
    await openHealth()
    expect(await focusAfter('me.deleteHealthConfirm.keep')).toEqual(['me.deleteHealth.continue'])
  })

  it('so does a cancelled app lock check', async () => {
    await openHealth(async () => false)
    expect(await focusAfter('me.deleteHealthConfirm.confirm')).toEqual(['me.deleteHealth.continue'])
  })

  it('"Keep account" goes back to "Continue"', async () => {
    await openAccount()
    expect(await focusAfter('me.deleteAccountConfirm.keep')).toEqual(['me.deleteAccount.continue'])
  })

  it.each([
    ['health information', openHealth, 'me.deleteHealth'],
    ['account', openAccount, 'me.deleteAccount'],
  ])('%s deleted: only the title of the result', async (_name, open, screenId) => {
    await open()
    expect(await focusAfter(`${screenId}Confirm.confirm`)).toEqual(['view without a testID'])
    expect(screen.getByTestId(`${screenId}.state.done`)).toBeOnTheScreen()
  })
})

describe('Me, turning off', () => {
  it.each(['healthData', 'aiReading'])('%s: its row, after "Cancel" and after "Turn off"', async (row) => {
    const dialog = row === 'healthData' ? 'me.healthOff' : 'me.aiOff'
    await render(
      <PrivacySection
        gate={createMemoryAiConsentGate('granted')}
        onTurnOnAiReading={nothing}
        onTurnOnHealthData={nothing}
        onOpenCountry={nothing}
        reloadKey={0}
        exportMyData={jest.fn()}
        onDeleteHealth={nothing}
        onDeleteAccount={nothing}
      />,
    )
    for (const button of ['cancel', 'confirm']) {
      await press(`me.privacy.${row}`)
      expect(await focusAfter(`${dialog}.${button}`)).toEqual([`me.privacy.${row}`])
    }
    expect(screen.getByTestId(`me.privacy.${row}.off`)).toBeOnTheScreen()
  })
})

describe('adding a reading', () => {
  const open = async (saveReading = async () => undefined) => {
    const harness = setUpCheckIn({ consent: true, services: { region: 'AZ' } })
    const services = { loadPreferences: async () => ({ settings: defaultHealthNumberSettings, lastTypes: {} }), saveReading, changeReading: async () => true, answerImported: async () => true, deleteReading: async () => undefined, rememberUnit: async () => undefined, leaveOutBloodSugar: async () => undefined, openDialler: async () => undefined }
    await renderView(
      <harness.Providers>
        <HealthNumberEntryScreen number="bloodPressure" services={services} onClose={nothing} onHome={nothing} />
      </harness.Providers>,
    )
    await type('healthNumbers.add.top', '190')
    await type('healthNumbers.add.bottom', '125')
  }
  const openCheck = async (saveReading?: () => Promise<undefined>) => {
    await open(saveReading)
    await press('healthNumbers.add.next')
    await press('healthNumbers.add.target.yes')
    await press('healthNumbers.add.save')
  }

  it('the date window: the date link', async () => {
    await open()
    await press('healthNumbers.add.when')
    expect(await focusAfter('healthNumbers.when.done')).toEqual(['healthNumbers.add.when'])
  })

  it('the calendar, which closes the whole window: the date link', async () => {
    await open()
    await press('healthNumbers.add.when')
    // The calendar's title takes the focus a frame after it opens.
    await focusAfter('healthNumbers.when.option.otherDay')
    expect(await focusAfter('healthNumbers.when.calendar.done')).toEqual(['healthNumbers.add.when'])
  })

  it('"Keep editing": Back, which opened it', async () => {
    await open()
    await press('healthNumbers.add.back')
    expect(await focusAfter('healthNumbers.discard.button.keep')).toEqual(['healthNumbers.add.back'])
  })

  it('"Change it": the number on step 1', async () => {
    await openCheck()
    expect(await focusAfter('healthNumbers.check.confirm.button.change')).toEqual(['healthNumbers.add.top'])
  })

  it('"Yes, save it": "Save reading" when it could not be saved, nothing once this screen is leaving', async () => {
    let isFailing = true
    await openCheck(async () => {
      if (isFailing) throw new Error('disk')
      return undefined
    })
    expect(await focusAfter('healthNumbers.check.confirm.button.yes')).toEqual(['healthNumbers.add.save'])
    isFailing = false
    await press('healthNumbers.add.save')
    expect(await focusAfter('healthNumbers.check.confirm.button.yes')).toEqual([])
  })
})

describe('your country', () => {
  const open = async (afterYes: 'saved' | 'askAgain') => {
    const gate: AiConsentGate = {
      ...createMemoryAiConsentGate('granted', { market: 'uk' }),
      changeCountry: async ({ isConfirmed }) => (isConfirmed ? afterYes : 'needsConfirm'),
    }
    await render(<CountryScreen gate={gate} onAgreed={nothing} onDone={nothing} />)
    await press('me.country.option.jp')
  }

  it('"Cancel": the country that was tapped', async () => {
    await open('saved')
    expect(await focusAfter('me.countryDialog.cancel')).toEqual(['me.country.option.jp'])
  })

  it('"Change country": never the list, which is leaving', async () => {
    await open('askAgain')
    expect(await focusAfter('me.countryDialog.confirm')).not.toContain('me.country.option.jp')
    expect(screen.queryByTestId('me.country')).toBeNull()
  })
})

it('the app lock notice, which nothing on the screen opened: the screen under it', async () => {
  const needHelpServices: NeedHelpServices = {
    region: 'GB', platform: 'ios', now: () => new Date(2026, 11, 2, 12, 0), openUrl: async () => undefined, canMakeCalls: async () => true,
    savedCountryNow: () => undefined, readSavedCountry: async () => null, saveCountry: async () => undefined, share: async () => undefined, copyText: async () => undefined,
  }
  await render(
    <AppLockProvider services={createFakeAppLock({ isOn: true, hasScreenLock: false }).services} needHelpServices={needHelpServices} generation={0}>
      <Text>Home</Text>
    </AppLockProvider>,
  )
  expect(await focusAfter('lock.turnedOff.ok')).toEqual(['lock.content'])
})
