import type { HealthWeight, HealthNumbersRepository } from '@tothe100/platform-storage'
import { randomUUID } from 'expo-crypto'
import { SQLiteStorage } from 'expo-sqlite/kv-store'
import { addDays } from './checkInAnswers'
import { appSeedFlags, type SeedPastWeek, type SeedReading } from './debugSeed'
import { createDevClock, withDevClock, type DevClockStorage } from './devClock'
import { openOnboardingRepository } from './healthConsent'
import type { ProfileAnswers } from './onboardingAnswers'
import { appReadingChanges, openAppDatabase, openAppSync } from './onboardingServices'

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

/** Writes the focus, its counted days and the weekly answers of a scenario's past weeks through the app's own repositories. */
export const saveAppSeedPastWeeks = async (weeks: readonly SeedPastWeek[]): Promise<void> => {
  const { weeklyAnswers, focus: focusRows, focusDays, deviceId } = await openAppSync()
  const stamp = () => ({ updatedAt: new Date().toISOString(), newId: randomUUID, deviceId })
  for (const { firstDay: weekStart, focus: { pillar, action, doneDays }, answers } of weeks) {
    await weeklyAnswers.saveAnswers(weekStart, answers, stamp())
    await focusRows.saveFocus({ weekStart, pillar, action, progressDays: 0, dismissedPillars: [], countsFrom: null }, stamp())
    const days = Array.from({ length: doneDays }, (_, index) => addDays(weekStart, index))
    await focusDays.insertFocusDays(days.map((day) => ({ weekStart, day, action, source: 'tap' as const, markedOn: day })), stamp())
  }
}

// Marks the readings the seed wrote, so opening another link takes only those away.
const seedReadingIdStart = '5eed0000'
const newSeedReadingId = () => `${seedReadingIdStart}${randomUUID().slice(seedReadingIdStart.length)}`

type SeedStamp = () => { updatedAt: string; newId: () => string; deviceId: string }

/**
 * Takes the seed's earlier readings away on every phone, and never as "deleted here": the same time is written again. One
 * from the health app goes as if it was gone there, by a read of that moment only. One without its numbers here goes only on
 * this phone: the server may not know it.
 */
const removeSeedReadings = async (healthNumbers: HealthNumbersRepository, stamp: SeedStamp) => {
  const isSeeded = ({ id }: { id: string }) => id.startsWith(seedReadingIdStart)
  for (const { id } of (await healthNumbers.listReadings()).filter(isSeeded)) await healthNumbers.deleteReading(id, stamp())
  const imported = (await healthNumbers.listImportedReadings()).filter(isSeeded)
  for (const { measuredAt } of imported.filter(({ numbers }) => numbers)) {
    await healthNumbers.settleImported({ readings: [], from: measuredAt, to: measuredAt, isAllowed: true }, stamp())
  }
  // The rest: readings without their numbers, and what is left of deleted ones. One deleted by hand in the app is marked, and
  // the same time couldn't be written again. The deletes for the other phones wait in the queue by themselves.
  await healthNumbers.removeRecords((await healthNumbers.listIds()).filter((id) => isSeeded({ id })))
}

/**
 * Writes a scenario's blood pressures, oldest first, through the app's own repository: an import of one reading each and the
 * answer, or a row as sync brings it from another phone. It never reads the health app. Those of an earlier link go first.
 */
export const saveAppSeedReadings = async (seeded: readonly SeedReading[]): Promise<void> => {
  const { healthNumbers, deviceId } = await openAppSync()
  const stamp = () => ({ updatedAt: new Date().toISOString(), newId: newSeedReadingId, deviceId })
  await removeSeedReadings(healthNumbers, stamp)
  for (const { from, measuredOn, measuredAt, top, bottom, answer } of seeded) {
    if (from === 'typed') {
      if (!answer) throw new Error('A typed reading always has an answer')
      await healthNumbers.insertReading({ numberType: 'blood_pressure', value: top, valueSecondary: bottom, unit: 'mmHg', measuredOn, inTargetRange: answer, source: 'manual' }, stamp())
    } else if (from === 'otherPhone') {
      const updatedAt = new Date().toISOString()
      await healthNumbers.putSyncRecords([
        { id: newSeedReadingId(), updatedAt, deleted: false, deviceId: null, numberType: 'blood_pressure', value: null, valueSecondary: null, unit: 'mmHg', measuredOn, inTargetRange: answer, source: 'health', savedAt: updatedAt, measuredAt },
      ])
    } else {
      await healthNumbers.settleImported({ readings: [{ measuredAt, measuredOn, systolic: top, diastolic: bottom }], from: measuredAt, to: measuredAt, isAllowed: false }, stamp())
      const saved = (await healthNumbers.listImportedReadings()).find((reading) => reading.measuredAt === measuredAt)
      if (answer && saved) await healthNumbers.answerImported(saved.id, answer, stamp())
    }
  }
  appReadingChanges.notify()
}
