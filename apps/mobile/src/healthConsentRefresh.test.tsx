import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { createI18n } from '@tothe100/core-i18n'
import {
  createCheckInRepository,
  createFoodDayRepository,
  healthSaveRefusalOf,
  type ConsentRecord,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import { useState, type ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { openOnboardingRepository } from './healthConsent'
import { createAiConsentGate, type AiConsentGate } from './aiConsent'
import { addDays } from './checkInAnswers'
import { createCheckInStore } from './checkInStore'
import { CheckInProvider, CountryScreen, HealthConsentScreen, HomeScreen, MealLogProvider, OnboardingProvider, PrivacySection } from './components'
import { aiLoggingConsentPurpose, healthConsentVersionFor } from './consts'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createHealthConsentChanges } from './healthConsentChanges'
import { useCheckIn, useMealLogs, type OnboardingServices } from './hooks'
import { createMealLogStore } from './mealLogStore'
import { noCheckInSafeguards, noMealLogSafeguards } from './noSafeguardsTestHarness'
import { emptyAnswers, emptyBaseline, emptyTobacco, serializeAnswers } from './onboardingAnswers'
import { createFakeHealthAdapter, createFakeServices } from './onboardingTestHarness'
import { createOnboardingStore } from './onboardingStore'
import type { SnapItem } from './snapItems'
import { createAppSync } from './sync'
import { openTestDatabase } from './sync/testDatabase'

// Bug A4: a health-data grant or withdrawal in Me reaches Home, the check-in and meal logs in the same session, on a
// real (sql.js) database, with Home and Me → Privacy and data on screen together.

// Monday 30 November 2026, 15:00; onboarding finished on 20 November; the review day is Monday, so the review card
// shows while the score is on.
const now = new Date(2026, 10, 30, 15, 0)
const today = '2026-11-30'

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}))

const safeAreaMetrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

const twoBeers: SnapItem = {
  id: 'beer',
  section: 'drink',
  name: 'Beer',
  goodGroups: [],
  limitGroups: [],
  drink: { kind: 'beer', volumeMl: 330, count: 2, strengthPercent: null },
  activity: null,
  people: null,
  notSure: false,
  notSureReason: null,
  removed: false,
}

const sleepNight = (offset: number) => ({
  sleepStart: new Date(2026, 10, 29 + offset, 23, 0).toISOString(),
  sleepEnd: new Date(2026, 10, 30 + offset, 7, 0).toISOString(),
})

let ids = 0
const newId = () => `id-${(ids += 1)}`

const consentRow = (purpose: string, version: string, granted: boolean): ConsentRecord => ({
  id: newId(),
  purpose,
  version,
  granted,
  recordedAt: '2026-11-20T10:00:00.000Z',
})

// A drinker who finished onboarding with health data connected, the health-data consent and AI reading both on,
// and sleep answered on four mornings (enough areas for a score).
const seedDatabase = async (db: SqlDatabase) => {
  const onboarding = openOnboardingRepository(db)
  await onboarding.saveState({
    currentStep: 'save',
    answers: serializeAnswers({
      ...emptyAnswers,
      alcohol: 'yes',
      healthConnection: 'connected',
      tobacco: { ...emptyTobacco, status: 'never', smokeAtHome: false },
      profile: { birthYear: 1965, sex: 'male', heightCm: 175, weightKg: 75, wheelchair: false, hideWeight: false },
      baseline: { ...emptyBaseline, closePeople: '3-5' },
      rhythm: { ...emptyAnswers.rhythm, reviewDay: 'mon' },
    }),
    completedAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  })
  await storeHealthDecision(db)
  await onboarding.recordConsent({ ...consentRow(aiLoggingConsentPurpose, '1.0-uk', true), language: 'en' })
  const checkIns = createCheckInRepository(db)
  for (const offset of [-3, -2, -1, 0]) {
    await checkIns.saveAnswers(addDays(today, offset), sleepNight(offset), { updatedAt: now.toISOString(), newId })
  }
}

