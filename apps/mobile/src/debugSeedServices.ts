import type { HealthWeight } from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { SQLiteStorage } from 'expo-sqlite/kv-store'
import { appSeedFlags } from './debugSeed'
import { createDevClock, withDevClock, type DevClockStorage } from './devClock'
import { openOnboardingRepository } from './healthConsent'
import type { ProfileAnswers } from './onboardingAnswers'
import { openAppDatabase, openAppSync } from './onboardingServices'

// The app's side of the dev seed (debugSeed.ts): the dev clock, backdating onboarding and the synced profile. Development builds with
// EXPO_PUBLIC_E2E_SEED=1 only: the root layout applies the clock through `withAppDevClock`, which leaves a release
// build's services untouched, and only the seed routes (app/debug/seed-home.tsx, app/debug/seed-quit-plan.tsx) move the
// clock; only seed-home moves the onboarding day.

const offsetKey = 'devClockOffsetMs'

// A small plain key-value file, apart from the encrypted database: it holds one number and no personal data, it is
// read synchronously (`now()` is synchronous), and it is cleared with the app's data. Opened on first use only.
let storage: SQLiteStorage | null = null
const kvStorage = (): SQLiteStorage => {
  storage ??= new SQLiteStorage('tothe100-dev-clock.db')
  return storage
}

const devClockStorage: DevClockStorage = {
  read: () => kvStorage().getItemSync(offsetKey),
  write: (value) => {
    if (value === null) kvStorage().removeItemSync(offsetKey)
    else kvStorage().setItemSync(offsetKey, value)
  },
}

export const appDevClock = createDevClock({ storage: devClockStorage })

/** The app's services with the dev clock, in a development build bundled with the seed flag; otherwise unchanged. */
export const withAppDevClock = <Services extends { now: () => Date }>(services: Services): Services =>
  withDevClock(services, appSeedFlags(), appDevClock)

/**
 * Moves when onboarding finished (`onboarding_state.completed_at`), so the app counts its first days from then.
 * The onboarding store never moves it (the first completion time is kept), so the seed writes the row itself and
 * then reloads onboarding.
 */
export const moveAppOnboardingFinish = async (completedAt: string): Promise<void> => {
  const repository = openOnboardingRepository(await openAppDatabase())
  const state = await repository.loadState()
  if (!state?.completedAt) throw new Error('Onboarding is not finished')
  await repository.saveState({ ...state, completedAt, updatedAt: new Date().toISOString() })
}

/**
 * Writes a scenario's profile to the synced profile row (RF-89), a real write like an edit in Me. The onboarding store
 * lays that row's birth year, sex, height, wheelchair and hide weight over the answers on every load, so on a fresh
 * install (a row with those unanswered) the seeded body values would be blanked at the next reload.
 */
export const saveAppSeedProfile = async ({ birthYear, sex, heightCm, wheelchair, hideWeight }: ProfileAnswers): Promise<void> => {
  const sync = await openAppSync()
  await sync.profile.save(
    { birthYear, sex, heightCm, wheelchair, hideWeight },
    { updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: sync.deviceId },
  )
}

/**
 * Writes a scenario's weights from the health app through the app's own repository, one reading each, oldest first.
 * `isAllowed: false`: a missing day never counts as deleted. `arePastDaysSaved: false`: the older one stays next to the newer.
 */
export const saveAppSeedHealthWeights = async (weights: readonly HealthWeight[], today: string): Promise<void> => {
  const sync = await openAppSync()
  for (const weight of weights) {
    await sync.healthWeights.settleReading(
      { weights: [weight], fromDay: weight.day, toDay: weight.day, isAllowed: false },
      { today, arePastDaysSaved: false, updatedAt: new Date().toISOString(), newId: randomUUID, deviceId: sync.deviceId },
    )
  }
}
