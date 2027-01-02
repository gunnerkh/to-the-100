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
import { fillDrinksFromLogsIn, type DrinksFromLogs } from './drinksFromLogs'
import { readHealthConsentFacts, type HealthConsentFacts } from './healthConsentFacts'
import { healthErasedError, isHealthErasedSince } from './healthErase'
import { checkLatestHealthAnswer, requireHealthAgreement, type HealthRepositoryOptions } from './healthSave'
import { deleteCopiedSetupWeightIn } from './periodicAnswersRepository'
import { saveOnboardingProfileIn } from './profileRepository'
import { changeReviewDayIn, type StoredReviewDay } from './reviewDaysRepository'
import { applySetupChoicesIn, type SetupChoiceChanges } from './setupAnswersRepository'
import { allowSetupHealthAnswerIn, clearRefusedSetupAnswersIn, keepsSetupHealthAnswersIn, type ClearSetupHealthAnswers } from './setupHealthAnswers'
import { StorageError } from './StorageError'
import type { ConsentRecord, OnboardingState, ProfileInput, SqlDatabase, WriteOptions } from './types'
import { setConsentMarketIn, type ConsentMarketSetting } from './userSettingsRepository'

export { consentSyncTable, toConsentSyncRecord } from './consents'

type OnboardingStateRow = {
  current_step: string
  answers: string
  completed_at: string | null
  updated_at: string
}

// With no live profile it becomes a new row, the held onboarding copy: not queued until the first complete pull of `profile`
// settles it (RF-89, profileRepository.ts). `profile.id` is used only for a new row, and only when it is a uuid (the old
// fixed id `local-profile` gets a random one).
export type SetupProfile = {
  profile: ProfileInput
  // The health answers of setup are among what is saved (`keepsSetupHealthAnswers`). After a "no" in the meantime nothing is
  // written, and it throws 'healthConsentRequired'. False: the profile is written without wheelchair use, so the account's
  // stays as it is, and the held copy has none.
  keepsHealthAnswers: boolean
}

export type SaveStateOptions = {
  unlessHealthErasedSince?: number
  // A health answer of setup is among the changes (RF-248).
  needsHealthConsent?: boolean
  // Setup finishes: its profile answers go to the one live profile in the same transaction, so both are stored or neither
  // (RF-248).
  setupProfile?: SetupProfile
  // `drinksFromLogs`: with an alcohol answer among `choices`, drinks logged earlier fill in the check-in (RF-214).
  setupChoices?: { choices: SetupChoiceChanges; drinksFromLogs?: DrinksFromLogs } & Pick<WriteOptions, 'newId' | 'deviceId'>
  // The account's review day changes with it, in the same transaction: both are stored or neither (RF-248).
  reviewDay?: { entry: StoredReviewDay } & Pick<WriteOptions, 'newId' | 'deviceId'>
  // The person deleted the weight from setup, and the state saved here is without it (`deleteCopiedSetupWeightIn`).
  deletedSetupWeight?: { weightKg: number } & Pick<WriteOptions, 'deviceId'>
}

// `kept`: the same decision as if the health agreement counted now. A grant here while `latest` is none counts again after a
// "yes" to that agreement (RF-170).
export type AiConsentFacts = { latest: ConsentRecord | null; kept: ConsentRecord | null; health: HealthConsentFacts }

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
  // `aiLoggingConsent` and the health facts with the saved market, in one transaction, so a sync in between never mixes old and new (RF-172).
  aiConsentFacts: () => Promise<AiConsentFacts>
  // The answer to a market's health-data text: the market and the decision, in one transaction (RF-127).
  // `clearSetupAnswers`: as `clearRefusedSetupAnswers`, in the same transaction, so a "no" never leaves them behind.
  recordHealthDecision: (input: HealthDecisionInput, options?: { clearSetupAnswers?: ClearSetupHealthAnswers }) => Promise<{ aiWithdrawn: boolean }>
  // While setup isn't finished: the health answers given in it go after any "no" to the health agreement that this phone hasn't
  // handled, also from another phone or with a "yes" after it, or when there is no answer (setupHealthAnswers.ts). After a
  // "yes" that no longer counts they stay until the person answers. True when they went.
  clearRefusedSetupAnswers: (clear: ClearSetupHealthAnswers) => Promise<boolean>
  // The health answers of setup may be kept, by the same rule. Sync sends nothing before a "yes" that counts.
  keepsSetupHealthAnswers: () => Promise<boolean>
  // The country picked in Me → Privacy and data (RF-130), without an answer. Queued for sync; the same one again changes
  // nothing.
  saveConsentMarket: (market: ConsentMarketSetting, options: WriteOptions) => Promise<void>
  // Turns the health-data consent off and, when AI logging is on, AI logging too, in one transaction (Dr. Fatima's
  // ruling, 30 Nov 2026). Turning health back on later does not turn AI logging on again.
  withdrawHealthConsent: (input: WithdrawHealthConsentInput) => Promise<{ aiWithdrawn: boolean }>
}

