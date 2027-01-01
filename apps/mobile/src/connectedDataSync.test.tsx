import { act, fireEvent, screen } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import { readHealthEraseCount } from '@tothe100/platform-storage'
import { Stack } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { I18nextProvider } from 'react-i18next'
import { AppState, Text, type AppStateStatus } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import ConnectedDataRoute from './app/connected-data/index'
import { OnboardingProvider } from './components'
import { deletingLineDelayMs } from './consts'
import { openOnboardingRepository } from './healthConsent'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createAccountServer, createSwitchableAuth } from './healthEraseTakeOverTestHarness'
import { createFlooredHealthAdapter } from './healthImportFloor'
import { createHealthPhone } from './healthPhoneTestHarness'
import { emptyAnswers, serializeAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFakeServices, safeAreaMetrics } from './onboardingTestHarness'
import { createAppSync } from './sync'
import { openTestDatabase } from './sync/testDatabase'

// Connected data with the app's own sync, database and delete protection (docs/design/connected-data.md 3 and 4, cases 7,
// 9 and 10): offline just after opening, and a health erase here or on another phone while the page is open. Only Health
// and the server are stand-ins.

jest.mock('expo-secure-store', () => ({}))

const openedAt = new Date(2026, 11, 12, 15, 0)
let now = openedAt
let ids = 0
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

let appStateListeners = new Set<(state: AppStateStatus) => void>()
const opened: { stop: () => void }[] = []
beforeAll(async () => {
  await (await openTestDatabase()).close()
})
beforeEach(() => {
  now = openedAt
  appStateListeners = new Set()
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    const changed = listener as (state: AppStateStatus) => void
    appStateListeners.add(changed)
    return { remove: () => void appStateListeners.delete(changed) }
  })
})
afterEach(() => {
  opened.splice(0).forEach((sync) => sync.stop())
  jest.restoreAllMocks()
})

const settle = async () => {
  for (let round = 0; round < 3; round += 1) await act(async () => void (await jest.advanceTimersByTimeAsync(100)))
}
const comeBack = async () => {
  await act(async () => [...appStateListeners].forEach((listener) => listener('active')))
  await settle()
}
const isShown = (testID: string) => screen.queryByTestId(testID) !== null
const steps = () => screen.getByTestId('connectedData.item.steps')

type Options = { isSignedIn?: boolean; isOffline?: boolean; days?: readonly string[] }

const start = async ({ isSignedIn = true, isOffline = false, days = ['2026-12-10'] }: Options = {}) => {
  const db = await openTestDatabase()
  const server = createAccountServer()
  if (isOffline) server.cutOff('health_erase_status')
  const hasHealthConsent = () => openOnboardingRepository(db).hasHealthConsent()
  const sync = await createAppSync({
    db,
    backend: { auth: createSwitchableAuth(isSignedIn ? 'user-1' : null), rpc: server.rpc },
    hasHealthConsent,
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => now,
  })
  opened.push(sync)
  await openOnboardingRepository(db).saveState({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, healthConnection: 'requested' }),
    completedAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  })
  await storeHealthDecision(db)
  const phone = createHealthPhone('ios')
  const found = { days }
  const reading = { isStuck: false }
  const importFloor = () => (reading.isStuck ? new Promise<never>(() => undefined) : sync.healthImportFloor())
  const readSteps = jest.fn(async (range: { dateKeys: readonly string[] }) => range.dateKeys.map((date) => ({ date, steps: found.days.includes(date) ? 9000 : null })))
  const adapter = { ...phone.adapter, readDailySteps: readSteps, readSleepSegments: async () => [] }
  // As `createAppOnboardingServices` puts them together.
  const services = createFakeServices({ now: () => now, healthAdapter: createFlooredHealthAdapter(adapter, importFloor, hasHealthConsent), healthReader: (isWanted) => createFlooredHealthAdapter(adapter, importFloor, hasHealthConsent, isWanted), healthImportFloor: importFloor })
  const openStore = async () =>
    createOnboardingStore(openOnboardingRepository(db), {
      now: () => now,
      newId,
      region: 'GB',
      language: () => 'en',
      onHealthConsentChanged: (listener) => {
        const unsubscribes = [sync.onHealthConsentChanged(listener), sync.onHealthErased(listener)]
        return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
      },
      readHealthEraseCount: () => readHealthEraseCount(db),
    })
  const i18n = createI18n({ language: 'en' })
  await renderRouter(
    {
      _layout: () => (
        <SafeAreaProvider initialMetrics={safeAreaMetrics}>
          <I18nextProvider i18n={i18n}>
            <OnboardingProvider openStore={openStore} services={services}>
              <Stack screenOptions={{ headerShown: false }} />
            </OnboardingProvider>
          </I18nextProvider>
        </SafeAreaProvider>
      ),
      me: () => <Text>me</Text>,
      'connected-data/index': ConnectedDataRoute,
    },
    { initialUrl: '/connected-data' },
  )
  await settle()
  return { sync, server, found, reading, readSteps }
}

