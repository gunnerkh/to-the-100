import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { appNames, createI18n } from '@tothe100/core-i18n'
import { I18nextProvider } from 'react-i18next'
import { AccessibilityInfo } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { NeedHelpScreen, type NeedHelpServices } from './components'
import { crisisCountries, crisisLines, type CrisisHours } from './consts'
import {
  clockFor,
  clockInZone,
  countryFromRegion,
  createSavedCountryMemory,
  directoryUrlFor,
  helpContentFor,
  openStateAt,
  readNeedHelpCountry,
  smsUrl,
  spokenDigits,
  telUrl,
  writeNeedHelpCountry,
  type ClockReading,
} from './needHelp'
import { needHelpCountryKey } from './sync'

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }

const fakeServices = (change: Partial<NeedHelpServices> = {}): NeedHelpServices => ({
  region: 'GB',
  platform: 'ios',
  // 12:00 in Tokyo on 30 November, whatever time zone the test machine is in.
  now: () => new Date(Date.UTC(2026, 10, 30, 3, 0)),
  openUrl: jest.fn(async () => undefined),
  canMakeCalls: jest.fn(async () => true),
  savedCountryNow: () => undefined,
  readSavedCountry: jest.fn(async () => null),
  saveCountry: jest.fn(async () => undefined),
  share: jest.fn(async () => undefined),
  copyText: jest.fn(async () => undefined),
  ...change,
})

type RenderOptions = Partial<NeedHelpServices> & { language?: string; showUnverified?: boolean; presentation?: 'pushed' | 'sheet'; isInsideCover?: boolean }

const renderHelp = async ({ language = 'en', showUnverified = true, presentation, isInsideCover, ...change }: RenderOptions = {}) => {
  const services = fakeServices(change)
  const onClose = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language })}>
        <NeedHelpScreen services={services} onClose={onClose} showUnverified={showUnverified} presentation={presentation} isInsideCover={isInsideCover} />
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

  it('production builds: every covered country gets its own emergency number(s), never 112 instead', () => {
    const expected: Record<string, string> = { AZ: '112', JP: '119', US: '911', GB: '999', IE: '112', CA: '911', AU: '000', IN: '112' }
    for (const country of crisisCountries) {
      const content = helpContentFor(country, { includeUnverified: false })
      // No line is verified yet, so every covered country gets the 5.1 layout in production.
      expect(content).toMatchObject({ kind: 'noVerifiedLine', country, emergency: expected[country] })
      expect(content.kind === 'noVerifiedLine' && content.directoryUrl).toBe(`https://findahelpline.com/countries/${country.toLowerCase()}`)
    }
    expect(helpContentFor('JP', { includeUnverified: false })).toMatchObject({ secondEmergency: { number: '110' } })
  })

  it('every verified entry says who verified it, when, and from which source', () => {
    for (const country of crisisCountries) {
      for (const line of crisisLines[country].lines) {
        expect(line.sourceUrl).toMatch(/^https:\/\//)
        if (line.verified) {
          expect(line.verifiedBy).toEqual(expect.any(String))
          expect(line.dateChecked).toEqual(expect.any(String))
        }
      }
    }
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

})

const at = (dayOfMonth: number, time: string): ClockReading => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return { dayOfMonth, minutes: hours * 60 + minutes, daysInMonth: 30 }
}

