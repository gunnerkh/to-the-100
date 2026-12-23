import { act, fireEvent, render as renderView, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createAiConsentGate } from './aiConsent'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { AiConsentScreen, HealthConsentScreen, PrivacySection } from './components'
import { createMemoryRepository } from './onboardingTestHarness'

// Me → Privacy and data and the consent screen opened from it (snap-confirm 15.4).

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }
const i18n = createI18n({ language: 'en' })

const Providers = ({ children }: { children: ReactNode }) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  </SafeAreaProvider>
)

const render = (element: ReactElement) => renderView(element, { wrapper: Providers })

describe('Me → Privacy and data: AI reading', () => {
  const renderSection = async (gate = createMemoryAiConsentGate('granted'), reloadKey = 0) => {
    const onTurnOn = jest.fn()
    const view = await render(<PrivacySection gate={gate} onTurnOnAiReading={onTurnOn} onTurnOnHealthData={jest.fn()} reloadKey={reloadKey} exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />)
    await screen.findByTestId('me.privacy.aiReading')
    return { gate, onTurnOn, view }
  }

  it('shows the row with its state in words and the vendor line', async () => {
    await renderSection()
    expect(screen.getByTestId('me.privacy.title')).toHaveTextContent('Privacy and data')
    expect(screen.getByTestId('me.privacy.aiReading.on')).toHaveTextContent('On')
    expect(screen.getByText('Meal photos, lab reports and the text of what you say or type are read by {AI_VENDOR_NAME}.')).toBeTruthy()
    const row = screen.getByTestId('me.privacy.aiReading')
    expect(row.props.accessibilityRole).toBe('switch')
    expect(row.props.accessibilityState).toMatchObject({ checked: true })
  })

  it('a build without AI reading (MF-07): no AI reading row; the health-data row and the rest stay', async () => {
    await render(
      <PrivacySection
        gate={createMemoryAiConsentGate('needed')}
        onTurnOnAiReading={jest.fn()}
        onTurnOnHealthData={jest.fn()}
        reloadKey={0}
        exportMyData={jest.fn()}
        onOpenCountry={jest.fn()}
        onDeleteHealth={jest.fn()}
        onDeleteAccount={jest.fn()}
        isAiAvailable={false}
      />,
    )
    expect(await screen.findByTestId('me.privacy.healthData')).toBeTruthy()
    expect(screen.queryByTestId('me.privacy.aiReading')).toBeNull()
    expect(screen.queryByText(/\{AI_VENDOR_NAME\}/)).toBeNull()
    expect(screen.getByTestId('me.privacy.deleteAccount')).toBeTruthy()
  })

  it('turning off asks first; "Keep on" changes nothing', async () => {
    const { gate } = await renderSection()
    await fireEvent.press(screen.getByTestId('me.privacy.aiReading'))
    expect(await screen.findByTestId('me.aiOff')).toBeTruthy()
    expect(screen.getByTestId('me.aiOff.title')).toHaveTextContent('Turn off AI reading?')
    await fireEvent.press(screen.getByTestId('me.aiOff.cancel'))
    expect(screen.queryByTestId('me.aiOff')).toBeNull()
    expect(gate.decisions).toEqual([])
    expect(screen.getByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })

  it('"Turn off" stores a "no" at once and the row shows Off', async () => {
    const { gate } = await renderSection()
    await fireEvent.press(screen.getByTestId('me.privacy.aiReading'))
    await fireEvent.press(await screen.findByTestId('me.aiOff.confirm'))
    expect(await screen.findByTestId('me.privacy.aiReading.off')).toHaveTextContent('Off')
    expect(gate.decisions).toEqual([{ granted: false, language: 'en' }])
    expect(await gate.status()).toBe('needed')
  })

  it('a "no" that could not be stored keeps the dialog open with an error line', async () => {
    const gate = createMemoryAiConsentGate('granted')
    gate.failNextDecide()
    await renderSection(gate)
    await fireEvent.press(screen.getByTestId('me.privacy.aiReading'))
    await fireEvent.press(await screen.findByTestId('me.aiOff.confirm'))
    expect(await screen.findByTestId('me.aiOff.saveError')).toHaveTextContent(/Your choice wasn't saved/)
    expect(screen.getByTestId('me.aiOff.saveError')).not.toHaveTextContent(/Please/)
    expect(screen.getByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })

  it('when off, a tap opens the consent screen and never flips the row by itself', async () => {
    const { gate, onTurnOn } = await renderSection(createMemoryAiConsentGate('needed'))
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('me.privacy.aiReading'))
    expect(onTurnOn).toHaveBeenCalled()
    expect(gate.decisions).toEqual([])
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeTruthy()
  })

  it('an older major shows Off (agreeing again turns it on)', async () => {
    await renderSection(createMemoryAiConsentGate('changed'))
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeTruthy()
  })

  it('reads the table again when Me comes back into view', async () => {
    const gate = createMemoryAiConsentGate('needed')
    const { view } = await renderSection(gate, 0)
    gate.current = 'granted'
    await view.rerender(<PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={jest.fn()} reloadKey={1} exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />)
    expect(await screen.findByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })

  it('a storage error: a message and "Try again"', async () => {
    const gate = createMemoryAiConsentGate('granted')
    let fails = true
    const status = gate.status
    gate.status = async () => {
      if (fails) throw new Error('locked')
      return status()
    }
    await render(<PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={jest.fn()} reloadKey={0} exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />)
    expect(await screen.findByTestId('me.privacy.state.error')).toHaveTextContent(/This setting couldn't be loaded\./)
    fails = false
    await fireEvent.press(screen.getByTestId('me.privacy.tryAgain'))
    expect(await screen.findByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })
})

describe('the consent screen from Me', () => {
  it('"Agree and continue" stores a grant and closes', async () => {
    const gate = createMemoryAiConsentGate('needed')
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    expect(await screen.findByTestId('snap.aiConsent.decline')).toHaveTextContent('Not now')
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(gate.decisions).toEqual([{ granted: true, language: 'en' }])
    expect(onDone).toHaveBeenCalled()
  })

  it('"Not now" stores a "no"; ✕ stores nothing', async () => {
    const gate = createMemoryAiConsentGate('needed')
    const onDone = jest.fn()
    const view = await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.close'))
    expect(gate.decisions).toEqual([])
    expect(onDone).toHaveBeenCalledTimes(1)
    // Opened again.
    await view.unmount()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.decline'))
    expect(gate.decisions).toEqual([{ granted: false, language: 'en' }])
    expect(onDone).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['"Agree"', true, 'snap.aiConsent.agree', 'snap.aiConsent.close'],
    ['"Not now"', true, 'snap.aiConsent.decline', 'snap.aiConsent.close'],
    ['the health "no"', false, 'snap.healthConsent.decline', 'snap.healthConsent.close'],
  ])('RF-130: ✕ while %s is being saved goes back once', async (_name, hasHealth, answer, close) => {
    const gate = createMemoryAiConsentGate('needed', { hasHealth })
    let finish: () => void = () => undefined
    const held = new Promise<void>((resolve) => (finish = resolve))
    gate.decide = () => held
    gate.answerHealth = () => held
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId(answer))
    await fireEvent.press(screen.getByTestId(close))
    await act(async () => finish())
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('after a major version change, shows the changed line', async () => {
    await render(<AiConsentScreen gate={createMemoryAiConsentGate('changed')} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.aiConsent.changed')).toBeTruthy()
  })

  it('a grant that could not be stored stays on the screen with an error line', async () => {
    const gate = createMemoryAiConsentGate('needed')
    gate.failNextDecide()
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent.saveError')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('RF-130: a "no" that could not be stored stays too; the next try closes', async () => {
    const gate = createMemoryAiConsentGate('needed')
    gate.failNextDecide()
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.aiConsent.decline'))
    expect(await screen.findByTestId('snap.aiConsent.saveError')).toHaveTextContent(/Your choice wasn't saved\. Try again\./)
    expect(onDone).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('snap.aiConsent.decline'))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(gate.decisions).toEqual([{ granted: false, language: 'en' }])
  })
})

// Dr. Fatima's consent ruling (30 Nov 2026), section 3: turning the health-data consent off turns AI reading off too,
// and turning it back on never restores AI reading.
describe('Me → Privacy and data: health information (the health-off cascade)', () => {
  const renderSection = async (gate = createMemoryAiConsentGate('granted')) => {
    const onTurnOnHealthData = jest.fn()
    const view = await render(
      <PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={onTurnOnHealthData} reloadKey={0} exportMyData={jest.fn()} onOpenCountry={jest.fn()} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />,
    )
    await screen.findByTestId('me.privacy.healthData')
    return { gate, onTurnOnHealthData, view }
  }

  it('shows the row with its state in words and its helper line', async () => {
    await renderSection()
    expect(screen.getByTestId('me.privacy.healthData')).toHaveTextContent(/Health information for your score/)
    expect(screen.getByTestId('me.privacy.healthData.on')).toHaveTextContent('On')
    expect(screen.getByText('Used only to build your score and suggestions.')).toBeTruthy()
    expect(screen.getByTestId('me.privacy.healthData').props.accessibilityRole).toBe('switch')
  })

  it('turning off asks first, with the AI line while AI reading is on; "Keep on" changes nothing', async () => {
    const { gate } = await renderSection()
    await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
    expect(await screen.findByTestId('me.healthOff')).toBeTruthy()
    expect(screen.getByTestId('me.healthOff.title')).toHaveTextContent('Turn off use of your health information?')
    expect(screen.getByTestId('me.healthOff.body')).toHaveTextContent(
      "Your score, area levels, weekly review and health numbers will turn off, and the app will stop reading steps and sleep from Apple Health. People you share with won't see your score. What you've already saved stays on this phone but isn't used. You can delete it, or turn this back on, in Me.",
    )
    expect(screen.getByTestId('me.healthOff.aiLine')).toHaveTextContent('AI reading of photos and text will turn off too.')
    await fireEvent.press(screen.getByTestId('me.healthOff.cancel'))
    expect(screen.queryByTestId('me.healthOff')).toBeNull()
    expect(gate.healthDecisions).toEqual([])
    expect(screen.getByTestId('me.privacy.healthData.on')).toBeTruthy()
    expect(screen.getByTestId('me.privacy.aiReading.on')).toBeTruthy()
  })

  it('without AI reading, the dialog has no AI line', async () => {
    await renderSection(createMemoryAiConsentGate('needed'))
    await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
    expect(await screen.findByTestId('me.healthOff')).toBeTruthy()
    expect(screen.queryByTestId('me.healthOff.aiLine')).toBeNull()
  })

  it('"Turn off" withdraws health and AI reading together; both rows show Off', async () => {
    const { gate } = await renderSection()
    await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
    await fireEvent.press(await screen.findByTestId('me.healthOff.confirm'))
    expect(await screen.findByTestId('me.privacy.healthData.off')).toHaveTextContent('Off')
    expect(await screen.findByTestId('me.privacy.aiReading.off')).toHaveTextContent('Off')
    expect(gate.healthDecisions).toEqual([false])
    expect(gate.decisions).toEqual([{ granted: false, language: 'cascade' }])
    expect(await gate.status()).toBe('needed')
  })

  it('a "Turn off" that could not be stored keeps the dialog open with an error line and changes nothing', async () => {
    const gate = createMemoryAiConsentGate('granted')
    gate.failNextDecide()
    await renderSection(gate)
    await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
    await fireEvent.press(await screen.findByTestId('me.healthOff.confirm'))
    expect(await screen.findByTestId('me.healthOff.saveError')).toHaveTextContent(/That wasn't saved\. Try again\./)
    expect(screen.getByTestId('me.privacy.healthData.on')).toBeTruthy()
    expect(gate.hasHealth).toBe(true)
  })

  it('when off, a tap opens the health-data consent screen and never flips the row by itself', async () => {
    const { gate, onTurnOnHealthData } = await renderSection(createMemoryAiConsentGate('needed', { hasHealth: false }))
    expect(screen.getByTestId('me.privacy.healthData.off')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
    expect(onTurnOnHealthData).toHaveBeenCalled()
    expect(gate.healthDecisions).toEqual([])
  })
})

describe('the health-data consent screen from Me', () => {
  it('agreeing (box ticked) turns health on and never turns AI reading back on', async () => {
    const gate = createMemoryAiConsentGate('granted')
    await gate.withdrawHealth('en')
    const onDone = jest.fn()
    await render(<HealthConsentScreen gate={gate} onAgreed={onDone} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(onDone).toHaveBeenCalled()
    expect(gate.hasHealth).toBe(true)
    expect(await gate.status()).toBe('needed')
    expect(gate.decisions.filter((decision) => decision.granted)).toEqual([])
  })

  it('unticked: "Tick the box to continue."; "Continue without agreeing" stores a "no"; ✕ stores nothing', async () => {
    const gate = createMemoryAiConsentGate('needed', { hasHealth: false })
    const onDone = jest.fn()
    const view = await render(<HealthConsentScreen gate={gate} onAgreed={onDone} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.healthConsent.tickBoxError')).toHaveTextContent(/Tick the box to continue\./)
    await fireEvent.press(screen.getByTestId('snap.healthConsent.close'))
    expect(gate.healthDecisions).toEqual([])
    expect(onDone).toHaveBeenCalledTimes(1)
    // Opened again.
    await view.unmount()
    await render(<HealthConsentScreen gate={gate} onAgreed={onDone} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('snap.healthConsent.decline'))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(2))
    expect(gate.healthDecisions).toEqual([false])
  })
})

describe('the AI consent screen from Me without the health-data consent (decision 44)', () => {
  it('shows the health-data screen first, then the AI screen', async () => {
    const gate = createMemoryAiConsentGate('needed', { hasHealth: false })
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    expect(await screen.findByTestId('snap.healthConsent')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.healthConsent.checkbox'))
    await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(gate.healthDecisions).toEqual([true])
    expect(gate.decisions).toEqual([{ granted: true, language: 'en' }])
  })

  it('declining health closes with no AI screen and no AI row', async () => {
    const gate = createMemoryAiConsentGate('needed', { hasHealth: false })
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.decline'))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(screen.queryByTestId('snap.aiConsent')).toBeNull()
    expect(gate.decisions).toEqual([])
  })

  it('in Azerbaijan the AI screen uses the checkbox', async () => {
    await render(<AiConsentScreen gate={createMemoryAiConsentGate('needed', { market: 'az' })} onDone={jest.fn()} />)
    expect(await screen.findByTestId('snap.aiConsent.checkbox')).toBeTruthy()
  })
})

it('RF-127, the health screen from Me: the country changes while it is open: nothing is stored, the box empties, and the next try saves the new one', async () => {
  const repository = createMemoryRepository()
  repository.market = 'uk'
  const onDone = jest.fn()
  const gate = createAiConsentGate({ openConsents: async () => repository, openSync: async () => null, newId: () => 'n', now: () => new Date('2026-12-23T10:00:00.000Z'), region: 'GB' })
  await render(<HealthConsentScreen gate={gate} onAgreed={onDone} onDone={onDone} />)
  await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
  repository.market = 'eu'
  await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
  expect(await screen.findByTestId('snap.healthConsent.saveError')).toBeTruthy()
  expect(onDone).not.toHaveBeenCalled()
  expect(repository.consents).toEqual([])
  await waitFor(() => expect(screen.getByTestId('snap.healthConsent.checkbox')).not.toBeChecked())

  await fireEvent.press(screen.getByTestId('snap.healthConsent.checkbox'))
  await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
  await waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(repository.consents).toMatchObject([{ version: '0.1-eu', granted: true, language: 'en' }])
})
