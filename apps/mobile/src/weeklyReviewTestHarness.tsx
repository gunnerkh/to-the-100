// Test helper only: nothing in the app imports this file.
import {
  createFocusDaysRepository,
  createFocusRepository,
  createFoodDayRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  readHealthEraseCount,
  type CheckInRecord,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { createMemoryCheckInStore, fillsIn } from './checkInTestHarness'
import { CheckInProvider, FocusDaysProvider, MealLogProvider, ReviewDaysProvider, WeeklyReviewProvider } from './components'
import { consentMarketFor } from './consts'
import { createFocusDaysStore, type FocusDaysStore } from './focusDaysStore'
import type { OnboardingServices } from './hooks'
import { createMealLogStore, type MealLogStore } from './mealLogStore'
import { noMealLogSafeguards, noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { emptyAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders, storeMemoryHealthDecision } from './onboardingTestHarness'
import type { DrinkDays } from './sync'
import { storeSyncedHealthYes } from './healthConsentTestHarness'
import { openTestDatabase } from './sync/testDatabase'
import type { ReviewDaysStore } from './reviewDays'
import { createWeeklyReviewStore, type WeeklyReviewStore } from './weeklyReviewStore'

export type WeeklyReviewSetup = {
  onboarding?: Partial<OnboardingAnswers>
  // 'paused': a "yes" for another country, which waits for a new answer.
  consent?: boolean | 'paused' | 'neverAnswered'
  now?: Date
  records?: CheckInRecord[]
  // Null: setup is not finished yet.
  completedAt?: string | null
  language?: 'en' | 'az' | 'ja'
  services?: Partial<OnboardingServices>
  // Runs on the database before the providers open it (seed weekly rows, focus, state).
  seed?: (db: SqlDatabase) => Promise<void>
  // Replaces the real focus_days repository (a store that fails, for the error states).
  focusDaysStore?: FocusDaysStore
  // The focus_days store can't be opened at all (the database fails to open for it).
  focusDaysOpenFails?: boolean
  // Opens the meal logs instead of the real food_days repository (a store that is slow or can't be opened).
  openMealLogs?: () => Promise<MealLogStore>
  // Whether this phone can know the last days' drinks (RF-267). Without it: the only phone.
  drinkDays?: DrinkDays
  // Opens the weekly review's answers instead of the real store (one that is slow or can't be opened).
  openWeeklyReview?: () => Promise<WeeklyReviewStore>
  // The stored review days (RF-201). Without it there is only the day from setup, as in the app until R3.
  openReviewDays?: () => Promise<ReviewDaysStore>
}

const OptionalReviewDays = ({ openStore, children }: { openStore?: () => Promise<ReviewDaysStore>; children: ReactNode }) =>
  openStore ? <ReviewDaysProvider openStore={openStore}>{children}</ReviewDaysProvider> : children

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
  openMealLogs,
  drinkDays,
  openWeeklyReview,
  openReviewDays,
}: WeeklyReviewSetup = {}) => {
  const db = await openTestDatabase()
  if (consent === true) await storeSyncedHealthYes(db)
  if (seed) await seed(db)
  const repository = createMemoryRepository({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', ...onboarding }),
    completedAt,
    updatedAt: 't',
  })
  const services: OnboardingServices = createFakeServices({ now: () => now, ...serviceOverrides })
  const market = consentMarketFor(services.region)
  if (consent !== 'neverAnswered') storeMemoryHealthDecision(repository, consent !== false, market)
  if (consent === 'paused') repository.market = market === 'jp' ? 'eu' : 'jp'
  const checkInStore = createMemoryCheckInStore(records)
  checkInStore.healthEraseCount = await readHealthEraseCount(db)
  let ids = 0
  const repositories = {
    weeklyAnswers: createWeeklyAnswersRepository(db),
    periodicAnswers: createPeriodicAnswersRepository(db),
    healthWeights: createHealthWeightRepository(db),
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
  const store = createWeeklyReviewStore(repositories, {
    ...noWeeklyReviewSafeguards,
    now: () => now,
    newId: () => `w-${(ids += 1)}`,
    onExternalChange,
    healthEraseCount: await readHealthEraseCount(db),
    readHealthEraseCount: () => readHealthEraseCount(db),
  })
  const focusDaysRepository = createFocusDaysRepository(db)
  const focusDays = focusDaysStore ?? createFocusDaysStore(focusDaysRepository, { now: () => now, newId: () => `d-${(ids += 1)}`, onExternalChange })
  const foodDays = createFoodDayRepository(db)
  const mealLogStore = fillsIn(createMealLogStore(foodDays, { ...noMealLogSafeguards, now: () => now, newId: () => `m-${(ids += 1)}`, onExternalChange, drinkDays, loadCheckIns: async () => checkInStore.records }), checkInStore)
  const openMealLogStore = openMealLogs ?? (async () => mealLogStore)
  const openFocusDays = async () => {
    if (focusDaysOpenFails) throw new Error('focus days store failed to open')
    return focusDays
  }
  const Providers = ({ children }: { children: ReactNode }) => (
    <OnboardingTestProviders repository={repository} services={services} language={language}>
      <OptionalReviewDays openStore={openReviewDays}>
      <WeeklyReviewProvider openStore={openWeeklyReview ?? (async () => store)}>
        <CheckInProvider openStore={async () => checkInStore}>
          <FocusDaysProvider openStore={openFocusDays}>
            <MealLogProvider openStore={openMealLogStore}>{children}</MealLogProvider>
          </FocusDaysProvider>
        </CheckInProvider>
      </WeeklyReviewProvider>
      </OptionalReviewDays>
    </OnboardingTestProviders>
  )
  return { db, repositories, weeklyReviewStore: store, focusDaysRepository, foodDays, mealLogStore, checkInStore, onboardingRepository: repository, Providers, pullFromOtherPhone }
}