// What the check-in and meal logs see, for the assertions, plus a way to confirm a log as Snap or say does.
let confirmLog: ((items: readonly SnapItem[]) => Promise<boolean>) | null = null
const Probe = () => {
  const checkIn = useCheckIn()
  const mealLogs = useMealLogs()
  confirmLog = mealLogs?.status === 'ready' ? (items) => mealLogs.confirm(today, items, 'voice', 'en') : null
  return <Text testID="probe.health">{checkIn.status !== 'ready' ? 'loading' : checkIn.health ? 'read' : 'none'}</Text>
}

// Home and Me → Privacy and data in one session; "turn on" opens the health-data consent screen from Me.
const Session = ({ gate }: { gate: AiConsentGate }) => {
  const [isConsentOpen, setIsConsentOpen] = useState(false)
  const [isCountryOpen, setIsCountryOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const closeConsent = () => {
    setIsConsentOpen(false)
    setIsCountryOpen(false)
    setReloadKey((value) => value + 1)
  }
  return (
    <>
      <HomeScreen onOpen={jest.fn()} />
      <PrivacySection gate={gate} onTurnOnAiReading={jest.fn()} onTurnOnHealthData={() => setIsConsentOpen(true)} reloadKey={reloadKey} exportMyData={jest.fn()} onOpenCountry={() => setIsCountryOpen(true)} onDeleteHealth={jest.fn()} onDeleteAccount={jest.fn()} />
      {isConsentOpen ? <HealthConsentScreen gate={gate} onAgreed={closeConsent} onDone={closeConsent} /> : null}
      {isCountryOpen ? <CountryScreen gate={gate} onAgreed={closeConsent} onDone={closeConsent} /> : null}
      <Probe />
    </>
  )
}

const renderSession = async () => {
  const db = await openTestDatabase()
  await seedDatabase(db)
  const changes = createHealthConsentChanges()
  const gate = createAiConsentGate({
    openConsents: async () => openOnboardingRepository(db),
    openSync: async () => null,
    newId,
    now: () => now,
    region: 'GB',
    onHealthConsentChanged: changes.notify,
  })
  const healthAdapter = createFakeHealthAdapter('android', { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] })
  const services: OnboardingServices = createFakeServices({ now: () => now, healthAdapter })
  const checkInRepository = createCheckInRepository(db)
  const foodDays = createFoodDayRepository(db)

  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={createI18n({ language: 'en' })}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(openOnboardingRepository(db), {
              now: () => now,
              newId,
              region: 'GB',
              language: () => 'en',
              onHealthConsentChanged: changes.subscribe,
            })
          }
          services={services}
        >
          <CheckInProvider openStore={async () => createCheckInStore(checkInRepository, { ...noCheckInSafeguards, now: () => now, newId })}>
            <MealLogProvider openStore={async () => createMealLogStore(foodDays, { ...noMealLogSafeguards, now: () => now, newId })}>{children}</MealLogProvider>
          </CheckInProvider>
        </OnboardingProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )

  await render(
    <Providers>
      <Session gate={gate} />
    </Providers>,
  )
  await screen.findByTestId('home.today')
  await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('read'))
  await screen.findByTestId('me.privacy.healthData.on')
  await waitFor(() => expect(confirmLog).not.toBeNull())
  return { db, gate, healthAdapter, checkInRepository, changes }
}

const turnHealthOff = async () => {
  await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
  await fireEvent.press(await screen.findByTestId('me.healthOff.confirm'))
  await screen.findByTestId('me.privacy.healthData.off')
}

const turnHealthOn = async () => {
  await fireEvent.press(screen.getByTestId('me.privacy.healthData'))
  await fireEvent.press(await screen.findByTestId('snap.healthConsent.checkbox'))
  await fireEvent.press(screen.getByTestId('snap.healthConsent.agree'))
  await screen.findByTestId('me.privacy.healthData.on')
}

const expectScoreOn = () => {
  expect(screen.queryByTestId('home.score.state.off')).toBeNull()
  expect(screen.getByTestId('home.areas')).toBeTruthy()
  expect(screen.getByTestId('home.focus')).toBeTruthy()
  expect(screen.getByTestId('home.review')).toBeTruthy()
}

// "Looks right" in Snap or say: stores the log and writes the day's check-in answers.
const confirmTwoBeers = async () => {
  await act(async () => {
    await confirmLog?.([twoBeers])
  })
}

