import type { Sex } from '../../../onboardingAnswers'

export const sexLabelKeys = {
  female: 'onboarding.profile.sexFemale',
  male: 'onboarding.profile.sexMale',
  unspecified: 'onboarding.profile.sexNotSay',
} as const satisfies Record<Sex, string>
