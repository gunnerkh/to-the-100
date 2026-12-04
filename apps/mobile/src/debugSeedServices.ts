import { createOnboardingRepository } from '@tothe100/platform-storage'
import { SQLiteStorage } from 'expo-sqlite/kv-store'
import { appSeedFlags } from './debugSeed'
import { createDevClock, withDevClock, type DevClockStorage } from './devClock'
import { openAppDatabase } from './onboardingServices'

// The app's side of the dev seed (debugSeed.ts): the dev clock and backdating onboarding. Development builds with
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
  const repository = createOnboardingRepository(await openAppDatabase())
  const state = await repository.loadState()
  if (!state?.completedAt) throw new Error('Onboarding is not finished')
  await repository.saveState({ ...state, completedAt, updatedAt: new Date().toISOString() })
}