const meal: SnapItem = { ...twoBeers, id: 'salad', section: 'food', name: 'Salad', goodGroups: ['vegetables'], drink: null }
const confirmMeal = async () => {
  await act(async () => {
    await confirmLog?.([meal])
  })
}

// With food in it, which isn't kept either.
const refusalOfTwoBeers = async () => {
  let refusedAs: ReturnType<typeof healthSaveRefusalOf> = null
  await act(async () => {
    await confirmLog?.([meal, twoBeers]).catch((error: unknown) => (refusedAs = healthSaveRefusalOf(error)))
  })
  return refusedAs
}

// The app's sync on this phone's database, signed in, against a server that holds one thing: the "no" given on phone A.
const openSyncWithNoFromPhoneA = (db: SqlDatabase) => {
  const noFromPhoneA = {
    id: '77777777-7777-4777-8777-777777777777',
    purpose: 'health_processing',
    item: null,
    consent_version: healthConsentVersionFor('uk'),
    language: 'en',
    granted: false,
    decided_at: '2026-11-30T09:00:00+00:00',
    updated_at: '2026-11-30T09:00:01.000000+00:00',
    deleted: false,
    device_id: 'phone-a',
  }
  return createAppSync({
    db,
    backend: {
      auth: {
        sendEmailCode: async () => 'sent',
        verifyEmailCode: async () => 'signedIn',
        signInWithProvider: async () => 'unavailable',
        hasProvider: () => false,
        current: async () => ({ userId: 'user-1' }),
        storedUserId: async () => 'user-1',
        currentSession: async () => ({ userId: 'user-1', accessToken: 'token' }),
        onChange: () => () => undefined,
        signOut: async () => undefined,
      },
      rpc: async (fn, args) => {
        if (fn === 'health_consent_floors') return { data: [], error: null }
        if (fn === 'health_erase_status') return { data: [{ epoch: 0, erased_at: null }], error: null }
        const records = args.p_table === 'consents' ? [noFromPhoneA] : []
        return { data: { records, next_cursor: null, has_more: false, held_back: false }, error: null }
      },
    },
    hasHealthConsent: () => openOnboardingRepository(db).hasHealthConsent(),
    allowsProductEvents: async () => false,
    appVersion: '1.0.0',
    newId,
    now: () => now,
    localData: {
      marker: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
      deleteDatabase: async () => undefined,
      cancelNotifications: async () => undefined,
      removeDeviceSettings: async () => undefined,
    },
  })
}

beforeEach(() => {
  confirmLog = null
})

