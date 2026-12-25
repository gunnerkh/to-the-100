import { fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { CrashReports } from '@tothe100/platform-crash-reports'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { CrashReportsScreen, PrivacySection } from './components'
import type { ExportMyData } from './exportFlow'

// RF-196: Me → Privacy and data → "Crash reports", and the question it opens (architecture 11.2).

const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const render = (element: ReactElement, language = 'en') =>
  renderView(element, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <SafeAreaProvider initialMetrics={metrics}>
        <I18nextProvider i18n={createI18n({ language })}>{children}</I18nextProvider>
      </SafeAreaProvider>
    ),
  })

const createFake = ({ isAvailable = true, isOn = false } = {}) => {
  let isYes = isOn
  return {
    isAvailable,
    start: jest.fn(async () => undefined),
    isOn: jest.fn(async () => isYes),
    turnOn: jest.fn(async () => void (isYes = true)),
    turnOff: jest.fn(async () => void (isYes = false)),
    report: jest.fn(),
  } satisfies CrashReports
}

const rowId = 'me.privacy.crashReports'
const openPrivacy = async (crashReports: CrashReports | undefined) => {
  const onOpen = jest.fn()
  await render(
    <PrivacySection
      gate={createMemoryAiConsentGate('granted')}
      onTurnOnAiReading={jest.fn()}
      onTurnOnHealthData={jest.fn()}
      onOpenCountry={jest.fn()}
      exportMyData={{} as ExportMyData}
      onDeleteHealth={jest.fn()}
      onDeleteAccount={jest.fn()}
      reloadKey={0}
      crashReports={crashReports}
      onOpenCrashReports={onOpen}
    />,
  )
  await screen.findByTestId('me.privacy.deleteAccount')
  return onOpen
}

describe('the row in Me', () => {
  it('is hidden when reports can’t be sent, and then nothing is read', async () => {
    const crashReports = createFake({ isAvailable: false })
    await openPrivacy(crashReports)
    expect(screen.queryByTestId(rowId)).toBeNull()
    expect(crashReports.isOn).not.toHaveBeenCalled()
  })

  it('off, also with every other consent given: opens the question and turns nothing on', async () => {
    const crashReports = createFake()
    const onOpen = await openPrivacy(crashReports)
    expect(await screen.findByTestId(rowId)).toHaveTextContent(/Crash reports.*Off/)
    await fireEvent.press(screen.getByTestId(rowId))
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(crashReports.turnOn).not.toHaveBeenCalled()
  })

  it('on: one tap turns it off, without a question', async () => {
    const crashReports = createFake({ isOn: true })
    const onOpen = await openPrivacy(crashReports)
    expect(await screen.findByTestId(rowId)).toHaveTextContent(/Crash reports.*On/)
    await fireEvent.press(screen.getByTestId(rowId))
    await waitFor(() => expect(screen.getByTestId(rowId)).toHaveTextContent(/Off/))
    expect(crashReports.turnOff).toHaveBeenCalledTimes(1)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('stays on and says so when "off" can’t be saved', async () => {
    const crashReports = createFake({ isOn: true })
    crashReports.turnOff.mockRejectedValueOnce(new Error('full'))
    await openPrivacy(crashReports)
    await fireEvent.press(await screen.findByTestId(rowId))
    expect(await screen.findByTestId(`${rowId}.saveError`)).toBeTruthy()
    expect(screen.getByTestId(rowId)).toHaveTextContent(/On/)
  })
})

describe('the question', () => {
  const openQuestion = async (crashReports: CrashReports, language?: string) => {
    const onDone = jest.fn()
    await render(<CrashReportsScreen crashReports={crashReports} onDone={onDone} />, language)
    return onDone
  }

  // Dr. Fatima's final text, word for word (architecture 11.2).
  it('is the approved text', async () => {
    await openQuestion(createFake())
    expect(screen.getByTestId('me.crashReports.title')).toHaveTextContent('Send crash reports?')
    expect(screen.getByTestId('me.crashReports.body')).toHaveTextContent(
      "If the app crashes, or can't load or save something, it sends the time, the app version, iPhone or Android, system version, type of error and where in our code it happened. Never your answers or health information. Our crash report service in the EU sees your internet address during sending but doesn't store it. Reports are deleted after 30 days. You can turn this off in Me.",
    )
  })

  it('yes turns it on and goes back', async () => {
    const crashReports = createFake()
    const onDone = await openQuestion(crashReports)
    await fireEvent.press(screen.getByTestId('me.crashReports.yes'))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(crashReports.turnOn).toHaveBeenCalledTimes(1)
  })

  it.each(['no', 'back'])('%s goes back and saves nothing', async (button) => {
    const crashReports = createFake()
    const onDone = await openQuestion(crashReports)
    await fireEvent.press(screen.getByTestId(`me.crashReports.${button}`))
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(crashReports.turnOn).not.toHaveBeenCalled()
    expect(crashReports.turnOff).not.toHaveBeenCalled()
  })

  it('stays, with a message, when the yes can’t be saved', async () => {
    const crashReports = createFake()
    crashReports.turnOn.mockRejectedValueOnce(new Error('full'))
    const onDone = await openQuestion(crashReports)
    await fireEvent.press(screen.getByTestId('me.crashReports.yes'))
    expect(await screen.findByTestId('me.crashReports.saveError')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })
})
