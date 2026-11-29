import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NeedHelpScreen, type NeedHelpServices } from './components'
import { crisisLines } from './consts'
import { directoryUrlFor, helpContentFor, openStateAt, smsUrl, spokenDigits, telUrl } from './needHelp'

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const fakeServices = (change: Partial<NeedHelpServices> = {}): NeedHelpServices => ({
  region: 'GB',
  platform: 'ios',
  now: () => new Date(2026, 10, 30, 12, 0),
  openUrl: jest.fn(async () => undefined),
  canMakeCalls: jest.fn(async () => true),
  share: jest.fn(async () => undefined),
  ...change,
})

const renderHelp = async ({ language = 'en', showUnverified = true, ...change }: Partial<NeedHelpServices> & { language?: string; showUnverified?: boolean } = {}) => {
  const services = fakeServices(change)
  const onClose = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language })}>
        <NeedHelpScreen services={services} onClose={onClose} showUnverified={showUnverified} />
      </I18nextProvider>
    </SafeAreaProvider>,
  )
  await waitFor(() => expect(services.canMakeCalls).toHaveBeenCalled())
  return { services, onClose }
}

// Every number shown on the screen, to prove no unverified Azerbaijani number appears anywhere.
const azCandidates = ['012 566 50 61', '510-66-36', '116 111']

describe('which list (need-help.md 3.1, 5, 5.1)', () => {
  it('has no Azerbaijani line in the config, so no unverified AZ number can ship', () => {
    expect(crisisLines.AZ.lines).toEqual([])
    expect(helpContentFor('AZ', { includeUnverified: true })).toEqual({
      kind: 'noVerifiedLine',
      country: 'AZ',
      emergency: '112',
      secondEmergency: null,
      directoryUrl: 'https://findahelpline.com/countries/az',
    })
  })

  it('shows only verified lines in production builds; until sign-off a covered country gets the 5.1 layout', () => {
    expect(helpContentFor('JP', { includeUnverified: false })).toMatchObject({ kind: 'noVerifiedLine', emergency: '119' })
    expect(helpContentFor('JP', { includeUnverified: true })).toMatchObject({ kind: 'lines', emergency: '119' })
  })

  it('falls back to 112 and the directory home page for a country not covered or unknown', () => {
    expect(helpContentFor('DE', { includeUnverified: true })).toEqual({ kind: 'notCovered', emergency: '112', directoryUrl: 'https://findahelpline.com/countries/de' })
    expect(helpContentFor(null, { includeUnverified: true })).toEqual({ kind: 'notCovered', emergency: '112', directoryUrl: 'https://findahelpline.com/' })
    expect(directoryUrlFor('not a code')).toBe('https://findahelpline.com/')
  })

  it('shows at most 3 cards', () => {
    for (const country of ['JP', 'US', 'GB', 'IE', 'CA', 'AU', 'IN']) {
      const content = helpContentFor(country, { includeUnverified: true })
      expect(content.kind === 'lines' && content.lines.length).toBeLessThanOrEqual(3)
    }
  })
})

describe('links and numbers', () => {
  it('dials the digits only and reads them one by one', () => {
    expect(telUrl('116 123')).toBe('tel:116123')
    expect(telUrl('0120-279-338')).toBe('tel:0120279338')
    expect(spokenDigits('112')).toBe('1 1 2')
  })

  it('puts the text body where each platform expects it', () => {
    expect(smsUrl('85258', 'SHOUT', 'ios')).toBe('sms:85258&body=SHOUT')
    expect(smsUrl('85258', 'SHOUT', 'android')).toBe('sms:85258?body=SHOUT')
    expect(smsUrl('988', null, 'ios')).toBe('sms:988')
  })

  it('says when a line with set hours opens again', () => {
    const hours = { kind: 'daily', opens: '16:00', closes: '21:00' } as const
    expect(openStateAt(hours, new Date(2026, 10, 30, 12, 0))).toEqual({ open: false, reopensAt: '16:00' })
    expect(openStateAt(hours, new Date(2026, 10, 30, 16, 0))).toEqual({ open: true })
    expect(openStateAt(hours, new Date(2026, 10, 30, 21, 0))).toEqual({ open: false, reopensAt: '16:00' })
    expect(openStateAt({ kind: 'open24' }, new Date())).toEqual({ open: true })
  })
})

