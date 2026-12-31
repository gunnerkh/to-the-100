import type { OnboardingRepository } from '../src/onboardingRepository'
import type { ProfileInput } from '../src/types'

/** Finishes setup with only a profile, as the app does. Answers whether setup's health answers were kept. */
export const saveSetupProfile = async (
  repository: OnboardingRepository,
  profile: ProfileInput,
  updatedAt: string,
  guard: { unlessHealthErasedSince?: number } = {},
): Promise<boolean> => {
  const keepsHealthAnswers = await repository.keepsSetupHealthAnswers()
  await repository.saveState({ currentStep: 'save', answers: '{}', completedAt: updatedAt, updatedAt }, { ...guard, setupProfile: { profile, keepsHealthAnswers } })
  return keepsHealthAnswers
}
