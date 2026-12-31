import {
  aiLoggingConsentIn,
  latestConsentIn,
  latestHealthDecisionIsGrant,
  recordConsentIn,
  recordHealthDecisionIn,
  withdrawHealthConsentIn,
  type HealthDecisionInput,
  type IsHealthConsentOn,
  type WithdrawHealthConsentInput,
} from './consents'
import { readHealthConsentFacts, type HealthConsentFacts } from './healthConsentFacts'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { deleteCopiedSetupWeightIn } from './periodicAnswersRepository'
import { saveOnboardingProfileIn } from './profileRepository'
import { applySetupChoicesIn, type SetupChoiceChanges } from './setupAnswersRepository'
import { StorageError } from './StorageError'
import type { ConsentRecord, OnboardingState, ProfileInput, SqlDatabase, WriteOptions } from './types'
import { setConsentMarketIn, type ConsentMarketSetting } from './userSettingsRepository'
import type { RepositoryHooks } from './weeklyAnswersRepository'

export { consentSyncTable, toConsentSyncRecord } from './consents'

type OnboardingStateRow = {
  current_step: string
  answers: string
  completed_at: string | null
  updated_at: string
}

export type SaveStateOptions = {
  unlessHealthErasedSince?: number
  // A health answer of setup is among the changes (RF-248).
  needsHealthConsent?: boolean
  // The answers hold health answers of setup that were kept because the latest answer was a "yes", also one that no longer
  // counts (`saveProfile`). After a "no" in the meantime nothing is written, and it throws 'healthConsentRequired'.
  unlessHealthRefused?: boolean
  setupChoices?: { choices: SetupChoiceChanges } & Pick<WriteOptions, 'newId' | 'deviceId'>
  // The person deleted the weight from setup, and the state saved here is without it (`deleteCopiedSetupWeightIn`).
  deletedSetupWeight?: { weightKg: number } & Pick<WriteOptions, 'deviceId'>
}

// The onboarding answers without the health answers given in setup. The same text when there are none.
export type ClearSetupHealthAnswers = (answers: string) => string

export type OnboardingRepository = {
  loadState: () => Promise<OnboardingState | null>
  // With `unlessHealthErasedSince` (RF-134, RF-160): after a health erase since that count nothing is written, and it
  // throws `healthErased` (`isHealthErasedError`).
  // With `needsHealthConsent`: with the health-data consent off nothing is written, and it throws 'healthConsentRequired'.
  // `setupChoices`: the setup answers the person gave or removed now, with what a new row needs (RF-210,
  // setupAnswersRepository.ts).
  saveState: (state: OnboardingState, options?: SaveStateOptions) => Promise<void>
  // Appends a decision; earlier decisions stay in the table as history. The row and its outbox entry (an insert
  // into the server's `consents`) commit together, so a decision always reaches the server with the next sync.
  // Decision 44: throws StorageError 'healthConsentRequired' (nothing stored) for an AI-logging grant without a
  // granted health-data consent, and 'aiWithdrawalRequired' for a health-data "no" while AI logging is on (use
  // withdrawHealthConsent).
  recordConsent: (consent: ConsentRecord) => Promise<void>
  // The latest decision for a purpose, or null if the user was never asked.
  latestConsent: (purpose: string) => Promise<ConsentRecord | null>
  // The latest decision, the saved market and the fetched floors, read together (healthConsentFacts.ts).
  healthConsentFacts: () => Promise<HealthConsentFacts>
  // The health-data consent is on (`isHealthConsentOn`, or the latest decision is a grant without it). Sync, Snap or
  // say and the AI consent screen ask this first.
  hasHealthConsent: () => Promise<boolean>
  // The AI-logging decision in force under decision 44: the latest one, reported as not granted when the
  // health-data consent is off now or was off when it was granted. Null if never asked.
  aiLoggingConsent: () => Promise<ConsentRecord | null>
  // The answer to a market's health-data text: the market and the decision, in one transaction (RF-127).
  // `clearSetupAnswers`: as `clearRefusedSetupAnswers`, in the same transaction, so a "no" never leaves them behind.
  recordHealthDecision: (input: HealthDecisionInput, options?: { clearSetupAnswers?: ClearSetupHealthAnswers }) => Promise<{ aiWithdrawn: boolean }>
  // While setup isn't finished: the health answers given in it go when the latest answer to the health agreement is "no", also
  // from another phone, or when there is none. After a "yes" that no longer counts they stay until the person answers
  // (docs/compliance/rulings-2026-12-31-setup-profile.md).
  clearRefusedSetupAnswers: (clear: ClearSetupHealthAnswers) => Promise<void>
  // The country picked in Me → Privacy and data (RF-130), without an answer. Queued for sync; the same one again changes
  // nothing.
  saveConsentMarket: (market: ConsentMarketSetting, options: WriteOptions) => Promise<void>
  // Turns the health-data consent off and, when AI logging is on, AI logging too, in one transaction (Dr. Fatima's
  // ruling, 30 Nov 2026). Turning health back on later does not turn AI logging on again.
  withdrawHealthConsent: (input: WithdrawHealthConsentInput) => Promise<{ aiWithdrawn: boolean }>
  // Writes the onboarding answers to the one live profile (RF-89, profileRepository.ts). With no live row it stores a new
  // row as the held onboarding copy: not queued until the first complete pull of `profile` settles it. `profile.id` is
  // used only for a new row, and only when it is a uuid (the old fixed id `local-profile` gets a random one). `guard`: as
  // `saveState` (wheelchair use is a health answer). After a "no", or with no answer, the rest is written without wheelchair
  // use (RF-248): the account's stays as it is, and the held copy has none. After a "yes" that no longer counts it is
  // written, and sync sends nothing before a new "yes". Answers whether the health answers of setup may be kept.
  saveProfile: (profile: ProfileInput, updatedAt: string, guard?: { unlessHealthErasedSince?: number }) => Promise<boolean>
}