describe('opening hours', () => {
  // いのちの電話: 16:00-21:00 every day, and 08:00 on the 10th to 08:00 on the 11th.
  const inochi = crisisLines.JP.lines[2]?.hours as CrisisHours
  const dailyOnly: CrisisHours = { kind: 'daily', opens: '16:00', closes: '21:00', monthly: null }

  it('opens and closes every day', () => {
    expect(openStateAt(dailyOnly, at(30, '12:00'))).toEqual({ kind: 'closed', reopensAt: '16:00' })
    expect(openStateAt(dailyOnly, at(30, '16:00'))).toEqual({ kind: 'open', until: null })
    expect(openStateAt(dailyOnly, at(30, '21:00'))).toEqual({ kind: 'closed', reopensAt: '16:00' })
    expect(openStateAt({ kind: 'open24' }, null)).toEqual({ kind: 'open24' })
  })

  it('models the monthly window from 08:00 on the 10th to 08:00 on the 11th, across midnight', () => {
    expect(openStateAt(inochi, at(10, '12:00'))).toEqual({ kind: 'open', until: '08:00' })
    expect(openStateAt(inochi, at(10, '23:30'))).toEqual({ kind: 'open', until: '08:00' })
    expect(openStateAt(inochi, at(11, '07:00'))).toEqual({ kind: 'open', until: '08:00' })
    expect(openStateAt(inochi, at(11, '09:00'))).toEqual({ kind: 'closed', reopensAt: '16:00' })
    expect(openStateAt(inochi, at(10, '07:00'))).toEqual({ kind: 'closed', reopensAt: '08:00' })
    expect(openStateAt(inochi, at(9, '22:00'))).toEqual({ kind: 'closed', reopensAt: '08:00' })
    expect(openStateAt(inochi, at(12, '17:00'))).toEqual({ kind: 'open', until: null })
  })

  it('shows only the hours range when the country time is unknown', () => {
    expect(openStateAt(inochi, null)).toEqual({ kind: 'unknownTime' })
  })

  it("reads the time in the country's zone, not the phone's", () => {
    expect(clockInZone('Asia/Tokyo', new Date(Date.UTC(2026, 10, 10, 3, 0)))).toEqual({ dayOfMonth: 10, minutes: 12 * 60, daysInMonth: 30 })
    expect(clockFor('JP', 'GB', new Date(Date.UTC(2026, 10, 10, 23, 30)))).toMatchObject({ dayOfMonth: 11, minutes: 8 * 60 + 30 })
    expect(clockInZone('Not/AZone', new Date())).toBeNull()
  })

  it('uses the phone clock without a zone only when the phone is in that country', () => {
    const now = new Date(2026, 10, 30, 12, 0)
    expect(clockFor('US', 'US', now)).toEqual({ dayOfMonth: 30, minutes: 12 * 60, daysInMonth: 30 })
    expect(clockFor('US', 'GB', now)).toBeNull()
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

  it('T9 in a production build: the same layout, with no banner and no other number', async () => {
    await renderHelp({ region: 'AZ', language: 'az', showUnverified: false })
    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.debugBanner')).toBeNull()
    expect(screen.queryByTestId('needHelp.lines')).toBeNull()
    for (const number of azCandidates) expect(screen.queryByText(new RegExp(number.replace(/[ -]/g, '.')))).toBeNull()
  })

  it('Japan in a production build: 119 and 110, then someone you trust, then the directory; never 112', async () => {
    await renderHelp({ region: 'JP', showUnverified: false })
    expect(screen.getByTestId('needHelp.emergency.call').props.accessibilityLabel).toBe('Call 1 1 9')
    expect(screen.getByTestId('needHelp.emergency.second').props.accessibilityLabel).toBe('Call 1 1 0 (police)')
    const order = screen.getAllByTestId(/^needHelp\.(emergency\.call|emergency\.second|trust\.message|directory)$/).map((node) => node.props.testID as string)
    expect(order).toEqual(['needHelp.emergency.call', 'needHelp.emergency.second', 'needHelp.trust.message', 'needHelp.directory'])
    expect(screen.queryByText(/112/)).toBeNull()
  })

  it('switches to the no-calls state when the phone cannot open a tel: link', async () => {
    const openUrl = jest.fn(async (url: string) => {
      if (url.startsWith('tel:')) throw new Error('No dialler')
    })
    await renderHelp({ region: 'GB', openUrl })
    await fireEvent.press(screen.getByTestId('needHelp.emergency.call'))
    expect(await screen.findByTestId('needHelp.noCalls')).toBeTruthy()
    expect(screen.getByTestId('needHelp.emergency.number')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.line.0.call')).toBeNull()
  })

  it('switches to the no-calls state when a card cannot open an sms: link', async () => {
    const openUrl = jest.fn(async (url: string) => {
      if (url.startsWith('sms:')) throw new Error('No messages app')
    })
    await renderHelp({ region: 'GB', openUrl })
    await fireEvent.press(screen.getByTestId('needHelp.line.1.text'))
    expect(await screen.findByTestId('needHelp.noCalls')).toBeTruthy()
  })

  it('reads every number digit by digit', async () => {
    await renderHelp({ region: 'AZ' })
    expect(screen.getByTestId('needHelp.emergency.call').props.accessibilityLabel).toBe('Call 1 1 2')
    expect(screen.getByTestId('needHelp.emergency.text').props.accessibilityLabel).toBe("If you're in danger now, call 1 1 2.")
  })

  it('reads a crisis-line card as one group with its number digit by digit', async () => {
    await renderHelp({ region: 'GB' })
    expect(screen.getByLabelText('Samaritans, Free to call, Open 24 hours, 1 1 6 1 2 3')).toBeTruthy()
  })

  it('T8: region Japan with the app in English shows Japanese services marked "In Japanese", 119 and 110', async () => {
    await renderHelp({ region: 'JP' })
    expect(screen.getByText("If you're in danger now, call 119.")).toBeTruthy()
    expect(screen.getByTestId('needHelp.emergency.second')).toBeTruthy()
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
    expect(screen.getAllByText('In Japanese')).toHaveLength(3)
    // いのちの電話 is 16:00-21:00 Tokyo time; at noon in Tokyo it says when it opens again.
    expect(screen.getByText('Open again at 16:00')).toBeTruthy()
    expect(screen.getByText('Open longer on the 10th of each month')).toBeTruthy()
  })

  it('shows "Open until 08:00" inside the monthly window, in Tokyo time', async () => {
    // 12:00 on the 10th in Tokyo.
    await renderHelp({ region: 'JP', now: () => new Date(Date.UTC(2026, 11, 10, 3, 0)) })
    expect(screen.getByText('Open until 08:00')).toBeTruthy()
  })

  it('T10: a country not covered says "Call your local emergency number", dials 112 and links the directory', async () => {
    const { services } = await renderHelp({ region: 'DE' })
    expect(screen.getByText('Call your local emergency number.')).toBeTruthy()
    expect(screen.getByText('In many countries this is 112.')).toBeTruthy()
    expect(screen.getByLabelText('In many countries this is 1 1 2.')).toBeTruthy()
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

  describe('inside a cover (need-help.md 3 item 5, RF-133)', () => {
    const tapMessage = async () => {
      await fireEvent.press(screen.getByTestId('needHelp.trust.message'))
      await act(async () => undefined)
    }

    it.each(['en', 'az', 'ja'] as const)('%s, iPhone: Messages opens with exactly the share text and no recipient', async (language) => {
      const { services } = await renderHelp({ language, isInsideCover: true })
      await tapMessage()
      expect(services.share).not.toHaveBeenCalled()
      const url = jest.mocked(services.openUrl).mock.calls[0]![0]
      expect(url).toMatch(/^sms:&body=[\x21-\x7e]+$/)
      expect(decodeURIComponent(url.replace('sms:&body=', ''))).toBe(createI18n({ language }).t('help.trust.message'))
      expect(screen.queryByTestId('needHelp.trust.failed')).toBeNull()
    })

    it('Android keeps the share sheet: it opens above the cover', async () => {
      const { services } = await renderHelp({ platform: 'android', isInsideCover: true })
      await tapMessage()
      expect(services.share).toHaveBeenCalledTimes(1)
      expect(services.openUrl).not.toHaveBeenCalled()
    })

    it('Messages can not open: one line that is read out, and the Call buttons stay; the next tap removes it', async () => {
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
      const text = "Messages didn't open. Try calling someone you trust, or use another messaging app."
      const openUrl = jest.fn(async () => undefined).mockRejectedValueOnce(new Error('no app')).mockRejectedValueOnce(new Error('no app'))
      await renderHelp({ openUrl, isInsideCover: true })
      await tapMessage()
      expect(screen.getByTestId('needHelp.trust.failed')).toHaveTextContent(text)
      expect(within(screen.getByTestId('needHelp.trust')).getByTestId('needHelp.trust.failed')).toBeOnTheScreen()
      expect(screen.getByTestId('needHelp.emergency.call')).toBeOnTheScreen()
      expect(screen.getByTestId('needHelp.line.0.call')).toBeOnTheScreen()
      await tapMessage()
      expect(announce.mock.calls.filter(([said]) => said === text)).toHaveLength(2)
      await tapMessage()
      expect(screen.queryByTestId('needHelp.trust.failed')).toBeNull()
      announce.mockRestore()
    })

    it('a device that can not call still tries Messages', async () => {
      const { services } = await renderHelp({ canMakeCalls: jest.fn(async () => false), isInsideCover: true })
      await screen.findByTestId('needHelp.noCalls')
      await tapMessage()
      expect(services.openUrl).toHaveBeenCalledTimes(1)
    })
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
    expect(screen.getByTestId('needHelp.footer')).toHaveTextContent(`${appNames.en} is not a medical or emergency service.`)
    expect(screen.queryByText(/score/i)).toBeNull()
  })
})

// Team decision 11.1 and T14 (need-help.md; architecture 5.4.2 section 8a): "Change country" is kept on the phone, in
// secure storage under `tothe100.need-help-country.v1`, until the person picks another one or the phone's region.
// RF-55 (Halimat H-09): need-help.md 3 item 1 and 6 ("Phone can't make calls"), string 7.1 `help.noCalls.copy`.
describe('no-calls copy and the top bar (RF-55)', () => {
  const cannotCall = { canMakeCalls: jest.fn(async () => false) }

  it('shows "Copy number" under the emergency number and copies it when the phone cannot call', async () => {
    const { services } = await renderHelp({ region: 'GB', ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    const copy = screen.getByTestId('needHelp.emergency.copy')
    expect(copy.props.accessibilityRole).toBe('button')
    expect(copy.props.accessibilityLabel).toBe('Copy number, 9 9 9')
    expect(screen.getAllByText('Copy number').length).toBeGreaterThan(0)
    await fireEvent.press(copy)
    expect(services.copyText).toHaveBeenCalledWith('999')
  })

  it('copies the second emergency number too (Japan: 119 and 110)', async () => {
    const { services } = await renderHelp({ region: 'JP', showUnverified: false, ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    expect(screen.getByTestId('needHelp.emergency.secondCopy').props.accessibilityLabel).toBe('Copy number, 1 1 0')
    await fireEvent.press(screen.getByTestId('needHelp.emergency.secondCopy'))
    expect(services.copyText).toHaveBeenCalledWith('110')
  })

  it('puts "Copy number" on each crisis-line card where "Call" was, and copies that line\'s number', async () => {
    const { services } = await renderHelp({ region: 'GB', ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    expect(screen.queryByTestId('needHelp.line.0.call')).toBeNull()
    const copy = screen.getByTestId('needHelp.line.0.copy')
    expect(copy.props.accessibilityRole).toBe('button')
    expect(copy.props.accessibilityLabel).toBe('Copy number, Samaritans, 1 1 6 1 2 3')
    await fireEvent.press(copy)
    expect(services.copyText).toHaveBeenCalledWith('116 123')
  })

  it('has no "Copy number" while the phone can call', async () => {
    await renderHelp({ region: 'GB' })
    expect(screen.queryByTestId('needHelp.emergency.copy')).toBeNull()
    expect(screen.queryByTestId('needHelp.line.0.copy')).toBeNull()
    expect(screen.queryByText('Copy number')).toBeNull()
  })

  it('a failed copy leaves the screen as it is', async () => {
    const copyText = jest.fn(async () => Promise.reject(new Error('no clipboard')))
    await renderHelp({ region: 'GB', ...cannotCall, copyText })
    await screen.findByTestId('needHelp.noCalls')
    await fireEvent.press(screen.getByTestId('needHelp.emergency.copy'))
    await waitFor(() => expect(copyText).toHaveBeenCalled())
    expect(screen.getByTestId('needHelp.emergency.number')).toBeTruthy()
    expect(screen.getByTestId('needHelp.emergency.copy')).toBeTruthy()
  })

  // Dr. Fatima on RF-55: the system's own copy notice can't be relied on (iOS shows none; Android 12 and older usually
  // none), so a calm "Number copied" line goes under the tapped button and is announced.
  it('shows "Number copied" under the tapped button only after a successful copy, and announces it', async () => {
    // React Native's Jest setup already mocks it, so earlier tests' calls are cleared first.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    announce.mockClear()
    await renderHelp({ region: 'GB', ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    expect(screen.queryByText('Number copied')).toBeNull()
    await fireEvent.press(screen.getByTestId('needHelp.emergency.copy'))
    expect(await screen.findByTestId('needHelp.emergency.copy.copied')).toHaveTextContent('Number copied')
    expect(screen.getAllByText('Number copied')).toHaveLength(1)
    expect(announce).toHaveBeenCalledWith('Number copied')
    announce.mockRestore()
  })

  it('moves "Number copied" under the newly tapped button on a second copy', async () => {
    await renderHelp({ region: 'GB', ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    await fireEvent.press(screen.getByTestId('needHelp.emergency.copy'))
    await screen.findByTestId('needHelp.emergency.copy.copied')
    await fireEvent.press(screen.getByTestId('needHelp.line.0.copy'))
    expect(await screen.findByTestId('needHelp.line.0.copy.copied')).toHaveTextContent('Number copied')
    expect(screen.queryByTestId('needHelp.emergency.copy.copied')).toBeNull()
    expect(screen.getAllByText('Number copied')).toHaveLength(1)
  })

  it('shows no "Number copied" and announces nothing after a failed copy', async () => {
    // React Native's Jest setup already mocks it, so earlier tests' calls are cleared first.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined)
    announce.mockClear()
    const copyText = jest.fn(async () => Promise.reject(new Error('no clipboard')))
    await renderHelp({ region: 'GB', ...cannotCall, copyText })
    await screen.findByTestId('needHelp.noCalls')
    await fireEvent.press(screen.getByTestId('needHelp.emergency.copy'))
    await waitFor(() => expect(copyText).toHaveBeenCalled())
    expect(screen.queryByText('Number copied')).toBeNull()
    expect(announce).not.toHaveBeenCalledWith('Number copied')
    announce.mockRestore()
  })

  // 18 Dec follow-up (Seima, Halimat): "Call 110 (police)" above a number with no Call button read like a dead button,
  // so the no-calls label is `help.emergency.policeLabel`. Screen readers hear the number digit by digit.
  it('labels the second emergency number "Police: 110" when the phone cannot call (Japan 110)', async () => {
    await renderHelp({ region: 'JP', showUnverified: false, ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    const label = screen.getByTestId('needHelp.emergency.secondLabel')
    expect(label).toHaveTextContent('Police: 110')
    expect(label.props.accessibilityLabel).toBe('Police: 1 1 0')
    expect(screen.queryByText(/Call 110/)).toBeNull()
    const order = screen.getAllByTestId(/^needHelp\.emergency\.(number|secondLabel|secondNumber)$/).map((node) => node.props.testID as string)
    expect(order).toEqual(['needHelp.emergency.number', 'needHelp.emergency.secondLabel', 'needHelp.emergency.secondNumber'])
  })

  it('in Japanese the no-calls label is 「警察：110番」 and screen readers hear the digits, never 「百十」', async () => {
    await renderHelp({ region: 'JP', language: 'ja', showUnverified: false, ...cannotCall })
    await screen.findByTestId('needHelp.noCalls')
    const label = screen.getByTestId('needHelp.emergency.secondLabel')
    expect(label).toHaveTextContent('警察：110番')
    expect(label.props.accessibilityLabel).toBe('警察：1 1 0番')
  })

  it('keeps "Call 110 (police)" as the second Call button while the phone can call, with no police label', async () => {
    await renderHelp({ region: 'JP', showUnverified: false })
    const second = screen.getByTestId('needHelp.emergency.second')
    expect(second.props.accessibilityLabel).toBe('Call 1 1 0 (police)')
    expect(screen.getByText('Call 110 (police)')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.emergency.secondLabel')).toBeNull()
    expect(screen.queryByText(/Police: /)).toBeNull()
  })

  it('shows a back arrow, labelled "Back", when the screen is pushed from a link', async () => {
    const { onClose } = await renderHelp({ presentation: 'pushed' })
    expect(screen.queryByTestId('needHelp.close')).toBeNull()
    const back = screen.getByTestId('needHelp.back')
    expect(back.props.accessibilityRole).toBe('button')
    expect(back.props.accessibilityLabel).toBe('Back')
    await fireEvent.press(back)
    expect(onClose).toHaveBeenCalled()
  })

  it('keeps the close ✕ for the sheet and the lock-screen overlay', async () => {
    await renderHelp({ presentation: 'sheet' })
    expect(screen.queryByTestId('needHelp.back')).toBeNull()
    expect(screen.getByTestId('needHelp.close').props.accessibilityLabel).toBe('Close')
  })
})

describe('the saved country (11.1, T14)', () => {
  const memoryStore = (entries: Array<[string, string]> = []) => {
    const secure = new Map(entries)
    return {
      secure,
      getItem: async (key: string) => secure.get(key) ?? null,
      setItem: async (key: string, value: string) => void secure.set(key, value),
      removeItem: async (key: string) => void secure.delete(key),
    }
  }

  it('uses the key Hirao set', () => {
    expect(needHelpCountryKey).toBe('tothe100.need-help-country.v1')
  })

  it('saves a country code and reads it back', async () => {
    const store = memoryStore()
    await writeNeedHelpCountry(store, 'JP')
    expect(store.secure.get(needHelpCountryKey)).toBe('JP')
    expect(await readNeedHelpCountry(store)).toBe('JP')
  })

  it('"Use my phone\'s region" (null) removes the key, which reads as nothing saved', async () => {
    const store = memoryStore([[needHelpCountryKey, 'AZ']])
    await writeNeedHelpCountry(store, null)
    expect(store.secure.has(needHelpCountryKey)).toBe(false)
    expect(await readNeedHelpCountry(store)).toBeNull()
  })

  it.each(['', 'az', 'AZE', 'Azerbaijan', '12', ' AZ'])('an invalid stored value (%j) counts as missing', async (stored) => {
    expect(await readNeedHelpCountry(memoryStore([[needHelpCountryKey, stored]]))).toBeNull()
  })

  it('never stores an invalid code', async () => {
    const store = memoryStore([[needHelpCountryKey, 'AZ']])
    await writeNeedHelpCountry(store, 'japan')
    expect(store.secure.has(needHelpCountryKey)).toBe(false)
  })

  it('opens on the saved country instead of the phone region', async () => {
    await renderHelp({ region: 'GB', savedCountryNow: () => 'JP' })
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
    expect(screen.queryByText('Samaritans')).toBeNull()
  })

  it('with nothing saved, opens on the phone region', async () => {
    const { services } = await renderHelp({ region: 'GB' })
    await waitFor(() => expect(services.readSavedCountry).toHaveBeenCalled())
    expect(screen.getByText('Samaritans')).toBeTruthy()
  })

  it('a store that cannot be read falls back to the phone region', async () => {
    const { services } = await renderHelp({ region: 'GB', readSavedCountry: jest.fn(async () => Promise.reject(new Error('keychain'))) })
    await waitFor(() => expect(services.readSavedCountry).toHaveBeenCalled())
    expect(screen.getByText('Samaritans')).toBeTruthy()
  })

  it('saves the picked country, and "Use my phone\'s region" goes back to the region and forgets it', async () => {
    const { services } = await renderHelp({ region: 'GB' })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.jp'))
    expect(services.saveCountry).toHaveBeenLastCalledWith('JP')
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
    expect(screen.queryByText('Samaritans')).toBeNull()

    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    expect(screen.getByText("Use my phone's region (United Kingdom)")).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.country.option.phoneRegion'))
    expect(services.saveCountry).toHaveBeenLastCalledWith(null)
    expect(screen.getByText('Samaritans')).toBeTruthy()
  })

  it('"Another country" saves ZZ and shows the fallback with the "another country" line', async () => {
    const { services } = await renderHelp({ region: 'GB' })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.other'))
    expect(services.saveCountry).toHaveBeenLastCalledWith('ZZ')
    expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
    expect(screen.getByTestId('needHelp.country.otherShowing')).toHaveTextContent(/You chose another country, so this page shows general help\./)
  })

  it('a failed save still shows the picked country', async () => {
    await renderHelp({ region: 'GB', saveCountry: jest.fn(async () => Promise.reject(new Error('keychain'))) })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.az'))
    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()
  })

  it('a pick made before the saved country arrives is not overwritten by it', async () => {
    let answer: (value: string | null) => void = () => undefined
    const readSavedCountry = jest.fn(
      () =>
        new Promise<string | null>((resolve) => {
          answer = resolve
        }),
    )
    await renderHelp({ region: 'GB', readSavedCountry })
    // Screen-reader focus is still held (up to 300 ms) while the read is pending; a tap works all the same.
    await fireEvent.press(screen.getByTestId('needHelp.country.change', { includeHiddenElements: true }))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.az', { includeHiddenElements: true }))
    await act(async () => {
      answer('JP')
    })
    expect(screen.getByTestId('needHelp.state.noVerifiedLine')).toBeTruthy()
    expect(screen.queryByText('よりそいホットライン')).toBeNull()
  })
})

// Founder, 3 Dec: "Another country" is remembered as ZZ; the saved country is in memory from app start, so the screen
// has it on its first frame, and an open never switches country by itself. Hirao (EF4): ZZ is never a crisis country.
describe('ZZ and the saved country in memory (founder, 3 Dec)', () => {
  const memoryStore = (entries: Array<[string, string]> = []) => {
    const secure = new Map(entries)
    return {
      secure,
      getItem: async (key: string) => secure.get(key) ?? null,
      setItem: async (key: string, value: string) => void secure.set(key, value),
      removeItem: async (key: string) => void secure.delete(key),
    }
  }

  // The app's wiring: one memory over secure storage, with the synchronous read (needHelpServices.ts).
  const memoryServices = (store: ReturnType<typeof memoryStore>, region: string | null = 'GB'): Partial<NeedHelpServices> => {
    const memory = createSavedCountryMemory(store, (key) => store.secure.get(key) ?? null)
    return { region, savedCountryNow: memory.now, readSavedCountry: jest.fn(memory.read), saveCountry: jest.fn(memory.save) }
  }

  describe('rules', () => {
    it('ZZ is a valid saved value and is not a crisis country: 3.1 fallback with the general directory', async () => {
      expect(await readNeedHelpCountry(memoryStore([[needHelpCountryKey, 'ZZ']]))).toBe('ZZ')
      expect(helpContentFor('ZZ', { includeUnverified: true })).toEqual({ kind: 'notCovered', emergency: '112', directoryUrl: 'https://findahelpline.com/' })
      expect(directoryUrlFor('ZZ')).toBe('https://findahelpline.com/')
      expect(directoryUrlFor('DE')).toBe('https://findahelpline.com/countries/de')
    })

    it('a phone that reports region ZZ (no region set) leads to the fallback, like no region', () => {
      expect(countryFromRegion('ZZ')).toBeNull()
      expect(countryFromRegion('zz')).toBeNull()
      expect(countryFromRegion(null)).toBeNull()
      expect(countryFromRegion('gb')).toBe('GB')
    })

    it('memory: the synchronous read fills it once; a save and forget update it', async () => {
      const store = memoryStore([[needHelpCountryKey, 'JP']])
      const readNow = jest.fn((key: string) => store.secure.get(key) ?? null)
      const memory = createSavedCountryMemory(store, readNow)
      expect(memory.now()).toBe('JP')
      expect(memory.now()).toBe('JP')
      expect(readNow).toHaveBeenCalledTimes(1)
      await memory.save('ZZ')
      expect(memory.now()).toBe('ZZ')
      expect(store.secure.get(needHelpCountryKey)).toBe('ZZ')
      memory.forget()
      expect(memory.now()).toBeNull()
    })

    it('memory: a failed synchronous read stays unknown and the async read fills it; an invalid value is null', async () => {
      const store = memoryStore([[needHelpCountryKey, 'AZ']])
      const memory = createSavedCountryMemory(store, () => {
        throw new Error('keychain')
      })
      expect(memory.now()).toBeUndefined()
      expect(await memory.read()).toBe('AZ')
      expect(memory.now()).toBe('AZ')
      expect(createSavedCountryMemory(memoryStore([[needHelpCountryKey, 'japan']]), () => 'japan').now()).toBeNull()
    })
  })

  it('first frame: a saved country in memory shows at once, without the async read', async () => {
    const store = memoryStore([[needHelpCountryKey, 'JP']])
    const change = memoryServices(store)
    const { services } = await renderHelp(change)
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
    expect(screen.queryByText('Samaritans')).toBeNull()
    expect(services.readSavedCountry).not.toHaveBeenCalled()
  })

  it('ZZ: saved with "Another country", shown on every reopen and after a restart, until "Use my phone\'s region"', async () => {
    const store = memoryStore()
    const change = memoryServices(store)
    await renderHelp(change)
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.other'))
    expect(store.secure.get(needHelpCountryKey)).toBe('ZZ')
    await screen.unmount()

    // Reopen in the same app run.
    await renderHelp(change)
    expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
    expect(screen.getByTestId('needHelp.country.otherShowing')).toBeTruthy()
    await screen.unmount()

    // Restart: a new memory over the same secure storage.
    const { services } = await renderHelp(memoryServices(store))
    expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
    expect(screen.getByTestId('needHelp.country.otherShowing')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.directory'))
    expect(services.openUrl).toHaveBeenCalledWith('https://findahelpline.com/')

    // Both ways out, under the directory button; "Use my phone's region (United Kingdom)" clears it.
    expect(screen.getByTestId('needHelp.country.change')).toBeTruthy()
    expect(screen.getByText("Use my phone's region (United Kingdom)")).toBeTruthy()
    await fireEvent.press(screen.getByTestId('needHelp.country.otherShowing.useRegion'))
    expect(store.secure.has(needHelpCountryKey)).toBe(false)
    expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
    expect(screen.getByText('Samaritans')).toBeTruthy()
  })

  it('ZZ from "Change country" can be replaced by a listed country', async () => {
    const store = memoryStore([[needHelpCountryKey, 'ZZ']])
    await renderHelp(memoryServices(store))
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    await fireEvent.press(screen.getByTestId('needHelp.country.option.jp'))
    expect(store.secure.get(needHelpCountryKey)).toBe('JP')
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
  })

  it('a phone region of ZZ shows the fallback without the "another country" line', async () => {
    const { services } = await renderHelp({ region: 'ZZ' })
    expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
    expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
    await fireEvent.press(screen.getByTestId('needHelp.directory'))
    expect(services.openUrl).toHaveBeenCalledWith('https://findahelpline.com/')
  })

  it('a failed read with an unknown region shows the 3.1 fallback, never a blank screen', async () => {
    const { services } = await renderHelp({ region: null, readSavedCountry: jest.fn(async () => Promise.reject(new Error('keychain'))) })
    await waitFor(() => expect(services.readSavedCountry).toHaveBeenCalled())
    expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
    expect(screen.getByTestId('needHelp.emergency.call')).toBeTruthy()
  })

  // need-help.md 3.1 step 2, section 6 and T14 (d): a saved value that can't be read as a choice counts as nothing saved.
  describe('an unreadable or invalid saved value (T14 (d))', () => {
    const invalidValues = ['X1', 'usa', '', 'jp', 'XX', 'DE', '{"country":"JP"}', '\u0000\u00ff garbage']

    it.each(invalidValues)('%j with the phone region covered: the phone region\'s list, without the "another country" line', async (stored) => {
      await renderHelp(memoryServices(memoryStore([[needHelpCountryKey, stored]]), 'GB'))
      expect(screen.getByTestId('needHelp.state.lines')).toBeTruthy()
      expect(screen.getByText('Samaritans')).toBeTruthy()
      expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
      expect(screen.getByTestId('needHelp.emergency.call')).toBeTruthy()
    })

    it.each(invalidValues)('%j with the phone region unknown: the 3.1 fallback without the "another country" line', async (stored) => {
      await renderHelp(memoryServices(memoryStore([[needHelpCountryKey, stored]]), null))
      expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
      expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
      expect(screen.getByTestId('needHelp.emergency.call')).toBeTruthy()
    })

    it('read later by the async read (the synchronous read failed): still the phone region, on this open and the next', async () => {
      const store = memoryStore([[needHelpCountryKey, 'X1']])
      const memory = createSavedCountryMemory(store, () => {
        throw new Error('keychain busy')
      })
      const change: Partial<NeedHelpServices> = { region: 'GB', savedCountryNow: memory.now, readSavedCountry: jest.fn(memory.read), saveCountry: jest.fn(memory.save) }
      await renderHelp(change)
      await waitFor(() => expect(memory.now()).toBeNull())
      expect(screen.getByText('Samaritans')).toBeTruthy()
      await screen.unmount()

      await renderHelp(change)
      expect(screen.getByText('Samaritans')).toBeTruthy()
      expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
    })

    it('a storage error on both reads with the region unknown: the 3.1 fallback, never a blank screen or an error', async () => {
      const memory = createSavedCountryMemory(
        {
          ...memoryStore(),
          getItem: async () => Promise.reject(new Error('keychain')),
        },
        () => {
          throw new Error('keychain')
        },
      )
      await renderHelp({ region: null, savedCountryNow: memory.now, readSavedCountry: jest.fn(memory.read) })
      await act(async () => undefined)
      expect(screen.getByTestId('needHelp.state.notCovered')).toBeTruthy()
      expect(screen.queryByTestId('needHelp.country.otherShowing')).toBeNull()
      expect(screen.getByTestId('needHelp.emergency.call')).toBeTruthy()
    })

    it('only a covered country or ZZ counts as saved, and only those are ever written', async () => {
      expect(await readNeedHelpCountry(memoryStore([[needHelpCountryKey, 'XX']]))).toBeNull()
      expect(await readNeedHelpCountry(memoryStore([[needHelpCountryKey, 'AZ']]))).toBe('AZ')
      const store = memoryStore([[needHelpCountryKey, 'AZ']])
      await writeNeedHelpCountry(store, 'XX')
      expect(store.secure.has(needHelpCountryKey)).toBe(false)
    })
  })

  // need-help.md 3.1 "Read once, never switch under a thumb", T14 (e); Hirao's #171 review.
  it('a late saved value does not change this open; the next open shows it', async () => {
    const store = memoryStore([[needHelpCountryKey, 'JP']])
    // The synchronous read fails, so memory is unknown at the first open and the async read fills it.
    const memory = createSavedCountryMemory(store, () => {
      throw new Error('keychain busy')
    })
    const change: Partial<NeedHelpServices> = { region: 'GB', savedCountryNow: memory.now, readSavedCountry: jest.fn(memory.read), saveCountry: jest.fn(memory.save) }
    const { services } = await renderHelp(change)
    await waitFor(() => expect(memory.now()).toBe('JP'))
    await act(async () => undefined)

    // This open stays on the region it drew first; the Call button is enabled and calls that number.
    expect(screen.getByText('Samaritans')).toBeTruthy()
    expect(screen.queryByText('よりそいホットライン')).toBeNull()
    expect(screen.getByTestId('needHelp.emergency.call')).not.toBeDisabled()
    await fireEvent.press(screen.getByTestId('needHelp.emergency.call'))
    expect(services.openUrl).toHaveBeenCalledWith('tel:999')
    await screen.unmount()

    await renderHelp(change)
    expect(screen.getByText('よりそいホットライン')).toBeTruthy()
  })

  // Hirao's #171 review: only the one line sits above the emergency button; the links are under the directory.
  it('with ZZ saved, nothing but the one line is added above the emergency button (360x800, default text)', async () => {
    // Every text and test ID drawn before the emergency button, in order.
    const above = (): string[] => {
      const items: string[] = []
      let reached = false
      const walk = (node: unknown): void => {
        if (reached || node === null || node === undefined) return
        if (typeof node === 'string') {
          items.push(node)
          return
        }
        if (Array.isArray(node)) {
          node.forEach(walk)
          return
        }
        const element = node as { props: { testID?: string }; children: unknown[] | null }
        if (element.props.testID === 'needHelp.emergency.call') {
          reached = true
          return
        }
        if (element.props.testID) items.push(`#${element.props.testID}`)
        walk(element.children)
      }
      walk(screen.toJSON())
      return items
    }

    await renderHelp({ region: null, savedCountryNow: () => null })
    const withoutZz = above()
    await screen.unmount()
    await renderHelp({ region: null, savedCountryNow: () => 'ZZ' })
    const withZz = above()

    expect(withZz.filter((item) => !withoutZz.includes(item))).toEqual([
      '#needHelp.country.otherShowing',
      'You chose another country, so this page shows general help.',
    ])
    expect(withoutZz.every((item) => withZz.includes(item))).toBe(true)
    expect(withZz).not.toContain('#needHelp.country.change')
    expect(withZz).not.toContain('#needHelp.country.otherShowing.useRegion')

    // The two links come directly after the directory button (before "Talk to someone you trust"), and the bottom
    // "Change country" is not drawn again.
    const ids = JSON.stringify(screen.toJSON())
      .match(/"testID":"[^"]+"/g)
      ?.map((match) => match.slice(10, -1)) ?? []
    const at = (id: string) => ids.indexOf(id)
    expect(at('needHelp.directory')).toBeGreaterThan(at('needHelp.emergency.call'))
    expect(at('needHelp.country.otherShowing.links')).toBeGreaterThan(at('needHelp.directory'))
    expect(at('needHelp.country.otherShowing.links')).toBeLessThan(at('needHelp.trust'))
    expect(ids.filter((id) => id === 'needHelp.country.change')).toHaveLength(1)
  })

  it('"Use my phone\'s region" has no brackets when the region is unknown, and names a region off the list', async () => {
    await renderHelp({ region: null })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    expect(screen.getByTestId('needHelp.country.option.phoneRegion')).toHaveTextContent("Use my phone's region")
    await screen.unmount()

    await renderHelp({ region: 'DE' })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    expect(screen.getByTestId('needHelp.country.option.phoneRegion')).toHaveTextContent("Use my phone's region (Germany)")
  })

  it('reads the label in Japanese with the full-width brackets', async () => {
    await renderHelp({ region: 'JP', language: 'ja' })
    await fireEvent.press(screen.getByTestId('needHelp.country.change'))
    expect(screen.getByTestId('needHelp.country.option.phoneRegion')).toHaveTextContent('スマートフォンの地域設定を使う（日本）')
  })
})
