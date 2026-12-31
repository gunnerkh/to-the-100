// Test helper only: nothing in the app imports this file.
import { createI18n } from '@tothe100/core-i18n'
import {
  clearScoreChanges,
  createCheckInRepository,
  createFocusRepository,
  createHealthNumberSettingsRepository,
  createHealthNumbersRepository,
  createOnboardingRepository,
  createHealthWeightRepository,
  createPeriodicAnswersRepository,
  createProfileRepository,
  createScoreSnapshotRepository,
  createSetupAnswersRepository,
  createSyncStateRepository,
  createTobaccoRepository,
  createWeeklyAnswersRepository,
  createWeeklyReviewStateRepository,
  isScoreNumberGone,
  keepStoredScoreChanges,
  noteScoringAnswers,
  readHealthEraseCount,
  readScoreChanges,
  setupAnswersCopiedKey,
  type HealthWeight,
  type SqlDatabase,
} from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import type { AreaAnswers } from './areasToAdd'
import { createCheckInStore } from './checkInStore'
import { CheckInProvider, OnboardingProvider, QuitPlanProvider, SavedReadingsProvider, WeeklyReviewProvider } from './components'
import { storeHealthDecision } from './healthConsentTestHarness'
import { createHealthWeightService } from './healthWeight'
import type { OnboardingServices } from './hooks'
import { emptyAnswers, parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createOnboardingStore } from './onboardingStore'
import { createFakeHealthAdapter, createFakeServices, safeAreaMetrics } from './onboardingTestHarness'
import { createChangeSignal } from './changeSignal'
import { noCheckInSafeguards, noWeeklyReviewSafeguards } from './noSafeguardsTestHarness'
import { createSavedReadingsStore } from './savedReadings'
import { createQuitPlanStore } from './quitPlanStore'
import { createScoreSnapshotStore, type ScoreSnapshotStoreDependencies } from './scoreSnapshots'
import { openTestDatabase } from './sync/testDatabase'
import { createWeeklyReviewStore } from './weeklyReviewStore'

// Wednesday 2 December 2026; setup finished on 20 November with every question skipped.
export const areasNow = new Date(2026, 11, 2, 15, 0)

export const noAreaAnswers: AreaAnswers = {
  hasHeight: false,
  hasWeight: false,
  hasWaist: false,
  alcohol: null,
  wheelchair: false,
  isStrengthAnswered: false,
  isReviewDay: false,
  hasSavedReading: false,
  expiredOn: {},
}

