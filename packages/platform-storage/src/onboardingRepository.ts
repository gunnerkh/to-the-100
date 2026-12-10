import {
  aiLoggingConsentIn,
  latestConsentIn,
  recordConsentIn,
  withdrawHealthConsentIn,
  healthConsentPurpose,
  type WithdrawHealthConsentInput,
} from './consents'
import { saveOnboardingProfileIn } from './profileRepository'
import type { ConsentRecord, OnboardingState, ProfileInput, SqlDatabase } from './types'
import type { RepositoryHooks } from './weeklyAnswersRepository'

export { consentSyncTable, toConsentSyncRecord } from './consents'

type OnboardingStateRow = {
  current_step: string
  answers: string
  completed_at: string | null
  updated_at: string
}

export type OnboardingRepository = {
  loadState: () => Promise<OnboardingState | null>
  saveState: (state: OnboardingState) => Promise<void>
  // Appends a decision; earlier decisions stay in the table as history. The row and its outbox entry (an insert
  // into the server's `consents`) commit together, so a decision always reaches the server with the next sync.
  // Decision 44: throws StorageError 'healthConsentRequired' (nothing stored) for an AI-logging grant without a
  // granted health-data consent, and 'aiWithdrawalRequired' for a health-data "no" while AI logging is on (use
  // withdrawHealthConsent).
  recordConsent: (consent: ConsentRecord) => Promise<void>
  // The latest decision for a purpose, or null if the user was never asked.
  latestConsent: (purpose: string) => Promise<ConsentRecord | null>
  // The latest health-data decision is a grant. Sync, Snap or say and the AI consent screen ask this first.
  hasHealthConsent: () => Promise<boolean>
  // The AI-logging decision in force under decision 44: the latest one, reported as not granted when the
  // health-data consent is off now or was off when it was granted. Null if never asked.
  aiLoggingConsent: () => Promise<ConsentRecord | null>
  // Turns the health-data consent off and, when AI logging is on, AI logging too, in one transaction (Dr. Fatima's
  // ruling, 30 Nov 2026). Turning health back on later does not turn AI logging on again.
  withdrawHealthConsent: (input: WithdrawHealthConsentInput) => Promise<{ aiWithdrawn: boolean }>
  // Writes the onboarding answers to the one live profile (RF-89, profileRepository.ts). With no live row it stores a new
  // row as the held onboarding copy: not queued until the first complete pull of `profile` settles it. `profile.id` is
  // used only for a new row, and only when it is a uuid (the old fixed id `local-profile` gets a random one).
  saveProfile: (profile: ProfileInput, updatedAt: string) => Promise<void>
}

// Typed reads and writes for onboarding. Everything stays in the encrypted database on the phone.
// `onRecordChanged` runs when a profile answer is queued for sync (not for the held onboarding copy).
export const createOnboardingRepository = (db: SqlDatabase, { onRecordChanged }: RepositoryHooks = {}): OnboardingRepository => ({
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

  saveState: (state) =>
    db.run(
      `INSERT INTO onboarding_state (id, current_step, answers, completed_at, updated_at) VALUES (1, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET current_step = excluded.current_step, answers = excluded.answers,
         completed_at = excluded.completed_at, updated_at = excluded.updated_at`,
      [state.currentStep, state.answers, state.completedAt, state.updatedAt],
    ),

  recordConsent: (consent) => recordConsentIn(db, consent),

  latestConsent: (purpose) => latestConsentIn(db, purpose),

  hasHealthConsent: async () => (await latestConsentIn(db, healthConsentPurpose))?.granted === true,

  aiLoggingConsent: () => aiLoggingConsentIn(db),

  withdrawHealthConsent: (input) => withdrawHealthConsentIn(db, input),

  saveProfile: (profile, updatedAt) =>
    db.transaction((transaction) => saveOnboardingProfileIn(transaction, profile, updatedAt, onRecordChanged)),
})
