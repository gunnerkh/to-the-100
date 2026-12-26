// Test helper only: nothing in the app imports this file.
import { createI18n } from '@tothe100/core-i18n'
import {
  createCheckInRepository,
  createFocusRepository,
  createOnboardingRepository,
  createPeriodicAnswersRepository,
  createProfileRepository,
  createTobaccoRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  readHealthEraseCount,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createCheckInStore } from './checkInStore'
import { CheckInProvider, OnboardingProvider, QuitPlanProvider, WeeklyReviewProvider } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import type { OnboardingServices } from './hooks'
import { emptyAnswers, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFakeServices, safeAreaMetrics } from './onboardingTestHarness'
import { createQuitPlanStore } from './quitPlanStore'
import { openTestDatabase } from './sync/testDatabase'
import { createWeeklyReviewStore } from './weeklyReviewStore'

// Wednesday 2 December 2026; setup finished on 20 November with every question skipped.
export const areasNow = new Date(2026, 11, 2, 15, 0)

let ids = 0
export const newTestId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

export type AreasToAddSetup = {
  onboarding?: Partial<OnboardingAnswers>
  consent?: boolean
  now?: Date
  language?: 'en' | 'az' | 'ja'
  services?: Partial<OnboardingServices>
  seed?: (db: SqlDatabase) => Promise<void>
}

// Areas to add on the app's own stores and database.
export const setUpAreasToAdd = async ({ onboarding = {}, consent = true, now = areasNow, language = 'en', services = {}, seed }: AreasToAddSetup = {}) => {
  const db = await openTestDatabase()
  const stored = { ...emptyAnswers, ...onboarding }
  await createOnboardingRepository(db).saveState({ currentStep: 'save', answers: serializeAnswers(stored), completedAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z' })
  await storeHealthDecision(db, { granted: consent })
  const profile = createProfileRepository(db)
  await profile.save({ heightCm: stored.profile.heightCm, hideWeight: stored.profile.hideWeight }, { updatedAt: now.toISOString(), newId: newTestId })
  await seed?.(db)
  await db.run('DELETE FROM sync_outbox')

  const tobacco = createTobaccoRepository(db)
  const checkIns = createCheckInRepository(db)
  const requestSync = jest.fn()
  const readEraseCount = () => readHealthEraseCount(db)
  const shared = { now: () => now, newId: newTestId, onSaved: requestSync }
  const weekly = createWeeklyReviewStore(
    {
      weeklyAnswers: createWeeklyAnswersRepository(db),
      periodicAnswers: createPeriodicAnswersRepository(db),
      focus: createFocusRepository(db),
      state: createWeeklyReviewStateRepository(db),
    },
    { ...shared, healthEraseCount: await readEraseCount(), readHealthEraseCount: readEraseCount },
  )
  const onboardingRepository = createOnboardingRepository(db)
  const i18n = createI18n({ language })
  const fakeServices = createFakeServices({ now: () => now, ...services })
  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(onboardingRepository, { now: () => now, newId: newTestId, region: 'GB', language, profile, onProfileSaved: requestSync, readHealthEraseCount: readEraseCount })
          }
          services={fakeServices}
        >
          <WeeklyReviewProvider openStore={async () => weekly}>
            <QuitPlanProvider openStore={async () => createQuitPlanStore(tobacco, checkIns, shared)}>
              <CheckInProvider openStore={async () => createCheckInStore(checkIns, { now: () => now, newId: newTestId })}>{children}</CheckInProvider>
            </QuitPlanProvider>
          </WeeklyReviewProvider>
        </OnboardingProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
  return {
    db,
    i18n,
    Providers,
    tobacco,
    profile,
    weekly,
    onboardingRepository,
    requestSync,
    queued: async () => (await db.getAll<{ table_name: string }>('SELECT table_name FROM sync_outbox ORDER BY table_name')).map((row) => row.table_name),
    periodic: () => db.getAll('SELECT answer_type, answered_on, value, item_answers FROM periodic_answers WHERE deleted = 0'),
    storedAnswers: async () => parseAnswers((await onboardingRepository.loadState())?.answers),
  }
}