const clearRefusedSetupAnswersIn = async (transaction: SqlDatabase, clear: ClearSetupHealthAnswers): Promise<void> => {
  // The answer as given, not whether it counts: a "yes" that waits for a new answer keeps them.
  if (await latestHealthDecisionIsGrant(transaction)) return
  const row = await transaction.getFirst<Pick<OnboardingStateRow, 'answers'>>('SELECT answers FROM onboarding_state WHERE id = 1 AND completed_at IS NULL')
  if (!row) return
  const answers = clear(row.answers)
  if (answers !== row.answers) await transaction.run('UPDATE onboarding_state SET answers = ? WHERE id = 1', [answers])
}

// Typed reads and writes for onboarding. Everything stays in the encrypted database on the phone.
// `onRecordChanged` runs when a profile answer is queued for sync (not for the held onboarding copy).
// `isHealthConsentOn` holds the version rules (architecture 13.4). The app always gives it: see `openOnboardingRepository`
// in apps/mobile.
export const createOnboardingRepository = (
  db: SqlDatabase,
  { onRecordChanged, isHealthConsentOn = latestHealthDecisionIsGrant }: RepositoryHooks & { isHealthConsentOn?: IsHealthConsentOn } = {},
): OnboardingRepository => ({
  loadState: async () => {
    const row = await db.getFirst<OnboardingStateRow>(
      'SELECT current_step, answers, completed_at, updated_at FROM onboarding_state WHERE id = 1',
    )
    if (!row) return null
    return {
      currentStep: row.current_step,
      answers: row.answers,
      completedAt: row.completed_at,
      updatedAt: row.updated_at,
    }
  },

  saveState: (state, { unlessHealthErasedSince, needsHealthConsent = false, unlessHealthRefused = false, setupChoices, deletedSetupWeight } = {}) =>
    db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
      if (needsHealthConsent && !(await isHealthConsentOn(transaction))) throw new StorageError('healthConsentRequired', 'A health answer of setup needs the health-data consent; nothing was written.')
      if (unlessHealthRefused && !(await latestHealthDecisionIsGrant(transaction))) throw new StorageError('healthConsentRequired', 'The health-data consent was declined; nothing was written.')
      await transaction.run(
        `INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET current_step = excluded.current_step, answers = excluded.answers,
           completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
        [state.currentStep, state.answers, state.completedAt, state.updatedAt],
      )
      const options = setupChoices && { updatedAt: state.updatedAt, newId: setupChoices.newId, deviceId: setupChoices.deviceId }
      await applySetupChoicesIn(transaction, setupChoices?.choices ?? {}, options, onRecordChanged)
      if (deletedSetupWeight && state.completedAt !== null) {
        const { weightKg, deviceId } = deletedSetupWeight
        await deleteCopiedSetupWeightIn(transaction, { weightKg, completedAt: state.completedAt }, { updatedAt: state.updatedAt, deviceId }, onRecordChanged)
      }
    }),

  recordConsent: (consent) => recordConsentIn(db, consent, isHealthConsentOn),

  latestConsent: (purpose) => latestConsentIn(db, purpose),

  healthConsentFacts: () => readHealthConsentFacts(db),

  hasHealthConsent: () => isHealthConsentOn(db),

  aiLoggingConsent: () => aiLoggingConsentIn(db, isHealthConsentOn),

  recordHealthDecision: async (input, { clearSetupAnswers } = {}) => {
    let outcome = { aiWithdrawn: false }
    await db.transaction(async (transaction) => {
      outcome = await recordHealthDecisionIn(transaction, input, isHealthConsentOn)
      if (clearSetupAnswers) await clearRefusedSetupAnswersIn(transaction, clearSetupAnswers)
    })
    return outcome
  },

  clearRefusedSetupAnswers: (clear) => db.transaction((transaction) => clearRefusedSetupAnswersIn(transaction, clear)),

  saveConsentMarket: (market, options) => db.transaction((transaction) => setConsentMarketIn(transaction, market, options)),

  withdrawHealthConsent: (input) => withdrawHealthConsentIn(db, input),

  saveProfile: async (profile, updatedAt, { unlessHealthErasedSince } = {}) => {
    let keepsHealthAnswers = false
    await db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
      keepsHealthAnswers = await latestHealthDecisionIsGrant(transaction)
      await saveOnboardingProfileIn(transaction, profile, updatedAt, { keepsHealthAnswers, onRecordChanged })
    })
    return keepsHealthAnswers
  },
})