describe('health-data consent changes reach Home, the check-in and meal logs at once (bug A4)', () => {
  it('"Turn off" in Me: Home shows the score off with no areas, focus or review card, in the same session', async () => {
    await renderSession()
    expectScoreOn()

    await turnHealthOff()

    expect(await screen.findByTestId('home.score.state.off')).toBeTruthy()
    expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('home.areas')).toBeNull()
    expect(screen.queryByTestId('home.focus')).toBeNull()
    expect(screen.queryByTestId('home.review')).toBeNull()
  })

  it('after "Turn off" the check-in stops reading Health Connect', async () => {
    const { healthAdapter } = await renderSession()

    await turnHealthOff()

    await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('none'))
    const readsAfterOff = (healthAdapter.getPermissionStatus as jest.Mock).mock.calls.length
    // Reloading the check-in (here: a confirmed log rewrites today's answers) reads nothing more.
    await confirmMeal()
    expect((healthAdapter.getPermissionStatus as jest.Mock).mock.calls.length).toBe(readsAfterOff)
    expect(healthAdapter.readDailySteps).toHaveBeenCalledTimes(1)
  })

  it('after "Turn off" a log with alcohol is refused with the reason, and nothing of it is kept; a meal without is (RF-250)', async () => {
    const { db, checkInRepository } = await renderSession()

    await turnHealthOff()
    await waitFor(() => expect(confirmLog).not.toBeNull())
    await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('none'))
    expect(await refusalOfTwoBeers()).toBe('healthOff')
    expect(await createFoodDayRepository(db).loadDay(today)).toBeNull()

    await confirmMeal()
    expect(await createFoodDayRepository(db).loadDay(today)).toMatchObject({ goodGroups: ['vegetables'], alcoholGrams: 0 })
    await waitFor(async () => expect(await checkInRepository.loadDay(today)).toMatchObject({ goodGroups: ['vegetables'], drinks: null }))
  })

  it('turning it back on shows the score again at once, and AI reading stays off (decision 44)', async () => {
    const { gate, healthAdapter } = await renderSession()
    expect(await gate.status()).toBe('granted')

    await turnHealthOff()
    await screen.findByTestId('home.score.state.off')
    expect(await gate.status()).toBe('needed')

    await turnHealthOn()

    await waitFor(() => expect(screen.queryByTestId('home.score.state.off')).toBeNull())
    await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('read'))
    expectScoreOn()
    expect(healthAdapter.readDailySteps).toHaveBeenCalledTimes(2)
    expect(await gate.status()).toBe('needed')
    expect(screen.getByTestId('me.privacy.aiReading.off')).toBeTruthy()
  })

  it('RF-130: a change of country in Me stops the score at once; changing back brings it back at once, with AI reading', async () => {
    const { gate } = await renderSession()
    const change = async (option: string) => {
      await fireEvent.press(screen.getByTestId('me.privacy.country'))
      await fireEvent.press(await screen.findByTestId(option))
    }

    await change('me.country.option.jp')
    await fireEvent.press(await screen.findByTestId('me.countryDialog.confirm'))
    await fireEvent.press(await screen.findByTestId('snap.healthConsent.close'))
    expect(await screen.findByTestId('home.score.state.paused')).toBeTruthy()
    expect(await screen.findByTestId('me.privacy.healthData.paused')).toBeTruthy()
    expect(await gate.status()).toBe('needed')

    await change('me.country.option.uk')
    await waitFor(() => expect(screen.queryByTestId('home.score.state.paused')).toBeNull())
    await screen.findByTestId('me.privacy.healthData.on')
    expectScoreOn()
    expect(await gate.status()).toBe('granted')
  })

  it('a log confirmed after turning back on writes the drinks answer again', async () => {
    const { checkInRepository } = await renderSession()

    await turnHealthOff()
    await screen.findByTestId('home.score.state.off')
    await turnHealthOn()
    await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('read'))
    await waitFor(() => expect(confirmLog).not.toBeNull())
    await confirmTwoBeers()

    await waitFor(async () => expect((await checkInRepository.loadDay(today))?.drinks).toBeGreaterThan(0))
  })

  // Dr. Fatima's RF-127 review: a "no" counts on every phone of the person, not only where it was given.
  it('a "no" given on another phone stops the score and Health reading here; the saved data stays, unused', async () => {
    const { db, healthAdapter, changes } = await renderSession()
    expectScoreOn()
    const sync = await openSyncWithNoFromPhoneA(db)
    sync.onHealthConsentChanged(changes.notify)
    const savedCheckIns = await db.getAll('SELECT * FROM checkins ORDER BY day')
    const savedOnboarding = await openOnboardingRepository(db).loadState()
    expect(savedCheckIns).toHaveLength(4)

    await act(async () => {
      await sync.syncNow()
    })
    sync.stop()

    expect(await screen.findByTestId('home.score.state.off')).toBeTruthy()
    expect(screen.queryByTestId('home.score.number', { includeHiddenElements: true })).toBeNull()
    expect(screen.queryByTestId('home.areas')).toBeNull()
    expect(screen.queryByTestId('home.focus')).toBeNull()
    expect(screen.queryByTestId('home.review')).toBeNull()

    await waitFor(() => expect(screen.getByTestId('probe.health')).toHaveTextContent('none'))
    const permissionReads = (healthAdapter.getPermissionStatus as jest.Mock).mock.calls.length
    expect(await refusalOfTwoBeers()).toBe('healthOff')
    expect(healthAdapter.getPermissionStatus).toHaveBeenCalledTimes(permissionReads)
    expect(healthAdapter.readDailySteps).toHaveBeenCalledTimes(1)
    expect(healthAdapter.readSleepSegments).toHaveBeenCalledTimes(1)

    expect(await db.getAll('SELECT * FROM checkins ORDER BY day')).toEqual(savedCheckIns)
    expect(await openOnboardingRepository(db).loadState()).toEqual(savedOnboarding)
  })
})
