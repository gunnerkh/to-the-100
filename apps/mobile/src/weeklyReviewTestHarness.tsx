// Test helper only: nothing in the app imports this file.
import {
  createFocusDaysRepository,
  createFocusRepository,
  createPeriodicAnswersRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  readHealthEraseCount,
  type CheckInRecord,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { createMemoryCheckInStore } from './checkInTestHarness'
import { CheckInProvider, FocusDaysProvider, WeeklyReviewProvider } from './components'
import { healthConsentPurpose } from './consts'
import { createFocusDaysStore, type FocusDaysStore } from './focusDaysStore'
import type { OnboardingServices } from './hooks'
import { emptyAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders } from './onboardingTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import { createWeeklyReviewStore } from './weeklyReviewStore'

export type WeeklyReviewSetup = {
  onboarding?: Partial<OnboardingAnswers>
  consent?: boolean
  now?: Date
  records?: CheckInRecord[]
  completedAt?: string
  language?: 'en' | 'az' | 'ja'
  services?: Partial<OnboardingServices>
  // Runs on the database before the providers open it (seed weekly rows, focus, state).
  seed?: (db: SqlDatabase) => Promise<void>
  // Replaces the real focus_days repository (a store that fails, for the error states).
  focusDaysStore?: FocusDaysStore
  // The focus_days store can't be opened at all (the database fails to open for it).
  focusDaysOpenFails?: boolean
}

// Sunday 29 November 2026, 15:00 (a review day for the default review day, Sunday). Onboarding on 20 November.
export const reviewSunday = new Date(2026, 10, 29, 15, 0)

// A user who finished onboarding, with score consent, on the real weekly review repositories over an in-memory SQLite.
export const setUpWeeklyReview = async ({
  onboarding = {},
  consent = true,
  now = reviewSunday,
  records = [],
  completedAt = new Date(2026, 10, 20, 10, 0).toISOString(),
  language = 'en',
  services: serviceOverrides = {},
  seed,
  focusDaysStore,
  focusDaysOpenFails = false,
}: WeeklyReviewSetup = {}) => {
  const db = await openTestDatabase()
  if (seed) await seed(db)
  const repository = createMemoryRepository({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', ...onboarding }),
    completedAt,
    updatedAt: 't',
  })
  repository.consents.push({ id: 'consent', purpose: healthConsentPurpose, version: 'v', granted: consent, recordedAt: 't' })
  const services: OnboardingServices = createFakeServices({ now: () => now, ...serviceOverrides })
  const checkInStore = createMemoryCheckInStore(records)
  checkInStore.healthEraseCount = await readHealthEraseCount(db)
  let ids = 0
  const repositories = {
    weeklyAnswers: createWeeklyAnswersRepository(db),
    periodicAnswers: createPeriodicAnswersRepository(db),
    focus: createFocusRepository(db),
    state: createWeeklyReviewStateRepository(db),
  }
  // Stands in for sync: `pullFromOtherPhone` tells the store's listeners, as a pull of the review's tables does.
  const listeners = new Set<() => void>()
  const onExternalChange = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const pullFromOtherPhone = () => listeners.forEach((listener) => listener())
  const store = createWeeklyReviewStore(repositories, { now: () => now, newId: () => `w-${(ids += 1)}`, onExternalChange })
  const focusDaysRepository = createFocusDaysRepository(db)
  const focusDays = focusDaysStore ?? createFocusDaysStore(focusDaysRepository, { now: () => now, newId: () => `d-${(ids += 1)}`, onExternalChange })
  const openFocusDays = async () => {
    if (focusDaysOpenFails) throw new Error('focus days store failed to open')
    return focusDays
  }
  const Providers = ({ children }: { children: ReactNode }) => (
    <OnboardingTestProviders repository={repository} services={services} language={language}>
      <WeeklyReviewProvider openStore={async () => store}>
        <CheckInProvider openStore={async () => checkInStore}>
          <FocusDaysProvider openStore={openFocusDays}>{children}</FocusDaysProvider>
        </CheckInProvider>
      </WeeklyReviewProvider>
    </OnboardingTestProviders>
  )
  return { db, repositories, focusDaysRepository, checkInStore, onboardingRepository: repository, Providers, pullFromOtherPhone }
}