describe('offline', () => {
  it('signed in, just opened: "couldn\'t be loaded" and Health is not read; online, "Try again" shows the rows, which stay offline', async () => {
    const { server, readSteps } = await start({ isOffline: true })
    expect(isShown('connectedData.state.error')).toBe(true)
    expect(isShown('connectedData.item.steps')).toBe(false)
    expect(readSteps).not.toHaveBeenCalled()
    server.reconnect()
    await fireEvent.press(screen.getByTestId('connectedData.tryAgain'))
    await settle()
    expect(steps()).toHaveTextContent('StepsLatest data: 10 December')
    server.cutOff('health_erase_status')
    await comeBack()
    expect(steps()).toHaveTextContent('StepsLatest data: 10 December')
  })

  it('without an account: the rows at once', async () => {
    await start({ isSignedIn: false, isOffline: true })
    expect(steps()).toHaveTextContent('StepsLatest data: 10 December')
  })
})

describe('"Delete my health information" while the page is open', () => {
  it('on another phone: the older day goes by itself, without "No data found"; a day after it shows', async () => {
    const { sync, server, found } = await start()
    expect(steps()).toHaveTextContent('StepsLatest data: 10 December')
    server.eraseFromAnotherPhone(new Date(2026, 11, 11, 9, 0).toISOString())
    await act(async () => void (await sync.syncNow()))
    await settle()
    expect(steps()).toHaveTextContent('StepsNothing has arrived yet.')
    expect(screen.getByTestId('connectedData.item.sleep')).toHaveTextContent('SleepNothing has arrived yet.')
    // The day this phone heard of it is skipped whole; the next day counts.
    now = new Date(2026, 11, 13, 9, 0)
    found.days = ['2026-12-10', '2026-12-13']
    await comeBack()
    expect(steps()).toHaveTextContent('StepsLatest data: today')
  })

  it('the older day goes before the new reading is there, also when that never ends', async () => {
    const { sync, server, reading } = await start()
    expect(steps()).toHaveTextContent('StepsLatest data: 10 December')
    reading.isStuck = true
    server.eraseFromAnotherPhone(new Date(2026, 11, 11, 9, 0).toISOString())
    await act(async () => void (await sync.syncNow()))
    await settle()
    expect(screen.queryByText(/Latest data/)).toBeNull()
    await act(async () => void (await jest.advanceTimersByTimeAsync(deletingLineDelayMs)))
    expect(isShown('connectedData.state.loading')).toBe(true)
  })

  it.each([true, false])('on this phone, online: %s: the older day goes', async (isOnline) => {
    const { sync, server } = await start()
    if (!isOnline) server.cutOff('erase_my_health_data', 'health_erase_status')
    await act(async () => void (await sync.deleteHealthData()))
    await settle()
    expect(screen.queryByText(/Latest data|No data found/)).toBeNull()
    await comeBack()
    expect(screen.queryByText(/Latest data|No data found/)).toBeNull()
  })
})
