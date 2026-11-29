import type { OnboardingRepository } from '@tothe100/platform-storage'
import { parseAnswers, serializeAnswers, type OnboardingAnswers } from './onboardingAnswers'
import { isOnboardingStep, type OnboardingStep } from './onboardingFlow'

export type OnboardingSnapshot = {
  answers: OnboardingAnswers
  currentStep: OnboardingStep
  completed: boolean
}

export type ConsentDecisionInput = {
  purpose: string
  version: string
  granted: boolean
}

// Everything onboarding writes. Local only: nothing here talks to a server.
export type OnboardingStore = {
  load: () => Promise<OnboardingSnapshot>
  save: (snapshot: OnboardingSnapshot) => Promise<void>
  recordConsent: (decision: ConsentDecisionInput) => Promise<void>
  saveProfile: (answers: OnboardingAnswers) => Promise<void>
}

export type OnboardingStoreDependencies = {
  now: () => Date
  newId: () => string
  // Device region and app language, stored with the profile (architecture doc 5.1).
  region: string | null
  language: string
}

// Fixed id: the phone has one local profile until sign-in links it to an account.
export const localProfileId = 'local-profile'

export const firstStep: OnboardingStep = 'welcome'

export const createOnboardingStore = (
  repository: OnboardingRepository,
  { now, newId, region, language }: OnboardingStoreDependencies,
): OnboardingStore => ({
  load: async () => {
    const state = await repository.loadState()
    return {
      answers: parseAnswers(state?.answers),
      currentStep: state && isOnboardingStep(state.currentStep) ? state.currentStep : firstStep,
      completed: Boolean(state?.completedAt),
    }
  },

  save: ({ answers, currentStep, completed }) => {
    const timestamp = now().toISOString()
    return repository.saveState({
      currentStep,
      answers: serializeAnswers(answers),
      completedAt: completed ? timestamp : null,
      updatedAt: timestamp,
    })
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
})
