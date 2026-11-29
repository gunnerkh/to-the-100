// Test helper only: nothing in the app imports this file.
import type { CheckInAnswers, CheckInRecord } from '@tothe100/platform-storage'
import type { ReactNode } from 'react'
import { emptyAnswers as emptyCheckIn } from './checkInAnswers'
import type { CheckInStore } from './checkInStore'
import { CheckInProvider } from './components'
import { healthConsentPurpose } from './consts'
import type { CheckInSettings, OnboardingServices } from './hooks'
import { emptyAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { createFakeServices, createMemoryRepository, OnboardingTestProviders, type MemoryRepository } from './onboardingTestHarness'

export type MemoryCheckInStore = CheckInStore & { records: CheckInRecord[]; failNextWrite: boolean }

const answerKeys = Object.keys(emptyCheckIn) as (keyof CheckInAnswers)[]

// Same contract as the SQLite repository (platform-storage checkInRepository), in memory.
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
    loadDays: async (dateKeys) => store.records.filter((record) => dateKeys.includes(record.day)),
    saveAnswers: async (day, answers) => {
      failIfAsked()
      const next = upsert(day, answers)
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

export type CheckInSetup = {
  onboarding?: Partial<OnboardingAnswers>
  consent?: boolean
  now?: Date
  records?: CheckInRecord[]
  settings?: CheckInSettings
  // When onboarding finished (ISO time); Home counts the baseline and review days from it.
  completedAt?: string
  services?: Partial<OnboardingServices>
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
}: CheckInSetup = {}) => {
  const repository: MemoryRepository = createMemoryRepository({
    currentStep: 'save',
    answers: serializeAnswers({ ...emptyAnswers, alcohol: 'yes', ...onboarding }),
    completedAt,
    updatedAt: 't',
  })
  repository.consents.push({ id: 'consent', purpose: healthConsentPurpose, version: 'v', granted: consent, recordedAt: 't' })
  const services: OnboardingServices = createFakeServices({ now: () => now, ...serviceOverrides })
  const store = createMemoryCheckInStore(records)
  const Providers = ({ children }: { children: ReactNode }) => (
    <OnboardingTestProviders repository={repository} services={services}>
      <CheckInProvider openStore={async () => store} settings={settings}>
        {children}
      </CheckInProvider>
    </OnboardingTestProviders>
  )
  return { store, Providers }
}
