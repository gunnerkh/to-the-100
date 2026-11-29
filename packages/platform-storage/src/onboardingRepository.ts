import type { ConsentRecord, OnboardingState, ProfileInput, SqlDatabase } from './types'

type ConsentRow = {
  id: string
  purpose: string
  version: string
  granted: 0 | 1
  recorded_at: string
}

type OnboardingStateRow = {
  current_step: string
  answers: string
  completed_at: string | null
  updated_at: string
}

const toFlag = (value: boolean): 0 | 1 => (value ? 1 : 0)

const toConsentRecord = (row: ConsentRow): ConsentRecord => ({
  id: row.id,
  purpose: row.purpose,
  version: row.version,
  granted: row.granted === 1,
  recordedAt: row.recorded_at,
})

export type OnboardingRepository = {
  loadState: () => Promise<OnboardingState | null>
  saveState: (state: OnboardingState) => Promise<void>
  // Appends a decision; earlier decisions stay in the table as history.
  recordConsent: (consent: ConsentRecord) => Promise<void>
  // The latest decision for a purpose, or null if the user was never asked.
  latestConsent: (purpose: string) => Promise<ConsentRecord | null>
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

  recordConsent: (consent) =>
    db.run(
      'INSERT INTO consents (id, purpose, version, granted, recorded_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      [consent.id, consent.purpose, consent.version, toFlag(consent.granted), consent.recordedAt, consent.recordedAt],
    ),

  latestConsent: async (purpose) => {
    const row = await db.getFirst<ConsentRow>(
      `SELECT id, purpose, version, granted, recorded_at FROM consents
       WHERE purpose = ? AND deleted = 0 ORDER BY recorded_at DESC, rowid DESC LIMIT 1`,
      [purpose],
    )
    return row ? toConsentRecord(row) : null
  },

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
