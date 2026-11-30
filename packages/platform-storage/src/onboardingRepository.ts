import {
  aiLoggingConsentIn,
  latestConsentIn,
  recordConsentIn,
  withdrawHealthConsentIn,
  healthConsentPurpose,
  type WithdrawHealthConsentInput,
} from './consents'
import type { ConsentRecord, OnboardingState, ProfileInput, SqlDatabase } from './types'

export { consentSyncTable, toConsentSyncRecord } from './consents'

type OnboardingStateRow = {
  current_step: string
  answers: string
  completed_at: string | null
  updated_at: string
}

const toFlag = (value: boolean): 0 | 1 => (value ? 1 : 0)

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
  // Inserts or replaces the single local profile.
  saveProfile: (profile: ProfileInput, updatedAt: string) => Promise<void>
}

// Typed reads and writes for onboarding. Everything stays in the encrypted database on the phone.
export const createOnboardingRepository = (db: SqlDatabase): OnboardingRepository => ({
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
    db.run(
      `INSERT INTO profile (id, birth_year, sex, height_cm, wheelchair, region, language, hide_weight, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET birth_year = excluded.birth_year, sex = excluded.sex,
         height_cm = excluded.height_cm, wheelchair = excluded.wheelchair, region = excluded.region,
         language = excluded.language, hide_weight = excluded.hide_weight, updated_at = excluded.updated_at`,
      [
        profile.id,
        profile.birthYear,
        profile.sex,
        profile.heightCm,
        profile.wheelchair === null ? null : toFlag(profile.wheelchair),
        profile.region,
        profile.language,
        toFlag(profile.hideWeight),
        updatedAt,
      ],
    ),
})