let ids = 0
export const newTestId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`

export type AreasToAddSetup = {
  onboarding?: Partial<OnboardingAnswers>
  consent?: boolean
  now?: Date
  language?: 'en' | 'az' | 'ja'
  services?: Partial<OnboardingServices>
  seed?: (db: SqlDatabase) => Promise<void>
  // A restart on this database: nothing is seeded, and `onboarding`, `consent` and `seed` are not read.
  restartOn?: SqlDatabase
  // The daily scores are stored, with the note of changed answers (RF-219) and the changes to follow, as in the app. Left
  // out: none are. An object changes what the store is made with.
  storesScores?: boolean | Partial<ScoreSnapshotStoreDependencies>
}

// Areas to add on the app's own stores and database.
export const setUpAreasToAdd = async ({ onboarding = {}, consent = true, now = areasNow, language = 'en', services = {}, seed, restartOn, storesScores = false }: AreasToAddSetup = {}) => {
  const db = restartOn ?? (await openTestDatabase())
  const profile = createProfileRepository(db)
  if (!restartOn) {
    const stored = { ...emptyAnswers, ...onboarding }
    await createOnboardingRepository(db).saveState({ currentStep: 'save', answers: serializeAnswers(stored), completedAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z' })
    await storeHealthDecision(db, { granted: consent })
    // The weight stays in the setup answers.
    const { weightKg: _setupWeight, ...synced } = stored.profile
    await profile.save(synced, { updatedAt: now.toISOString(), newId: newTestId })
    await seed?.(db)
    await db.run('DELETE FROM sync_outbox')
  }

  const tobacco = createTobaccoRepository(db)
  const checkIns = createCheckInRepository(db)
  const requestSync = jest.fn()
  const healthWeights = createHealthWeightRepository(db)
  const healthWeightChanges = createChangeSignal()
  const isSetupCopied = async () => (await createSyncStateRepository(db).get(setupAnswersCopiedKey)) !== null
  const setupAnswersChanges = createChangeSignal()
  const readEraseCount = () => readHealthEraseCount(db)
  const readReadingsEraseCount = jest.fn(readEraseCount)
  const shared = { now: () => now, newId: newTestId, onSaved: requestSync }
  const weekly = createWeeklyReviewStore(
    {
      weeklyAnswers: createWeeklyAnswersRepository(db),
      periodicAnswers: createPeriodicAnswersRepository(db),
      healthWeights,
      focus: createFocusRepository(db),
      state: createWeeklyReviewStateRepository(db),
    },
    { ...noWeeklyReviewSafeguards, ...shared, onExternalChange: healthWeightChanges.subscribe, readScoreChanges: () => readScoreChanges(db), isSetupCopied, healthEraseCount: await readEraseCount(), readHealthEraseCount: readEraseCount },
  )
  // The app's own service on a health app with these weights. Read only when a test asks for it.
  const healthApp: { weights: HealthWeight[] } = { weights: [] }
  const healthWeight = createHealthWeightService({
    gate: (inner) => inner,
    adapter: { ...createFakeHealthAdapter('android'), canReadWeights: async () => true, readWeights: async () => healthApp.weights.map(({ day, kg }) => ({ date: day, kilograms: kg, measuredAt: new Date(`${day}T08:00:00`), sourceId: 'scale' })) },
    readFloor: async () => ({ canReadHealth: true, healthImportSince: null }),
    hasHealthConsent: () => createOnboardingRepository(db).hasHealthConsent(),
    readHealthEraseCount: readEraseCount,
    repository: healthWeights,
    now: () => now,
    newId: newTestId,
    onChanged: () => {
      requestSync()
      healthWeightChanges.notify()
    },
  })
  const scoreRepository = createScoreSnapshotRepository(db)
  const scoreSnapshots = storesScores
    ? createScoreSnapshotStore(scoreRepository, {
        now: () => now,
        newId: newTestId,
        deviceId: 'phone-a',
        isScoreNumberGone: () => isScoreNumberGone(db),
        isSetupCopied,
        noteScoringAnswers: (values, options) => noteScoringAnswers(db, values, options),
        scoreChanges: {
          read: () => readScoreChanges(db),
          keepStored: (seen) => keepStoredScoreChanges(db, seen),
          clear: (seen) => clearScoreChanges(db, seen),
        },
        ...(storesScores === true ? {} : storesScores),
      })
    : undefined
  const setupAnswers = createSetupAnswersRepository(db)
  const readings = createHealthNumbersRepository(db)
  const readingSettings = createHealthNumberSettingsRepository(db)
  const readingChanges = createChangeSignal()
  const tobaccoChanges = createChangeSignal()
  const checkInChanges = createChangeSignal()
  const onboardingRepository = createOnboardingRepository(db)
  const i18n = createI18n({ language })
  const fakeServices = createFakeServices({ now: () => now, deleteHealthWeight: healthWeight.deleteWeight, ...services })
  const Providers = ({ children }: { children: ReactNode }) => (
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <I18nextProvider i18n={i18n}>
        <OnboardingProvider
          openStore={async () =>
            createOnboardingStore(onboardingRepository, { now: () => now, newId: newTestId, region: 'GB', language: () => language, profile, setupAnswers, onSetupAnswersChanged: setupAnswersChanges.subscribe, onProfileSaved: requestSync, readHealthEraseCount: readEraseCount })
          }
          services={fakeServices}
        >
          <WeeklyReviewProvider openStore={async () => weekly}>
            <QuitPlanProvider openStore={async () => createQuitPlanStore(tobacco, checkIns, { ...shared, onExternalChange: tobaccoChanges.subscribe })}>
              <SavedReadingsProvider openStore={async () => createSavedReadingsStore({ readings, settings: readingSettings }, { readScoreChanges: () => readScoreChanges(db), onExternalChange: readingChanges.subscribe, readHealthEraseCount: readReadingsEraseCount })}>
                <CheckInProvider openStore={async () => createCheckInStore(checkIns, { ...noCheckInSafeguards, now: () => now, newId: newTestId, scoreSnapshots, onExternalChange: checkInChanges.subscribe })}>
                  {children}
                </CheckInProvider>
              </SavedReadingsProvider>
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
    readings,
    readingSettings,
    readingChanges,
    // The erase count as the saved readings read it, so a test can make it fail.
    readReadingsEraseCount,
    scoreSnapshots,
    scoreRepository,
    setupAnswers,
    // Sync copied the setup answers to their rows, or pulled them.
    setupAnswersChanges,
    // The weekly review's data changed outside its screens: it is read again.
    weeklyChanges: healthWeightChanges,
    // A pull, or a health erase, changed the tobacco row.
    tobaccoChanges,
    // A pull changed check-ins.
    checkInChanges,
    checkIns,
    healthApp,
    healthWeight,
    healthWeights,
    requestSync,
    queued: async () => (await db.getAll<{ table_name: string }>('SELECT table_name FROM sync_outbox ORDER BY table_name')).map((row) => row.table_name),
    periodic: () => db.getAll('SELECT answer_type, answered_on, value, item_answers FROM periodic_answers WHERE deleted = 0'),
    storedAnswers: async () => parseAnswers((await onboardingRepository.loadState())?.answers),
  }
}
