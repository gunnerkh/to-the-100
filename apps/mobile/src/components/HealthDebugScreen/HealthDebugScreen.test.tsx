import { fireEvent, render, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import type { HealthAdapter, HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'
import { I18nextProvider } from 'react-i18next'
import { Linking, Share } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { HealthDebugScreen } from './HealthDebugScreen'

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
}

const granted: HealthPermissionStatus = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] }

const createFakeAdapter = (permission: HealthPermissionStatus, platform: HealthPlatform = 'android'): HealthAdapter => ({
  platform,
  getPermissionStatus: jest.fn(async () => permission),
  requestPermissions: jest.fn(async () => granted),
  readDailySteps: jest.fn(async (range) => range.dateKeys.map((date) => ({ date, steps: 6000 }))),
  readSleepSegments: jest.fn(async () => []),
  readDataSources: jest.fn(async () => ({
    steps: [{ id: 'com.sec.android.app.shealth', name: 'Samsung Health', isBuiltInDevice: false }],
    sleep: [],
  })),
  readWorkouts: jest.fn(async () => []),
  canReadWorkouts: jest.fn(async () => null),
  canReadWeights: jest.fn(async () => null),
  readWeights: jest.fn(async () => []),
  canReadBloodPressure: jest.fn(async () => null),
  readBloodPressure: jest.fn(async () => []),
  readProfileDetails: jest.fn(async () => ({ birthYear: null, sex: null, heightCm: null, wheelchair: null })),
  openSettings: jest.fn(async () => undefined),
})

const renderScreen = async (adapter: HealthAdapter, language = 'en') =>
  render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language })}>
        <HealthDebugScreen adapter={adapter} timeZone="Asia/Tokyo" meta={{ osVersion: 'android 34', appVersion: '0.1.0' }} />
      </I18nextProvider>
    </SafeAreaProvider>,
  )

afterEach(() => {
  jest.restoreAllMocks()
})

describe('HealthDebugScreen', () => {
  it('shows a loading state, then coverage, sources and the time zone', async () => {
    await renderScreen(createFakeAdapter(granted))

    expect(await screen.findByText('Days with any steps: 30 of 30 (100%)')).toBeOnTheScreen()
    expect(screen.getByText('Nights with sleep: 0 of 30 (0%)')).toBeOnTheScreen()
    expect(screen.getByText('Samsung Health (com.sec.android.app.shealth)')).toBeOnTheScreen()
    expect(screen.getByText('Time zone: Asia/Tokyo')).toBeOnTheScreen()
    expect(screen.getByText('Connected')).toBeOnTheScreen()
  })

  it('shares the summary from the share sheet', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    await renderScreen(createFakeAdapter(granted))

    await fireEvent.press(await screen.findByRole('button', { name: 'Share summary' }))

    expect(shareSpy).toHaveBeenCalledTimes(1)
    const message = shareSpy.mock.calls[0]?.[0].message ?? ''
    expect(message).toContain('Days with any steps: 30 of 30 (100%)')
    expect(message).not.toContain('6,000')
  })

  it('asks for access when it can, then reads again', async () => {
    const adapter = createFakeAdapter({ state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] })
    await renderScreen(adapter)
    const connect = await screen.findByRole('button', { name: 'Connect health data' })
    jest.mocked(adapter.getPermissionStatus).mockResolvedValue(granted)

    await fireEvent.press(connect)

    expect(adapter.requestPermissions).toHaveBeenCalledTimes(1)
    await screen.findByText('Days with any steps: 30 of 30 (100%)')
    expect(adapter.getPermissionStatus).toHaveBeenCalledTimes(2)
  })

  it('sends the user to settings when the system sheet will not show again', async () => {
    const adapter = createFakeAdapter({ state: 'deniedOrUnknown', canRequest: false, grantedDataTypes: [] }, 'ios')
    // iOS returns nothing when access is off; any data would prove access and show "Connected".
    jest.mocked(adapter.readDailySteps).mockImplementation(async (range) => range.dateKeys.map((date) => ({ date, steps: null })))
    await renderScreen(adapter)

    await fireEvent.press(await screen.findByRole('button', { name: 'Open settings' }))
    expect(screen.getByText('Not connected, or nothing recorded yet')).toBeOnTheScreen()

    expect(adapter.openSettings).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Connect health data' })).toBeNull()
  })

  it('offers the Play Store when Health Connect is not installed, without reading data', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    const adapter = createFakeAdapter({ state: 'notInstalled', canRequest: false, grantedDataTypes: [] })
    await renderScreen(adapter)

    await fireEvent.press(await screen.findByRole('button', { name: 'Install Health Connect' }))

    expect(openUrl).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata')
    expect(adapter.readDailySteps).not.toHaveBeenCalled()
    expect(screen.getByText('Health Connect is not installed')).toBeOnTheScreen()
  })

  it('explains an unsupported phone in text, not only colour', async () => {
    await renderScreen(createFakeAdapter({ state: 'unsupported', canRequest: false, grantedDataTypes: [] }))

    expect(await screen.findByText('Not available on this phone')).toBeOnTheScreen()
  })

  it('shows an error with a retry that reads again', async () => {
    const adapter = createFakeAdapter(granted)
    jest.mocked(adapter.readDailySteps).mockRejectedValueOnce(new Error('read failed'))
    await renderScreen(adapter)

    await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Days with any steps: 30 of 30 (100%)')).toBeOnTheScreen()
  })

  it('shows two actions when connected: share (primary) and read again', async () => {
    await renderScreen(createFakeAdapter(granted))

    await screen.findByRole('button', { name: 'Share summary' })
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Read again' })).toBeOnTheScreen()
  })

  it.each([
    ['az', 'Sağlamlıq məlumatlarının yoxlanışı'],
    ['ja', 'ヘルスデータの確認'],
  ])('is translated in %s', async (language, title) => {
    await renderScreen(createFakeAdapter(granted), language)

    expect(await screen.findByRole('header', { name: title })).toBeOnTheScreen()
  })
})
