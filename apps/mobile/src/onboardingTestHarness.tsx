// Test helper only: nothing in the app imports this file.
import { createI18n } from '@tothe100/core-i18n'
import type { HealthAdapter, HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'
import type { ConsentFloors, ConsentMarketSetting, ConsentRecord, OnboardingRepository, OnboardingState, ProfileInput } from '@tothe100/platform-storage'
import { StorageError } from '@tothe100/platform-storage'
import { Stack } from 'expo-router'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import OnboardingLayout from './app/onboarding/_layout'
import AlcoholRoute from './app/onboarding/alcohol'
import AlcoholDaysRoute from './app/onboarding/alcohol-days'
import AlcoholMostRoute from './app/onboarding/alcohol-most'
import AlcoholUsualRoute from './app/onboarding/alcohol-usual'
import BaselineRoute from './app/onboarding/baseline'
import CheckInRoute from './app/onboarding/check-in'
import ConsentRoute from './app/onboarding/consent'
import MainFocusRoute from './app/onboarding/focus'
import OnboardingIndexRoute from './app/onboarding/index'
import ProfileRoute from './app/onboarding/profile'
import RhythmRoute from './app/onboarding/rhythm'
import SaveRoute from './app/onboarding/save'
import SignInRoute from './app/onboarding/sign-in'
import FirstScoreRoute from './app/onboarding/score'
import TobaccoRoute from './app/onboarding/tobacco'
import WelcomeRoute from './app/onboarding/welcome'
import { OnboardingProvider } from './components'
import { healthConsentPurpose, healthConsentVersionFor } from './consts'
import { healthConsentStatusOf, healthSaveRefusalFor } from './healthConsent'
import type { OnboardingServices } from './hooks'
import { noServiceSafeguards } from './noSafeguardsTestHarness'
import { createMemoryUnits } from './unitTestHarness'
import { createOnboardingStore, type OnboardingStoreDependencies } from './onboardingStore'

export type MemoryRepository = OnboardingRepository & {
  state: OnboardingState | null
  consents: ConsentRecord[]
  market: ConsentMarketSetting | null
  floors: ConsentFloors
  profile: ProfileInput | null
}

// Same contract as the SQLite repository, kept in memory so the tests can read what was written.
export const createMemoryRepository = (initial: OnboardingState | null = null): MemoryRepository => {
  const isLatestYes = async () => (await repository.latestConsent(healthConsentPurpose))?.granted === true
  const repository: MemoryRepository = {
    state: initial,
    consents: [],
    market: null,
    floors: {},
    profile: null,
    loadState: async () => repository.state,
    saveState: async (state, options) => {
      const refusedAs = options?.needsHealthConsent ? healthSaveRefusalFor(await repository.healthConsentFacts(), 'GB') : null
      if (refusedAs !== null) throw new StorageError('healthConsentRequired', 'RF-248', { refusedAs })
      const { profile, keepsHealthAnswers = false } = options?.setupProfile ?? {}
      if (keepsHealthAnswers && !(await isLatestYes())) throw new StorageError('healthConsentRequired', 'RF-248', { refusedAs: 'healthOff' })
      if (profile) repository.profile = keepsHealthAnswers ? profile : { ...profile, wheelchair: null }
      repository.state = state
    },
    recordConsent: async (consent) => {
      repository.consents.push(consent)
    },
    latestConsent: async (purpose) => repository.consents.filter((consent) => consent.purpose === purpose).at(-1) ?? null,
    healthConsentFacts: async () => {
      const latest = await repository.latestConsent(healthConsentPurpose)
      return { latest: latest && { granted: latest.granted, version: latest.version }, market: repository.market, fetchedFloors: repository.floors }
    },
    hasHealthConsent: async () => healthConsentStatusOf(await repository.healthConsentFacts()).status === 'granted',
    aiLoggingConsent: async () => {
      const ai = await repository.latestConsent('aiLogging')
      return ai && { ...ai, granted: ai.granted && (await repository.hasHealthConsent()) }
    },
    aiConsentFacts: async () => ({
      latest: await repository.aiLoggingConsent(),
      kept: await repository.latestConsent('aiLogging'),
      health: await repository.healthConsentFacts(),
    }),
    clearRefusedSetupAnswers: async (clear) => {
      if ((await isLatestYes()) || !repository.state || repository.state.completedAt !== null) return false
      repository.state = { ...repository.state, answers: clear(repository.state.answers) }
      return true
    },
    recordHealthDecision: async (input, { clearSetupAnswers } = {}) => {
      const { granted, version, language, market, recordedAt, newId, skipsRepeat } = input
      const latest = await repository.latestConsent(healthConsentPurpose)
      if (skipsRepeat && latest?.granted === granted && latest.version === version && (!granted || (await repository.hasHealthConsent()))) {
        return { aiWithdrawn: false }
      }
      repository.market = market
      if (!granted) {
        const outcome = await repository.withdrawHealthConsent(input)
        if (clearSetupAnswers) await repository.clearRefusedSetupAnswers(clearSetupAnswers)
        return outcome
      }
      repository.consents.push({ id: newId(), purpose: healthConsentPurpose, version, granted, recordedAt, language })
      return { aiWithdrawn: false }
    },
    saveConsentMarket: async (market) => {
      repository.market = market
    },
    withdrawHealthConsent: async ({ version, language, recordedAt, newId }) => {
      const ai = await repository.latestConsent('aiLogging')
      repository.consents.push({ id: newId(), purpose: healthConsentPurpose, version, granted: false, recordedAt, language })
      if (ai?.granted) repository.consents.push({ id: newId(), purpose: 'aiLogging', version: ai.version, granted: false, recordedAt, language: ai.language })
      return { aiWithdrawn: ai?.granted === true }
    },
    keepsSetupHealthAnswers: isLatestYes,
  }
  return repository
}

/** The answer to this build's health-data text, as stored earlier. Default: "yes" in the UK, the fake services' region. */
export const storeMemoryHealthDecision = (repository: MemoryRepository, granted = true, market: ConsentMarketSetting = 'uk'): void => {
  repository.market = market
  repository.consents.push({ id: 'consent', purpose: healthConsentPurpose, version: healthConsentVersionFor(market), granted, recordedAt: 't' })
}

const deniedOrUnknown: HealthPermissionStatus = { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] }

