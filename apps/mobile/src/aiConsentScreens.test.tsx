import { fireEvent, render as renderView, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAiConsentGate } from './aiConsentTestHarness'
import { AiConsentScreen, PrivacySection } from './components'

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
    const view = await render(<PrivacySection gate={gate} onTurnOnAiReading={onTurnOn} reloadKey={reloadKey} />)
    await screen.findByTestId('me.privacy.aiReading')
    return { gate, onTurnOn, view }
  }

  it('shows the row with its state in words and the vendor line', async () => {
    await renderSection()
    expect(screen.getByTestId('me.privacy.title')).toHaveTextContent('Privacy and data')
    expect(screen.getByTestId('me.privacy.aiReading.on')).toHaveTextContent('On')
    expect(screen.getByText('Meal photos, voice and lab reports are read by {AI_VENDOR_NAME}.')).toBeTruthy()
    const row = screen.getByTestId('me.privacy.aiReading')
    expect(row.props.accessibilityRole).toBe('switch')
    expect(row.props.accessibilityState).toMatchObject({ checked: true })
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
    expect(await screen.findByTestId('me.aiOff.saveError')).toBeTruthy()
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
    await view.rerender(<PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} reloadKey={1} />)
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
    await render(<PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} reloadKey={0} />)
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
    expect(screen.getByTestId('snap.aiConsent.decline')).toHaveTextContent('Not now')
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(gate.decisions).toEqual([{ granted: true, language: 'en' }])
    expect(onDone).toHaveBeenCalled()
  })

  it('"Not now" stores a "no"; ✕ stores nothing', async () => {
    const gate = createMemoryAiConsentGate('needed')
    const onDone = jest.fn()
    await render(<AiConsentScreen gate={gate} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('snap.aiConsent.close'))
    expect(gate.decisions).toEqual([])
    expect(onDone).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByTestId('snap.aiConsent.decline'))
    expect(gate.decisions).toEqual([{ granted: false, language: 'en' }])
    expect(onDone).toHaveBeenCalledTimes(2)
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
    await fireEvent.press(screen.getByTestId('snap.aiConsent.agree'))
    expect(await screen.findByTestId('snap.aiConsent.saveError')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })
})