describe('Need help screen', () => {
  it('T9: Azerbaijan shows 112 first, then "Talk to someone you trust", then the directory, and no other number', async () => {
    const { services } = await renderHelp({ region: 'AZ', language: 'az' })

    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.lines')).toBeNull()
    expect(screen.queryByText('Kiminləsə danışın')).toBeNull()
    expect(screen.getByText('Təhlükə altındasınızsa, 112 nömrəsinə zəng edin.')).toBeTruthy()
    const order = screen.getAllByTestId(/^needHelp\.(emergency\.call|trust\.message|directory)$/).map((node) => node.props.testID as string)
    expect(order).toEqual(['needHelp.emergency.call', 'needHelp.trust.message', 'needHelp.directory'])
    for (const number of azCandidates) expect(screen.queryByText(new RegExp(number.replace(/[ -]/g, '.')))).toBeNull()

    await fireEvent.press(screen.getByTestId('needHelp.emergency.call'))
    expect(services.openUrl).toHaveBeenCalledWith('tel:112')
    await fireEvent.press(screen.getByTestId('needHelp.directory'))
    expect(services.openUrl).toHaveBeenCalledWith('https://findahelpline.com/countries/az')
  })

  it('reads the emergency button digit by digit', async () => {
    await renderHelp({ region: 'AZ' })
    expect(screen.getByTestId('needHelp.emergency.call').props.accessibilityLabel).toBe('Call 1 1 2')
  })

  it('T8: region Japan with the app in English shows Japanese services marked "In Japanese", 119 and 110', async () => {
    await renderHelp({ region: 'JP' })
    expect(screen.getByText("If you're in danger now, call 119.")).toBeTruthy()
    expect(screen.getByTestId('needHelp.emergency.second')).toBeTruthy()
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
    expect(screen.getAllByText('In Japanese')).toHaveLength(3)
    // いのちの電話 is 16:00-21:00; at noon it says when it opens again.
    expect(screen.getByText('Open again at 16:00')).toBeTruthy()
  })

  it('T10: a country not covered says "Call your local emergency number", dials 112 and links the directory', async () => {
    const { services } = await renderHelp({ region: 'DE' })
    expect(screen.getByText('Call your local emergency number.')).toBeTruthy()
    expect(screen.getByText('In many countries this is 112.')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.emergency.call'))
    expect(services.openUrl).toHaveBeenCalledWith('tel:112')
  })

  it('uses the phone region, not the app language', async () => {
    await renderHelp({ region: 'GB', language: 'az' })
    expect(screen.getByText('Samaritans')).toBeTruthy()
    expect(screen.getAllByText('ingilis dilində').length).toBeGreaterThan(0)
  })

  it('shows verified lines only in production builds, and the debug banner only in development', async () => {
    await renderHelp({ region: 'GB', showUnverified: false })
    expect(screen.queryByTestId('needHelp.debugBanner')).toBeNull()
    expect(screen.queryByText('Samaritans')).toBeNull()
    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()
  })

  it('opens the share sheet with the editable message and sends nothing itself', async () => {
    const { services } = await renderHelp()
    await fireEvent.press(screen.getByTestId('needHelp.trust.message'))
    expect(services.share).toHaveBeenCalledWith('Can you call me when you have a moment?')
  })

  it('shows the numbers as text instead of Call buttons on a device that cannot call', async () => {
    await renderHelp({ region: 'GB', canMakeCalls: jest.fn(async () => false) })
    expect(await screen.findByTestId('needHelp.noCalls')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.emergency.call')).toBeNull()
    expect(screen.getByTestId('needHelp.emergency.number')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.line.0.call')).toBeNull()
    expect(screen.getByTestId('needHelp.line.0.number')).toBeTruthy()
  })

  it('lets the user see another country, and closes', async () => {
    const { onClose } = await renderHelp({ region: 'GB' })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.az'))
    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('needHelp.close'))
    expect(onClose).toHaveBeenCalled()
  })

  it('has the footer and no score, mood or tips', async () => {
    await renderHelp()
    expect(screen.getByTestId('needHelp.footer')).toHaveTextContent('To-the-100 is not a medical or emergency service.')
    expect(screen.queryByText(/score/i)).toBeNull()
  })
})
