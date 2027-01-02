// Test helper only: nothing in the app imports this file.
import { StorageError, type CheckInAnswers, type CheckInRecord, type HealthSaveRefusal, type TobaccoInput, type TobaccoRecord } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { emptyAnswers as emptyCheckIn } from './checkInAnswers'
import type { CheckInStore } from './checkInStore'
import { CheckInProvider, QuitPlanProvider, QuitPlanToastHost } from './components'
import { consentMarketFor } from './consts'
import type { CheckInSettings, OnboardingServices } from './hooks'
import type { MealLogStore } from './mealLogStore'
import { drinksAnswerFor, maxDrinksAnswer } from './snapItems'
import { emptyAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import type { OnboardingStoreDependencies, SyncedProfile } from './onboardingStore'
import type { QuitPlanStore } from './quitPlanStore'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders, type MemoryRepository, storeMemoryHealthDecision } from './onboardingTestHarness'

export type MemoryCheckInStore = CheckInStore & { records: CheckInRecord[]; failNextWrite: boolean; refusesAs: HealthSaveRefusal | null }

/** As the repository does in one transaction: a meal log also fills in that day's check-in, here in the memory store. */
export const fillsIn = <Store extends MealLogStore>(mealLogs: Store, checkIns: MemoryCheckInStore): Store => {
  const { addLog } = mealLogs
  mealLogs.addLog = async (day, log, options) => {
    if (checkIns.failNextWrite) {
      checkIns.failNextWrite = false
      throw new Error('disk full')
    }
    const saved = await addLog(day, log, options)
    const current = checkIns.records.find((record) => record.day === day)
    const isOwnAnswer = (current?.drinks ?? null) !== null && !current?.drinksFromLog
    const fillsDrinks = options.fillsDrinks && !isOwnAnswer && checkIns.refusesAs === null
    const { goodGroups, limitGroups } = log
    // To a number from another phone's log only what this log adds to this phone's own, as in `saveLogIn`.
    const ownAfter = drinksAnswerFor(saved.alcoholGrams)
    const ownBefore = drinksAnswerFor(saved.alcoholGrams - log.alcoholGrams)
    const drinks = Math.min(maxDrinksAnswer, current?.drinks == null ? ownAfter : current.drinks + ownAfter - ownBefore)
    const filled: Partial<CheckInRecord> = {
      ...(goodGroups.length > 0 ? { goodGroups: [...new Set([...(current?.goodGroups ?? []), ...goodGroups])] } : {}),
      ...(limitGroups.length > 0 ? { limitAnswer: true, limitGroups: [...new Set([...(current?.limitGroups ?? []), ...limitGroups])] } : {}),
      ...(fillsDrinks ? { drinks, drinksFromLog: true } : {}),
    }
    if (Object.keys(filled).length === 0) return saved
    checkIns.records = [
      ...checkIns.records.filter((record) => record.day !== day),
      { ...emptyCheckIn, id: `logged-${day}`, doneAt: null, ...current, ...filled, day, updatedAt: 't' },
    ].sort((a, b) => a.day.localeCompare(b.day))
    return saved
  }
  return mealLogs
}

const answerKeys = Object.keys(emptyCheckIn) as (keyof CheckInAnswers)[]

// Same contract as the SQLite repository (platform-storage checkInRepository), in memory. It knows no health agreement: set
// `refusesAs` for one that doesn't count.
export const createMemoryCheckInStore = (initial: CheckInRecord[] = []): MemoryCheckInStore => {
  let ids = 0
  const upsert = (day: string, change: Partial<CheckInRecord>) => {
    const current = store.records.find((record) => record.day === day)
    const next: CheckInRecord = { ...emptyCheckIn, id: `c-${(ids += 1)}`, doneAt: null, ...current, ...change, day, updatedAt: 't' }
    store.records = [...store.records.filter((record) => record.day !== day), next].sort((a, b) => a.day.localeCompare(b.day))
    return next
  }
  const failIfAsked = () => {
    if (store.failNextWrite) {
      store.failNextWrite = false
      throw new Error('disk full')
    }
  }
  const store: MemoryCheckInStore = {
    records: initial,
    failNextWrite: false,
    refusesAs: null,
    loadDays: async (dateKeys) => store.records.filter((record) => dateKeys.includes(record.day)),
    saveAnswers: async (day, answers, guard) => {
      failIfAsked()
      const isRefusable = guard?.needsHealthConsent || (answers.drinks ?? null) !== null || (answers.smokeFree ?? null) !== null
      if (store.refusesAs && isRefusable) throw new StorageError('healthConsentRequired', 'RF-250', { refusedAs: store.refusesAs })
      if (guard?.onlyIfNoRecord && store.records.some((record) => record.day === day)) return
      const next = upsert(day, { ...answers, ...(answers.drinks === undefined ? {} : { drinksFromLog: undefined }) })
      if (answerKeys.every((key) => next[key] === null)) upsert(day, { doneAt: null })
    },
    setDoneAt: async (day, doneAt) => {
      failIfAsked()
      upsert(day, { doneAt })
    },
  }
  return store
}