// Typed reads and writes for onboarding. Everything stays in the encrypted database on the phone.
// `onRecordChanged` runs when a profile answer is queued for sync (not for the held onboarding copy).
// `isHealthConsentOn` and `checkHealthAgreement` (for `saveState`) hold the version rules (architecture 13.4). The app always gives them: see `openOnboardingRepository`
// in apps/mobile.
export const createOnboardingRepository = (
  db: SqlDatabase,
  {
    onRecordChanged,
    isHealthConsentOn = latestHealthDecisionIsGrant,
    checkHealthAgreement = checkLatestHealthAnswer,
  }: HealthRepositoryOptions & { isHealthConsentOn?: IsHealthConsentOn } = {},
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

  saveState: (state, { unlessHealthErasedSince, needsHealthConsent = false, setupProfile, setupChoices, reviewDay, deletedSetupWeight } = {}) =>
    db.transaction(async (transaction) => {
      if (await isHealthErasedSince(transaction, unlessHealthErasedSince)) throw healthErasedError()
      if (needsHealthConsent) await requireHealthAgreement(transaction, checkHealthAgreement)
      if (needsHealthConsent && !(await allowSetupHealthAnswerIn(transaction))) throw new StorageError('healthConsentRequired', 'A "no" to the health-data consent is not handled yet; nothing was written.', { refusedAs: 'healthOff' })
      if (setupProfile?.keepsHealthAnswers && !(await keepsSetupHealthAnswersIn(transaction))) throw new StorageError('healthConsentRequired', 'The health-data consent was declined; nothing was written.', { refusedAs: 'healthOff' })
      await transaction.run(
        `INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET current_step = excluded.current_step, answers = excluded.answers,
           completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
        [state.currentStep, state.answers, state.completedAt, state.updatedAt],
      )
      if (setupProfile) {
        const { profile, keepsHealthAnswers } = setupProfile
        await saveOnboardingProfileIn(transaction, profile, state.updatedAt, { keepsHealthAnswers, onRecordChanged })
      }
      const options = setupChoices && { updatedAt: state.updatedAt, newId: setupChoices.newId, deviceId: setupChoices.deviceId }
      await applySetupChoicesIn(transaction, setupChoices?.choices ?? {}, options, onRecordChanged)
      if (options && setupChoices?.drinksFromLogs && setupChoices.choices.alcohol !== undefined) await fillDrinksFromLogsIn(transaction, setupChoices.drinksFromLogs, options, checkHealthAgreement)
      if (reviewDay) await changeReviewDayIn(transaction, reviewDay.entry, { updatedAt: state.updatedAt, newId: reviewDay.newId, deviceId: reviewDay.deviceId })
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

  aiConsentFacts: async () => {
    let facts: AiConsentFacts = { latest: null, kept: null, health: { latest: null, market: null, fetchedFloors: {} } }
    await db.transaction(async (transaction) => {
      facts = {
        latest: await aiLoggingConsentIn(transaction, isHealthConsentOn),
        kept: await aiLoggingConsentIn(transaction, async () => true),
        health: await readHealthConsentFacts(transaction),
      }
    })
    return facts
  },

  recordHealthDecision: async (input, { clearSetupAnswers } = {}) => {
    let outcome = { aiWithdrawn: false }
    await db.transaction(async (transaction) => {
      outcome = await recordHealthDecisionIn(transaction, input, isHealthConsentOn)
      if (clearSetupAnswers) await clearRefusedSetupAnswersIn(transaction, clearSetupAnswers)
    })
    return outcome
  },

  clearRefusedSetupAnswers: async (clear) => {
    let isCleared = false
    await db.transaction(async (transaction) => {
      isCleared = await clearRefusedSetupAnswersIn(transaction, clear)
    })
    return isCleared
  },

  keepsSetupHealthAnswers: () => keepsSetupHealthAnswersIn(db),

  saveConsentMarket: (market, options) => db.transaction((transaction) => setConsentMarketIn(transaction, market, options)),

  withdrawHealthConsent: (input) => withdrawHealthConsentIn(db, input),
})
