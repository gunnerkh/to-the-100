import type { OnboardingRepository } from '@tothe100/platform-storage'
import { parseAnswers, serializeAnswers, type ConsentDecision, type OnboardingAnswers } from './onboardingAnswers'
import { isOnboardingStep, type OnboardingStep } from './onboardingFlow'

export type OnboardingSnapshot = {
  answers: OnboardingAnswers
  currentStep: OnboardingStep
  completed: boolean
}

// What a restart reads back: the snapshot plus the latest health-data decision from the consents table.
// `completedAt` is when onboarding first finished (ISO time), null before that.
export type LoadedOnboarding = OnboardingSnapshot & { healthConsent: ConsentDecision | null; completedAt: string | null }

export type ConsentDecisionInput = {
  purpose: string
  version: string
  granted: boolean
}

// Everything onboarding writes. Local only: nothing here talks to a server.
export type OnboardingStore = {
  load: () => Promise<LoadedOnboarding>
  // The latest health-data decision alone, read from the consents table.
  loadHealthConsent: () => Promise<ConsentDecision | null>
  // The health-data decision changed outside onboarding (Me, Snap or say, or a pull from another phone). Returns an
  // unsubscribe function. Absent when nothing outside onboarding can change it.
  onExternalChange?: (listener: () => void) => () => void
  save: (snapshot: OnboardingSnapshot) => Promise<void>
  // Rejects when the row could not be written: callers must not act on a decision that is not stored.
  recordConsent: (decision: ConsentDecisionInput) => Promise<void>
  saveProfile: (answers: OnboardingAnswers) => Promise<void>
}

export type OnboardingStoreDependencies = {
  // The consent purpose whose latest decision `load` returns.
  consentPurpose: string
  now: () => Date
  newId: () => string
  // Device region and app language, stored with the profile (architecture doc 5.1).
  region: string | null
  language: string
  onHealthConsentChanged?: OnboardingStore['onExternalChange']
}

// Fixed id: the phone has one local profile until sign-in links it to an account.
export const localProfileId = 'local-profile'

export const firstStep: OnboardingStep = 'welcome'

export const createOnboardingStore = (
  repository: OnboardingRepository,
  { consentPurpose, now, newId, region, language, onHealthConsentChanged }: OnboardingStoreDependencies,
): OnboardingStore => {
  // The first completion time is kept; later saves never move it.
  let completedAt: string | null = null

  const loadHealthConsent = async (): Promise<ConsentDecision | null> => {
    const consent = await repository.latestConsent(consentPurpose)
    return consent ? (consent.granted ? 'granted' : 'declined') : null
  }

  return {
    load: async () => {
      const [state, healthConsent] = await Promise.all([repository.loadState(), loadHealthConsent()])
      completedAt = state?.completedAt ?? null
      return {
        answers: parseAnswers(state?.answers),
        currentStep: state && isOnboardingStep(state.currentStep) ? state.currentStep : firstStep,
        completed: completedAt !== null,
        healthConsent,
        completedAt,
      }
    },

    loadHealthConsent,

    onExternalChange: onHealthConsentChanged,

    save: async ({ answers, currentStep, completed }) => {
      const timestamp = now().toISOString()
      const nextCompletedAt = completed ? (completedAt ?? timestamp) : null
      await repository.saveState({
        currentStep,
        answers: serializeAnswers(answers),
        completedAt: nextCompletedAt,
        updatedAt: timestamp,
      })
      completedAt = nextCompletedAt
    },

    recordConsent: ({ purpose, version, granted }) =>
      repository.recordConsent({ id: newId(), purpose, version, granted, recordedAt: now().toISOString() }),

    saveProfile: ({ profile }) =>
      repository.saveProfile(
        {
          id: localProfileId,
          birthYear: profile.birthYear,
          sex: profile.sex,
          heightCm: profile.heightCm,
          wheelchair: profile.wheelchair,
          region,
          language,
          hideWeight: profile.hideWeight,
        },
        now().toISOString(),
      ),
  }
}