export const createFakeHealthAdapter = (
  platform: HealthPlatform = 'android',
  permission: HealthPermissionStatus = deniedOrUnknown,
  afterRequest: HealthPermissionStatus = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
): HealthAdapter => {
  // As on a phone: the status is the answer once the prompt was answered.
  let current = permission
  return {
    platform,
    getPermissionStatus: jest.fn(async () => current),
    requestPermissions: jest.fn(async () => {
      current = afterRequest
      return afterRequest
    }),
    readDailySteps: jest.fn(async (range) => range.dateKeys.map((date) => ({ date, steps: 9000 }))),
    readSleepSegments: jest.fn(async () => []),
    readDataSources: jest.fn(async () => ({ steps: [], sleep: [] })),
    readWorkouts: jest.fn(async () => []),
    canReadWorkouts: jest.fn(async () => null),
    canReadWeights: jest.fn(async () => null),
    readWeights: jest.fn(async () => []),
    canReadBloodPressure: jest.fn(async () => null),
    readBloodPressure: jest.fn(async () => []),
    readProfileDetails: jest.fn(async () => ({ birthYear: null, sex: null, heightCm: null, wheelchair: null })),
    openSettings: jest.fn(async () => undefined),
  }
}

export const fixedNow = new Date(2026, 10, 29, 10, 0, 0)

const withHealthAdapter = (healthAdapter: HealthAdapter) => ({ healthAdapter, healthReader: () => healthAdapter })

export const createFakeServices = (overrides: Partial<OnboardingServices> = {}): OnboardingServices => ({
  ...noServiceSafeguards,
  ...withHealthAdapter(overrides.healthAdapter ?? createFakeHealthAdapter()),
  timeZone: 'Europe/London',
  region: 'GB',
  now: () => fixedNow,
  openUrl: jest.fn(async () => undefined),
  requestNotificationPermission: jest.fn(async () => undefined),
  signIn: jest.fn(async () => 'unavailable' as const),
  emailSignIn: null,
  isSignedIn: jest.fn(async () => false),
  units: createMemoryUnits(overrides.region === undefined ? 'GB' : overrides.region).setting,
  ...overrides,
})

export const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
}

type HarnessProps = {
  repository: MemoryRepository
  services: OnboardingServices
  language?: string
  // The onboarding store's `readHealthEraseCount` (RF-101). Left out: the store reads no erase count.
  readHealthEraseCount?: () => Promise<number>
  // The onboarding store's synced profile row (RF-89). Left out: the answers alone, as before sync.
  profile?: OnboardingStoreDependencies['profile']
  healthConsentText?: OnboardingStoreDependencies['healthConsentText']
  onHealthConsentChanged?: OnboardingStoreDependencies['onHealthConsentChanged']
  children: ReactNode
}

let idCounter = 0

export const OnboardingTestProviders = ({ repository, services, language = 'en', readHealthEraseCount, profile, healthConsentText, onHealthConsentChanged, children }: HarnessProps) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={createI18n({ language })}>
      <OnboardingProvider
        openStore={async () =>
          createOnboardingStore(repository, {
            now: services.now,
            newId: () => `id-${(idCounter += 1)}`,
            region: services.region,
            language: () => language,
            readHealthEraseCount,
            profile,
            healthConsentText,
            onHealthConsentChanged,
          })
        }
        services={services}
      >
        {children}
      </OnboardingProvider>
    </I18nextProvider>
  </SafeAreaProvider>
)

// Expo Router route map for renderRouter: the real onboarding routes plus a stand-in Home.
export const createRouteMap = (
  repository: MemoryRepository,
  services: OnboardingServices,
  language = 'en',
  store: Pick<OnboardingStoreDependencies, 'healthConsentText' | 'onHealthConsentChanged' | 'profile'> = {},
) => {
  const RootLayout = () => (
    <OnboardingTestProviders repository={repository} services={services} language={language} {...store}>
      <Stack screenOptions={{ headerShown: false }} />
    </OnboardingTestProviders>
  )
  return {
    _layout: RootLayout,
    index: HomeStandIn,
    'onboarding/_layout': OnboardingLayout,
    'onboarding/index': OnboardingIndexRoute,
    'onboarding/welcome': WelcomeRoute,
    'onboarding/focus': MainFocusRoute,
    'onboarding/consent': ConsentRoute,
    'onboarding/profile': ProfileRoute,
    'onboarding/tobacco': TobaccoRoute,
    'onboarding/alcohol': AlcoholRoute,
    'onboarding/alcohol-days': AlcoholDaysRoute,
    'onboarding/alcohol-usual': AlcoholUsualRoute,
    'onboarding/alcohol-most': AlcoholMostRoute,
    'onboarding/baseline': BaselineRoute,
    'onboarding/check-in': CheckInRoute,
    'onboarding/score': FirstScoreRoute,
    'onboarding/rhythm': RhythmRoute,
    'onboarding/save': SaveRoute,
    'onboarding/sign-in': SignInRoute,
  }
}

const HomeStandIn = () => <Text testID="tabs.home">Home</Text>