export const checkInRecord = (day: string, answers: Partial<CheckInRecord> = {}): CheckInRecord => ({
  ...emptyCheckIn,
  id: `seed-${day}`,
  day,
  doneAt: null,
  updatedAt: 't',
  ...answers,
})

export type MemoryQuitPlanStore = QuitPlanStore & { row: TobaccoRecord | null; saves: TobaccoInput[]; failNextWrite: boolean }

// Same contract as the SQLite tobacco repository (one live row), reading check-ins from the check-in store.
export const createMemoryQuitPlanStore = (checkIns: MemoryCheckInStore, initial: TobaccoInput | null = null): MemoryQuitPlanStore => {
  const store: MemoryQuitPlanStore = {
    row: initial ? { ...initial, id: 'tobacco-1', updatedAt: 't' } : null,
    saves: [],
    failNextWrite: false,
    load: async () => store.row,
    save: async (row) => {
      if (store.failNextWrite) {
        store.failNextWrite = false
        throw new Error('disk full')
      }
      store.saves.push(row)
      store.row = { ...row, id: store.row?.id ?? 'tobacco-1', updatedAt: 't' }
    },
    edit: async (change) => {
      const next = store.row && change(store.row)
      if (next) await store.save(next)
      return Boolean(next)
    },
    stopPlan: async () => {
      if (store.row?.status !== 'quitting') return false
      await store.save({ ...store.row, status: 'current', quitDate: null })
      return true
    },
    requireAgreement: async () => undefined,
    saveOnboardingCopy: async (row) => {
      if (store.row) return false
      store.saves.push(row)
      store.row = { ...row, id: 'tobacco-1', updatedAt: 't' }
      return true
    },
    loadCheckIns: async (firstDay, lastDay) => checkIns.records.filter((record) => record.day >= firstDay && record.day <= lastDay),
  }
  return store
}

export type CheckInSetup = {
  onboarding?: Partial<OnboardingAnswers>
  consent?: boolean
  now?: Date
  records?: CheckInRecord[]
  settings?: CheckInSettings
  // When onboarding finished (ISO time); Home counts the baseline and review days from it. Null: not finished yet.
  completedAt?: string | null
  services?: Partial<OnboardingServices>
  // With a quit plan provider (the app's order): the tobacco row, or null for the one-time copy from onboarding.
  tobacco?: TobaccoInput | null
  // The synced profile row (RF-89) the onboarding store lays over the answers on every load. Left out: none.
  syncedProfile?: SyncedProfile | null
  language?: string
  // A change of the health-data decision outside onboarding (Me, sync).
  onHealthConsentChanged?: OnboardingStoreDependencies['onHealthConsentChanged']
  // The health erase count the onboarding store reads (RF-101). Left out: none.
  readHealthEraseCount?: () => Promise<number>
}

// A user who finished onboarding (a drinker by default, with score consent).
export const setUpCheckIn = ({
  onboarding = {},
  consent = true,
  now = new Date(2026, 10, 30, 15, 0),
  records = [],
  settings,
  completedAt = '2026-11-20T10:00:00.000Z',
  services: serviceOverrides = {},
  tobacco,
  syncedProfile,
  language,
  onHealthConsentChanged,
  readHealthEraseCount,
}: CheckInSetup = {}) => {
  const repository: MemoryRepository = createMemoryRepository({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', ...onboarding }),
    completedAt,
    updatedAt: 't',
  })
  const services: OnboardingServices = createFakeServices({ now: () => now, ...serviceOverrides })
  storeMemoryHealthDecision(repository, consent, consentMarketFor(services.region))
  const store = createMemoryCheckInStore(records)
  const quitPlanStore = tobacco === undefined ? null : createMemoryQuitPlanStore(store, tobacco)
  const openQuitPlanStore = async () => quitPlanStore as QuitPlanStore
  const profileRow = { value: syncedProfile ?? null }
  const profile = syncedProfile === undefined ? undefined : { load: async () => profileRow.value }
  const Providers = ({ children }: { children: ReactNode }) => {
    const checkIn = (
      <CheckInProvider openStore={async () => store} settings={settings}>
        {children}
      </CheckInProvider>
    )
    return (
      <OnboardingTestProviders repository={repository} services={services} profile={profile} language={language} onHealthConsentChanged={onHealthConsentChanged} readHealthEraseCount={readHealthEraseCount}>
        {quitPlanStore ? (
          <QuitPlanProvider openStore={openQuitPlanStore}>
            {checkIn}
            <QuitPlanToastHost />
          </QuitPlanProvider>
        ) : (
          checkIn
        )}
      </OnboardingTestProviders>
    )
  }
  return { store, quitPlanStore, repository, profileRow, Providers }
}
