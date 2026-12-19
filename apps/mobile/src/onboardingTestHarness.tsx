// Test helper only: nothing in the app imports this file.
import { createI18n } from '@tothe100/core-i18n'
import type { HealthAdapter, HealthPermissionStatus, HealthPlatform } from '@tothe100/platform-health'
import type { ConsentRecord, OnboardingRepository, OnboardingState, ProfileInput } from '@tothe100/platform-storage'
import { Stack } from 'expo-router'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { Text } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import OnboardingLayout from './app/onboarding/_layout'
import AlcoholRoute from './app/onboarding/alcohol'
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
import { healthConsentPurpose } from './consts'
import type { OnboardingServices } from './hooks'
import { createOnboardingStore, type OnboardingStoreDependencies } from './onboardingStore'

export type MemoryRepository = OnboardingRepository & {
  state: OnboardingState | null
  consents: ConsentRecord[]
  profile: ProfileInput | null
}

// Same contract as the SQLite repository, kept in memory so the tests can read what was written.
export const createMemoryRepository = (initial: OnboardingState | null = null): MemoryRepository => {
  const repository: MemoryRepository = {
    state: initial,
    consents: [],
    profile: null,
    loadState: async () => repository.state,
    saveState: async (state) => {
      repository.state = state
    },
    recordConsent: async (consent) => {
      repository.consents.push(consent)
    },
    latestConsent: async (purpose) => repository.consents.filter((consent) => consent.purpose === purpose).at(-1) ?? null,
    hasHealthConsent: async () => (await repository.latestConsent(healthConsentPurpose))?.granted === true,
    aiLoggingConsent: () => repository.latestConsent('aiLogging'),
    withdrawHealthConsent: async ({ version, recordedAt, newId }) => {
      const ai = await repository.latestConsent('aiLogging')
      repository.consents.push({ id: newId(), purpose: healthConsentPurpose, version, granted: false, recordedAt })
      if (ai?.granted) repository.consents.push({ id: newId(), purpose: 'aiLogging', version: ai.version, granted: false, recordedAt })
      return { aiWithdrawn: ai?.granted === true }
    },
    saveProfile: async (profile) => {
      repository.profile = profile
    },
  }
  return repository
}

const deniedOrUnknown: HealthPermissionStatus = { state: 'deniedOrUnknown', canRequest: true, grantedDataTypes: [] }

export const createFakeHealthAdapter = (
  platform: HealthPlatform = 'android',
  permission: HealthPermissionStatus = deniedOrUnknown,
  afterRequest: HealthPermissionStatus = { state: 'granted', canRequest: false, grantedDataTypes: ['steps', 'sleep'] },
): HealthAdapter => ({
  platform,
  getPermissionStatus: jest.fn(async () => permission),
  requestPermissions: jest.fn(async () => afterRequest),
  readDailySteps: jest.fn(async (range) => range.dateKeys.map((date) => ({ date, steps: 9000 }))),
  readSleepSegments: jest.fn(async () => []),
  readDataSources: jest.fn(async () => ({ steps: [], sleep: [] })),
  openSettings: jest.fn(async () => undefined),
})

export const fixedNow = new Date(2026, 10, 29, 10, 0, 0)

export const createFakeServices = (overrides: Partial<OnboardingServices> = {}): OnboardingServices => ({
  healthAdapter: createFakeHealthAdapter(),
  timeZone: 'Europe/London',
  region: 'GB',
  now: () => fixedNow,
  openUrl: jest.fn(async () => undefined),
  requestNotificationPermission: jest.fn(async () => undefined),
  signIn: jest.fn(async () => 'unavailable' as const),
  emailSignIn: null,
  isSignedIn: jest.fn(async () => false),
  ...overrides,
})

const safeAreaMetrics = {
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
  children: ReactNode
}

let idCounter = 0

export const OnboardingTestProviders = ({ repository, services, language = 'en', readHealthEraseCount, profile, children }: HarnessProps) => (
  <SafeAreaProvider initialMetrics={safeAreaMetrics}>
    <I18nextProvider i18n={createI18n({ language })}>
      <OnboardingProvider
        openStore={async () =>
          createOnboardingStore(repository, {
            consentPurpose: healthConsentPurpose,
            now: services.now,
            newId: () => `id-${(idCounter += 1)}`,
            region: services.region,
            language,
            readHealthEraseCount,
            profile,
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
export const createRouteMap = (repository: MemoryRepository, services: OnboardingServices, language = 'en') => {
  const RootLayout = () => (
    <OnboardingTestProviders repository={repository} services={services} language={language}>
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
    'onboarding/baseline': BaselineRoute,
    'onboarding/check-in': CheckInRoute,
    'onboarding/score': FirstScoreRoute,
    'onboarding/rhythm': RhythmRoute,
    'onboarding/save': SaveRoute,
    'onboarding/sign-in': SignInRoute,
  }
}

const HomeStandIn = () => <Text testID="tabs.home">Home</Text>
